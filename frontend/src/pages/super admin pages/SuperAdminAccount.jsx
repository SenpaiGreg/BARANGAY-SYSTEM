import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Container,
  Paper,
  Typography,
  Box,
  Button,
  Dialog,
  DialogContent,
  TextField,
  InputAdornment,
  Collapse,
  Popover,
  Grid,
  Select,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  CircularProgress,
  Alert,
  IconButton,
  Tooltip,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Radio,
  RadioGroup,
} from "@mui/material";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import SearchIcon from "@mui/icons-material/Search";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import API from "../../api/axiosConfig";
import FilterPanel from "../../components/FilterPanel";

// Reusable styled text field sx
const textFieldSx = (hasError) => ({
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#F9F3F3",
    borderRadius: "6px",
    "& fieldset": {
      borderColor: hasError ? "#d32f2f" : "#D4A5A5",
      borderWidth: 1,
    },
    "&:hover fieldset": {
      borderColor: hasError ? "#d32f2f" : "#9F423C",
    },
    "&.Mui-focused fieldset": {
      borderColor: hasError ? "#d32f2f" : "#9F423C",
      borderWidth: 1.5,
    },
    "& input": {
      color: "#333",
      fontSize: "0.95rem",
      padding: "10px 14px",
    },
    "& input:-webkit-autofill": {
      WebkitBoxShadow: "0 0 0 1000px #F9F3F3 inset !important",
      WebkitTextFillColor: "#333 !important",
    },
  },
});

const selectSx = (hasError) => ({
  backgroundColor: "#F9F3F3",
  borderRadius: "6px",
  "& .MuiOutlinedInput-notchedOutline": {
    borderColor: hasError ? "#d32f2f" : "#D4A5A5",
    borderWidth: 1,
  },
  "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "#9F423C" },
  "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
    borderColor: "#9F423C",
    borderWidth: 1.5,
  },
  "& .MuiSelect-select": {
    padding: "10px 14px",
    fontSize: "0.95rem",
    color: "#333",
  },
});

// Dialog paper style
const dialogPaperSx = {
  borderRadius: 3,
  bgcolor: "#fff",
  boxShadow: "0 8px 32px rgba(0,0,0,0.1)",
};

// Primary button style
const primaryBtnSx = {
  backgroundColor: "#9F423C",
  color: "white",
  fontWeight: "bold",
  fontSize: "1rem",
  py: 1.5,
  mt: 2,
  borderRadius: 2,
  textTransform: "uppercase",
  letterSpacing: 1,
  "&:hover": {
    backgroundColor: "#803430",
  },
  "&:disabled": {
    backgroundColor: "#ccc",
    color: "#999",
  },
};

// Deactivate button style
const deactivateBtnSx = {
  backgroundColor: "transparent",
  color: "#9F423C",
  fontWeight: "bold",
  fontSize: "1rem",
  py: 1.5,
  mt: 1,
  borderRadius: 2,
  textTransform: "uppercase",
  letterSpacing: 1,
  border: "2px solid #9b413c",
  "&:hover": {
    backgroundColor: "#f5e5e5",
    borderColor: "#803430",
  },
};

// Header style
const dialogHeaderSx = {
  fontWeight: "bold",
  color: "#9F423C",
  textAlign: "center",
  mb: 4,
  letterSpacing: 1,
  fontSize: "1.5rem",
};

// Field label style
const fieldLabelSx = {
  fontWeight: 600,
  color: "#222",
  fontSize: "0.85rem",
  mb: 0.8,
  ml: 0.5,
};

function SuperAdminAccount() {
  const getDefaultPasswordForRole = (role) =>
    role === "super_admin" ? "superadmin123" : "admin123";

  const [accounts, setAccounts] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [openOverview, setOpenOverview] = useState(false);
  const [openConfirm, setOpenConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tableLoading, setTableLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterAnchor, setFilterAnchor] = useState(null);
  const [filters, setFilters] = useState({ role: [], status: [], sortOrder: "asc" });

  const handleFilterToggle = (name, value) => {
    setFilters((prev) => {
      const arr = prev[name] || [];
      if (arr.includes(value)) {
        return { ...prev, [name]: arr.filter((v) => v !== value) };
      }
      return { ...prev, [name]: [...arr, value] };
    });
  };

  const toggleSelectAllFilter = (name, isChecked, options = []) => {
    setFilters((prev) => ({ ...prev, [name]: isChecked ? [...options] : [] }));
  };

  const [formData, setFormData] = useState({
    username: "",
    password: getDefaultPasswordForRole("admin"),
    role: "admin",
    first_name: "",
    last_name: "",
    email: "",
  });
  const [formErrors, setFormErrors] = useState({});

  // New state for Update / Reset Password / Deactivate
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [openUpdateDialog, setOpenUpdateDialog] = useState(false);
  const [openResetPassword, setOpenResetPassword] = useState(false);
  const [openActionConfirm, setOpenActionConfirm] = useState(false);
  const [confirmAction, setConfirmAction] = useState(""); // "update" | "deactivate" | "resetPassword"
  const [updateFormData, setUpdateFormData] = useState({
    first_name: "",
    last_name: "",
    role: "admin",
    email: "",
    username: "",
  });
  const [updateFormErrors, setUpdateFormErrors] = useState({});
  const [resetPasswordData, setResetPasswordData] = useState({
    new_password: "",
    confirm_password: "",
  });
  const [resetPasswordErrors, setResetPasswordErrors] = useState({});
  const currentSessionUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, []);

  // Fetch admin accounts on component mount
  useEffect(() => {
    fetchAdminAccounts();
  }, []);

  // Clear success message after 3 seconds
  useEffect(() => {
    if (successMsg) {
      const timer = setTimeout(() => setSuccessMsg(""), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMsg]);

  const fetchAdminAccounts = async () => {
    try {
      setTableLoading(true);
      const response = await API.get("/accounts/admin/");
      if (response.data.success) {
        setAccounts(response.data.accounts);
      }
    } catch (error) {
      console.error("Error fetching accounts:", error);
      setErrorMsg("Failed to load admin accounts");
    } finally {
      setTableLoading(false);
    }
  };

  const validateForm = () => {
    const errors = {};

    if (!formData.first_name.trim()) {
      errors.first_name = "First Name is required";
    }

    if (!formData.last_name.trim()) {
      errors.last_name = "Last Name is required";
    }

    if (!formData.username.trim()) {
      errors.username = "Username is required";
    } else if (formData.username.length < 4) {
      errors.username = "Username must be at least 4 characters";
    }

    if (!formData.role) {
      errors.role = "Role is required";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleOpenDialog = () => {
    setFormData({
      username: "",
      password: getDefaultPasswordForRole("admin"),
      role: "admin",
      first_name: "",
      last_name: "",
      email: "",
    });
    setFormErrors({});
    setErrorMsg("");
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setOpenOverview(false);
    setOpenConfirm(false);
    setErrorMsg("");
    setFormData({
      username: "",
      password: getDefaultPasswordForRole("admin"),
      role: "admin",
      first_name: "",
      last_name: "",
      email: "",
    });
    setFormErrors({});
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      if (name === "role") {
        return {
          ...prev,
          role: value,
          password: getDefaultPasswordForRole(value),
        };
      }
      return {
        ...prev,
        [name]: value,
      };
    });
    // Clear error for this field when user starts typing
    if (formErrors[name]) {
      setFormErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const handleCreateAccount = () => {
    if (!validateForm()) {
      return;
    }
    // Show overview dialog
    setOpenOverview(true);
  };

  const handleSubmitAccount = async () => {
    // Show confirmation dialog
    setOpenConfirm(true);
  };

  const handleConfirmCreate = async () => {
    try {
      setLoading(true);
      setErrorMsg("");

      const response = await API.post("/user/create/", {
        username: formData.username,
        password: formData.password,
        role: formData.role,
        first_name: formData.first_name,
        last_name: formData.last_name,
        email: formData.email,
      });

      if (response.data.success) {
        setSuccessMsg(
          `✓ ${formData.role === "super_admin" ? "Super Admin" : "Admin"} account created. Default password: ${response.data.default_password || formData.password}`,
        );
        setOpenConfirm(false);
        handleCloseDialog();
        setOpenOverview(false);
        fetchAdminAccounts();
      } else {
        setErrorMsg(
          response.data.message ||
            "Unable to create the account. Please try again.",
        );
      }
    } catch (error) {
      console.error("Error creating account:", error);
      let errorMessage = "Unable to create the account. Please try again.";
      if (error.message === "Network Error" || error.code === "ECONNABORTED") {
        errorMessage = "Network Error: Cannot connect to server.";
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.message) {
        errorMessage = error.message;
      }
      setErrorMsg(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // ===== Update Account Handlers =====

  const handleOpenUpdate = (account) => {
    setSelectedAccount(account);
    setUpdateFormData({
      first_name: account.first_name || "",
      last_name: account.last_name || "",
      role: account.role || "admin",
      email: account.email || "",
      username: account.username || "",
    });
    setUpdateFormErrors({});
    setErrorMsg("");
    setOpenUpdateDialog(true);
  };

  const handleUpdateInputChange = (e) => {
    const { name, value } = e.target;
    setUpdateFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (updateFormErrors[name]) {
      setUpdateFormErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const validateUpdateForm = () => {
    const errors = {};
    if (!updateFormData.first_name.trim())
      errors.first_name = "First Name is required";
    if (!updateFormData.last_name.trim())
      errors.last_name = "Last Name is required";
    if (!updateFormData.username.trim())
      errors.username = "Username is required";
    else if (updateFormData.username.length < 4)
      errors.username = "Username must be at least 4 characters";
    if (!updateFormData.role) errors.role = "Role is required";
    setUpdateFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleUpdateClick = () => {
    if (!validateUpdateForm()) return;
    setConfirmAction("update");
    setOpenActionConfirm(true);
  };

  const handleConfirmUpdate = async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const response = await API.put(
        `/user/${selectedAccount.id}/update/`,
        updateFormData,
      );
      if (response.data.success) {
        setSuccessMsg("✓ Account updated successfully!");
        setOpenActionConfirm(false);
        setOpenUpdateDialog(false);
        setSelectedAccount(null);
        fetchAdminAccounts();
      } else {
        setErrorMsg(response.data.message || "Failed to update account.");
      }
    } catch (error) {
      console.error("Error updating account:", error);
      setErrorMsg(error.response?.data?.message || "Failed to update account.");
    } finally {
      setLoading(false);
    }
  };

  // ===== Deactivate Account Handlers =====



  const handleDeactivateFromUpdate = () => {
    setConfirmAction("deactivate");
    setOpenActionConfirm(true);
  };

  const handleConfirmDeactivate = async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const response = await API.post(
        `/user/${selectedAccount.id}/deactivate/`,
      );
      if (response.data.success) {
        const action = response.data.is_active ? "activated" : "deactivated";
        setSuccessMsg(`✓ Account ${action} successfully!`);
        setOpenActionConfirm(false);
        setOpenUpdateDialog(false);
        setSelectedAccount(null);
        fetchAdminAccounts();
      } else {
        setErrorMsg(
          response.data.message || "Failed to update account status.",
        );
      }
    } catch (error) {
      console.error("Error toggling account status:", error);
      setErrorMsg(
        error.response?.data?.message || "Failed to update account status.",
      );
    } finally {
      setLoading(false);
    }
  };

  // ===== Reset Password Handlers =====

  const handleOpenResetPassword = () => {
    setResetPasswordData({ new_password: "", confirm_password: "" });
    setResetPasswordErrors({});
    setErrorMsg("");
    setOpenResetPassword(true);
  };

  const handleResetPasswordInputChange = (e) => {
    const { name, value } = e.target;
    setResetPasswordData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (resetPasswordErrors[name]) {
      setResetPasswordErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const validateResetPassword = () => {
    const errors = {};
    if (!resetPasswordData.new_password.trim()) {
      errors.new_password = "New password is required";
    } else if (resetPasswordData.new_password.length < 6) {
      errors.new_password = "Password must be at least 6 characters";
    }
    if (!resetPasswordData.confirm_password.trim()) {
      errors.confirm_password = "Please confirm your password";
    } else if (
      resetPasswordData.new_password !== resetPasswordData.confirm_password
    ) {
      errors.confirm_password = "Passwords do not match";
    }
    setResetPasswordErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleResetPasswordClick = () => {
    if (!validateResetPassword()) return;
    setConfirmAction("resetPassword");
    setOpenActionConfirm(true);
  };

  const handleConfirmResetPassword = async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const response = await API.post(
        `/user/${selectedAccount.id}/reset-password/`,
        {
          new_password: resetPasswordData.new_password,
        },
      );
      if (response.data.success) {
        setSuccessMsg("✓ Password reset successfully!");
        setOpenActionConfirm(false);
        setOpenResetPassword(false);
        setResetPasswordData({ new_password: "", confirm_password: "" });
      } else {
        setErrorMsg(response.data.message || "Failed to reset password.");
      }
    } catch (error) {
      console.error("Error resetting password:", error);
      setErrorMsg(error.response?.data?.message || "Failed to reset password.");
    } finally {
      setLoading(false);
    }
  };

  // ===== Action Confirm Handler =====

  const handleActionConfirm = () => {
    if (confirmAction === "update") handleConfirmUpdate();
    else if (confirmAction === "deactivate") handleConfirmDeactivate();
    else if (confirmAction === "resetPassword") handleConfirmResetPassword();
  };

  const getConfirmHeader = () => {
    if (confirmAction === "update") return "UPDATE ACCOUNT";
    if (confirmAction === "deactivate") {
      return selectedAccount?.is_active ? "DEACTIVATE" : "ACTIVATE";
    }
    if (confirmAction === "resetPassword") return "RESET PASSWORD";
    return "CONFIRM";
  };

  const getRoleColor = (role) => {
    return role === "super_admin" ? "error" : "primary";
  };

  const getRoleLabel = (role) => {
    return role === "super_admin" ? "Super Admin" : "Admin";
  };

  const getAccountStatus = useCallback((account) => {
    if (!account.is_active) return "Deactivated";

    const isCurrentLoggedInUser =
      (currentSessionUser?.id && currentSessionUser.id === account.id) ||
      (currentSessionUser?.username &&
        currentSessionUser.username === account.username);
    if (isCurrentLoggedInUser) return "Active";

    if (!account.last_login) return "Offline";

    const lastLogin = new Date(account.last_login).getTime();
    if (Number.isNaN(lastLogin)) return "Offline";

    const minutesSinceLastLogin = (Date.now() - lastLogin) / 60000;
    return minutesSinceLastLogin <= 15 ? "Active" : "Offline";
  }, [currentSessionUser]);

  const getStatusChipProps = (status) => {
    if (status === "Active") {
      return { label: "Active", color: "success", variant: "filled" };
    }
    if (status === "Offline") {
      return { label: "Offline", color: "warning", variant: "outlined" };
    }
    return { label: "Deactivated", color: "default", variant: "outlined" };
  };

  const filteredAccounts = useMemo(() => {
    return accounts.filter((account) => {
      const fullName =
        `${account.first_name || ""} ${account.last_name || ""}`.trim();
      const searchText =
        `${account.username || ""} ${fullName} ${account.email || ""}`.toLowerCase();

      if (searchQuery && !searchText.includes(searchQuery.toLowerCase())) {
        return false;
      }

      if (
        Array.isArray(filters.role) &&
        filters.role.length > 0 &&
        !filters.role.includes(account.role)
      ) {
        return false;
      }

      const accountStatus = getAccountStatus(account);
      if (
        Array.isArray(filters.status) &&
        filters.status.length > 0 &&
        !filters.status.includes(accountStatus)
      ) {
        return false;
      }

      return true;
    }).sort((a, b) => filters.sortOrder === "desc" ? b.id - a.id : a.id - b.id);
  }, [accounts, searchQuery, filters, getAccountStatus]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.role?.length) count += filters.role.length;
    if (filters.status?.length) count += filters.status.length;
    return count;
  }, [filters]);

  return (
    <Box
      sx={{
        width: "100%",
        boxSizing: "border-box",
        px: { xs: 3, sm: 4, md: 5 },
        py: { xs: 3, md: 4 },
        bgcolor: "#f8fafc",
        minHeight: "100vh",
      }}
    >
      {/* Header */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
          mb: 4,
        }}
      >
        <Typography variant="h4" sx={{ fontWeight: "bold" }}>
          Account Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<AdminPanelSettingsIcon />}
          onClick={handleOpenDialog}
          sx={{
            bgcolor: "#9F423C",
            "&:hover": { bgcolor: "#803430" },
            textTransform: "none",
            borderRadius: "8px",
            px: 3,
            py: 1.1,
            fontWeight: 700,
            boxShadow: "0 2px 6px rgba(159, 66, 60, 0.25)",
          }}
        >
          Add Admin Account
        </Button>
      </Box>

      {/* Success Message */}
      {successMsg && (
        <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>
          {successMsg}
        </Alert>
      )}

      {/* Error Message */}
      {errorMsg &&
        !openActionConfirm &&
        !openUpdateDialog &&
        !openResetPassword && (
          <Alert
            severity="error"
            sx={{ mb: 3, borderRadius: 2 }}
            onClose={() => setErrorMsg("")}
          >
            {errorMsg}
          </Alert>
        )}

      {/* Search & Filter Toolbar */}
      <Paper
        elevation={0}
        sx={{
          p: 2,
          mb: 3,
          borderRadius: 2.5,
          border: "1px solid #e2e8f0",
          bgcolor: "#ffffff",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
        }}
      >
        <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
          <TextField
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, username, email..."
            variant="outlined"
            size="small"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: "#94a3b8", fontSize: "1.2rem" }} />
                </InputAdornment>
              ),
              sx: {
                bgcolor: "#f8fafc",
                borderRadius: "8px",
                "& fieldset": { borderColor: "#e2e8f0" },
                "&:hover fieldset": { borderColor: "#cbd5e1" },
                "&.Mui-focused fieldset": { borderColor: "#9F423C" },
                width: { xs: "100%", sm: "320px" },
                fontSize: "0.9rem",
              },
            }}
          />
          <Button
            onClick={(e) => setFilterAnchor(e.currentTarget)}
            startIcon={<FilterAltOutlinedIcon />}
            sx={{
              bgcolor: filterAnchor || activeFilterCount > 0 ? "#fbeeee" : "#f8fafc",
              color: filterAnchor || activeFilterCount > 0 ? "#9F423C" : "#475569",
              border: "1px solid",
              borderColor: filterAnchor || activeFilterCount > 0 ? "#f0b6b2" : "#e2e8f0",
              textTransform: "none",
              borderRadius: "8px",
              px: 2.5,
              py: 0.9,
              fontWeight: 600,
              "&:hover": { bgcolor: "#fbeeee", borderColor: "#f0b6b2" },
            }}
          >
            Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
          </Button>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Chip
            label={`Total Accounts: ${filteredAccounts.length}`}
            size="small"
            sx={{
              bgcolor: "#f1f5f9",
              color: "#334155",
              fontWeight: 700,
              borderRadius: "6px",
              fontSize: "0.8rem",
            }}
          />
        </Box>
      </Paper>

      <Popover
        open={Boolean(filterAnchor)}
        anchorEl={filterAnchor}
        onClose={() => setFilterAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        disableScrollLock
        transitionDuration={0}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              borderRadius: 0,
              boxShadow: "0 4px 20px rgba(0,0,0,0.1)",
              border: "1px solid rgba(159,66,60,0.12)",
              bgcolor: "#fbf7f6",
            }
          }
        }}
      >
        <Box
          sx={{
            p: 1.5,
            width: { xs: 240, sm: 260 },
            maxWidth: "100%",
            position: "relative",
          }}
        >
          <Grid container spacing={1} justifyContent="flex-start">
            {[
              {
                label: "Role",
                name: "role",
                options: ["admin", "super_admin"],
                labels: { "admin": "Admin", "super_admin": "Super Admin" },
              },
              {
                label: "Status",
                name: "status",
                options: ["Active", "Offline", "Deactivated"],
                labels: { "Active": "Active", "Offline": "Offline", "Deactivated": "Deactivated" },
              },
            ].map((f) => (
              <Grid item xs={6} key={f.name}>
                <Box sx={{ mb: 1.5 }}>
                  <Typography
                    variant="body2"
                    sx={{ fontWeight: 700, color: "#333", mb: 0.2, fontSize: "0.65rem", textTransform: "uppercase" }}
                  >
                    {f.label}
                  </Typography>
                  <FormGroup>
                    <FormControlLabel
                      sx={{
                        "& .MuiFormControlLabel-label": {
                          fontWeight: 700,
                          color: "#4a4a4a",
                          fontSize: "0.7rem",
                        },
                        mb: 0.5,
                      }}
                      control={
                        <Checkbox
                          size="small"
                          sx={{
                            color: "#9F423C",
                            padding: "2px 6px",
                            "& .MuiSvgIcon-root": { fontSize: "1.1rem" },
                            "&.Mui-checked": { color: "#9F423C" },
                          }}
                          checked={
                            Array.isArray(filters[f.name]) &&
                            f.options.length > 0 &&
                            f.options.every((opt) =>
                              filters[f.name].includes(opt),
                            )
                          }
                          onChange={(e) =>
                            toggleSelectAllFilter(
                              f.name,
                              e.target.checked,
                              f.options,
                            )
                          }
                        />
                      }
                      label="Select All"
                    />
                    {f.options.map((opt) => (
                      <FormControlLabel
                        key={opt}
                        sx={{
                          "& .MuiFormControlLabel-label": {
                            fontWeight: 500,
                            color: "#333",
                            fontSize: "0.7rem",
                            textTransform: "capitalize",
                          },
                        }}
                        control={
                          <Checkbox
                            size="small"
                            sx={{
                              color: "#9F423C",
                              padding: "2px 6px",
                              "& .MuiSvgIcon-root": { fontSize: "1rem" },
                              "&.Mui-checked": { color: "#9F423C" },
                            }}
                            checked={
                              Array.isArray(filters[f.name]) &&
                              filters[f.name].includes(opt)
                            }
                            onChange={() => handleFilterToggle(f.name, opt)}
                          />
                        }
                        label={f.labels ? f.labels[opt] : opt}
                      />
                    ))}
                  </FormGroup>
                </Box>
              </Grid>
            ))}
            <Grid item xs={12}>
              <Box sx={{ mb: 1, mt: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 700, color: "#333", mb: 0.5, fontSize: "0.65rem", textTransform: "uppercase" }}>
                  Sort Order
                </Typography>
                <RadioGroup
                  value={filters.sortOrder || "asc"}
                  onChange={(e) => setFilters((prev) => ({ ...prev, sortOrder: e.target.value }))}
                >
                  <FormControlLabel
                    value="asc"
                    sx={{
                      "& .MuiFormControlLabel-label": {
                        fontWeight: 500,
                        color: "#333",
                        fontSize: "0.7rem",
                      },
                    }}
                    control={<Radio size="small" sx={{ color: "#9F423C", "& .MuiSvgIcon-root": { fontSize: "1.1rem" }, "&.Mui-checked": { color: "#9F423C" }, padding: "2px 6px" }} />}
                    label="Ascending"
                  />
                  <FormControlLabel
                    value="desc"
                    sx={{
                      "& .MuiFormControlLabel-label": {
                        fontWeight: 500,
                        color: "#333",
                        fontSize: "0.7rem",
                      },
                    }}
                    control={<Radio size="small" sx={{ color: "#9F423C", "& .MuiSvgIcon-root": { fontSize: "1.1rem" }, "&.Mui-checked": { color: "#9F423C" }, padding: "2px 6px" }} />}
                    label="Descending"
                  />
                </RadioGroup>
              </Box>
            </Grid>
          </Grid>
          
          <Box sx={{ mt: 3, display: "flex", justifyContent: "center" }}>
            <Button
              onClick={() => {
                setFilters({ role: [], status: [], sortOrder: "asc" });
                setFilterAnchor(null);
              }}
              sx={{
                color: "#666",
                textTransform: "none",
                fontWeight: 600,
                "&:hover": { bgcolor: "rgba(0,0,0,0.05)" },
              }}
            >
              Clear Filters
            </Button>
          </Box>
        </Box>
      </Popover>

      {/* Accounts Table */}
      {tableLoading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
          <CircularProgress size={36} sx={{ color: "#9F423C" }} />
        </Box>
      ) : filteredAccounts.length === 0 ? (
        <Paper
          elevation={0}
          sx={{
            p: 4,
            textAlign: "center",
            borderRadius: 2.5,
            border: "1px solid #e2e8f0",
            bgcolor: "#fff",
          }}
        >
          <Typography variant="body1" sx={{ color: "#64748b" }}>
            No administrator accounts found matching the search or filter criteria.
          </Typography>
        </Paper>
      ) : (
        <TableContainer
          component={Paper}
          elevation={0}
          sx={{
            borderRadius: 2.5,
            border: "1px solid #e2e8f0",
            overflow: "hidden",
            bgcolor: "#ffffff",
            boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
          }}
        >
          <Table>
            <TableHead>
              <TableRow sx={{ backgroundColor: "#f8fafc" }}>
                {[
                  "ID",
                  "Username",
                  "Full Name",
                  "Email",
                  "Role",
                  "Status",
                  "Date Joined",
                  "Actions",
                ].map((head) => (
                  <TableCell
                    key={head}
                    sx={{
                      fontWeight: 800,
                      color: "#334155",
                      borderBottom: "1px solid #e2e8f0",
                      py: 2,
                      fontSize: "0.85rem",
                      bgcolor: "#f8fafc",
                      textAlign: head === "Actions" ? "center" : "left",
                      pl: head === "ID" ? { xs: 2, sm: 2, md: 3, lg: 4 } : undefined,
                      pr: head === "Actions" ? { xs: 2, sm: 2, md: 3, lg: 4 } : undefined,
                    }}
                  >
                    {head}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredAccounts.map((account) => {
                const currentStatus = getAccountStatus(account);
                const statusChip = getStatusChipProps(currentStatus);
                return (
                  <TableRow
                    key={account.id}
                    sx={{
                      "&:hover": { bgcolor: "#f8fafc" },
                      transition: "background-color 0.15s ease",
                      "&:last-child td, &:last-child th": { border: 0 },
                    }}
                  >
                      <TableCell
                        sx={{
                          color: "#555",
                          py: 2.5,
                          borderBottom: "1px solid #eee",
                          fontSize: "0.85rem",
                          pl: { xs: 2, sm: 2, md: 3, lg: 4 },
                        }}
                      >
                        {account.id}
                      </TableCell>
                      <TableCell
                        sx={{
                          color: "#1a1a1a",
                          py: 2.5,
                          borderBottom: "1px solid #eee",
                          fontSize: "0.85rem",
                          fontWeight: 700,
                        }}
                      >
                        {account.username}
                      </TableCell>
                      <TableCell
                        sx={{
                          color: "#555",
                          py: 2.5,
                          borderBottom: "1px solid #eee",
                          fontSize: "0.85rem",
                        }}
                      >
                        {account.first_name || account.last_name
                          ? `${account.first_name} ${account.last_name}`.trim()
                          : "-"}
                      </TableCell>
                      <TableCell
                        sx={{
                          color: "#555",
                          py: 2.5,
                          borderBottom: "1px solid #eee",
                          fontSize: "0.85rem",
                        }}
                      >
                        {account.email || "-"}
                      </TableCell>
                      <TableCell
                        sx={{ py: 2.5, borderBottom: "1px solid #eee" }}
                      >
                        <Chip
                          label={getRoleLabel(account.role)}
                          color={getRoleColor(account.role)}
                          size="small"
                          variant="outlined"
                          sx={{ fontSize: "0.75rem", fontWeight: 600 }}
                        />
                      </TableCell>
                      <TableCell
                        sx={{ py: 2.5, borderBottom: "1px solid #eee" }}
                      >
                        <Chip
                          label={statusChip.label}
                          color={statusChip.color}
                          size="small"
                          variant={statusChip.variant}
                          sx={{ fontSize: "0.75rem", fontWeight: 600 }}
                        />
                      </TableCell>
                      <TableCell
                        sx={{
                          color: "#555",
                          py: 2.5,
                          borderBottom: "1px solid #eee",
                          fontSize: "0.85rem",
                        }}
                      >
                        {new Date(account.date_joined).toLocaleDateString()}
                      </TableCell>
                      <TableCell
                        sx={{
                          textAlign: "center",
                          py: 2.5,
                          borderBottom: "1px solid #eee",
                          pr: { xs: 2, sm: 2, md: 3, lg: 4 },
                        }}
                      >
                        <Tooltip title="Edit">
                          <IconButton
                            size="small"
                            sx={{ color: "#4a4a4a" }}
                            onClick={() => handleOpenUpdate(account)}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}

      {/* ===== Create Account Dialog ===== */}
      <Dialog
        open={openDialog}
        onClose={handleCloseDialog}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogContent sx={{ pt: 4, pb: 4 }}>
          <Typography variant="h5" sx={dialogHeaderSx}>
            CREATE NEW ACCOUNT
          </Typography>

          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            {/* First Name */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                First Name
              </Typography>
              <TextField
                name="first_name"
                value={formData.first_name}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                placeholder="Enter first name"
                autoComplete="off"
                sx={textFieldSx(formErrors.first_name)}
              />
            </Box>

            {/* Last Name */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Last Name
              </Typography>
              <TextField
                name="last_name"
                value={formData.last_name}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                placeholder="Enter last name"
                autoComplete="off"
                sx={textFieldSx(formErrors.last_name)}
              />
            </Box>

            {/* Role */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Role
              </Typography>
              <Select
                name="role"
                value={formData.role}
                onChange={handleInputChange}
                fullWidth
                displayEmpty
                sx={selectSx(!!formErrors.role)}
              >
                <MenuItem value="admin">Admin</MenuItem>
                <MenuItem value="super_admin">Super Admin</MenuItem>
              </Select>
            </Box>

            {/* Email */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Email
              </Typography>
              <TextField
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                placeholder="Enter email address"
                autoComplete="off"
                sx={textFieldSx(formErrors.email)}
              />
            </Box>

            {/* Username */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Username
              </Typography>
              <TextField
                name="username"
                value={formData.username}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                placeholder="Enter username"
                error={!!formErrors.username}
                autoComplete="off"
                sx={textFieldSx(formErrors.username)}
              />
              {formErrors.username && (
                <Typography
                  variant="caption"
                  sx={{ color: "#d32f2f", mt: 0.5, display: "block" }}
                >
                  {formErrors.username}
                </Typography>
              )}
            </Box>

            {/* Password */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Password
              </Typography>
              <TextField
                name="password"
                type="password"
                value={formData.password}
                fullWidth
                variant="outlined"
                disabled
                autoComplete="new-password"
                sx={textFieldSx(false)}
              />
              <Typography
                variant="caption"
                sx={{ color: "#666", mt: 0.5, display: "block" }}
              >
                Default password is set automatically by role.
              </Typography>
            </Box>

            {/* Create Button */}
            <Button
              onClick={handleCreateAccount}
              variant="contained"
              disabled={loading}
              fullWidth
              sx={primaryBtnSx}
            >
              {loading ? (
                <>
                  <CircularProgress size={20} sx={{ mr: 1, color: "white" }} />
                  Creating...
                </>
              ) : (
                "Create"
              )}
            </Button>
          </Box>
        </DialogContent>
      </Dialog>

      {/* ===== Overview Dialog (for Create Account) ===== */}
      <Dialog
        open={openOverview}
        onClose={() => setOpenOverview(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <Box sx={{ p: 3, position: "relative" }}>
          <Button
            onClick={() => {
              setOpenOverview(false);
              setOpenDialog(true);
            }}
            sx={{
              position: "absolute",
              top: 16,
              left: 16,
              color: "#666",
              "&:hover": { color: "#000" },
            }}
          >
            ← Back
          </Button>
        </Box>

        <DialogContent sx={{ pt: 2, pb: 4 }}>
          <Typography variant="h5" sx={dialogHeaderSx}>
            OVERVIEW
          </Typography>

          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {[
              { label: "First Name", value: formData.first_name },
              { label: "Last Name", value: formData.last_name },
              {
                label: "Role",
                value: formData.role === "admin" ? "Admin" : "Super Admin",
              },
              { label: "Email", value: formData.email },
              { label: "Username", value: formData.username },
              { label: "Password", value: formData.password, type: "password" },
            ].map((field) => (
              <Box key={field.label}>
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 600, color: "#666", mb: 0.5 }}
                >
                  {field.label}
                </Typography>
                <TextField
                  value={field.value}
                  type={field.type || "text"}
                  fullWidth
                  variant="outlined"
                  disabled
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      backgroundColor: "#f0f0f0",
                      "& fieldset": { borderColor: "#ddd" },
                      "& input": { color: "#333", fontSize: "0.95rem" },
                    },
                  }}
                />
              </Box>
            ))}

            <Button
              onClick={handleSubmitAccount}
              variant="contained"
              fullWidth
              sx={primaryBtnSx}
            >
              SUBMIT
            </Button>
          </Box>
        </DialogContent>
      </Dialog>

      {/* ===== Create Account Confirmation Dialog ===== */}
      <Dialog
        open={openConfirm}
        onClose={() => !loading && setOpenConfirm(false)}
        maxWidth="xs"
        PaperProps={{
          sx: {
            borderRadius: 2,
            boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
            minWidth: "300px",
          },
        }}
      >
        <DialogContent sx={{ pt: 3, pb: 3, textAlign: "center" }}>
          {errorMsg && (
            <Alert
              severity="error"
              sx={{ mb: 3, borderRadius: 1 }}
              onClose={() => setErrorMsg("")}
            >
              {errorMsg}
            </Alert>
          )}

          <Typography
            variant="h6"
            sx={{ fontWeight: "bold", color: "#333", mb: 3 }}
          >
            CREATE ACCOUNT
          </Typography>

          <Typography
            variant="body1"
            sx={{ color: "#111", mb: 4, fontWeight: 700 }}
          >
            Are you sure you want to proceed with this action?
          </Typography>

          <Box sx={{ display: "flex", gap: 2, justifyContent: "center" }}>
            <Button
              onClick={handleConfirmCreate}
              variant="contained"
              disabled={loading}
              sx={{
                backgroundColor: "#a84444",
                color: "white",
                fontWeight: 700,
                px: 4,
                "&:hover": { backgroundColor: "#8b3a3a" },
              }}
            >
              {loading ? (
                <>
                  <CircularProgress size={18} sx={{ mr: 1, color: "white" }} />
                  Confirming...
                </>
              ) : (
                "Confirm"
              )}
            </Button>
            <Button
              onClick={() => setOpenConfirm(false)}
              variant="outlined"
              disabled={loading}
              sx={{
                borderColor: "#bbb",
                color: "#333",
                fontWeight: 700,
                px: 4,
                "&:hover": { borderColor: "#999", backgroundColor: "#f9f9f9" },
              }}
            >
              Cancel
            </Button>
          </Box>
        </DialogContent>
      </Dialog>

      {/* ===== Update Account Dialog ===== */}
      <Dialog
        open={openUpdateDialog}
        onClose={() => !loading && setOpenUpdateDialog(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogContent sx={{ pt: 4, pb: 4 }}>
          <Typography variant="h5" sx={dialogHeaderSx}>
            UPDATE ACCOUNT
          </Typography>

          {errorMsg && openUpdateDialog && (
            <Alert
              severity="error"
              sx={{ mb: 3, borderRadius: 1 }}
              onClose={() => setErrorMsg("")}
            >
              {errorMsg}
            </Alert>
          )}

          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            {/* First Name */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                First Name
              </Typography>
              <TextField
                name="first_name"
                value={updateFormData.first_name}
                onChange={handleUpdateInputChange}
                fullWidth
                variant="outlined"
                placeholder="Enter first name"
                autoComplete="off"
                sx={textFieldSx(updateFormErrors.first_name)}
              />
              {updateFormErrors.first_name && (
                <Typography
                  variant="caption"
                  sx={{ color: "#d32f2f", mt: 0.5, display: "block" }}
                >
                  {updateFormErrors.first_name}
                </Typography>
              )}
            </Box>

            {/* Last Name */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Last Name
              </Typography>
              <TextField
                name="last_name"
                value={updateFormData.last_name}
                onChange={handleUpdateInputChange}
                fullWidth
                variant="outlined"
                placeholder="Enter last name"
                autoComplete="off"
                sx={textFieldSx(updateFormErrors.last_name)}
              />
              {updateFormErrors.last_name && (
                <Typography
                  variant="caption"
                  sx={{ color: "#d32f2f", mt: 0.5, display: "block" }}
                >
                  {updateFormErrors.last_name}
                </Typography>
              )}
            </Box>

            {/* Role */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Role
              </Typography>
              <Select
                name="role"
                value={updateFormData.role}
                onChange={handleUpdateInputChange}
                fullWidth
                displayEmpty
                sx={selectSx(!!updateFormErrors.role)}
              >
                <MenuItem value="admin">Admin</MenuItem>
                <MenuItem value="super_admin">Super Admin</MenuItem>
              </Select>
            </Box>

            {/* Email */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Email
              </Typography>
              <TextField
                name="email"
                type="email"
                value={updateFormData.email}
                onChange={handleUpdateInputChange}
                fullWidth
                variant="outlined"
                placeholder="Enter email address"
                autoComplete="off"
                sx={textFieldSx(updateFormErrors.email)}
              />
            </Box>

            {/* Username */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Username
              </Typography>
              <TextField
                name="username"
                value={updateFormData.username}
                onChange={handleUpdateInputChange}
                fullWidth
                variant="outlined"
                placeholder="Enter username"
                autoComplete="off"
                sx={textFieldSx(updateFormErrors.username)}
              />
              {updateFormErrors.username && (
                <Typography
                  variant="caption"
                  sx={{ color: "#d32f2f", mt: 0.5, display: "block" }}
                >
                  {updateFormErrors.username}
                </Typography>
              )}
            </Box>

            {/* Password (read-only) */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Password
              </Typography>
              <TextField
                value="••••••"
                type="password"
                fullWidth
                variant="outlined"
                disabled
                sx={{
                  "& .MuiOutlinedInput-root": {
                    backgroundColor: "#f0f0f0",
                    "& fieldset": { borderColor: "#ddd", borderWidth: 2 },
                    "& input": { color: "#333", fontSize: "0.95rem" },
                  },
                }}
              />
              <Typography
                variant="body2"
                onClick={handleOpenResetPassword}
                sx={{
                  color: "#8b3a3a",
                  mt: 1,
                  cursor: "pointer",
                  textDecoration: "none",
                  "&:hover": { textDecoration: "underline" },
                  fontWeight: 500,
                }}
              >
                Reset password?
              </Typography>
            </Box>

            {/* UPDATE Button */}
            <Button
              onClick={handleUpdateClick}
              variant="contained"
              disabled={loading}
              fullWidth
              sx={primaryBtnSx}
            >
              {loading ? (
                <>
                  <CircularProgress size={20} sx={{ mr: 1, color: "white" }} />
                  Updating...
                </>
              ) : (
                "UPDATE"
              )}
            </Button>

            {/* DEACTIVATE / ACTIVATE Button */}
            <Button
              onClick={handleDeactivateFromUpdate}
              variant="outlined"
              disabled={loading}
              fullWidth
              sx={
                selectedAccount?.is_active
                  ? deactivateBtnSx
                  : {
                      ...deactivateBtnSx,
                      color: "#2e7d32",
                      borderColor: "#2e7d32",
                      "&:hover": {
                        backgroundColor: "#e8f5e9",
                        borderColor: "#1b5e20",
                      },
                    }
              }
            >
              {selectedAccount?.is_active ? "DEACTIVATE" : "ACTIVATE"}
            </Button>
          </Box>
        </DialogContent>
      </Dialog>

      {/* ===== Reset Password Dialog ===== */}
      <Dialog
        open={openResetPassword}
        onClose={() => !loading && setOpenResetPassword(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogContent sx={{ pt: 4, pb: 4, px: { xs: 3, sm: 5 } }}>
          <Typography variant="h5" sx={dialogHeaderSx}>
            RESET PASSWORD
          </Typography>

          {errorMsg && openResetPassword && (
            <Alert
              severity="error"
              sx={{ mb: 3, borderRadius: 1 }}
              onClose={() => setErrorMsg("")}
            >
              {errorMsg}
            </Alert>
          )}

          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            {/* New Password */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                New Password
              </Typography>
              <TextField
                name="new_password"
                type="password"
                value={resetPasswordData.new_password}
                onChange={handleResetPasswordInputChange}
                fullWidth
                variant="outlined"
                placeholder="Enter new password"
                autoComplete="new-password"
                sx={textFieldSx(resetPasswordErrors.new_password)}
              />
              {resetPasswordErrors.new_password && (
                <Typography
                  variant="caption"
                  sx={{ color: "#d32f2f", mt: 0.5, display: "block" }}
                >
                  {resetPasswordErrors.new_password}
                </Typography>
              )}
            </Box>

            {/* Confirm Password */}
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Confirm Password
              </Typography>
              <TextField
                name="confirm_password"
                type="password"
                value={resetPasswordData.confirm_password}
                onChange={handleResetPasswordInputChange}
                fullWidth
                variant="outlined"
                placeholder="Confirm new password"
                autoComplete="new-password"
                sx={textFieldSx(resetPasswordErrors.confirm_password)}
              />
              {resetPasswordErrors.confirm_password && (
                <Typography
                  variant="caption"
                  sx={{ color: "#d32f2f", mt: 0.5, display: "block" }}
                >
                  {resetPasswordErrors.confirm_password}
                </Typography>
              )}
            </Box>

            {/* Reset Password Button */}
            <Button
              onClick={handleResetPasswordClick}
              variant="contained"
              disabled={loading}
              fullWidth
              sx={primaryBtnSx}
            >
              {loading ? (
                <>
                  <CircularProgress size={20} sx={{ mr: 1, color: "white" }} />
                  Resetting...
                </>
              ) : (
                "RESET PASSWORD"
              )}
            </Button>
          </Box>
        </DialogContent>
      </Dialog>

      {/* ===== Reusable Action Confirmation Dialog ===== */}
      <Dialog
        open={openActionConfirm}
        onClose={() => !loading && setOpenActionConfirm(false)}
        maxWidth="xs"
        PaperProps={{
          sx: {
            borderRadius: 2,
            boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
            minWidth: "300px",
          },
        }}
      >
        <DialogContent sx={{ pt: 3, pb: 3, textAlign: "center" }}>
          {errorMsg && openActionConfirm && (
            <Alert
              severity="error"
              sx={{ mb: 3, borderRadius: 1 }}
              onClose={() => setErrorMsg("")}
            >
              {errorMsg}
            </Alert>
          )}

          <Typography
            variant="h6"
            sx={{ fontWeight: "bold", color: "#333", mb: 3 }}
          >
            {getConfirmHeader()}
          </Typography>

          <Typography variant="body1" sx={{ color: "#666", mb: 4 }}>
            Are you sure you want to proceed with this action?
          </Typography>

          <Box sx={{ display: "flex", gap: 2, justifyContent: "center" }}>
            <Button
              onClick={handleActionConfirm}
              variant="contained"
              disabled={loading}
              sx={{
                backgroundColor: "#a84444",
                color: "white",
                fontWeight: 600,
                px: 4,
                "&:hover": { backgroundColor: "#8b3a3a" },
              }}
            >
              {loading ? (
                <>
                  <CircularProgress size={18} sx={{ mr: 1, color: "white" }} />
                  Confirming...
                </>
              ) : (
                "Confirm"
              )}
            </Button>
            <Button
              onClick={() => setOpenActionConfirm(false)}
              variant="outlined"
              disabled={loading}
              sx={{
                borderColor: "#bbb",
                color: "#666",
                fontWeight: 600,
                px: 4,
                "&:hover": { borderColor: "#999", backgroundColor: "#f9f9f9" },
              }}
            >
              Cancel
            </Button>
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
}

export default SuperAdminAccount;
