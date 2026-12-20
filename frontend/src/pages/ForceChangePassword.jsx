import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Paper,
  TextField,
  Typography,
  InputAdornment,
  IconButton,
} from "@mui/material";
import LockIcon from "@mui/icons-material/Lock";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { useNavigate } from "react-router-dom";
import API from "../api/axiosConfig";
import TestLogo from "../logo/LOGO BARANGAY.png";

function ForceChangePassword() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "null");

  const [form, setForm] = useState({
    new_password: "",
    confirm_password: "",
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("error");
  const [showPasswords, setShowPasswords] = useState(false);

  if (!user) {
    return null;
  }

  if (!user.requires_password_change) {
    if (user.role === "super_admin") {
      navigate("/super-admin", { replace: true });
    } else if (user.role === "admin") {
      navigate("/admin", { replace: true });
    } else {
      navigate("/login", { replace: true });
    }
    return null;
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleLogout = async () => {
    try {
      await API.post("/logout/", { reason: "Signed out during first-login password change" });
    } catch {
      // Ignore logout network error
    }
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");
    navigate("/login", {
      replace: true,
      state: { message: "Successfully logged out.", type: "success" },
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.new_password.trim() || !form.confirm_password.trim()) {
      setMessageType("warning");
      setMessage("Please fill in both password fields.");
      return;
    }

    if (form.new_password.length < 6) {
      setMessageType("warning");
      setMessage("New password must be at least 6 characters.");
      return;
    }

    if (form.new_password !== form.confirm_password) {
      setMessageType("warning");
      setMessage("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const response = await API.post("/user/me/reset-password/", {
        new_password: form.new_password,
      });

      if (response.data?.success) {
        if (response.data.access_token) {
          localStorage.setItem("access_token", response.data.access_token);
        }
        const updatedUser = {
          ...user,
          requires_password_change: false,
        };
        localStorage.setItem("user", JSON.stringify(updatedUser));

        setMessageType("success");
        setMessage("Your password has been changed. Signing you in...");

        setTimeout(() => {
          if (user.role === "super_admin") {
            navigate("/super-admin", { replace: true, state: { passwordChanged: true } });
          } else {
            navigate("/admin", { replace: true, state: { passwordChanged: true } });
          }
        }, 1200);
      } else {
        setMessageType("error");
        setMessage(response.data?.message || "Failed to change password.");
      }
    } catch (error) {
      setMessageType("error");
      setMessage(error.response?.data?.message || "Failed to change password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ minHeight: "100vh", display: "flex", alignItems: "center", py: 3, boxSizing: "border-box", bgcolor: "#fff" }}>
      <Paper elevation={3} sx={{ p: { xs: 3, sm: 5 }, width: "100%", maxWidth: 420, mx: "auto", bgcolor: "#fff", border: "1px solid #eadbd7", borderRadius: "20px", boxShadow: "0 18px 50px rgba(91, 43, 48, 0.12)" }}>
        <Box sx={{ textAlign: "center", mb: 2 }}>
          <img src={TestLogo} alt="Barangay Sto. Niño logo" style={{ width: 84, height: 84, borderRadius: "50%", objectFit: "cover" }} />
        </Box>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 1, textAlign: "center" }}>
          Set Your New Password
        </Typography>
        <Typography variant="body2" sx={{ color: "#666", mb: 3, textAlign: "center" }}>
          Welcome, {user.first_name || user.username}. Please create a new password to finish signing in to your account.
        </Typography>

        {message && (
          <Alert severity={messageType === "success" ? "success" : messageType === "warning" ? "warning" : "error"} sx={{ mb: 2 }}>
            {message}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
          <TextField
            label="New Password"
            name="new_password"
            type={showPasswords ? "text" : "password"}
            value={form.new_password}
            onChange={handleInputChange}
            fullWidth
            disabled={loading}
            autoComplete="new-password"
            InputProps={{ startAdornment: <InputAdornment position="start"><LockIcon sx={{ color: "#C85A54" }} /></InputAdornment>, endAdornment: <InputAdornment position="end"><IconButton aria-label={showPasswords ? "Hide passwords" : "Show passwords"} onClick={() => setShowPasswords((shown) => !shown)} edge="end">{showPasswords ? <VisibilityOffIcon /> : <VisibilityIcon />}</IconButton></InputAdornment> }}
          />
          <TextField
            label="Confirm Password"
            name="confirm_password"
            type={showPasswords ? "text" : "password"}
            value={form.confirm_password}
            onChange={handleInputChange}
            fullWidth
            disabled={loading}
            autoComplete="new-password"
            InputProps={{ startAdornment: <InputAdornment position="start"><LockIcon sx={{ color: "#C85A54" }} /></InputAdornment> }}
          />

          <Button
            type="submit"
            variant="contained"
            disabled={loading}
            sx={{ mt: 1, py: 1.4, bgcolor: "#A0474D", "&:hover": { bgcolor: "#8B3E43" }, textTransform: "none", fontWeight: 700, borderRadius: "6px" }}
          >
            {loading ? <CircularProgress size={22} sx={{ color: "white" }} /> : "Save Password and Continue"}
          </Button>

          <Button
            type="button"
            variant="outlined"
            onClick={handleLogout}
            sx={{ textTransform: "none", borderColor: "#9F423C", color: "#9F423C" }}
          >
            Back to Login
          </Button>
        </Box>
      </Paper>
    </Container>
  );
}

export default ForceChangePassword;
