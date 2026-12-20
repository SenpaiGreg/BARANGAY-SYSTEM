import React, { useState, useEffect } from "react";
import {
  TextField,
  Button,
  Typography,
  Box,
  Container,
  Paper,
  InputAdornment,
  IconButton,
  Alert,
  CircularProgress,
} from "@mui/material";
import PersonIcon from "@mui/icons-material/Person";
import LockIcon from "@mui/icons-material/Lock";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { useNavigate } from "react-router-dom";
import { useLocation } from "react-router-dom";
import TestLogo from "../logo/LOGO BARANGAY.png";
import API from "../api/axiosConfig";

const LoginForm = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (location.state?.message) {
      setMessage(location.state.message);
      setMessageType(location.state.type || "success");
      // Clear the state so it doesn't reappear on refresh
      window.history.replaceState({}, document.title);
    } else {
      const notice = sessionStorage.getItem("session_notice");
      if (notice) {
        sessionStorage.removeItem("session_notice");
        setMessage(notice);
        setMessageType("warning");
      }
    }
  }, [location]);

  const [form, setForm] = useState({ username: "", password: "" });
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("error"); // "error" | "success" | "warning"
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({ username: "", password: "" });
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  useEffect(() => {
    if (lockoutSeconds <= 0) return undefined;
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });

    // Clear error message for this field when user starts typing
    if (errors[name]) {
      setErrors({ ...errors, [name]: "" });
    }
  };

  // Validate form inputs
  const validateForm = () => {
    const newErrors = { username: "", password: "" };
    let isValid = true;

    if (!form.username.trim()) {
      newErrors.username = "Username is required";
      isValid = false;
    }

    if (!form.password) {
      newErrors.password = "Password is required";
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate before submission
    if (!validateForm()) {
      setMessageType("warning");
      setMessage("Please fill in all fields correctly");
      return;
    }

    setLoading(true);
    setMessage("");
    setErrors({ username: "", password: "" });

    try {
      const response = await API.post("login/", form);

      if (response.data.success) {
        // Store signed access token and user data
        if (response.data.access_token) {
          localStorage.setItem("access_token", response.data.access_token);
        }
        if (response.data.idle_timeout_seconds) {
          localStorage.setItem("idle_timeout_seconds", String(response.data.idle_timeout_seconds));
        }
        localStorage.setItem("user", JSON.stringify(response.data.user));

        const fName = response.data.user.first_name;
        const lName = response.data.user.last_name;
        const userName = fName && lName ? `${fName} ${lName}` : fName || response.data.user.username;

        setMessageType("success");
        if (response.data.user.requires_password_change) {
          setMessage(
            `Welcome, ${userName}. You need to change your password before continuing.`,
          );
        } else {
          setMessage(
            `Welcome back, ${userName}! Redirecting to your dashboard.`,
          );
        }

        if (response.data.user.requires_password_change) {
          navigate("/change-password", { replace: true });
        } else if (response.data.user.role === "super_admin") {
          navigate("/super-admin", { replace: true });
        } else if (response.data.user.role === "admin") {
          navigate("/admin", { replace: true });
        } else {
          navigate("/login", { replace: true });
        }
      } else {
        setMessageType("error");
        setMessage(response.data.message || "Login failed. Please try again.");
      }
    } catch (error) {
      setMessageType("error");

      if (error.response?.status === 429) {
        const retryAfter = Number(error.response.data?.retry_after || 30);
        setLockoutSeconds(retryAfter);
        setMessageType("warning");
        setMessage(
          error.response.data?.message ||
            `Too many failed login attempts. Please wait ${retryAfter} seconds before trying again.`,
        );
      } else if (error.response?.status === 401) {
        setMessage(
          error.response.data?.message || "Invalid username or password",
        );
      } else if (error.response?.status === 400) {
        const errorMsg =
          error.response.data?.message ||
          error.response.data?.errors?.non_field_errors?.[0];
        setMessage(
          errorMsg || "Invalid input. Please check your credentials.",
        );
      } else if (
        error.code === "ECONNABORTED" ||
        error.message === "timeout of undefined ms exceeded"
      ) {
        setMessage(
          "Request timeout. Please check if the backend server is running on http://localhost:8000",
        );
      } else if (error.message === "Network Error") {
        setMessage(
          "Network error. Please ensure the backend server is running on http://localhost:8000",
        );
      } else {
        setMessage(
          "Connection error. Make sure the backend server is running on http://localhost:8000",
        );
      }
      if (import.meta.env.DEV && ![400, 401, 429].includes(error.response?.status)) {
        console.error("Login error:", error);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container
      maxWidth="sm"
      sx={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        minHeight: "100vh",
        py: 3,
        boxSizing: "border-box",
        backgroundColor: "#fff",
      }}
    >
      <Paper
        elevation={3}
        sx={{
          padding: { xs: "2rem 1.5rem", sm: "2.75rem 2.5rem" },
          borderRadius: "20px",
          border: "1px solid #eadbd7",
          backgroundColor: "#fff",
          boxShadow: "0 18px 50px rgba(91, 43, 48, 0.12)",
          width: "100%",
          maxWidth: "420px",
        }}
      >
        {/* Logo */}
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            mb: 3,
          }}
        >
          <img
            src={TestLogo}
            alt="Barangay Logo"
            style={{
              width: "84px",
              height: "84px",
              borderRadius: "50%",
              objectFit: "cover",
            }}
          />
        </Box>

        {/* Title */}
        <Typography
          variant="h5"
          sx={{
            textAlign: "center",
            fontWeight: 700,
            color: "#1a1a1a",
            mb: 0.5,
          }}
        >
          Barangay Sto. Niño
        </Typography>

        {/* Subtitle */}
        <Typography
          variant="subtitle2"
          sx={{
            textAlign: "center",
            color: "#666",
            mb: 3,
            fontSize: "0.875rem",
          }}
        >
          Profiling and Record Management System
        </Typography>

        {/* Notification Alert (replaces the floating Snackbar) */}
        {message && (
          <Alert
            onClose={() => setMessage("")}
            severity={
              messageType === "success"
                ? "success"
                : messageType === "warning"
                  ? "warning"
                  : "error"
            }
            icon={
              messageType === "success" ? <CheckCircleIcon /> : <ErrorIcon />
            }
            sx={{
              width: "100%",
              boxSizing: "border-box",
              borderRadius: "8px",
              mb: 3, // space before username 
              alignItems: "center",
              fontWeight: 500,
            }}
          >
            {message}
          </Alert>
        )}

        {/* Login Form */}
        <Box component="form" onSubmit={handleSubmit} sx={{ width: "100%" }}>
          {/* Username Field */}
          <Box sx={{ mb: 2.5 }}>
            <Typography
              variant="body2"
              sx={{
                fontWeight: 600,
                color: "#1a1a1a",
                mb: 0.8,
              }}
            >
              Username
            </Typography>
            <TextField
              fullWidth
              name="username"
              value={form.username}
              onChange={handleChange}
              placeholder="Enter your username"
              variant="outlined"
              required
              error={!!errors.username}
              helperText={errors.username}
              disabled={loading}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <PersonIcon sx={{ color: "#C85A54", mr: 1 }} />
                  </InputAdornment>
                ),
              }}
              sx={{
                "& .MuiOutlinedInput-root": {
                  borderRadius: "6px",
                  "& fieldset": {
                    borderColor: errors.username ? "#d32f2f" : "#ddd",
                  },
                  "&:hover fieldset": {
                    borderColor: errors.username ? "#d32f2f" : "#C85A54",
                  },
                  "&.Mui-focused fieldset": {
                    borderColor: errors.username ? "#d32f2f" : "#C85A54",
                  },
                },
                "& .MuiOutlinedInput-input::placeholder": {
                  color: "#999",
                  opacity: 1,
                },
                "& input:-webkit-autofill": {
                  WebkitBoxShadow: "0 0 0 1000px white inset !important",
                  WebkitTextFillColor: "#333 !important",
                  transition: "background-color 5000s ease-in-out 0s",
                },
              }}
            />
          </Box>

          {/* Password Field */}
          <Box sx={{ mb: 3 }}>
            <Typography
              variant="body2"
              sx={{
                fontWeight: 600,
                color: "#1a1a1a",
                mb: 0.8,
              }}
            >
              Password
            </Typography>
            <TextField
              fullWidth
              name="password"
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={handleChange}
              placeholder="Enter your password"
              variant="outlined"
              required
              error={!!errors.password}
              helperText={errors.password}
              disabled={loading}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <LockIcon sx={{ color: "#C85A54", mr: 1 }} />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((visible) => !visible)}
                      onMouseDown={(event) => event.preventDefault()}
                      edge="end"
                    >
                      {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
              sx={{
                "& .MuiOutlinedInput-root": {
                  borderRadius: "6px",
                  "& fieldset": {
                    borderColor: errors.password ? "#d32f2f" : "#ddd",
                  },
                  "&:hover fieldset": {
                    borderColor: errors.password ? "#d32f2f" : "#C85A54",
                  },
                  "&.Mui-focused fieldset": {
                    borderColor: errors.password ? "#d32f2f" : "#C85A54",
                  },
                },
                "& .MuiOutlinedInput-input::placeholder": {
                  color: "#999",
                  opacity: 1,
                },
                "& input:-webkit-autofill": {
                  WebkitBoxShadow: "0 0 0 1000px white inset !important",
                  WebkitTextFillColor: "#333 !important",
                  transition: "background-color 5000s ease-in-out 0s",
                },
              }}
            />
          </Box>

          {/* Login Button */}
          <Button
            fullWidth
            variant="contained"
            type="submit"
            disabled={loading || lockoutSeconds > 0}
            sx={{
              backgroundColor: "#A0474D",
              color: "white",
              fontWeight: 700,
              fontSize: "1rem",
              padding: "0.75rem",
              borderRadius: "6px",
              textTransform: "none",
              transition: "all 0.3s ease",
              position: "relative",
              "&:hover": {
                backgroundColor: loading ? "#cccccc" : "#8B3E43",
                boxShadow: loading
                  ? "none"
                  : "0 4px 12px rgba(160, 71, 77, 0.3)",
              },
              "&:disabled": {
                backgroundColor: "#cccccc",
                color: "white",
              },
            }}
          >
            {loading ? (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <CircularProgress size={20} sx={{ color: "#666" }} />
                Logging in...
              </Box>
            ) : lockoutSeconds > 0 ? (
              `Locked (${lockoutSeconds}s)`
            ) : (
              "Login"
            )}
          </Button>
        </Box>
      </Paper>
    </Container>
  );
};

export default LoginForm;
