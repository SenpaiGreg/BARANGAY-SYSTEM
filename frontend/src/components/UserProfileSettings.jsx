import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  Divider,
  Paper,
  Slider,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Cropper from "react-easy-crop";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import SaveIcon from "@mui/icons-material/Save";
import LockResetIcon from "@mui/icons-material/LockReset";
import API from "../api/axiosConfig";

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

function UserProfileSettings({ title = "My Profile" }) {
  const fileInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [profile, setProfile] = useState({
    first_name: "",
    middle_name: "",
    last_name: "",
    birth_date: "",
    email: "",
    profile_picture_url: "",
  });

  const [passwordForm, setPasswordForm] = useState({
    new_password: "",
    confirm_password: "",
  });
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [imageForCrop, setImageForCrop] = useState("");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const response = await API.get("/user/me/");
      if (response.data?.success && response.data?.user) {
        const user = response.data.user;
        setProfile({
          first_name: user.first_name || "",
          middle_name: user.middle_name || "",
          last_name: user.last_name || "",
          birth_date: user.birth_date || "",
          email: user.email || "",
          profile_picture_url: user.profile_picture_url || "",
        });
      } else {
        setErrorMsg("Unable to load your profile.");
      }
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message || "Unable to load your profile.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  useEffect(() => {
    if (!successMsg) return;
    const timer = setTimeout(() => setSuccessMsg(""), 3000);
    return () => clearTimeout(timer);
  }, [successMsg]);

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfile((prev) => ({ ...prev, [name]: value }));
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const base64Image = e.target?.result;
      if (typeof base64Image === "string") {
        setImageForCrop(base64Image);
        setCrop({ x: 0, y: 0 });
        setZoom(1);
        setCropDialogOpen(true);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = "";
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
      setProfile((prev) => ({ ...prev, profile_picture_url: croppedImage }));
      setCropDialogOpen(false);
    } catch (error) {
      console.error("Crop error:", error);
      setErrorMsg("Failed to crop image. Please try another image.");
      setCropDialogOpen(false);
    }
  };

  const handleSaveProfile = async () => {
    try {
      setSavingProfile(true);
      setErrorMsg("");

      const payload = {
        first_name: profile.first_name,
        middle_name: profile.middle_name,
        last_name: profile.last_name,
        birth_date: profile.birth_date,
        email: profile.email,
        profile_picture_url: profile.profile_picture_url,
      };

      const response = await API.put("/user/me/update/", payload);

      if (response.data?.success) {
        const localUser = JSON.parse(localStorage.getItem("user") || "{}");
        const updatedUser = {
          ...localUser,
          ...response.data.user,
        };
        localStorage.setItem("user", JSON.stringify(updatedUser));
        setSuccessMsg("Profile updated successfully.");
      } else {
        setErrorMsg(response.data?.message || "Failed to update profile.");
      }
    } catch (error) {
      setErrorMsg(error.response?.data?.message || "Failed to update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResetPassword = async () => {
    if (!passwordForm.new_password.trim()) {
      setErrorMsg("New password is required.");
      return;
    }

    if (passwordForm.new_password.length < 6) {
      setErrorMsg("New password must be at least 6 characters.");
      return;
    }

    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    try {
      setSavingPassword(true);
      setErrorMsg("");
      const response = await API.post("/user/me/reset-password/", {
        new_password: passwordForm.new_password,
      });

      if (response.data?.success) {
        setPasswordForm({ new_password: "", confirm_password: "" });
        setSuccessMsg("Password reset successfully.");
      } else {
        setErrorMsg(response.data?.message || "Failed to reset password.");
      }
    } catch (error) {
      setErrorMsg(error.response?.data?.message || "Failed to reset password.");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <Paper sx={{ mb: 3, border: "2px solid #C85A54", borderRadius: "8px" }}>
      <Box sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ fontWeight: "bold", mb: 2 }}>
          {title}
        </Typography>

        <Divider sx={{ mb: 3 }} />

        {successMsg && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {successMsg}
          </Alert>
        )}

        {errorMsg && (
          <Alert
            severity="error"
            sx={{ mb: 2 }}
            onClose={() => setErrorMsg("")}
          >
            {errorMsg}
          </Alert>
        )}

        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                mb: 3,
                flexDirection: "column",
                alignItems: "center",
                gap: 1.5,
              }}
            >
              <Avatar
                src={profile.profile_picture_url || undefined}
                sx={{
                  width: 88,
                  height: 88,
                  bgcolor: "#C85A54",
                  fontWeight: 700,
                }}
              >
                {`${profile.first_name?.[0] || ""}${profile.last_name?.[0] || ""}`.toUpperCase() ||
                  "U"}
              </Avatar>
              <Button
                variant="outlined"
                size="small"
                startIcon={<CloudUploadIcon />}
                onClick={handleUploadClick}
                sx={{
                  borderColor: "#C85A54",
                  color: "#C85A54",
                  "&:hover": {
                    borderColor: "#C85A54",
                    backgroundColor: "rgba(200, 90, 84, 0.05)",
                  },
                }}
              >
                Update Profile Picture
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                style={{ display: "none" }}
              />
            </Box>

            <Box
              sx={{
                display: "grid",
                gap: 2,
                gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              }}
            >
              <TextField
                label="First Name"
                name="first_name"
                value={profile.first_name}
                onChange={handleProfileChange}
                size="small"
                fullWidth
              />
              <TextField
                label="Middle Name"
                name="middle_name"
                value={profile.middle_name}
                onChange={handleProfileChange}
                size="small"
                fullWidth
              />
              <TextField
                label="Last Name"
                name="last_name"
                value={profile.last_name}
                onChange={handleProfileChange}
                size="small"
                fullWidth
              />
              <TextField
                label="Birthday"
                name="birth_date"
                type="date"
                value={profile.birth_date || ""}
                onChange={handleProfileChange}
                size="small"
                fullWidth
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                label="Email"
                name="email"
                type="email"
                value={profile.email}
                onChange={handleProfileChange}
                size="small"
                fullWidth
                sx={{ gridColumn: { xs: "span 1", md: "span 2" } }}
              />
            </Box>

            <Button
              variant="contained"
              startIcon={<SaveIcon />}
              onClick={handleSaveProfile}
              disabled={savingProfile}
              sx={{
                mt: 2,
                bgcolor: "#9F423C",
                "&:hover": { bgcolor: "#803430" },
                textTransform: "none",
              }}
            >
              {savingProfile ? "Saving..." : "Save Profile"}
            </Button>

            <Divider sx={{ my: 3 }} />

            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
              Reset Password
            </Typography>
            <Box
              sx={{
                display: "grid",
                gap: 2,
                gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              }}
            >
              <TextField
                label="New Password"
                name="new_password"
                type="password"
                value={passwordForm.new_password}
                onChange={handlePasswordChange}
                size="small"
                fullWidth
              />
              <TextField
                label="Confirm Password"
                name="confirm_password"
                type="password"
                value={passwordForm.confirm_password}
                onChange={handlePasswordChange}
                size="small"
                fullWidth
              />
            </Box>

            <Button
              variant="outlined"
              startIcon={<LockResetIcon />}
              onClick={handleResetPassword}
              disabled={savingPassword}
              sx={{
                mt: 2,
                borderColor: "#9F423C",
                color: "#9F423C",
                "&:hover": {
                  borderColor: "#803430",
                  backgroundColor: "rgba(159, 66, 60, 0.08)",
                },
                textTransform: "none",
              }}
            >
              {savingPassword ? "Updating Password..." : "Reset Password"}
            </Button>
          </>
        )}
      </Box>

      <Dialog
        open={cropDialogOpen}
        onClose={() => setCropDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogContent>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
            Adjust Profile Picture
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
    </Paper>
  );
}

export default UserProfileSettings;
