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
  Divider,
} from "@mui/material";
import HistoryIcon from "@mui/icons-material/History";
import SearchIcon from "@mui/icons-material/Search";
import API from "../../api/axiosConfig";

function SuperAdminTrials() {
  const [trails, setTrails] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedTrail, setSelectedTrail] = useState(null);

  const fieldLabels = {
    resident_no: "Resident No",
    first_name: "First Name",
    middle_name: "Middle Name",
    last_name: "Last Name",
    birth_date: "Birth Date",
    gender: "Gender",
    civil_status: "Civil Status",
    address: "Address",
    employment_status: "Employment Status",
    contact_no: "Contact No",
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
      return new Date(value).toLocaleString();
    } catch {
      return value;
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

  const getReviewRows = (trail) => {
    const before = trail?.original_data || {};
    const after = trail?.resulting_data || trail?.proposed_data || {};

    const keys = Object.keys(fieldLabels).filter(
      (key) =>
        Object.prototype.hasOwnProperty.call(before, key) ||
        Object.prototype.hasOwnProperty.call(after, key),
    );

    return keys.map((key) => ({
      key,
      label: fieldLabels[key] || key,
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

  const filteredTrails = trails.filter((item) => {
    const searchable =
      `${item.resident_name} ${item.action} ${item.status} ${item.requested_by} ${item.processed_by || ""} ${item.request_reason || ""} ${item.decision_reason || ""}`.toLowerCase();
    if (searchQuery && !searchable.includes(searchQuery.toLowerCase())) {
      return false;
    }

    const createdDate = item.created_at ? new Date(item.created_at) : null;
    if (
      startDate &&
      createdDate &&
      createdDate < new Date(`${startDate}T00:00:00`)
    ) {
      return false;
    }
    if (
      endDate &&
      createdDate &&
      createdDate > new Date(`${endDate}T23:59:59`)
    ) {
      return false;
    }

    return true;
  });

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
        <Typography variant="h4" sx={{ fontWeight: 800, color: "#111" }}>
          Audit Trails
        </Typography>
        <Button
          variant="contained"
          startIcon={<HistoryIcon />}
          onClick={fetchTrails}
          sx={{ bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" } }}
        >
          Refresh Log
        </Button>
      </Box>

      <Paper
        sx={{
          p: 3,
          borderRadius: 2,
          border: "1px solid #e9ecef",
          boxShadow: "none",
        }}
      >
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, mb: 2.5 }}>
          <TextField
            size="small"
            placeholder="Search audit entries"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: "#888" }} />
                </InputAdornment>
              ),
            }}
            sx={{ minWidth: 280, bgcolor: "#fff" }}
          />
          <TextField
            size="small"
            type="date"
            label="Start Date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            size="small"
            type="date"
            label="End Date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          <Button
            onClick={() => {
              setSearchQuery("");
              setStartDate("");
              setEndDate("");
            }}
            sx={{ textTransform: "none" }}
          >
            Clear
          </Button>
        </Box>

        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress />
          </Box>
        ) : filteredTrails.length === 0 ? (
          <Typography sx={{ color: "#777", textAlign: "center", py: 4 }}>
            No audit records found.
          </Typography>
        ) : (
          <Stack spacing={1.4}>
            {filteredTrails.map((item) => (
              <Paper
                key={item.id}
                variant="outlined"
                sx={{ p: 1.5, borderRadius: 1.5 }}
              >
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 2,
                    alignItems: "center",
                  }}
                >
                  <Box>
                    <Typography
                      variant="body2"
                      sx={{ fontWeight: 700, color: "#333" }}
                    >
                      {item.action.toUpperCase()} - {item.resident_name}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{ color: "#666", display: "block" }}
                    >
                      Requested by: {item.requested_by}
                    </Typography>
                    {item.processed_by && (
                      <Typography
                        variant="caption"
                        sx={{ color: "#666", display: "block" }}
                      >
                        Processed by: {item.processed_by}
                      </Typography>
                    )}
                    <Typography
                      variant="caption"
                      sx={{ color: "#666", display: "block" }}
                    >
                      Request reason: {item.request_reason}
                    </Typography>
                    {item.decision_reason && (
                      <Typography
                        variant="caption"
                        sx={{ color: "#666", display: "block" }}
                      >
                        Decision note: {item.decision_reason}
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
                <Box
                  sx={{ mt: 1.5, display: "flex", justifyContent: "flex-end" }}
                >
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setSelectedTrail(item)}
                  >
                    Review
                  </Button>
                </Box>
              </Paper>
            ))}
          </Stack>
        )}
      </Paper>

      <Dialog
        open={Boolean(selectedTrail)}
        onClose={() => setSelectedTrail(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ pb: 1 }}>Audit Review</DialogTitle>
        <DialogContent dividers>
          {selectedTrail && (
            <Stack spacing={2}>
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" sx={{ color: "#666" }}>
                      Requested By
                    </Typography>
                    <Stack
                      direction="row"
                      spacing={1}
                      alignItems="center"
                      sx={{ mt: 0.5 }}
                    >
                      <Avatar
                        src={
                          selectedTrail.requested_by_user
                            ?.profile_picture_url || ""
                        }
                      >
                        {getInitials(selectedTrail.requested_by_user)}
                      </Avatar>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {getDisplayName(selectedTrail.requested_by_user)}
                        </Typography>
                        <Typography variant="caption" sx={{ color: "#666" }}>
                          @
                          {selectedTrail.requested_by_user?.username ||
                            selectedTrail.requested_by}
                        </Typography>
                      </Box>
                    </Stack>
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" sx={{ color: "#666" }}>
                      Processed By
                    </Typography>
                    {selectedTrail.processed_by_user ? (
                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                        sx={{ mt: 0.5 }}
                      >
                        <Avatar
                          src={
                            selectedTrail.processed_by_user
                              ?.profile_picture_url || ""
                          }
                        >
                          {getInitials(selectedTrail.processed_by_user)}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {getDisplayName(selectedTrail.processed_by_user)}
                          </Typography>
                          <Typography variant="caption" sx={{ color: "#666" }}>
                            @
                            {selectedTrail.processed_by_user?.username ||
                              selectedTrail.processed_by}
                          </Typography>
                        </Box>
                      </Stack>
                    ) : (
                      <Typography
                        variant="body2"
                        sx={{ mt: 0.5, color: "#666" }}
                      >
                        Not processed yet
                      </Typography>
                    )}
                  </Box>
                </Stack>
              </Paper>

              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 800, mb: 1.2 }}
                >
                  Request Summary
                </Typography>
                <Typography variant="body2" sx={{ color: "#333", mb: 0.5 }}>
                  Resident:{" "}
                  <strong>{selectedTrail.resident_name || "-"}</strong>
                </Typography>
                <Typography variant="body2" sx={{ color: "#333", mb: 0.5 }}>
                  Action:{" "}
                  <strong>{selectedTrail.action?.toUpperCase() || "-"}</strong>
                </Typography>
                <Typography variant="body2" sx={{ color: "#333", mb: 0.5 }}>
                  Status:{" "}
                  <strong>{selectedTrail.status?.toUpperCase() || "-"}</strong>
                </Typography>
                <Typography variant="body2" sx={{ color: "#333", mb: 0.5 }}>
                  Submitted At:{" "}
                  <strong>{formatDateTime(selectedTrail.created_at)}</strong>
                </Typography>
                <Typography variant="body2" sx={{ color: "#333", mb: 0.5 }}>
                  Processed At:{" "}
                  <strong>{formatDateTime(selectedTrail.processed_at)}</strong>
                </Typography>
                <Typography variant="body2" sx={{ color: "#333", mb: 0.5 }}>
                  Request Reason:{" "}
                  <strong>{selectedTrail.request_reason || "-"}</strong>
                </Typography>
                <Typography variant="body2" sx={{ color: "#333" }}>
                  Decision Reason:{" "}
                  <strong>{selectedTrail.decision_reason || "-"}</strong>
                </Typography>
              </Paper>

              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 800, mb: 1.2 }}
                >
                  Update Details
                </Typography>
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: "1.2fr 1fr 1fr",
                    gap: 1,
                    mb: 1,
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{ color: "#666", fontWeight: 700 }}
                  >
                    Field
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ color: "#666", fontWeight: 700 }}
                  >
                    Before
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ color: "#666", fontWeight: 700 }}
                  >
                    After
                  </Typography>
                </Box>
                <Divider sx={{ mb: 1.2 }} />
                <Stack spacing={0.8}>
                  {getReviewRows(selectedTrail).length === 0 ? (
                    <Typography variant="body2" sx={{ color: "#777" }}>
                      No comparison data captured for this record.
                    </Typography>
                  ) : (
                    getReviewRows(selectedTrail).map((row) => (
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
                        <Typography
                          variant="body2"
                          sx={{ fontWeight: 700, color: "#333" }}
                        >
                          {row.label}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "#555" }}>
                          {formatValue(row.before)}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{
                            color: "#111",
                            fontWeight: row.changed ? 700 : 500,
                          }}
                        >
                          {formatValue(row.after)}
                        </Typography>
                      </Box>
                    ))
                  )}
                </Stack>
              </Paper>

              <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                <Button
                  variant="contained"
                  onClick={() => setSelectedTrail(null)}
                >
                  Close Review
                </Button>
              </Box>
            </Stack>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}

export default SuperAdminTrials;
