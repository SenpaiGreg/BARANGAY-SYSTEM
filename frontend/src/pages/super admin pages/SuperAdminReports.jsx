import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Collapse,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  FormControlLabel,
  FormGroup,
  Grid,
  Paper,
  Popover,
  IconButton,
  Stack,
  Typography,
  Select,
  MenuItem,
  FormControl,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import Groups2OutlinedIcon from "@mui/icons-material/Groups2Outlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
// removed Insights icon from analytics cards per UI request
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import API from "../../api/axiosConfig";
import CloseIcon from '@mui/icons-material/Close';

const chartColors = [
  "#9F423C",
  "#5D7FA3",
  "#6E8C6B",
  "#C9A227",
  "#8A6FB5",
  "#D98B84",
  "#3E6B7A",
  "#B56B3A",
];

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const dataItem = payload[0];
    const name = label || dataItem.name;
    const value = dataItem.value;
    const color = dataItem.payload?.fill || dataItem.color || "#9F423C";

    return (
      <Box
        sx={{
          bgcolor: "#ffffff",
          border: "1px solid #d0d7de",
          borderRadius: 0,
          boxShadow: "0 4px 16px rgba(0, 0, 0, 0.14)",
          px: 1.5,
          py: 1,
          pointerEvents: "none",
          minWidth: 100,
          zIndex: 9999,
        }}
      >
        <Typography
          sx={{
            fontWeight: 700,
            fontSize: "0.85rem",
            color: "#111111",
            mb: 0.4,
            display: "flex",
            alignItems: "center",
            gap: 0.8,
            WebkitFontSmoothing: "antialiased",
          }}
        >
          <Box
            sx={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              bgcolor: color,
              flexShrink: 0,
            }}
          />
          {name}
        </Typography>
        <Typography sx={{ fontWeight: 700, fontSize: "0.85rem", color: "#444" }}>
          Value: <span style={{ color: "#111", fontWeight: 800 }}>{value}</span>
        </Typography>
      </Box>
    );
  }
  return null;
};

const analyticsCategories = [
  {
    key: "age",
    label: "Age Distribution",
    description: "Age demographic breakdown of residents.",
    getValue: (resident) => {
      if (!resident.birth_date) return null;
      const age = new Date().getFullYear() - new Date(resident.birth_date).getFullYear();
      if (age <= 17) return "0-17";
      if (age <= 30) return "18-30";
      if (age <= 59) return "31-59";
      return "60 & up";
    },
    options: ["0-17", "18-30", "31-59", "60 & up"],
    chartType: "bar",
    span: 2,
  },
  {
    key: "employment_status",
    label: "Employment Status",
    description: "Employment categories recorded for residents.",
    getValue: (resident) => resident.employment_status,
    options: ["Student", "Employed", "Unemployed", "Out of School"],
  },
  {
    key: "gender",
    label: "Gender",
    description: "Male and female distribution across resident records.",
    getValue: (resident) => resident.gender,
    options: ["Male", "Female"],
  },
  {
    key: "civil_status",
    label: "Civil Status",
    description: "Resident marital status distribution.",
    getValue: (resident) => resident.civil_status,
    options: ["Single", "Married", "Widowed"],
  },
  {
    key: "life_status",
    label: "Life Status",
    description: "Alive and deceased resident totals.",
    getValue: (resident) => resident.life_status,
    options: ["Alive", "Deceased"],
  },
  {
    key: "sector",
    label: "Sector",
    description: "Sector categories such as Senior Citizen, PWD, and Single Parent.",
    getValue: (resident) => resident.sector,
    options: ["Senior Citizen", "PWD", "Single Parent"],
  },
];

const countByCategory = (items, category) => {
  const counts = {};
  category.options.forEach(opt => {
    counts[opt] = 0;
  });

  items.forEach((item) => {
    const rawVal = category.getValue(item);
    const text = String(rawVal ?? "").trim();

    if (category.options.includes(text)) {
      counts[text]++;
    }
  });

  return Object.entries(counts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => {
      if (category.chartType === "bar") return 0; // Preserve option order for Bar Charts
      return b.value - a.value;
    });
};



const sanitizeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const allCategoryKeys = analyticsCategories.map((category) => category.key);

function SuperAdminReports() {
  const [residents, setResidents] = useState([]);
  const [households, setHouseholds] = useState([]);
  const [documentPurposes, setDocumentPurposes] = useState([]);
  const [documentTimeFilter, setDocumentTimeFilter] = useState("all_time");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [barMetric, setBarMetric] = useState("age");
  const [cursorPos, setCursorPos] = useState(undefined);

  const [visibleCategories, setVisibleCategories] = useState(() =>
    Object.fromEntries(allCategoryKeys.map((key) => [key, true])),
  );
  const [categorySelections, setCategorySelections] = useState({});
  const [filterAnchors, setFilterAnchors] = useState({});
  const [showFilters, setShowFilters] = useState(false);
  const [openPdfModal, setOpenPdfModal] = useState(false);
  const [pdfPrintOptions, setPdfPrintOptions] = useState(() => ({
    includeSummary: true,
    includeDocumentPurposes: true,
    categories: Object.fromEntries(allCategoryKeys.map((key) => [key, true])),
  }));

  const openFilter = (key, event) => {
    setFilterAnchors((prev) => ({ ...prev, [key]: event.currentTarget }));
  };

  const closeFilter = (key) => {
    setFilterAnchors((prev) => ({ ...prev, [key]: null }));
  };

  const fetchReports = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [residentResponse, householdResponse, summaryResponse] =
        await Promise.all([
          API.get("/residents/"),
          API.get("/households/"),
          API.get("/stats/summary/"),
        ]);

      if (residentResponse.data?.success) {
        setResidents(residentResponse.data.residents || []);
      }

      if (householdResponse.data?.success) {
        setHouseholds(householdResponse.data.households || []);
      }

      if (!summaryResponse.data?.success) {
        setErrorMsg("Some summary data could not be loaded.");
      }
    } catch (error) {
      console.error("Failed to fetch reports data:", error);
      setErrorMsg("Unable to load analytics right now.");
    } finally {
      setLoading(false);
    }
  };

  const fetchDocumentStats = async () => {
    try {
      const response = await API.get(`/stats/documents/?time_filter=${documentTimeFilter}`);
      if (response.data?.success) {
        setDocumentPurposes(response.data.stats?.document_purposes || []);
      }
    } catch (error) {
      console.error("Failed to fetch document stats:", error);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  useEffect(() => {
    fetchDocumentStats();
  }, [documentTimeFilter]);

  const activeResidents = useMemo(
    () => residents.filter((r) => r.status !== "inactive" && !r.is_archived),
    [residents],
  );

  const activeHouseholds = useMemo(
    () => households.filter((h) => h.status !== "inactive" && !h.is_archived),
    [households],
  );

  const stats = useMemo(() => {
    const residentCount = activeResidents.length;
    const householdCount = activeHouseholds.length;
    const familyCount = activeHouseholds.reduce((total, household) => {
      if (!household.household_head_resident) return total;
      const uniqueHeads = new Set([
        household.household_head_resident.id,
        ...(household.member_relationships || []).map((m) => m.family_head_id).filter(Boolean),
      ]);
      return total + uniqueHeads.size;
    }, 0);

    return {
      residentCount,
      householdCount,
      familyCount,
    };
  }, [activeHouseholds, activeResidents]);

  const categoryData = useMemo(() => {
    return analyticsCategories.map((category) => {
      const data = countByCategory(activeResidents, category);
      const total = data.reduce((sum, item) => sum + item.value, 0);

      return {
        ...category,
        data,
        total,
      };
    });
  }, [activeResidents]);

  useEffect(() => {
    if (!categoryData.length) return;

    setCategorySelections((prev) => {
      const next = {};

      categoryData.forEach((category) => {
        const values = category.data.map((item) => item.name);
        const previousSelection = prev[category.key] || [];
        const filteredSelection = previousSelection.filter((value) =>
          values.includes(value),
        );

        next[category.key] =
          filteredSelection.length > 0 ? filteredSelection : values;
      });

      return next;
    });
  }, [categoryData]);

  const visibleCategoryData = useMemo(
    () =>
      categoryData.filter((category) => visibleCategories[category.key]),
    [categoryData, visibleCategories],
  );

  const filteredCategoryData = useMemo(() => {
    return visibleCategoryData.map((category) => {
      const selectedValues = categorySelections[category.key] || [];
      const filteredData = category.data.filter((item) =>
        selectedValues.includes(item.name),
      );

      return {
        ...category,
        originalData: category.data,
        data: filteredData,
        total: filteredData.reduce((sum, item) => sum + item.value, 0),
        selectedValues,
      };
    });
  }, [categorySelections, visibleCategoryData]);

  const allTypesChecked = analyticsCategories.every(
    (category) => visibleCategories[category.key],
  );
  const someTypesChecked = analyticsCategories.some(
    (category) => visibleCategories[category.key],
  );

  const handleToggleAllTypes = (checked) => {
    const next = Object.fromEntries(
      allCategoryKeys.map((key) => [key, checked]),
    );
    setVisibleCategories(next);
  };

  const handleToggleCategory = (key) => {
    setVisibleCategories((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleCategorySelectionToggle = (categoryKey, value) => {
    setCategorySelections((prev) => {
      const current = prev[categoryKey] || [];
      const nextValues = current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value];

      return {
        ...prev,
        [categoryKey]: nextValues,
      };
    });
  };

  const toggleAllCategoryValues = (categoryKey, values, checked) => {
    setCategorySelections((prev) => ({
      ...prev,
      [categoryKey]: checked ? values : [],
    }));
  };

  const handlePdf = (options = pdfPrintOptions) => {
    const reportWindow = window.open("", "_blank", "width=900,height=700");

    if (!reportWindow) {
      setErrorMsg("Popup blocked. Allow popups to export the PDF report.");
      return;
    }

    const includeSummary = options?.includeSummary ?? true;
    const categoriesToPrint = filteredCategoryData.filter(
      (cat) => !options?.categories || options.categories[cat.key]
    );

    reportWindow.document.write(`
      <html>
        <head>
          <title>Reports & Analytics</title>
          <style>
            body { font-family: Arial, sans-serif; color: #111; padding: 32px; }
            h1 { margin: 0 0 8px; font-size: 28px; }
            p { margin: 0 0 16px; color: #555; }
            .meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 20px 0; }
            .card { border: 1px solid #d8dde3; border-radius: 12px; padding: 16px; }
            .label { font-size: 12px; text-transform: uppercase; letter-spacing: .08em; color: #666; }
            .value { font-size: 22px; font-weight: 700; margin-top: 6px; }
            .section { margin-top: 24px; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; }
            th, td { border: 1px solid #d8dde3; padding: 10px 12px; text-align: left; }
            th { background: #f7f8fa; }
            ul { margin: 0; padding-left: 18px; }
          </style>
        </head>
        <body>
          <h1>Reports & Analytics</h1>
          ${
            includeSummary
              ? `
          <div class="meta">
            <div class="card"><div class="label">Total Residents</div><div class="value">${sanitizeHtml(
              stats.residentCount,
            )}</div></div>
            <div class="card"><div class="label">Total Households</div><div class="value">${sanitizeHtml(
              stats.householdCount,
            )}</div></div>
            <div class="card"><div class="label">Total Families</div><div class="value">${sanitizeHtml(
              stats.familyCount,
            )}</div></div>
          </div>`
              : ""
          }
          ${categoriesToPrint
        .map(
          (category) => `
                <div class="section">
                  <h2>${sanitizeHtml(category.label)}</h2>
                  <p>${sanitizeHtml(category.description)}</p>
                  <table>
                    <thead>
                      <tr><th>Color / Category</th><th>Total</th></tr>
                    </thead>
                    <tbody>
                      ${category.data
              .map(
                (item, index) => `
                            <tr>
                              <td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${chartColors[index % chartColors.length]};margin-right:8px;vertical-align:middle;"></span>${sanitizeHtml(
                  item.name,
                )}</td>
                              <td>${sanitizeHtml(item.value)}</td>
                            </tr>
                          `,
              )
              .join("")}
                    </tbody>
                  </table>
                </div>
              `,
        )
        .join("")}
          ${
            options?.includeDocumentPurposes && documentPurposes.length > 0
              ? `
                <div class="section">
                  <h2>Document Request Purposes</h2>
                  <p>Analytics on why residents request documents.</p>
                  <table>
                    <thead>
                      <tr><th>Purpose</th><th>Total</th></tr>
                    </thead>
                    <tbody>
                      ${documentPurposes
                        .map(
                          (item) => `
                            <tr>
                              <td>${sanitizeHtml(item.purpose)}</td>
                              <td>${sanitizeHtml(item.count)}</td>
                            </tr>
                          `,
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>
              `
              : ""
          }
        </body>
      </html>
    `);
    reportWindow.document.close();
    reportWindow.focus();
    reportWindow.print();

  };

  const handleRefresh = () => {
    fetchReports();
  };

  return (
    <Box
      sx={{
        width: "100%",
        boxSizing: "border-box",
        px: { xs: 3, sm: 4, md: 5 },
        py: { xs: 3, md: 4 },
        bgcolor: "#f9fafc",
        minHeight: "100vh",
        overflowX: "hidden",
      }}
    >
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: "bold" }}>
          Reports & Analytics
        </Typography>
      </Box>

      <Paper
        sx={{
          p: { xs: 2.5, md: 3 },
          mb: 4,
          borderRadius: 3,
          border: "1px solid #e9ecef",
          boxShadow: "none",
          overflow: "hidden",
          maxWidth: "100%",
        }}
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: { xs: "flex-start", sm: "center" },
            gap: 2,
            mb: 2.5,
            flexWrap: "wrap",
          }}
        >
          <Box sx={{ minWidth: 0, display: "flex", alignItems: "center", gap: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 800, color: "#111" }}>
              Analytics Filters
            </Typography>
            <Button
              onClick={() => setShowFilters((prev) => !prev)}
              startIcon={<FilterAltOutlinedIcon />}
              sx={{
                bgcolor: showFilters ? "#e8e4e3" : "#f4f0ef",
                color: "#6c6c6c",
                textTransform: "none",
                borderRadius: "6px",
                px: 3,
                py: 1,
                fontWeight: 600,
                "&:hover": { bgcolor: "#e8e4e3" },
              }}
            >
              Filter
            </Button>
          </Box>

          <Stack direction="row" spacing={1.2} sx={{ flexWrap: "wrap" }}>
            <Button
              variant="contained"
              startIcon={<PictureAsPdfOutlinedIcon />}
              onClick={() => setOpenPdfModal(true)}
              sx={{ bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" } }}
            >
              PDF
            </Button>
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={handleRefresh}
              disabled={loading}
              sx={{ borderColor: "#9F423C", color: "#9F423C" }}
            >
              Refresh
            </Button>
          </Stack>
        </Box>

        <Divider sx={{ mb: 3 }} />

        <Collapse in={showFilters}>
          <Box sx={{ mb: 3 }}>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={allTypesChecked}
                    indeterminate={!allTypesChecked && someTypesChecked}
                    onChange={(event) => handleToggleAllTypes(event.target.checked)}
                    sx={{ color: "#9F423C", "&.Mui-checked": { color: "#9F423C" } }}
                  />
                }
                label="All Types"
              />
              {analyticsCategories.map((category) => (
                <FormControlLabel
                  key={category.key}
                  control={
                    <Checkbox
                      checked={Boolean(visibleCategories[category.key])}
                      onChange={() => handleToggleCategory(category.key)}
                      sx={{ color: "#9F423C", "&.Mui-checked": { color: "#9F423C" } }}
                    />
                  }
                  label={category.label}
                />
              ))}
            </Box>
          </Box>
        </Collapse>

        {errorMsg && (
          <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2 }}>
            {errorMsg}
          </Alert>
        )}


        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              md: "repeat(3, minmax(0, 1fr))",
            },
            gap: 2.5,
            mb: 3,
          }}
        >
          <Paper sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', p: 2.2, borderRadius: 2, boxShadow: "none", border: "1px solid #eef1f4", height: "100%", boxSizing: "border-box", minHeight: { md: 120 }, overflow: "hidden" }}>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: '100%' }}>
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ color: "#666", fontWeight: 600 }}>Total Residents</Typography>
              </Box>
              <PeopleAltOutlinedIcon sx={{ color: "#9F423C", ml: 1 }} />
            </Box>
            <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800, color: "#111", width: '100%' }}>
              {stats.residentCount.toLocaleString()}
            </Typography>
          </Paper>

          <Paper sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', p: 2.2, borderRadius: 2, boxShadow: "none", border: "1px solid #eef1f4", height: "100%", boxSizing: "border-box", minHeight: { md: 120 }, overflow: "hidden" }}>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: '100%' }}>
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ color: "#666", fontWeight: 600 }}>Total Households</Typography>
              </Box>
              <HomeOutlinedIcon sx={{ color: "#5D7FA3", ml: 1 }} />
            </Box>
            <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800, color: "#111", width: '100%' }}>
              {stats.householdCount.toLocaleString()}
            </Typography>
          </Paper>

          <Paper sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', p: 2.2, borderRadius: 2, boxShadow: "none", border: "1px solid #eef1f4", height: "100%", boxSizing: "border-box", minHeight: { md: 120 }, overflow: "hidden" }}>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: '100%' }}>
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ color: "#666", fontWeight: 600 }}>Total Families</Typography>
              </Box>
              <Groups2OutlinedIcon sx={{ color: "#6E8C6B", ml: 1 }} />
            </Box>
            <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800, color: "#111", width: '100%' }}>
              {stats.familyCount.toLocaleString()}
            </Typography>
          </Paper>
        </Box>



        {/* Analytics cards: two columns on md+ and single column on small screens */}
        {filteredCategoryData.length > 0 ? (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
              gap: 2.5,
              mb: 3,
            }}
          >
            {filteredCategoryData.map((category) => {
              const allSelected =
                category.originalData.length > 0 &&
                category.selectedValues.length === category.originalData.length;
              const someSelected =
                category.selectedValues.length > 0 &&
                category.selectedValues.length < category.originalData.length;

              return (
                <Paper
                  key={category.key}
                  sx={{
                    gridColumn: category.span ? { md: `span ${category.span}` } : undefined,
                    p: { xs: 2, md: 2.5 },
                    borderRadius: 2,
                    boxShadow: "none",
                    border: "1px solid #eef1f4",
                    minWidth: 0,
                    position: "relative",
                    minHeight: { md: 420 },
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: { xs: "flex-start", md: "center" },
                      justifyContent: "space-between",
                      gap: 2,
                      flexWrap: "wrap",
                      mb: 1.2,
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 800, whiteSpace: "nowrap" }}>
                        {category.label}
                      </Typography>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={(e) => openFilter(category.key, e)}
                        sx={{ ml: 1, borderColor: "#eef1f4", color: "#333", textTransform: 'none' }}
                      >
                        Filter
                      </Button>
                    </Box>

                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                      <Chip size="small" label={`Total: ${category.total.toLocaleString()}`} />
                    </Box>

                    <Popover
                      open={Boolean(filterAnchors[category.key])}
                      anchorEl={filterAnchors[category.key]}
                      onClose={() => closeFilter(category.key)}
                      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                      transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                      disableScrollLock
                    >
                      <Box sx={{ p: 2, minWidth: 220 }}>
                        <FormControlLabel
                          control={
                            <Checkbox
                              checked={allSelected}
                              indeterminate={!allSelected && someSelected}
                              onChange={(event) =>
                                toggleAllCategoryValues(
                                  category.key,
                                  category.originalData.map((item) => item.name),
                                  event.target.checked,
                                )
                              }
                              sx={{ color: "#9F423C" }}
                            />
                          }
                          label="All"
                          sx={{ display: 'block', mb: 1 }}
                        />

                        <Divider sx={{ my: 1 }} />

                        {category.originalData.map((item) => (
                          <FormControlLabel
                            key={`${category.key}-${item.name}-popover`}
                            control={
                              <Checkbox
                                checked={(category.selectedValues || []).includes(item.name)}
                                onChange={() => handleCategorySelectionToggle(category.key, item.name)}
                                sx={{ color: "#9F423C" }}
                              />
                            }
                            label={item.name}
                            sx={{ display: 'block' }}
                          />
                        ))}
                      </Box>
                    </Popover>
                  </Box>
                  <Typography sx={{ color: "#666", mb: 2 }}>
                    {category.description}
                  </Typography>

                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: { xs: "1fr", md: category.chartType === "bar" ? "1fr" : "1.15fr 0.85fr" },
                      gap: 2,
                      alignItems: "center",
                      minWidth: 0,
                    }}
                  >
                    <Box sx={{ minWidth: 0, height: { xs: 240, md: 320 }, position: "relative" }}>
                      <ResponsiveContainer width="99%" height="100%" minWidth={1} minHeight={1}>
                        {category.chartType === "bar" ? (
                          <BarChart
                            data={category.total === 0 ? [{ name: "No Data", value: 1 }] : category.data}
                            margin={{ top: 20, right: 30, left: 0, bottom: 5 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                            <XAxis dataKey="name" tick={{ fill: '#666', fontSize: 12 }} axisLine={false} tickLine={false} />
                            <YAxis allowDecimals={false} tick={{ fill: '#666', fontSize: 12 }} axisLine={false} tickLine={false} />
                            {category.total > 0 && (
                              <Tooltip
                                content={<CustomTooltip />}
                                position={cursorPos}
                                isAnimationActive={false}
                                cursor={{ fill: 'rgba(0,0,0,0.04)' }}
                                wrapperStyle={{
                                  pointerEvents: 'none',
                                  outline: 'none',
                                  zIndex: 1000,
                                }}
                              />
                            )}
                            <Bar
                              dataKey="value"
                              fill="#9F423C"
                              radius={[4, 4, 0, 0]}
                              barSize={40}
                              isAnimationActive={false}
                            >
                              {category.total === 0 ? (
                                <Cell fill="#f0f0f0" />
                              ) : (
                                category.data.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} />
                                ))
                              )}
                            </Bar>
                          </BarChart>
                        ) : (
                          <PieChart
                            onMouseMove={(state) => {
                              if (state && typeof state.chartX === "number" && typeof state.chartY === "number") {
                                setCursorPos({ x: state.chartX + 15, y: state.chartY - 10 });
                              }
                            }}
                          >
                            <Pie
                              data={category.total === 0 ? [{ name: "No Data", value: 1 }] : category.data}
                              dataKey="value"
                              nameKey="name"
                              outerRadius={92}
                              stroke="none"
                              isAnimationActive={false}
                            >
                              {category.total === 0 ? (
                                <Cell fill="#f0f0f0" />
                              ) : (
                                category.data.map((entry, index) => (
                                  <Cell
                                    key={`${category.key}-${entry.name}`}
                                    fill={chartColors[index % chartColors.length]}
                                  />
                                ))
                              )}
                            </Pie>
                            {category.total > 0 && (
                              <Tooltip
                                content={<CustomTooltip />}
                                position={cursorPos}
                                isAnimationActive={false}
                                wrapperStyle={{
                                  pointerEvents: 'none',
                                  outline: 'none',
                                  zIndex: 1000,
                                }}
                              />
                            )}
                          </PieChart>
                        )}
                      </ResponsiveContainer>
                    </Box>
                    {category.chartType !== "bar" && (
                      <Stack spacing={1} sx={{ minWidth: 0 }}>
                        {category.data.length > 0 ? (
                          category.data.map((item, index) => (
                            <Box
                              key={`${category.key}-${item.name}`}
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 1.5,
                                p: 1,
                                borderRadius: 1.5,
                                border: "1px solid #eef1f4",
                                minWidth: 0,
                              }}
                            >
                              <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                                <Box
                                  sx={{
                                    width: 12,
                                    height: 12,
                                    borderRadius: "50%",
                                    bgcolor: chartColors[index % chartColors.length],
                                    flexShrink: 0,
                                  }}
                                />
                                <Typography sx={{ fontWeight: 600, color: "#333" }} noWrap>
                                  {item.name}
                                </Typography>
                              </Box>
                              <Typography sx={{ fontWeight: 800, color: "#111" }}>
                                {item.value}
                              </Typography>
                            </Box>
                          ))
                        ) : (
                          <Typography sx={{ color: "#777" }}>No data to display.</Typography>
                        )}
                      </Stack>
                    )}
                  </Box>
                </Paper>
              );
            })}
          </Box>
        ) : (
          <Paper sx={{ p: 3, borderRadius: 2, border: "1px solid #eef1f4", boxShadow: "none" }}>
            <Typography sx={{ color: "#666" }}>
              Select at least one analytics type to display the chart cards.
            </Typography>
          </Paper>
        )}
      </Paper>

      {/* Document Purposes Section */}
      <Paper sx={{ p: 4, mb: 4, borderRadius: 3, border: "1px solid #e9ecef", boxShadow: "0px 4px 20px rgba(0,0,0,0.03)" }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800, color: "#111" }}>
              Document Request Purposes
            </Typography>
            <Typography variant="body2" sx={{ color: "#666" }}>
              Analytics on why residents request documents.
            </Typography>
          </Box>
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <Select
              value={documentTimeFilter}
              onChange={(e) => setDocumentTimeFilter(e.target.value)}
              displayEmpty
              sx={{ bgcolor: '#fff', borderRadius: 2, fontSize: '0.85rem', fontWeight: 600, color: '#333' }}
            >
              <MenuItem value="all_time" sx={{ fontSize: '0.85rem' }}>All Time</MenuItem>
              <MenuItem value="this_month" sx={{ fontSize: '0.85rem' }}>This Month</MenuItem>
              <MenuItem value="last_month" sx={{ fontSize: '0.85rem' }}>Last Month</MenuItem>
              <MenuItem value="this_year" sx={{ fontSize: '0.85rem' }}>This Year</MenuItem>
            </Select>
          </FormControl>
        </Box>
        <Box sx={{ mb: 4 }}></Box>

        {documentPurposes.length > 0 ? (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 4 }}>
            <Box sx={{ width: '100%', height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={documentPurposes} layout="vertical" margin={{ top: 10, right: 30, left: 100, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#eaeaea" />
                  <XAxis type="number" tick={{ fontSize: 12, fill: "#777" }} />
                  <YAxis type="category" dataKey="purpose" tick={{ fontSize: 11, fill: "#444" }} width={90} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f3f5" }} />
                  <Bar dataKey="count" fill="#9F423C" radius={[0, 4, 4, 0]} barSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
            
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: "0.85rem", color: "#111", mb: 2, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Purpose Breakdown
              </Typography>
              <Box sx={{ border: "1px solid #e9ecef", borderRadius: 2, overflow: "hidden" }}>
                {documentPurposes.map((item, index) => (
                  <Box key={item.purpose} sx={{ display: "flex", justifyContent: "space-between", p: 1.5, borderBottom: index < documentPurposes.length - 1 ? "1px solid #e9ecef" : "none", bgcolor: index % 2 === 0 ? "#fafafa" : "#fff" }}>
                    <Typography sx={{ fontSize: "0.85rem", color: "#333", fontWeight: 600 }}>{item.purpose}</Typography>
                    <Typography sx={{ fontSize: "0.85rem", color: "#111", fontWeight: 800 }}>{item.count}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>
        ) : (
          <Typography sx={{ color: "#666", fontSize: "0.9rem" }}>No document purposes logged yet.</Typography>
        )}
      </Paper>

      {/* PDF Export Filter Modal */}
      <Dialog
        open={openPdfModal}
        onClose={() => setOpenPdfModal(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: { borderRadius: 3, p: 0.5 },
        }}
      >
        <DialogTitle
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            pb: 1,
          }}
        >
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800, color: "#111" }}>
              Export PDF Report
            </Typography>
            <Typography variant="body2" sx={{ color: "#666" }}>
              Select which sections and analytics categories to include in the printed report.
            </Typography>
          </Box>
          <IconButton onClick={() => setOpenPdfModal(false)} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ py: 2.5 }}>
          <Typography
            variant="subtitle2"
            sx={{
              fontWeight: 700,
              color: "#111",
              mb: 1,
              textTransform: "uppercase",
              fontSize: "0.75rem",
              letterSpacing: "0.05em",
            }}
          >
            Summary Overview
          </Typography>
          <FormGroup sx={{ mb: 2.5 }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={pdfPrintOptions.includeSummary}
                  onChange={(e) =>
                    setPdfPrintOptions((prev) => ({
                      ...prev,
                      includeSummary: e.target.checked,
                    }))
                  }
                  sx={{ color: "#9F423C", "&.Mui-checked": { color: "#9F423C" } }}
                />
              }
              label={
                <Typography sx={{ fontWeight: 600, fontSize: "0.9rem", color: "#333" }}>
                  Summary Cards (Total Residents, Total Households, Total Families)
                </Typography>
              }
              sx={{ m: 0 }}
            />
          </FormGroup>

          <Typography
            variant="subtitle2"
            sx={{
              fontWeight: 700,
              color: "#111",
              mb: 1,
              mt: 2,
              textTransform: "uppercase",
              fontSize: "0.75rem",
              letterSpacing: "0.05em",
            }}
          >
            Document Analytics
          </Typography>
          <FormGroup sx={{ mb: 2.5 }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={pdfPrintOptions.includeDocumentPurposes}
                  onChange={(e) =>
                    setPdfPrintOptions((prev) => ({
                      ...prev,
                      includeDocumentPurposes: e.target.checked,
                    }))
                  }
                  sx={{ color: "#9F423C", "&.Mui-checked": { color: "#9F423C" } }}
                />
              }
              label={
                <Typography sx={{ fontWeight: 600, fontSize: "0.9rem", color: "#333" }}>
                  Document Request Purposes
                </Typography>
              }
              sx={{ m: 0 }}
            />
          </FormGroup>

          <Typography
            variant="subtitle2"
            sx={{
              fontWeight: 700,
              color: "#111",
              mb: 1,
              mt: 2,
              textTransform: "uppercase",
              fontSize: "0.75rem",
              letterSpacing: "0.05em",
            }}
          >
            Analytics Categories
          </Typography>

          <FormControlLabel
            control={
              <Checkbox
                checked={allCategoryKeys.every((key) => pdfPrintOptions.categories[key])}
                indeterminate={
                  !allCategoryKeys.every((key) => pdfPrintOptions.categories[key]) &&
                  allCategoryKeys.some((key) => pdfPrintOptions.categories[key])
                }
                onChange={(e) => {
                  const nextVal = e.target.checked;
                  setPdfPrintOptions((prev) => ({
                    ...prev,
                    categories: Object.fromEntries(
                      allCategoryKeys.map((key) => [key, nextVal])
                    ),
                  }));
                }}
                sx={{
                  color: "#9F423C",
                  "&.Mui-checked, &.MuiCheckbox-indeterminate": { color: "#9F423C" },
                }}
              />
            }
            label={
              <Typography sx={{ fontWeight: 700, fontSize: "0.9rem", color: "#111" }}>
                Select All Categories
              </Typography>
            }
            sx={{ m: 0, mb: 0.5 }}
          />

          <Stack spacing={0.8} sx={{ pl: 0.5 }}>
            {analyticsCategories.map((category) => (
              <FormControlLabel
                key={category.key}
                control={
                  <Checkbox
                    checked={!!pdfPrintOptions.categories[category.key]}
                    onChange={(e) =>
                      setPdfPrintOptions((prev) => ({
                        ...prev,
                        categories: {
                          ...prev.categories,
                          [category.key]: e.target.checked,
                        },
                      }))
                    }
                    sx={{
                      color: "#9F423C",
                      "&.Mui-checked": { color: "#9F423C" },
                    }}
                  />
                }
                label={
                  <Typography sx={{ fontWeight: 500, fontSize: "0.88rem", color: "#333" }}>
                    {category.label}
                  </Typography>
                }
                sx={{ m: 0 }}
              />
            ))}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button
            onClick={() => setOpenPdfModal(false)}
            sx={{ textTransform: "none", color: "#666", fontWeight: 600 }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            startIcon={<PictureAsPdfOutlinedIcon />}
            onClick={() => {
              setOpenPdfModal(false);
              handlePdf(pdfPrintOptions);
            }}
            disabled={
              !pdfPrintOptions.includeSummary &&
              !Object.values(pdfPrintOptions.categories).some(Boolean)
            }
            sx={{
              bgcolor: "#9F423C",
              textTransform: "none",
              fontWeight: 700,
              px: 3,
              "&:hover": { bgcolor: "#803430" },
            }}
          >
            Export PDF
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default SuperAdminReports;
