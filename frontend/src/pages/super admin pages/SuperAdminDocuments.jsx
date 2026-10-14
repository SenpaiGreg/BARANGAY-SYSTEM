import React, { useState, useRef, useEffect } from "react";
import {
  Box,
  Paper,
  Typography,
  Button,
  Stack,
  TextField,
  MenuItem,
  Autocomplete,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Snackbar,
  Alert,
  Chip,
} from "@mui/material";
import PrintIcon from "@mui/icons-material/Print";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import PersonSearchIcon from "@mui/icons-material/PersonSearch";
import { useReactToPrint } from "react-to-print";
import API from "../../api/axiosConfig";

import CertificateOfIndigency from "../../components/documents/CertificateOfIndigency";
import CertificateOfResidency from "../../components/documents/CertificateOfResidency";

const CIVIL_STATUS_OPTIONS = ["Single", "Married", "Widowed", "Separated", "Divorced"];

const PURPOSE_OPTIONS = [
  "Employment / Job Application",
  "Financial/Medical Assistance (DSWD/PCSO)",
  "Scholarship Application / School Requirement",
  "Bank Account Opening",
  "ID Application (Postal, National ID, Passport)",
  "Business Permit / Tricycle Franchise",
  "Loan Application",
  "Proof of Residency / Billing",
  "Travel / Pass",
  "Other",
];

function SuperAdminDocuments() {
  const [documentType, setDocumentType] = useState("certificate_of_indigency");
  const [paperSize, setPaperSize] = useState("A4");
  const [residents, setResidents] = useState([]);
  const [selectedResident, setSelectedResident] = useState(null);

  // Editable recipient fields
  const [recipientName, setRecipientName] = useState("");
  const [address, setAddress] = useState("");
  const [civilStatus, setCivilStatus] = useState("Single");
  const [age, setAge] = useState("");

  // Document specific fields
  const [purpose, setPurpose] = useState("");
  const [orNumber, setOrNumber] = useState("");
  const [amountPaid, setAmountPaid] = useState("");

  // UI States
  const [confirmPrintOpen, setConfirmPrintOpen] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });

  // Calculate age helper
  const calculateAge = (birthDateStr) => {
    if (!birthDateStr) return "";
    const bDate = new Date(birthDateStr);
    if (isNaN(bDate)) return "";
    const today = new Date();
    let calculatedAge = today.getFullYear() - bDate.getFullYear();
    const m = today.getMonth() - bDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < bDate.getDate())) {
      calculatedAge--;
    }
    return calculatedAge >= 0 ? String(calculatedAge) : "";
  };

  // Fetch residents for autocomplete
  useEffect(() => {
    const fetchResidents = async () => {
      try {
        const response = await API.get("/residents/");
        if (response.data.success) {
          setResidents(response.data.residents || []);
        }
      } catch (error) {
        console.error("Error fetching residents:", error);
      }
    };
    fetchResidents();
  }, []);

  // When a resident is selected from autocomplete, auto-fill editable fields
  const handleResidentSelect = (newValue) => {
    setSelectedResident(newValue);
    if (newValue) {
      const full = `${newValue.first_name || ""} ${newValue.middle_name ? newValue.middle_name + " " : ""}${newValue.last_name || ""}`.trim();
      setRecipientName(full);
      setAddress(newValue.address || "");
      setCivilStatus(newValue.civil_status || "Single");
      setAge(calculateAge(newValue.birth_date));
    }
  };

  const handleResetForm = () => {
    setSelectedResident(null);
    setRecipientName("");
    setAddress("");
    setCivilStatus("Single");
    setAge("");
    setPurpose("");
    setOrNumber("");
    setAmountPaid("");
  };

  const printRef = useRef(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Barangay_Document_${recipientName ? recipientName.replace(/\s+/g, "_") : "Form"}`,
    pageStyle: `@page { size: ${paperSize === "Short" ? "letter" : "A4"} portrait; margin: 0; } html, body { height: 100vh; margin: 0 !important; padding: 0 !important; overflow: hidden; }`,
    onAfterPrint: () => {
      setConfirmPrintOpen(true);
    },
  });

  const handleTriggerPrint = () => {
    if (!recipientName.trim()) {
      setSnackbar({
        open: true,
        message: "Please enter or select a recipient name before printing.",
        severity: "warning",
      });
      return;
    }
    handlePrint();
  };

  const handleConfirmPrint = async (success) => {
    setConfirmPrintOpen(false);
    if (success) {
      try {
        await API.post("/documents/log/", {
          resident_id: selectedResident?.id || null,
          recipient_name: recipientName,
          address: address,
          document_type: documentType,
          purpose: purpose || "General Requirement",
        });
        setSnackbar({
          open: true,
          message: "Document issuance logged to Audit Trails successfully!",
          severity: "success",
        });
      } catch (error) {
        console.error("Failed to log document:", error);
        setSnackbar({
          open: true,
          message: "Failed to record document log.",
          severity: "error",
        });
      }
    }
  };

  // Build effective resident object to pass to document template
  const effectiveResident = {
    ...(selectedResident || {}),
    full_name: recipientName,
    first_name: recipientName,
    last_name: "",
    middle_name: "",
    address: address,
    civil_status: civilStatus,
    age: age,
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
      {/* Header */}
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 4 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: "bold", color: "#1e293b" }}>
            Document Issuance
          </Typography>
        </Box>
        <Stack direction="row" spacing={2}>
          <Button
            variant="outlined"
            startIcon={<RestartAltIcon />}
            onClick={handleResetForm}
            sx={{
              textTransform: "none",
              fontWeight: 600,
              borderColor: "#cbd5e1",
              color: "#475569",
              borderRadius: 2,
              px: 2.5,
              "&:hover": { borderColor: "#94a3b8", bgcolor: "#f1f5f9" },
            }}
          >
            Clear / New
          </Button>
          <Button
            variant="contained"
            startIcon={<PrintIcon />}
            onClick={handleTriggerPrint}
            sx={{
              bgcolor: "#9F423C",
              "&:hover": { bgcolor: "#803430" },
              px: 3.5,
              py: 1.2,
              borderRadius: 2,
              fontWeight: 700,
              textTransform: "none",
              boxShadow: "0 4px 12px rgba(159,66,60,0.25)",
            }}
          >
            Print Document
          </Button>
        </Stack>
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "440px 1fr" }, gap: 4 }}>
        {/* LEFT PANE: Form Configuration */}
        <Paper
          elevation={0}
          sx={{
            p: 3.5,
            borderRadius: 3,
            border: "1px solid #e2e8f0",
            bgcolor: "#ffffff",
            boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
            height: "fit-content",
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 800, color: "#1e293b", mb: 2.5 }}>
            Document Details
          </Typography>

          <Stack spacing={2.5}>
            <TextField
              select
              label="Document Type"
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value)}
              fullWidth
              size="small"
            >
              <MenuItem value="certificate_of_indigency">Certificate of Indigency</MenuItem>
              <MenuItem value="certificate_of_residency">Certificate of Residency</MenuItem>
            </TextField>

            <TextField
              select
              label="Paper Size"
              value={paperSize}
              onChange={(e) => setPaperSize(e.target.value)}
              fullWidth
              size="small"
            >
              <MenuItem value="A4">A4 (8.27" x 11.69")</MenuItem>
              <MenuItem value="Short">Short (8.5" x 11")</MenuItem>
            </TextField>

            <Divider sx={{ my: 0.5 }} />

            {/* Resident Search Autocomplete */}
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px", mb: 1, display: "block" }}>
                Auto-fill from Resident Records (Optional)
              </Typography>
              <Autocomplete
                options={residents}
                getOptionLabel={(option) =>
                  `${option.first_name || ""} ${option.middle_name ? option.middle_name + " " : ""}${option.last_name || ""}`.toUpperCase()
                }
                value={selectedResident}
                onChange={(_, newValue) => handleResidentSelect(newValue)}
                renderOption={(props, option) => {
                  const { key, ...restProps } = props;
                  return (
                    <li key={option.id} {...restProps}>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {`${option.first_name || ""} ${option.middle_name ? option.middle_name + " " : ""}${option.last_name || ""}`.toUpperCase()}
                        </Typography>
                        <Typography variant="caption" sx={{ color: "#64748b" }}>
                          {option.address || "No address"} • ID: {option.resident_no || option.id}
                        </Typography>
                      </Box>
                    </li>
                  );
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    size="small"
                    label="Search Resident"
                    placeholder="Search name to auto-fill..."
                    InputProps={{
                      ...params.InputProps,
                      startAdornment: (
                        <>
                          <PersonSearchIcon sx={{ color: "#94a3b8", mr: 1 }} />
                          {params.InputProps.startAdornment}
                        </>
                      ),
                    }}
                  />
                )}
                fullWidth
              />
              {selectedResident && (
                <Box sx={{ mt: 1, display: "flex", alignItems: "center", gap: 1 }}>
                  <Chip
                    label={`Linked: ${selectedResident.resident_no || "RBI Record"}`}
                    size="small"
                    color="primary"
                    variant="outlined"
                    sx={{ fontWeight: 700, fontSize: "0.72rem" }}
                  />
                  <Typography variant="caption" sx={{ color: "#64748b" }}>
                    Fields below are auto-filled and editable
                  </Typography>
                </Box>
              )}
            </Box>

            <Divider sx={{ my: 0.5 }} />

            {/* Recipient Information (Editable) */}
            <Typography variant="caption" sx={{ fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px", display: "block" }}>
              Recipient Information (Editable)
            </Typography>

            <TextField
              label="Recipient Full Name *"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="e.g. Juan M. Dela Cruz"
              fullWidth
              size="small"
              required
            />

            <TextField
              label="Complete Address *"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 123 Rizal St., Malaruhat, Tuy, Batangas"
              fullWidth
              size="small"
              multiline
              rows={2}
            />

            <Stack direction="row" spacing={2}>
              <TextField
                select
                label="Civil Status"
                value={civilStatus}
                onChange={(e) => setCivilStatus(e.target.value)}
                fullWidth
                size="small"
              >
                {CIVIL_STATUS_OPTIONS.map((status) => (
                  <MenuItem key={status} value={status}>
                    {status}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                label="Age"
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g. 25"
                fullWidth
                size="small"
                inputProps={{ min: 0, max: 150 }}
              />
            </Stack>

            <Divider sx={{ my: 0.5 }} />

            {/* Purpose & Payment */}
            <Typography variant="caption" sx={{ fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px", display: "block" }}>
              Purpose & Receipt Details
            </Typography>

            <Autocomplete
              freeSolo
              options={PURPOSE_OPTIONS}
              value={purpose}
              onChange={(_, newValue) => setPurpose(newValue || "")}
              onInputChange={(_, newInputValue) => setPurpose(newInputValue)}
              renderInput={(params) => (
                <TextField {...params} size="small" label="Purpose" placeholder="e.g. For Scholarship Application" />
              )}
              fullWidth
            />

            <Stack direction="row" spacing={2}>
              <TextField
                label="O.R. Number (Optional)"
                value={orNumber}
                onChange={(e) => setOrNumber(e.target.value)}
                placeholder="e.g. 1234567"
                fullWidth
                size="small"
              />

              <TextField
                label="Amount Paid (Optional)"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                placeholder="e.g. 50.00"
                fullWidth
                size="small"
              />
            </Stack>
          </Stack>
        </Paper>

        {/* RIGHT PANE: Live Document Preview */}
        <Box
          sx={{
            bgcolor: "#f1f5f9",
            p: { xs: 2, md: 4 },
            borderRadius: 3,
            display: "flex",
            justifyContent: "center",
            overflow: "auto",
            minHeight: "650px",
            border: "1px solid #e2e8f0",
          }}
        >
          <Box
            sx={{
              boxShadow: "0px 10px 30px rgba(0,0,0,0.08)",
              transform: { xs: "scale(0.65)", sm: "scale(0.8)", md: "scale(0.9)" },
              transformOrigin: "top center",
              transition: "all 0.2s ease",
              height: "fit-content",
            }}
          >
            {documentType === "certificate_of_indigency" && (
              <CertificateOfIndigency
                ref={printRef}
                resident={effectiveResident}
                purpose={purpose}
                orNumber={orNumber}
                amountPaid={amountPaid}
                paperSize={paperSize}
              />
            )}
            {documentType === "certificate_of_residency" && (
              <CertificateOfResidency
                ref={printRef}
                resident={effectiveResident}
                purpose={purpose}
                orNumber={orNumber}
                amountPaid={amountPaid}
                paperSize={paperSize}
              />
            )}
            {!["certificate_of_indigency", "certificate_of_residency"].includes(documentType) && (
              <Paper sx={{ width: "210mm", height: "297mm", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: "white" }}>
                <Typography variant="h5" color="text.secondary">
                  Template not yet available for this document type.
                </Typography>
              </Paper>
            )}
          </Box>
        </Box>
      </Box>

      {/* Confirmation Dialog */}
      <Dialog
        open={confirmPrintOpen}
        onClose={(_, reason) => {
          if (reason !== "backdropClick" && reason !== "escapeKeyDown") {
            setConfirmPrintOpen(false);
          }
        }}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, p: 2 } }}
      >
        <DialogTitle sx={{ textAlign: "center", pb: 1 }}>
          <Typography variant="h6" component="div" sx={{ fontWeight: 800, color: "#1e293b" }}>
            Confirm Document Issuance
          </Typography>
        </DialogTitle>
        <DialogContent sx={{ textAlign: "center", pt: 1, pb: 3 }}>
          <Typography variant="body2" sx={{ color: "#475569" }}>
            Did the document print successfully? Confirming will record this official issuance in the system audit logs.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", gap: 2, pb: 2 }}>
          <Button
            onClick={() => handleConfirmPrint(false)}
            variant="outlined"
            sx={{ borderRadius: 2, px: 3.5, borderColor: "#cbd5e1", color: "#475569", textTransform: "none", fontWeight: 600 }}
          >
            No / Cancel
          </Button>
          <Button
            onClick={() => handleConfirmPrint(true)}
            variant="contained"
            sx={{ borderRadius: 2, px: 3.5, bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" }, textTransform: "none", fontWeight: 700 }}
          >
            Yes, Printed Successfully
          </Button>
        </DialogActions>
      </Dialog>

      {/* Toast Notification */}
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
    </Box>
  );
}

export default SuperAdminDocuments;
