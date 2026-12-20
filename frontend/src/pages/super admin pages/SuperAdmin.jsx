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
  Alert,
} from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import SettingsIcon from "@mui/icons-material/Settings";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import { Link, Outlet, useNavigate, useLocation } from "react-router-dom";

//Import of other Pictures/Files/Pages
import TestLogo from "../../logo/LOGO BARANGAY.png";
import theme from "../../theme/theme";
import { BarangayContext } from "./BarangayContext";
import API from "../../api/axiosConfig";

function SuperAdmin() {
  const [anchorEl, setAnchorEl] = useState(null);
  const [navigationAnchor, setNavigationAnchor] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();
  const open = Boolean(anchorEl);
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const navigationItems = [
    ["Dashboard", "/super-admin/dashboard"],
    ["Resident", "/super-admin/resident"],
    ["Households", "/super-admin/households"],
    ["Documents", "/super-admin/documents"],
    ["Request", "/super-admin/request"],
    ["Reports", "/super-admin/reports"],
    ["Accounts", "/super-admin/accounts"],
    ["Audit Trails", "/super-admin/audit-trails"],
    ["Archive", "/super-admin/archive"],
  ];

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

  const handleLogout = React.useCallback(async (reason = "User signed out", customMessage = "Successfully logged out.", type = "success") => {
    const reasonText = typeof reason === "string" ? reason : "User signed out";
    const msgText = typeof customMessage === "string" ? customMessage : "Successfully logged out.";
    handleMenuClose();
    try {
      await API.post("/logout/", { reason: reasonText });
    } catch {
      // Ignore logout network error
    }
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");
    navigate("/login", {
      replace: true,
      state: { message: msgText, type: typeof type === "string" ? type : "success" },
    });
  }, [navigate]);

  // Keep the token current while the user interacts; expire only after inactivity.
  React.useEffect(() => {
    const idleTimeoutMs = (Number(localStorage.getItem("idle_timeout_seconds")) || 900) * 1000;
    let lastActivity = Date.now();
    let lastRefresh = Date.now();
    let refreshPending = false;

    const refreshIfActive = (now) => {
      if (refreshPending || now - lastRefresh < 60 * 1000 || now - lastActivity >= idleTimeoutMs) return;
      refreshPending = true;
      API.post("/token/refresh/")
        .then(() => { lastRefresh = Date.now(); })
        .catch(() => {})
        .finally(() => { refreshPending = false; });
    };

    const recordActivity = () => {
      const now = Date.now();
      if (now - lastActivity >= idleTimeoutMs) return;
      lastActivity = now;
      refreshIfActive(lastActivity);
    };

    const events = ["mousemove", "mousedown", "click", "keydown", "input", "scroll", "touchstart"];
    events.forEach((evt) => window.addEventListener(evt, recordActivity, { passive: true }));

    const interval = setInterval(() => {
      const now = Date.now();
      if (now - lastActivity >= idleTimeoutMs) {
        clearInterval(interval);
        handleLogout(
          "Auto-logout due to terminal inactivity",
          "Your session expired due to inactivity. Please log in again.",
          "warning",
        );
      } else if (now - lastActivity < 60 * 1000) {
        refreshIfActive(now);
      }
    }, 15000);

    return () => {
      clearInterval(interval);
      events.forEach((evt) => window.removeEventListener(evt, recordActivity));
    };
  }, [handleLogout]);

  const handleSettings = () => {
    navigate("/super-admin/settings");
    handleMenuClose();
  };

  return (
    <BarangayContext.Provider value={{ barangayInfo, updateBarangayInfo }}>
      <>
        {/* Navbar */}
        <ThemeProvider theme={theme}>
          {location.state?.passwordChanged && <Alert severity="success" onClose={() => navigate(location.pathname, { replace: true, state: null })}>Your password has been changed successfully. You are now signed in.</Alert>}
          <AppBar position="static" color="primary" elevation={0} sx={{ width: "100%" }}>
            <Toolbar
              sx={{
                display: "flex",
                justifyContent: "flex-start",
                flexWrap: "wrap",
                minHeight: 100,
                px: { xs: 2, lg: 4 },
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

              <Box component="nav" aria-label="Super Admin navigation" sx={{ display: "none", alignItems: "center", ml: "auto", "@media (min-width: 1550px)": { display: "flex" } }}>
                {navigationItems.map(([label, path]) => (
                  <Button
                    key={path}
                    component={Link}
                    to={path}
                    aria-current={location.pathname === path ? "page" : undefined}
                    sx={{
                      color: "white",
                      minWidth: "8rem",
                      my: 1,
                      fontWeight: 600,
                      textTransform: "none",
                      borderRadius: 0,
                      "&:hover": { backgroundColor: "#e5cbcb", color: "black" },
                      "&:focus-visible": { outline: "2px solid white", outlineOffset: -2 },
                    }}
                  >
                    {label}
                  </Button>
                ))}
              </Box>
              <Box sx={{ display: "flex", alignItems: "center", ml: "auto", "@media (min-width: 1550px)": { ml: 0 } }}>
                <Button
                  onClick={(event) => setNavigationAnchor(event.currentTarget)}
                  startIcon={<MenuIcon />}
                  aria-label="Open navigation menu"
                  aria-controls={navigationAnchor ? "super-admin-navigation-menu" : undefined}
                  aria-expanded={Boolean(navigationAnchor)}
                  aria-haspopup="menu"
                  sx={{ display: "inline-flex", "@media (min-width: 1550px)": { display: "none" }, color: "white", textTransform: "none", mr: 1 }}
                >
                  Menu
                </Button>
                <Menu
                  id="super-admin-navigation-menu"
                  anchorEl={navigationAnchor}
                  open={Boolean(navigationAnchor)}
                  onClose={() => setNavigationAnchor(null)}
                  slotProps={{ paper: { sx: { maxHeight: "min(70vh, 500px)", minWidth: 200 } } }}
                >
                  {navigationItems.map(([label, path]) => (
                    <MenuItem
                      key={path}
                      component={Link}
                      to={path}
                      selected={location.pathname === path}
                      aria-current={location.pathname === path ? "page" : undefined}
                      onClick={() => setNavigationAnchor(null)}
                    >
                      {label}
                    </MenuItem>
                  ))}
                </Menu>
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
                      backgroundColor: "#ffffff",
                      borderRadius: "10px",
                      boxShadow: "0 6px 20px rgba(0,0,0,0.14)",
                      minWidth: 220,
                    },
                  }}
                >
                  <Box
                    sx={{
                      px: 2,
                      py: 1.5,
                      borderBottom: "1px solid #e5e7eb",
                      display: "flex",
                      alignItems: "center",
                      gap: 1.5,
                    }}
                  >
                    <Avatar
                      src={user.profile_picture_url || undefined}
                      sx={{
                        width: 42,
                        height: 42,
                        bgcolor: "#9F423C",
                        color: "#fff",
                        fontWeight: 700,
                        border: "1px solid #e5e7eb",
                        flexShrink: 0,
                      }}
                    >
                      {`${user.first_name?.[0] || ""}${user.last_name?.[0] || ""}`.toUpperCase() || "S"}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography
                        sx={{
                          fontWeight: 700,
                          fontSize: "0.95rem",
                          color: "#000000",
                          lineHeight: 1.25,
                        }}
                        noWrap
                      >
                        {`${user.first_name || ""} ${user.last_name || ""}`.trim() || user.username || "Super Admin"}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: "#555555", fontWeight: 500, display: "block", mt: 0.2 }}
                      >
                        Super Admin
                      </Typography>
                    </Box>
                  </Box>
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
