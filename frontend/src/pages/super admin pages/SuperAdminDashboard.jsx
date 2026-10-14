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
  Button,
} from "@mui/material";

import { PieChart, Pie, Cell, Tooltip } from "recharts";

import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import ShowChartOutlinedIcon from "@mui/icons-material/ShowChartOutlined";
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

function SuperAdminDashboard() {
  const [stats, setStats] = useState({
    residents: 0,
    households: 0,
    pendingRequests: 0,
    age_distribution: {},
    top_documents: [],
    demographics: {
      on_school: 0,
      out_of_school: 0,
      senior: 0,
      pwd: 0,
      solo_parent: 0,
      housewife: 0,
    },
    recent_activities: [],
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

  useEffect(() => {
    const fetchDashboardStats = async () => {
      try {
        const response = await API.get("/stats/summary/");
        if (response.data?.success) {
          setStats({
            residents: response.data.stats?.residents || 0,
            households: response.data.stats?.households || 0,
            pendingRequests: response.data.stats?.pending_requests || 0,
            age_distribution: response.data.stats?.age_distribution || {},
            top_documents: response.data.stats?.top_documents || [],
            demographics: response.data.stats?.demographics || {
              on_school: 0,
              out_of_school: 0,
              senior: 0,
              pwd: 0,
              solo_parent: 0,
              housewife: 0,
            },
            recent_activities: response.data.stats?.recent_activities || [],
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
          <CardContent sx={{ p: 3, flexGrow: 1, display: "flex", flexDirection: "column" }}>
            <Box
              sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}
            >
              <Typography sx={{ color: "#555", fontWeight: 600 }}>
                Reports Summary
              </Typography>
              <ShowChartOutlinedIcon sx={{ color: "#333", fontSize: 28 }} />
            </Box>
            
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1, flexGrow: 1 }}>
              {/* Mini Donut Chart for Age */}
              <Box sx={{ width: 50, height: 50, flexShrink: 0 }}>
                <PieChart width={50} height={50}>
                  <Pie
                    data={[
                      { name: "0-17", value: stats.age_distribution['0-17'] || 0 },
                      { name: "18-30", value: stats.age_distribution['18-30'] || 0 },
                      { name: "31-59", value: stats.age_distribution['31-59'] || 0 },
                      { name: "60+", value: stats.age_distribution['60+'] || 0 },
                    ]}
                    cx="50%"
                    cy="50%"
                    innerRadius={16}
                    outerRadius={24}
                    stroke="none"
                    dataKey="value"
                  >
                    <Cell fill="#9F423C" />
                    <Cell fill="#5D7FA3" />
                    <Cell fill="#6E8C6B" />
                    <Cell fill="#C9A227" />
                  </Pie>
                  <Tooltip 
                    contentStyle={{ fontSize: '0.7rem', padding: '2px 6px', minWidth: 'auto' }}
                    itemStyle={{ padding: 0 }}
                  />
                </PieChart>
              </Box>

              <Box>
                <Typography sx={{ fontSize: "0.75rem", color: "#666", fontWeight: 600, textTransform: 'uppercase' }}>
                  Top Request
                </Typography>
                <Typography sx={{ fontWeight: 800, color: "#111", fontSize: "0.95rem", lineHeight: 1.2 }}>
                  {stats.top_documents?.length > 0 
                    ? stats.top_documents[0].document_type.replace(/_/g, ' ') 
                    : "None"}
                </Typography>
              </Box>
            </Box>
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
            <Typography
              variant="h5"
              sx={{ fontWeight: 800, color: "#111", mt: 2 }}
            >
              {stats.pendingRequests}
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
            {stats.recent_activities && stats.recent_activities.length > 0 ? (
              stats.recent_activities.map((activity, index) => (
                <Box key={activity.id || index}>
                  <Box sx={{ py: 2 }}>
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 0.5 }}>
                      <Typography sx={{ fontWeight: 700, color: "#111", fontSize: "0.95rem" }}>
                        {activity.name}{" "}
                        <span style={{ fontWeight: 500, color: "#666", fontSize: "0.85rem" }}>
                          ({activity.role})
                        </span>
                      </Typography>
                      {activity.created_at && (
                        <Typography variant="caption" sx={{ color: "#64748b", fontWeight: 600, fontSize: "0.75rem", whiteSpace: "nowrap", ml: 1 }}>
                          {formatTimeAgo(activity.created_at)}
                        </Typography>
                      )}
                    </Box>
                    <Typography sx={{ color: "#555", fontSize: "0.88rem" }}>
                      {activity.action}
                    </Typography>
                  </Box>
                  {index < stats.recent_activities.length - 1 && (
                    <Divider sx={{ borderColor: "#eaeaea" }} />
                  )}
                </Box>
              ))
            ) : (
              <Box sx={{ py: 4, textAlign: "center" }}>
                <Typography variant="body2" sx={{ color: "#888", fontStyle: "italic" }}>
                  No recent activities recorded yet.
                </Typography>
              </Box>
            )}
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

          <Stack spacing={3}>
            {[
              { label: "on School", value: stats.demographics.on_school },
              { label: "out of School", value: stats.demographics.out_of_school },
              { label: "Senior", value: stats.demographics.senior },
              { label: "PWD", value: stats.demographics.pwd },
              { label: "Solo Parent", value: stats.demographics.solo_parent },
              { label: "Housewife", value: stats.demographics.housewife },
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
                    <Typography sx={{ color: "#555", fontWeight: 600 }}>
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
    </Box>
  );
}

export default SuperAdminDashboard;
