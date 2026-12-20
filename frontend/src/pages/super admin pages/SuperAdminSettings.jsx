import React, { useState, useRef } from "react";
import {
  Container,
  Paper,
  Typography,
  Box,
  Button,
  TextField,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Slider,
  Stack,
  IconButton,
  InputAdornment,
} from "@mui/material";
import Cropper from "react-easy-crop";
import EditIcon from "@mui/icons-material/Edit";
import SaveIcon from "@mui/icons-material/Save";
import CloseIcon from "@mui/icons-material/Close";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import BackupOutlinedIcon from "@mui/icons-material/BackupOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import TestLogo from "../../logo/LOGO BARANGAY.png";
import { useBarangay } from "./BarangayContext";
import UserProfileSettings from "../../components/UserProfileSettings";
import API from "../../api/axiosConfig";
import { OFFICIAL_FIELDS } from "../../components/documents/officialFields";
import { officialDetailText } from "../../components/documents/officialDetails";

const createImage = (url) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", (error) => reject(error));
    image.setAttribute("crossOrigin", "anonymous");
    image.src = url;
  });

const getCroppedImageDataUrl = async (imageSrc, cropPixels) => {
  const image = await createImage(imageSrc);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  canvas.width = cropPixels.width;
  canvas.height = cropPixels.height;

  context.drawImage(
    image,
    cropPixels.x,
    cropPixels.y,
    cropPixels.width,
    cropPixels.height,
    0,
    0,
    cropPixels.width,
    cropPixels.height,
  );

  return canvas.toDataURL("image/jpeg", 0.9);
};

const roundedInputSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: 2,
    bgcolor: "#ffffff",
    "& fieldset": { borderColor: "#dbe2ea" },
    "&:hover fieldset": { borderColor: "#cbd5e1" },
    "&.Mui-focused fieldset": { borderColor: "#9F423C" },
  },
};

function SuperAdminSettings() {
  const { barangayInfo, updateBarangayInfo } = useBarangay();
  const fileInputRef = useRef(null);

  const [isEditing, setIsEditing] = useState(false);
  const [savingBarangay, setSavingBarangay] = useState(false);
  const [barangayError, setBarangayError] = useState("");
  const [barangaySuccess, setBarangaySuccess] = useState("");
  const [barangayPassword, setBarangayPassword] = useState("");
  const [showBarangayPassword, setShowBarangayPassword] = useState(false);
  const [editForm, setEditForm] = useState(barangayInfo);
  const [expandedOfficial, setExpandedOfficial] = useState(null);

  const [backupOpen, setBackupOpen] = useState(false);
  const [backupPassword, setBackupPassword] = useState("");
  const [showBackupPassword, setShowBackupPassword] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);
  const [backupError, setBackupError] = useState("");
  const [backupMessage, setBackupMessage] = useState("");

  const closeBackup = () => {
    if (backupLoading) return;
    setBackupOpen(false);
    setBackupPassword("");
    setShowBackupPassword(false);
    setBackupError("");
  };

  const downloadBackup = async () => {
    if (!backupPassword || backupLoading) {
      if (!backupPassword) setBackupError("Enter your current password.");
      return;
    }
    setBackupLoading(true);
    setBackupError("");
    try {
      const response = await API.post(
        "/backups/download/",
        { current_password: backupPassword },
        { responseType: "blob", timeout: 660000 },
      );
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download =
        /filename="?([^";]+)"?/.exec(response.headers["content-disposition"] || "")?.[1] ||
        "barangay_backup.zip";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setBackupOpen(false);
      setBackupPassword("");
      setShowBackupPassword(false);
      setBackupMessage("Backup download started. Keep the file in a secure location.");
    } catch (error) {
      let message = "Could not prepare the backup. Please try again.";
      if (error.response?.data instanceof Blob) {
        try {
          message = JSON.parse(await error.response.data.text()).message || message;
        } catch {
          /* Keep fallback */
        }
      }
      setBackupError(message);
    } finally {
      setBackupLoading(false);
    }
  };

  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [imageForCrop, setImageForCrop] = useState("");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);

  const handleEditClick = () => {
    setEditForm(barangayInfo);
    setExpandedOfficial(null);
    setBarangayError("");
    setBarangaySuccess("");
    setBarangayPassword("");
    setShowBarangayPassword(false);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setEditForm(barangayInfo);
    setExpandedOfficial(null);
    setBarangayPassword("");
    setShowBarangayPassword(false);
    setBarangayError("");
    setCropDialogOpen(false);
    setIsEditing(false);
  };

  React.useEffect(() => {
    setEditForm(barangayInfo);
  }, [barangayInfo]);

  React.useEffect(() => {
    if (!barangaySuccess) return;
    const timer = setTimeout(() => setBarangaySuccess(""), 3500);
    return () => clearTimeout(timer);
  }, [barangaySuccess]);

  const handleSaveClick = async () => {
    if (!barangayPassword) {
      setBarangayError("Enter your current password to save barangay information.");
      return;
    }
    try {
      setSavingBarangay(true);
      setBarangayError("");
      const response = await API.put("/settings/barangay/", {
        ...editForm,
        current_password: barangayPassword,
      });
      if (response.data?.success) {
        updateBarangayInfo(response.data.data);
        setIsEditing(false);
        setBarangayPassword("");
        setShowBarangayPassword(false);
        setBarangaySuccess("Barangay information updated successfully.");
      }
    } catch (error) {
      setBarangayError(
        error.response?.data?.message || "Failed to save barangay information.",
      );
    } finally {
      setSavingBarangay(false);
    }
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleLogoClick = () => {
    fileInputRef.current?.click();
  };

  const handleLogoChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64Logo = e.target?.result;
        if (typeof base64Logo === "string") {
          setImageForCrop(base64Logo);
          setCrop({ x: 0, y: 0 });
          setZoom(1);
          setCropDialogOpen(true);
        }
      };
      reader.readAsDataURL(file);
      event.target.value = "";
    }
  };

  const onCropComplete = (_croppedArea, croppedPixels) => {
    setCroppedAreaPixels(croppedPixels);
  };

  const handleApplyCrop = async () => {
    if (!imageForCrop || !croppedAreaPixels) {
      setCropDialogOpen(false);
      return;
    }

    try {
      const croppedImage = await getCroppedImageDataUrl(
        imageForCrop,
        croppedAreaPixels,
      );

      setEditForm((prev) => ({ ...prev, logo: croppedImage }));
      setCropDialogOpen(false);
    } catch (error) {
      console.error("Crop error:", error);
      alert("Failed to crop image.");
      setCropDialogOpen(false);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2, sm: 4 }, px: { xs: 2, sm: 3 } }}>
      <Typography variant="h4" sx={{ fontWeight: "bold", mb: 4 }}>
        Settings
      </Typography>

      <UserProfileSettings title="My Profile" />

      {/* Barangay Information Section */}
      <Paper
        elevation={0}
        sx={{
          mb: 3,
          border: "1px solid #ead8d6",
          borderRadius: 3,
          boxShadow: "0 4px 20px rgba(159, 66, 60, 0.06)",
          overflow: "hidden",
        }}
      >
        {/* Header Bar */}
        <Box
          sx={{
            px: { xs: 2.5, sm: 3.5 },
            py: 2.25,
            borderBottom: "1px solid #f1e4e2",
            bgcolor: "#ffffff",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.5,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: 2,
                bgcolor: "#f8fafc",
                border: "1px solid #f1f5f9",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#9F423C",
                flexShrink: 0,
              }}
            >
              <AccountBalanceOutlinedIcon sx={{ fontSize: 21 }} />
            </Box>
            <Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={{ fontWeight: 800, fontSize: "1.15rem", color: "#000000", lineHeight: 1.25 }}>
                  Barangay Information
                </Typography>
                {isEditing && (
                  <Chip
                    size="small"
                    label="Editing"
                    sx={{
                      height: 22,
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      bgcolor: "#fef8f8",
                      color: "#9F423C",
                      border: "1px solid #f3dcdc",
                    }}
                  />
                )}
              </Box>
              <Typography variant="body2" sx={{ color: "#64748b", fontSize: "0.84rem", mt: 0.2 }}>
                Official barangay name, contact details, and logo used across the portal and certificates.
              </Typography>
            </Box>
          </Box>

          {!isEditing && (
            <Button
              variant="outlined"
              startIcon={<EditIcon />}
              onClick={handleEditClick}
              sx={{
                textTransform: "none",
                borderRadius: 2,
                fontWeight: 600,
                borderColor: "#9F423C",
                color: "#9F423C",
                px: 2.25,
                "&:hover": {
                  borderColor: "#803430",
                  bgcolor: "rgba(159, 66, 60, 0.06)",
                },
              }}
            >
              Edit Information
            </Button>
          )}
        </Box>

        <Box sx={{ p: { xs: 2.5, sm: 3.5 } }}>
          {barangaySuccess && (
            <Alert severity="success" sx={{ mb: 2.5, borderRadius: 2 }}>
              {barangaySuccess}
            </Alert>
          )}

          {barangayError && (
            <Alert
              severity="error"
              sx={{ mb: 2.5, borderRadius: 2 }}
              onClose={() => setBarangayError("")}
            >
              {barangayError}
            </Alert>
          )}

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "235px 1fr" },
              gap: 3,
              alignItems: "start",
            }}
          >
            {/* Left Official Barangay Logo Column */}
            <Box
              sx={{
                bgcolor: "transparent",
                pt: 0.5,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
                gap: 1.25,
              }}
            >
              <Box
                sx={{
                  position: "relative",
                  cursor: isEditing ? "pointer" : "default",
                  borderRadius: "50%",
                  p: 0.5,
                  bgcolor: "#ffffff",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
                  "&:hover img": {
                    opacity: isEditing ? 0.78 : 1,
                  },
                }}
                onClick={isEditing ? handleLogoClick : undefined}
              >
                <img
                  src={(isEditing ? editForm.logo : barangayInfo.logo) || TestLogo}
                  alt="Barangay Logo"
                  style={{
                    width: "104px",
                    height: "104px",
                    borderRadius: "50%",
                    display: "block",
                    objectFit: "cover",
                    transition: "opacity 0.25s",
                  }}
                />
              </Box>

              <Box>
                <Typography sx={{ fontWeight: 700, fontSize: "0.88rem", color: "#000000" }}>
                  Official Barangay Logo
                </Typography>
                <Typography sx={{ fontSize: "0.75rem", color: "#64748b", mt: 0.2 }}>
                  {isEditing ? "Click below to upload & crop" : "Displayed on sidebar & reports"}
                </Typography>
              </Box>

              {isEditing && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<CloudUploadIcon />}
                  onClick={handleLogoClick}
                  sx={{
                    mt: 0.5,
                    textTransform: "none",
                    borderRadius: 2,
                    fontWeight: 600,
                    borderColor: "#9F423C",
                    color: "#9F423C",
                    px: 2,
                    "&:hover": {
                      borderColor: "#803430",
                      bgcolor: "rgba(159, 66, 60, 0.06)",
                    },
                  }}
                >
                  Upload Logo
                </Button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoChange}
                style={{ display: "none" }}
              />
            </Box>

            {/* Right Information View / Edit Form */}
            {isEditing ? (
              <Stack spacing={2.25}>
                <Box
                  sx={{
                    display: "grid",
                    gap: 2,
                    gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                  }}
                >
                  <Box sx={{ gridColumn: { xs: "span 1", sm: "span 2" } }}>
                    <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                      Barangay Name
                    </Typography>
                    <TextField
                      fullWidth
                      name="name"
                      placeholder="Enter barangay name"
                      value={editForm.name}
                      onChange={handleEditChange}
                      variant="outlined"
                      size="small"
                      sx={roundedInputSx}
                    />
                  </Box>

                  <Box sx={{ gridColumn: { xs: "span 1", sm: "span 2" } }}>
                    <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                      System / Subtitle Description
                    </Typography>
                    <TextField
                      fullWidth
                      name="description"
                      placeholder="Profiling and Record Management System"
                      value={editForm.description}
                      onChange={handleEditChange}
                      variant="outlined"
                      size="small"
                      multiline
                      minRows={2}
                      sx={roundedInputSx}
                    />
                  </Box>

                  <Box>
                    <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                      Official Email
                    </Typography>
                    <TextField
                      fullWidth
                      name="email"
                      type="email"
                      placeholder="barangay@example.com"
                      value={editForm.email}
                      onChange={handleEditChange}
                      variant="outlined"
                      size="small"
                      sx={roundedInputSx}
                    />
                  </Box>

                  <Box>
                    <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                      Contact Phone
                    </Typography>
                    <TextField
                      fullWidth
                      name="phone"
                      placeholder="8714-80-54"
                      value={editForm.phone}
                      onChange={handleEditChange}
                      variant="outlined"
                      size="small"
                      sx={roundedInputSx}
                    />
                  </Box>
                  <Box sx={{ gridColumn: "1 / -1", mt: 1 }}>
                    <Typography fontWeight={800} color="#9F423C">Officials on Certificates</Typography>
                    <Typography variant="body2" color="text.secondary">Update an official's name or open their assignments to edit the certificate text.</Typography>
                  </Box>
                  {OFFICIAL_FIELDS.map(({ key, label }) => (
                    <Box key={key} sx={{ p: 1.5, border: "1px solid #ead8d6", borderRadius: 2,
                      bgcolor: expandedOfficial === key ? "#fffafa" : "#fff", minWidth: 0 }}>
                      <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155", mb: 0.75 }}>{label}</Typography>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                        <TextField size="small" fullWidth aria-label={`${label} name`} value={editForm.officials?.[key] || ""}
                          inputProps={{ maxLength: 120 }} sx={{ ...roundedInputSx, minWidth: 0 }}
                          onChange={(event) => setEditForm((previous) => ({
                            ...previous, officials: { ...previous.officials, [key]: event.target.value },
                          }))} />
                        <IconButton aria-label={`${expandedOfficial === key ? "Hide" : "Edit"} ${label} assignments`}
                          aria-expanded={expandedOfficial === key} size="small"
                          onClick={() => setExpandedOfficial(expandedOfficial === key ? null : key)}
                          sx={{ width: 44, height: 44, flexShrink: 0, color: "#9F423C", border: "1px solid #ead8d6" }}>
                          {expandedOfficial === key ? <CloseIcon fontSize="small" /> : <EditIcon fontSize="small" />}
                        </IconButton>
                      </Box>
                      {expandedOfficial === key && (
                        <Box sx={{ mt: 1.5 }}>
                          <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155", mb: 0.75 }}>Assignments on certificates</Typography>
                          <TextField size="small" fullWidth multiline minRows={3}
                            helperText="Put each assignment on a separate line. Leave blank to show none."
                            value={officialDetailText(editForm.officials, key)}
                            inputProps={{ maxLength: 600 }} sx={roundedInputSx}
                            onChange={(event) => setEditForm((previous) => ({
                              ...previous, officials: { ...previous.officials, [`${key}_details`]: event.target.value },
                            }))} />
                        </Box>
                      )}
                    </Box>
                  ))}
                </Box>

                {/* Dedicated Confirm Password & Save Changes Box */}
                <Box
                  sx={{
                    bgcolor: "#fbf7f6",
                    border: "1px solid #ead8d6",
                    borderRadius: 2.5,
                    p: 2.25,
                  }}
                >
                  <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#000000", mb: 0.25 }}>
                    Confirm Current Password to Save <Box component="span" sx={{ color: "#dc2626" }}>*</Box>
                  </Typography>
                  <Typography sx={{ fontSize: "0.77rem", color: "#64748b", mb: 1.25 }}>
                    Enter your Super Admin password to authorize updates to barangay information or the official logo.
                  </Typography>

                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: { xs: "column", sm: "row" },
                      alignItems: { xs: "stretch", sm: "center" },
                      gap: 1.5,
                    }}
                  >
                    <TextField
                      type={showBarangayPassword ? "text" : "password"}
                      size="small"
                      placeholder="Enter your Super Admin password"
                      value={barangayPassword}
                      onChange={(event) => {
                        setBarangayPassword(event.target.value);
                        if (barangayError) setBarangayError("");
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && barangayPassword && !savingBarangay) {
                          handleSaveClick();
                        }
                      }}
                      autoComplete="current-password"
                      fullWidth
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <LockOutlinedIcon sx={{ fontSize: 18, color: "#94a3b8" }} />
                          </InputAdornment>
                        ),
                        endAdornment: (
                          <InputAdornment position="end">
                            <IconButton
                              size="small"
                              edge="end"
                              onClick={() => setShowBarangayPassword((prev) => !prev)}
                              tabIndex={-1}
                              sx={{ color: "#64748b" }}
                            >
                              {showBarangayPassword ? (
                                <VisibilityOffIcon fontSize="small" />
                              ) : (
                                <VisibilityIcon fontSize="small" />
                              )}
                            </IconButton>
                          </InputAdornment>
                        ),
                      }}
                      sx={{ flex: 1, ...roundedInputSx }}
                    />

                    <Stack direction="row" spacing={1.25} justifyContent="flex-end" sx={{ flexShrink: 0 }}>
                      <Button
                        variant="outlined"
                        onClick={handleCancelEdit}
                        disabled={savingBarangay}
                        sx={{
                          minHeight: 40,
                          textTransform: "none",
                          borderRadius: 2,
                          fontWeight: 600,
                          color: "#64748b",
                          borderColor: "#cbd5e1",
                          px: 2.25,
                          "&:hover": { borderColor: "#94a3b8", bgcolor: "#f8fafc" },
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="contained"
                        startIcon={<SaveIcon />}
                        onClick={handleSaveClick}
                        disabled={savingBarangay || !barangayPassword}
                        sx={{
                          minHeight: 40,
                          textTransform: "none",
                          borderRadius: 2,
                          fontWeight: 600,
                          boxShadow: "none",
                          px: 2.75,
                          bgcolor: "#9F423C",
                          "&:hover": { bgcolor: "#803430" },
                        }}
                      >
                        {savingBarangay ? "Saving..." : "Save Changes"}
                      </Button>
                    </Stack>
                  </Box>
                </Box>
              </Stack>
            ) : (
              <Box
                sx={{
                  border: "1px solid #e2e8f0",
                  borderRadius: 2.5,
                  bgcolor: "#f8fafc",
                  p: { xs: 2, sm: 2.75 },
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                  gap: 2.25,
                }}
              >
                <Box sx={{ gridColumn: { xs: "span 1", sm: "span 2" } }}>
                  <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: "#64748b" }}>
                    Barangay Name
                  </Typography>
                  <Typography sx={{ fontSize: "1.05rem", fontWeight: 800, color: "#000000", mt: 0.35 }}>
                    {barangayInfo.name || "—"}
                  </Typography>
                </Box>

                <Box sx={{ gridColumn: { xs: "span 1", sm: "span 2" } }}>
                  <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: "#64748b" }}>
                    System Description
                  </Typography>
                  <Typography sx={{ fontSize: "0.92rem", fontWeight: 500, color: "#334155", mt: 0.35 }}>
                    {barangayInfo.description || "—"}
                  </Typography>
                </Box>

                <Box>
                  <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: "#64748b" }}>
                    Official Email
                  </Typography>
                  <Typography sx={{ fontSize: "0.92rem", fontWeight: 600, color: "#0f172a", mt: 0.35, overflowWrap: "anywhere" }}>
                    {barangayInfo.email || "—"}
                  </Typography>
                </Box>

                <Box>
                  <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: "#64748b" }}>
                    Contact Phone
                  </Typography>
                  <Typography sx={{ fontSize: "0.92rem", fontWeight: 600, color: "#0f172a", mt: 0.35 }}>
                    {barangayInfo.phone || "—"}
                  </Typography>
                </Box>
                <Box sx={{ gridColumn: "1 / -1", borderTop: "1px solid #ead8d6", pt: 2 }}>
                  <Typography fontWeight={800} color="#9F423C" sx={{ mb: 1 }}>Officials on Certificates</Typography>
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.5 }}>
                    {OFFICIAL_FIELDS.map(({ key, label }) => (
                      <Box key={key} sx={{ p: 1.5, border: "1px solid #ead8d6", borderRadius: 2, minWidth: 0 }}>
                        <Typography variant="caption" sx={{ color: "#0f172a", fontWeight: 800 }}>
                          {label}
                        </Typography>
                        <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: "anywhere" }}>{barangayInfo.officials?.[key] || "Not set"}</Typography>
                        {officialDetailText(barangayInfo.officials, key) && (
                          <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "pre-line", mt: 0.75, lineHeight: 1.5 }}>
                            {officialDetailText(barangayInfo.officials, key)}
                          </Typography>
                        )}
                      </Box>
                    ))}
                  </Box>
                </Box>
              </Box>
            )}
          </Box>
        </Box>
      </Paper>

      {/* System Backup Section */}
      <Paper
        elevation={0}
        sx={{
          mb: 3,
          border: "1px solid #ead8d6",
          borderRadius: 3,
          boxShadow: "0 4px 20px rgba(159, 66, 60, 0.06)",
          overflow: "hidden",
        }}
      >
        <Box
          sx={{
            px: { xs: 2.5, sm: 3.5 },
            py: 2.5,
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: { xs: "stretch", sm: "center" },
            justifyContent: "space-between",
            gap: 2,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5 }}>
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: 2,
                bgcolor: "#f8fafc",
                border: "1px solid #f1f5f9",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#9F423C",
                flexShrink: 0,
                mt: 0.2,
              }}
            >
              <BackupOutlinedIcon sx={{ fontSize: 21 }} />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: "1.12rem", color: "#000000", lineHeight: 1.25 }}>
                System Backup
              </Typography>
              <Typography variant="body2" sx={{ color: "#64748b", fontSize: "0.85rem", mt: 0.35, maxWidth: 620 }}>
                Download a verified PostgreSQL snapshot and uploaded media archive (`.zip`). Store backups in an encrypted, authorized location.
              </Typography>
            </Box>
          </Box>

          <Button
            variant="contained"
            startIcon={<FileDownloadOutlinedIcon />}
            onClick={() => {
              setBackupError("");
              setBackupPassword("");
              setShowBackupPassword(false);
              setBackupOpen(true);
            }}
            sx={{
              bgcolor: "#9F423C",
              minHeight: 42,
              px: 2.75,
              borderRadius: 2,
              fontWeight: 600,
              boxShadow: "none",
              textTransform: "none",
              whiteSpace: "nowrap",
              alignSelf: { xs: "flex-start", sm: "center" },
              "&:hover": { bgcolor: "#803430" },
            }}
          >
            Download Backup
          </Button>
        </Box>

        {backupMessage && (
          <Box sx={{ px: { xs: 2.5, sm: 3.5 }, pb: 2.5 }}>
            <Alert
              severity="success"
              onClose={() => setBackupMessage("")}
              sx={{ borderRadius: 2 }}
            >
              {backupMessage}
            </Alert>
          </Box>
        )}
      </Paper>

      {/* Confirm Backup Download Dialog */}
      <Dialog
        open={backupOpen}
        onClose={closeBackup}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            boxShadow: "0 12px 40px rgba(0, 0, 0, 0.14)",
            overflow: "hidden",
          },
        }}
      >
        <DialogTitle
          sx={{
            p: 2.5,
            pb: 2,
            borderBottom: "1px solid #f0f0f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: 2,
                bgcolor: "#f8fafc",
                border: "1px solid #f1f5f9",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#9F423C",
                flexShrink: 0,
              }}
            >
              <FileDownloadOutlinedIcon sx={{ fontSize: 21 }} />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: "1.1rem", color: "#000000", lineHeight: 1.25 }}>
                Confirm Backup Download
              </Typography>
              <Typography variant="body2" sx={{ color: "#64748b", fontSize: "0.8rem", mt: 0.2 }}>
                Verify your Super Admin password to export.
              </Typography>
            </Box>
          </Box>
          <IconButton
            size="small"
            onClick={closeBackup}
            disabled={backupLoading}
            sx={{ color: "#64748b" }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ p: 3, "&.MuiDialogContent-root": { pt: 3 } }}>
          <Stack spacing={2}>
            <Box
              sx={{
                bgcolor: "#fbf7f6",
                border: "1px solid #ead8d6",
                borderRadius: 2,
                p: 1.75,
              }}
            >
              <Typography variant="body2" sx={{ color: "#334155", fontSize: "0.84rem", lineHeight: 1.55 }}>
                This backup archive contains confidential resident records, accounts, and audit logs. Keep the downloaded file in a private, secure location.
              </Typography>
            </Box>

            {backupError && (
              <Alert severity="error" sx={{ borderRadius: 2 }}>
                {backupError}
              </Alert>
            )}

            <Box>
              <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                Your Current Password <Box component="span" sx={{ color: "#dc2626" }}>*</Box>
              </Typography>
              <TextField
                type={showBackupPassword ? "text" : "password"}
                size="small"
                placeholder="Enter your Super Admin password"
                fullWidth
                autoComplete="current-password"
                value={backupPassword}
                onChange={(event) => {
                  setBackupPassword(event.target.value);
                  if (backupError) setBackupError("");
                }}
                disabled={backupLoading}
                onKeyDown={(event) => {
                  if (event.key === "Enter") downloadBackup();
                }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <LockOutlinedIcon sx={{ fontSize: 18, color: "#94a3b8" }} />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        edge="end"
                        onClick={() => setShowBackupPassword((prev) => !prev)}
                        tabIndex={-1}
                        sx={{ color: "#64748b" }}
                      >
                        {showBackupPassword ? (
                          <VisibilityOffIcon fontSize="small" />
                        ) : (
                          <VisibilityIcon fontSize="small" />
                        )}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    borderRadius: 2,
                    minHeight: 44,
                    bgcolor: "#fff",
                    "&.Mui-focused fieldset": { borderColor: "#9F423C" },
                  },
                  "& .MuiFormHelperText-root": { mx: 0.5, color: "#64748b" },
                }}
              />
            </Box>
          </Stack>
        </DialogContent>

        <DialogActions
          sx={{
            px: 3,
            py: 2,
            borderTop: "1px solid #f0f0f0",
            justifyContent: "space-between",
          }}
        >
          <Button
            onClick={closeBackup}
            disabled={backupLoading}
            variant="outlined"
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
            onClick={downloadBackup}
            disabled={backupLoading || !backupPassword}
            variant="contained"
            startIcon={!backupLoading ? <FileDownloadOutlinedIcon /> : undefined}
            sx={{
              textTransform: "none",
              borderRadius: 2,
              fontWeight: 600,
              boxShadow: "none",
              px: 2.75,
              bgcolor: "#9F423C",
              "&:hover": { bgcolor: "#803430" },
            }}
          >
            {backupLoading ? "Preparing..." : "Download Backup"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={cropDialogOpen}
        onClose={() => setCropDialogOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogContent sx={{ p: 3 }}>
          <Typography sx={{ fontWeight: 800, fontSize: "1.05rem", color: "#000000", mb: 1.5 }}>
            Adjust Barangay Logo
          </Typography>

          <Box
            sx={{
              position: "relative",
              width: "100%",
              height: 260,
              backgroundColor: "#111",
              borderRadius: 2,
              overflow: "hidden",
            }}
          >
            <Cropper
              image={imageForCrop}
              crop={crop}
              zoom={zoom}
              aspect={1}
              cropShape="round"
              showGrid={false}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
            />
          </Box>

          <Stack spacing={1} sx={{ mt: 2 }}>
            <Typography variant="caption" sx={{ color: "#64748b", fontWeight: 600 }}>
              Zoom
            </Typography>
            <Slider
              value={zoom}
              min={1}
              max={3}
              step={0.05}
              onChange={(_e, value) => setZoom(value)}
              sx={{ color: "#9F423C" }}
            />
          </Stack>

          <Box sx={{ display: "flex", gap: 1.5, justifyContent: "flex-end", mt: 2 }}>
            <Button
              variant="outlined"
              onClick={() => setCropDialogOpen(false)}
              sx={{
                textTransform: "none",
                borderRadius: 2,
                fontWeight: 600,
                color: "#64748b",
                borderColor: "#cbd5e1",
                "&:hover": { borderColor: "#94a3b8", bgcolor: "#f8fafc" },
              }}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={handleApplyCrop}
              sx={{
                borderRadius: 2,
                fontWeight: 600,
                boxShadow: "none",
                bgcolor: "#9F423C",
                "&:hover": { bgcolor: "#803430" },
                textTransform: "none",
              }}
            >
              Apply Crop
            </Button>
          </Box>
        </DialogContent>
      </Dialog>
    </Container>
  );
}

export default SuperAdminSettings;
