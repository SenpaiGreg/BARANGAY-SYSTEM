import React, { useEffect, useState } from "react";
import {
  Paper,
  Card,
  CardContent,
  Typography,
  Box,
  Divider,
  Badge,
  Stack,
} from "@mui/material";

import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import API from "../../api/axiosConfig";

function AdminDashboard() {
  const [stats, setStats] = useState({
    residents: 0,
    households: 0,
    documents: 0,
    requests: 0,
  });
  const [requestUpdates, setRequestUpdates] = useState([]);

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  useEffect(() => {
    const fetchDashboardStats = async () => {
      try {
        const response = await API.get("/stats/summary/");
        if (response.data?.success) {
          setStats((prev) => ({
            ...prev,
            residents: response.data.stats?.residents || 0,
            households: response.data.stats?.households || 0,
          }));
        }
      } catch (error) {
        console.error("Failed to fetch dashboard stats:", error);
      }
    };

    const fetchRequestUpdates = async () => {
      try {
        const response = await API.get("/resident-change-requests/");
        if (response.data?.success) {
          const requests = response.data.requests || [];
          setRequestUpdates(requests);
          const pendingCount = requests.filter(
            (item) => item.status === "pending",
          ).length;
          setStats((prev) => ({ ...prev, requests: pendingCount }));
        }
      } catch (error) {
        console.error("Failed to fetch request updates:", error);
      }
    };

    fetchDashboardStats();
    fetchRequestUpdates();

    const intervalId = setInterval(() => {
      fetchDashboardStats();
      fetchRequestUpdates();
    }, 30000);

    return () => clearInterval(intervalId);
  }, []);

  const cardSx = {
    border: "1px solid #b76e66",
    borderRadius: "12px",
    boxShadow: "none",
    backgroundColor: "#fff",
    height: "100%",
    display: "flex",
    flexDirection: "column",
  };

  const activities = requestUpdates.slice(0, 5).map((item) => ({
    name: `${item.resident?.first_name || "Resident"} ${item.resident?.last_name || ""}`.trim(),
    role: "Resident",
    action: `${item.action.toUpperCase()} request is ${item.status.toUpperCase()}`,
  }));

  const pendingCount = requestUpdates.filter(req => req.status.toLowerCase() === "pending").length;

  const formatDateTime = (value) => {
    if (!value) return "-";
    try {
      return new Date(value).toLocaleString();
    } catch {
      return value;
    }
  };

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
          Welcome, {user.first_name || user.username}!
        </Typography>
      </Box>

      <Stack spacing={4}>
        {/* KPI Cards - Top Row using Modern Native CSS Grid */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, 1fr)",
              md: "repeat(4, 1fr)",
            },
            gap: 3,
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
                  Documents
                </Typography>
                <DescriptionOutlinedIcon sx={{ color: "#333", fontSize: 28 }} />
              </Box>
              <Typography
                variant="h5"
                sx={{ fontWeight: 800, color: "#111", mt: 2 }}
              >
                {stats.documents.toLocaleString()}
              </Typography>
            </CardContent>
          </Card>

          <Card sx={cardSx}>
            <CardContent sx={{ p: 3, flexGrow: 1 }}>
              <Box
                sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}
              >
                <Typography sx={{ color: "#555", fontWeight: 600 }}>
                  Pending Approvals
                </Typography>
                <Badge
                  badgeContent={pendingCount}
                  sx={{
                    "& .MuiBadge-badge": { bgcolor: "#ed6c02", color: "white" },
                  }}
                >
                  <NotificationsNoneOutlinedIcon
                    sx={{ color: "#333", fontSize: 28 }}
                  />
                </Badge>
              </Box>
              <Typography sx={{ color: "#333", fontWeight: 600, mt: 2 }}>
                {pendingCount} waiting
              </Typography>
            </CardContent>
          </Card>
        </Box>

        {/* Main Content Areas - Bottom Row using Modern Native CSS Grid */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "7fr 3fr" },
            gap: { xs: 3, md: 4 },
          }}
        >
          <Paper sx={{ ...cardSx, p: { xs: 3, md: 4 } }}>
            <Typography
              variant="h6"
              sx={{ fontWeight: 800, color: "#111", mb: 3 }}
            >
              Recent Activities
            </Typography>

            <Box>
              {(activities.length > 0
                ? activities
                : [
                  {
                    name: "No activity yet",
                    role: "System",
                    action: "No request updates available",
                  },
                ]
              ).map((activity, index) => (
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

      </Stack>
    </Box>
  );
}

export default AdminDashboard;
