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
  IconButton,
  Tooltip as MuiTooltip,
} from "@mui/material";

import { PieChart, Pie, Cell } from "recharts";

import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import Groups2OutlinedIcon from "@mui/icons-material/Groups2Outlined";
import ShowChartOutlinedIcon from "@mui/icons-material/ShowChartOutlined";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import API from "../../api/axiosConfig";
import { Link, useNavigate } from "react-router-dom";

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
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    residents: 0,
    households: 0,
    averageHouseholdMembers: 0,
    documents: 0,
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
      indigent: 0,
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

  const formatDocumentLabel = (item) => {
  if (!item) return "None";
  if (item.label) return item.label;
  const raw = typeof item === "string" ? item : item.document_type;
  if (!raw) return "None";
  const minor = new Set(["of", "for", "and", "to", "in", "the"]);
  return String(raw)
    .replace(/_/g, " ")
    .trim()
    .split(/\s+/)
    .map((word, idx) =>
      idx > 0 && minor.has(word.toLowerCase())
        ? word.toLowerCase()
        : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
    )
    .join(" ");
};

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

  useEffect(() => {
    const fetchDashboardStats = async () => {
      try {
        const response = await API.get("/stats/summary/");
        if (response.data?.success) {
          setStats({
            residents: response.data.stats?.residents || 0,
            households: response.data.stats?.households || 0,
            averageHouseholdMembers: response.data.stats?.average_household_members ?? 0,
            documents: response.data.stats?.documents || 0,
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
              indigent: 0,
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
        <Typography variant="body1" sx={{ color: "#222", fontWeight: 700 }}>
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
            md: "repeat(2, minmax(0, 1fr))",
              lg: "repeat(5, minmax(0, 1fr))",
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
          <CardContent sx={{ p: 3, flexGrow: 1, display: "flex", flexDirection: "column" }}>
            <Box
              sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}
            >
              <Typography sx={{ color: "#222", fontWeight: 700 }}>
                Documents Issued
              </Typography>
              <IconButton
                aria-label="View reports"
                onClick={() => navigate("/super-admin/reports")}
                sx={{ p: 0.5 }}
              >
                <ShowChartOutlinedIcon sx={{ color: "#333", fontSize: 28 }} />
              </IconButton>
            </Box>

            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, mt: "auto" }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h5" sx={{ fontWeight: 800, color: "#111" }}>
                  {(stats.documents || 0).toLocaleString()}
                </Typography>
                <Typography sx={{ fontSize: "0.78rem", color: "#555", fontWeight: 600, mt: 0.5, lineHeight: 1.3 }}>
                  {stats.top_documents?.length > 0
                    ? `Top: ${formatDocumentLabel(stats.top_documents[0])} (${stats.top_documents[0].count})`
                    : "Top: None"}
                </Typography>
              </Box>

              {/* Non-clickable hover-only mini donut with portal tooltip (never clipped) */}
              <MuiTooltip
                arrow
                placement="top"
                slotProps={{
                  tooltip: {
                    sx: {
                      bgcolor: "#fff",
                      color: "#111",
                      border: "1px solid #d0d7de",
                      boxShadow: "0 4px 16px rgba(0, 0, 0, 0.14)",
                      px: 1.5,
                      py: 1,
                    },
                  },
                  arrow: {
                    sx: { color: "#fff" },
                  },
                }}
                title={
                  stats.top_documents?.length > 0 ? (
                    <Stack spacing={0.5}>
                      {stats.top_documents.map((doc, idx) => (
                        <Box key={doc.document_type || idx} sx={{ display: "flex", alignItems: "center", gap: 1, whiteSpace: "nowrap" }}>
                          <Box
                            sx={{
                              width: 8,
                              height: 8,
                              borderRadius: "50%",
                              bgcolor: ["#9F423C", "#5D7FA3", "#6E8C6B", "#C9A227", "#8A6FB5"][idx % 5],
                              flexShrink: 0,
                            }}
                          />
                          <Typography sx={{ fontSize: "0.78rem", fontWeight: 600, color: "#222" }}>
                            {formatDocumentLabel(doc)}: <strong>{doc.count}</strong>
                          </Typography>
                        </Box>
                      ))}
                    </Stack>
                  ) : (
                    <Typography sx={{ fontSize: "0.78rem", color: "#555" }}>No documents issued yet</Typography>
                  )
                }
              >
                <Box
                  onMouseDown={(e) => e.preventDefault()}
                  sx={{
                    width: 50,
                    height: 50,
                    flexShrink: 0,
                    cursor: "default",
                    userSelect: "none",
                    "& svg, & path, & .recharts-surface": { outline: "none !important", cursor: "default", pointerEvents: "none" },
                  }}
                >
                  <PieChart width={50} height={50} style={{ cursor: "default" }}>
                    <Pie
                      data={
                        stats.top_documents?.length > 0
                          ? stats.top_documents.map((doc) => ({
                              name: formatDocumentLabel(doc),
                              value: doc.count || 0,
                            }))
                          : [{ name: "No Requests", value: 1 }]
                      }
                      cx="50%"
                      cy="50%"
                      innerRadius={16}
                      outerRadius={24}
                      stroke="none"
                      dataKey="value"
                      isAnimationActive={false}
                      style={{ cursor: "default", outline: "none" }}
                    >
                      {stats.top_documents?.length > 0 ? (
                        stats.top_documents.map((doc, idx) => (
                          <Cell
                            key={doc.document_type || idx}
                            fill={["#9F423C", "#5D7FA3", "#6E8C6B", "#C9A227", "#8A6FB5"][idx % 5]}
                            style={{ cursor: "default", outline: "none" }}
                          />
                        ))
                      ) : (
                        <Cell fill="#e2e8f0" style={{ cursor: "default", outline: "none" }} />
                      )}
                    </Pie>
                  </PieChart>
                </Box>
              </MuiTooltip>
            </Box>
          </CardContent>
        </Card>

        <Card sx={cardSx}>
          <CardContent sx={{ p: 3, flexGrow: 1 }}>
            <Box
              sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}
            >
              <Typography sx={{ color: "#222", fontWeight: 700 }}>
                Requests
              </Typography>
              <IconButton aria-label="View pending requests" onClick={() => navigate("/super-admin/request")} sx={{ p: 0.5 }}>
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
              </IconButton>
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
          gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1.5fr) minmax(320px, 1fr)" },
          gap: { xs: 3, md: 4 },
          mb: { xs: 3, md: 4 },
        }}
      >
        {/* Recent Activities */}
        <Paper sx={{ ...cardSx, minWidth: 0, p: { xs: 2, sm: 3, md: 4 } }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", mb: 3, gap: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 800, color: "#111" }}>Recent Activities</Typography>
            <Button component={Link} to="/super-admin/audit-trails" size="small" sx={{ textTransform: "none" }}>View all activities</Button>
          </Box>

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
              {stats.recent_activities && stats.recent_activities.length > 0 ? (
                stats.recent_activities.map((activity, index) => (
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
    </Box>
  );
}

export default SuperAdminDashboard;
