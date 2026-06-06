import React, { useEffect, useState } from "react";
import {
  Paper,
  Card,
  CardContent,
  Typography,
  Box,
  Divider,
  Badge,
} from "@mui/material";

import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import ShowChartOutlinedIcon from "@mui/icons-material/ShowChartOutlined";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import API from "../../api/axiosConfig";

function SuperAdminDashboard() {
  const [stats, setStats] = useState({
    residents: 0,
    households: 0,
    pendingRequests: 0,
  });

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const fName = user.first_name;
  const lName = user.last_name;
  const fullName =
    fName && lName
      ? `${fName} ${lName}`
      : fName || user.username || "Super Admin";

  const cardSx = {
    border: "1px solid #b76e66",
    borderRadius: "12px",
    boxShadow: "none",
    backgroundColor: "#fff",
    height: "100%",
    display: "flex",
    flexDirection: "column",
  };

  const activities = [
    { name: "Amy", role: "Admin", action: "Added new resident" },
    { name: "Amy", role: "Admin", action: "Update resident (Request)" },
    { name: "Christie", role: "Super Admin", action: "Update account" },
    {
      name: "Paolo",
      role: "Super Admin",
      action: "Exported Population Report",
    },
  ];

  useEffect(() => {
    const fetchDashboardStats = async () => {
      try {
        const response = await API.get("/stats/summary/");
        if (response.data?.success) {
          setStats({
            residents: response.data.stats?.residents || 0,
            households: response.data.stats?.households || 0,
            pendingRequests: response.data.stats?.pending_requests || 0,
          });
        }
      } catch (error) {
        console.error("Failed to fetch dashboard stats:", error);
      }
    };

    fetchDashboardStats();

    const intervalId = setInterval(() => {
      fetchDashboardStats();
    }, 30000);

    return () => clearInterval(intervalId);
  }, []);

  return (
    <Box
      sx={{
        width: "100%",
        boxSizing: "border-box",
        px: { xs: 3, sm: 4, md: 6, lg: 8 },
        py: { xs: 4, md: 6 },
        bgcolor: "#f9fafc", // Slightly softer background for premium look, contrasts the white cards better
        minHeight: "100vh",
      }}
    >
      {/* Header Section */}
      <Box sx={{ mb: 5 }}>
        <Typography
          variant="h4"
          sx={{
            fontWeight: 800,
            mb: 1.5,
            color: "#111",
            letterSpacing: "-0.5px",
          }}
        >
          Dashboard
        </Typography>
        <Typography variant="body1" sx={{ color: "#666" }}>
          Welcome, {fullName}!
        </Typography>
      </Box>

      {/* KPI Cards - Top Row using Modern Native CSS Grid */}
      {/* Automatically calculates 4 equal columns on laptop, 2 on tablet, 1 on mobile without flexbox bugs! */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, 1fr)",
            md: "repeat(4, 1fr)",
          },
          gap: 3,
          mb: 4,
        }}
      >
        <Card sx={cardSx}>
          <CardContent sx={{ p: 3, flexGrow: 1 }}>
            <Box
              sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}
            >
              <Typography sx={{ color: "#555", fontWeight: 600 }}>
                Total Residents
              </Typography>
              <PeopleAltOutlinedIcon sx={{ color: "#333", fontSize: 28 }} />
            </Box>
            <Typography
              variant="h5"
              sx={{ fontWeight: 800, color: "#111", mt: 2 }}
            >
              {stats.residents.toLocaleString()}
            </Typography>
          </CardContent>
        </Card>

        <Card sx={cardSx}>
          <CardContent sx={{ p: 3, flexGrow: 1 }}>
            <Box
              sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}
            >
              <Typography sx={{ color: "#555", fontWeight: 600 }}>
                No. of Households
              </Typography>
              <HomeOutlinedIcon sx={{ color: "#333", fontSize: 28 }} />
            </Box>
            <Typography
              variant="h5"
              sx={{ fontWeight: 800, color: "#111", mt: 2 }}
            >
              {stats.households.toLocaleString()}
            </Typography>
          </CardContent>
        </Card>

        <Card sx={cardSx}>
          <CardContent sx={{ p: 3, flexGrow: 1 }}>
            <Box
              sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}
            >
              <Typography sx={{ color: "#555", fontWeight: 600 }}>
                Reports
              </Typography>
              <ShowChartOutlinedIcon sx={{ color: "#333", fontSize: 28 }} />
            </Box>
            {/* Blank spacer box to maintain exact structural height across all boxes */}
            <Box sx={{ mt: 2, height: "32px" }} />
          </CardContent>
        </Card>

        <Card sx={cardSx}>
          <CardContent sx={{ p: 3, flexGrow: 1 }}>
            <Box
              sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}
            >
              <Typography sx={{ color: "#555", fontWeight: 600 }}>
                Requests
              </Typography>
              <Badge
                badgeContent={stats.pendingRequests}
                sx={{
                  "& .MuiBadge-badge": { bgcolor: "#b76e66", color: "white" },
                }}
              >
                <NotificationsNoneOutlinedIcon
                  sx={{ color: "#333", fontSize: 28 }}
                />
              </Badge>
            </Box>
            <Typography sx={{ color: "#333", fontWeight: 600, mt: 2 }}>
              {stats.pendingRequests} new requests
            </Typography>
          </CardContent>
        </Card>
      </Box>

      {/* Main Content Areas - Bottom Row using Modern Native CSS Grid */}
      {/* Uses native 7fr/3fr fractional units to force a perfect 70% / 30% split with absolute mathematical precision */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "7fr 3fr" },
          gap: { xs: 3, md: 4 },
        }}
      >
        {/* Recent Activities */}
        <Paper sx={{ ...cardSx, p: { xs: 3, md: 4 } }}>
          <Typography
            variant="h6"
            sx={{ fontWeight: 800, color: "#111", mb: 3 }}
          >
            Recent Activities
          </Typography>

          <Box>
            {activities.map((activity, index) => (
              <Box key={index}>
                <Box sx={{ py: 2.5 }}>
                  <Typography sx={{ fontWeight: 700, color: "#111", mb: 0.5 }}>
                    {activity.name}{" "}
                    <span style={{ fontWeight: 500, color: "#666" }}>
                      ({activity.role})
                    </span>
                  </Typography>
                  <Typography sx={{ color: "#555" }}>
                    {activity.action}
                  </Typography>
                </Box>
                {index < activities.length - 1 && (
                  <Divider sx={{ borderColor: "#eaeaea" }} />
                )}
              </Box>
            ))}
          </Box>
        </Paper>

        {/* Demographics */}
        <Paper sx={{ ...cardSx, p: { xs: 3, md: 4 } }}>
          <Typography
            variant="h6"
            sx={{ fontWeight: 800, color: "#111", mb: 4 }}
          >
            Demographics
          </Typography>

          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              mb: 3,
              alignItems: "center",
            }}
          >
            <Typography sx={{ color: "#555", fontWeight: 600 }}>
              Senior Citizen
            </Typography>
            <Typography
              sx={{ fontWeight: 800, fontSize: "1.1rem", color: "#111" }}
            >
              1,500
            </Typography>
          </Box>

          <Divider sx={{ mb: 3, borderColor: "#eaeaea" }} />

          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Typography sx={{ color: "#555", fontWeight: 600 }}>PWD</Typography>
            <Typography
              sx={{ fontWeight: 800, fontSize: "1.1rem", color: "#111" }}
            >
              500
            </Typography>
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}

export default SuperAdminDashboard;
