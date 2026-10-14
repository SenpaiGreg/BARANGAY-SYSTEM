import React, { useState, useRef } from "react";
import {
  Container,
  Paper,
  Typography,
  Box,
  Button,
  TextField,
  Switch,
  FormControlLabel,
  Grid,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Slider,
  Stack,
} from "@mui/material";
import Cropper from "react-easy-crop";
import EditIcon from "@mui/icons-material/Edit";
import BackupIcon from "@mui/icons-material/Backup";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import SaveIcon from "@mui/icons-material/Save";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import TestLogo from "../../logo/LOGO BARANGAY.png";
import { useBarangay } from "./BarangayContext";
import UserProfileSettings from "../../components/UserProfileSettings";
import API from "../../api/axiosConfig";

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

function SuperAdminSettings() {
  const { barangayInfo, updateBarangayInfo } = useBarangay();
  const fileInputRef = useRef(null);

  const [features, setFeatures] = useState({
    residentsModule: true,
    householdsModule: true,
    documentsModule: true,
    requestsModule: true,
    emailNotifications: true,
    smsNotifications: false,
    archiveReports: true,
  });

  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState(barangayInfo);
  const [openBackupDialog, setOpenBackupDialog] = useState(false);
  const [openRestoreDialog, setOpenRestoreDialog] = useState(false);

  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [imageForCrop, setImageForCrop] = useState("");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);

  const handleEditClick = () => {
    setEditForm(barangayInfo);
    setIsEditing(true);
  };

  React.useEffect(() => {
    setEditForm(barangayInfo);
  }, [barangayInfo]);

  const handleSaveClick = async () => {
    try {
      const response = await API.put("/settings/barangay/", editForm);
      if (response.data?.success) {
        updateBarangayInfo(response.data.data);
        setIsEditing(false);
      }
    } catch (error) {
      console.error("Failed to save settings", error);
      alert("Failed to save settings to database.");
    }
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFeatureChange = (featureName) => {
    setFeatures((prev) => ({
      ...prev,
      [featureName]: !prev[featureName],
    }));
  };

  const handleBackup = () => {
    setOpenBackupDialog(true);
  };

  const handleBackupConfirm = () => {
    // Simulate backup process
    console.log("Backup started...");
    setOpenBackupDialog(false);
    alert("Backup completed successfully!");
  };

  const handleRestore = () => {
    setOpenRestoreDialog(true);
  };

  const handleRestoreConfirm = () => {
    // Simulate restore process
    console.log("Restore started...");
    setOpenRestoreDialog(false);
    alert("Restore completed successfully!");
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
      
      const payload = { ...editForm, logo: croppedImage };
      const response = await API.put("/settings/barangay/", payload);
      
      if (response.data?.success) {
        updateBarangayInfo(response.data.data);
        setEditForm(response.data.data);
      } else {
        alert("Failed to save logo.");
      }
      
      setCropDialogOpen(false);
    } catch (error) {
      console.error("Crop error:", error);
      alert("Failed to crop image.");
      setCropDialogOpen(false);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" sx={{ fontWeight: "bold", mb: 4 }}>
        Settings
      </Typography>

      <UserProfileSettings title="My Profile" />

      {/* Barangay Information Section */}
      <Paper sx={{ mb: 3, border: "2px solid #C85A54", borderRadius: "8px" }}>
        <Box sx={{ p: 3 }}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              mb: 2,
            }}
          >
            <Typography
              variant="h6"
              sx={{ fontWeight: "bold", display: "flex", alignItems: "center" }}
            >
              <EditIcon sx={{ mr: 1, color: "#C85A54" }} />
              Barangay Information
            </Typography>
            <Button
              variant="outlined"
              size="small"
              onClick={isEditing ? handleSaveClick : handleEditClick}
              startIcon={isEditing ? <SaveIcon /> : <EditIcon />}
              sx={{
                borderColor: "#C85A54",
                color: "#C85A54",
                "&:hover": {
                  borderColor: "#C85A54",
                  backgroundColor: "rgba(200, 90, 84, 0.05)",
                },
              }}
            >
              {isEditing ? "Save" : "Edit"}
            </Button>
          </Box>

          <Divider sx={{ mb: 3 }} />

          <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 2,
                }}
              >
                <Box
                  sx={{
                    position: "relative",
                    cursor: isEditing ? "pointer" : "default",
                    "&:hover img": {
                      opacity: isEditing ? 0.7 : 1,
                    },
                  }}
                  onClick={isEditing ? handleLogoClick : undefined}
                >
                  <img
                    src={barangayInfo.logo || TestLogo}
                    alt="Barangay Logo"
                    style={{
                      width: "100px",
                      height: "100px",
                      borderRadius: "8px",
                      marginBottom: isEditing ? "0" : "16px",
                      objectFit: "cover",
                      transition: "opacity 0.3s",
                    }}
                  />
                  {isEditing && (
                    <Box
                      sx={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        transform: "translate(-50%, -50%)",
                        backgroundColor: "rgba(0,0,0,0.6)",
                        color: "white",
                        padding: "8px 12px",
                        borderRadius: "4px",
                        fontSize: "0.85rem",
                        whiteSpace: "nowrap",
                        opacity: 0,
                        transition: "opacity 0.3s",
                        pointerEvents: "none",
                        "&:hover": {
                          opacity: 1,
                        },
                      }}
                    >
                      Click to upload
                    </Box>
                  )}
                </Box>
                {isEditing && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<CloudUploadIcon />}
                    onClick={handleLogoClick}
                    sx={{
                      borderColor: "#C85A54",
                      color: "#C85A54",
                      "&:hover": {
                        borderColor: "#C85A54",
                        backgroundColor: "rgba(200, 90, 84, 0.05)",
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
            </Grid>

            <Grid size={{ xs: 12, sm: 8 }}>
              {isEditing ? (
                <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <TextField
                    fullWidth
                    label="Barangay Name"
                    name="name"
                    value={editForm.name}
                    onChange={handleEditChange}
                    variant="outlined"
                    size="small"
                  />
                  <TextField
                    fullWidth
                    label="Description"
                    name="description"
                    value={editForm.description}
                    onChange={handleEditChange}
                    variant="outlined"
                    size="small"
                    multiline
                    rows={2}
                  />
                  <TextField
                    fullWidth
                    label="Email"
                    name="email"
                    value={editForm.email}
                    onChange={handleEditChange}
                    variant="outlined"
                    size="small"
                  />
                  <TextField
                    fullWidth
                    label="Phone"
                    name="phone"
                    value={editForm.phone}
                    onChange={handleEditChange}
                    variant="outlined"
                    size="small"
                  />
                </Box>
              ) : (
                <Box
                  sx={{
                    border: "1px solid #ddd",
                    p: 2,
                    borderRadius: "6px",
                    backgroundColor: "#f9f9f9",
                  }}
                >
                  <Typography sx={{ fontWeight: 600, mb: 1 }}>
                    {barangayInfo.name}
                  </Typography>
                  <Typography variant="body2" sx={{ color: "#666", mb: 2 }}>
                    {barangayInfo.description}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ display: "block", mb: 0.5 }}
                  >
                    <strong>Email:</strong> {barangayInfo.email}
                  </Typography>
                  <Typography variant="caption">
                    <strong>Phone:</strong> {barangayInfo.phone}
                  </Typography>
                </Box>
              )}
            </Grid>
          </Grid>
        </Box>
      </Paper>

      {/* Features Section */}
      <Paper sx={{ mb: 3, border: "2px solid #C85A54", borderRadius: "8px" }}>
        <Box sx={{ p: 3 }}>
          <Typography
            variant="h6"
            sx={{
              fontWeight: "bold",
              mb: 2,
              display: "flex",
              alignItems: "center",
            }}
          >
            Features
          </Typography>

          <Divider sx={{ mb: 3 }} />

          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={features.residentsModule}
                    onChange={() => handleFeatureChange("residentsModule")}
                  />
                }
                label="Residents Module"
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={features.householdsModule}
                    onChange={() => handleFeatureChange("householdsModule")}
                  />
                }
                label="Households Module"
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={features.documentsModule}
                    onChange={() => handleFeatureChange("documentsModule")}
                  />
                }
                label="Documents Module"
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={features.requestsModule}
                    onChange={() => handleFeatureChange("requestsModule")}
                  />
                }
                label="Requests Module"
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={features.emailNotifications}
                    onChange={() => handleFeatureChange("emailNotifications")}
                  />
                }
                label="Email Notifications"
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={features.smsNotifications}
                    onChange={() => handleFeatureChange("smsNotifications")}
                  />
                }
                label="SMS Notifications"
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={features.archiveReports}
                    onChange={() => handleFeatureChange("archiveReports")}
                  />
                }
                label="Archive Reports"
              />
            </Grid>
          </Grid>
        </Box>
      </Paper>

      {/* Back Up & Restore Section */}
      <Paper sx={{ border: "2px solid #C85A54", borderRadius: "8px" }}>
        <Box sx={{ p: 3 }}>
          <Typography
            variant="h6"
            sx={{
              fontWeight: "bold",
              mb: 2,
              display: "flex",
              alignItems: "center",
            }}
          >
            Back Up & Restore
          </Typography>

          <Divider sx={{ mb: 3 }} />

          <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Button
                fullWidth
                variant="contained"
                startIcon={<BackupIcon />}
                onClick={handleBackup}
                sx={{
                  bgcolor: "#9F423C",
                  py: 1.5,
                  textTransform: "none",
                  fontWeight: 600,
                  fontSize: "0.95rem",
                  "&:hover": {
                    bgcolor: "#803430",
                  },
                }}
              >
                BACKUP SYSTEM
              </Button>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Button
                fullWidth
                variant="contained"
                startIcon={<RestartAltIcon />}
                onClick={handleRestore}
                sx={{
                  bgcolor: "#9F423C",
                  py: 1.5,
                  textTransform: "none",
                  fontWeight: 600,
                  fontSize: "0.95rem",
                  "&:hover": {
                    bgcolor: "#803430",
                  },
                }}
              >
                RESTORE SYSTEM
              </Button>
            </Grid>
          </Grid>

          <Typography
            variant="caption"
            sx={{
              display: "block",
              mt: 2,
              color: "#666",
              textAlign: "center",
            }}
          >
            Backup your system data regularly to prevent loss. Use restore to
            revert to a previous backup.
          </Typography>
        </Box>
      </Paper>

      {/* Backup Dialog */}
      <Dialog
        open={openBackupDialog}
        onClose={() => setOpenBackupDialog(false)}
      >
        <DialogTitle sx={{ fontWeight: 600 }}>Backup System</DialogTitle>
        <DialogContent>
          <Typography sx={{ mt: 2 }}>
            Are you sure you want to create a backup of the entire system? This
            may take a few minutes.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenBackupDialog(false)}>Cancel</Button>
          <Button
            onClick={handleBackupConfirm}
            variant="contained"
            sx={{ bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" } }}
          >
            Proceed
          </Button>
        </DialogActions>
      </Dialog>

      {/* Restore Dialog */}
      <Dialog
        open={openRestoreDialog}
        onClose={() => setOpenRestoreDialog(false)}
      >
        <DialogTitle sx={{ fontWeight: 600 }}>Restore System</DialogTitle>
        <DialogContent>
          <Typography sx={{ mt: 2, color: "#C85A54", fontWeight: 600 }}>
            Warning: This will restore your system to a previous state and may
            overwrite current data.
          </Typography>
          <Typography sx={{ mt: 2 }}>
            Are you sure you want to proceed with the restore operation?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenRestoreDialog(false)}>Cancel</Button>
          <Button
            onClick={handleRestoreConfirm}
            variant="contained"
            sx={{ bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" } }}
          >
            Proceed
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={cropDialogOpen}
        onClose={() => setCropDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogContent>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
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
            <Typography variant="caption" sx={{ color: "#666" }}>
              Zoom
            </Typography>
            <Slider
              value={zoom}
              min={1}
              max={3}
              step={0.05}
              onChange={(_e, value) => setZoom(value)}
            />
          </Stack>

          <Box sx={{ display: "flex", gap: 1.5, justifyContent: "flex-end", mt: 2 }}>
            <Button
              variant="outlined"
              onClick={() => setCropDialogOpen(false)}
              sx={{ textTransform: "none" }}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={handleApplyCrop}
              sx={{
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
