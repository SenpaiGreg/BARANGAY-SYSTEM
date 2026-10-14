import React, { useEffect, useState, useCallback } from "react";
import {
  Paper,
  Typography,
  Box,
  Button,
  Chip,
  Stack,
  Alert,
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
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import RateReviewIcon from "@mui/icons-material/RateReview";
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
  const [activeStatus, setActiveStatus] = useState("pending");
  const [requestType, setRequestType] = useState("resident");
  const [searchQuery, setSearchQuery] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [openDecisionConfirm, setOpenDecisionConfirm] = useState(false);
  const [pendingDecisionType, setPendingDecisionType] = useState(""); // "approve" or "decline"
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const fetchRequests = useCallback(async (statusFilter = activeStatus, type = requestType) => {
    setLoading(true);
    try {
      const query = statusFilter === "all" ? "" : `?status=${statusFilter}`;
      const endpoint = type === 'resident' ? '/resident-change-requests/' : '/household-change-requests/';
      const response = await API.get(`${endpoint}${query}`);
      if (response.data?.success) {
        setRequests(response.data.requests || []);
      }
    } catch (error) {
      console.error("Failed to fetch requests:", error);
      setFeedbackType("error");
      setFeedback("Failed to load requests.");
    } finally {
      setLoading(false);
    }
  }, [activeStatus, requestType]);

  useEffect(() => {
    fetchRequests(activeStatus, requestType);
  }, [activeStatus, requestType, fetchRequests]);

  const filteredRequests = requests.filter((item) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const name = requestType === "resident"
        ? (item.resident ? `${item.resident.first_name || ""} ${item.resident.middle_name || ""} ${item.resident.last_name || ""}` : item.proposed_data ? `${item.proposed_data.first_name || ""} ${item.proposed_data.last_name || ""}` : "New Resident")
        : (item.household?.household_no || `HH-${item.household?.id}` || "");
      const requestedBy = item.requested_by?.first_name || item.requested_by?.username || "";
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
      fetchRequests(activeStatus);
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

  const getReviewRows = (requestItem) => {
    let before = {};
    if (requestType === 'resident') {
      before = requestItem?.resident || {};
    } else {
      before = requestItem?.original_data || {};
    }
    const after = { ...before, ...(requestItem?.proposed_data || {}) };

    const keys = requestType === 'resident' 
      ? COMPARISON_FIELDS.map(f => f[0]) 
      : Object.keys(requestItem?.proposed_data || {});

    const getLabel = (k) => {
      if (requestType === 'resident') {
        const field = COMPARISON_FIELDS.find(f => f[0] === k);
        return field ? field[1] : k;
      }
      return k.replace(/_/g, ' ').toUpperCase();
    };

    return keys.map((key) => {
      const beforeVal = before[key];
      const afterVal = after[key];
      return {
        key,
        label: getLabel(key),
        before: beforeVal,
        after: afterVal,
        changed: formatValue(beforeVal) !== formatValue(afterVal),
      };
    });
  };

  return (
    <Box
      sx={{
        width: "100%",
        boxSizing: "border-box",
        px: { xs: 3, sm: 4, md: 5 },
        py: { xs: 3, md: 4 },
        bgcolor: "#f9fafc",
        minHeight: "100vh",
      }}
    >
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 4,
        }}
      >
        <Typography variant="h4" sx={{ fontWeight: "bold" }}>
          Request Management
        </Typography>
      </Box>

      {/* Tabs & Search */}
      <Paper sx={{ mb: 3, borderRadius: 2, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
        <Stack
          direction={{ xs: "column", lg: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", lg: "center" }}
          sx={{ px: 2, py: 1.5, gap: 2 }}
        >
          <Tabs
            value={requestType}
            onChange={(_, value) => {
              setRequestType(value);
            }}
            sx={{
              "& .MuiTab-root": { textTransform: "none", fontWeight: 700 },
              "& .Mui-selected": { color: "#9F423C !important" },
              "& .MuiTabs-indicator": { backgroundColor: "#9F423C" },
            }}
          >
            <Tab label="Resident Requests" value="resident" />
            <Tab label="Household Requests" value="household" />
          </Tabs>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems="center">
            <Tabs
              value={activeStatus}
              onChange={(_, value) => setActiveStatus(value)}
              sx={{
                minHeight: 36,
                "& .MuiTab-root": { textTransform: "none", fontWeight: 600, minHeight: 36, py: 0.5 },
                "& .Mui-selected": { color: "#9F423C !important" },
                "& .MuiTabs-indicator": { backgroundColor: "#9F423C" },
              }}
            >
              <Tab label="Pending" value="pending" />
              <Tab label="Approved" value="approved" />
              <Tab label="Declined" value="declined" />
              <Tab label="Cancelled" value="cancelled" />
              <Tab label="All" value="all" />
            </Tabs>

            <TextField
              size="small"
              placeholder="Search request..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              sx={{ width: { xs: "100%", sm: 240 } }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ color: "#888" }} />
                  </InputAdornment>
                ),
              }}
            />
          </Stack>
        </Stack>
      </Paper>

      {feedback && (
        <Alert severity={feedbackType} sx={{ mb: 2 }}>
          {feedback}
        </Alert>
      )}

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
                <TableCell sx={{ fontWeight: 700 }}>Request Type</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>
                  {requestType === "resident" ? "Resident" : "Household"}
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Requested By</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Reason</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Requested Date</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell align="center" sx={{ fontWeight: 700 }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredRequests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6, color: "#777" }}>
                    No requests found.
                  </TableCell>
                </TableRow>
              ) : (
                filteredRequests.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((requestItem) => (
                  <TableRow key={requestItem.id} hover>
                    <TableCell>
                      <Box
                        sx={{
                          bgcolor:
                            requestItem.action === "create"
                              ? "#e8f5e9"
                              : requestItem.action === "update"
                              ? "#e3f2fd"
                              : requestItem.action === "remove_member"
                              ? "#fff3e0"
                              : "#ffebee",
                          color:
                            requestItem.action === "create"
                              ? "#2e7d32"
                              : requestItem.action === "update"
                              ? "#1565c0"
                              : requestItem.action === "remove_member"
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
                        {requestType === "resident"
                          ? requestItem.action === "create"
                            ? "REGISTER RESIDENT"
                            : requestItem.action === "update"
                            ? "UPDATE RESIDENT PROFILE"
                            : requestItem.action === "delete"
                            ? "ARCHIVE RESIDENT"
                            : requestItem.action?.toUpperCase() || "REQUEST"
                          : requestItem.action === "create"
                          ? "REGISTER HOUSEHOLD"
                          : requestItem.action === "update"
                          ? "UPDATE HOUSEHOLD"
                          : requestItem.action === "remove_member"
                          ? "REMOVE MEMBER"
                          : requestItem.action === "archive"
                          ? "ARCHIVE HOUSEHOLD"
                          : requestItem.action?.toUpperCase() || "REQUEST"}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>
                      {requestType === "resident"
                        ? requestItem.resident
                          ? `${requestItem.resident.first_name} ${requestItem.resident.middle_name ? requestItem.resident.middle_name + " " : ""}${requestItem.resident.last_name}`
                          : requestItem.proposed_data
                          ? `${requestItem.proposed_data.first_name || ""} ${requestItem.proposed_data.middle_name ? requestItem.proposed_data.middle_name + " " : ""}${requestItem.proposed_data.last_name || ""}`.trim()
                          : "New Resident"
                        : requestItem.status === "pending" && requestItem.action === "create"
                        ? "Pending Creation"
                        : requestItem.household?.household_no || `HH-${requestItem.household?.id}` || "N/A"}
                    </TableCell>
                    <TableCell sx={{ color: "#555" }}>
                      {requestItem.requested_by?.first_name || requestItem.requested_by?.username || "Admin"}
                    </TableCell>
                    <TableCell sx={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {requestItem.reason || "-"}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {formatDateTime(requestItem.created_at)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={requestItem.status.toUpperCase()}
                        color={
                          requestItem.status === "approved"
                            ? "success"
                            : requestItem.status === "pending"
                            ? "warning"
                            : "default"
                        }
                        variant={requestItem.status === "declined" ? "outlined" : "filled"}
                        sx={{ fontWeight: 700, fontSize: "0.75rem" }}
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
                              }
                            : {
                                borderColor: "#ccc",
                                color: "#666",
                                "&:hover": { borderColor: "#9F423C", color: "#9F423C", bgcolor: "rgba(159, 66, 60, 0.04)" },
                                textTransform: "none",
                                borderRadius: 1.5,
                              }
                        }
                      >
                        {requestItem.status === "pending" ? "Review" : "View Details"}
                      </Button>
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
      >
        <DialogTitle sx={{ fontWeight: 700, color: "#9F423C" }}>
          View Details
        </DialogTitle>
        <DialogContent dividers>
          {selectedRequest && (
            <>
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
                    <strong>Type:</strong> {selectedRequest.action === "update" ? "Update" : selectedRequest.action === "create" ? "Create" : selectedRequest.action === "remove_member" ? "Member Removal" : selectedRequest.action === "archive" ? "Archive" : selectedRequest.action === "delete" ? "Archive" : selectedRequest.action}
                  </Typography>
                  <Typography variant="body2">
                    {requestType === 'resident' ? (
                      <>
                        <strong>Resident:</strong>{" "}
                        {selectedRequest.resident
                          ? `${selectedRequest.resident.first_name} ${selectedRequest.resident.last_name}`
                          : selectedRequest.proposed_data
                          ? `${selectedRequest.proposed_data.first_name || ""} ${selectedRequest.proposed_data.last_name || ""}`.trim()
                          : "New Resident"}
                      </>
                    ) : (
                      <>
                        <strong>Household:</strong>{" "}
                        {selectedRequest.status === 'pending' && selectedRequest.action === 'create' 
                          ? 'Pending Creation' 
                          : `${selectedRequest.household?.household_no || ('HH-' + selectedRequest.household?.id) || 'N/A'}`}
                      </>
                    )}
                  </Typography>
                  {requestType === 'resident' && selectedRequest.proposed_data?.household_role && (
                    <Typography variant="body2">
                      <strong>Proposed Role:</strong> {selectedRequest.proposed_data.household_role === 'head' ? 'Head of the Family' : 'Member'}
                    </Typography>
                  )}
                  {requestType === 'resident' && selectedRequest.proposed_data && (selectedRequest.proposed_data.house_block_lot_no || selectedRequest.proposed_data.street_purok_sitio_subd) && (
                    <Typography variant="body2">
                      <strong>Proposed Address:</strong> {[
                        selectedRequest.proposed_data.house_block_lot_no,
                        selectedRequest.proposed_data.street_purok_sitio_subd,
                        selectedRequest.proposed_data.barangay,
                        selectedRequest.proposed_data.city_municipality
                      ].filter(Boolean).join(", ")}
                    </Typography>
                  )}
                  {requestType === 'household' && selectedRequest.action === 'create' && selectedRequest.proposed_data && (
                    <>
                      <Typography variant="body2">
                        <strong>Proposed Address:</strong> {selectedRequest.proposed_data.address || [
                          selectedRequest.proposed_data.house_block_lot_no,
                          selectedRequest.proposed_data.street_purok_sitio_subd,
                          selectedRequest.proposed_data.barangay,
                          selectedRequest.proposed_data.city_municipality
                        ].filter(Boolean).join(", ")}
                      </Typography>
                      {selectedRequest.proposed_data.household_head_resident_id && (
                        <Typography variant="body2">
                          <strong>Proposed Head Resident ID:</strong> {selectedRequest.proposed_data.household_head_resident_id}
                        </Typography>
                      )}
                    </>
                  )}
                  {requestType === "household" && selectedRequest.action === "remove_member" && selectedRequest.household?.address && (
                    <Typography variant="body2">
                      <strong>Address:</strong> {selectedRequest.household.address}
                    </Typography>
                  )}
                  {requestType === "household" && selectedRequest.action === "remove_member" && (
                    <Typography variant="body2">
                      <strong>Head of Family:</strong> {getHeadOfFamilyName(selectedRequest.household)}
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
                      <strong>Decision Reason:</strong> {selectedRequest.decision_reason || "-"}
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
              borderRadius: 2,
              px: 4,
              borderColor: "#ccc",
              color: "#333",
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
    </Box>
  );
}

export default SuperAdminRequest;
