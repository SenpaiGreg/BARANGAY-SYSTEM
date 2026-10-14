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
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import RestorePageIcon from "@mui/icons-material/RestorePage";
import VisibilityIcon from "@mui/icons-material/Visibility";
import API from "../../api/axiosConfig";

function SuperAdminArchive() {
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [residents, setResidents] = useState([]);
  const [households, setHouseholds] = useState([]);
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

  // Snackbar state
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });

  const fetchArchive = useCallback(async () => {
    setLoading(true);
    try {
      const response = await API.get("/archive/");
      if (response.data?.success) {
        setResidents(response.data.residents || []);
        setHouseholds(response.data.households || []);
      } else {
        showSnackbar("Failed to fetch archive information.", "error");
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

  const handleOpenRestoreConfirm = (item, type) => {
    setItemToRestore(item);
    setRestoreType(type);
    setConfirmOpen(true);
  };

  const handleRestore = async () => {
    if (!itemToRestore) return;
    try {
      const response = await API.post("/archive/", {
        type: restoreType,
        id: itemToRestore.id,
      });
      if (response.data?.success) {
        showSnackbar(
          `${restoreType === "resident" ? "Resident" : "Household"} restored successfully!`,
          "success"
        );
        fetchArchive();
      } else {
        showSnackbar(response.data.message || "Failed to restore record.", "error");
      }
    } catch (error) {
      console.error("Error restoring item:", error);
      showSnackbar("An error occurred during restore.", "error");
    } finally {
      setConfirmOpen(false);
      setItemToRestore(null);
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
        ) : activeTab === 0 ? (
          /* Residents Table */
          <>
            <Table>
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
            <Table>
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
      </TableContainer>

      {/* Details Dialog */}
      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, color: "#9F423C" }}>
          {detailType === "resident" ? "Archived Resident Details" : "Archived Household Details"}
        </DialogTitle>
        <DialogContent dividers sx={{ py: 1 }}>
          {selectedItem && detailType === "resident" && (
            <Stack spacing={1.5} sx={{ py: 1.5 }}>
              <Typography variant="body2"><strong>Resident No:</strong> {selectedItem.resident_no}</Typography>
              <Typography variant="body2"><strong>Name:</strong> {`${selectedItem.first_name} ${selectedItem.middle_name || ""} ${selectedItem.last_name} ${selectedItem.suffix || ""}`.trim()}</Typography>
              <Typography variant="body2"><strong>Birth Date:</strong> {selectedItem.birth_date}</Typography>
              <Typography variant="body2"><strong>Gender:</strong> {selectedItem.gender}</Typography>
              <Typography variant="body2"><strong>Civil Status:</strong> {selectedItem.civil_status}</Typography>
              <Typography variant="body2"><strong>Address:</strong> {selectedItem.address || "-"}</Typography>
              <Typography variant="body2"><strong>Contact No:</strong> {selectedItem.contact_no || "-"}</Typography>
              <Typography variant="body2"><strong>Sector:</strong> {selectedItem.sector}</Typography>
              <Typography variant="body2"><strong>Life Status:</strong> {selectedItem.life_status}</Typography>
              <Typography variant="body2"><strong>Employment Status:</strong> {selectedItem.employment_status || "-"}</Typography>
            </Stack>
          )}
          {selectedItem && detailType === "household" && (
            <Stack spacing={1.5} sx={{ py: 1.5 }}>
              <Typography variant="body2"><strong>Household No:</strong> {selectedItem.household_no}</Typography>
              <Typography variant="body2">
                <strong>Head of Family:</strong>{" "}
                {selectedItem.household_head_resident
                  ? `${selectedItem.household_head_resident.first_name} ${selectedItem.household_head_resident.last_name}`
                  : "No Head"}
              </Typography>
              <Typography variant="body2"><strong>Address:</strong> {selectedItem.address}</Typography>
              <Typography variant="body2"><strong>Tenure Type:</strong> {selectedItem.tenure_type}</Typography>
              <Typography variant="body2"><strong>Status:</strong> {selectedItem.status}</Typography>
              <Divider sx={{ my: 1 }} />
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#9F423C" }}>Members List</Typography>
              {selectedItem.members && selectedItem.members.length > 0 ? (
                selectedItem.members.map((m) => (
                  <Typography key={m.id} variant="body2" sx={{ pl: 1 }}>
                    • {`${m.first_name} ${m.last_name}`}
                  </Typography>
                ))
              ) : (
                <Typography variant="body2" sx={{ pl: 1, color: "#777", fontStyle: "italic" }}>No registered members.</Typography>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" onClick={() => setDetailOpen(false)} sx={{ textTransform: "none", color: "#333", borderColor: "#ccc" }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Restore Confirmation Dialog */}
      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Confirm Restore</DialogTitle>
        <DialogContent>
          <Typography variant="body1">
            Are you sure you want to restore this {restoreType === "resident" ? "resident" : "household"}? 
            This action will move the record back to the active list.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" onClick={() => setConfirmOpen(false)} sx={{ textTransform: "none", color: "#333", borderColor: "#ccc" }}>
            Cancel
          </Button>
          <Button variant="contained" onClick={handleRestore} sx={{ textTransform: "none", bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" } }}>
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
