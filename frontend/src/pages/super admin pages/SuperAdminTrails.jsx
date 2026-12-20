import React, { useEffect, useRef, useState } from "react";
import {
  Box,
  Paper,
  Typography,
  Button,
  Stack,
  CircularProgress,
  Chip,
  TextField,
  InputAdornment,
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  IconButton,
  Grid,
  Tooltip,
} from "@mui/material";
import HistoryIcon from "@mui/icons-material/History";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import CloseIcon from "@mui/icons-material/Close";
import LanguageIcon from "@mui/icons-material/Language";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import SecurityOutlinedIcon from "@mui/icons-material/SecurityOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import API from "../../api/axiosConfig";
import { getAuditStatus } from "./auditStatus";
import { OFFICIAL_FIELDS } from "../../components/documents/officialFields";
import { DEFAULT_OFFICIAL_DETAILS } from "../../components/documents/officialDetails";

function SuperAdminTrails() {
  const [trails, setTrails] = useState([]);
  const [loading, setLoading] = useState(false);
  const requestPending = useRef(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [activeStatus, setActiveStatus] = useState("all");
  const [activeCategory, setActiveCategory] = useState("all");
  const [selectedTrail, setSelectedTrail] = useState(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const fieldLabels = {
    resident_no: "Resident No.",
    household_no: "Household No.",
    username: "Username",
    first_name: "First Name",
    middle_name: "Middle Name",
    last_name: "Last Name",
    suffix: "Suffix",
    email: "Email Address",
    email_address: "Email Address",
    role: "System Role",
    birth_date: "Birth Date",
    gender: "Gender",
    civil_status: "Civil Status",
    address: "Address",
    house_block_lot_no: "House / Block / Lot No.",
    street_purok_sitio_subd: "Street / Purok / Sitio / Subd.",
    barangay: "Barangay",
    city_municipality: "City / Municipality",
    province: "Province",
    provincial_house_block_lot_no: "Provincial House / Block / Lot",
    provincial_street_purok_sitio_subd: "Provincial Street / Purok",
    provincial_barangay: "Provincial Barangay",
    provincial_city_municipality: "Provincial City / Municipality",
    provincial_province: "Provincial Province",
    employment_status: "Employment Status",
    contact_no: "Contact No.",
    place_of_birth: "Place of Birth",
    height: "Height",
    weight: "Weight",
    religion: "Religion",
    educational_attainment: "Educational Attainment",
    life_status: "Life Status",
    sector: "Sector",
    is_indigent: "Indigent",
    tenure_type: "Housing Tenure",
    household_role: "Household Role",
    relationship_to_head: "Relationship to Household Head",
    has_issued_sector_id: "Has Issued PWD / Solo Parent ID",
    sector_id_issued_on: "ID Date Issued",
    sector_id_expires_on: "ID Expiry / Renewal Date",
    sector_id_lifetime: "Lifetime ID Validity",
    status: "Status",
  };

  const formatValue = (value, key = "") => {
    if (value === null || value === undefined || value === "") return "-";
    if (Array.isArray(value)) {
      const clean = value.filter(Boolean);
      if (clean.length === 0) return "-";
      if (key === "educational_attainment") {
        const rank = [
          "No Formal Schooling",
          "Elementary",
          "Elementary Level",
          "Elementary Graduate",
          "High School",
          "Junior High School Level",
          "Junior High School Graduate",
          "Senior High School Level",
          "Senior High School Graduate",
          "Vocational Course",
          "Vocational / TESDA",
          "College/Course",
          "College Level",
          "College Graduate",
          "Postgraduate Studies",
          "Postgraduate / Master's / Doctorate",
        ];
        return clean.reduce((best, cur) => (rank.indexOf(cur) >= rank.indexOf(best) ? cur : best));
      }
      return clean.join(", ");
    }
    if (value === true || value === "true") return "Yes";
    if (value === false || value === "false") return "No";
    if (value === "Single Parent") return "Solo Parent";
    if (key === "tenure_type") {
      if (String(value).toLowerCase() === "rent") return "Rent";
      if (String(value).toLowerCase() === "owned") return "Owned";
    }
    if (key === "household_role") {
      if (String(value).toLowerCase() === "head") return "Head of the Family";
      if (String(value).toLowerCase() === "member") return "Member";
    }
    if (typeof value === "object") {
      if (value.first_name || value.last_name) {
        return `${value.first_name || ""} ${value.last_name || ""}`.trim() || "-";
      }
      try {
        return JSON.stringify(value);
      } catch {
        return String(value);
      }
    }
    return String(value);
  };

  const formatDateTime = (value) => {
    if (!value) return "-";
    try {
      const d = new Date(value);
      if (isNaN(d.getTime())) return value;
      return d.toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });
    } catch {
      return value;
    }
  };

  const formatDate = (value) => {
    if (!value) return "-";
    try {
      const d = new Date(value);
      if (isNaN(d.getTime())) return value;
      return d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return value;
    }
  };

  const formatTime = (value) => {
    if (!value) return "";
    try {
      const d = new Date(value);
      if (isNaN(d.getTime())) return "";
      return d.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });
    } catch {
      return "";
    }
  };

  const getDisplayName = (user) => {
    if (!user) return "-";
    const name = `${user.first_name || ""} ${user.last_name || ""}`.trim();
    return name || user.username || "-";
  };

  const getInitials = (user) => {
    const name = getDisplayName(user);
    if (!name || name === "-") return "?";
    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("");
  };

  const formatRole = (role) => {
    if (!role) return "Admin";
    const r = String(role).toLowerCase().replace(/[\s_-]/g, "");
    if (r === "unknown") return "Unknown";
    if (r.includes("super")) return "Super Admin";
    if (r.includes("admin")) return "Admin";
    return String(role);
  };

  const isPortalAuthAction = (action) => {
    const act = (action || "").toUpperCase();
    return act.includes("LOGIN") || act.includes("LOGOUT");
  };

  const getAuthAccountDisplay = (trail) => {
    const userObj = trail?.requested_by_user;
    const rawUsername = (
      trail?.details?.username ||
      trail?.details?.attempted_username ||
      (userObj?.id ? userObj.username : "") ||
      trail?.target_name ||
      trail?.requested_by ||
      ""
    )
      .trim()
      .replace(/^@/, "");

    const fullName = userObj?.id
      ? `${userObj.first_name || ""} ${userObj.last_name || ""}`.trim()
      : "";

    if (fullName && rawUsername && fullName.toLowerCase() !== rawUsername.toLowerCase()) {
      return `${fullName} (@${rawUsername})`;
    }
    if (fullName) return fullName;
    if (rawUsername && !["unknown", "system"].includes(rawUsername.toLowerCase())) {
      return `@${rawUsername}`;
    }
    return rawUsername || "Unknown Account";
  };

  const getSubjectTargetInfo = (trail) => {
    const act = (trail?.action || "").toUpperCase();
    if (isPortalAuthAction(act)) {
      return {
        primary: getAuthAccountDisplay(trail),
        context: "System Portal",
        refId: null,
      };
    }
    return {
      primary:
        trail?.target_name ||
        trail?.resident_name ||
        (act.includes("EXPORT") ? "Resident Population Database" : "-"),
      context: null,
      refId: trail?.target_id || null,
    };
  };

  const getReviewRows = (trail) => {
    let before = trail?.original_data && typeof trail.original_data === "object" ? trail.original_data : {};
    let after = trail?.resulting_data && typeof trail.resulting_data === "object"
      ? trail.resulting_data
      : (trail?.proposed_data && typeof trail.proposed_data === "object"
          ? { ...before, ...trail.proposed_data }
          : {});

    const barangaySettingsChange = trail?.action === "UPDATE BARANGAY SETTINGS";
    if (barangaySettingsChange && (before.officials || after.officials)) {
      const flattenOfficials = (data) => {
        const result = { ...data };
        delete result.officials;
        for (const { key } of OFFICIAL_FIELDS) {
          result[`officials.${key}`] = data.officials?.[key] || "";
          result[`officials.${key}_details`] = data.officials?.[`${key}_details`]
            ?? DEFAULT_OFFICIAL_DETAILS[key].join("\n");
        }
        return result;
      };
      before = flattenOfficials(before);
      after = flattenOfficials(after);
    }

    const allKeys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
    const excludedKeys = [
      "id", "password", "user_id", "household_id", "resident_id",
      "created_at", "updated_at", "profile_picture", "profile_picture_url",
      "reason", "purok", "member_ids", "member_relationships", "members",
      "household_head", "household_head_resident", "household_head_resident_id",
      "sector_id", "is_archived", "archive_reason", "archived_at", "archived_by", "archive_approved_by",
    ];

    const isDisplayable = (v) =>
      v === null || v === undefined || Array.isArray(v) || typeof v !== "object";

    const fieldRows = allKeys
      .filter((k) => !excludedKeys.includes(k) && isDisplayable(before[k]) && isDisplayable(after[k]))
      .map((key) => ({
        key,
        label: key.startsWith("officials.")
          ? (() => {
              const officialKey = key.slice("officials.".length).replace(/_details$/, "");
              const title = OFFICIAL_FIELDS.find((field) => field.key === officialKey)?.label || officialKey;
              return `${title} - ${key.endsWith("_details") ? "Assignments" : "Name"}`;
            })()
          : fieldLabels[key] || key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        before: before[key],
        after: after[key],
        changed: formatValue(before[key], key) !== formatValue(after[key], key),
      }))
      .filter((row) => !barangaySettingsChange || row.changed);

    const relationshipRows = [];
    if (Array.isArray(before.member_relationships) || Array.isArray(after.member_relationships)) {
      const previous = new Map((before.member_relationships || []).map((member) => [String(member.resident_id), member]));
      const resulting = new Map((after.member_relationships || []).map((member) => [String(member.resident_id), member]));
      const names = new Map([...previous.values(), ...resulting.values()].map((member) => [
        String(member.resident_id),
        [member.resident?.first_name, member.resident?.middle_name, member.resident?.last_name].filter(Boolean).join(" ") || `Resident ${member.resident_id}`,
      ]));
      for (const id of new Set([...previous.keys(), ...resulting.keys()])) {
        const beforeRole = previous.get(id)?.relationship || "-";
        const afterRole = resulting.get(id)?.relationship || "-";
        if (beforeRole !== afterRole || !before.member_relationships) {
          relationshipRows.push({
            key: `member-relationship-${id}`,
            label: `${names.get(id)} - Relationship to Head`,
            before: beforeRole,
            after: afterRole,
            changed: beforeRole !== afterRole,
          });
        }
      }
    }
    if (before.household_head_resident?.id !== after.household_head_resident?.id &&
        (before.household_head_resident || after.household_head_resident)) {
      relationshipRows.unshift({
        key: "household-head-change", label: "Household Head",
        before: before.household_head_resident || "-",
        after: after.household_head_resident || "-", changed: true,
      });
    }
    return [...relationshipRows, ...fieldRows];
  };

  const fetchTrails = async () => {
    if (requestPending.current) return;
    requestPending.current = true;
    setLoading(true);
    try {
      const response = await API.get("/audit-trails/");
      if (response.data?.success) {
        setTrails(response.data.trails || []);
      }
    } catch (error) {
      console.error("Failed to fetch audit trails:", error);
    } finally {
      requestPending.current = false;
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrails();
    const intervalId = setInterval(() => {
      if (!document.hidden) fetchTrails();
    }, 120000);
    return () => clearInterval(intervalId);
  }, []);

  const handleDateChange = (setter) => (e) => {
    let val = typeof e === "string" ? e : e.target.value;
    if (val) {
      const parts = val.split("-");
      if (parts[0] && parts[0].length > 4) {
        parts[0] = parts[0].slice(0, 4);
        val = parts.join("-");
      }
    }
    setter(val);
  };

  const categoryCounts = {
    all: trails.length,
    resident: trails.filter((t) => (t.category || t.type) === "resident").length,
    household: trails.filter((t) => (t.category || t.type) === "household").length,
    document: trails.filter((t) => (t.category || t.type) === "document").length,
    account: trails.filter((t) => ["account", "settings"].includes(t.category || t.type)).length,
    security: trails.filter((t) => (t.category || t.type) === "security").length,
  };

  const statusCounts = {
    all: trails.length,
    approved: trails.filter((t) => ["APPROVED", "SUCCESS", "ISSUED"].includes(getAuditStatus(t).label)).length,
    declined: trails.filter((t) => ["DECLINED", "FAILED"].includes(getAuditStatus(t).label)).length,
    pending: trails.filter((t) => getAuditStatus(t).label === "PENDING").length,
    document: trails.filter((t) => ["PREPARED", "NOT ISSUED", "REVOKED"].includes(getAuditStatus(t).label)).length,
  };

  const filteredTrails = trails.filter((item) => {
    const itemCat = item.category || item.type || "resident";
    if (activeCategory !== "all") {
      if (activeCategory === "account") {
        if (!["account", "settings"].includes(itemCat)) return false;
      } else if (itemCat !== activeCategory) {
        return false;
      }
    }

    if (activeStatus !== "all") {
      const label = getAuditStatus(item).label;
      if (activeStatus === "approved" && !["APPROVED", "SUCCESS", "ISSUED"].includes(label)) return false;
      if (activeStatus === "declined" && !["DECLINED", "FAILED"].includes(label)) return false;
      if (activeStatus === "pending" && label !== "PENDING") return false;
      if (activeStatus === "document" && !["PREPARED", "NOT ISSUED", "REVOKED"].includes(label)) return false;
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const targetInfo = getSubjectTargetInfo(item);
      const searchable =
        `${targetInfo.primary || ""} ${targetInfo.context || ""} ${item.resident_name || ""} ${item.target_name || ""} ${item.action || ""} ${item.status || ""} ${getAuditStatus(item).label} ${item.requested_by || ""} ${item.processed_by || ""} ${item.request_reason || ""} ${item.reason || ""} ${item.details?.purpose || ""} ${item.decision_reason || ""} ${item.request_ip || ""} ${item.processed_ip || ""}`.toLowerCase();
      if (!searchable.includes(q)) {
        return false;
      }
    }

    const createdDate = item.created_at ? new Date(item.created_at) : null;
    if (startDate && createdDate) {
      const start = new Date(`${startDate}T00:00:00`);
      if (!isNaN(start.getTime()) && createdDate < start) {
        return false;
      }
    }
    if (endDate && createdDate) {
      const end = new Date(`${endDate}T23:59:59`);
      if (!isNaN(end.getTime()) && createdDate > end) {
        return false;
      }
    }

    return true;
  });

  const getActionBadge = (action) => {
    const act = (action || "").toUpperCase();
    let bg = "#f5f5f5";
    let color = "#555";
    let border = "#ddd";

    if (act.includes("REGISTER RESIDENT") || act.includes("REGISTER HOUSEHOLD")) {
      bg = "#e8f5e9";
      color = "#2e7d32";
      border = "#a5d6a7";
    } else if (act.includes("UPDATE RESIDENT") || act.includes("UPDATE HOUSEHOLD")) {
      bg = "#e3f2fd";
      color = "#1565c0";
      border = "#90caf9";
    } else if (act.includes("REMOVE MEMBER")) {
      bg = "#fff3e0";
      color = "#e65100";
      border = "#ffcc80";
    } else if (act.includes("ARCHIVE") || act.includes("REVOKE DOCUMENT")) {
      bg = "#ffebee";
      color = "#c62828";
      border = "#ef9a9a";
    } else if (act.includes("RESTORE")) {
      bg = "#e0f2f1";
      color = "#00695c";
      border = "#80cbc4";
    } else if (act.includes("PREPARE DOCUMENT")) {
      bg = "#e0f2fe";
      color = "#0369a1";
      border = "#7dd3fc";
    } else if (act.includes("DOCUMENT NOT ISSUED")) {
      bg = "#fffbeb";
      color = "#b45309";
      border = "#fcd34d";
    } else if (act.includes("ISSUE DOCUMENT")) {
      bg = "#f3e5f5";
      color = "#6a1b9a";
      border = "#ce93d8";
    } else if (act.includes("UPDATE PROFILE") || act.includes("UPDATE ACCOUNT") || act.includes("CREATE ACCOUNT") || act.includes("UPDATE ROLE") || act.includes("RESET PASSWORD") || act.includes("ACTIVATE") || act.includes("DEACTIVATE")) {
      bg = "#ede7f6";
      color = "#4527a0";
      border = "#b39ddb";
    } else if (act.includes("SETTINGS")) {
      bg = "#eceff1";
      color = "#37474f";
      border = "#b0bec5";
    } else if (act.includes("USER LOGIN") || act.includes("USER LOGOUT")) {
      bg = "#e0f7fa";
      color = "#00838f";
      border = "#80deea";
    } else if (act.includes("FAILED LOGIN")) {
      bg = "#fbe9e7";
      color = "#d84315";
      border = "#ffab91";
    } else if (act.includes("EXPORT") || act.includes("IMPORT")) {
      bg = "#f3e5f5";
      color = "#4a148c";
      border = "#ba68c8";
    }

    return (
      <Box
        sx={{
          bgcolor: bg,
          color: color,
          px: 1.2,
          py: 0.45,
          borderRadius: "6px",
          fontWeight: 700,
          fontSize: "0.72rem",
          textTransform: "uppercase",
          letterSpacing: "0.4px",
          lineHeight: 1.35,
          display: "inline-block",
          maxWidth: "100%",
          boxSizing: "border-box",
          border: `1px solid ${border}`,
          whiteSpace: "normal",
          wordBreak: "break-word",
        }}
      >
        {act}
      </Box>
    );
  };

  return (
    <Box
      sx={{
        width: "100%",
        boxSizing: "border-box",
        px: { xs: 3, sm: 4, md: 5 },
        py: { xs: 3, md: 4 },
        bgcolor: "#f8fafc",
        minHeight: "100vh",
      }}
    >
      {/* Header Row */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
          mb: 4,
        }}
      >
        <Typography variant="h4" sx={{ fontWeight: "bold" }}>
          Audit Trails
        </Typography>
        <Button
          variant="contained"
          startIcon={<HistoryIcon />}
          onClick={fetchTrails}
          sx={{
            bgcolor: "#9F423C",
            "&:hover": { bgcolor: "#803430" },
            textTransform: "none",
            borderRadius: "8px",
            fontWeight: 700,
            px: 3,
            py: 1.1,
            boxShadow: "0 2px 6px rgba(159, 66, 60, 0.25)",
          }}
        >
          Refresh Log
        </Button>
      </Box>

      {/* Module Category Selector Tabs */}
      <Paper sx={{ mb: 2, borderRadius: 2, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
        <Tabs
          value={activeCategory}
          onChange={(_, value) => {
            setActiveCategory(value);
            setPage(0);
          }}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            px: 2,
            "& .MuiTab-root": { textTransform: "none", fontWeight: 700, minHeight: 48 },
            "& .Mui-selected": { color: "#9F423C !important" },
            "& .MuiTabs-indicator": { backgroundColor: "#9F423C" },
          }}
        >
          <Tab icon={<HistoryIcon fontSize="small" />} iconPosition="start" label={`All Modules (${categoryCounts.all})`} value="all" />
          <Tab icon={<PersonOutlineIcon fontSize="small" />} iconPosition="start" label={`Residents (${categoryCounts.resident})`} value="resident" />
          <Tab icon={<HomeOutlinedIcon fontSize="small" />} iconPosition="start" label={`Households (${categoryCounts.household})`} value="household" />
          <Tab icon={<DescriptionOutlinedIcon fontSize="small" />} iconPosition="start" label={`Documents (${categoryCounts.document})`} value="document" />
          <Tab icon={<AdminPanelSettingsOutlinedIcon fontSize="small" />} iconPosition="start" label={`Accounts & Settings (${categoryCounts.account})`} value="account" />
          <Tab icon={<SecurityOutlinedIcon fontSize="small" />} iconPosition="start" label={`Security & Export (${categoryCounts.security})`} value="security" />
        </Tabs>
      </Paper>

      {/* Status & Search Filter Card */}
      <Paper sx={{ mb: 3, borderRadius: 2, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
        <Stack
          direction={{ xs: "column", lg: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", lg: "center" }}
          sx={{ px: 2, py: 1.5, gap: 2 }}
        >
          <Tabs
            value={activeStatus}
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            onChange={(_, value) => {
              setActiveStatus(value);
              setPage(0);
            }}
            sx={{
              "& .MuiTab-root": { textTransform: "none", fontWeight: 600, fontSize: "0.85rem" },
              "& .Mui-selected": { color: "#9F423C !important" },
              "& .MuiTabs-indicator": { backgroundColor: "#9F423C" },
            }}
          >
            <Tab label={`All Status (${statusCounts.all})`} value="all" />
            <Tab label={`Approved / Done (${statusCounts.approved})`} value="approved" />
            <Tab label={`Declined / Failed (${statusCounts.declined})`} value="declined" />
            <Tab label={`Pending Review (${statusCounts.pending})`} value="pending" />
            <Tab label={`Document Outcomes (${statusCounts.document})`} value="document" />
          </Tabs>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems="center" flexWrap="wrap">
            <TextField
              size="small"
              placeholder="Search audit logs..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(0);
              }}
              sx={{ width: { xs: "100%", sm: 220 } }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ color: "#888" }} />
                  </InputAdornment>
                ),
              }}
            />

            <TextField
              size="small"
              type="date"
              label="Start Date"
              value={startDate}
              onChange={handleDateChange((val) => {
                setStartDate(val);
                setPage(0);
              })}
              inputProps={{ max: "9999-12-31", min: "1000-01-01" }}
              InputLabelProps={{ shrink: true }}
              sx={{ width: { xs: "100%", sm: 150 } }}
            />

            <TextField
              size="small"
              type="date"
              label="End Date"
              value={endDate}
              onChange={handleDateChange((val) => {
                setEndDate(val);
                setPage(0);
              })}
              inputProps={{ max: "9999-12-31", min: "1000-01-01" }}
              InputLabelProps={{ shrink: true }}
              sx={{ width: { xs: "100%", sm: 150 } }}
            />

            {(startDate || endDate) && (
              <Button
                size="small"
                onClick={() => {
                  setStartDate("");
                  setEndDate("");
                  setPage(0);
                }}
                sx={{
                  textTransform: "none",
                  color: "#9F423C",
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                  border: "1px solid #9F423C",
                  borderRadius: 1,
                  px: 1.5,
                  "&:hover": {
                    bgcolor: "rgba(159, 66, 60, 0.08)",
                  },
                }}
              >
                Clear
              </Button>
            )}
          </Stack>
        </Stack>
      </Paper>

      {/* Table Container */}
      <Paper sx={{ borderRadius: 2, boxShadow: "0 4px 12px rgba(0,0,0,0.05)", overflow: "hidden" }}>
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <CircularProgress sx={{ color: "#9F423C" }} />
          </Box>
        ) : (
          <>
            <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
            <Table sx={{ minWidth: 1350, tableLayout: "fixed" }}>
              <TableHead sx={{ bgcolor: "#f1f3f7" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, width: 265, pr: 3, whiteSpace: "nowrap" }}>Action</TableCell>
                  <TableCell sx={{ fontWeight: 700, width: 210, pl: 1.5, whiteSpace: "nowrap" }}>Subject / Target</TableCell>
                  <TableCell sx={{ fontWeight: 700, width: 210, whiteSpace: "nowrap" }}>
                    {activeCategory === "document" ? "Purpose / Reason" : "Reason / Purpose"}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700, width: 180, whiteSpace: "nowrap" }}>User & IP</TableCell>
                  <TableCell sx={{ fontWeight: 700, width: 135, whiteSpace: "nowrap" }}>Approved By</TableCell>
                  <TableCell sx={{ fontWeight: 700, width: 145, whiteSpace: "nowrap" }}>Date & Time</TableCell>
                  <TableCell sx={{ fontWeight: 700, width: 120, whiteSpace: "nowrap" }}>Status</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, width: 85, whiteSpace: "nowrap" }}>Details</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredTrails.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 6, color: "#777" }}>
                      No audit records found matching the selected filter criteria.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTrails
                    .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                    .map((item) => {
                      const isAuthOrDirect = ["security", "document"].includes(item.category || item.type) || 
                                             item.action?.includes("LOGIN") || 
                                             item.action?.includes("EXPORT") || 
                                             item.action?.includes("IMPORT") || 
                                             item.action?.includes("DOCUMENT");
                      
                      const { label: statusDisplay, color: statusColor } = getAuditStatus(item);

                      return (
                        <TableRow key={item.id} hover>
                          <TableCell sx={{ pr: 3 }}>
                            {getActionBadge(item.action)}
                          </TableCell>
                          <TableCell sx={{ fontWeight: 600, pl: 1.5 }}>
                            {(() => {
                              const targetInfo = getSubjectTargetInfo(item);
                              return (
                                <>
                                  <Typography variant="body2" sx={{ fontWeight: 700, color: "#333" }}>
                                    {targetInfo.primary}
                                  </Typography>
                                  {targetInfo.context && (
                                    <Typography variant="caption" sx={{ color: "#777", display: "block" }}>
                                      {targetInfo.context}
                                    </Typography>
                                  )}
                                  {targetInfo.refId && (
                                    <Typography variant="caption" sx={{ color: "#777", display: "block" }}>
                                      Ref: {targetInfo.refId}
                                    </Typography>
                                  )}
                                </>
                              );
                            })()}
                          </TableCell>
                          <TableCell sx={{ maxWidth: 220 }}>
                            {(() => {
                              const upperAct = (item.action || "").toUpperCase();
                              const isPurposeAction = upperAct === "ISSUE DOCUMENT" || upperAct === "PREPARE DOCUMENT";
                              const reasonText = (
                                (isPurposeAction
                                  ? item.details?.purpose || item.request_reason || item.reason
                                  : item.request_reason ||
                                    item.reason ||
                                    item.details?.archive_reason ||
                                    item.details?.restore_reason ||
                                    item.details?.purpose) || ""
                              ).trim();
                              if (!reasonText) {
                                return (
                                  <Typography variant="body2" sx={{ color: "#94a3b8" }}>
                                    —
                                  </Typography>
                                );
                              }
                              return (
                                <Tooltip title={reasonText} arrow placement="top-start">
                                  <Typography
                                    variant="body2"
                                    sx={{
                                      color: "#111",
                                      fontWeight: 500,
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                      whiteSpace: "nowrap",
                                      maxWidth: 210,
                                    }}
                                  >
                                    {reasonText}
                                  </Typography>
                                </Tooltip>
                              );
                            })()}
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={1} alignItems="center">
                              <Avatar
                                src={item.requested_by_user?.profile_picture_url || ""}
                                sx={{ width: 28, height: 28, fontSize: "0.75rem", bgcolor: "#9F423C" }}
                              >
                                {getInitials(item.requested_by_user)}
                              </Avatar>
                              <Box>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                  {getDisplayName(item.requested_by_user) || item.requested_by}
                                </Typography>
                                <Stack direction="row" spacing={0.8} alignItems="center">
                                  {item.requested_by_user?.role && (
                                    <Typography variant="caption" sx={{ color: "#777", textTransform: "capitalize" }}>
                                      {formatRole(item.requested_by_user.role)}
                                    </Typography>
                                  )}
                                  <Chip
                                    label={`IP: ${item.request_ip || "127.0.0.1"}`}
                                    size="small"
                                    variant="outlined"
                                    sx={{ height: 18, fontSize: "0.65rem", color: "#666" }}
                                  />
                                </Stack>
                              </Box>
                            </Stack>
                          </TableCell>
                          <TableCell>
                            {item.processed_by_user ? (
                              <Stack direction="row" spacing={1} alignItems="center">
                                <Avatar
                                  src={item.processed_by_user?.profile_picture_url || ""}
                                  sx={{ width: 28, height: 28, fontSize: "0.75rem", bgcolor: "#1976d2" }}
                                >
                                  {getInitials(item.processed_by_user)}
                                </Avatar>
                                <Box>
                                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                    {getDisplayName(item.processed_by_user)}
                                  </Typography>
                                  <Typography variant="caption" sx={{ color: "#777", display: "block" }}>
                                    {formatDateTime(item.processed_at)}
                                  </Typography>
                                  <Chip
                                    label={`IP: ${item.processed_ip || "127.0.0.1"}`}
                                    size="small"
                                    variant="outlined"
                                    sx={{ height: 18, fontSize: "0.65rem", color: "#1976d2", borderColor: "#90caf9" }}
                                  />
                                </Box>
                              </Stack>
                            ) : item.status === "pending" ? (
                              <Typography variant="caption" sx={{ color: "#888", fontStyle: "italic" }}>
                                Pending Super Admin
                              </Typography>
                            ) : (
                              <Typography variant="body2" sx={{ color: "#888" }}>
                                —
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              {formatDate(item.created_at)}
                            </Typography>
                            <Typography variant="caption" sx={{ color: "#666", display: "flex", alignItems: "center", gap: 0.5 }}>
                              <AccessTimeIcon sx={{ fontSize: "0.85rem" }} />
                              {formatTime(item.created_at)}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={statusDisplay}
                              color={statusColor}
                              variant={["DECLINED", "FAILED"].includes(statusDisplay) ? "outlined" : "filled"}
                              sx={{ fontWeight: 700, fontSize: "0.72rem" }}
                            />
                          </TableCell>
                          <TableCell align="center">
                            <Button
                              variant="outlined"
                              size="small"
                              startIcon={<VisibilityIcon />}
                              onClick={() => setSelectedTrail(item)}
                              sx={{
                                textTransform: "none",
                                color: "#666",
                                borderColor: "#ccc",
                                borderRadius: 1.5,
                                fontWeight: 600,
                                "&:hover": {
                                  borderColor: "#9F423C",
                                  color: "#9F423C",
                                  bgcolor: "rgba(159, 66, 60, 0.04)",
                                },
                              }}
                            >
                              Review
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                )}
              </TableBody>
            </Table>
            </TableContainer>
            {filteredTrails.length > 0 && (
              <TablePagination
                rowsPerPageOptions={[5, 10, 25, 50]}
                component="div"
                count={filteredTrails.length}
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={(_, newPage) => setPage(newPage)}
                onRowsPerPageChange={(e) => {
                  setRowsPerPage(parseInt(e.target.value, 10));
                  setPage(0);
                }}
              />
            )}
          </>
        )}
      </Paper>

      {/* Tailored Audit Review Modal Dialog */}
      <Dialog
        open={Boolean(selectedTrail)}
        onClose={() => setSelectedTrail(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ pb: 1, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800, color: "#000000" }}>
              Audit Record Review
            </Typography>
            <Typography variant="caption" sx={{ color: "#666" }}>
              {selectedTrail?.action?.toUpperCase()} • {formatDateTime(selectedTrail?.created_at)}
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setSelectedTrail(null)}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ py: 2.5, px: { xs: 2, sm: 3 } }}>
          {selectedTrail && (
            <Stack spacing={2.5}>
              {/* Top Audit Summary & Reason Card (Unified Archive Style) */}
              {(() => {
                const upperSelectedAct = (selectedTrail.action || "").toUpperCase();
                const isIssueDocument =
                  upperSelectedAct === "ISSUE DOCUMENT" || upperSelectedAct === "PREPARE DOCUMENT";
                const trailReason = (
                  (isIssueDocument
                    ? selectedTrail.details?.purpose || selectedTrail.request_reason || selectedTrail.reason
                    : selectedTrail.request_reason ||
                      selectedTrail.reason ||
                      selectedTrail.details?.archive_reason ||
                      selectedTrail.details?.restore_reason) || ""
                ).trim();
                const decisionReason = (selectedTrail.decision_reason || "").trim();
                const documentPurpose = (selectedTrail.category === "document"
                  ? selectedTrail.details?.purpose || "" : "").trim();
                const isArchiveOrRestore =
                  selectedTrail.action?.toUpperCase().includes("ARCHIVE") ||
                  selectedTrail.action?.toUpperCase().includes("RESTORE");
                const isRoutineDocumentOutcome = ["UPDATE PREPARED DOCUMENT", "DOCUMENT NOT ISSUED"]
                  .includes(upperSelectedAct);
                const showPrimaryReason = isIssueDocument ||
                  (!isRoutineDocumentOutcome && Boolean(trailReason || isArchiveOrRestore));
                const isTwoStep = Boolean(
                  selectedTrail.processed_by_user || selectedTrail.status === "pending"
                );
                const actorRole = formatRole(selectedTrail.requested_by_user?.role);
                const actionMethod = selectedTrail.processed_by_user
                  ? `Admin Request (${(selectedTrail.status || "Processed").replace(/^\w/, (c) => c.toUpperCase())})`
                  : selectedTrail.status === "pending"
                  ? "Admin Request (Pending Approval)"
                  : `Direct Action (${actorRole || "System"})`;
                const showReasonSection = Boolean(
                  showPrimaryReason || decisionReason || documentPurpose
                );

                return (
                  <Box
                    sx={{
                      bgcolor: "#fbf7f6",
                      border: "1px solid #ead8d6",
                      borderRadius: 2,
                      p: 2,
                    }}
                  >
                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: {
                          xs: "1fr",
                          sm: "1fr 1fr",
                          md: "1fr 1fr 1fr",
                        },
                        gap: 2,
                        mb: showReasonSection ? 2 : 0,
                      }}
                    >
                      {/* Performed By / Initiator */}
                      <Box>
                        <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                          {isTwoStep ? "Requested / Performed By" : "Performed By"}
                        </Typography>
                        <Typography sx={{ fontSize: "0.92rem", fontWeight: 700, color: "#000000", mt: 0.3 }}>
                          {getDisplayName(selectedTrail.requested_by_user) || selectedTrail.requested_by || "System"}
                        </Typography>
                        <Typography sx={{ fontSize: "0.75rem", color: "#444" }}>
                          {actorRole}
                          {selectedTrail.request_ip ? ` • IP: ${selectedTrail.request_ip}` : ""}
                        </Typography>
                      </Box>

                      {/* Approved By (shown beside Performed By for Admin requests) */}
                      {isTwoStep && (
                        <Box>
                          <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                            Approved By
                          </Typography>
                          {selectedTrail.processed_by_user ? (
                            <>
                              <Typography sx={{ fontSize: "0.92rem", fontWeight: 700, color: "#000000", mt: 0.3 }}>
                                {getDisplayName(selectedTrail.processed_by_user)}
                              </Typography>
                              <Typography sx={{ fontSize: "0.75rem", color: "#444" }}>
                                Super Admin
                                {selectedTrail.processed_ip ? ` • IP: ${selectedTrail.processed_ip}` : ""}
                              </Typography>
                            </>
                          ) : (
                            <Typography sx={{ fontSize: "0.88rem", fontWeight: 600, color: "#777", fontStyle: "italic", mt: 0.3 }}>
                              Pending Super Admin Review
                            </Typography>
                          )}
                        </Box>
                      )}

                      {/* Date & Time */}
                      <Box>
                        <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                          Date &amp; Time
                        </Typography>
                        <Typography sx={{ fontSize: "0.92rem", fontWeight: 700, color: "#000000", mt: 0.3 }}>
                          {formatDateTime(selectedTrail.created_at)}
                        </Typography>
                        {selectedTrail.processed_by_user && selectedTrail.processed_at && (
                          <Typography sx={{ fontSize: "0.75rem", color: "#444" }}>
                            Processed: {formatDateTime(selectedTrail.processed_at)}
                          </Typography>
                        )}
                      </Box>

                      {/* Action Method */}
                      <Box>
                        <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                          Action Method
                        </Typography>
                        <Typography sx={{ fontSize: "0.88rem", fontWeight: 600, color: "#000000", mt: 0.3 }}>
                          {actionMethod}
                        </Typography>
                      </Box>

                      {/* Target / Subject */}
                      <Box>
                        <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                          Subject / Target
                        </Typography>
                        {(() => {
                          const selectedTargetInfo = getSubjectTargetInfo(selectedTrail);
                          return (
                            <>
                              <Typography sx={{ fontSize: "0.88rem", fontWeight: 700, color: "#000000", mt: 0.3 }}>
                                {selectedTargetInfo.primary}
                              </Typography>
                              {selectedTargetInfo.context && (
                                <Typography sx={{ fontSize: "0.75rem", color: "#444" }}>
                                  {selectedTargetInfo.context}
                                </Typography>
                              )}
                              {selectedTargetInfo.refId && (
                                <Typography sx={{ fontSize: "0.75rem", color: "#444" }}>
                                  Ref: {selectedTargetInfo.refId}
                                </Typography>
                              )}
                            </>
                          );
                        })()}
                      </Box>

                      {/* Status */}
                      <Box>
                        <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#555" }}>
                          Status
                        </Typography>
                        <Typography sx={{ fontSize: "0.88rem", fontWeight: 700, color: "#000000", mt: 0.3, textTransform: "uppercase" }}>
                          {getAuditStatus(selectedTrail).label}
                        </Typography>
                      </Box>
                    </Box>

                    {showReasonSection && (
                      <>
                        <Divider sx={{ borderColor: "#ead8d6", mb: 1.5 }} />
                        <Stack spacing={1.5}>
                          {showPrimaryReason && <Box>
                            <Typography sx={{ fontWeight: 800, fontSize: "0.85rem", color: "#000000", mb: 0.75 }}>
                              {isIssueDocument ? "Purpose" : "Reason"}
                            </Typography>
                            <Box
                              sx={{
                                bgcolor: "#ffffff",
                                border: "1px solid #d7c7c5",
                                borderRadius: 1.5,
                                p: 1.5,
                                minHeight: 54,
                              }}
                            >
                              <Typography
                                sx={{
                                  fontSize: "0.92rem",
                                  color: trailReason ? "#000000" : "#555555",
                                  fontStyle: trailReason ? "normal" : "italic",
                                  whiteSpace: "pre-wrap",
                                  wordBreak: "break-word",
                                }}
                              >
                                {trailReason || (isIssueDocument ? "No purpose recorded." : "No reason recorded.")}
                              </Typography>
                            </Box>
                          </Box>}

                          {documentPurpose && !isIssueDocument && documentPurpose !== trailReason && (
                            <Box>
                              <Typography sx={{ fontWeight: 800, fontSize: "0.85rem", color: "#000000", mb: 0.75 }}>
                                Purpose
                              </Typography>
                              <Typography sx={{ bgcolor: "#fff", border: "1px solid #d7c7c5", borderRadius: 1.5,
                                p: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                                {documentPurpose}
                              </Typography>
                            </Box>
                          )}

                          {decisionReason && (
                            <Box>
                              <Typography sx={{ fontWeight: 800, fontSize: "0.85rem", color: "#000000", mb: 0.75 }}>
                                Approver Decision / Remarks
                              </Typography>
                              <Box
                                sx={{
                                  bgcolor: "#ffffff",
                                  border: "1px solid #d7c7c5",
                                  borderRadius: 1.5,
                                  p: 1.5,
                                  minHeight: 48,
                                }}
                              >
                                <Typography
                                  sx={{
                                    fontSize: "0.92rem",
                                    color: "#000000",
                                    whiteSpace: "pre-wrap",
                                    wordBreak: "break-word",
                                  }}
                                >
                                  {decisionReason}
                                </Typography>
                              </Box>
                            </Box>
                          )}
                        </Stack>
                      </>
                    )}
                  </Box>
                );
              })()}

              {/* Card 2: DEDICATED AUTHENTICATION / LOGIN DETAILS */}
              {(selectedTrail.action?.includes("LOGIN") || selectedTrail.action?.includes("LOGOUT") || selectedTrail.action?.includes("PASSWORD CHANGE") || selectedTrail.action?.includes("ACCOUNT SETUP")) && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: selectedTrail.status === "failed" ? "#fff5f5" : "#f0fdf4", borderColor: selectedTrail.status === "failed" ? "#fecaca" : "#bbf7d0" }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5, color: selectedTrail.status === "failed" ? "#b91c1c" : "#15803d" }}>
                    Authentication & Session Details
                  </Typography>
                  <Stack spacing={1.5}>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>
                        {selectedTrail.status === "failed" ? "Attempted Account" : "Account"}
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>
                        {getAuthAccountDisplay(selectedTrail)}
                      </Typography>
                    </Box>
                    {isPortalAuthAction(selectedTrail.action) && (
                      <Box>
                        <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Access Location</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>System Portal</Typography>
                      </Box>
                    )}
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Authentication Result</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: selectedTrail.status === "failed" ? "#dc2626" : "#16a34a" }}>
                        {(() => {
                          const act = (selectedTrail.action || "").toUpperCase();
                          if (selectedTrail.status === "failed") {
                            return act.includes("LOCKOUT") ? "Blocked by Login Cooldown" : "Failed Login Attempt";
                          }
                          if (act.includes("LOGOUT")) return "Signed Out";
                          if (act.includes("ACCOUNT SETUP")) return "Initial Password Setup Completed";
                          if (act.includes("PASSWORD CHANGE")) return "Password Updated";
                          return "Successful Login";
                        })()}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>User Role</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#4338ca" }}>
                        {formatRole(selectedTrail.details?.role || selectedTrail.requested_by_user?.role || (selectedTrail.status === "failed" ? "Unknown" : "Admin"))}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Client Network IP</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.request_ip || "127.0.0.1"}</Typography>
                    </Box>
                    {(selectedTrail.request_reason || selectedTrail.reason) && (
                      <Box>
                        <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>
                          {selectedTrail.status === "failed" ? "Failure Reason" : "Session Note"}
                        </Typography>
                        <Typography variant="body2" sx={{ color: selectedTrail.status === "failed" ? "#dc2626" : "#222", fontWeight: 700 }}>
                          {selectedTrail.request_reason || selectedTrail.reason}
                        </Typography>
                      </Box>
                    )}
                  </Stack>
                </Paper>
              )}

              {/* Card 3: DEDICATED DATA EXPORT / IMPORT DETAILS */}
              {(selectedTrail.action?.includes("EXPORT") || selectedTrail.action?.includes("IMPORT")) && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: "#faf5ff", borderColor: "#e9d5ff" }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5, color: "#6b21a8" }}>
                    Data Export / Import Summary
                  </Typography>
                  <Stack spacing={1.5}>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Operation</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.action}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Database Subject</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>Resident Population Dataset</Typography>
                    </Box>
                    {selectedTrail.details?.file_type && (
                      <Box>
                        <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>File Format</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.details.file_type}</Typography>
                      </Box>
                    )}
                    {selectedTrail.details?.total_records !== undefined && (
                      <Box>
                        <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Total Records Exported</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "#047857" }}>{selectedTrail.details.total_records} residents</Typography>
                      </Box>
                    )}
                    {selectedTrail.details?.created_records !== undefined && (
                      <Box>
                        <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>New Records Created</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "#047857" }}>{selectedTrail.details.created_records} residents</Typography>
                      </Box>
                    )}
                  </Stack>
                </Paper>
              )}

              {/* Card 4: DEDICATED DOCUMENT ISSUANCE DETAILS */}
              {(selectedTrail.category === "document" || selectedTrail.type === "document" || selectedTrail.action?.includes("DOCUMENT")) && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: "#faf5ff", borderColor: "#d8b4fe" }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5, color: "#6b21a8" }}>
                    Document Issuance Summary
                  </Typography>
                  <Stack spacing={1.5}>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Document Type</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.details?.document_type || "Barangay Certificate"}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Purpose of Request</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.details?.purpose || "General Requirement"}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Recipient Resident</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.details?.recipient_name || selectedTrail.target_name || selectedTrail.resident_name}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Resident No</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.details?.resident_no || selectedTrail.target_id || "-"}</Typography>
                    </Box>
                  </Stack>
                </Paper>
              )}

              {/* Card 5: DEDICATED ACCOUNT & SETTINGS DETAILS */}
              {(["account", "settings"].includes(selectedTrail.category || selectedTrail.type) || selectedTrail.action?.includes("ACCOUNT") || selectedTrail.action?.includes("ROLE") || selectedTrail.action?.includes("PASSWORD") || selectedTrail.action?.includes("SETTINGS") || selectedTrail.action?.includes("PROFILE")) && !selectedTrail.action?.includes("LOGIN") && !selectedTrail.action?.includes("LOGOUT") && !selectedTrail.action?.includes("PASSWORD CHANGE") && !selectedTrail.action?.includes("ACCOUNT SETUP") && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: "#f5f3ff", borderColor: "#c4b5fd" }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5, color: "#4c1d95" }}>
                    Account & Profile Operation Details
                  </Typography>
                  <Stack spacing={1.5}>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Account Name</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.target_name || selectedTrail.details?.username || "-"}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Action Performed</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#222" }}>{selectedTrail.action}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Role</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: "#4338ca" }}>
                        {formatRole(selectedTrail.details?.role || selectedTrail.requested_by_user?.role || "Super Admin")}
                      </Typography>
                    </Box>
                    {selectedTrail.details?.old_role && (
                      <Box>
                        <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>Previous Role</Typography>
                        <Typography variant="body2">{formatRole(selectedTrail.details.old_role)}</Typography>
                      </Box>
                    )}
                    {selectedTrail.details?.new_role && (
                      <Box>
                        <Typography variant="caption" sx={{ color: "#666", display: "block", fontWeight: 600 }}>New Assigned Role</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "#4338ca" }}>{formatRole(selectedTrail.details.new_role)}</Typography>
                      </Box>
                    )}
                  </Stack>
                </Paper>
              )}

              {/* Card 6: Profile & Census Data Comparison Table (for updates) */}
              {getReviewRows(selectedTrail).length > 0 && !selectedTrail.action?.includes("LOGIN") && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5, color: "#000000" }}>
                    Data Changes & Profile Comparison
                  </Typography>
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: "1.2fr 1fr 1fr",
                      gap: 1,
                      mb: 1,
                    }}
                  >
                    <Typography variant="caption" sx={{ color: "#666", fontWeight: 700 }}>
                      Field
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#666", fontWeight: 700 }}>
                      Original / Before
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#666", fontWeight: 700 }}>
                      Proposed / Resulting
                    </Typography>
                  </Box>
                  <Divider sx={{ mb: 1.2 }} />
                  <Stack spacing={0.8}>
                    {getReviewRows(selectedTrail).map((row) => (
                      <Box
                        key={row.key}
                        sx={{
                          display: "grid",
                          gridTemplateColumns: "1.2fr 1fr 1fr",
                          gap: 1,
                          p: 1,
                          borderRadius: 1,
                          bgcolor: row.changed ? "#fff8ef" : "transparent",
                          border: row.changed
                            ? "1px solid #f0d8b5"
                            : "1px solid transparent",
                        }}
                      >
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "#333" }}>
                          {row.label}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "#555", whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                          {formatValue(row.before, row.key)}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{
                            color: row.changed ? "#9F423C" : "#111",
                            fontWeight: row.changed ? 700 : 500,
                            whiteSpace: "pre-line",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {formatValue(row.after, row.key)}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                </Paper>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", pb: 2.5 }}>
          <Button
            variant="outlined"
            onClick={() => setSelectedTrail(null)}
            sx={{
              textTransform: "none",
              borderRadius: 2,
              fontWeight: 600,
              color: "#64748b",
              borderColor: "#cbd5e1",
              px: 4,
              "&:hover": { borderColor: "#94a3b8", bgcolor: "#f8fafc" },
            }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default SuperAdminTrails;

