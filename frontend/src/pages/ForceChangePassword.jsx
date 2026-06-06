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
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import API from "../api/axiosConfig";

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

  const handleLogout = () => {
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
        const updatedUser = {
          ...user,
          requires_password_change: false,
        };
        localStorage.setItem("user", JSON.stringify(updatedUser));

        setMessageType("success");
        setMessage("Password changed successfully. Redirecting...");

        setTimeout(() => {
          if (user.role === "super_admin") {
            navigate("/super-admin", { replace: true });
          } else {
            navigate("/admin", { replace: true });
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
    <Container maxWidth="sm" sx={{ minHeight: "100vh", display: "flex", alignItems: "center" }}>
      <Paper sx={{ p: 4, width: "100%", border: "2px solid #C85A54", borderRadius: 2 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
          Change Password Required
        </Typography>
        <Typography variant="body2" sx={{ color: "#666", mb: 3 }}>
          For security, you must set a new password before accessing your account.
        </Typography>

        {message && (
          <Alert severity={messageType === "success" ? "success" : messageType === "warning" ? "warning" : "error"} sx={{ mb: 2 }}>
            {message}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <TextField
            label="New Password"
            name="new_password"
            type="password"
            value={form.new_password}
            onChange={handleInputChange}
            fullWidth
          />
          <TextField
            label="Confirm Password"
            name="confirm_password"
            type="password"
            value={form.confirm_password}
            onChange={handleInputChange}
            fullWidth
          />

          <Button
            type="submit"
            variant="contained"
            disabled={loading}
            sx={{ mt: 1, bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" }, textTransform: "none" }}
          >
            {loading ? <CircularProgress size={22} sx={{ color: "white" }} /> : "Change Password"}
          </Button>

          <Button
            type="button"
            variant="outlined"
            onClick={handleLogout}
            sx={{ textTransform: "none", borderColor: "#9F423C", color: "#9F423C" }}
          >
            Logout
          </Button>
        </Box>
      </Paper>
    </Container>
  );
}

export default ForceChangePassword;
