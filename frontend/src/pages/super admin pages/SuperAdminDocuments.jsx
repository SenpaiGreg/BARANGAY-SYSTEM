import React, { useState, useRef, useEffect, useCallback } from "react";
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
  "Employment",
  "Job Application",
  "Financial Assistance",
  "Medical Assistance",
  "Scholarship Application",
  "School Requirement",
  "Bank Account Opening",
  "ID Application (Postal, National ID, Passport)",
  "Business Permit",
  "Tricycle Franchise",
  "Loan Application",
  "Proof of Residency",
  "Proof of Billing",
  "Travel",
  "Travel Pass",
  "Other",
];

function SuperAdminDocuments() {
  const [officials, setOfficials] = useState({});
  const [barangayPhone, setBarangayPhone] = useState('');
  useEffect(() => {
    let active = true;
    API.get("/settings/barangay/")
      .then((response) => { if (active) {
        setOfficials(response.data?.data?.officials || {});
        setBarangayPhone(response.data?.data?.phone || '');
      } })
      .catch(() => { if (active) setOfficials({}); });
    return () => { active = false; };
  }, []);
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
  const [purposeAttempted, setPurposeAttempted] = useState(false);

  // UI States
  const [releaseDialogOpen, setReleaseDialogOpen] = useState(false);
  const [preparingPrint, setPreparingPrint] = useState(false);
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
    if (issuedMeta && !issuedMeta.completed && !issuedMeta.revoked && !window.confirm("This document is only prepared. Leaving it will not count as issued. Continue?")) return;
    sessionStorage.removeItem(draftKey);
    setSelectedResident(null);
    setRecipientName("");
    setAddress("");
    setCivilStatus("Single");
    setAge("");
    setPurpose("");
    setPurposeAttempted(false);
    setIssuedMeta(null);
    clearTimeout(saveTimerRef.current);
    savedPrintDetailsRef.current = null;
  };

  const [issuedMeta, setIssuedMeta] = useState(null);
  const issuedMetaRef = useRef(null);
  issuedMetaRef.current = issuedMeta;
  const [completing, setCompleting] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState("");
  const [revokeLoading, setRevokeLoading] = useState(false);

  const printRef = useRef(null);
  const pendingPrintRef = useRef(false);
  const savedPrintDetailsRef = useRef(null);
  const saveTimerRef = useRef(null);
  const saveQueueRef = useRef(Promise.resolve());
  const draftKey = `document-draft-${JSON.parse(localStorage.getItem("user") || "{}").id || "unknown"}`;
  const restoredDraftRef = useRef(false);

  useEffect(() => {
    let active = true;
    const restore = async () => {
      const raw = sessionStorage.getItem(draftKey);
      if (!raw) { restoredDraftRef.current = true; return; }
      try {
        const draft = JSON.parse(raw);
        if (draft.preparedId) {
          const response = await API.get("/documents/log/");
          const document = (response.data.documents || []).find((item) => item.id === draft.preparedId && item.status === "prepared");
          if (!document) { sessionStorage.removeItem(draftKey); return; }
          if (!active) return;
          setIssuedMeta({ id: document.id, controlNumber: document.control_number,
            issuedBy: document.issued_by?.full_name || "", issuedAt: document.issued_at, completed: false, revoked: false });
          savedPrintDetailsRef.current = JSON.stringify({
            resident_id: document.resident?.id || null, recipient_name: document.recipient_name || "",
            address: document.recipient_address || "", civil_status: document.recipient_civil_status || "Single",
            age: document.recipient_age, paper_size: document.paper_size || "A4",
            document_type: document.document_type, purpose: document.purpose || "General Requirement",
          });
        }
        if (!active) return;
        setDocumentType(draft.documentType || "certificate_of_indigency");
        setPaperSize(draft.paperSize || "A4");
        setRecipientName(draft.recipientName || "");
        setAddress(draft.address || "");
        setCivilStatus(draft.civilStatus || "Single");
        setAge(draft.age ?? "");
        setPurpose(draft.purpose || "");
        if (draft.residentId) {
          const response = await API.get("/residents/");
          if (active) setSelectedResident((response.data.residents || []).find((resident) => resident.id === draft.residentId) || null);
        }
      } catch {
        // A missing or unavailable saved document should not block a new form.
      } finally {
        if (active) restoredDraftRef.current = true;
      }
    };
    restore();
    return () => { active = false; };
  }, [draftKey]);

  useEffect(() => {
    if (!restoredDraftRef.current) return;
    const draft = { documentType, paperSize, residentId: selectedResident?.id || null,
      recipientName, address, civilStatus, age, purpose, preparedId: issuedMeta?.completed ? null : issuedMeta?.id || null };
    if (!recipientName && !address && !purpose && !draft.preparedId) sessionStorage.removeItem(draftKey);
    else sessionStorage.setItem(draftKey, JSON.stringify(draft));
  }, [draftKey, documentType, paperSize, selectedResident, recipientName, address, civilStatus, age, purpose, issuedMeta]);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Barangay_Document_${recipientName ? recipientName.replace(/\s+/g, "_") : "Form"}`,
    pageStyle: `@page { size: ${paperSize === "Short" ? "letter" : "A4"} portrait; margin: 0; } html, body { height: auto; margin: 0 !important; padding: 0 !important; overflow: visible; }`,
    onAfterPrint: () => {
      if (!issuedMetaRef.current?.completed && !issuedMetaRef.current?.revoked) {
        setReleaseDialogOpen(true);
      }
    },
    onPrintError: () => setSnackbar({ open: true, message: "The print window could not open. You can try printing again.", severity: "error" }),
  });

  useEffect(() => {
    if (issuedMeta?.id && pendingPrintRef.current) {
      pendingPrintRef.current = false;
      handlePrint();
    }
  }, [issuedMeta, handlePrint]);

  const printDetails = useCallback(() => ({
    resident_id: selectedResident?.id || null,
    recipient_name: recipientName.trim(),
    address: address.trim(),
    civil_status: civilStatus,
    age: age === "" ? null : age,
    paper_size: paperSize,
    document_type: documentType,
    purpose: purpose.trim(),
  }), [selectedResident?.id, recipientName, address, civilStatus, age, paperSize, documentType, purpose]);

  const handleTriggerPrint = async () => {
    if (preparingPrint || releaseDialogOpen) return;
    if (["certificate_of_indigency", "certificate_of_residency"].includes(documentType) && !officials.punong_barangay) {
      setSnackbar({ open: true, message: "Set the Punong Barangay name in Barangay Information before printing.", severity: "warning" });
      return;
    }
    if (!recipientName.trim() || !address.trim()) {
      setSnackbar({ open: true, message: "Recipient name and address are required before printing.", severity: "warning" });
      return;
    }
    if (!purpose.trim()) {
      setPurposeAttempted(true);
      setSnackbar({ open: true, message: "Enter a purpose before printing.", severity: "warning" });
      return;
    }
    if (issuedMeta?.revoked) return;
    if (issuedMeta?.completed) {
      if (JSON.stringify(printDetails()) !== savedPrintDetailsRef.current) {
        setSnackbar({ open: true, message: "Issued documents cannot be edited. Use Clear / New to prepare a corrected document.", severity: "warning" });
        return;
      }
      handlePrint();
      return;
    }
    if (!issuedMeta) {
      handleConfirmPrint();
      return;
    }
    clearTimeout(saveTimerRef.current);
    setPreparingPrint(true);
    try {
      await saveQueueRef.current;
      await API.patch(`/documents/${issuedMeta.id}/edit/`, printDetails());
      savedPrintDetailsRef.current = JSON.stringify(printDetails());
      handlePrint();
    } catch (error) {
      setSnackbar({ open: true, message: error.response?.data?.message || "Could not save document changes.", severity: "error" });
    } finally {
      setPreparingPrint(false);
    }
  };

  useEffect(() => {
    if (!issuedMeta?.id || issuedMeta.completed || issuedMeta.revoked || releaseDialogOpen) return;
    const details = printDetails();
    const snapshot = JSON.stringify(details);
    if (snapshot === savedPrintDetailsRef.current || !details.recipient_name || !details.address || !details.purpose) {
      return;
    }
    saveTimerRef.current = setTimeout(() => {
      const documentId = issuedMeta.id;
      saveQueueRef.current = saveQueueRef.current.catch(() => { }).then(async () => {
        await API.patch(`/documents/${documentId}/edit/`, details);
        if (issuedMetaRef.current?.id === documentId) {
          savedPrintDetailsRef.current = snapshot;
        }
      }).catch(() => { });
    }, 700);
    return () => clearTimeout(saveTimerRef.current);
  }, [issuedMeta?.id, issuedMeta?.completed, issuedMeta?.revoked, releaseDialogOpen, printDetails]);

  const handleConfirmPrint = async () => {
    if (preparingPrint) return;
    if (!purpose.trim()) { setPurposeAttempted(true); return; }
    setPreparingPrint(true);
    try {
      const res = await API.post("/documents/log/", printDetails());
      savedPrintDetailsRef.current = JSON.stringify(printDetails());
      const meta = {
        id: res.data?.document_id,
        controlNumber: res.data?.control_number || "",
        issuedBy: res.data?.issued_by_name || "",
        issuedAt: res.data?.issued_at || null,
        completed: false,
        revoked: false,
      };
      pendingPrintRef.current = true;
      setIssuedMeta(meta);
    } catch (error) {
      console.error("Failed to issue document:", error);
      setSnackbar({
        open: true,
        message: error.response?.data?.message || "Failed to issue document on server.",
        severity: "error",
      });
    } finally {
      setPreparingPrint(false);
    }
  };

  const handleCompleteDocument = async (documentId = issuedMeta?.id) => {
    if (!documentId || completing) return;
    setCompleting(true);
    try {
      await API.post(`/documents/${documentId}/complete/`);
      if (issuedMeta?.id === documentId) setIssuedMeta((prev) => ({ ...prev, completed: true }));
      setReleaseDialogOpen(false);
      setSnackbar({ open: true, message: "Document marked as issued.", severity: "success" });
    } catch (error) {
      setSnackbar({ open: true, message: error.response?.data?.message || "Could not complete document issuance.", severity: "error" });
    } finally {
      setCompleting(false);
    }
  };

  const handleNotIssued = async () => {
    if (!issuedMeta?.id) return;
    try {
      await API.post(`/documents/${issuedMeta.id}/print-outcome/`);
      setReleaseDialogOpen(false);
      setSnackbar({ open: true, message: "Not issued. The control number remains prepared for reprinting.", severity: "info" });
    } catch (error) {
      setSnackbar({ open: true, message: error.response?.data?.message || "Could not record the print outcome.", severity: "error" });
    }
  };

  const handleConfirmRevoke = async () => {
    if (!issuedMeta?.id || !revokeReason.trim()) return;
    setRevokeLoading(true);
    try {
      await API.post(`/documents/${issuedMeta.id}/revoke/`, { reason: revokeReason.trim() });
      setIssuedMeta((prev) => (prev ? { ...prev, revoked: true } : null));
      setRevokeOpen(false);
      setRevokeReason("");
      setSnackbar({
        open: true,
        message: `Document ${issuedMeta.controlNumber} has been revoked and logged to Audit Trails.`,
        severity: "success",
      });
    } catch (error) {
      setSnackbar({
        open: true,
        message: error.response?.data?.message || "Failed to revoke document.",
        severity: "error",
      });
    } finally {
      setRevokeLoading(false);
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
            disabled={Boolean(issuedMeta?.revoked) || preparingPrint || releaseDialogOpen}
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
            {preparingPrint ? "Preparing Print..." : issuedMeta ? "Reprint Document" : "Print Document"}
          </Button>
        </Stack>
      </Box>

      {/* Issued or revoked document controls */}
      {issuedMeta && (issuedMeta.completed || issuedMeta.revoked) && (
        <Alert
          severity={issuedMeta.revoked ? "error" : "success"}
          sx={{ mb: 3, borderRadius: 2, alignItems: "center" }}
          action={
            !issuedMeta.revoked && (
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                <Button
                  color="error"
                  size="small"
                  variant="outlined"
                  onClick={() => {
                    setRevokeReason("");
                    setRevokeOpen(true);
                  }}
                  sx={{ textTransform: "none", fontWeight: 700, bgcolor: "#fff" }}
                >
                  Revoke / Void
                </Button>
              </Box>
            )
          }
        >
          <strong>Control No.: {issuedMeta.controlNumber}</strong> • Issued by {issuedMeta.issuedBy}
          {issuedMeta.revoked ? " - REVOKED" : " - ISSUED"}
        </Alert>
      )}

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
            pointerEvents: issuedMeta?.completed || issuedMeta?.revoked ? "none" : "auto",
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
                  `${option.first_name || ""} ${option.middle_name ? option.middle_name + " " : ""}${option.last_name || ""}`.trim()
                }
                value={selectedResident}
                onChange={(_, newValue) => handleResidentSelect(newValue)}
                renderOption={(props, option) => {
                  const { key, ...restProps } = props;
                  return (
                    <li key={key || option.id} {...restProps}>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {`${option.first_name || ""} ${option.middle_name ? option.middle_name + " " : ""}${option.last_name || ""}`.trim()}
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

            {/* Purpose */}
            <Typography variant="caption" sx={{ fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px", display: "block" }}>
              Purpose *
            </Typography>

            <Autocomplete
              freeSolo
              options={PURPOSE_OPTIONS}
              value={purpose}
              onChange={(_, newValue) => { setPurpose(newValue || ""); if (newValue) setPurposeAttempted(false); }}
              onInputChange={(_, newInputValue) => { setPurpose(newInputValue); if (newInputValue.trim()) setPurposeAttempted(false); }}
              renderInput={(params) => (
                <TextField {...params} size="small" label="Purpose" required
                  inputProps={{ ...params.inputProps, maxLength: 150 }}
                  error={purposeAttempted && !purpose.trim()}
                  helperText={purposeAttempted && !purpose.trim() ? "Purpose is required." : ""}
                  placeholder="e.g. For Scholarship Application" />
              )}
              fullWidth
            />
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
                paperSize={paperSize}
                controlNumber={issuedMeta?.controlNumber || ""}
                issuedBy={issuedMeta?.issuedBy || ""}
                issuedAt={issuedMeta?.issuedAt || null}
                officials={officials}
                phone={barangayPhone}
              />
            )}
            {documentType === "certificate_of_residency" && (
              <CertificateOfResidency
                ref={printRef}
                resident={effectiveResident}
                purpose={purpose}
                paperSize={paperSize}
                controlNumber={issuedMeta?.controlNumber || ""}
                issuedBy={issuedMeta?.issuedBy || ""}
                issuedAt={issuedMeta?.issuedAt || null}
                officials={officials}
                phone={barangayPhone}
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

      {/* Ask only after the browser print window closes; it cannot report Print versus Cancel. */}
      <Dialog
        open={releaseDialogOpen}
        onClose={() => { }}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, p: 2 } }}
      >
        <DialogTitle sx={{ textAlign: "center", pb: 1 }}>
          <Typography variant="h6" component="div" sx={{ fontWeight: 800, color: "#000000" }}>
            Was the document issued?
          </Typography>
        </DialogTitle>
        <DialogContent sx={{ textAlign: "center", pt: 1, pb: 3 }}>
          <Typography variant="body2" sx={{ color: "#475569" }}>
            Select Yes if the document was issued. Selecting No records the outcome in Audit Trails and keeps it prepared for reprinting.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", gap: 2, pb: 2 }}>
          <Button
            onClick={handleNotIssued}
            variant="outlined"
            sx={{ borderRadius: 2, px: 3.5, borderColor: "#cbd5e1", color: "#475569", textTransform: "none", fontWeight: 600 }}
          >
            No, Not Issued
          </Button>
          <Button
            onClick={() => handleCompleteDocument()}
            disabled={completing}
            variant="contained"
            sx={{ borderRadius: 2, px: 3.5, bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" }, textTransform: "none", fontWeight: 700 }}
          >
            Yes, Issued
          </Button>
        </DialogActions>
      </Dialog>

      {/* Super Admin Revoke Document Dialog */}
      <Dialog
        open={revokeOpen}
        onClose={() => !revokeLoading && setRevokeOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, p: 1.5 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: "#000000", pb: 1 }}>
          Revoke Document ({issuedMeta?.controlNumber})
        </DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          <Typography variant="body2" sx={{ color: "#475569", mb: 2 }}>
            Revoking voids this control number and permanently records the revocation in Audit Trails.
          </Typography>
          <TextField
            label="Reason for Revocation (Required)"
            placeholder="e.g. Misprint / incorrect recipient details"
            fullWidth
            required
            multiline
            rows={3}
            value={revokeReason}
            onChange={(e) => setRevokeReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            variant="outlined"
            disabled={revokeLoading}
            onClick={() => setRevokeOpen(false)}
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
            color="error"
            disabled={revokeLoading || !revokeReason.trim()}
            onClick={handleConfirmRevoke}
            sx={{ textTransform: "none", fontWeight: 700 }}
          >
            {revokeLoading ? "Revoking..." : "Confirm Revoke"}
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
