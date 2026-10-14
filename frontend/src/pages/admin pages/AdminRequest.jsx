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
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import API from "../../api/axiosConfig";

const COMPARISON_FIELDS = [
  ["first_name", "First Name"],
  ["middle_name", "Middle Name"],
  ["last_name", "Last Name"],
  ["birth_date", "Birth Date"],
  ["gender", "Gender"],
  ["civil_status", "Civil Status"],
  ["address", "Address"],
  ["employment_status", "Employment Status"],
  ["contact_no", "Contact No."],
  ["life_status", "Life Status"],
  ["sector", "Sector"],
];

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

function AdminRequest() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [requestType, setRequestType] = useState("resident");
  const [activeStatus, setActiveStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Cancel dialog state
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [itemToCancel, setItemToCancel] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelLoading, setCancelLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });

  const formatValue = (value) => {
    if (value === null || value === undefined || value === "") return "-";
    if (value === true || value === "true") return "Yes";
    if (value === false || value === "false") return "No";
    return String(value);
  };

  const getReviewRows = (requestItem) => {
    const before = requestItem?.resident || requestItem?.household || {};
    const after = { ...before, ...(requestItem?.proposed_data || {}) };

    const keys = COMPARISON_FIELDS.map(f => f[0]);

    return keys.map((key) => {
      const beforeVal = before[key];
      const afterVal = after[key];
      return {
        key,
        label: COMPARISON_FIELDS.find(f => f[0] === key)?.[1] || key,
        before: beforeVal,
        after: afterVal,
        changed: formatValue(beforeVal) !== formatValue(afterVal),
      };
    });
  };

  const fetchRequests = useCallback(async (type = requestType) => {
    setLoading(true);
    try {
      const endpoint = type === "resident" ? "/resident-change-requests/" : "/household-change-requests/";
      const response = await API.get(endpoint);
      if (response.data?.success) {
        setRequests(response.data.requests || []);
      }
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

  const filteredRequests = requests.filter((item) => {
    if (activeStatus !== "all" && item.status?.toLowerCase() !== activeStatus) {
      return false;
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
      {/* Header */}
      <Box sx={{ mb: 4, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Typography variant="h4" sx={{ fontWeight: "bold" }}>
          Submitted Requests
        </Typography>
      </Box>

      {/* Type Switch Tabs */}
      <Paper elevation={0} sx={{ mb: 2.5, borderRadius: 2.5, border: "1px solid #e2e8f0", bgcolor: "#fff" }}>
        <Tabs
          value={requestType}
          onChange={(_, val) => {
            setRequestType(val);
            setPage(0);
          }}
          sx={{
            px: 2,
            "& .MuiTab-root": { textTransform: "none", fontWeight: 700, fontSize: "0.95rem" },
            "& .Mui-selected": { color: "#9F423C !important" },
            "& .MuiTabs-indicator": { backgroundColor: "#9F423C", height: 3, borderRadius: "3px 3px 0 0" },
          }}
        >
          <Tab label="Resident Requests" value="resident" />
          <Tab label="Household Requests" value="household" />
        </Tabs>
      </Paper>

      {/* Status & Search Toolbar */}
      <Paper elevation={0} sx={{ mb: 3, borderRadius: 2.5, border: "1px solid #e2e8f0", bgcolor: "#fff", p: 1.5 }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          justifyContent="space-between"
          alignItems="center"
          sx={{ gap: 2 }}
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
              "& .MuiTab-root": { textTransform: "none", fontWeight: 700, fontSize: "0.88rem" },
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

          <Box sx={{ display: "flex", alignItems: "center", gap: 2, width: { xs: "100%", md: "auto" } }}>
            <TextField
              size="small"
              placeholder="Search request..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(0);
              }}
              sx={{ width: { xs: "100%", sm: 260 } }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ color: "#94a3b8" }} />
                  </InputAdornment>
                ),
                sx: {
                  bgcolor: "#f8fafc",
                  borderRadius: "8px",
                  "& fieldset": { borderColor: "#e2e8f0" },
                  "&:hover fieldset": { borderColor: "#cbd5e1" },
                  "&.Mui-focused fieldset": { borderColor: "#9F423C" },
                },
              }}
            />
            <Chip
              label={`Total: ${filteredRequests.length}`}
              size="small"
              sx={{ bgcolor: "#f1f5f9", color: "#334155", fontWeight: 700, borderRadius: "6px" }}
            />
          </Box>
        </Stack>
      </Paper>

      {/* Table Container */}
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
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <CircularProgress size={36} sx={{ color: "#9F423C" }} />
          </Box>
        ) : (
          <>
            <Table>
              <TableHead sx={{ bgcolor: "#f8fafc" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", py: 2, borderBottom: "1px solid #e2e8f0" }}>Request Type</TableCell>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", py: 2, borderBottom: "1px solid #e2e8f0" }}>
                    {requestType === "resident" ? "Resident" : "Household Target"}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", py: 2, borderBottom: "1px solid #e2e8f0" }}>Reason</TableCell>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", py: 2, borderBottom: "1px solid #e2e8f0" }}>Requested Date</TableCell>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", py: 2, borderBottom: "1px solid #e2e8f0" }}>Status</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 800, color: "#334155", py: 2, borderBottom: "1px solid #e2e8f0" }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredRequests.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 6, color: "#64748b" }}>
                      No requests found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRequests.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((item) => (
                    <TableRow key={item.id} sx={{ "&:hover": { bgcolor: "#f8fafc" }, transition: "background-color 0.15s ease" }}>
                      <TableCell sx={{ py: 2, borderBottom: "1px solid #f1f5f9" }}>
                        <Box
                          sx={{
                            bgcolor:
                              item.action === "create"
                                ? "#e8f5e9"
                                : item.action === "update"
                                ? "#e3f2fd"
                                : item.action === "remove_member"
                                ? "#fff3e0"
                                : "#ffebee",
                            color:
                              item.action === "create"
                                ? "#2e7d32"
                                : item.action === "update"
                                ? "#1565c0"
                                : item.action === "remove_member"
                                ? "#e65100"
                                : "#c62828",
                            px: 1.5,
                            py: 0.5,
                            borderRadius: "6px",
                            fontWeight: 700,
                            fontSize: "0.75rem",
                            textTransform: "uppercase",
                            letterSpacing: "0.5px",
                            display: "inline-block",
                            border: "1px solid",
                            borderColor: "currentColor",
                          }}
                        >
                          {item.action === "create"
                            ? requestType === "resident" ? "REGISTER RESIDENT" : "REGISTER HOUSEHOLD"
                            : item.action === "update"
                            ? requestType === "resident" ? "UPDATE PROFILE" : "UPDATE HOUSEHOLD"
                            : item.action === "remove_member"
                            ? "REMOVE MEMBER"
                            : item.action === "archive" || item.action === "delete"
                            ? requestType === "resident" ? "ARCHIVE RESIDENT" : "ARCHIVE HOUSEHOLD"
                            : item.action?.toUpperCase() || "REQUEST"}
                        </Box>
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600, color: "#1e293b", py: 2, borderBottom: "1px solid #f1f5f9" }}>
                        {requestType === "resident"
                          ? (item.resident
                              ? `${item.resident.first_name} ${item.resident.middle_name ? item.resident.middle_name + " " : ""}${item.resident.last_name}`
                              : item.proposed_data
                              ? `${item.proposed_data.first_name || ""} ${item.proposed_data.middle_name ? item.proposed_data.middle_name + " " : ""}${item.proposed_data.last_name || ""}`.trim()
                              : "New Resident")
                          : (item.household
                              ? `${item.household.household_no} - ${item.household.address}`
                              : item.proposed_data?.address || "New Household")}
                      </TableCell>
                      <TableCell sx={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#475569", py: 2, borderBottom: "1px solid #f1f5f9" }}>
                        {item.reason || "-"}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap", color: "#475569", py: 2, borderBottom: "1px solid #f1f5f9" }}>
                        {formatDateTime(item.created_at)}
                      </TableCell>
                      <TableCell sx={{ py: 2, borderBottom: "1px solid #f1f5f9" }}>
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
                          sx={{ fontWeight: 700, fontSize: "0.75rem", borderRadius: "6px" }}
                        />
                      </TableCell>
                      <TableCell align="center" sx={{ py: 2, borderBottom: "1px solid #f1f5f9" }}>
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
                              color: "#475569",
                              borderColor: "#e2e8f0",
                              borderRadius: "6px",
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
                                borderRadius: "6px",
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
                  ))
                )}
              </TableBody>
            </Table>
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
      </TableContainer>

      {/* Cancel Confirmation Dialog */}
      <Dialog
        open={cancelDialogOpen}
        onClose={() => !cancelLoading && setCancelDialogOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5 } }}
      >
        <DialogTitle sx={{ fontWeight: 700, color: "#dc2626" }}>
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
            onClick={() => setCancelDialogOpen(false)}
            disabled={cancelLoading}
            sx={{ textTransform: "none", color: "#64748b" }}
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
      >
        <DialogTitle sx={{ fontWeight: 700, color: "#9F423C" }}>
          View Details
        </DialogTitle>
        <DialogContent dividers>
          {selectedRequest && (
            <Stack spacing={2.5} sx={{ mt: 1 }}>
              <Box
                sx={{
                  bgcolor:
                    selectedRequest.action === "create"
                      ? "#e8f5e9"
                      : selectedRequest.action === "update"
                      ? "#e3f2fd"
                      : selectedRequest.action === "remove_member"
                      ? "#fff3e0"
                      : "#ffebee",
                  color:
                    selectedRequest.action === "create"
                      ? "#2e7d32"
                      : selectedRequest.action === "update"
                      ? "#1565c0"
                      : selectedRequest.action === "remove_member"
                      ? "#e65100"
                      : "#c62828",
                  px: 2,
                  py: 1,
                  borderRadius: "6px",
                  fontWeight: 800,
                  fontSize: "0.8rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  display: "inline-block",
                  alignSelf: "flex-start",
                  border: "1px solid",
                  borderColor: "currentColor",
                }}
              >
                {selectedRequest.action === "create"
                  ? "ADD REQUEST"
                  : selectedRequest.action === "update"
                  ? "UPDATE REQUEST"
                  : selectedRequest.action === "remove_member"
                  ? "REMOVE MEMBER REQUEST"
                  : selectedRequest.action === "archive"
                  ? "ARCHIVE REQUEST"
                  : selectedRequest.action === "delete"
                  ? "ARCHIVE REQUEST"
                  : "REQUEST"}
              </Box>
              {/* Card 1: Requested By & Processed By */}
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" sx={{ color: "#666", fontWeight: 700, textTransform: "uppercase" }}>
                      Requested By
                    </Typography>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
                      <Avatar src={selectedRequest.requested_by?.profile_picture_url || ""}>
                        {getInitials(selectedRequest.requested_by)}
                      </Avatar>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {getDisplayName(selectedRequest.requested_by)}
                        </Typography>
                        <Typography variant="caption" sx={{ color: "#666" }}>
                          @{selectedRequest.requested_by?.username}
                        </Typography>
                      </Box>
                    </Stack>
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" sx={{ color: "#666", fontWeight: 700, textTransform: "uppercase" }}>
                      Processed By
                    </Typography>
                    {selectedRequest.processed_by ? (
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
                        <Avatar src={selectedRequest.processed_by?.profile_picture_url || ""}>
                          {getInitials(selectedRequest.processed_by)}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {getDisplayName(selectedRequest.processed_by)}
                          </Typography>
                          <Typography variant="caption" sx={{ color: "#666" }}>
                            @{selectedRequest.processed_by?.username}
                          </Typography>
                        </Box>
                      </Stack>
                    ) : (
                      <Typography variant="body2" sx={{ mt: 1, color: "#666", fontStyle: "italic" }}>
                        Not processed yet (Pending Review)
                      </Typography>
                    )}
                  </Box>
                </Stack>
              </Paper>

              {/* Card 2: Request Summary */}
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5, color: "#9F423C" }}>
                  Request Summary
                </Typography>
                <Stack spacing={0.8}>
                  <Typography variant="body2">
                    <strong>Type:</strong> {selectedRequest.action === "update" ? "Update" : selectedRequest.action === "create" ? "Create" : selectedRequest.action === "remove_member" ? "Member Removal" : "Delete"}
                  </Typography>
                  <Typography variant="body2">
                    <strong>Resident:</strong>{" "}
                    {selectedRequest.resident
                      ? `${selectedRequest.resident.first_name} ${selectedRequest.resident.last_name}`
                      : selectedRequest.proposed_data
                      ? `${selectedRequest.proposed_data.first_name || ""} ${selectedRequest.proposed_data.last_name || ""}`.trim()
                      : "New Resident"}
                  </Typography>
                  {selectedRequest.proposed_data?.household_role && (
                    <Typography variant="body2">
                      <strong>Proposed Role:</strong> {selectedRequest.proposed_data.household_role === 'head' ? 'Head of the Family' : 'Member'}
                    </Typography>
                  )}
                  {selectedRequest.proposed_data && (selectedRequest.proposed_data.house_block_lot_no || selectedRequest.proposed_data.street_purok_sitio_subd) && (
                    <Typography variant="body2">
                      <strong>Proposed Address:</strong> {[
                        selectedRequest.proposed_data.house_block_lot_no,
                        selectedRequest.proposed_data.street_purok_sitio_subd,
                        selectedRequest.proposed_data.barangay,
                        selectedRequest.proposed_data.city_municipality
                      ].filter(Boolean).join(", ")}
                    </Typography>
                  )}
                  <Typography variant="body2">
                    <strong>Status:</strong> {selectedRequest.status?.toUpperCase()}
                  </Typography>
                  <Typography variant="body2">
                    <strong>Submitted At:</strong> {formatDateTime(selectedRequest.created_at)}
                  </Typography>
                  {selectedRequest.processed_at && (
                    <Typography variant="body2">
                      <strong>Processed At:</strong> {formatDateTime(selectedRequest.processed_at)}
                    </Typography>
                  )}
                  <Typography variant="body2">
                    <strong>Request Reason:</strong> {selectedRequest.reason || "-"}
                  </Typography>
                  {selectedRequest.decision_reason && (
                    <Typography variant="body2">
                      <strong>Decision/Decline Reason:</strong> {selectedRequest.decision_reason || "-"}
                    </Typography>
                  )}
                </Stack>
              </Paper>

              {/* Card 3: Proposed / Comparison Details */}
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5, color: "#9F423C" }}>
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
                            <Typography variant="body2" sx={{ color: "#555" }}>{formatValue(row.before)}</Typography>
                            <Typography variant="body2" sx={{ color: row.changed ? "#9F423C" : "#111", fontWeight: row.changed ? 700 : 500 }}>{formatValue(row.after)}</Typography>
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
                          typeof val === "object" ||
                          key === "reason" ||
                          key === "purok" ||
                          key === "id" ||
                          key === "status" ||
                          key === "member_ids" ||
                          key === "member_relationships"
                        ) return null;

                        const label = key
                          .replace(/_/g, " ")
                          .replace(/\b\w/g, (c) => c.toUpperCase());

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
                            <Typography variant="body2" sx={{ fontWeight: 700, color: "#333" }}>{label}</Typography>
                            <Typography variant="body2" sx={{ color: "#111" }}>{String(val ?? "-")}</Typography>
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

export default AdminRequest;
