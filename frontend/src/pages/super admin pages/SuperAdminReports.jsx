import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Divider,
  FormControlLabel,
  Grid,
  Paper,
  Popover,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import Groups2OutlinedIcon from "@mui/icons-material/Groups2Outlined";
// removed Insights icon from analytics cards per UI request
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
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

const analyticsCategories = [
  {
    key: "gender",
    label: "Gender",
    description: "Male and female distribution across resident records.",
    getValue: (resident) => normalizeValue(resident.gender, "Unknown"),
  },
  {
    key: "civil_status",
    label: "Civil Status",
    description: "Resident marital status distribution.",
    getValue: (resident) => normalizeValue(resident.civil_status, "Unknown"),
  },
  {
    key: "employment_status",
    label: "Employment Status",
    description: "Employment categories recorded for residents.",
    getValue: (resident) => normalizeValue(resident.employment_status, "Not Specified"),
  },
  {
    key: "life_status",
    label: "Life Status",
    description: "Alive and deceased resident totals.",
    getValue: (resident) => normalizeValue(resident.life_status, "Unknown"),
  },
  {
    key: "sector",
    label: "Sector",
    description: "Sector categories such as Senior Citizen and PWD.",
    getValue: (resident) => normalizeValue(resident.sector, "N/A"),
  },
];

const normalizeValue = (value, fallback = "Not Specified") => {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : fallback;
};

const countBy = (items, getKey) => {
  const counts = {};
  items.forEach((item) => {
    const key = getKey(item);
    counts[key] = (counts[key] || 0) + 1;
  });

  return Object.entries(counts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
};

const familyMemberCount = (household) => {
  const members = Array.isArray(household.members) ? household.members : [];
  const memberIds = new Set(members.map((member) => member.id));
  const headId = household.household_head_resident?.id;
  const hasHeadOutsideMembers = headId && !memberIds.has(headId);
  return Math.max(1, members.length + (hasHeadOutsideMembers ? 1 : 0));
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
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [visibleCategories, setVisibleCategories] = useState(() =>
    Object.fromEntries(allCategoryKeys.map((key) => [key, true])),
  );
  const [categorySelections, setCategorySelections] = useState({});
  const [filterAnchors, setFilterAnchors] = useState({});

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

  useEffect(() => {
    fetchReports();
  }, []);

  const stats = useMemo(() => {
    const residentCount = residents.length;
    const householdCount = households.length;
    const familyCount = households.length;

    return {
      residentCount,
      householdCount,
      familyCount,
    };
  }, [households, residents]);

  const categoryData = useMemo(() => {
    return analyticsCategories.map((category) => {
      const data = countBy(residents, category.getValue);
      const total = data.reduce((sum, item) => sum + item.value, 0);

      return {
        ...category,
        data,
        total,
      };
    });
  }, [residents]);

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

  const handlePdf = () => {
    const reportWindow = window.open("", "_blank", "width=900,height=700");

    if (!reportWindow) {
      setErrorMsg("Popup blocked. Allow popups to export the PDF report.");
      return;
    }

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
          <p>Visible breakdowns: ${sanitizeHtml(
            filteredCategoryData.map((item) => item.label).join(", "),
          )}</p>
          <div class="meta">
            <div class="card"><div class="label">Resident Breakdown</div><div class="value">${sanitizeHtml(
              stats.residentCount,
            )}</div></div>
            <div class="card"><div class="label">Household Breakdown</div><div class="value">${sanitizeHtml(
              stats.householdCount,
            )}</div></div>
            <div class="card"><div class="label">Family Breakdown</div><div class="value">${sanitizeHtml(
              stats.familyCount,
            )}</div></div>
          </div>
          ${filteredCategoryData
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
        </body>
      </html>
    `);
    reportWindow.document.close();
    reportWindow.focus();
    reportWindow.print();

    setSuccessMsg("PDF export opened for the selected analytics.");
    window.setTimeout(() => setSuccessMsg(""), 1800);
  };

  const handleRefresh = () => {
    fetchReports();
  };

  return (
    <Box
      sx={{
        width: "100%",
        boxSizing: "border-box",
        px: { xs: 3, sm: 4, md: 6, lg: 8 },
        py: { xs: 4, md: 6 },
        bgcolor: "#f9fafc",
        minHeight: "100vh",
        overflowX: "hidden",
      }}
    >
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 800, color: "#111", mb: 1 }}>
          Reports & Analytics
        </Typography>
        <Typography sx={{ color: "#666", maxWidth: 760 }}>
          Filter and export resident analytics with compact cards that stay aligned and avoid overflow.
        </Typography>
      </Box>

      <Paper
        sx={{
          p: { xs: 2.5, md: 3 },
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
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h6" sx={{ fontWeight: 800, color: "#111" }}>
              Reports & Analytics
            </Typography>
            <Typography sx={{ color: "#666", mt: 0.5 }}>
              Pie charts are used here because these are categorical breakdowns.
            </Typography>
          </Box>

          <Stack direction="row" spacing={1.2} sx={{ flexWrap: "wrap" }}>
            <Button
              variant="contained"
              startIcon={<PictureAsPdfOutlinedIcon />}
              onClick={handlePdf}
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

        {errorMsg && (
          <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2 }}>
            {errorMsg}
          </Alert>
        )}
        {successMsg && (
          <Alert severity="success" sx={{ mb: 2.5, borderRadius: 2 }}>
            {successMsg}
          </Alert>
        )}

        <Paper sx={{ p: { xs: 2, md: 2.5 }, mb: 3, borderRadius: 2, border: "1px solid #eef1f4", boxShadow: "none", overflow: "hidden" }}>
          <Grid container spacing={2} sx={{ alignItems: "stretch" }}>
            <Grid item xs={12} md={4}>
              <Paper sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', p: 2.2, borderRadius: 2, boxShadow: "none", border: "1px solid #eef1f4", height: "100%", boxSizing: "border-box", minHeight: { md: 120 }, overflow: "hidden" }}>
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: '100%' }}>
                  <Box sx={{ flex: 1 }}>
                    <Typography sx={{ color: "#666", fontWeight: 600 }}>Resident Breakdown</Typography>
                  </Box>
                  <PeopleAltOutlinedIcon sx={{ color: "#9F423C", ml: 1 }} />
                </Box>
                <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800, color: "#111", width: '100%' }}>
                  {stats.residentCount.toLocaleString()}
                </Typography>
              </Paper>
            </Grid>

            <Grid item xs={12} md={4}>
              <Paper sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', p: 2.2, borderRadius: 2, boxShadow: "none", border: "1px solid #eef1f4", height: "100%", boxSizing: "border-box", minHeight: { md: 120 }, overflow: "hidden" }}>
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: '100%' }}>
                  <Box sx={{ flex: 1 }}>
                    <Typography sx={{ color: "#666", fontWeight: 600 }}>Household Breakdown</Typography>
                  </Box>
                  <HomeOutlinedIcon sx={{ color: "#5D7FA3", ml: 1 }} />
                </Box>
                <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800, color: "#111", width: '100%' }}>
                  {stats.householdCount.toLocaleString()}
                </Typography>
              </Paper>
            </Grid>

            <Grid item xs={12} md={4}>
              <Paper sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', p: 2.2, borderRadius: 2, boxShadow: "none", border: "1px solid #eef1f4", height: "100%", boxSizing: "border-box", minHeight: { md: 120 }, overflow: "hidden" }}>
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: '100%' }}>
                  <Box sx={{ flex: 1 }}>
                    <Typography sx={{ color: "#666", fontWeight: 600 }}>Family Breakdown</Typography>
                  </Box>
                  <Groups2OutlinedIcon sx={{ color: "#6E8C6B", ml: 1 }} />
                </Box>
                <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800, color: "#111", width: '100%' }}>
                  {stats.familyCount.toLocaleString()}
                </Typography>
              </Paper>
            </Grid>
          </Grid>
        </Paper>

        <Paper
          sx={{
            p: { xs: 2.2, md: 2.8 },
            mb: 3,
            borderRadius: 2,
            border: "1px solid #eef1f4",
            boxShadow: "none",
            overflow: "hidden",
          }}
        >
          <Box sx={{ mb: 1.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 800, color: "#111", mb: 0.5 }}>
              Analytics Filters
            </Typography>
            <Typography sx={{ color: "#666", maxWidth: 960 }}>
              Use All Types to show every breakdown or uncheck the specific cards you do not want to display.
            </Typography>
          </Box>

          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>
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
        </Paper>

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
                category.data.length > 0 &&
                category.selectedValues.length === category.data.length;
              const someSelected =
                category.selectedValues.length > 0 &&
                category.selectedValues.length < category.data.length;

              return (
              <Paper
                key={category.key}
                sx={{
                  p: { xs: 2, md: 2.5 },
                  borderRadius: 2,
                  boxShadow: "none",
                  border: "1px solid #eef1f4",
                  minWidth: 0,
                  overflow: "hidden",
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
                                category.data.map((item) => item.name),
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

                      {category.data.map((item) => (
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
                    gridTemplateColumns: { xs: "1fr", md: "1.15fr 0.85fr" },
                    gap: 2,
                    alignItems: "center",
                    minWidth: 0,
                  }}
                >
                  <Box sx={{ minWidth: 0, height: { xs: 240, md: 320 }, overflow: "hidden" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={category.data}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={55}
                          outerRadius={92}
                          paddingAngle={2}
                        >
                          {category.data.map((entry, index) => (
                            <Cell
                              key={`${category.key}-${entry.name}`}
                              fill={chartColors[index % chartColors.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </Box>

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
    </Box>
  );
}

export default SuperAdminReports;
