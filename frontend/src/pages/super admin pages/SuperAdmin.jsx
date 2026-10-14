import React, { useState } from "react";
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Container,
  Menu,
  MenuItem,
  Avatar,
  Box,
} from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import SettingsIcon from "@mui/icons-material/Settings";
import LogoutIcon from "@mui/icons-material/Logout";
import { Link, Outlet, useNavigate } from "react-router-dom";

//Import of other Pictures/Files/Pages
import TestLogo from "../../logo/LOGO BARANGAY.png";
import theme from "../../theme/theme";
import { BarangayContext } from "./BarangayContext";
import API from "../../api/axiosConfig";

function SuperAdmin() {
  const [anchorEl, setAnchorEl] = useState(null);
  const navigate = useNavigate();
  const open = Boolean(anchorEl);
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  // Barangay Information State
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
      logo: null, // null means use default
    };
  });

  const updateBarangayInfo = (newInfo) => {
    setBarangayInfo((prev) => {
      const updated = { ...prev, ...newInfo };
      localStorage.setItem("barangayInfo", JSON.stringify(updated));
      return updated;
    });
  };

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
          updateBarangayInfo(response.data.data);
        }
      } catch (error) {
        console.error("Failed to fetch barangay settings from backend", error);
      }
    };
    fetchSettings();
  }, []);

  const handleMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    localStorage.removeItem("user");
    handleMenuClose();
    navigate("/login", { 
      replace: true, 
      state: { message: "Successfully logged out.", type: "success" } 
    });
  };

  const handleSettings = () => {
    navigate("/super-admin/settings");
    handleMenuClose();
  };

  return (
    <BarangayContext.Provider value={{ barangayInfo, updateBarangayInfo }}>
      <>
        {/* Navbar */}
        <ThemeProvider theme={theme}>
          <AppBar position="static" color="primary" elevation={0} sx={{ width: "100%" }}>
            <Toolbar
              sx={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                minHeight: 100,
                px: 4,
                py: 2
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
              >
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

              <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center" }}>
                <Button
                  component={Link}
                  to="/super-admin/dashboard"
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
                  to="/super-admin/resident"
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
                  Resident
                </Button>
                <Button
                  component={Link}
                  to="/super-admin/households"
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
                  to="/super-admin/documents"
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
                  to="/super-admin/request"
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
                <Button
                  component={Link}
                  to="/super-admin/reports"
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
                  Reports
                </Button>
                <Button
                  component={Link}
                  to="/super-admin/accounts"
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
                  Accounts
                </Button>
                <Button
                  component={Link}
                  to="/super-admin/audit-trails"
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
                  Audit Trails
                </Button>
                <Button
                  component={Link}
                  to="/super-admin/archive"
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
                  Archive
                </Button>
                <Button
                  onClick={handleMenuOpen}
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
                    sx={{ width: 40, height: 40, bgcolor: "#fff", color: "#9F423C", fontWeight: 700 }}
                  >
                    {`${user.first_name?.[0] || ""}${user.last_name?.[0] || ""}`.toUpperCase() || "S"}
                  </Avatar>
                </Button>
                <Menu
                  anchorEl={anchorEl}
                  open={open}
                  onClose={handleMenuClose}
                  anchorOrigin={{
                    vertical: "bottom",
                    horizontal: "right",
                  }}
                  transformOrigin={{
                    vertical: "top",
                    horizontal: "right",
                  }}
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
                    <div style={{ width: "100%", display: "flex", alignItems: "center", gap: "10px" }}>
                      <Avatar
                        src={user.profile_picture_url || undefined}
                        sx={{ width: 34, height: 34, bgcolor: "#9F423C", color: "#fff", fontWeight: 700 }}
                      >
                        {`${user.first_name?.[0] || ""}${user.last_name?.[0] || ""}`.toUpperCase() || "S"}
                      </Avatar>
                      <Typography sx={{ fontWeight: 700, fontSize: "1rem" }}>
                        {user.first_name || user.username || "Super Admin"}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: "#666", display: "block", mt: 0.5 }}
                      >
                        Super Admin
                      </Typography>
                    </div>
                  </MenuItem>
                  <MenuItem
                    onClick={handleSettings}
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
              </Box>
            </Toolbar>
          </AppBar>
        </ThemeProvider>
        <main>
          <Outlet />
        </main>
      </>
    </BarangayContext.Provider>
  );
}

export default SuperAdmin;
