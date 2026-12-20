import React, { useEffect, useState, useCallback } from "react";
import {
  Box,
  Typography,
  Paper,
  Stack,
  Tabs,
  Tab,
  Chip,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Divider,
  Avatar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  TextField,
  InputAdornment,
  Snackbar,
  Alert,
  Tooltip,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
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

const getDisplayName = (u) => {
  if (!u) return "";
  const f = u.first_name || "";
  const l = u.last_name || "";
  if (f && l) return `${f} ${l}`;
  return u.username || "";
};

function AdminRequest() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [requestType, setRequestType] = useState("resident");
  const [activeStatus, setActiveStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [moduleCounts, setModuleCounts] = useState({ resident: 0, household: 0 });
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [reviewOpen, setReviewOpen] = useState(false);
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

  // Cancel dialog state
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [itemToCancel, setItemToCancel] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelLoading, setCancelLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });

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
      console.error("Failed to fetch admin requests:", error);
    } finally {
      setLoading(false);
    }
  }, [requestType]);

  useEffect(() => {
    fetchRequests(requestType);
  }, [requestType, fetchRequests]);

  const handleOpenCancelDialog = (item) => {
    setItemToCancel(item);
    setCancelReason("");
    setCancelDialogOpen(true);
  };

  const handleConfirmCancel = async () => {
    if (!itemToCancel) return;
    setCancelLoading(true);
    try {
      const endpoint = requestType === "resident"
        ? `/resident-change-requests/${itemToCancel.id}/cancel/`
        : `/household-change-requests/${itemToCancel.id}/cancel/`;
      const response = await API.post(endpoint, {
        reason: cancelReason.trim() || "Cancelled by admin",
      });
      if (response.data?.success) {
        setSnackbar({ open: true, message: "Request cancelled successfully.", severity: "success" });
        setCancelDialogOpen(false);
        setReviewOpen(false);
        setItemToCancel(null);
        fetchRequests(requestType);
      } else {
        setSnackbar({ open: true, message: response.data?.message || "Failed to cancel request.", severity: "error" });
      }
    } catch (err) {
      setSnackbar({ open: true, message: err.response?.data?.message || "An error occurred.", severity: "error" });
    } finally {
      setCancelLoading(false);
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

  const counts = {
    all: requests.length,
    pending: requests.filter((r) => r.status?.toLowerCase() === "pending").length,
    approved: requests.filter((r) => r.status?.toLowerCase() === "approved").length,
    declined: requests.filter((r) => r.status?.toLowerCase() === "declined").length,
    cancelled: requests.filter((r) => r.status?.toLowerCase() === "cancelled").length,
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
      action === "create"
        ? requestType === "resident"
          ? "REGISTER RESIDENT"
          : "REGISTER HOUSEHOLD"
        : action === "update"
        ? requestType === "resident"
          ? "UPDATE RESIDENT PROFILE"
          : "UPDATE HOUSEHOLD"
        : action === "remove_member"
        ? "REMOVE MEMBER"
        : action === "archive" || action === "delete"
        ? requestType === "resident"
          ? "ARCHIVE RESIDENT"
          : "ARCHIVE HOUSEHOLD"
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
      const targetName = requestType === "resident"
        ? (item.resident
            ? `${item.resident.first_name || ""} ${item.resident.middle_name || ""} ${item.resident.last_name || ""}`
            : item.proposed_data
            ? `${item.proposed_data.first_name || ""} ${item.proposed_data.middle_name || ""} ${item.proposed_data.last_name || ""}`
            : "")
        : (item.household?.household_no || item.proposed_data?.address || "");
      const reason = item.reason || "";
      const action = item.action || "";
      return (
        targetName.toLowerCase().includes(q) ||
        reason.toLowerCase().includes(q) ||
        action.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <Box sx={{ width: "100%", boxSizing: "border-box", px: { xs: 3, sm: 4, md: 5 }, py: { xs: 3, md: 4 }, bgcolor: "#f8fafc", minHeight: "100vh" }}>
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
          Submitted Requests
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
          onChange={(_, val) => {
            setRequestType(val);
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
            <Tab label={`All (${counts.all})`} value="all" />
            <Tab label={`Pending (${counts.pending})`} value="pending" />
            <Tab label={`Approved (${counts.approved})`} value="approved" />
            <Tab label={`Declined (${counts.declined})`} value="declined" />
            <Tab label={`Cancelled (${counts.cancelled})`} value="cancelled" />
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

      {/* Table Container */}
      <Paper sx={{ borderRadius: 2, boxShadow: "0 4px 12px rgba(0,0,0,0.05)", overflow: "hidden" }}>
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <CircularProgress size={36} sx={{ color: "#9F423C" }} />
          </Box>
        ) : (
          <>
            <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
            <Table sx={{ minWidth: 900 }}>
              <TableHead sx={{ bgcolor: "#f1f3f7" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Request Type</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>
                    {requestType === "resident" ? "Subject / Resident" : "Subject / Household"}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Reason</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Date & Time</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700 }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredRequests.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 6, color: "#777" }}>
                      No requests found matching the selected filter criteria.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRequests.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((item) => {
                    const targetName =
                      requestType === "resident"
                        ? item.resident
                          ? `${item.resident.first_name} ${item.resident.middle_name ? item.resident.middle_name + " " : ""}${item.resident.last_name}`
                          : item.proposed_data
                          ? `${item.proposed_data.first_name || ""} ${item.proposed_data.middle_name ? item.proposed_data.middle_name + " " : ""}${item.proposed_data.last_name || ""}`.trim()
                          : "New Resident"
                        : item.household
                        ? `${item.household.household_no} - ${item.household.address}`
                        : item.proposed_data?.address || "New Household";
                    const refId =
                      requestType === "resident"
                        ? item.resident?.resident_no
                        : item.household?.household_no;
                    return (
                    <TableRow key={item.id} hover>
                      <TableCell>{getActionBadge(item.action)}</TableCell>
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
                      <TableCell sx={{ maxWidth: 220 }}>
                        {item.reason ? (
                          <Tooltip title={item.reason} arrow placement="top-start">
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
                              {item.reason}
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
                          label={item.status.toUpperCase()}
                          color={
                            item.status === "approved"
                              ? "success"
                              : item.status === "pending"
                              ? "warning"
                              : item.status === "cancelled"
                              ? "default"
                              : "error"
                          }
                          variant={item.status === "declined" || item.status === "cancelled" ? "outlined" : "filled"}
                          sx={{ fontWeight: 700, fontSize: "0.72rem" }}
                        />
                      </TableCell>
                      <TableCell align="center">
                        <Stack direction="row" spacing={1} justifyContent="center">
                          <Button
                            variant="outlined"
                            size="small"
                            startIcon={<VisibilityIcon />}
                            onClick={() => {
                              setSelectedRequest(item);
                              setReviewOpen(true);
                            }}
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
                            Details
                          </Button>
                          {item.status === "pending" && (
                            <Button
                              variant="outlined"
                              size="small"
                              color="error"
                              startIcon={<CancelOutlinedIcon />}
                              onClick={() => handleOpenCancelDialog(item)}
                              sx={{
                                textTransform: "none",
                                borderRadius: 1.5,
                                fontWeight: 700,
                                borderColor: "#fca5a5",
                                color: "#dc2626",
                                "&:hover": {
                                  bgcolor: "#fef2f2",
                                  borderColor: "#dc2626",
                                },
                              }}
                            >
                              Cancel
                            </Button>
                          )}
                        </Stack>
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

      {/* Cancel Confirmation Dialog */}
      <Dialog
        open={cancelDialogOpen}
        onClose={() => !cancelLoading && setCancelDialogOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5 } }}
      >
        <DialogTitle sx={{ fontWeight: 700, color: "#000000" }}>
          Cancel Pending Request
        </DialogTitle>
        <DialogContent dividers sx={{ py: 2 }}>
          <Typography variant="body2" sx={{ color: "#334155", mb: 2 }}>
            Are you sure you want to withdraw and cancel this request? The record will be unlocked immediately.
          </Typography>
          <TextField
            label="Reason for cancellation (optional)"
            placeholder="e.g. Made a typo in spelling"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            fullWidth
            size="small"
            multiline
            rows={2}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button
            variant="outlined"
            onClick={() => setCancelDialogOpen(false)}
            disabled={cancelLoading}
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
            Keep Pending
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleConfirmCancel}
            disabled={cancelLoading}
            sx={{ textTransform: "none", fontWeight: 700, borderRadius: "6px" }}
          >
            {cancelLoading ? <CircularProgress size={20} color="inherit" /> : "Yes, Cancel Request"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
          severity={snackbar.severity}
          variant="filled"
          sx={{ width: "100%", borderRadius: "8px", fontWeight: 600 }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>

      <Dialog
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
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
                    : selectedRequest.status === "cancelled"
                    ? "default"
                    : "error"
                }
                variant={selectedRequest.status === "declined" || selectedRequest.status === "cancelled" ? "outlined" : "filled"}
                sx={{ fontWeight: 700, fontSize: "0.72rem" }}
              />
            </Stack>
          )}
        </DialogTitle>
        <DialogContent dividers sx={{ py: 2.5, px: { xs: 2, sm: 3 } }}>
          {selectedRequest && (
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
                    : selectedRequest.household
                    ? `${selectedRequest.household.household_no || `HH-${selectedRequest.household.id}`}`
                    : "New Household";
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
                    : requestType === "household"
                    ? selectedRequest.proposed_data?.address || selectedRequest.household?.address || ""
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
                            @{selectedRequest.requested_by.username} • Admin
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
                        {selectedRequest.proposed_data?.household_role && (
                          <Typography sx={{ fontSize: "0.75rem", color: "#444" }}>
                            Proposed Role: {selectedRequest.proposed_data.household_role === "head" ? "Head of the Family" : "Member"}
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
                            Proposed Address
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
                ) : selectedRequest.action === "delete" ? (
                  <Typography variant="body2" sx={{ color: "#333", fontWeight: 500 }}>
                    This request will <strong>archive</strong> the resident record and move it to the Archive page if approved. The record can be restored at any time by the Super Admin.
                  </Typography>
                ) : (
                  <Typography variant="body2" sx={{ color: "#333" }}>
                    No additional details available for this request type.
                  </Typography>
                )}
              </Paper>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", pb: 3 }}>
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
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default AdminRequest;
