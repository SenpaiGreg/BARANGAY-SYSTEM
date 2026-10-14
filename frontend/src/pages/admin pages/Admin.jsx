import React, { useState } from "react";
import { useNavigate, Outlet, Link } from "react-router-dom";
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Menu,
  MenuItem,
  Avatar,
  Box,
  Alert,
} from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import LogoutIcon from "@mui/icons-material/Logout";
import SettingsIcon from "@mui/icons-material/Settings";
import TestLogo from "../../logo/LOGO BARANGAY.png";
import theme from "../../theme/theme";
import API from "../../api/axiosConfig";

function Admin() {
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState(null);

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const [barangayInfo, setBarangayInfo] = useState(() => {
    const savedInfo = localStorage.getItem("barangayInfo");
    if (savedInfo) {
      try {
        return JSON.parse(savedInfo);
      } catch (e) {
        console.error("Failed to parse saved barangay info", e);
      }
    }
    return {
      name: "LOGO BARANGAY",
      description: "Profiling and Record Management System",
      email: "barangaystonino@example.com",
      phone: "+63 2 1234 5678",
      logo: null,
    };
  });

  // Also listen to storage changes in case Super Admin changes it in another tab
  React.useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === "barangayInfo" && e.newValue) {
        setBarangayInfo(JSON.parse(e.newValue));
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  // Fetch settings from API on load
  React.useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await API.get("/settings/barangay/");
        if (response.data?.success) {
          const newInfo = response.data.data;
          setBarangayInfo(newInfo);
          localStorage.setItem("barangayInfo", JSON.stringify(newInfo));
        }
      } catch (error) {
        console.error("Failed to fetch barangay settings from backend", error);
      }
    };
    fetchSettings();
  }, []);

  const handleProfileMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    localStorage.removeItem("user");
    setAnchorEl(null);
    navigate("/login", {
      replace: true,
      state: {
        message: "Successfully logged out.",
        type: "success",
      },
    });
  };

  const handleManageSettings = () => {
    setAnchorEl(null);
    navigate("/admin/settings");
  };

  return (
    <ThemeProvider theme={theme}>
      {/* Navbar */}
      <AppBar position="static" color="primary" elevation={0} sx={{ minWidth: "max-content", width: "100%" }}>
        <Toolbar
          sx={{
            display: "flex",
            justifyContent: "space-between",
            minHeight: 100,
            px: 4,
          }}
        >
          {/* Logo and Title */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <img
              src={barangayInfo.logo || TestLogo}
              alt="Logo"
              style={{
                width: "3rem",
                height: "3rem",
                borderRadius: "50%",
                padding: 0,
                flexShrink: 0,
              }}
            />
            <div style={{ maxWidth: "90%" }}>
              <Typography variant="h9">
                <span
                  style={{
                    fontWeight: 700,
                    color: "white",
                    margin: "0",
                    lineHeight: "1.1",
                    whiteSpace: "nowrap",
                  }}
                >
                  {barangayInfo.name}
                </span>

                <br />

                <span
                  style={{
                    display: "block",
                    fontSize: "0.7em",
                    lineHeight: "1",
                    whiteSpace: "nowrap",
                  }}
                >
                  {barangayInfo.description}
                </span>
              </Typography>
            </div>
          </div>

          {/* Navigation Buttons */}
          <div style={{ display: "flex" }}>
            <Button
              component={Link}
              to="/admin"
              sx={{
                color: "white",
                width: "8rem",
                margin: "1rem 0",
                fontWeight: "600",
                textTransform: "none",
                textDecoration: "none",
                "&:hover": { backgroundColor: "#e5cbcb", color: "black" },
                "&:focus": {
                  backgroundColor: "#ffffffde",
                  color: "black",
                  borderColor: "#e5cbcb",
                  outline: "none",
                },
                borderRadius: "0",
              }}
            >
              Dashboard
            </Button>
            <Button
              component={Link}
              to="/admin/resident"
              sx={{
                color: "white",
                width: "8rem",
                margin: "1rem 0",
                fontWeight: "600",
                textTransform: "none",
                textDecoration: "none",
                "&:hover": { backgroundColor: "#e5cbcb", color: "black" },
                "&:focus": {
                  backgroundColor: "#ffffffde",
                  color: "black",
                  borderColor: "#e5cbcb",
                  outline: "none",
                },
                borderRadius: "0",
              }}
            >
              Residents
            </Button>
            <Button
              component={Link}
              to="/admin/households"
              sx={{
                color: "white",
                width: "8rem",
                margin: "1rem 0",
                fontWeight: "600",
                textTransform: "none",
                textDecoration: "none",
                "&:hover": { backgroundColor: "#e5cbcb", color: "black" },
                "&:focus": {
                  backgroundColor: "#ffffffde",
                  color: "black",
                  borderColor: "#e5cbcb",
                  outline: "none",
                },
                borderRadius: "0",
              }}
            >
              Households
            </Button>
            <Button
              component={Link}
              to="/admin/documents"
              sx={{
                color: "white",
                width: "8rem",
                margin: "1rem 0",
                fontWeight: "600",
                textTransform: "none",
                textDecoration: "none",
                "&:hover": { backgroundColor: "#e5cbcb", color: "black" },
                "&:focus": {
                  backgroundColor: "#ffffffde",
                  color: "black",
                  borderColor: "#e5cbcb",
                  outline: "none",
                },
                borderRadius: "0",
              }}
            >
              Documents
            </Button>
            <Button
              component={Link}
              to="/admin/request"
              sx={{
                color: "white",
                width: "8rem",
                margin: "1rem 0",
                fontWeight: "600",
                textTransform: "none",
                textDecoration: "none",
                "&:hover": { backgroundColor: "#e5cbcb", color: "black" },
                "&:focus": {
                  backgroundColor: "#ffffffde",
                  color: "black",
                  borderColor: "#e5cbcb",
                  outline: "none",
                },
                borderRadius: "0",
              }}
            >
              Request
            </Button>

            {/* Profile Menu */}
            <Button
              onClick={handleProfileMenuOpen}
              sx={{
                width: "5rem",
                textTransform: "none",
                "&:focus": { outline: "none" },
                borderRadius: "0",
                padding: 0,
              }}
            >
              <Avatar
                src={user.profile_picture_url || undefined}
                sx={{
                  width: 40,
                  height: 40,
                  bgcolor: "#fff",
                  color: "#9F423C",
                  fontWeight: 700,
                }}
              >
                {`${user.first_name?.[0] || ""}${user.last_name?.[0] || ""}`.toUpperCase() ||
                  "A"}
              </Avatar>
            </Button>
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={handleMenuClose}
              anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
              transformOrigin={{ vertical: "top", horizontal: "right" }}
              PaperProps={{
                sx: {
                  backgroundColor: "#f5f5f5",
                  borderRadius: "8px",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                },
              }}
            >
              <MenuItem
                disabled
                sx={{
                  textAlign: "center",
                  py: 1.5,
                  borderBottom: "1px solid #ddd",
                }}
              >
                <div
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                  }}
                >
                  <Avatar
                    src={user.profile_picture_url || undefined}
                    sx={{
                      width: 34,
                      height: 34,
                      bgcolor: "#9F423C",
                      color: "#fff",
                      fontWeight: 700,
                    }}
                  >
                    {`${user.first_name?.[0] || ""}${user.last_name?.[0] || ""}`.toUpperCase() ||
                      "A"}
                  </Avatar>
                  <Typography sx={{ fontWeight: 700, fontSize: "1rem" }}>
                    {user.first_name || user.username}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ color: "#666", display: "block", mt: 0.5 }}
                  >
                    Admin
                  </Typography>
                </div>
              </MenuItem>
              <MenuItem
                onClick={handleManageSettings}
                sx={{
                  py: 1.2,
                  px: 2,
                  "&:hover": { backgroundColor: "#e8e8e8" },
                }}
              >
                <SettingsIcon sx={{ mr: 1.5, color: "#666" }} />
                <Typography>Manage Settings</Typography>
              </MenuItem>
              <MenuItem
                onClick={handleLogout}
                sx={{
                  py: 1.2,
                  px: 2,
                  color: "#C85A54",
                  "&:hover": { backgroundColor: "#ffe0e0" },
                }}
              >
                <LogoutIcon sx={{ mr: 1.5 }} />
                <Typography>Logout</Typography>
              </MenuItem>
            </Menu>
          </div>
        </Toolbar>
      </AppBar>

      {/* Page Content */}
      <main>
        <Outlet />
      </main>
    </ThemeProvider>
  );
}

export default Admin;
