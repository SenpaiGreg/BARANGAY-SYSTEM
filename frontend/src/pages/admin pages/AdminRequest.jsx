import React, { useEffect, useState } from "react";
import {
  Box,
  Typography,
  Paper,
  Stack,
  Tabs,
  Tab,
  Chip,
  CircularProgress,
} from "@mui/material";
import API from "../../api/axiosConfig";

function AdminRequest() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeStatus, setActiveStatus] = useState("all");

  const fetchRequests = async (statusFilter = activeStatus) => {
    setLoading(true);
    try {
      const query = statusFilter === "all" ? "" : `?status=${statusFilter}`;
      const response = await API.get(`/resident-change-requests/${query}`);
      if (response.data?.success) {
        setRequests(response.data.requests || []);
      }
    } catch (error) {
      console.error("Failed to fetch admin requests:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests(activeStatus);
  }, [activeStatus]);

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
          mb: 4,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Typography variant="h4" sx={{ fontWeight: 800, color: "#111" }}>
          My Requests
        </Typography>
        <Chip label={`${requests.length} record(s)`} sx={{ fontWeight: 700 }} />
      </Box>

      <Tabs
        value={activeStatus}
        onChange={(_, value) => setActiveStatus(value)}
        sx={{
          mb: 2,
          "& .MuiTab-root": { textTransform: "none", fontWeight: 600 },
        }}
      >
        <Tab label="All" value="all" />
        <Tab label="Pending" value="pending" />
        <Tab label="Approved" value="approved" />
        <Tab label="Declined" value="declined" />
      </Tabs>

      <Paper sx={{ p: 3, borderRadius: 2 }}>
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress />
          </Box>
        ) : requests.length === 0 ? (
          <Typography sx={{ color: "#777", textAlign: "center", py: 4 }}>
            No requests found.
          </Typography>
        ) : (
          <Stack spacing={1.5}>
            {requests.map((item) => (
              <Paper
                key={item.id}
                variant="outlined"
                sx={{ p: 1.5, borderRadius: 1.5 }}
              >
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 2,
                  }}
                >
                  <Box>
                    <Typography
                      variant="body2"
                      sx={{ fontWeight: 700, color: "#333" }}
                    >
                      {item.action.toUpperCase()} - {item.resident?.first_name}{" "}
                      {item.resident?.last_name}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{ color: "#666", display: "block" }}
                    >
                      Request reason: {item.reason}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{ color: "#666", display: "block" }}
                    >
                      Requested: {formatDateTime(item.created_at)}
                    </Typography>
                    {item.processed_by && (
                      <Typography
                        variant="caption"
                        sx={{ color: "#666", display: "block" }}
                      >
                        Processed by:{" "}
                        {item.processed_by.first_name ||
                          item.processed_by.username}{" "}
                        at {formatDateTime(item.processed_at)}
                      </Typography>
                    )}
                    {item.status === "declined" && item.decision_reason && (
                      <Typography
                        variant="caption"
                        sx={{ color: "#d32f2f", display: "block" }}
                      >
                        Decline reason: {item.decision_reason}
                      </Typography>
                    )}
                    {item.status === "approved" && item.decision_reason && (
                      <Typography
                        variant="caption"
                        sx={{ color: "#2e7d32", display: "block" }}
                      >
                        Super admin note: {item.decision_reason}
                      </Typography>
                    )}
                  </Box>
                  <Chip
                    label={item.status.toUpperCase()}
                    color={
                      item.status === "approved"
                        ? "success"
                        : item.status === "pending"
                          ? "warning"
                          : "default"
                    }
                    variant={item.status === "declined" ? "outlined" : "filled"}
                  />
                </Box>
              </Paper>
            ))}
          </Stack>
        )}
      </Paper>
    </Box>
  );
}

export default AdminRequest;
