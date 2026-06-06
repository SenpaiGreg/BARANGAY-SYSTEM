import React, { useEffect, useState } from "react";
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
} from "@mui/material";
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

function SuperAdminRequest() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [feedbackType, setFeedbackType] = useState("success");
  const [activeStatus, setActiveStatus] = useState("pending");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [decisionReason, setDecisionReason] = useState("");

  const fetchRequests = async (statusFilter = activeStatus) => {
    setLoading(true);
    try {
      const query = statusFilter === "all" ? "" : `?status=${statusFilter}`;
      const response = await API.get(`/resident-change-requests/${query}`);
      if (response.data?.success) {
        setRequests(response.data.requests || []);
      }
    } catch (error) {
      console.error("Failed to fetch resident change requests:", error);
      setFeedbackType("error");
      setFeedback("Failed to load requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests(activeStatus);
  }, [activeStatus]);

  const openReviewDialog = (requestItem) => {
    setSelectedRequest(requestItem);
    setDecisionReason("");
    setReviewOpen(true);
  };

  const handleDecision = async (requestId, decision) => {
    if (decision === "decline" && !decisionReason.trim()) {
      setFeedbackType("error");
      setFeedback("Decline reason is required.");
      return;
    }

    try {
      const response = await API.post(
        `/resident-change-requests/${requestId}/decision/`,
        {
          decision,
          decision_reason: decisionReason.trim(),
        },
      );
      setFeedbackType("success");
      setFeedback(response.data?.message || "Request processed.");
      setTimeout(() => setFeedback(""), 3000);
      fetchRequests(activeStatus);
      setDecisionReason("");
      setSelectedRequest(null);
      setReviewOpen(false);
    } catch (error) {
      console.error("Failed to process request:", error);
      setFeedbackType("error");
      setFeedback(
        error.response?.data?.message || "Failed to process request.",
      );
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

  return (
    <Box
      sx={{
        width: "100%",
        boxSizing: "border-box",
        px: { xs: 3, sm: 4, md: 6, lg: 8 },
        py: { xs: 4, md: 6 },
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
        <Chip
          label={`${requests.length} ${activeStatus === "all" ? "Records" : activeStatus.charAt(0).toUpperCase() + activeStatus.slice(1)}`}
          color={
            activeStatus === "pending" && requests.length > 0
              ? "error"
              : "default"
          }
          size="small"
          sx={{ fontSize: "0.9rem", fontWeight: "bold" }}
        />
      </Box>

      <Tabs
        value={activeStatus}
        onChange={(_, value) => setActiveStatus(value)}
        sx={{
          mb: 2,
          "& .MuiTab-root": { textTransform: "none", fontWeight: 600 },
        }}
      >
        <Tab label="Pending" value="pending" />
        <Tab label="Approved" value="approved" />
        <Tab label="Declined" value="declined" />
        <Tab label="All" value="all" />
      </Tabs>

      {feedback && (
        <Alert severity={feedbackType} sx={{ mb: 2 }}>
          {feedback}
        </Alert>
      )}

      <Paper
        sx={{
          p: 3,
          borderRadius: 2,
          border: "1px solid #e9ecef",
          boxShadow: "none",
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: "bold", mb: 3 }}>
          Resident Request (
          {activeStatus === "all"
            ? "All"
            : activeStatus.charAt(0).toUpperCase() + activeStatus.slice(1)}
          )
        </Typography>

        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 5 }}>
            <CircularProgress />
          </Box>
        ) : requests.length === 0 ? (
          <Typography
            variant="body1"
            sx={{ color: "#999", textAlign: "center", py: 4 }}
          >
            No requests found.
          </Typography>
        ) : (
          <Stack spacing={2.2}>
            {requests.map((requestItem) => (
              <Paper
                key={requestItem.id}
                variant="outlined"
                sx={{ p: 2, borderRadius: 2 }}
              >
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 2,
                  }}
                >
                  <Box>
                    <Typography sx={{ fontWeight: 700 }}>
                      {requestItem.action === "update"
                        ? "Update Request"
                        : "Delete Request"}
                    </Typography>
                    <Typography variant="body2" sx={{ color: "#555", mt: 0.5 }}>
                      Resident: {requestItem.resident?.first_name}{" "}
                      {requestItem.resident?.last_name}
                    </Typography>
                    <Typography variant="body2" sx={{ color: "#555" }}>
                      Requested by:{" "}
                      {requestItem.requested_by?.first_name ||
                        requestItem.requested_by?.username}
                    </Typography>
                    <Typography variant="body2" sx={{ color: "#555" }}>
                      Reason: {requestItem.reason}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{ color: "#666", display: "block" }}
                    >
                      Requested: {formatDateTime(requestItem.created_at)}
                    </Typography>
                    {requestItem.processed_by && (
                      <Typography
                        variant="caption"
                        sx={{ color: "#666", display: "block" }}
                      >
                        Processed by:{" "}
                        {requestItem.processed_by.first_name ||
                          requestItem.processed_by.username}{" "}
                        at {formatDateTime(requestItem.processed_at)}
                      </Typography>
                    )}
                    {requestItem.status === "declined" &&
                      requestItem.decision_reason && (
                        <Typography variant="body2" sx={{ color: "#d32f2f" }}>
                          Decline reason: {requestItem.decision_reason}
                        </Typography>
                      )}
                  </Box>

                  {requestItem.status === "pending" ? (
                    <Button
                      variant="contained"
                      onClick={() => openReviewDialog(requestItem)}
                      sx={{
                        bgcolor: "#9F423C",
                        "&:hover": { bgcolor: "#803430" },
                      }}
                    >
                      Review
                    </Button>
                  ) : (
                    <Chip
                      label={requestItem.status.toUpperCase()}
                      color={
                        requestItem.status === "approved"
                          ? "success"
                          : "default"
                      }
                      variant={
                        requestItem.status === "declined"
                          ? "outlined"
                          : "filled"
                      }
                    />
                  )}
                </Box>
              </Paper>
            ))}
          </Stack>
        )}
      </Paper>

      <Dialog
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700, color: "#9F423C" }}>
          Review Request Before Decision
        </DialogTitle>
        <DialogContent dividers>
          {selectedRequest && (
            <>
              <Typography sx={{ mb: 1.5, fontWeight: 700 }}>
                {selectedRequest.action === "update"
                  ? "Update Request"
                  : "Delete Request"}
              </Typography>
              <Typography variant="body2" sx={{ color: "#555", mb: 2 }}>
                Resident: {selectedRequest.resident?.first_name}{" "}
                {selectedRequest.resident?.last_name}
              </Typography>
              <Typography variant="body2" sx={{ color: "#555", mb: 2 }}>
                Request reason: {selectedRequest.reason}
              </Typography>

              {selectedRequest.action === "update" ? (
                <Grid container spacing={1.5}>
                  {COMPARISON_FIELDS.map(([key, label]) => (
                    <Grid item xs={12} md={6} key={key}>
                      <Paper variant="outlined" sx={{ p: 1.2 }}>
                        <Typography
                          variant="caption"
                          sx={{ color: "#666", fontWeight: 700 }}
                        >
                          {label}
                        </Typography>
                        <Typography variant="body2" sx={{ mt: 0.5 }}>
                          Old:{" "}
                          {String(selectedRequest.resident?.[key] ?? "") || "-"}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{ mt: 0.2, color: "#1b5e20", fontWeight: 700 }}
                        >
                          New:{" "}
                          {String(
                            selectedRequest.proposed_data?.[key] ??
                              selectedRequest.resident?.[key] ??
                              "",
                          ) || "-"}
                        </Typography>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
              ) : (
                <Typography variant="body2" sx={{ color: "#333" }}>
                  This request will permanently delete the resident record if
                  approved.
                </Typography>
              )}

              <TextField
                label="Decline Reason (required when declining)"
                value={decisionReason}
                onChange={(e) => setDecisionReason(e.target.value)}
                multiline
                minRows={3}
                fullWidth
                sx={{ mt: 2 }}
              />
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setReviewOpen(false)}>Close</Button>
          <Button
            variant="contained"
            color="success"
            onClick={() =>
              selectedRequest && handleDecision(selectedRequest.id, "approve")
            }
          >
            Approve
          </Button>
          <Button
            variant="outlined"
            color="error"
            onClick={() =>
              selectedRequest && handleDecision(selectedRequest.id, "decline")
            }
          >
            Decline
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default SuperAdminRequest;
