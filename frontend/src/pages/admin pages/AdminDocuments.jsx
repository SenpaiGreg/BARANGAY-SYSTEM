import React, { useMemo, useState, useEffect } from "react";
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Button,
  Dialog,
  DialogContent,
  TextField,
  Typography,
  IconButton,
  Chip,
  Container,
  InputAdornment,
  Collapse,
  Grid,
  MenuItem,
  Alert,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";

const textFieldSx = (hasError) => ({
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#F9F3F3",
    borderRadius: "6px",
    "& fieldset": {
      borderColor: hasError ? "#d32f2f" : "#D4A5A5",
      borderWidth: 1,
    },
    "&:hover fieldset": {
      borderColor: hasError ? "#d32f2f" : "#9F423C",
    },
    "&.Mui-focused fieldset": {
      borderColor: hasError ? "#d32f2f" : "#9F423C",
      borderWidth: 1.5,
    },
  },
});

const selectSx = {
  backgroundColor: "#F9F3F3",
  borderRadius: "6px",
  "& .MuiOutlinedInput-notchedOutline": {
    borderColor: "#D4A5A5",
    borderWidth: 1,
  },
  "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "#9F423C" },
  "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
    borderColor: "#9F423C",
    borderWidth: 1.5,
  },
};

const dialogPaperSx = {
  borderRadius: 3,
  bgcolor: "#fff",
  boxShadow: "0 8px 32px rgba(0,0,0,0.1)",
};

const formBtnSx = {
  bgcolor: "#9F423C",
  color: "white",
  fontWeight: "bold",
  fontSize: "0.95rem",
  py: 1.2,
  px: 8,
  borderRadius: 2,
  textTransform: "none",
  "&:hover": {
    bgcolor: "#803430",
  },
};

const dialogHeaderSx = {
  fontWeight: "bold",
  color: "#9F423C",
  textAlign: "center",
  mb: 3,
  letterSpacing: 0.5,
  fontSize: "1.4rem",
  textTransform: "uppercase",
};

const fieldLabelSx = {
  fontWeight: 600,
  color: "#222",
  fontSize: "0.85rem",
  mb: 0.8,
  ml: 0.5,
};

function AdminDocuments() {
  const [documents, setDocuments] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState({ status: "", type: "" });
  const [message, setMessage] = useState("");
  const [formData, setFormData] = useState({
    residentName: "",
    documentType: "",
    status: "pending",
    requestDate: "",
  });

  useEffect(() => {
    setDocuments([
      {
        id: 1,
        residentName: "John Doe",
        documentType: "Barangay Clearance",
        status: "completed",
        requestDate: "2026-03-15",
      },
      {
        id: 2,
        residentName: "Jane Smith",
        documentType: "Resident Certificate",
        status: "approved",
        requestDate: "2026-03-18",
      },
      {
        id: 3,
        residentName: "Mark Johnson",
        documentType: "Business Permit",
        status: "pending",
        requestDate: "2026-03-20",
      },
      {
        id: 4,
        residentName: "Maria Vegas",
        documentType: "Indigency Certificate",
        status: "rejected",
        requestDate: "2026-03-19",
      },
    ]);
  }, []);

  const filteredDocuments = useMemo(() => {
    return documents.filter((item) => {
      const searchText =
        `${item.residentName} ${item.documentType} ${item.status} ${item.requestDate}`.toLowerCase();
      if (searchQuery && !searchText.includes(searchQuery.toLowerCase())) {
        return false;
      }
      if (filters.status && item.status !== filters.status) {
        return false;
      }
      if (filters.type && item.documentType !== filters.type) {
        return false;
      }
      return true;
    });
  }, [documents, searchQuery, filters]);

  const handleOpenDialog = (document = null) => {
    if (document) {
      setEditingId(document.id);
      setFormData({
        residentName: document.residentName,
        documentType: document.documentType,
        status: document.status,
        requestDate: document.requestDate,
      });
    } else {
      setEditingId(null);
      setFormData({
        residentName: "",
        documentType: "",
        status: "pending",
        requestDate: new Date().toISOString().split("T")[0],
      });
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingId(null);
  };

  const handleSave = () => {
    if (editingId) {
      setDocuments(
        documents.map((d) => (d.id === editingId ? { ...d, ...formData } : d)),
      );
      setMessage("Document updated successfully.");
    } else {
      setDocuments([...documents, { id: Date.now(), ...formData }]);
      setMessage("Document created successfully.");
    }
    setTimeout(() => setMessage(""), 2500);
    handleCloseDialog();
  };

  const handleDelete = (id) => {
    setDocuments(documents.filter((d) => d.id !== id));
    setMessage("Document deleted successfully.");
    setTimeout(() => setMessage(""), 2500);
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: "warning",
      approved: "info",
      completed: "success",
      rejected: "error",
    };
    return colors[status] || "default";
  };

  const documentTypes = [
    "Barangay Clearance",
    "Resident Certificate",
    "Business Permit",
    "Indigency Certificate",
    "Other",
  ];

  return (
    <Container
      maxWidth="xl"
      sx={{
        py: { xs: 4, md: 6 },
        px: { xs: 2, md: 4 },
        bgcolor: "#fff",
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
          Document Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          sx={{
            bgcolor: "#9F423C",
            "&:hover": { bgcolor: "#803430" },
            textTransform: "none",
            borderRadius: "6px",
            px: 3,
            py: 1.5,
            fontWeight: 600,
            boxShadow: "none",
          }}
        >
          Add Document
        </Button>
      </Box>

      {message && (
        <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>
          {message}
        </Alert>
      )}

      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
          mb: 2,
        }}
      >
        <Box
          sx={{
            display: "flex",
            gap: 2,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <TextField
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            variant="outlined"
            size="small"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: "#9e9e9e" }} />
                </InputAdornment>
              ),
              sx: {
                bgcolor: "#f4f0ef",
                "& fieldset": { border: "none" },
                borderRadius: "6px",
                width: "300px",
              },
            }}
          />
          <Button
            onClick={() => setShowFilters((prev) => !prev)}
            startIcon={<FilterAltOutlinedIcon />}
            sx={{
              bgcolor: showFilters ? "#e8e4e3" : "#f4f0ef",
              color: "#6c6c6c",
              textTransform: "none",
              borderRadius: "6px",
              px: 3,
              py: 1,
              fontWeight: 600,
              "&:hover": { bgcolor: "#e8e4e3" },
            }}
          >
            Filter
          </Button>
        </Box>
      </Box>

      <Collapse in={showFilters}>
        <Box
          sx={{
            mb: 3,
            p: { xs: 2.5, md: 3 },
            border: "2px solid #c85a5a",
            borderRadius: "16px",
            bgcolor: "#fff",
            position: "relative",
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
            mt: 1,
          }}
        >
          <Typography
            sx={{
              position: "absolute",
              top: "-12px",
              left: "24px",
              bgcolor: "#f5f7fa",
              color: "#888",
              fontWeight: 600,
              fontSize: "0.85rem",
              px: 1,
              letterSpacing: 1,
            }}
          >
            FILTER
          </Typography>

          <Grid container spacing={3} justifyContent="center">
            <Grid item xs={12} sm={6} md={3}>
              <Typography
                variant="body2"
                sx={{ fontWeight: 600, color: "#333", mb: 0.5 }}
              >
                Document Type
              </Typography>
              <TextField
                select
                value={filters.type}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, type: e.target.value }))
                }
                fullWidth
                size="small"
              >
                <MenuItem value="">All</MenuItem>
                {documentTypes.map((type) => (
                  <MenuItem key={type} value={type}>
                    {type}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <Typography
                variant="body2"
                sx={{ fontWeight: 600, color: "#333", mb: 0.5 }}
              >
                Status
              </Typography>
              <TextField
                select
                value={filters.status}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, status: e.target.value }))
                }
                fullWidth
                size="small"
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="pending">Pending</MenuItem>
                <MenuItem value="approved">Approved</MenuItem>
                <MenuItem value="completed">Completed</MenuItem>
                <MenuItem value="rejected">Rejected</MenuItem>
              </TextField>
            </Grid>

            <Grid item xs={12} sm={6} md={2}>
              <Button
                fullWidth
                onClick={() => setFilters({ status: "", type: "" })}
                sx={{ mt: { md: 3 }, textTransform: "none" }}
              >
                Clear Filters
              </Button>
            </Grid>
          </Grid>
        </Box>
      </Collapse>

      <Typography sx={{ mb: 3, color: "#555", fontWeight: 600 }}>
        Total Documents: {filteredDocuments.length}
      </Typography>

      <TableContainer component={Paper}>
        <Table>
          <TableHead sx={{ backgroundColor: "#f5f5f5" }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Resident Name</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Document Type</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Request Date</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
              <TableCell sx={{ fontWeight: 700 }} align="center">
                Actions
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredDocuments.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  align="center"
                  sx={{ py: 4, color: "#777" }}
                >
                  No documents found.
                </TableCell>
              </TableRow>
            ) : (
              filteredDocuments.map((document) => (
                <TableRow key={document.id} hover>
                  <TableCell sx={{ fontWeight: 600 }}>
                    {document.residentName}
                  </TableCell>
                  <TableCell>{document.documentType}</TableCell>
                  <TableCell>{document.requestDate}</TableCell>
                  <TableCell>
                    <Chip
                      label={
                        document.status.charAt(0).toUpperCase() +
                        document.status.slice(1)
                      }
                      color={getStatusColor(document.status)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell align="center">
                    <IconButton
                      size="small"
                      color="primary"
                      onClick={() => handleOpenDialog(document)}
                    >
                      <EditIcon />
                    </IconButton>
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => handleDelete(document.id)}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog
        open={openDialog}
        onClose={handleCloseDialog}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogContent sx={{ pt: 4, pb: 4 }}>
          <Typography variant="h5" sx={dialogHeaderSx}>
            {editingId ? "EDIT DOCUMENT" : "ADD DOCUMENT"}
          </Typography>

          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Resident Name
              </Typography>
              <TextField
                fullWidth
                name="residentName"
                value={formData.residentName}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    residentName: e.target.value,
                  }))
                }
                sx={textFieldSx(!formData.residentName.trim())}
              />
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Document Type
              </Typography>
              <TextField
                fullWidth
                select
                name="documentType"
                value={formData.documentType}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    documentType: e.target.value,
                  }))
                }
                sx={selectSx}
              >
                {documentTypes.map((type) => (
                  <MenuItem key={type} value={type}>
                    {type}
                  </MenuItem>
                ))}
              </TextField>
            </Box>

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" sx={fieldLabelSx}>
                  Request Date
                </Typography>
                <TextField
                  fullWidth
                  type="date"
                  name="requestDate"
                  value={formData.requestDate}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      requestDate: e.target.value,
                    }))
                  }
                  sx={textFieldSx(false)}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" sx={fieldLabelSx}>
                  Status
                </Typography>
                <TextField
                  fullWidth
                  select
                  name="status"
                  value={formData.status}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, status: e.target.value }))
                  }
                  sx={selectSx}
                >
                  <MenuItem value="pending">Pending</MenuItem>
                  <MenuItem value="approved">Approved</MenuItem>
                  <MenuItem value="completed">Completed</MenuItem>
                  <MenuItem value="rejected">Rejected</MenuItem>
                </TextField>
              </Grid>
            </Grid>

            <Box sx={{ display: "flex", justifyContent: "center", mt: 1 }}>
              <Button onClick={handleSave} variant="contained" sx={formBtnSx}>
                {editingId ? "Update" : "Add"}
              </Button>
            </Box>
          </Box>
        </DialogContent>
      </Dialog>
    </Container>
  );
}

export default AdminDocuments;
