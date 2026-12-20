import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Container,
  Paper,
  Typography,
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Avatar,
  Stack,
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
  Snackbar,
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
import CloseIcon from "@mui/icons-material/Close";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import SearchIcon from "@mui/icons-material/Search";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import PersonOffOutlinedIcon from "@mui/icons-material/PersonOffOutlined";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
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
  color: "#000000",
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

  const [accounts, setAccounts] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [openOverview, setOpenOverview] = useState(false);
  const [openConfirm, setOpenConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tableLoading, setTableLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [temporaryCredential, setTemporaryCredential] = useState(null);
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
  const [statusChangeData, setStatusChangeData] = useState({ reason: "", current_password: "" });
  const [showStatusPassword, setShowStatusPassword] = useState(false);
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
    current_password: "",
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
        role: formData.role,
        first_name: formData.first_name,
        last_name: formData.last_name,
        email: formData.email,
      });

      if (response.data.success) {
        setTemporaryCredential({ username: formData.username, password: response.data.temporary_password });
        setSuccessMsg("Account created. Share the temporary password privately.");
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



  const isOwnAccount = useMemo(() => {
    if (!selectedAccount) return false;
    let sessionUser = currentSessionUser;
    try {
      const latest = JSON.parse(localStorage.getItem("user") || "{}");
      if (latest && (latest.id || latest.username)) sessionUser = latest;
    } catch {
      /* fallback to currentSessionUser */
    }
    if (sessionUser?.id && selectedAccount.id && Number(sessionUser.id) === Number(selectedAccount.id)) {
      return true;
    }
    if (
      sessionUser?.username &&
      selectedAccount.username &&
      String(sessionUser.username).toLowerCase() === String(selectedAccount.username).toLowerCase()
    ) {
      return true;
    }
    return false;
  }, [selectedAccount, currentSessionUser]);

  const handleDeactivateFromUpdate = () => {
    if (isOwnAccount && selectedAccount?.is_active) {
      setErrorMsg("You cannot deactivate your own signed-in Super Admin account.");
      return;
    }
    setStatusChangeData({ reason: "", current_password: "" });
    setShowStatusPassword(false);
    setErrorMsg("");
    setConfirmAction("deactivate");
    setOpenActionConfirm(true);
  };

  const handleConfirmDeactivate = async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const response = await API.post(
        `/user/${selectedAccount.id}/deactivate/`,
        statusChangeData,
      );
      if (response.data.success) {
        const action = response.data.is_active ? "activated" : "deactivated";
        setSuccessMsg(`✓ Account ${action} successfully!`);
        setOpenActionConfirm(false);
        setStatusChangeData({ reason: "", current_password: "" });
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
    setResetPasswordData({ current_password: "" });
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
    if (!resetPasswordData.current_password) {
      errors.current_password = "Enter your current password";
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
          current_password: resetPasswordData.current_password,
        },
      );
      if (response.data.success) {
        setTemporaryCredential({ username: selectedAccount.username, password: response.data.temporary_password });
        setSuccessMsg("Temporary password generated. Share it privately.");
        setOpenActionConfirm(false);
        setOpenResetPassword(false);
        setResetPasswordData({ current_password: "" });
        fetchAdminAccounts();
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
    else if (confirmAction === "deactivate") {
      if (!statusChangeData.reason.trim() || !statusChangeData.current_password) {
        setErrorMsg("Enter a reason and your current password.");
        return;
      }
      handleConfirmDeactivate();
    }
    else if (confirmAction === "resetPassword") handleConfirmResetPassword();
  };

  const getConfirmHeader = () => {
    if (confirmAction === "update") return "UPDATE ACCOUNT";
    if (confirmAction === "deactivate") {
      return selectedAccount?.is_active ? "DEACTIVATE" : "ACTIVATE";
    }
    if (confirmAction === "resetPassword") return "GENERATE TEMPORARY PASSWORD";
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
    if (account.requires_password_change) return "Pending Setup";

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
    if (status === "Pending Setup") return { label: "Pending Setup", color: "warning", variant: "filled" };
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
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        marginThreshold={12}
        disableScrollLock
        transitionDuration={0}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              borderRadius: 1.5,
              boxShadow: "0 4px 20px rgba(0,0,0,0.12)",
              border: "1px solid rgba(159,66,60,0.16)",
              bgcolor: "#fbf7f6",
              maxWidth: "calc(100vw - 24px)",
              maxHeight: "min(78vh, 620px)",
              overflowY: "auto",
              overflowX: "hidden",
            }
          }
        }}
      >
        <Box
          sx={{
            p: { xs: 1.5, sm: 2 },
            width: "min(440px, calc(100vw - 24px))",
            boxSizing: "border-box",
            position: "relative",
          }}
        >
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
              gap: 1.25,
              alignItems: "stretch",
            }}
          >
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
                options: ["Active", "Offline", "Pending Setup", "Deactivated"],
                labels: { "Active": "Active", "Offline": "Offline", "Pending Setup": "Pending Setup", "Deactivated": "Deactivated" },
              },
            ].map((f) => (
              <Box
                key={f.name}
                sx={{
                  p: 1.25,
                  bgcolor: "#fff",
                  border: "1px solid #eedcdc",
                  borderRadius: 1.5,
                  display: "flex",
                  flexDirection: "column",
                  height: "100%",
                  boxSizing: "border-box",
                }}
              >
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 700, color: "#111", mb: 0.4, fontSize: "0.68rem", textTransform: "uppercase" }}
                >
                  {f.label}
                </Typography>
                <FormGroup>
                  <FormControlLabel
                    sx={{
                      m: 0,
                      mb: 0.3,
                      "& .MuiFormControlLabel-label": {
                        fontWeight: 700,
                        color: "#4a4a4a",
                        fontSize: "0.7rem",
                      },
                    }}
                    control={
                      <Checkbox
                        size="small"
                        sx={{
                          color: "#9F423C",
                          padding: "2px 4px 2px 0",
                          "& .MuiSvgIcon-root": { fontSize: "1rem" },
                          "&.Mui-checked": { color: "#9F423C" },
                        }}
                        checked={
                          Array.isArray(filters[f.name]) &&
                          f.options.length > 0 &&
                          f.options.every((opt) => filters[f.name].includes(opt))
                        }
                        onChange={(e) => toggleSelectAllFilter(f.name, e.target.checked, f.options)}
                      />
                    }
                    label="Select All"
                  />
                  {f.options.map((opt) => (
                    <FormControlLabel
                      key={opt}
                      sx={{
                        m: 0,
                        "& .MuiFormControlLabel-label": {
                          fontWeight: 500,
                          color: "#222",
                          fontSize: "0.7rem",
                        },
                      }}
                      control={
                        <Checkbox
                          size="small"
                          sx={{
                            color: "#9F423C",
                            padding: "2px 4px 2px 0",
                            "& .MuiSvgIcon-root": { fontSize: "0.98rem" },
                            "&.Mui-checked": { color: "#9F423C" },
                          }}
                          checked={Array.isArray(filters[f.name]) && filters[f.name].includes(opt)}
                          onChange={() => handleFilterToggle(f.name, opt)}
                        />
                      }
                      label={f.labels ? f.labels[opt] : opt}
                    />
                  ))}
                </FormGroup>
              </Box>
            ))}

            <Box
              sx={{
                p: 1.25,
                bgcolor: "#fff",
                border: "1px solid #eedcdc",
                borderRadius: 1.5,
                display: "flex",
                flexDirection: "column",
                height: "100%",
                boxSizing: "border-box",
              }}
            >
              <Typography
                variant="body2"
                sx={{ fontWeight: 700, color: "#111", mb: 0.4, fontSize: "0.68rem", textTransform: "uppercase" }}
              >
                Sort Order
              </Typography>
              <RadioGroup
                value={filters.sortOrder || "asc"}
                onChange={(e) => setFilters((prev) => ({ ...prev, sortOrder: e.target.value }))}
              >
                <FormControlLabel
                  value="asc"
                  sx={{
                    m: 0,
                    "& .MuiFormControlLabel-label": {
                      fontWeight: 500,
                      color: "#222",
                      fontSize: "0.7rem",
                    },
                  }}
                  control={<Radio size="small" sx={{ color: "#9F423C", "& .MuiSvgIcon-root": { fontSize: "1rem" }, "&.Mui-checked": { color: "#9F423C" }, padding: "2px 4px 2px 0" }} />}
                  label="Ascending"
                />
                <FormControlLabel
                  value="desc"
                  sx={{
                    m: 0,
                    "& .MuiFormControlLabel-label": {
                      fontWeight: 500,
                      color: "#222",
                      fontSize: "0.7rem",
                    },
                  }}
                  control={<Radio size="small" sx={{ color: "#9F423C", "& .MuiSvgIcon-root": { fontSize: "1rem" }, "&.Mui-checked": { color: "#9F423C" }, padding: "2px 4px 2px 0" }} />}
                  label="Descending"
                />
              </RadioGroup>
            </Box>
          </Box>

          <Box sx={{ mt: 2, pb: 0.5, display: "flex", justifyContent: "center", gap: 1.5 }}>
            <Button
              onClick={() => {
                setFilters({ role: [], status: [], sortOrder: "asc" });
              }}
              sx={{
                textTransform: "none",
                borderRadius: "8px",
                border: "1px solid #9F423C",
                color: "#9F423C",
                fontWeight: 700,
                px: 3.5,
                "&:hover": { bgcolor: "#fbeeee", borderColor: "#803430" },
              }}
            >
              Clear Filters
            </Button>
            <Button
              variant="contained"
              onClick={() => setFilterAnchor(null)}
              sx={{
                textTransform: "none",
                borderRadius: "8px",
                bgcolor: "#9F423C",
                color: "#fff",
                fontWeight: 700,
                px: 3.5,
                "&:hover": { bgcolor: "#803430" },
              }}
            >
              Close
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
        <Paper
          elevation={0}
          sx={{
            borderRadius: 2.5,
            border: "1px solid #e2e8f0",
            overflow: "hidden",
            bgcolor: "#ffffff",
            boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
          }}
        >
          <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
          <Table sx={{ minWidth: 850 }}>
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
        </Paper>
        )}

      {/* ===== Create Account Dialog ===== */}
      <Dialog
        open={openDialog}
        onClose={() => {}}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogContent sx={{ pt: 4, pb: 4, position: "relative" }}>
          <IconButton aria-label="Close add account" onClick={handleCloseDialog}
            sx={{ position: "absolute", top: 12, right: 12, color: "#555", minWidth: 44, minHeight: 44 }}>
            <CloseIcon />
          </IconButton>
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

            <Typography variant="body2" sx={{ color: "#555" }}>
              A unique temporary password will be shown once after creation.
            </Typography>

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
        onClose={() => {}}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <Box sx={{ px: 3, pt: 2, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Button
            startIcon={<ArrowBackIcon />}
            onClick={() => {
              setOpenOverview(false);
              setOpenDialog(true);
            }}
            variant="outlined"
            sx={{ minHeight: 44, borderColor: "#9F423C", color: "#9F423C", fontWeight: 700,
              textTransform: "none", "&:hover": { borderColor: "#803430", bgcolor: "#F9F3F3" } }}
          >
            Back to form
          </Button>
          <IconButton aria-label="Close account overview" onClick={handleCloseDialog}
            sx={{ color: "#555", minWidth: 44, minHeight: 44 }}>
            <CloseIcon />
          </IconButton>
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
            sx={{ fontWeight: 800, color: "#222", mb: 1 }}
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
                textTransform: "none",
                borderRadius: 2,
                fontWeight: 600,
                color: "#64748b",
                borderColor: "#cbd5e1",
                px: 4,
                "&:hover": { borderColor: "#94a3b8", bgcolor: "#f8fafc" },
              }}
            >
              Cancel
            </Button>
          </Box>
        </DialogContent>
      </Dialog>

      {/* ===== Update Account Dialog ===== */}
      <Dialog
        open={openUpdateDialog && !openActionConfirm && !openResetPassword}
        onClose={() => {}}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogContent sx={{ pt: 4, pb: 4, position: "relative" }}>
          <IconButton aria-label="Close update account" disabled={loading}
            onClick={() => setOpenUpdateDialog(false)}
            sx={{ position: "absolute", top: 12, right: 12, color: "#555", minWidth: 44, minHeight: 44 }}>
            <CloseIcon />
          </IconButton>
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

          {selectedAccount && !selectedAccount.is_active && selectedAccount.deactivation_reason && (
            <Alert severity="info" sx={{ mb: 2, textAlign: "left" }}>
              Deactivation reason: {selectedAccount.deactivation_reason}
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
                Generate new temporary password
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

            {/* DEACTIVATE / ACTIVATE Button (Hidden for signed-in Super Admin's own account) */}
            {isOwnAccount && selectedAccount?.is_active ? (
              <Typography
                variant="caption"
                sx={{
                  display: "block",
                  textAlign: "center",
                  color: "#64748b",
                  bgcolor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: 1.5,
                  py: 1,
                  px: 1.5,
                  fontWeight: 600,
                }}
              >
                You cannot deactivate your own signed-in Super Admin account.
              </Typography>
            ) : (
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
            )}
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
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Your Current Password
              </Typography>
              <TextField
                name="current_password"
                type="password"
                value={resetPasswordData.current_password}
                onChange={handleResetPasswordInputChange}
                fullWidth
                autoComplete="current-password"
                placeholder="Confirm your password"
                error={!!resetPasswordErrors.current_password}
                helperText={resetPasswordErrors.current_password}
                sx={textFieldSx(resetPasswordErrors.current_password)}
              />
            </Box>
            <Typography variant="body2" sx={{ color: "#555" }}>A new temporary password will be shown once. The previous password will stop working.</Typography>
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
                "GENERATE TEMPORARY PASSWORD"
              )}
            </Button>
          </Box>
        </DialogContent>
      </Dialog>

      {/* ===== Reusable Action Confirmation Dialog ===== */}
      <Dialog open={Boolean(temporaryCredential)} onClose={() => {}} maxWidth="xs" fullWidth>
        <DialogContent sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Temporary Password</Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            For {temporaryCredential?.username}. Give this password privately to the account holder.
            It is shown only now and must be changed on first login.
          </Typography>
          <TextField label="Temporary password" value={temporaryCredential?.password || ""}
            fullWidth InputProps={{ readOnly: true }} sx={{ mb: 2 }} />
          <Button variant="contained" fullWidth sx={primaryBtnSx}
            onClick={() => setTemporaryCredential(null)}>Done</Button>
        </DialogContent>
      </Dialog>
      <Dialog
        open={openActionConfirm}
        onClose={() => {
          if (!loading) {
            setOpenActionConfirm(false);
            setShowStatusPassword(false);
          }
        }}
        maxWidth={confirmAction === "deactivate" ? "sm" : "xs"}
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            boxShadow: "0 12px 40px rgba(0, 0, 0, 0.14)",
            overflow: "hidden",
          },
        }}
      >
        {confirmAction === "deactivate" ? (
          <>
            <DialogTitle
              sx={{
                p: 2.5,
                pb: 2,
                borderBottom: "1px solid #f0f0f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1.5,
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <Box
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: 2,
                    bgcolor: "#f8fafc",
                    border: "1px solid #f1f5f9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: selectedAccount?.is_active ? "#dc2626" : "#059669",
                    flexShrink: 0,
                  }}
                >
                  {selectedAccount?.is_active ? (
                    <PersonOffOutlinedIcon sx={{ fontSize: 21 }} />
                  ) : (
                    <HowToRegOutlinedIcon sx={{ fontSize: 21 }} />
                  )}
                </Box>
                <Box>
                  <Typography sx={{ fontWeight: 800, fontSize: "1.15rem", color: "#000000", lineHeight: 1.25 }}>
                    {selectedAccount?.is_active ? "Deactivate Account" : "Reactivate Account"}
                  </Typography>
                  <Typography variant="body2" sx={{ color: "#64748b", fontSize: "0.83rem", mt: 0.25 }}>
                    {selectedAccount?.is_active
                      ? "Temporarily revoke portal sign-in access for this account."
                      : "Restore portal sign-in access for this account."}
                  </Typography>
                </Box>
              </Box>
              <IconButton
                size="small"
                disabled={loading}
                onClick={() => {
                  if (!loading) {
                    setOpenActionConfirm(false);
                    setShowStatusPassword(false);
                  }
                }}
                sx={{ color: "#64748b" }}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>

            <DialogContent sx={{ p: 3, "&.MuiDialogContent-root": { pt: 3 } }}>
              <Stack spacing={2}>
                {errorMsg && openActionConfirm && (
                  <Alert
                    severity="error"
                    sx={{ borderRadius: 2 }}
                    onClose={() => setErrorMsg("")}
                  >
                    {errorMsg}
                  </Alert>
                )}

                {/* Target Account Summary Card */}
                <Box
                  sx={{
                    bgcolor: "#fbf7f6",
                    border: "1px solid #ead8d6",
                    borderRadius: 2,
                    p: 2,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 1.5,
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                    <Avatar
                      src={selectedAccount?.profile_picture_url || undefined}
                      sx={{
                        width: 44,
                        height: 44,
                        bgcolor: "#9F423C",
                        fontWeight: 700,
                        fontSize: "0.95rem",
                      }}
                    >
                      {`${selectedAccount?.first_name?.[0] || ""}${selectedAccount?.last_name?.[0] || ""}`.toUpperCase() ||
                        (selectedAccount?.username?.[0] || "U").toUpperCase()}
                    </Avatar>
                    <Box>
                      <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", color: "#000000", lineHeight: 1.25 }}>
                        {`${selectedAccount?.first_name || ""} ${selectedAccount?.last_name || ""}`.trim() ||
                          selectedAccount?.username ||
                          "Selected Account"}
                      </Typography>
                      <Typography sx={{ fontSize: "0.8rem", color: "#64748b", fontWeight: 500 }}>
                        @{selectedAccount?.username || "account"}
                        {selectedAccount?.email ? ` • ${selectedAccount.email}` : ""}
                      </Typography>
                    </Box>
                  </Box>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Chip
                      size="small"
                      label={getRoleLabel(selectedAccount?.role)}
                      sx={{
                        fontWeight: 700,
                        fontSize: "0.72rem",
                        bgcolor: "#fff",
                        border: "1px solid #e2e8f0",
                        color: "#334155",
                      }}
                    />
                    <Chip
                      size="small"
                      label={selectedAccount?.is_active ? "Currently Active" : "Deactivated"}
                      sx={{
                        fontWeight: 700,
                        fontSize: "0.72rem",
                        bgcolor: selectedAccount?.is_active ? "#ecfdf5" : "#fef2f2",
                        color: selectedAccount?.is_active ? "#047857" : "#b91c1c",
                        border: selectedAccount?.is_active ? "1px solid #a7f3d0" : "1px solid #fecaca",
                      }}
                    />
                  </Stack>
                </Box>

                <Alert
                  severity={selectedAccount?.is_active ? "warning" : "success"}
                  sx={{ borderRadius: 2 }}
                >
                  {selectedAccount?.is_active
                    ? "Once deactivated, this account holder will immediately lose sign-in access until reactivated by a Super Admin."
                    : "Once reactivated, this account holder will be able to sign in to the portal again."}
                </Alert>

                {!selectedAccount?.is_active && selectedAccount?.deactivation_reason && (
                  <Box
                    sx={{
                      p: 1.75,
                      borderRadius: 2,
                      bgcolor: "#f8fafc",
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: "0.73rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                        color: "#64748b",
                        mb: 0.4,
                      }}
                    >
                      Previous Deactivation Reason
                    </Typography>
                    <Typography variant="body2" sx={{ color: "#1e293b", fontWeight: 500, overflowWrap: "anywhere" }}>
                      {selectedAccount.deactivation_reason}
                    </Typography>
                  </Box>
                )}

                {/* Reason Input */}
                <Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", mb: 0.6 }}>
                    <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#000000" }}>
                      {selectedAccount?.is_active ? "Reason for Deactivation" : "Reason for Reactivation"}{" "}
                      <Box component="span" sx={{ color: "#dc2626" }}>*</Box>
                    </Typography>
                    <Typography sx={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 600 }}>
                      {statusChangeData.reason.length} / 500
                    </Typography>
                  </Box>
                  <TextField
                    value={statusChangeData.reason}
                    multiline
                    minRows={2}
                    maxRows={4}
                    fullWidth
                    required
                    placeholder={
                      selectedAccount?.is_active
                        ? "e.g., End of staff assignment or temporary leave"
                        : "e.g., Returned to active barangay duty"
                    }
                    inputProps={{ maxLength: 500 }}
                    helperText="Recorded in Audit Trails for accountability."
                    onChange={(event) => {
                      setStatusChangeData((prev) => ({ ...prev, reason: event.target.value }));
                      setErrorMsg("");
                    }}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: 2,
                        bgcolor: "#fff",
                        "&.Mui-focused fieldset": { borderColor: "#9F423C" },
                      },
                      "& .MuiFormHelperText-root": { mx: 0.5, color: "#64748b" },
                    }}
                  />
                </Box>

                {/* Password Confirmation Input */}
                <Box>
                  <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                    Your Current Password <Box component="span" sx={{ color: "#dc2626" }}>*</Box>
                  </Typography>
                  <TextField
                    type={showStatusPassword ? "text" : "password"}
                    size="small"
                    fullWidth
                    required
                    placeholder="Enter your Super Admin password to authorize"
                    autoComplete="current-password"
                    value={statusChangeData.current_password}
                    helperText="Confirm your identity to change this account's status."
                    onChange={(event) => {
                      setStatusChangeData((prev) => ({ ...prev, current_password: event.target.value }));
                      setErrorMsg("");
                    }}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        !loading &&
                        statusChangeData.reason.trim() &&
                        statusChangeData.current_password
                      ) {
                        handleActionConfirm();
                      }
                    }}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <LockOutlinedIcon sx={{ fontSize: 18, color: "#94a3b8" }} />
                        </InputAdornment>
                      ),
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            size="small"
                            edge="end"
                            onClick={() => setShowStatusPassword((prev) => !prev)}
                            tabIndex={-1}
                            sx={{ color: "#64748b" }}
                          >
                            {showStatusPassword ? (
                              <VisibilityOffIcon fontSize="small" />
                            ) : (
                              <VisibilityIcon fontSize="small" />
                            )}
                          </IconButton>
                        </InputAdornment>
                      ),
                    }}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: 2,
                        minHeight: 44,
                        bgcolor: "#fff",
                        "&.Mui-focused fieldset": { borderColor: "#9F423C" },
                      },
                      "& .MuiFormHelperText-root": { mx: 0.5, color: "#64748b" },
                    }}
                  />
                </Box>
              </Stack>
            </DialogContent>

            <DialogActions
              sx={{
                px: 3,
                py: 2,
                borderTop: "1px solid #f0f0f0",
                justifyContent: "space-between",
              }}
            >
              <Button
                onClick={() => {
                  setOpenActionConfirm(false);
                  setShowStatusPassword(false);
                }}
                variant="outlined"
                disabled={loading}
                sx={{
                  textTransform: "none",
                  borderRadius: 2,
                  fontWeight: 600,
                  color: "#64748b",
                  borderColor: "#cbd5e1",
                  px: 2.5,
                  "&:hover": { borderColor: "#94a3b8", bgcolor: "#f8fafc" },
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleActionConfirm}
                variant="contained"
                disabled={loading || !statusChangeData.reason.trim() || !statusChangeData.current_password}
                sx={{
                  textTransform: "none",
                  borderRadius: 2,
                  fontWeight: 600,
                  boxShadow: "none",
                  px: 3,
                  bgcolor: selectedAccount?.is_active ? "#b91c1c" : "#15803d",
                  "&:hover": {
                    bgcolor: selectedAccount?.is_active ? "#991b1b" : "#166534",
                  },
                }}
              >
                {loading ? (
                  <>
                    <CircularProgress size={18} sx={{ mr: 1, color: "white" }} />
                    {selectedAccount?.is_active ? "Deactivating..." : "Reactivating..."}
                  </>
                ) : selectedAccount?.is_active ? (
                  "Deactivate Account"
                ) : (
                  "Reactivate Account"
                )}
              </Button>
            </DialogActions>
          </>
        ) : (
          <DialogContent sx={{ p: { xs: 3, sm: 4 }, textAlign: "center" }}>
            {errorMsg && openActionConfirm && (
              <Alert
                severity="error"
                sx={{ mb: 2.5, borderRadius: 2, textAlign: "left" }}
                onClose={() => setErrorMsg("")}
              >
                {errorMsg}
              </Alert>
            )}

            <Typography
              variant="h6"
              sx={{ fontWeight: 800, color: "#000000", mb: 1.5 }}
            >
              {getConfirmHeader()}
            </Typography>

            <Typography variant="body2" sx={{ color: "#475569", mb: 3 }}>
              Are you sure you want to proceed with this action?
            </Typography>

            <Box sx={{ display: "flex", gap: 1.5, justifyContent: "center", flexWrap: "wrap" }}>
              <Button
                onClick={() => setOpenActionConfirm(false)}
                variant="outlined"
                disabled={loading}
                sx={{
                  textTransform: "none",
                  borderRadius: 2,
                  fontWeight: 600,
                  color: "#64748b",
                  borderColor: "#cbd5e1",
                  px: 3.5,
                  "&:hover": { borderColor: "#94a3b8", bgcolor: "#f8fafc" },
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleActionConfirm}
                variant="contained"
                disabled={loading}
                sx={{
                  textTransform: "none",
                  borderRadius: 2,
                  fontWeight: 600,
                  boxShadow: "none",
                  bgcolor: "#9F423C",
                  color: "white",
                  px: 3.5,
                  "&:hover": { bgcolor: "#803430" },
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
            </Box>
          </DialogContent>
        )}
      </Dialog>

      {/* Floating Notification Toast */}
      <Snackbar
        open={Boolean(successMsg)}
        autoHideDuration={4000}
        onClose={() => setSuccessMsg("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert severity="success" variant="filled" onClose={() => setSuccessMsg("")}>
          {successMsg}
        </Alert>
      </Snackbar>
      <Snackbar
        open={Boolean(errorMsg && !openDialog && !openUpdateDialog && !openResetPassword && !openActionConfirm)}
        autoHideDuration={4500}
        onClose={() => setErrorMsg("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert severity="error" variant="filled" onClose={() => setErrorMsg("")}>
          {errorMsg}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default SuperAdminAccount;
