import React, { useEffect, useState, useCallback } from "react";
import {
  Paper,
  Typography,
  Box,
  Button,
  Chip,
  Stack,
  Alert,
  Snackbar,
  CircularProgress,
  Tabs,
  Tab,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Grid,
  Divider,
  Avatar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  InputAdornment,
  Tooltip,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import RateReviewIcon from "@mui/icons-material/RateReview";
import HistoryIcon from "@mui/icons-material/History";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import PendingActionsIcon from "@mui/icons-material/PendingActions";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import HighlightOffIcon from "@mui/icons-material/HighlightOff";
import BlockIcon from "@mui/icons-material/Block";
import API from "../../api/axiosConfig";

const COMPARISON_FIELDS = [
  ["first_name", "First Name"],
  ["middle_name", "Middle Name"],
  ["last_name", "Last Name"],
  ["suffix", "Suffix"],
  ["birth_date", "Birth Date"],
  ["gender", "Gender"],
  ["place_of_birth", "Place of Birth"],
  ["civil_status", "Civil Status"],
  ["life_status", "Life Status"],
  ["sector", "Sector"],
  ["is_indigent", "Indigent"],
  ["employment_status", "Employment Status"],
  ["contact_no", "Contact No."],
  ["email_address", "Email Address"],
  ["height", "Height"],
  ["weight", "Weight"],
  ["religion", "Religion"],
  ["educational_attainment", "Educational Attainment"],
  ["house_block_lot_no", "House / Block / Lot No."],
  ["street_purok_sitio_subd", "Street / Purok / Sitio / Subd."],
  ["barangay", "Barangay"],
  ["city_municipality", "City / Municipality"],
  ["province", "Province"],
  ["address", "Address"],
];

const EXTRA_FIELD_LABELS = {
  household_no: "Household No.",
  tenure_type: "Housing Tenure",
  household_role: "Household Role",
  relationship_to_head: "Relationship to Household Head",
  provincial_house_block_lot_no: "Provincial House / Block / Lot",
  provincial_street_purok_sitio_subd: "Provincial Street / Purok",
  provincial_barangay: "Provincial Barangay",
  provincial_city_municipality: "Provincial City / Municipality",
  provincial_province: "Provincial Province",
};

const getInitials = (u) => {
  if (!u) return "";
  const f = u.first_name || "";
  const l = u.last_name || "";
  if (f && l) return `${f[0]}${l[0]}`.toUpperCase();
  return (u.username || "").substring(0, 2).toUpperCase();
};

const getDisplayName = (u) => {
  if (!u) return "";
  const f = u.first_name || "";
  const l = u.last_name || "";
  if (f && l) return `${f} ${l}`;
  return u.username || "";
};

const getHeadOfFamilyName = (household) => {
  if (!household) return "N/A";
  if (household.household_head_resident) {
    const { first_name, last_name } = household.household_head_resident;
    const name = `${first_name || ""} ${last_name || ""}`.trim();
    if (name) return name;
  }
  if (household.household_head) {
    const { first_name, last_name, username } = household.household_head;
    const full = `${first_name || ""} ${last_name || ""}`.trim();
    return full || username || "N/A";
  }
  return "N/A";
};

function SuperAdminRequest() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [feedbackType, setFeedbackType] = useState("success");
  const [activeStatus, setActiveStatus] = useState("all");
  const [requestType, setRequestType] = useState("resident");
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [moduleCounts, setModuleCounts] = useState({ resident: 0, household: 0 });
  const [reviewOpen, setReviewOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [openDecisionConfirm, setOpenDecisionConfirm] = useState(false);
  const [pendingDecisionType, setPendingDecisionType] = useState(""); // "approve" or "decline"
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const handleDateChange = (setter) => (e) => {
    const val = e.target.value;
    if (val) {
      const yearPart = val.split("-")[0];
      if (yearPart && yearPart.length > 4) return;
    }
    setter(val);
  };

  const fetchRequests = useCallback(async (type = requestType) => {
    setLoading(true);
    try {
      const [resResp, hhResp] = await Promise.all([
        API.get("/resident-change-requests/").catch(() => ({ data: { success: false, requests: [] } })),
        API.get("/household-change-requests/").catch(() => ({ data: { success: false, requests: [] } })),
      ]);
      const resList = resResp.data?.success ? (resResp.data.requests || []) : [];
      const hhList = hhResp.data?.success ? (hhResp.data.requests || []) : [];
      setModuleCounts({ resident: resList.length, household: hhList.length });
      setRequests(type === "resident" ? resList : hhList);
    } catch (error) {
      console.error("Failed to fetch requests:", error);
      setFeedbackType("error");
      setFeedback("Failed to load requests.");
    } finally {
      setLoading(false);
    }
  }, [requestType]);

  useEffect(() => {
    fetchRequests(requestType);
  }, [requestType, fetchRequests]);

  const statusCounts = {
    all: requests.length,
    pending: requests.filter((r) => r.status?.toLowerCase() === "pending").length,
    approved: requests.filter((r) => r.status?.toLowerCase() === "approved").length,
    declined: requests.filter((r) => r.status?.toLowerCase() === "declined").length,
    cancelled: requests.filter((r) => r.status?.toLowerCase() === "cancelled").length,
  };

  const filteredRequests = requests.filter((item) => {
    if (activeStatus !== "all" && item.status?.toLowerCase() !== activeStatus) {
      return false;
    }
    if (startDate || endDate) {
      const itemDate = new Date(item.created_at);
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        if (itemDate < start) return false;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        if (itemDate > end) return false;
      }
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const name = requestType === "resident"
        ? (item.resident ? `${item.resident.first_name || ""} ${item.resident.middle_name || ""} ${item.resident.last_name || ""}` : item.proposed_data ? `${item.proposed_data.first_name || ""} ${item.proposed_data.last_name || ""}` : "New Resident")
        : (item.household?.household_no || `HH-${item.household?.id}` || "");
      const requestedBy = getDisplayName(item.requested_by) || item.requested_by?.username || "";
      const action = item.action || "";
      const reason = item.reason || "";
      const searchable = `${name} ${requestedBy} ${action} ${reason} ${item.status}`.toLowerCase();
      if (!searchable.includes(q)) return false;
    }
    return true;
  });

  const openReviewDialog = (requestItem) => {
    setSelectedRequest(requestItem);
    setDecisionReason("");
    setDialogError("");
    setReviewOpen(true);
  };

  const triggerDecisionConfirm = (decision) => {
    if (!decisionReason.trim()) {
      setDialogError(`${decision === "decline" ? "Decline" : "Approval"} reason is required.`);
      return;
    }
    setDialogError("");
    setPendingDecisionType(decision);
    setReviewOpen(false);
    setOpenDecisionConfirm(true);
  };

  const handleConfirmDecision = async () => {
    if (!selectedRequest || !pendingDecisionType) return;
    setLoading(true);
    try {
      const endpoint = requestType === 'resident' 
        ? `/resident-change-requests/${selectedRequest.id}/decision/` 
        : `/household-change-requests/${selectedRequest.id}/decision/`;
      const response = await API.post(
        endpoint,
        {
          decision: pendingDecisionType,
          decision_reason: decisionReason.trim(),
        },
      );
      setFeedbackType("success");
      setFeedback(response.data?.message || "Request processed.");
      setTimeout(() => setFeedback(""), 3000);
      fetchRequests(requestType);
      setDecisionReason("");
      setSelectedRequest(null);
      setOpenDecisionConfirm(false);
    } catch (error) {
      console.error("Failed to process request:", error);
      setFeedbackType("error");
      setFeedback(
        error.response?.data?.message || "Failed to process request.",
      );
      setOpenDecisionConfirm(false);
      setReviewOpen(true);
    } finally {
      setLoading(false);
    }
  };

  const formatDateTime = (value) => {
    if (!value) return "-";
    try {
      return new Date(value).toLocaleString();
    } catch {
      return value;
    }
  };

  const formatValue = (value, key = "") => {
    if (value === null || value === undefined || value === "") return "-";
    if (Array.isArray(value)) {
      const clean = value.filter(Boolean);
      if (clean.length === 0) return "-";
      if (key === "educational_attainment") {
        const rank = [
          "No Formal Schooling",
          "Elementary",
          "Elementary Level",
          "Elementary Graduate",
          "High School",
          "Junior High School Level",
          "Junior High School Graduate",
          "Senior High School Level",
          "Senior High School Graduate",
          "Vocational Course",
          "Vocational / TESDA",
          "College/Course",
          "College Level",
          "College Graduate",
          "Postgraduate Studies",
          "Postgraduate / Master's / Doctorate",
        ];
        return clean.reduce((best, cur) => (rank.indexOf(cur) >= rank.indexOf(best) ? cur : best));
      }
      return clean.join(", ");
    }
    if (value === true || value === "true") return "Yes";
    if (value === false || value === "false") return "No";
    if (value === "Single Parent") return "Solo Parent";
    if (key === "tenure_type") {
      if (String(value).toLowerCase() === "rent") return "Rent";
      if (String(value).toLowerCase() === "owned") return "Owned";
    }
    if (key === "household_role") {
      if (String(value).toLowerCase() === "head") return "Head of the Family";
      if (String(value).toLowerCase() === "member") return "Member";
    }
    if (typeof value === "object") {
      try {
        return JSON.stringify(value);
      } catch {
        return String(value);
      }
    }
    return String(value);
  };

  const getFieldLabel = (k) => {
    const field = COMPARISON_FIELDS.find((f) => f[0] === k);
    if (field) return field[1];
    if (EXTRA_FIELD_LABELS[k]) return EXTRA_FIELD_LABELS[k];
    return k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const getReviewRows = (requestItem) => {
    const before =
      (requestItem?.original_data && typeof requestItem.original_data === "object"
        ? requestItem.original_data
        : requestType === "resident"
        ? requestItem?.resident
        : requestItem?.household) || {};
    const after =
      requestItem?.resulting_data && typeof requestItem.resulting_data === "object"
        ? requestItem.resulting_data
        : { ...before, ...(requestItem?.proposed_data || {}) };

    const excludedHhKeys = ["id", "member_ids", "member_relationships", "household_head_resident_id", "reason", "purok"];
    const keys =
      requestType === "resident"
        ? COMPARISON_FIELDS.map((f) => f[0])
        : Object.keys(requestItem?.proposed_data || {}).filter((k) => !excludedHhKeys.includes(k));

    return keys.map((key) => {
      const beforeVal = before[key];
      const afterVal = after[key];
      return {
        key,
        label: getFieldLabel(key),
        before: beforeVal,
        after: afterVal,
        changed: formatValue(beforeVal, key) !== formatValue(afterVal, key),
      };
    });
  };

  const formatDate = (value) => {
    if (!value) return "-";
    try {
      return new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return value;
    }
  };

  const formatTime = (value) => {
    if (!value) return "";
    try {
      return new Date(value).toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  };

  const getActionBadge = (action) => {
    const label =
      requestType === "resident"
        ? action === "create"
          ? "REGISTER RESIDENT"
          : action === "update"
          ? "UPDATE RESIDENT PROFILE"
          : action === "delete"
          ? "ARCHIVE RESIDENT"
          : action?.toUpperCase() || "REQUEST"
        : action === "create"
        ? "REGISTER HOUSEHOLD"
        : action === "update"
        ? "UPDATE HOUSEHOLD"
        : action === "remove_member"
        ? "REMOVE MEMBER"
        : action === "archive"
        ? "ARCHIVE HOUSEHOLD"
        : action?.toUpperCase() || "REQUEST";

    let bg = "#ffebee";
    let color = "#c62828";
    let border = "#ef9a9a";
    if (action === "create") {
      bg = "#e8f5e9";
      color = "#2e7d32";
      border = "#a5d6a7";
    } else if (action === "update") {
      bg = "#e3f2fd";
      color = "#1565c0";
      border = "#90caf9";
    } else if (action === "remove_member") {
      bg = "#fff3e0";
      color = "#e65100";
      border = "#ffcc80";
    }

    return (
      <Box
        sx={{
          bgcolor: bg,
          color,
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
        {label}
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
          Request Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<HistoryIcon />}
          onClick={() => fetchRequests(requestType)}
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
          Refresh Requests
        </Button>
      </Box>

      {/* Module Category Selector Tabs */}
      <Paper sx={{ mb: 2, borderRadius: 2, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
        <Tabs
          value={requestType}
          onChange={(_, value) => {
            setRequestType(value);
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
          <Tab
            icon={<PersonOutlineIcon fontSize="small" />}
            iconPosition="start"
            label={`Resident Requests (${moduleCounts.resident})`}
            value="resident"
          />
          <Tab
            icon={<HomeOutlinedIcon fontSize="small" />}
            iconPosition="start"
            label={`Household Requests (${moduleCounts.household})`}
            value="household"
          />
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
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              "& .MuiTab-root": { textTransform: "none", fontWeight: 600, fontSize: "0.85rem", minHeight: 42 },
              "& .Mui-selected": { color: "#9F423C !important" },
              "& .MuiTabs-indicator": { backgroundColor: "#9F423C" },
            }}
          >
            <Tab label={`All (${statusCounts.all})`} value="all" />
            <Tab label={`Pending (${statusCounts.pending})`} value="pending" />
            <Tab label={`Approved (${statusCounts.approved})`} value="approved" />
            <Tab label={`Declined (${statusCounts.declined})`} value="declined" />
            <Tab label={`Cancelled (${statusCounts.cancelled})`} value="cancelled" />
          </Tabs>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems="center" flexWrap="wrap">
            <TextField
              size="small"
              placeholder="Search requests..."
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

      {feedback && (
        <Alert severity={feedbackType} sx={{ mb: 2 }}>
          {feedback}
        </Alert>
      )}

      {/* Table Container */}
      <Paper sx={{ borderRadius: 2, boxShadow: "0 4px 12px rgba(0,0,0,0.05)", overflow: "hidden" }}>
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <CircularProgress sx={{ color: "#9F423C" }} />
          </Box>
        ) : (
          <>
            <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
            <Table sx={{ minWidth: 1000 }}>
            <TableHead sx={{ bgcolor: "#f1f3f7" }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Request Type</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>
                  {requestType === "resident" ? "Subject / Resident" : "Subject / Household"}
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Requested By</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Reason</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Date & Time</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell align="center" sx={{ fontWeight: 700 }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredRequests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6, color: "#777" }}>
                    No requests found matching the selected filter criteria.
                  </TableCell>
                </TableRow>
              ) : (
                filteredRequests.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((requestItem) => {
                  const targetName =
                    requestType === "resident"
                      ? requestItem.resident
                        ? `${requestItem.resident.first_name} ${requestItem.resident.middle_name ? requestItem.resident.middle_name + " " : ""}${requestItem.resident.last_name}`
                        : requestItem.proposed_data
                        ? `${requestItem.proposed_data.first_name || ""} ${requestItem.proposed_data.middle_name ? requestItem.proposed_data.middle_name + " " : ""}${requestItem.proposed_data.last_name || ""}`.trim()
                        : "New Resident"
                      : requestItem.status === "pending" && requestItem.action === "create"
                      ? "Pending Creation"
                      : requestItem.household?.household_no || (requestItem.household?.id ? `HH-${requestItem.household.id}` : "N/A");
                  const refId =
                    requestType === "resident"
                      ? requestItem.resident?.resident_no
                      : requestItem.household?.household_no;
                  const statusLower = (requestItem.status || "").toLowerCase();
                  const statusColor =
                    statusLower === "approved"
                      ? "success"
                      : statusLower === "pending"
                      ? "warning"
                      : statusLower === "declined"
                      ? "error"
                      : "default";

                  return (
                    <TableRow key={requestItem.id} hover>
                      <TableCell>{getActionBadge(requestItem.action)}</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "#333" }}>
                          {targetName}
                        </Typography>
                        {refId && (
                          <Typography variant="caption" sx={{ color: "#777" }}>
                            Ref: {refId}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Avatar
                            src={requestItem.requested_by?.profile_picture_url || ""}
                            sx={{ width: 28, height: 28, fontSize: "0.75rem", bgcolor: "#9F423C" }}
                          >
                            {getInitials(requestItem.requested_by) || "A"}
                          </Avatar>
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              {getDisplayName(requestItem.requested_by) || "Admin"}
                            </Typography>
                            <Typography variant="caption" sx={{ color: "#777", textTransform: "capitalize" }}>
                              {requestItem.requested_by?.role === "super_admin" ? "Super Admin" : "Admin"}
                            </Typography>
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ maxWidth: 220 }}>
                        {requestItem.reason ? (
                          <Tooltip title={requestItem.reason} arrow placement="top-start">
                            <Typography
                              variant="body2"
                              sx={{
                                color: "#111",
                                fontWeight: 500,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                maxWidth: 210,
                              }}
                            >
                              {requestItem.reason}
                            </Typography>
                          </Tooltip>
                        ) : (
                          <Typography variant="body2" sx={{ color: "#94a3b8" }}>
                            —
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {formatDate(requestItem.created_at)}
                        </Typography>
                        <Typography variant="caption" sx={{ color: "#666", display: "flex", alignItems: "center", gap: 0.5 }}>
                          <AccessTimeIcon sx={{ fontSize: "0.85rem" }} />
                          {formatTime(requestItem.created_at)}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={requestItem.status.toUpperCase()}
                          color={statusColor}
                          variant={statusLower === "declined" || statusLower === "cancelled" ? "outlined" : "filled"}
                          sx={{ fontWeight: 700, fontSize: "0.72rem" }}
                        />
                      </TableCell>
                      <TableCell align="center">
                        <Button
                          variant={requestItem.status === "pending" ? "contained" : "outlined"}
                          size="small"
                          startIcon={requestItem.status === "pending" ? <RateReviewIcon /> : <VisibilityIcon />}
                          onClick={() => openReviewDialog(requestItem)}
                          sx={
                            requestItem.status === "pending"
                              ? {
                                  bgcolor: "#9F423C",
                                  "&:hover": { bgcolor: "#803430" },
                                  textTransform: "none",
                                  borderRadius: 1.5,
                                  fontWeight: 600,
                                }
                              : {
                                  borderColor: "#ccc",
                                  color: "#666",
                                  "&:hover": { borderColor: "#9F423C", color: "#9F423C", bgcolor: "rgba(159, 66, 60, 0.04)" },
                                  textTransform: "none",
                                  borderRadius: 1.5,
                                  fontWeight: 600,
                                }
                          }
                        >
                          {requestItem.status === "pending" ? "Review" : "View Details"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
          </TableContainer>
          {filteredRequests.length > 0 && (
            <TablePagination
              rowsPerPageOptions={[5, 10, 25, 50]}
              component="div"
              count={filteredRequests.length}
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
    </Paper>

      <Dialog
        open={reviewOpen}
        onClose={(event, reason) => {
          if (reason && (reason === "backdropClick" || reason === "escapeKeyDown")) {
            return;
          }
          setReviewOpen(false);
        }}
        disableEscapeKeyDown
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle
          sx={{
            fontWeight: 800,
            color: "#000000",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 1,
            pb: 1.5,
          }}
        >
          <Typography variant="h6" component="span" sx={{ fontWeight: 800, color: "#000000" }}>
            Request Details
          </Typography>
          {selectedRequest && (
            <Stack direction="row" spacing={1} alignItems="center">
              {getActionBadge(selectedRequest.action)}
              <Chip
                size="small"
                label={(selectedRequest.status || "").toUpperCase()}
                color={
                  selectedRequest.status === "approved"
                    ? "success"
                    : selectedRequest.status === "pending"
                    ? "warning"
                    : selectedRequest.status === "declined"
                    ? "error"
                    : "default"
                }
                variant={selectedRequest.status === "declined" || selectedRequest.status === "cancelled" ? "outlined" : "filled"}
                sx={{ fontWeight: 700, fontSize: "0.72rem" }}
              />
            </Stack>
          )}
        </DialogTitle>
        <DialogContent dividers sx={{ py: 2.5, px: { xs: 2, sm: 3 } }}>
          {selectedRequest && (
            <>
              <Stack spacing={2.5}>
              {/* Top Summary & Reason Card (Unified Archive / Audit Style) */}
              {(() => {
                const typeLabel =
                  selectedRequest.action === "update"
                    ? "Update"
                    : selectedRequest.action === "create"
                    ? "Create"
                    : selectedRequest.action === "remove_member"
                    ? "Member Removal"
                    : selectedRequest.action === "archive" || selectedRequest.action === "delete"
                    ? "Archive"
                    : selectedRequest.action;
                const subjectValue =
                  requestType === "resident"
                    ? selectedRequest.resident
                      ? `${selectedRequest.resident.first_name} ${selectedRequest.resident.last_name}`.trim()
                      : selectedRequest.proposed_data
                      ? `${selectedRequest.proposed_data.first_name || ""} ${selectedRequest.proposed_data.last_name || ""}`.trim() || "New Resident"
                      : "New Resident"
                    : selectedRequest.status === "pending" && selectedRequest.action === "create"
                    ? "Pending Creation"
                    : selectedRequest.household?.household_no || (selectedRequest.household?.id ? `HH-${selectedRequest.household.id}` : "N/A");
                const proposedAddress =
                  requestType === "resident" && selectedRequest.proposed_data && (selectedRequest.proposed_data.house_block_lot_no || selectedRequest.proposed_data.street_purok_sitio_subd)
                    ? [
                        selectedRequest.proposed_data.house_block_lot_no,
                        selectedRequest.proposed_data.street_purok_sitio_subd,
                        selectedRequest.proposed_data.barangay,
                        selectedRequest.proposed_data.city_municipality,
                      ]
                        .filter(Boolean)
                        .join(", ")
                    : requestType === "household" && selectedRequest.action === "create" && selectedRequest.proposed_data
                    ? selectedRequest.proposed_data.address ||
                      [
                        selectedRequest.proposed_data.house_block_lot_no,
                        selectedRequest.proposed_data.street_purok_sitio_subd,
                        selectedRequest.proposed_data.barangay,
                        selectedRequest.proposed_data.city_municipality,
                      ]
                        .filter(Boolean)
                        .join(", ")
                    : requestType === "household" && selectedRequest.action === "remove_member"
                    ? selectedRequest.household?.address || ""
                    : "";

                return (
                  <Box
                    sx={{
                      bgcolor: "#fbf7f6",
                      border: "1px solid #ead8d6",
                      borderRadius: 2,
                      p: 2,
                    }}
                  >
                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: {
                          xs: "1fr",
                          sm: "1fr 1fr",
                          md: "1fr 1fr 1fr",
                        },
                        gap: 2,
                        mb: 2,
                      }}
                    >
                      <Box>
                        <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                          Requested By
                        </Typography>
                        <Typography sx={{ fontSize: "0.92rem", fontWeight: 700, color: "#000000", mt: 0.3 }}>
                          {getDisplayName(selectedRequest.requested_by) || "Admin"}
                        </Typography>
                        {selectedRequest.requested_by?.username && (
                          <Typography sx={{ fontSize: "0.75rem", color: "#444" }}>
                            @{selectedRequest.requested_by.username} • {selectedRequest.requested_by?.role === "super_admin" ? "Super Admin" : "Admin"}
                          </Typography>
                        )}
                      </Box>

                      <Box>
                        <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                          Processed By
                        </Typography>
                        {selectedRequest.processed_by ? (
                          <>
                            <Typography sx={{ fontSize: "0.92rem", fontWeight: 700, color: "#000000", mt: 0.3 }}>
                              {getDisplayName(selectedRequest.processed_by)}
                            </Typography>
                            <Typography sx={{ fontSize: "0.75rem", color: "#444" }}>
                              @{selectedRequest.processed_by.username} • Super Admin
                            </Typography>
                          </>
                        ) : (
                          <Typography sx={{ fontSize: "0.88rem", fontWeight: 600, color: "#777", fontStyle: "italic", mt: 0.3 }}>
                            Pending Review
                          </Typography>
                        )}
                      </Box>

                      <Box>
                        <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                          {requestType === "resident" ? "Resident" : "Household"}
                        </Typography>
                        <Typography sx={{ fontSize: "0.92rem", fontWeight: 700, color: "#000000", mt: 0.3 }}>
                          {subjectValue}
                        </Typography>
                        {requestType === "resident" && selectedRequest.proposed_data?.household_role && (
                          <Typography sx={{ fontSize: "0.75rem", color: "#444" }}>
                            Proposed Role: {selectedRequest.proposed_data.household_role === "head" ? "Head of the Family" : "Member"}
                          </Typography>
                        )}
                        {requestType === "household" && selectedRequest.action === "remove_member" && (
                          <Typography sx={{ fontSize: "0.75rem", color: "#444" }}>
                            Head: {getHeadOfFamilyName(selectedRequest.household)}
                          </Typography>
                        )}
                      </Box>

                      <Box>
                        <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                          Request Type
                        </Typography>
                        <Typography sx={{ fontSize: "0.9rem", fontWeight: 700, color: "#000000", mt: 0.3 }}>
                          {typeLabel}
                        </Typography>
                      </Box>

                      <Box>
                        <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                          Submitted At
                        </Typography>
                        <Typography sx={{ fontSize: "0.9rem", fontWeight: 700, color: "#000000", mt: 0.3 }}>
                          {formatDateTime(selectedRequest.created_at)}
                        </Typography>
                      </Box>

                      <Box>
                        <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                          Processed At
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: "0.9rem",
                            fontWeight: selectedRequest.processed_at ? 700 : 500,
                            color: selectedRequest.processed_at ? "#000000" : "#777",
                            fontStyle: selectedRequest.processed_at ? "normal" : "italic",
                            mt: 0.3,
                          }}
                        >
                          {selectedRequest.processed_at ? formatDateTime(selectedRequest.processed_at) : "Not processed yet"}
                        </Typography>
                      </Box>

                      {proposedAddress && (
                        <Box sx={{ gridColumn: "1 / -1" }}>
                          <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                            {requestType === "household" && selectedRequest.action === "remove_member" ? "Address" : "Proposed Address"}
                          </Typography>
                          <Typography sx={{ fontSize: "0.9rem", fontWeight: 600, color: "#000000", mt: 0.3 }}>
                            {proposedAddress}
                          </Typography>
                        </Box>
                      )}
                    </Box>

                    <Divider sx={{ borderColor: "#ead8d6", mb: 1.5 }} />

                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: {
                          xs: "1fr",
                          sm: selectedRequest.decision_reason ? "1fr 1fr" : "1fr",
                        },
                        gap: 2,
                      }}
                    >
                      <Box>
                        <Typography sx={{ fontWeight: 800, fontSize: "0.85rem", color: "#000000", mb: 0.75 }}>
                          Request Reason
                        </Typography>
                        <Box
                          sx={{
                            bgcolor: "#ffffff",
                            border: "1px solid #d7c7c5",
                            borderRadius: 1.5,
                            p: 1.5,
                            minHeight: 54,
                          }}
                        >
                          <Typography
                            sx={{
                              fontSize: "0.92rem",
                              color: selectedRequest.reason ? "#000000" : "#555555",
                              fontStyle: selectedRequest.reason ? "normal" : "italic",
                              whiteSpace: "pre-wrap",
                              wordBreak: "break-word",
                            }}
                          >
                            {selectedRequest.reason || "No reason provided."}
                          </Typography>
                        </Box>
                      </Box>

                      {selectedRequest.decision_reason && (
                        <Box>
                          <Typography sx={{ fontWeight: 800, fontSize: "0.85rem", color: "#000000", mb: 0.75 }}>
                            Decision Reason
                          </Typography>
                          <Box
                            sx={{
                              bgcolor: "#ffffff",
                              border: "1px solid #d7c7c5",
                              borderRadius: 1.5,
                              p: 1.5,
                              minHeight: 54,
                            }}
                          >
                            <Typography
                              sx={{
                                fontSize: "0.92rem",
                                color: "#000000",
                                whiteSpace: "pre-wrap",
                                wordBreak: "break-word",
                              }}
                            >
                              {selectedRequest.decision_reason}
                            </Typography>
                          </Box>
                        </Box>
                      )}
                    </Box>
                  </Box>
                );
              })()}

              {/* Card 3: Proposed / Comparison Details */}
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5, color: "#000000" }}>
                  Proposed Details
                </Typography>
                {selectedRequest.action === "update" ? (
                  <>
                    <Box sx={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", gap: 1, mb: 1 }}>
                      <Typography variant="caption" sx={{ color: "#666", fontWeight: 700 }}>Field</Typography>
                      <Typography variant="caption" sx={{ color: "#666", fontWeight: 700 }}>Before</Typography>
                      <Typography variant="caption" sx={{ color: "#666", fontWeight: 700 }}>After</Typography>
                    </Box>
                    <Divider sx={{ mb: 1.2 }} />
                    <Stack spacing={0.8}>
                      {getReviewRows(selectedRequest).length === 0 ? (
                        <Typography variant="body2" sx={{ color: "#777" }}>No comparison data available.</Typography>
                      ) : (
                        getReviewRows(selectedRequest).map((row) => (
                          <Box
                            key={row.key}
                            sx={{
                              display: "grid",
                              gridTemplateColumns: "1.2fr 1fr 1fr",
                              gap: 1,
                              p: 1,
                              borderRadius: 1,
                              bgcolor: row.changed ? "#fff8ef" : "transparent",
                              border: row.changed ? "1px solid #f0d8b5" : "1px solid transparent",
                            }}
                          >
                            <Typography variant="body2" sx={{ fontWeight: 700, color: "#333" }}>{row.label}</Typography>
                            <Typography variant="body2" sx={{ color: "#555" }}>{formatValue(row.before, row.key)}</Typography>
                            <Typography variant="body2" sx={{ color: row.changed ? "#9F423C" : "#111", fontWeight: row.changed ? 700 : 500 }}>{formatValue(row.after, row.key)}</Typography>
                          </Box>
                        ))
                      )}
                    </Stack>
                  </>
                ) : selectedRequest.action === "create" ? (
                  <>
                    <Box sx={{ display: "grid", gridTemplateColumns: "1.2fr 2fr", gap: 1, mb: 1 }}>
                      <Typography variant="caption" sx={{ color: "#666", fontWeight: 700 }}>Field</Typography>
                      <Typography variant="caption" sx={{ color: "#666", fontWeight: 700 }}>Information</Typography>
                    </Box>
                    <Divider sx={{ mb: 1.2 }} />
                    <Stack spacing={0.8}>
                      {Object.keys(selectedRequest.proposed_data || {}).map((key) => {
                        const val = selectedRequest.proposed_data?.[key];
                        if (
                          (val !== null && typeof val === "object" && !Array.isArray(val)) ||
                          key === "reason" ||
                          key === "purok" ||
                          key === "id" ||
                          key === "status" ||
                          key === "member_ids" ||
                          key === "member_relationships" ||
                          key === "household_id" ||
                          key === "household_head_resident_id"
                        ) return null;

                        return (
                          <Box
                            key={key}
                            sx={{
                              display: "grid",
                              gridTemplateColumns: "1.2fr 2fr",
                              gap: 1,
                              p: 1,
                              borderBottom: "1px solid #eee",
                            }}
                          >
                            <Typography variant="body2" sx={{ fontWeight: 700, color: "#333" }}>{getFieldLabel(key)}</Typography>
                            <Typography variant="body2" sx={{ color: "#111" }}>{formatValue(val, key)}</Typography>
                          </Box>
                        );
                      })}
                    </Stack>
                  </>
                ) : selectedRequest.action === "remove_member" ? (
                  <Typography variant="body2" sx={{ fontWeight: "bold", color: "#111" }}>
                    This request will remove a member from the household if approved.
                  </Typography>
                ) : selectedRequest.action === "archive" ? (
                  <Typography variant="body2" sx={{ fontWeight: 500, color: "#333" }}>
                    This request will <strong>archive</strong> the household record and move it to the Archive page if approved. The record can be restored at any time by the Super Admin.
                  </Typography>
                ) : selectedRequest.action === "delete" ? (
                  <Typography variant="body2" sx={{ fontWeight: 500, color: "#333" }}>
                    This request will <strong>archive</strong> the resident record and move it to the Archive page if approved. The record can be restored at any time by the Super Admin.
                  </Typography>
                ) : (
                  <Typography variant="body2" sx={{ color: "#333" }}>
                    No additional details available for this request type.
                  </Typography>
                )}
              </Paper>
            </Stack>

              {selectedRequest?.status === "pending" && (
                <TextField
                  id="decisionReasonField"
                  name="decisionReasonField"
                  label="Decision Reason (Required for both Approve/Decline)"
                  value={decisionReason}
                  onChange={(e) => {
                    setDecisionReason(e.target.value);
                    if (dialogError) setDialogError("");
                  }}
                  error={!!dialogError}
                  helperText={dialogError}
                  multiline
                  minRows={3}
                  fullWidth
                  sx={{ mt: 2 }}
                />
              )}
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", gap: 2, pb: 3 }}>
          <Button
            variant="outlined"
            onClick={() => setReviewOpen(false)}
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
            Close
          </Button>
          {selectedRequest?.status === "pending" && (
            <>
              <Button
                variant="outlined"
                onClick={() =>
                  selectedRequest && triggerDecisionConfirm("decline")
                }
                sx={{
                  borderRadius: 2,
                  px: 4,
                  borderColor: "#9F423C",
                  color: "#9F423C",
                  "&:hover": { borderColor: "#803430", bgcolor: "rgba(159, 66, 60, 0.04)" },
                }}
              >
                Decline
              </Button>
              <Button
                variant="contained"
                onClick={() =>
                  selectedRequest && triggerDecisionConfirm("approve")
                }
                sx={{
                  borderRadius: 2,
                  px: 4,
                  bgcolor: "#9F423C",
                  color: "#fff",
                  "&:hover": { bgcolor: "#803430" },
                }}
              >
                Approve
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>

      {/* ===== Decision Confirmation Dialog ===== */}
      <Dialog
        open={openDecisionConfirm}
        onClose={(event, reason) => {
          if (reason !== "backdropClick" && !loading) {
            setOpenDecisionConfirm(false);
            setReviewOpen(true);
          }
        }}
        disableEscapeKeyDown
        PaperProps={{
          sx: {
            borderRadius: 2,
            border: "1px solid #D4A5A5",
            boxShadow: "0 8px 32px rgba(0,0,0,0.15)",
            minWidth: "320px",
            px: 2,
            py: 1,
          },
        }}
      >
        <DialogContent sx={{ textAlign: "center", pt: 4, pb: 3 }}>
          <Typography
            variant="h6"
            sx={{ fontWeight: 800, color: "#000", mb: 2, fontSize: "1.1rem", textTransform: "uppercase" }}
          >
            {pendingDecisionType === "approve" ? "Confirm Approval" : "Confirm Decline"}
          </Typography>

          <Typography
            variant="body1"
            sx={{ color: "#111", mb: 2, fontWeight: 700, fontSize: "1rem" }}
          >
            Are you sure you want to proceed
            <br />
            with this action?
          </Typography>

          <Box sx={{ bgcolor: "#FFF5F5", p: 1.8, borderRadius: 1.5, mb: 4, border: "1px solid #D4A5A5", textAlign: "left" }}>
            <Typography variant="caption" sx={{ color: "#A24848", fontWeight: 800, display: "block", mb: 0.5, textTransform: "uppercase", fontSize: "0.75rem" }}>
              Reason Provided:
            </Typography>
            <Typography variant="body2" sx={{ color: "#111", fontWeight: 600, wordBreak: "break-word", fontSize: "0.9rem" }}>
              {decisionReason}
            </Typography>
          </Box>

          <Box sx={{ display: "flex", gap: 2, justifyContent: "center" }}>
            <Button
              onClick={handleConfirmDecision}
              variant="contained"
              disabled={loading}
              sx={{
                bgcolor: "#A24848",
                color: "white",
                fontWeight: 600,
                borderRadius: 2,
                textTransform: "none",
                px: 3,
                "&:hover": { bgcolor: "#8a3a3a" },
              }}
            >
              {loading ? (
                <CircularProgress size={24} sx={{ color: "white" }} />
              ) : (
                "Confirm"
              )}
            </Button>
            <Button
              onClick={() => {
                setOpenDecisionConfirm(false);
                setReviewOpen(true);
              }}
              variant="outlined"
              disabled={loading}
              sx={{
                borderColor: "#D4A5A5",
                color: "#9F423C",
                fontWeight: 600,
                borderRadius: 2,
                textTransform: "none",
                px: 3,
                "&:hover": { borderColor: "#A24848", bgcolor: "#FFF5F5" },
              }}
            >
              Cancel
            </Button>
          </Box>
        </DialogContent>
      </Dialog>

      {/* Floating Notification Toast */}
      <Snackbar
        open={Boolean(feedback)}
        autoHideDuration={4000}
        onClose={() => setFeedback("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert severity={feedbackType} variant="filled" onClose={() => setFeedback("")}>
          {feedback}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default SuperAdminRequest;
