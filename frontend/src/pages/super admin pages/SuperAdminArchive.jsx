import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Typography,
  Paper,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Chip,
  Button,
  TextField,
  InputAdornment,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
  Divider,
  Snackbar,
  Alert,
  Autocomplete,
  IconButton,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import RestorePageIcon from "@mui/icons-material/RestorePage";
import VisibilityIcon from "@mui/icons-material/Visibility";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import API from "../../api/axiosConfig";

function SuperAdminArchive() {
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [residents, setResidents] = useState([]);
  const [households, setHouseholds] = useState([]);
  const [activeResidents, setActiveResidents] = useState([]);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Detail modal state
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [detailType, setDetailType] = useState("resident"); // 'resident' or 'household'

  // Confirm dialog state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [itemToRestore, setItemToRestore] = useState(null);
  const [restoreType, setRestoreType] = useState("resident");
  const [restoreHead, setRestoreHead] = useState(null);
  const [restoreAdditionalMembers, setRestoreAdditionalMembers] = useState([]);
  const [restoreMemberDraft, setRestoreMemberDraft] = useState(null);
  const [restoreRoleDraft, setRestoreRoleDraft] = useState("");
  const [restoreReason, setRestoreReason] = useState("");
  const [restoreFormError, setRestoreFormError] = useState("");

  // Snackbar state
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });

  const fetchArchive = useCallback(async () => {
    setLoading(true);
    try {
      const [archiveRes, residentsRes] = await Promise.all([
        API.get("/archive/"),
        API.get("/residents/").catch(() => ({ data: { success: false, residents: [] } })),
      ]);
      if (archiveRes.data?.success) {
        setResidents(archiveRes.data.residents || []);
        setHouseholds(archiveRes.data.households || []);
      } else {
        showSnackbar("Failed to fetch archive information.", "error");
      }
      if (residentsRes.data?.success) {
        setActiveResidents(residentsRes.data.residents || []);
      }
    } catch (error) {
      console.error("Error fetching archive data:", error);
      showSnackbar("An error occurred while retrieving archived data.", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchArchive();
  }, [fetchArchive]);

  const showSnackbar = (message, severity = "success") => {
    setSnackbar({ open: true, message, severity });
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
    setSearchQuery("");
    setPage(0);
  };

  const handleOpenDetail = (item, type) => {
    setSelectedItem(item);
    setDetailType(type);
    setDetailOpen(true);
  };

  const isRestoringEmptyHousehold =
    restoreType === "household" &&
    itemToRestore &&
    (itemToRestore.members || []).filter((m) => !m.is_archived).length === 0;

  const getResidentOptionLabel = (r) => {
    if (!r) return "";
    const name = `${r.first_name || ""} ${r.middle_name || ""} ${r.last_name || ""}`.replace(/\s+/g, " ").trim();
    return `${r.resident_no ? `[${r.resident_no}] ` : ""}${name}`;
  };

  const formatDateTime = (isoString) => {
    if (!isoString) return "N/A";
    const dt = new Date(isoString);
    if (Number.isNaN(dt.getTime())) return isoString;
    return dt.toLocaleString("en-PH", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const computeAge = (birthDate) => {
    if (!birthDate) return "N/A";
    const dob = new Date(birthDate);
    if (Number.isNaN(dob.getTime())) return "N/A";
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age -= 1;
    return age >= 0 ? `${age} years old` : "N/A";
  };

  const getSectorIdValidity = (sectorId) => {
    if (!sectorId || !sectorId.has_id) return "N/A";
    if (sectorId.lifetime) return "Lifetime";
    if (!sectorId.expires_on) return "N/A";
    const exp = new Date(`${sectorId.expires_on}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Math.ceil((exp - today) / 86400000);
    if (days < 0) return `Expired (${Math.abs(days)}d ago)`;
    if (days <= 30) return `Expiring soon (${days}d left)`;
    return "Valid";
  };

  const formatEducation = (edu) => {
    if (!edu) return "";
    const arr = Array.isArray(edu) ? edu.filter(Boolean) : [String(edu).trim()].filter(Boolean);
    if (arr.length === 0) return "";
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
    return arr.reduce((best, cur) => (rank.indexOf(cur) >= rank.indexOf(best) ? cur : best));
  };

  const getArchiveSourceLabel = (item) => {
    if (!item) return "Archived";
    const reasonText = (item.archive_reason || "").trim().toLowerCase();
    if (reasonText.startsWith("auto-archived")) return "Auto-Archived (Empty Household)";
    if (item.archive_approved_by_info) return "Admin Request (Approved)";
    if (item.archived_by_info) return `Direct Archive (${item.archived_by_info.role || "Super Admin"})`;
    return "System / Legacy Archive";
  };

  const detailFieldLabelSx = {
    fontWeight: 700,
    fontSize: "0.78rem",
    color: "#333",
    mb: 0.5,
  };

  const detailReadOnlyFieldSx = {
    "& .MuiOutlinedInput-root": {
      borderRadius: 1.5,
      backgroundColor: "#fafafa",
      "& fieldset": { borderColor: "#e2e8f0" },
      "&.Mui-disabled": {
        backgroundColor: "#fafafa",
      },
      "& input.Mui-disabled, & textarea.Mui-disabled": {
        WebkitTextFillColor: "#000000",
        color: "#000000",
        fontWeight: 500,
        fontSize: "0.9rem",
      },
    },
  };

  const handleOpenRestoreConfirm = (item, type) => {
    setItemToRestore(item);
    setRestoreType(type);
    setRestoreHead(null);
    setRestoreAdditionalMembers([]);
    setRestoreMemberDraft(null);
    setRestoreRoleDraft("");
    setRestoreReason("");
    setRestoreFormError("");
    setConfirmOpen(true);
  };

  const handleAddRestoreMember = () => {
    if (!restoreMemberDraft) return;
    if (!restoreRoleDraft.trim()) {
      setRestoreFormError("Please enter the member's role/relationship to the head.");
      return;
    }
    setRestoreFormError("");
    setRestoreAdditionalMembers((prev) => [
      ...prev,
      { resident: restoreMemberDraft, relationship: restoreRoleDraft.trim() },
    ]);
    setRestoreMemberDraft(null);
    setRestoreRoleDraft("");
  };

  const handleRestore = async () => {
    if (!itemToRestore) return;
    if (!restoreReason.trim()) {
      setRestoreFormError(`Reason is required to restore this ${restoreType}.`);
      return;
    }
    if (isRestoringEmptyHousehold && !restoreHead) {
      setRestoreFormError("Please select a Head of Household before restoring.");
      return;
    }
    try {
      const payload = {
        type: restoreType,
        id: itemToRestore.id,
        reason: restoreReason.trim(),
      };
      if (isRestoringEmptyHousehold && restoreHead) {
        payload.household_head_resident_id = restoreHead.id;
        payload.member_ids = [
          restoreHead.id,
          ...restoreAdditionalMembers.map((entry) => entry.resident.id),
        ];
        payload.member_relationships = [
          { resident_id: restoreHead.id, relationship: "Head of the Family" },
          ...restoreAdditionalMembers.map((entry) => ({
            resident_id: entry.resident.id,
            relationship: entry.relationship,
          })),
        ];
      }

      const response = await API.post("/archive/", payload);
      if (response.data?.success) {
        showSnackbar(
          `${restoreType === "resident" ? "Resident" : "Household"} restored successfully!`,
          "success"
        );
        fetchArchive();
        setConfirmOpen(false);
        setItemToRestore(null);
        setRestoreReason("");
      } else {
        showSnackbar(response.data.message || "Failed to restore record.", "error");
      }
    } catch (error) {
      console.error("Error restoring item:", error);
      const errMsg = error.response?.data?.message || "An error occurred during restore.";
      setRestoreFormError(errMsg);
      showSnackbar(errMsg, "error");
    }
  };

  // Filter residents
  const filteredResidents = residents.filter((r) => {
    const fullName = `${r.first_name} ${r.middle_name || ""} ${r.last_name}`.toLowerCase();
    const resNo = (r.resident_no || "").toLowerCase();
    const query = searchQuery.toLowerCase();
    return fullName.includes(query) || resNo.includes(query);
  });

  // Filter households
  const filteredHouseholds = households.filter((h) => {
    const hhNo = (h.household_no || "").toLowerCase();
    const headName = h.household_head_resident
      ? `${h.household_head_resident.first_name} ${h.household_head_resident.last_name}`.toLowerCase()
      : "";
    const addr = (h.address || "").toLowerCase();
    const query = searchQuery.toLowerCase();
    return hhNo.includes(query) || headName.includes(query) || addr.includes(query);
  });

  return (
    <Box sx={{ width: "100%", boxSizing: "border-box", px: { xs: 3, sm: 4, md: 5 }, py: { xs: 3, md: 4 }, bgcolor: "#f8fafc", minHeight: "100vh" }}>
      {/* Title */}
      <Box sx={{ mb: 4, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Typography variant="h4" sx={{ fontWeight: "bold" }}>
          Archived Records
        </Typography>
      </Box>

      {/* Tabs & Search Toolbar */}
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
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          sx={{
            "& .MuiTab-root": { textTransform: "none", fontWeight: 700, fontSize: "0.95rem" },
            "& .Mui-selected": { color: "#9F423C !important" },
            "& .MuiTabs-indicator": { backgroundColor: "#9F423C", height: 3, borderRadius: "3px 3px 0 0" },
          }}
        >
          <Tab label={`Archived Residents (${residents.length})`} />
          <Tab label={`Archived Households (${households.length})`} />
        </Tabs>

        <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
          <TextField
            size="small"
            placeholder={activeTab === 0 ? "Search resident..." : "Search household..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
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
                width: { xs: "100%", sm: "280px" },
                fontSize: "0.9rem",
              },
            }}
          />
          <Chip
            label={`Total: ${activeTab === 0 ? filteredResidents.length : filteredHouseholds.length}`}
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

      {/* Table List Container */}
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
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <CircularProgress size={36} sx={{ color: "#9F423C" }} />
          </Box>
        ) : activeTab === 0 ? (
          /* Residents Table */
          <>
            <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
            <Table sx={{ minWidth: 820 }}>
              <TableHead sx={{ bgcolor: "#f8fafc" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", borderBottom: "1px solid #e2e8f0", py: 2 }}>Resident No</TableCell>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", borderBottom: "1px solid #e2e8f0", py: 2 }}>Full Name</TableCell>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", borderBottom: "1px solid #e2e8f0", py: 2 }}>Gender</TableCell>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", borderBottom: "1px solid #e2e8f0", py: 2 }}>Address</TableCell>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", borderBottom: "1px solid #e2e8f0", py: 2 }}>Sector</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 800, color: "#334155", borderBottom: "1px solid #e2e8f0", py: 2 }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredResidents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 6, color: "#64748b" }}>
                      No archived residents found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredResidents
                    .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                    .map((row) => (
                      <TableRow
                        key={row.id}
                        sx={{
                          "&:hover": { bgcolor: "#f8fafc" },
                          transition: "background-color 0.15s ease",
                          "&:last-child td, &:last-child th": { border: 0 },
                        }}
                      >
                        <TableCell sx={{ fontWeight: 700, color: "#1e293b", py: 2, borderBottom: "1px solid #f1f5f9" }}>{row.resident_no}</TableCell>
                        <TableCell sx={{ color: "#334155", py: 2, borderBottom: "1px solid #f1f5f9" }}>{`${row.first_name} ${row.middle_name || ""} ${row.last_name}`}</TableCell>
                        <TableCell sx={{ color: "#334155", py: 2, borderBottom: "1px solid #f1f5f9" }}>{row.gender}</TableCell>
                        <TableCell sx={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#334155", py: 2, borderBottom: "1px solid #f1f5f9" }}>
                          {row.address || "-"}
                        </TableCell>
                        <TableCell sx={{ color: "#334155", py: 2, borderBottom: "1px solid #f1f5f9" }}>{row.sector}</TableCell>
                        <TableCell align="center" sx={{ py: 2, borderBottom: "1px solid #f1f5f9" }}>
                          <Stack direction="row" spacing={1} justifyContent="center">
                            <Button
                              variant="outlined"
                              size="small"
                              startIcon={<VisibilityIcon />}
                              onClick={() => handleOpenDetail(row, "resident")}
                              sx={{
                                textTransform: "none",
                                color: "#475569",
                                borderColor: "#e2e8f0",
                                borderRadius: "6px",
                                fontWeight: 600,
                                "&:hover": { borderColor: "#9F423C", color: "#9F423C", bgcolor: "rgba(159, 66, 60, 0.04)" },
                              }}
                            >
                              View Info
                            </Button>
                            <Button
                              variant="contained"
                              size="small"
                              startIcon={<RestorePageIcon />}
                              onClick={() => handleOpenRestoreConfirm(row, "resident")}
                              sx={{
                                textTransform: "none",
                                bgcolor: "#9F423C",
                                borderRadius: "6px",
                                fontWeight: 700,
                                boxShadow: "0 1px 3px rgba(159, 66, 60, 0.2)",
                                "&:hover": { bgcolor: "#803430" },
                              }}
                            >
                              Restore
                            </Button>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))
                )}
              </TableBody>
            </Table>
            </TableContainer>
            {filteredResidents.length > 0 && (
              <TablePagination
                rowsPerPageOptions={[5, 10, 25, 50]}
                component="div"
                count={filteredResidents.length}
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
        ) : (
          /* Households Table */
          <>
            <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
            <Table sx={{ minWidth: 780 }}>
              <TableHead sx={{ bgcolor: "#f8fafc" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", borderBottom: "1px solid #e2e8f0", py: 2 }}>Household No</TableCell>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", borderBottom: "1px solid #e2e8f0", py: 2 }}>Head of Family</TableCell>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", borderBottom: "1px solid #e2e8f0", py: 2 }}>Address</TableCell>
                  <TableCell sx={{ fontWeight: 800, color: "#334155", borderBottom: "1px solid #e2e8f0", py: 2 }}>Tenure Type</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 800, color: "#334155", borderBottom: "1px solid #e2e8f0", py: 2 }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredHouseholds.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 6, color: "#64748b" }}>
                      No archived households found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredHouseholds
                    .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                    .map((row) => (
                      <TableRow
                        key={row.id}
                        sx={{
                          "&:hover": { bgcolor: "#f8fafc" },
                          transition: "background-color 0.15s ease",
                          "&:last-child td, &:last-child th": { border: 0 },
                        }}
                      >
                        <TableCell sx={{ fontWeight: 700, color: "#1e293b", py: 2, borderBottom: "1px solid #f1f5f9" }}>{row.household_no}</TableCell>
                        <TableCell sx={{ color: "#334155", py: 2, borderBottom: "1px solid #f1f5f9" }}>
                          {row.household_head_resident
                            ? `${row.household_head_resident.first_name} ${row.household_head_resident.last_name}`
                            : "No Head Assigned"}
                        </TableCell>
                        <TableCell sx={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#334155", py: 2, borderBottom: "1px solid #f1f5f9" }}>
                          {row.address}
                        </TableCell>
                        <TableCell sx={{ textTransform: "capitalize", color: "#334155", py: 2, borderBottom: "1px solid #f1f5f9" }}>{row.tenure_type}</TableCell>
                        <TableCell align="center" sx={{ py: 2, borderBottom: "1px solid #f1f5f9" }}>
                          <Stack direction="row" spacing={1} justifyContent="center">
                            <Button
                              variant="outlined"
                              size="small"
                              startIcon={<VisibilityIcon />}
                              onClick={() => handleOpenDetail(row, "household")}
                              sx={{
                                textTransform: "none",
                                color: "#475569",
                                borderColor: "#e2e8f0",
                                borderRadius: "6px",
                                fontWeight: 600,
                                "&:hover": { borderColor: "#9F423C", color: "#9F423C", bgcolor: "rgba(159, 66, 60, 0.04)" },
                              }}
                            >
                              View Info
                            </Button>
                            <Button
                              variant="contained"
                              size="small"
                              startIcon={<RestorePageIcon />}
                              onClick={() => handleOpenRestoreConfirm(row, "household")}
                              sx={{
                                textTransform: "none",
                                bgcolor: "#9F423C",
                                borderRadius: "6px",
                                fontWeight: 700,
                                boxShadow: "0 1px 3px rgba(159, 66, 60, 0.2)",
                                "&:hover": { bgcolor: "#803430" },
                              }}
                            >
                              Restore
                            </Button>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))
                )}
              </TableBody>
            </Table>
            </TableContainer>
            {filteredHouseholds.length > 0 && (
              <TablePagination
                rowsPerPageOptions={[5, 10, 25, 50]}
                component="div"
                count={filteredHouseholds.length}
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

      {/* Details Dialog */}
      <Dialog
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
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
            {detailType === "resident" ? "Archived Resident Details" : "Archived Household Details"}
          </Typography>
          {selectedItem && (
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip
                label={detailType === "resident" ? `Res. No. ${selectedItem.resident_no || "N/A"}` : (selectedItem.household_no || "N/A")}
                size="small"
                sx={{ fontWeight: 700, bgcolor: "#f1f5f9", color: "#000000" }}
              />
              <Chip
                label="Archived"
                size="small"
                sx={{ fontWeight: 700, bgcolor: "#fee2e2", color: "#991b1b" }}
              />
            </Stack>
          )}
        </DialogTitle>
        <DialogContent dividers sx={{ py: 2.5, px: { xs: 2, sm: 3 } }}>
          {selectedItem && (
            <Stack spacing={2.5}>
              {/* Top Archive Audit & Reason Section */}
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
                      sm: selectedItem.archive_approved_by_info ? "1fr 1fr" : "1fr 1fr",
                      md: selectedItem.archive_approved_by_info ? "1fr 1fr 1fr" : "1fr 1fr 1fr",
                    },
                    gap: 2,
                    mb: 2,
                  }}
                >
                  <Box>
                    <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                      Archived By
                    </Typography>
                    <Typography sx={{ fontSize: "0.92rem", fontWeight: 700, color: "#000000", mt: 0.3 }}>
                      {selectedItem.archived_by_info?.full_name || "System / Not Recorded"}
                    </Typography>
                    {selectedItem.archived_by_info?.role && (
                      <Typography sx={{ fontSize: "0.75rem", color: "#444" }}>
                        {selectedItem.archived_by_info.role}
                      </Typography>
                    )}
                  </Box>

                  {selectedItem.archive_approved_by_info && (
                    <Box>
                      <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                        Approved By
                      </Typography>
                      <Typography sx={{ fontSize: "0.92rem", fontWeight: 700, color: "#000000", mt: 0.3 }}>
                        {selectedItem.archive_approved_by_info.full_name}
                      </Typography>
                      {selectedItem.archive_approved_by_info.role && (
                        <Typography sx={{ fontSize: "0.75rem", color: "#444" }}>
                          {selectedItem.archive_approved_by_info.role}
                        </Typography>
                      )}
                    </Box>
                  )}

                  <Box>
                    <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                      Date Archived
                    </Typography>
                    <Typography sx={{ fontSize: "0.92rem", fontWeight: 700, color: "#000000", mt: 0.3 }}>
                      {formatDateTime(selectedItem.archived_at || selectedItem.updated_at)}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                      Archive Method
                    </Typography>
                    <Typography sx={{ fontSize: "0.88rem", fontWeight: 600, color: "#000000", mt: 0.3 }}>
                      {getArchiveSourceLabel(selectedItem)}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                      Record Created
                    </Typography>
                    <Typography sx={{ fontSize: "0.88rem", fontWeight: 600, color: "#000000", mt: 0.3 }}>
                      {formatDateTime(selectedItem.created_at)}
                    </Typography>
                  </Box>
                </Box>

                <Divider sx={{ borderColor: "#ead8d6", mb: 1.5 }} />

                <Box>
                  <Typography sx={{ fontWeight: 800, fontSize: "0.85rem", color: "#000000", mb: 0.75 }}>
                    Reason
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
                        color: selectedItem.archive_reason ? "#000000" : "#555555",
                        fontStyle: selectedItem.archive_reason ? "normal" : "italic",
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      }}
                    >
                      {selectedItem.archive_reason || "No reason recorded."}
                    </Typography>
                  </Box>
                </Box>
              </Box>

              {/* Full Resident Details */}
              {detailType === "resident" && (() => {
                const hh = selectedItem.household_info;
                const secId = selectedItem.sector_id || {};
                const fullAddress =
                  selectedItem.address ||
                  [
                    selectedItem.house_block_lot_no,
                    selectedItem.street_purok_sitio_subd,
                    selectedItem.barangay,
                    selectedItem.city_municipality,
                    selectedItem.province,
                  ]
                    .filter(Boolean)
                    .join(", ");
                const provincialAddress = [
                  selectedItem.provincial_house_block_lot_no,
                  selectedItem.provincial_street_purok_sitio_subd,
                  selectedItem.provincial_barangay,
                  selectedItem.provincial_city_municipality,
                  selectedItem.provincial_province,
                ]
                  .filter(Boolean)
                  .join(", ");

                const fields = [
                  { isHeader: true, label: "Personal Information" },
                  { label: "Resident No.", value: selectedItem.resident_no },
                  { label: "First Name", value: selectedItem.first_name },
                  { label: "Last Name", value: selectedItem.last_name },
                  { label: "Middle Name", value: selectedItem.middle_name },
                  { label: "Suffix", value: selectedItem.suffix },
                  { label: "Birth Date", value: selectedItem.birth_date },
                  { label: "Age", value: computeAge(selectedItem.birth_date) },
                  { label: "Gender", value: selectedItem.gender },
                  { label: "Place of Birth", value: selectedItem.place_of_birth },
                  { label: "Civil Status", value: selectedItem.civil_status },
                  { label: "Life Status", value: selectedItem.life_status },
                  {
                    label: "Sector",
                    value: selectedItem.sector === "Single Parent" ? "Solo Parent" : selectedItem.sector,
                  },
                  { label: "Indigent", value: selectedItem.is_indigent ? "Yes" : "No" },
                  ...(["PWD", "Single Parent"].includes(selectedItem.sector)
                    ? [
                        {
                          label: `Has Issued ${selectedItem.sector === "PWD" ? "PWD" : "Solo Parent"} ID`,
                          value: secId.has_id ? "Yes" : "No",
                        },
                        ...(secId.has_id
                          ? [
                              { label: "ID Date Issued", value: secId.issued_on || "N/A" },
                              {
                                label: "ID Expiry / Renewal Date",
                                value: secId.lifetime ? "Lifetime" : (secId.expires_on || "N/A"),
                              },
                              { label: "ID Validity Status", value: getSectorIdValidity(secId) },
                            ]
                          : []),
                      ]
                    : []),
                  { label: "Employment Status", value: selectedItem.employment_status },
                  { label: "Contact No.", value: selectedItem.contact_no },
                  { label: "E-mail Address", value: selectedItem.email_address },
                  { label: "Height", value: selectedItem.height },
                  { label: "Weight", value: selectedItem.weight },
                  { label: "Religion", value: selectedItem.religion },
                  { label: "Educational Attainment", value: formatEducation(selectedItem.educational_attainment) },
                  { isHeader: true, label: "Household Details" },
                  { label: "Household Role", value: hh?.role || "N/A" },
                  ...(hh?.household_no ? [{ label: "Household No.", value: hh.household_no }] : []),
                  ...(hh?.role === "Member"
                    ? [{ label: "Relationship to Household Head", value: hh.relationship_to_head || "N/A" }]
                    : []),
                  {
                    label: "Housing Tenure",
                    value: hh?.tenure_type ? (hh.tenure_type === "rent" ? "Rent" : "Owned") : "N/A",
                  },
                  { label: "House/Block/Lot No.", value: selectedItem.house_block_lot_no },
                  { label: "St/Purok/Sitio/Subd", value: selectedItem.street_purok_sitio_subd },
                  { label: "Barangay", value: selectedItem.barangay },
                  { label: "City/Municipality", value: selectedItem.city_municipality },
                  { label: "Province", value: selectedItem.province },
                  { label: "Full Address", value: fullAddress, fullWidth: true },
                  ...(provincialAddress
                    ? [{ label: "Provincial Address", value: provincialAddress, fullWidth: true }]
                    : []),
                ];

                return (
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                    {fields.map((field, idx) =>
                      field.isHeader ? (
                        <Typography
                          key={`hdr-${idx}`}
                          sx={{
                            fontWeight: 800,
                            color: "#000000",
                            mt: idx === 0 ? 0.5 : 1.5,
                            textAlign: "center",
                            gridColumn: "1 / -1",
                            fontSize: "1rem",
                            letterSpacing: 0.3,
                            borderBottom: "1px solid #EDD9D9",
                            pb: 0.75,
                          }}
                        >
                          {field.label}
                        </Typography>
                      ) : (
                        <Box
                          key={`fld-${idx}`}
                          sx={field.fullWidth ? { gridColumn: { xs: "1", sm: "1 / -1" } } : {}}
                        >
                          <Typography variant="body2" sx={detailFieldLabelSx}>
                            {field.label}
                          </Typography>
                          <TextField
                            value={field.value ?? ""}
                            fullWidth
                            size="small"
                            disabled
                            multiline={Boolean(field.fullWidth)}
                            sx={detailReadOnlyFieldSx}
                          />
                        </Box>
                      )
                    )}
                  </Box>
                );
              })()}

              {/* Full Household Details */}
              {detailType === "household" && (() => {
                const headRes = selectedItem.household_head_resident;
                const headName = headRes
                  ? `${headRes.first_name || ""} ${headRes.middle_name || ""} ${headRes.last_name || ""}`.replace(/\s+/g, " ").trim()
                  : "No Head Assigned";

                const householdFields = [
                  { label: "Household No.", value: selectedItem.household_no },
                  { label: "Head of Family", value: headName },
                  { label: "Tenure Type", value: selectedItem.tenure_type === "rent" ? "Rent" : "Owned" },
                  { label: "Status", value: selectedItem.status ? selectedItem.status.toUpperCase() : "INACTIVE" },
                  { label: "House/Block/Lot No.", value: selectedItem.house_block_lot_no },
                  { label: "St/Purok/Sitio/Subd", value: selectedItem.street_purok_sitio_subd },
                  { label: "Barangay", value: selectedItem.barangay },
                  { label: "City/Municipality", value: selectedItem.city_municipality },
                  { label: "Full Address", value: selectedItem.address, fullWidth: true },
                ];

                const memberEntries =
                  selectedItem.member_relationships && selectedItem.member_relationships.length > 0
                    ? selectedItem.member_relationships
                    : (selectedItem.members || []).map((m) => ({
                        resident_id: m.id,
                        resident: m,
                        relationship:
                          headRes && Number(headRes.id) === Number(m.id) ? "Head of the Family" : "Member",
                      }));

                return (
                  <Stack spacing={2}>
                    <Typography
                      sx={{
                        fontWeight: 800,
                        color: "#000000",
                        textAlign: "center",
                        fontSize: "1rem",
                        letterSpacing: 0.3,
                        borderBottom: "1px solid #EDD9D9",
                        pb: 0.75,
                      }}
                    >
                      Household Information
                    </Typography>
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                      {householdFields.map((field, idx) => (
                        <Box
                          key={`hh-fld-${idx}`}
                          sx={field.fullWidth ? { gridColumn: { xs: "1", sm: "1 / -1" } } : {}}
                        >
                          <Typography variant="body2" sx={detailFieldLabelSx}>
                            {field.label}
                          </Typography>
                          <TextField
                            value={field.value ?? ""}
                            fullWidth
                            size="small"
                            disabled
                            multiline={Boolean(field.fullWidth)}
                            sx={detailReadOnlyFieldSx}
                          />
                        </Box>
                      ))}
                    </Box>

                    <Typography
                      sx={{
                        fontWeight: 800,
                        color: "#000000",
                        textAlign: "center",
                        fontSize: "1rem",
                        letterSpacing: 0.3,
                        borderBottom: "1px solid #EDD9D9",
                        pb: 0.75,
                        pt: 1,
                      }}
                    >
                      Members List ({memberEntries.length})
                    </Typography>
                    {memberEntries.length > 0 ? (
                      <Stack spacing={1}>
                        {memberEntries.map((entry, idx) => {
                          const m = entry.resident || {};
                          const fullName = `${m.first_name || ""} ${m.middle_name || ""} ${m.last_name || ""}`
                            .replace(/\s+/g, " ")
                            .trim();
                          return (
                            <Box
                              key={entry.resident_id || m.id || idx}
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                flexWrap: "wrap",
                                gap: 1,
                                px: 1.5,
                                py: 1,
                                borderRadius: 1.5,
                                bgcolor: "#fafafa",
                                border: "1px solid #e2e8f0",
                              }}
                            >
                              <Typography variant="body2" sx={{ color: "#000000", fontWeight: 600 }}>
                                {m.resident_no ? `[${m.resident_no}] ` : ""}
                                {fullName || "Unnamed Resident"}
                                {entry.relationship ? ` — ${entry.relationship}` : ""}
                              </Typography>
                              <Chip
                                label={m.is_archived ? "Archived" : "Active"}
                                size="small"
                                sx={{
                                  fontWeight: 600,
                                  bgcolor: m.is_archived ? "#fee2e2" : "#dcfce7",
                                  color: m.is_archived ? "#991b1b" : "#166534",
                                }}
                              />
                            </Box>
                          );
                        })}
                      </Stack>
                    ) : (
                      <Typography variant="body2" sx={{ color: "#555", fontStyle: "italic", textAlign: "center", py: 1 }}>
                        No registered members.
                      </Typography>
                    )}
                  </Stack>
                );
              })()}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button
            variant="outlined"
            onClick={() => setDetailOpen(false)}
            sx={{
              textTransform: "none",
              borderRadius: 2,
              fontWeight: 600,
              color: "#64748b",
              borderColor: "#cbd5e1",
              px: 3,
              "&:hover": { borderColor: "#94a3b8", bgcolor: "#f8fafc" },
            }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Restore Confirmation Dialog */}
      <Dialog
        open={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setRestoreReason("");
          setRestoreFormError("");
        }}
        maxWidth={isRestoringEmptyHousehold ? "sm" : "xs"}
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 800, color: "#000000" }}>
          {isRestoringEmptyHousehold ? "Restore Household & Assign Head" : "Confirm Restore"}
        </DialogTitle>
        <DialogContent dividers>
          {isRestoringEmptyHousehold ? (
            <Stack spacing={2.5} sx={{ pt: 1 }}>
              <Alert severity="info" sx={{ borderRadius: 2 }}>
                This archived household ({itemToRestore?.household_no}) currently has no active residents. Assign a Head of Household below (and optionally add additional members and their roles) to restore it.
              </Alert>

              {restoreFormError && (
                <Alert severity="error" sx={{ borderRadius: 2 }}>
                  {restoreFormError}
                </Alert>
              )}

              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75, color: "#000000" }}>
                  Head of Household (Required)
                </Typography>
                <Autocomplete
                  options={activeResidents.filter(
                    (r) => !restoreAdditionalMembers.some((m) => m.resident.id === r.id)
                  )}
                  getOptionLabel={getResidentOptionLabel}
                  value={restoreHead}
                  onChange={(_, val) => {
                    setRestoreHead(val);
                    setRestoreFormError("");
                  }}
                  isOptionEqualToValue={(opt, val) => opt.id === val.id}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      size="small"
                      placeholder="Select an active resident as Head..."
                    />
                  )}
                />
              </Box>

              <Divider />

              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75, color: "#000000" }}>
                  Additional Household Members (Optional)
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems="stretch">
                  <Autocomplete
                    sx={{ flex: 1.4 }}
                    options={activeResidents.filter(
                      (r) =>
                        r.id !== restoreHead?.id &&
                        !restoreAdditionalMembers.some((m) => m.resident.id === r.id)
                    )}
                    getOptionLabel={getResidentOptionLabel}
                    value={restoreMemberDraft}
                    onChange={(_, val) => setRestoreMemberDraft(val)}
                    isOptionEqualToValue={(opt, val) => opt.id === val.id}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        size="small"
                        placeholder="Select resident..."
                      />
                    )}
                  />
                  <TextField
                    sx={{ flex: 1 }}
                    size="small"
                    placeholder="Role (e.g. Spouse, Child)"
                    value={restoreRoleDraft}
                    onChange={(e) => setRestoreRoleDraft(e.target.value)}
                  />
                  <Button
                    variant="outlined"
                    startIcon={<AddIcon />}
                    onClick={handleAddRestoreMember}
                    disabled={!restoreMemberDraft || !restoreRoleDraft.trim()}
                    sx={{
                      textTransform: "none",
                      borderColor: "#9F423C",
                      color: "#9F423C",
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    Add
                  </Button>
                </Stack>

                {restoreAdditionalMembers.length > 0 && (
                  <Stack spacing={1} sx={{ mt: 1.5 }}>
                    {restoreAdditionalMembers.map((entry) => (
                      <Box
                        key={entry.resident.id}
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          px: 1.5,
                          py: 0.75,
                          borderRadius: 1.5,
                          bgcolor: "#f8fafc",
                          border: "1px solid #e2e8f0",
                        }}
                      >
                        <Typography variant="body2">
                          <strong>{getResidentOptionLabel(entry.resident)}</strong> — {entry.relationship}
                        </Typography>
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() =>
                            setRestoreAdditionalMembers((prev) =>
                              prev.filter((m) => m.resident.id !== entry.resident.id)
                            )
                          }
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Box>
                    ))}
                  </Stack>
                )}
              </Box>

              <Divider />

              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75, color: "#000000" }}>
                  Reason for Restoring (Required)
                </Typography>
                <TextField
                  placeholder="Enter the reason for restoring this household..."
                  fullWidth
                  required
                  multiline
                  rows={3}
                  value={restoreReason}
                  onChange={(e) => {
                    setRestoreReason(e.target.value);
                    if (restoreFormError) setRestoreFormError("");
                  }}
                  helperText="This reason will be recorded in the Audit Logs."
                />
              </Box>
            </Stack>
          ) : (
            <Stack spacing={2} sx={{ pt: 0.5 }}>
              <Typography variant="body1" sx={{ color: "#333" }}>
                Are you sure you want to restore this {restoreType === "resident" ? "resident" : "household"}?
                This action will move the record back to the active list.
              </Typography>

              {restoreFormError && (
                <Alert severity="error" sx={{ borderRadius: 2 }}>
                  {restoreFormError}
                </Alert>
              )}

              <TextField
                label="Reason for Restoring (Required)"
                placeholder={`Enter the reason for restoring this ${restoreType === "resident" ? "resident" : "household"}...`}
                fullWidth
                required
                multiline
                rows={3}
                value={restoreReason}
                onChange={(e) => {
                  setRestoreReason(e.target.value);
                  if (restoreFormError) setRestoreFormError("");
                }}
                helperText="This reason will be recorded in the Audit Logs."
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button
            variant="outlined"
            onClick={() => {
              setConfirmOpen(false);
              setRestoreReason("");
              setRestoreFormError("");
            }}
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
            variant="contained"
            onClick={handleRestore}
            disabled={!restoreReason.trim() || Boolean(isRestoringEmptyHousehold && !restoreHead)}
            sx={{ textTransform: "none", bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" } }}
          >
            Proceed Restore
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar alerts */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert severity={snackbar.severity} variant="filled" onClose={() => setSnackbar({ ...snackbar, open: false })}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default SuperAdminArchive;
