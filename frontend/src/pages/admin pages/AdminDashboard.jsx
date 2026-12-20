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
  LinearProgress,
  IconButton,
} from "@mui/material";
import { useNavigate } from "react-router-dom";

import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import Groups2OutlinedIcon from "@mui/icons-material/Groups2Outlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import API from "../../api/axiosConfig";

const formatTimeAgo = (dateString) => {
  if (!dateString) return "";
  const now = new Date();
  const date = new Date(dateString);
  const diffInSeconds = Math.floor((now - date) / 1000);

  if (diffInSeconds < 60) return "Just now";
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes === 1) return "1 min ago";
  if (diffInMinutes < 60) return `${diffInMinutes} mins ago`;

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours === 1) return "1 hr ago";
  if (diffInHours < 24) return `${diffInHours} hrs ago`;

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays === 1) return "Yesterday";
  if (diffInDays < 30) return `${diffInDays} days ago`;

  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInMonths === 1) return "1 month ago";
  if (diffInMonths < 12) return `${diffInMonths} months ago`;

  return `${Math.floor(diffInMonths / 12)} years ago`;
};

function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    residents: 0,
    households: 0,
    averageHouseholdMembers: 0,
    documents: 0,
    requests: 0,
    demographics: {
      on_school: 0,
      out_of_school: 0,
      senior: 0,
      pwd: 0,
      solo_parent: 0,
      housewife: 0,
      indigent: 0,
    },
    recent_activities: [],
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
            documents: response.data.stats?.documents || 0,
            households: response.data.stats?.households || 0,
            averageHouseholdMembers: response.data.stats?.average_household_members ?? 0,
            demographics: response.data.stats?.demographics || {
              on_school: 0,
              out_of_school: 0,
              senior: 0,
              pwd: 0,
              solo_parent: 0,
              housewife: 0,
              indigent: 0,
            },
            recent_activities: response.data.stats?.recent_activities || [],
          }));
        }
      } catch (error) {
        console.error("Failed to fetch dashboard stats:", error);
      }
    };

    const fetchRequestUpdates = async () => {
      try {
        const [residentResponse, householdResponse] = await Promise.all([
          API.get("/resident-change-requests/"),
          API.get("/household-change-requests/"),
        ]);
        if (residentResponse.data?.success && householdResponse.data?.success) {
          const requests = [
            ...(residentResponse.data.requests || []),
            ...(householdResponse.data.requests || []),
          ];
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
    boxSizing: "border-box",
    border: "1px solid #b76e66",
    borderRadius: "12px",
    boxShadow: "none",
    backgroundColor: "#fff",
    height: "100%",
    display: "flex",
    flexDirection: "column",
  };

  const activities = stats.recent_activities || [];

  const pendingCount = requestUpdates.filter(req => req.status.toLowerCase() === "pending").length;


  return (
    <Box
      sx={{
        width: "100%",
        boxSizing: "border-box",
        px: { xs: 3, sm: 4, md: 5 },
        py: { xs: 3, md: 4 },
        bgcolor: "#f9fafc", // Slightly softer background for premium look, contrasts the white cards better
        minHeight: "100vh",
      }}
    >
      {/* Header Section */}
      <Box sx={{ mb: 4 }}>
        <Typography
          variant="h4"
          sx={{
            fontWeight: "bold",
            mb: 1,
          }}
        >
          Dashboard
        </Typography>
        <Typography variant="body1" sx={{ color: "#222", fontWeight: 700 }}>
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
              md: "repeat(2, minmax(0, 1fr))",
              lg: "repeat(5, minmax(0, 1fr))",
            },
            gap: 3,
          }}
        >
          <Card sx={cardSx}>
            <CardContent sx={{ p: 3, flexGrow: 1 }}>
              <Box
                sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}
              >
                <Typography sx={{ color: "#222", fontWeight: 700 }}>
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
                <Typography sx={{ color: "#222", fontWeight: 700 }}>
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
            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
              <Typography sx={{ color: "#222", fontWeight: 700 }}>
                Avg. Members per Household
              </Typography>
              <Groups2OutlinedIcon sx={{ color: "#333", fontSize: 28, flexShrink: 0 }} />
            </Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: "#111", mt: 2 }}>
              {Number(stats.averageHouseholdMembers || 0).toFixed(1)}
            </Typography>
          </CardContent>
        </Card>

          <Card sx={cardSx}>
            <CardContent sx={{ p: 3, flexGrow: 1 }}>
              <Box
                sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}
              >
                <Typography sx={{ color: "#222", fontWeight: 700 }}>
                  Issued Documents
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
                <Typography sx={{ color: "#222", fontWeight: 700 }}>
                  My Pending Requests
                </Typography>
                <IconButton aria-label="View my requests" onClick={() => navigate("/admin/request")} sx={{ p: 0.5 }}>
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
                </IconButton>
              </Box>
              <Typography
                variant="h5"
                sx={{ fontWeight: 800, color: "#111", mt: 2 }}
              >
                {pendingCount}
              </Typography>
            </CardContent>
          </Card>
        </Box>

        {/* Main Content Areas - Bottom Row using Modern Native CSS Grid */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1.5fr) minmax(320px, 1fr)" },
            gap: { xs: 3, md: 4 },
            mb: { xs: 3, md: 4 },
          }}
        >
          <Paper sx={{ ...cardSx, minWidth: 0, p: { xs: 2, sm: 3, md: 4 } }}>
            <Typography
              variant="h6"
              sx={{ fontWeight: 800, color: "#111", mb: 3 }}
            >
              Recent Activities
            </Typography>

            <Box sx={{ position: "relative", flexGrow: 1, minWidth: 0, minHeight: { xs: 160, lg: 0 } }}>
              <Box
                sx={{
                  position: { xs: "static", lg: "absolute" },
                  inset: { lg: 0 },
                  maxHeight: { xs: 420, lg: "none" },
                  overflowY: "auto",
                  pr: { lg: 0.5 },
                  minWidth: 0,
                }}
              >
                {(activities.length > 0
                  ? activities
                  : [
                    {
                      name: "No activity yet",
                      role: "System",
                      action: "No recent activities recorded yet.",
                    },
                  ]
                ).map((activity, index) => (
                  <Box key={activity.id || index}>
                    <Box sx={{ py: 2 }}>
                      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 0.5 }}>
                        <Typography sx={{ fontWeight: 700, color: "#111", fontSize: "0.95rem", overflowWrap: "anywhere", minWidth: 0 }}>
                          {activity.name}{" "}
                          <span style={{ fontWeight: 500, color: "#666", fontSize: "0.85rem" }}>
                            ({activity.role})
                          </span>
                        </Typography>
                        {activity.created_at && (
                          <Typography variant="caption" title={new Date(activity.created_at).toLocaleString()} sx={{ color: "#64748b", fontWeight: 600, fontSize: "0.75rem", textAlign: "right", ml: 1 }}>
                            {formatTimeAgo(activity.created_at)}
                          </Typography>
                        )}
                      </Box>
                      <Typography sx={{ color: "#555", fontSize: "0.88rem", overflowWrap: "anywhere" }}>
                        {activity.action}
                      </Typography>
                    </Box>
                    {index < activities.length - 1 && (
                      <Divider sx={{ borderColor: "#eaeaea" }} />
                    )}
                  </Box>
                ))}
              </Box>
            </Box>
          </Paper>

          {/* Demographics */}
          <Paper sx={{ ...cardSx, minWidth: 0, p: { xs: 2, sm: 3, md: 4 } }}>
            <Typography
              variant="h6"
              sx={{ fontWeight: 800, color: "#111", mb: 4 }}
            >
              Demographics
            </Typography>

            <Stack spacing={3}>
              {[
                { label: "On School", value: stats.demographics.on_school || 0 },
                { label: "Out of School", value: stats.demographics.out_of_school || 0 },
                { label: "Senior", value: stats.demographics.senior || 0 },
                { label: "PWD", value: stats.demographics.pwd || 0 },
                { label: "Solo Parent", value: stats.demographics.solo_parent || 0 },
                { label: "Housewife", value: stats.demographics.housewife || 0 },
                { label: "Indigent", value: stats.demographics.indigent || 0 },
              ].map((item, index) => {
                const total = stats.residents > 0 ? stats.residents : 1;
                const percentage = Math.round((item.value / total) * 100) || 0;
                
                return (
                  <Box key={index}>
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        mb: 1,
                        alignItems: "center",
                      }}
                    >
                      <Typography sx={{ color: "#555", fontWeight: 600, overflowWrap: "anywhere", minWidth: 0 }}>
                        {item.label}
                      </Typography>
                      <Typography
                        sx={{ fontWeight: 800, fontSize: "1.1rem", color: "#111" }}
                      >
                        {item.value.toLocaleString()}
                      </Typography>
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                      <LinearProgress
                        variant="determinate"
                        value={percentage}
                        sx={{
                          flexGrow: 1,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: "#f0f0f0",
                          "& .MuiLinearProgress-bar": {
                            backgroundColor: "#b76e66",
                            borderRadius: 4,
                          },
                        }}
                      />
                      <Typography sx={{ color: "#888", fontSize: "0.85rem", minWidth: "35px" }}>
                        {percentage}%
                      </Typography>
                    </Box>
                  </Box>
                );
              })}
            </Stack>
          </Paper>
        </Box>

      </Stack>
    </Box>
  );
}

export default AdminDashboard;
