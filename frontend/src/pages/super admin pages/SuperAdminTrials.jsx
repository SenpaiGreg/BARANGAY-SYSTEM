import React, { useEffect, useState } from "react";
import {
  Box,
  Paper,
  Typography,
  Button,
  Stack,
  CircularProgress,
  Chip,
  TextField,
  InputAdornment,
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  IconButton,
  Grid,
} from "@mui/material";
import HistoryIcon from "@mui/icons-material/History";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import CloseIcon from "@mui/icons-material/Close";
import LanguageIcon from "@mui/icons-material/Language";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import SecurityOutlinedIcon from "@mui/icons-material/SecurityOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import API from "../../api/axiosConfig";

function SuperAdminTrials() {
  const [trails, setTrails] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [activeStatus, setActiveStatus] = useState("all");
  const [activeCategory, setActiveCategory] = useState("all");
  const [selectedTrail, setSelectedTrail] = useState(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const fieldLabels = {
    resident_no: "Resident No",
    username: "Username",
    first_name: "First Name",
    middle_name: "Middle Name",
    last_name: "Last Name",
    suffix: "Suffix",
    email: "Email Address",
    email_address: "Email Address",
    role: "System Role",
    birth_date: "Birth Date",
    gender: "Gender",
    civil_status: "Civil Status",
    address: "Address",
    house_block_lot_no: "House / Block / Lot",
    street_purok_sitio_subd: "Street / Purok / Sitio",
    barangay: "Barangay",
    city_municipality: "City / Municipality",
    province: "Province",
    employment_status: "Employment Status",
    contact_no: "Contact No",
    place_of_birth: "Place of Birth",
    height: "Height",
    weight: "Weight",
    religion: "Religion",
    educational_attainment: "Education",
    life_status: "Life Status",
    sector: "Sector",
  };

  const formatValue = (value) => {
    if (value === null || value === undefined || value === "") return "-";
    if (typeof value === "object") {
      try {
        return JSON.stringify(value);
      } catch {
        return String(value);
      }
    }
    return String(value);
  };

  const formatDateTime = (value) => {
    if (!value) return "-";
    try {
      const d = new Date(value);
      if (isNaN(d.getTime())) return value;
      return d.toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });
    } catch {
      return value;
    }
  };

  const formatDate = (value) => {
    if (!value) return "-";
    try {
      const d = new Date(value);
      if (isNaN(d.getTime())) return value;
      return d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return value;
    }
  };

  const formatTime = (value) => {
    if (!value) return "";
    try {
      const d = new Date(value);
      if (isNaN(d.getTime())) return "";
      return d.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });
    } catch {
      return "";
    }
  };

  const getDisplayName = (user) => {
    if (!user) return "-";
    const name = `${user.first_name || ""} ${user.last_name || ""}`.trim();
    return name || user.username || "-";
  };

  const getInitials = (user) => {
    const name = getDisplayName(user);
    if (!name || name === "-") return "?";
    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("");
  };

  const formatRole = (role) => {
    if (!role) return "Admin";
    const r = String(role).toLowerCase().replace(/[\s_-]/g, "");
    if (r.includes("super")) return "Super Admin";
    if (r.includes("admin")) return "Admin";
    return String(role);
  };

  const getReviewRows = (trail) => {
    const before = trail?.original_data && typeof trail.original_data === "object" ? trail.original_data : {};
    const after = trail?.resulting_data && typeof trail.resulting_data === "object"
      ? trail.resulting_data
      : (trail?.proposed_data && typeof trail.proposed_data === "object" ? trail.proposed_data : {});

    const allKeys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
    const excludedKeys = ["id", "password", "user_id", "household_id", "resident_id", "created_at", "updated_at", "profile_picture", "profile_picture_url"];

    return allKeys
      .filter((k) => !excludedKeys.includes(k) && typeof before[k] !== "object" && typeof after[k] !== "object")
      .map((key) => ({
        key,
        label: fieldLabels[key] || key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        before: before[key],
        after: after[key],
        changed: formatValue(before[key]) !== formatValue(after[key]),
      }));
  };

  const fetchTrails = async () => {
    setLoading(true);
    try {
      const response = await API.get("/audit-trails/");
      if (response.data?.success) {
        setTrails(response.data.trails || []);
      }
    } catch (error) {
      console.error("Failed to fetch audit trails:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrails();
    const intervalId = setInterval(() => {
      fetchTrails();
    }, 30000);
    return () => clearInterval(intervalId);
  }, []);

  const handleDateChange = (setter) => (e) => {
    let val = typeof e === "string" ? e : e.target.value;
    if (val) {
      const parts = val.split("-");
      if (parts[0] && parts[0].length > 4) {
        parts[0] = parts[0].slice(0, 4);
        val = parts.join("-");
      }
    }
    setter(val);
  };

  const categoryCounts = {
    all: trails.length,
    resident: trails.filter((t) => (t.category || t.type) === "resident").length,
    household: trails.filter((t) => (t.category || t.type) === "household").length,
    document: trails.filter((t) => (t.category || t.type) === "document").length,
    account: trails.filter((t) => ["account", "settings"].includes(t.category || t.type)).length,
    security: trails.filter((t) => (t.category || t.type) === "security").length,
  };

  const statusCounts = {
    all: trails.length,
    approved: trails.filter((t) => ["approved", "completed"].includes(t.status?.toLowerCase())).length,
    declined: trails.filter((t) => ["declined", "failed"].includes(t.status?.toLowerCase())).length,
    pending: trails.filter((t) => t.status?.toLowerCase() === "pending").length,
  };

  const filteredTrails = trails.filter((item) => {
    const itemCat = item.category || item.type || "resident";
    if (activeCategory !== "all") {
      if (activeCategory === "account") {
        if (!["account", "settings"].includes(itemCat)) return false;
      } else if (itemCat !== activeCategory) {
        return false;
      }
    }

    if (activeStatus !== "all") {
      const s = item.status?.toLowerCase();
      if (activeStatus === "approved" && !["approved", "completed"].includes(s)) return false;
      if (activeStatus === "declined" && !["declined", "failed"].includes(s)) return false;
      if (activeStatus === "pending" && s !== "pending") return false;
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const searchable =
        `${item.resident_name || ""} ${item.target_name || ""} ${item.action || ""} ${item.status || ""} ${item.requested_by || ""} ${item.processed_by || ""} ${item.request_reason || ""} ${item.decision_reason || ""} ${item.request_ip || ""} ${item.processed_ip || ""}`.toLowerCase();
      if (!searchable.includes(q)) {
        return false;
      }
    }

    const createdDate = item.created_at ? new Date(item.created_at) : null;
    if (startDate && createdDate) {
      const start = new Date(`${startDate}T00:00:00`);
      if (!isNaN(start.getTime()) && createdDate < start) {
        return false;
      }
    }
    if (endDate && createdDate) {
      const end = new Date(`${endDate}T23:59:59`);
      if (!isNaN(end.getTime()) && createdDate > end) {
        return false;
      }
    }

    return true;
  });

  const getActionBadge = (action) => {
    const act = (action || "").toUpperCase();
    let bg = "#f5f5f5";
    let color = "#555";
    let border = "#ddd";

    if (act.includes("REGISTER RESIDENT") || act.includes("REGISTER HOUSEHOLD")) {
      bg = "#e8f5e9";
      color = "#2e7d32";
      border = "#a5d6a7";
    } else if (act.includes("UPDATE RESIDENT") || act.includes("UPDATE HOUSEHOLD")) {
      bg = "#e3f2fd";
      color = "#1565c0";
      border = "#90caf9";
    } else if (act.includes("REMOVE MEMBER")) {
      bg = "#fff3e0";
      color = "#e65100";
      border = "#ffcc80";
    } else if (act.includes("ARCHIVE")) {
      bg = "#ffebee";
      color = "#c62828";
      border = "#ef9a9a";
    } else if (act.includes("RESTORE")) {
      bg = "#e0f2f1";
      color = "#00695c";
      border = "#80cbc4";
    } else if (act.includes("ISSUE DOCUMENT")) {
      bg = "#f3e5f5";
      color = "#6a1b9a";
      border = "#ce93d8";
    } else if (act.includes("UPDATE PROFILE") || act.includes("UPDATE ACCOUNT") || act.includes("CREATE ACCOUNT") || act.includes("UPDATE ROLE") || act.includes("RESET PASSWORD") || act.includes("ACTIVATE") || act.includes("DEACTIVATE")) {
      bg = "#ede7f6";
      color = "#4527a0";
      border = "#b39ddb";
    } else if (act.includes("SETTINGS")) {
      bg = "#eceff1";
      color = "#37474f";
      border = "#b0bec5";
    } else if (act.includes("USER LOGIN") || act.includes("USER LOGOUT")) {
      bg = "#e0f7fa";
      color = "#00838f";
      border = "#80deea";
    } else if (act.includes("FAILED LOGIN")) {
      bg = "#fbe9e7";
      color = "#d84315";
      border = "#ffab91";
    } else if (act.includes("EXPORT") || act.includes("IMPORT")) {
      bg = "#f3e5f5";
      color = "#4a148c";
      border = "#ba68c8";
    }

    return (
      <Box
        sx={{
          bgcolor: bg,
          color: color,
          px: 1.2,
          py: 0.4,
          borderRadius: "6px",
          fontWeight: 700,
          fontSize: "0.72rem",
          textTransform: "uppercase",
          letterSpacing: "0.4px",
          display: "inline-block",
          border: `1px solid ${border}`,
          whiteSpace: "nowrap",
        }}
      >
        {act}
      </Box>
    );
  };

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
      {/* Header Row */}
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
          Audit Trails
        </Typography>
        <Button
          variant="contained"
          startIcon={<HistoryIcon />}
          onClick={fetchTrails}
          sx={{
            bgcolor: "#9F423C",
            "&:hover": { bgcolor: "#803430" },
            textTransform: "none",
            borderRadius: "8px",
            fontWeight: 700,
            px: 3,
            py: 1.1,
            boxShadow: "0 2px 6px rgba(159, 66, 60, 0.25)",
          }}
        >
          Refresh Log
        </Button>
      </Box>

      {/* Module Category Selector Tabs */}
      <Paper sx={{ mb: 2, borderRadius: 2, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
        <Tabs
          value={activeCategory}
          onChange={(_, value) => {
            setActiveCategory(value);
            setPage(0);
          }}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            px: 2,
            "& .MuiTab-root": { textTransform: "none", fontWeight: 700, minHeight: 48 },
            "& .Mui-selected": { color: "#9F423C !important" },
            "& .MuiTabs-indicator": { backgroundColor: "#9F423C" },
          }}
        >
          <Tab icon={<HistoryIcon fontSize="small" />} iconPosition="start" label={`All Modules (${categoryCounts.all})`} value="all" />
          <Tab icon={<PersonOutlineIcon fontSize="small" />} iconPosition="start" label={`Residents (${categoryCounts.resident})`} value="resident" />
          <Tab icon={<HomeOutlinedIcon fontSize="small" />} iconPosition="start" label={`Households (${categoryCounts.household})`} value="household" />
          <Tab icon={<DescriptionOutlinedIcon fontSize="small" />} iconPosition="start" label={`Documents (${categoryCounts.document})`} value="document" />
          <Tab icon={<AdminPanelSettingsOutlinedIcon fontSize="small" />} iconPosition="start" label={`Accounts & Settings (${categoryCounts.account})`} value="account" />
          <Tab icon={<SecurityOutlinedIcon fontSize="small" />} iconPosition="start" label={`Security & Export (${categoryCounts.security})`} value="security" />
        </Tabs>
      </Paper>

      {/* Status & Search Filter Card */}
      <Paper sx={{ mb: 3, borderRadius: 2, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
        <Stack
          direction={{ xs: "column", lg: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", lg: "center" }}
          sx={{ px: 2, py: 1.5, gap: 2 }}
        >
          <Tabs
            value={activeStatus}
            onChange={(_, value) => {
              setActiveStatus(value);
              setPage(0);
            }}
            sx={{
              "& .MuiTab-root": { textTransform: "none", fontWeight: 600, fontSize: "0.85rem" },
              "& .Mui-selected": { color: "#9F423C !important" },
              "& .MuiTabs-indicator": { backgroundColor: "#9F423C" },
            }}
          >
            <Tab label={`All Status (${statusCounts.all})`} value="all" />
            <Tab label={`Approved / Done (${statusCounts.approved})`} value="approved" />
            <Tab label={`Declined / Failed (${statusCounts.declined})`} value="declined" />
            <Tab label={`Pending Review (${statusCounts.pending})`} value="pending" />
          </Tabs>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems="center" flexWrap="wrap">
            <TextField
              size="small"
              placeholder="Search audit logs..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(0);
              }}
              sx={{ width: { xs: "100%", sm: 220 } }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ color: "#888" }} />
                  </InputAdornment>
                ),
              }}
            />

            <TextField
              size="small"
              type="date"
              label="Start Date"
              value={startDate}
              onChange={handleDateChange((val) => {
                setStartDate(val);
                setPage(0);
              })}
              inputProps={{ max: "9999-12-31", min: "1000-01-01" }}
              InputLabelProps={{ shrink: true }}
              sx={{ width: { xs: "100%", sm: 150 } }}
            />

            <TextField
              size="small"
              type="date"
              label="End Date"
              value={endDate}
              onChange={handleDateChange((val) => {
                setEndDate(val);
                setPage(0);
              })}
              inputProps={{ max: "9999-12-31", min: "1000-01-01" }}
              InputLabelProps={{ shrink: true }}
              sx={{ width: { xs: "100%", sm: 150 } }}
            />

            {(startDate || endDate) && (
              <Button
                size="small"
                onClick={() => {
                  setStartDate("");
                  setEndDate("");
                  setPage(0);
                }}
                sx={{
                  textTransform: "none",
                  color: "#9F423C",
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                  border: "1px solid #9F423C",
                  borderRadius: 1,
                  px: 1.5,
                  "&:hover": {
                    bgcolor: "rgba(159, 66, 60, 0.08)",
                  },
                }}
              >
                Clear
              </Button>
            )}
          </Stack>
        </Stack>
      </Paper>

      {/* Table Container */}
      <TableContainer component={Paper} sx={{ borderRadius: 2, boxShadow: "0 4px 12px rgba(0,0,0,0.05)" }}>
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <CircularProgress sx={{ color: "#9F423C" }} />
          </Box>
        ) : (
          <>
            <Table>
              <TableHead sx={{ bgcolor: "#f1f3f7" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Action</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Subject / Target</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>User & IP</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Approved By</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Date & Time</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700 }}>Details</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredTrails.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 6, color: "#777" }}>
                      No audit records found matching the selected filter criteria.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTrails
                    .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                    .map((item) => {
                      const isAuthOrDirect = ["security", "document"].includes(item.category || item.type) || 
                                             item.action?.includes("LOGIN") || 
                                             item.action?.includes("EXPORT") || 
                                             item.action?.includes("IMPORT") || 
                                             item.action?.includes("DOCUMENT");
                      
                      let statusDisplay = (item.status || "completed").toUpperCase();
                      let statusColor = "default";
                      if (item.action?.includes("LOGIN")) {
                        if (item.status === "failed") {
                          statusDisplay = "FAILED";
                          statusColor = "error";
                        } else {
                          statusDisplay = "SUCCESS";
                          statusColor = "success";
                        }
                      } else if (item.action?.includes("DOCUMENT")) {
                        statusDisplay = "ISSUED";
                        statusColor = "secondary";
                      } else if (["approved", "completed"].includes(item.status?.toLowerCase())) {
                        statusDisplay = item.status === "approved" ? "APPROVED" : "SUCCESS";
                        statusColor = "success";
                      } else if (["declined", "failed"].includes(item.status?.toLowerCase())) {
                        statusDisplay = item.status === "declined" ? "DECLINED" : "FAILED";
                        statusColor = "error";
                      } else if (item.status?.toLowerCase() === "pending") {
                        statusDisplay = "PENDING";
                        statusColor = "warning";
                      }

                      return (
                        <TableRow key={item.id} hover>
                          <TableCell>
                            {getActionBadge(item.action)}
                          </TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>
                            <Typography variant="body2" sx={{ fontWeight: 700, color: "#333" }}>
                              {item.action?.includes("LOGIN")
                                ? "System Portal"
                                : item.action?.includes("EXPORT")
                                ? "Resident Database"
                                : item.target_name || item.resident_name || "-"}
                            </Typography>
                            {item.target_id && !item.action?.includes("LOGIN") && (
                              <Typography variant="caption" sx={{ color: "#777" }}>
                                Ref: {item.target_id}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={1} alignItems="center">
                              <Avatar
                                src={item.requested_by_user?.profile_picture_url || ""}
                                sx={{ width: 28, height: 28, fontSize: "0.75rem", bgcolor: "#9F423C" }}
                              >
                                {getInitials(item.requested_by_user)}
                              </Avatar>
                              <Box>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                  {getDisplayName(item.requested_by_user) || item.requested_by}
                                </Typography>
                                <Stack direction="row" spacing={0.8} alignItems="center">
                                  {item.requested_by_user?.role && (
                                    <Typography variant="caption" sx={{ color: "#777", textTransform: "capitalize" }}>
                                      {formatRole(item.requested_by_user.role)}
                                    </Typography>
                                  )}
                                  <Chip
                                    label={`IP: ${item.request_ip || "127.0.0.1"}`}
                                    size="small"
                                    variant="outlined"
                                    sx={{ height: 18, fontSize: "0.65rem", color: "#666" }}
                                  />
                                </Stack>
                              </Box>
                            </Stack>
                          </TableCell>
                          <TableCell>
                            {item.processed_by_user ? (
                              <Stack direction="row" spacing={1} alignItems="center">
                                <Avatar
                                  src={item.processed_by_user?.profile_picture_url || ""}
                                  sx={{ width: 28, height: 28, fontSize: "0.75rem", bgcolor: "#1976d2" }}
                                >
                                  {getInitials(item.processed_by_user)}
                                </Avatar>
                                <Box>
                                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                    {getDisplayName(item.processed_by_user)}
                                  </Typography>
                                  <Typography variant="caption" sx={{ color: "#777", display: "block" }}>
                                    {formatDateTime(item.processed_at)}
                                  </Typography>
                                  <Chip
                                    label={`IP: ${item.processed_ip || "127.0.0.1"}`}
                                    size="small"
                                    variant="outlined"
                                    sx={{ height: 18, fontSize: "0.65rem", color: "#1976d2", borderColor: "#90caf9" }}
                                  />
                                </Box>
                              </Stack>
                            ) : item.status === "pending" ? (
                              <Typography variant="caption" sx={{ color: "#888", fontStyle: "italic" }}>
                                Pending Super Admin
                              </Typography>
                            ) : (
                              <Typography variant="body2" sx={{ color: "#888" }}>
                                —
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              {formatDate(item.created_at)}
                            </Typography>
                            <Typography variant="caption" sx={{ color: "#666", display: "flex", alignItems: "center", gap: 0.5 }}>
                              <AccessTimeIcon sx={{ fontSize: "0.85rem" }} />
                              {formatTime(item.created_at)}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={statusDisplay}
                              color={statusColor}
                              variant={["DECLINED", "FAILED"].includes(statusDisplay) ? "outlined" : "filled"}
                              sx={{ fontWeight: 700, fontSize: "0.72rem" }}
                            />
                          </TableCell>
                          <TableCell align="center">
                            <Button
                              variant="outlined"
                              size="small"
                              startIcon={<VisibilityIcon />}
                              onClick={() => setSelectedTrail(item)}
                              sx={{
                                textTransform: "none",
                                color: "#666",
                                borderColor: "#ccc",
                                borderRadius: 1.5,
                                fontWeight: 600,
                                "&:hover": {
                                  borderColor: "#9F423C",
                                  color: "#9F423C",
                                  bgcolor: "rgba(159, 66, 60, 0.04)",
                                },
                              }}
                            >
                              Review
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                )}
              </TableBody>
            </Table>
            {filteredTrails.length > 0 && (
              <TablePagination
                rowsPerPageOptions={[5, 10, 25, 50]}
                component="div"
                count={filteredTrails.length}
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={(_, newPage) => setPage(newPage)}
                onRowsPerPageChange={(e) => {
                  setRowsPerPage(parseInt(e.target.value, 10));
                  setPage(0);
                }}
              />
            )}
          </>
        )}
      </TableContainer>

      {/* Tailored Audit Review Modal Dialog */}
      <Dialog
        open={Boolean(selectedTrail)}
        onClose={() => setSelectedTrail(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ pb: 1, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800, color: "#9F423C" }}>
              Audit Record Review
            </Typography>
            <Typography variant="caption" sx={{ color: "#666" }}>
              {selectedTrail?.action?.toUpperCase()} • {formatDateTime(selectedTrail?.created_at)}
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setSelectedTrail(null)}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {selectedTrail && (
            <Stack spacing={2.5}>
              {/* Card 1: User & System Information */}
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                <Stack direction={{ xs: "column", sm: selectedTrail.processed_by_user || selectedTrail.status === "pending" ? "row" : "column" }} spacing={2}>
                  {/* User Box */}
                  <Box sx={{ flex: 1, p: 1.5, bgcolor: "#fafafa", borderRadius: 1.5 }}>
                    <Typography variant="caption" sx={{ color: "#666", fontWeight: 700, textTransform: "uppercase" }}>
                      User / Initiator
                    </Typography>
                    <Stack
                      direction="row"
                      spacing={1.5}
                      alignItems="center"
                      sx={{ mt: 1, mb: 1.5 }}
                    >
                      <Avatar
                        src={selectedTrail.requested_by_user?.profile_picture_url || ""}
                        sx={{ bgcolor: "#9F423C" }}
                      >
                        {getInitials(selectedTrail.requested_by_user)}
                      </Avatar>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {getDisplayName(selectedTrail.requested_by_user) || selectedTrail.requested_by}
                        </Typography>
                        <Typography variant="caption" sx={{ color: "#666" }}>
                          @{selectedTrail.requested_by_user?.username || selectedTrail.requested_by} • {formatRole(selectedTrail.requested_by_user?.role)}
                        </Typography>
                      </Box>
                    </Stack>
                    <Divider sx={{ my: 1 }} />
                    <Stack spacing={0.5}>
                      <Typography variant="caption" sx={{ color: "#555", display: "flex", alignItems: "center", gap: 0.8 }}>
                        <AccessTimeIcon sx={{ fontSize: 16, color: "#888" }} />
                        <strong>Timestamp:</strong> {formatDateTime(selectedTrail.created_at)}
                      </Typography>
                      <Typography variant="caption" sx={{ color: "#555", display: "flex", alignItems: "center", gap: 0.8 }}>
                        <LanguageIcon sx={{ fontSize: 16, color: "#888" }} />
                        <strong>Network IP:</strong> {selectedTrail.request_ip || "127.0.0.1"}
                      </Typography>
                    </Stack>
                  </Box>

                  {/* Reviewer / Approver Box (only for 2-step requests) */}
                  {(selectedTrail.processed_by_user || selectedTrail.status === "pending") && (
                    <Box sx={{ flex: 1, p: 1.5, bgcolor: "#fafafa", borderRadius: 1.5 }}>
                      <Typography variant="caption" sx={{ color: "#666", fontWeight: 700, textTransform: "uppercase" }}>
                        Approving Super Admin
                      </Typography>
                      {selectedTrail.processed_by_user ? (
                        <>
                          <Stack
                            direction="row"
                            spacing={1.5}
                            alignItems="center"
                            sx={{ mt: 1, mb: 1.5 }}
                          >
                            <Avatar
                              src={selectedTrail.processed_by_user?.profile_picture_url || ""}
                              sx={{ bgcolor: "#1976d2" }}
                            >
                              {getInitials(selectedTrail.processed_by_user)}
                            </Avatar>
                            <Box>
                              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                {getDisplayName(selectedTrail.processed_by_user)}
                              </Typography>
                              <Typography variant="caption" sx={{ color: "#666" }}>
                                @{selectedTrail.processed_by_user?.username || selectedTrail.processed_by} • Super Admin
                              </Typography>
                            </Box>
                          </Stack>
                          <Divider sx={{ my: 1 }} />
                          <Stack spacing={0.5}>
                            <Typography variant="caption" sx={{ color: "#555", display: "flex", alignItems: "center", gap: 0.8 }}>
                              <AccessTimeIcon sx={{ fontSize: 16, color: "#888" }} />
                              <strong>Approved Date:</strong> {formatDateTime(selectedTrail.processed_at)}
                            </Typography>
                            <Typography variant="caption" sx={{ color: "#555", display: "flex", alignItems: "center", gap: 0.8 }}>
                              <LanguageIcon sx={{ fontSize: 16, color: "#888" }} />
                              <strong>Approver IP:</strong> {selectedTrail.processed_ip || "127.0.0.1"}
                            </Typography>
                          </Stack>
                        </>
                      ) : (
                        <Typography
                          variant="body2"
                          sx={{ mt: 2, color: "#888", fontStyle: "italic" }}
                        >
                          Pending Super Admin review
                        </Typography>
                      )}
                    </Box>
                  )}
                </Stack>
              </Paper>

              {/* Card 2: DEDICATED AUTHENTICATION / LOGIN DETAILS */}
              {(selectedTrail.action?.includes("LOGIN") || selectedTrail.action?.includes("LOGOUT") || selectedTrail.action?.includes("PASSWORD CHANGE")) && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: selectedTrail.status === "failed" ? "#fff5f5" : "#f0fdf4", borderColor: selectedTrail.status === "failed" ? "#fecaca" : "#bbf7d0" }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5, color: selectedTrail.status === "failed" ? "#b91c1c" : "#15803d" }}>
                    Authentication & Login Details
                  </Typography>
                  <Stack spacing={1.5}>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Attempted Username</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>
                        @{selectedTrail.details?.username || selectedTrail.details?.attempted_username || selectedTrail.target_name || selectedTrail.requested_by}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Authentication Result</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: selectedTrail.status === "failed" ? "#dc2626" : "#16a34a" }}>
                        {selectedTrail.status === "failed" ? "Failed Login Attempt" : "Successful Login"}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>User Role</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#4338ca" }}>
                        {formatRole(selectedTrail.requested_by_user?.role || selectedTrail.details?.role || "Admin")}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Client Network IP</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.request_ip || "127.0.0.1"}</Typography>
                    </Box>
                    {selectedTrail.reason && (
                      <Box>
                        <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Failure Reason</Typography>
                        <Typography variant="body2" sx={{ color: "#dc2626", fontWeight: 700 }}>{selectedTrail.reason}</Typography>
                      </Box>
                    )}
                  </Stack>
                </Paper>
              )}

              {/* Card 3: DEDICATED DATA EXPORT / IMPORT DETAILS */}
              {(selectedTrail.action?.includes("EXPORT") || selectedTrail.action?.includes("IMPORT")) && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: "#faf5ff", borderColor: "#e9d5ff" }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5, color: "#6b21a8" }}>
                    Data Export / Import Summary
                  </Typography>
                  <Stack spacing={1.5}>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Operation</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.action}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Database Subject</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>Resident Population Dataset</Typography>
                    </Box>
                    {selectedTrail.details?.file_type && (
                      <Box>
                        <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>File Format</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.details.file_type}</Typography>
                      </Box>
                    )}
                    {selectedTrail.details?.total_records !== undefined && (
                      <Box>
                        <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Total Records Exported</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "#047857" }}>{selectedTrail.details.total_records} residents</Typography>
                      </Box>
                    )}
                    {selectedTrail.details?.created_records !== undefined && (
                      <Box>
                        <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>New Records Created</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "#047857" }}>{selectedTrail.details.created_records} residents</Typography>
                      </Box>
                    )}
                  </Stack>
                </Paper>
              )}

              {/* Card 4: DEDICATED DOCUMENT ISSUANCE DETAILS */}
              {(selectedTrail.category === "document" || selectedTrail.type === "document" || selectedTrail.action?.includes("DOCUMENT")) && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: "#faf5ff", borderColor: "#d8b4fe" }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5, color: "#6b21a8" }}>
                    Document Issuance Summary
                  </Typography>
                  <Stack spacing={1.5}>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Document Type</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.details?.document_type || "Barangay Certificate"}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Purpose of Request</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.details?.purpose || "General Requirement"}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Recipient Resident</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.details?.recipient_name || selectedTrail.target_name || selectedTrail.resident_name}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Resident No</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.details?.resident_no || selectedTrail.target_id || "-"}</Typography>
                    </Box>
                  </Stack>
                </Paper>
              )}

              {/* Card 5: DEDICATED ACCOUNT & SETTINGS DETAILS */}
              {(["account", "settings"].includes(selectedTrail.category || selectedTrail.type) || selectedTrail.action?.includes("ACCOUNT") || selectedTrail.action?.includes("ROLE") || selectedTrail.action?.includes("PASSWORD") || selectedTrail.action?.includes("SETTINGS") || selectedTrail.action?.includes("PROFILE")) && !selectedTrail.action?.includes("LOGIN") && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: "#f5f3ff", borderColor: "#c4b5fd" }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5, color: "#4c1d95" }}>
                    Account & Profile Operation Details
                  </Typography>
                  <Stack spacing={1.5}>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Account Name</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.target_name || selectedTrail.details?.username || "-"}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Action Performed</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.action}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Role</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#4338ca" }}>
                        {formatRole(selectedTrail.details?.role || selectedTrail.requested_by_user?.role || "Super Admin")}
                      </Typography>
                    </Box>
                    {selectedTrail.details?.old_role && (
                      <Box>
                        <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Previous Role</Typography>
                        <Typography variant="body2">{formatRole(selectedTrail.details.old_role)}</Typography>
                      </Box>
                    )}
                    {selectedTrail.details?.new_role && (
                      <Box>
                        <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>New Assigned Role</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "#4338ca" }}>{formatRole(selectedTrail.details.new_role)}</Typography>
                      </Box>
                    )}
                  </Stack>
                </Paper>
              )}

              {/* Card 6: Profile & Census Data Comparison Table (for updates) */}
              {getReviewRows(selectedTrail).length > 0 && !selectedTrail.action?.includes("LOGIN") && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5, color: "#9F423C" }}>
                    Data Changes & Profile Comparison
                  </Typography>
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: "1.2fr 1fr 1fr",
                      gap: 1,
                      mb: 1,
                    }}
                  >
                    <Typography variant="caption" sx={{ color: "#666", fontWeight: 700 }}>
                      Field
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#666", fontWeight: 700 }}>
                      Original / Before
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#666", fontWeight: 700 }}>
                      Proposed / Resulting
                    </Typography>
                  </Box>
                  <Divider sx={{ mb: 1.2 }} />
                  <Stack spacing={0.8}>
                    {getReviewRows(selectedTrail).map((row) => (
                      <Box
                        key={row.key}
                        sx={{
                          display: "grid",
                          gridTemplateColumns: "1.2fr 1fr 1fr",
                          gap: 1,
                          p: 1,
                          borderRadius: 1,
                          bgcolor: row.changed ? "#fff8ef" : "transparent",
                          border: row.changed
                            ? "1px solid #f0d8b5"
                            : "1px solid transparent",
                        }}
                      >
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "#333" }}>
                          {row.label}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "#555" }}>
                          {formatValue(row.before)}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{
                            color: row.changed ? "#9F423C" : "#111",
                            fontWeight: row.changed ? 700 : 500,
                          }}
                        >
                          {formatValue(row.after)}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                </Paper>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", pb: 2.5 }}>
          <Button
            variant="outlined"
            onClick={() => setSelectedTrail(null)}
            sx={{
              borderRadius: 2,
              px: 4,
              borderColor: "#ccc",
              color: "#333",
            }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default SuperAdminTrials;

