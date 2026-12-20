import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  Divider,
  IconButton,
  InputAdornment,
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
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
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

const roundedInputSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: 2,
    bgcolor: "#ffffff",
    "& fieldset": { borderColor: "#dbe2ea" },
    "&:hover fieldset": { borderColor: "#cbd5e1" },
    "&.Mui-focused fieldset": { borderColor: "#9F423C" },
  },
};

function UserProfileSettings({ title = "My Profile" }) {
  const fileInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [profilePassword, setProfilePassword] = useState("");
  const [showProfilePassword, setShowProfilePassword] = useState(false);
  const [showPwFields, setShowPwFields] = useState({
    current: false,
    next: false,
    confirm: false,
  });

  const [accountMeta, setAccountMeta] = useState({
    username: "",
    role: "",
  });

  const [profile, setProfile] = useState({
    first_name: "",
    middle_name: "",
    last_name: "",
    birth_date: "",
    email: "",
    profile_picture_url: "",
  });

  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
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
        setAccountMeta({
          username: user.username || "",
          role: user.role || "",
        });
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
    const timer = setTimeout(() => setSuccessMsg(""), 3500);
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
    if (!profilePassword) {
      setErrorMsg("Enter your current password to save your profile.");
      return;
    }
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
        current_password: profilePassword,
      };

      const response = await API.put("/user/me/update/", payload);

      if (response.data?.success) {
        const localUser = JSON.parse(localStorage.getItem("user") || "{}");
        const updatedUser = {
          ...localUser,
          ...response.data.user,
        };
        localStorage.setItem("user", JSON.stringify(updatedUser));
        setProfilePassword("");
        setShowProfilePassword(false);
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
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
      });

      if (response.data?.success) {
        setPasswordForm({ current_password: "", new_password: "", confirm_password: "" });
        setShowPwFields({ current: false, next: false, confirm: false });
        if (response.data.access_token) localStorage.setItem("access_token", response.data.access_token);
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

  const roleLabel =
    String(accountMeta.role).toLowerCase().includes("super")
      ? "Super Admin"
      : accountMeta.role
      ? "Admin"
      : "";

  const displayName =
    `${profile.first_name || ""} ${profile.last_name || ""}`.trim() ||
    accountMeta.username ||
    "Account Holder";

  const passwordMismatch =
    Boolean(passwordForm.confirm_password) &&
    passwordForm.new_password !== passwordForm.confirm_password;

  return (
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
      {/* Card Header */}
      <Box
        sx={{
          px: { xs: 2.5, sm: 3.5 },
          py: 2.25,
          borderBottom: "1px solid #f1e4e2",
          bgcolor: "#ffffff",
          display: "flex",
          alignItems: "center",
          gap: 1.5,
        }}
      >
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
          <PersonOutlineIcon sx={{ fontSize: 21 }} />
        </Box>
        <Box>
          <Typography sx={{ fontWeight: 800, fontSize: "1.15rem", color: "#000000", lineHeight: 1.25 }}>
            {title}
          </Typography>
          <Typography variant="body2" sx={{ color: "#64748b", fontSize: "0.84rem", mt: 0.2 }}>
            Manage your personal account details, profile photo, and sign-in password.
          </Typography>
        </Box>
      </Box>

      <Box sx={{ p: { xs: 2.5, sm: 3.5 } }}>
        {successMsg && (
          <Alert severity="success" sx={{ mb: 2.5, borderRadius: 2 }}>
            {successMsg}
          </Alert>
        )}

        {errorMsg && (
          <Alert
            severity="error"
            sx={{ mb: 2.5, borderRadius: 2 }}
            onClose={() => setErrorMsg("")}
          >
            {errorMsg}
          </Alert>
        )}

        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 5 }}>
            <CircularProgress sx={{ color: "#9F423C" }} />
          </Box>
        ) : (
          <Stack spacing={3.5}>
            {/* Section 1: Avatar Card + Personal Fields */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", md: "235px 1fr" },
                gap: 3,
                alignItems: "start",
              }}
            >
              {/* Left Avatar Column */}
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
                <Avatar
                  src={profile.profile_picture_url || undefined}
                  sx={{
                    width: 100,
                    height: 100,
                    bgcolor: "#9F423C",
                    fontWeight: 800,
                    fontSize: "1.65rem",
                    border: "2px solid #e2e8f0",
                    boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
                  }}
                >
                  {`${profile.first_name?.[0] || ""}${profile.last_name?.[0] || ""}`.toUpperCase() ||
                    "U"}
                </Avatar>

                <Box sx={{ mt: 0.5 }}>
                  <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", color: "#000000", lineHeight: 1.3 }}>
                    {displayName}
                  </Typography>
                  {accountMeta.username && (
                    <Typography sx={{ fontSize: "0.78rem", color: "#64748b", mt: 0.2 }}>
                      @{accountMeta.username}
                    </Typography>
                  )}
                </Box>

                {roleLabel && (
                  <Chip
                    size="small"
                    label={roleLabel}
                    sx={{
                      fontWeight: 700,
                      fontSize: "0.72rem",
                      bgcolor: "#fff",
                      border: "1px solid #ead8d6",
                      color: "#9F423C",
                    }}
                  />
                )}

                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<CloudUploadIcon />}
                  onClick={handleUploadClick}
                  sx={{
                    mt: 0.75,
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
                  Change Photo
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  style={{ display: "none" }}
                />
              </Box>

              {/* Right Personal Information Fields + Password Authorization */}
              <Stack spacing={2.25}>
                <Box
                  sx={{
                    display: "grid",
                    gap: 2,
                    gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                  }}
                >
                  <Box>
                    <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                      First Name
                    </Typography>
                    <TextField
                      name="first_name"
                      placeholder="First name"
                      value={profile.first_name}
                      onChange={handleProfileChange}
                      size="small"
                      fullWidth
                      sx={roundedInputSx}
                    />
                  </Box>

                  <Box>
                    <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                      Middle Name
                    </Typography>
                    <TextField
                      name="middle_name"
                      placeholder="Middle name (optional)"
                      value={profile.middle_name}
                      onChange={handleProfileChange}
                      size="small"
                      fullWidth
                      sx={roundedInputSx}
                    />
                  </Box>

                  <Box>
                    <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                      Last Name
                    </Typography>
                    <TextField
                      name="last_name"
                      placeholder="Last name"
                      value={profile.last_name}
                      onChange={handleProfileChange}
                      size="small"
                      fullWidth
                      sx={roundedInputSx}
                    />
                  </Box>

                  <Box>
                    <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                      Birthday
                    </Typography>
                    <TextField
                      name="birth_date"
                      type="date"
                      value={profile.birth_date || ""}
                      onChange={handleProfileChange}
                      size="small"
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      sx={roundedInputSx}
                    />
                  </Box>

                  <Box sx={{ gridColumn: { xs: "span 1", sm: "span 2" } }}>
                    <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                      Email Address
                    </Typography>
                    <TextField
                      name="email"
                      type="email"
                      placeholder="name@example.com"
                      value={profile.email}
                      onChange={handleProfileChange}
                      size="small"
                      fullWidth
                      sx={roundedInputSx}
                    />
                  </Box>
                </Box>

                {/* Save Profile Authorization Box */}
                <Box
                  sx={{
                    bgcolor: "#fbf7f6",
                    border: "1px solid #ead8d6",
                    borderRadius: 2.5,
                    p: 2,
                    display: "flex",
                    flexDirection: { xs: "column", sm: "row" },
                    alignItems: { xs: "stretch", sm: "flex-end" },
                    justifyContent: "space-between",
                    gap: 2,
                  }}
                >
                  <Box sx={{ flex: 1 }}>
                    <Typography sx={{ fontSize: "0.84rem", fontWeight: 700, color: "#000000", mb: 0.25 }}>
                      Confirm Current Password to Save <Box component="span" sx={{ color: "#dc2626" }}>*</Box>
                    </Typography>
                    <Typography sx={{ fontSize: "0.76rem", color: "#64748b", mb: 1 }}>
                      Required to authorize profile details or photo updates.
                    </Typography>
                    <TextField
                      type={showProfilePassword ? "text" : "password"}
                      placeholder="Enter your current password"
                      value={profilePassword}
                      onChange={(event) => setProfilePassword(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && profilePassword && !savingProfile) {
                          handleSaveProfile();
                        }
                      }}
                      size="small"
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
                              onClick={() => setShowProfilePassword((prev) => !prev)}
                              tabIndex={-1}
                              sx={{ color: "#64748b" }}
                            >
                              {showProfilePassword ? (
                                <VisibilityOffIcon fontSize="small" />
                              ) : (
                                <VisibilityIcon fontSize="small" />
                              )}
                            </IconButton>
                          </InputAdornment>
                        ),
                      }}
                      sx={roundedInputSx}
                    />
                  </Box>

                  <Button
                    variant="contained"
                    startIcon={<SaveIcon />}
                    onClick={handleSaveProfile}
                    disabled={savingProfile || !profilePassword}
                    sx={{
                      minHeight: 40,
                      px: 3,
                      borderRadius: 2,
                      fontWeight: 600,
                      boxShadow: "none",
                      bgcolor: "#9F423C",
                      "&:hover": { bgcolor: "#803430" },
                      textTransform: "none",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {savingProfile ? "Saving..." : "Save Profile"}
                  </Button>
                </Box>
              </Stack>
            </Box>

            <Divider sx={{ borderColor: "#f1e4e2" }} />

            {/* Section 2: Change / Reset Password */}
            <Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 2 }}>
                <Box
                  sx={{
                    width: 34,
                    height: 34,
                    borderRadius: 1.75,
                    bgcolor: "#f8fafc",
                    border: "1px solid #f1f5f9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#9F423C",
                    flexShrink: 0,
                  }}
                >
                  <LockResetIcon sx={{ fontSize: 19 }} />
                </Box>
                <Box>
                  <Typography sx={{ fontWeight: 800, fontSize: "1rem", color: "#000000", lineHeight: 1.25 }}>
                    Reset Password
                  </Typography>
                  <Typography sx={{ fontSize: "0.8rem", color: "#64748b" }}>
                    Use at least 6 characters. Updating your password refreshes your active session automatically.
                  </Typography>
                </Box>
              </Box>

              <Box
                sx={{
                  display: "grid",
                  gap: 2,
                  gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr" },
                  alignItems: "start",
                }}
              >
                <Box>
                  <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                    Current Password <Box component="span" sx={{ color: "#dc2626" }}>*</Box>
                  </Typography>
                  <TextField
                    name="current_password"
                    placeholder="Current password"
                    type={showPwFields.current ? "text" : "password"}
                    value={passwordForm.current_password}
                    onChange={handlePasswordChange}
                    size="small"
                    fullWidth
                    autoComplete="current-password"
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
                            onClick={() =>
                              setShowPwFields((prev) => ({ ...prev, current: !prev.current }))
                            }
                            tabIndex={-1}
                            sx={{ color: "#64748b" }}
                          >
                            {showPwFields.current ? (
                              <VisibilityOffIcon fontSize="small" />
                            ) : (
                              <VisibilityIcon fontSize="small" />
                            )}
                          </IconButton>
                        </InputAdornment>
                      ),
                    }}
                    sx={roundedInputSx}
                  />
                </Box>

                <Box>
                  <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                    New Password <Box component="span" sx={{ color: "#dc2626" }}>*</Box>
                  </Typography>
                  <TextField
                    name="new_password"
                    placeholder="At least 6 characters"
                    type={showPwFields.next ? "text" : "password"}
                    value={passwordForm.new_password}
                    onChange={handlePasswordChange}
                    size="small"
                    fullWidth
                    autoComplete="new-password"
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
                            onClick={() =>
                              setShowPwFields((prev) => ({ ...prev, next: !prev.next }))
                            }
                            tabIndex={-1}
                            sx={{ color: "#64748b" }}
                          >
                            {showPwFields.next ? (
                              <VisibilityOffIcon fontSize="small" />
                            ) : (
                              <VisibilityIcon fontSize="small" />
                            )}
                          </IconButton>
                        </InputAdornment>
                      ),
                    }}
                    sx={roundedInputSx}
                  />
                </Box>

                <Box>
                  <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                    Confirm New Password <Box component="span" sx={{ color: "#dc2626" }}>*</Box>
                  </Typography>
                  <TextField
                    name="confirm_password"
                    placeholder="Re-enter new password"
                    type={showPwFields.confirm ? "text" : "password"}
                    value={passwordForm.confirm_password}
                    onChange={handlePasswordChange}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        !savingPassword &&
                        passwordForm.current_password &&
                        passwordForm.new_password &&
                        passwordForm.confirm_password
                      ) {
                        handleResetPassword();
                      }
                    }}
                    error={passwordMismatch}
                    helperText={passwordMismatch ? "Passwords do not match." : ""}
                    size="small"
                    fullWidth
                    autoComplete="new-password"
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
                            onClick={() =>
                              setShowPwFields((prev) => ({ ...prev, confirm: !prev.confirm }))
                            }
                            tabIndex={-1}
                            sx={{ color: "#64748b" }}
                          >
                            {showPwFields.confirm ? (
                              <VisibilityOffIcon fontSize="small" />
                            ) : (
                              <VisibilityIcon fontSize="small" />
                            )}
                          </IconButton>
                        </InputAdornment>
                      ),
                    }}
                    sx={roundedInputSx}
                  />
                </Box>
              </Box>

              <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
                <Button
                  variant="outlined"
                  startIcon={<LockResetIcon />}
                  onClick={handleResetPassword}
                  disabled={
                    savingPassword ||
                    !passwordForm.current_password ||
                    !passwordForm.new_password ||
                    !passwordForm.confirm_password
                  }
                  sx={{
                    borderRadius: 2,
                    fontWeight: 600,
                    px: 2.75,
                    minHeight: 40,
                    borderColor: "#9F423C",
                    color: "#9F423C",
                    "&:hover": {
                      borderColor: "#803430",
                      backgroundColor: "rgba(159, 66, 60, 0.06)",
                    },
                    textTransform: "none",
                  }}
                >
                  {savingPassword ? "Updating Password..." : "Reset Password"}
                </Button>
              </Box>
            </Box>
          </Stack>
        )}
      </Box>

      <Dialog
        open={cropDialogOpen}
        onClose={() => setCropDialogOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogContent sx={{ p: 3 }}>
          <Typography sx={{ fontWeight: 800, fontSize: "1.05rem", color: "#000000", mb: 1.5 }}>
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
    </Paper>
  );
}

export default UserProfileSettings;
