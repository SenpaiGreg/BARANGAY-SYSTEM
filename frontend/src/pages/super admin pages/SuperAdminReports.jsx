import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Radio,
  RadioGroup,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import Groups2OutlinedIcon from "@mui/icons-material/Groups2Outlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
// removed Insights icon from analytics cards per UI request
import {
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

function MeasuredChart({ children }) {
  const containerRef = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return undefined;
    const update = () => {
      const { width, height } = node.getBoundingClientRect();
      setSize((previous) => previous.width === Math.floor(width) && previous.height === Math.floor(height)
        ? previous : { width: Math.floor(width), height: Math.floor(height) });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <Box ref={containerRef} sx={{ width: "100%", height: "100%", minWidth: 0 }}>
      {size.width > 1 && size.height > 1
        ? React.cloneElement(children, { width: size.width, height: size.height })
        : null}
    </Box>
  );
}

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
          component="div"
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
    description: "Exact age demographic breakdown of active residents.",
    getValue: (resident) => {
      if (!resident.birth_date) return null;
      const parts = String(resident.birth_date).split("-");
      if (parts.length !== 3) return null;
      const today = new Date();
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10);
      const day = parseInt(parts[2], 10);
      let age = today.getFullYear() - year;
      if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) {
        age -= 1;
      }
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
    description: "Employment and schooling categories recorded for residents.",
    getValue: (resident) => resident.employment_status,
    options: [
      "Student",
      "Out of School",
      "Employed",
      "Unemployed",
      "Housewife",
      "Retired",
      "Unable to work",
      "Not applicable (young child)",
    ],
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
    getValue: (resident) =>
      resident.civil_status === "Widowed" ? "Widow/er" : resident.civil_status,
    options: ["Single", "Married", "Widow/er", "Separated"],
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
    description: "Sector categories such as Senior Citizen, PWD, Solo Parent, and General (N/A).",
    getValue: (resident) =>
      resident.sector === "Single Parent" ? "Solo Parent" : (resident.sector || "N/A"),
    options: ["Senior Citizen", "PWD", "Solo Parent", "N/A"],
  },
  {
    key: "indigent",
    label: "Indigent Status",
    description: "Breakdown of indigent and non-indigent residents.",
    getValue: (resident) => (resident.is_indigent ? "Indigent" : "Non-Indigent"),
    options: ["Indigent", "Non-Indigent"],
  },
  {
    key: "household_role",
    label: "Household Role",
    description: "Breakdown of Heads of Family and Household Members.",
    getValue: (resident, ctx) => (ctx?.headIds?.has(Number(resident.id)) ? "Head of Family" : "Member"),
    options: ["Head of Family", "Member"],
  },
];

const countByCategory = (items, category, ctx = {}) => {
  const counts = {};
  category.options.forEach(opt => {
    counts[opt] = 0;
  });

  items.forEach((item) => {
    const rawVal = category.getValue(item, ctx);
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
  const [documentTypes, setDocumentTypes] = useState([]);
  const [documentPurposes, setDocumentPurposes] = useState([]);
  const [documentTimeFilter, setDocumentTimeFilter] = useState("all_time");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [cursorPos, setCursorPos] = useState(undefined);

  const [visibleCategories, setVisibleCategories] = useState(() =>
    Object.fromEntries(allCategoryKeys.map((key) => [key, true])),
  );
  const [categorySelections, setCategorySelections] = useState({});
  const [filterAnchors, setFilterAnchors] = useState({});
  const [mainFilterAnchor, setMainFilterAnchor] = useState(null);
  const [openPdfModal, setOpenPdfModal] = useState(false);
  const [exportOutcomeOpen, setExportOutcomeOpen] = useState(false);
  const [pdfExportLogId, setPdfExportLogId] = useState(null);
  const [pdfOutcomeLoading, setPdfOutcomeLoading] = useState(false);
  const [pdfPrintOptions, setPdfPrintOptions] = useState(() => ({
    reportStyle: "visuals",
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
      const [residentResponse, householdResponse] =
        await Promise.all([
          API.get("/residents/"),
          API.get("/households/"),
        ]);

      if (residentResponse.data?.success) {
        setResidents(residentResponse.data.residents || []);
      }

      if (householdResponse.data?.success) {
        setHouseholds(householdResponse.data.households || []);
      }

    } catch (error) {
      console.error("Failed to fetch reports data:", error);
      setErrorMsg("Unable to load analytics right now.");
    } finally {
      setLoading(false);
    }
  };

  const fetchDocumentStats = useCallback(async () => {
    try {
      const response = await API.get(`/stats/documents/?time_filter=${documentTimeFilter}`);
      if (response.data?.success) {
        setDocumentPurposes(response.data.stats?.document_purposes || []);
        setDocumentTypes(response.data.stats?.document_types || []);
      }
    } catch (error) {
      console.error("Failed to fetch document stats:", error);
    }
  }, [documentTimeFilter]);

  useEffect(() => {
    fetchReports();
  }, []);

  useEffect(() => {
    fetchDocumentStats();
  }, [fetchDocumentStats]);

  const activeResidents = useMemo(
    () => residents.filter((r) => r.status !== "inactive" && !r.is_archived),
    [residents],
  );

  const activeHouseholds = useMemo(
    () =>
      households.filter(
        (h) =>
          h.status !== "inactive" &&
          !h.is_archived &&
          (h.members || []).some((m) => !m.is_archived),
      ),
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
    const linkedResidents = new Set(activeHouseholds.flatMap((household) =>
      (household.members || []).filter((member) => !member.is_archived).map((member) => member.id),
    ));
    const averageHouseholdMembers = householdCount
      ? (linkedResidents.size / householdCount).toFixed(1)
      : "0.0";

    return {
      residentCount,
      householdCount,
      familyCount,
      averageHouseholdMembers,
    };
  }, [activeHouseholds, activeResidents]);

  const categoryData = useMemo(() => {
    const headIds = new Set(
      activeHouseholds
        .map((h) => h.household_head_resident?.id)
        .filter((id) => id !== undefined && id !== null)
        .map((id) => Number(id)),
    );
    return analyticsCategories.map((category) => {
      const data = countByCategory(activeResidents, category, { headIds });
      const total = data.reduce((sum, item) => sum + item.value, 0);

      return {
        ...category,
        data,
        total,
      };
    });
  }, [activeResidents, activeHouseholds]);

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

  const handlePdf = async (options = pdfPrintOptions) => {
    const reportWindow = window.open("", "_blank", "width=900,height=700");

    if (!reportWindow) {
      setErrorMsg("Popup blocked. Allow popups to export the PDF report.");
      return;
    }

    const includeSummary = options?.includeSummary ?? true;
    const categoriesToPrint = filteredCategoryData.filter(
      (cat) => !options?.categories || options.categories[cat.key]
    );
    let exportLogId;
    try {
      const logged = await API.post("/audit-trails/log-export/", {
        action: "EXPORT PDF REPORT",
        target_name: "Barangay Analytics & Census Report",
        details: {
          report_style: options.reportStyle,
          included_categories: categoriesToPrint.map((category) => category.key),
          include_summary: Boolean(options.includeSummary),
          include_document_purposes: Boolean(options.includeDocumentPurposes),
          document_time_filter: documentTimeFilter,
        },
      });
      if (!logged.data?.log_id) throw new Error("Audit entry was not saved");
      exportLogId = logged.data.log_id;
    } catch {
      reportWindow.close();
      setErrorMsg("Could not record the export in Audit Trails. Please try again.");
      return;
    }

    const withVisuals = options.reportStyle === "visuals";
    const generatedAt = new Intl.DateTimeFormat("en-PH", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date());
    const periodLabel = { all_time: "All Time", this_month: "This Month", last_month: "Last Month", this_year: "This Year" }[documentTimeFilter] || "All Time";
    reportWindow.addEventListener("afterprint", () => {
      setPdfExportLogId(exportLogId);
      setExportOutcomeOpen(true);
    }, { once: true });

    const buildPieSvg = (items, total) => {
      const cx = 60;
      const cy = 60;
      const r = 52;
      if (!total || total <= 0) {
        return `<svg viewBox="0 0 120 120" width="108" height="108" style="display:block;margin:0 auto;">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="#eef1f5" stroke="#d8dee6" stroke-width="1" />
          <text x="${cx}" y="${cy + 3}" text-anchor="middle" font-size="10" fill="#7b8794" font-weight="600">No Data</text>
        </svg>`;
      }
      const nonZero = items
        .map((item, idx) => ({ value: Number(item.value) || 0, color: chartColors[idx % chartColors.length] }))
        .filter((entry) => entry.value > 0);
      if (nonZero.length === 1) {
        return `<svg viewBox="0 0 120 120" width="108" height="108" style="display:block;margin:0 auto;">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="${nonZero[0].color}" />
        </svg>`;
      }
      let angle = -Math.PI / 2;
      const slices = items
        .map((item, idx) => {
          const val = Number(item.value) || 0;
          if (val <= 0) return "";
          const sliceAngle = (val / total) * Math.PI * 2;
          const x1 = cx + r * Math.cos(angle);
          const y1 = cy + r * Math.sin(angle);
          const nextAngle = angle + sliceAngle;
          const x2 = cx + r * Math.cos(nextAngle);
          const y2 = cy + r * Math.sin(nextAngle);
          const largeArc = sliceAngle > Math.PI ? 1 : 0;
          const color = chartColors[idx % chartColors.length];
          angle = nextAngle;
          return `<path d="M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z" fill="${color}" stroke="#ffffff" stroke-width="1.4" />`;
        })
        .join("");
      return `<svg viewBox="0 0 120 120" width="108" height="108" style="display:block;margin:0 auto;">${slices}</svg>`;
    };

    const buildVerticalBarSvg = (items) => {
      const values = items.map((i) => Number(i.value) || 0);
      const maxVal = Math.max(1, ...values);
      const midVal = Math.round(maxVal / 2);
      const left = 28;
      const right = 312;
      const top = 20;
      const bottom = 136;
      const plotW = right - left;
      const plotH = bottom - top;
      const count = Math.max(1, items.length);
      const slotW = plotW / count;
      const barW = Math.min(36, Math.max(18, slotW * 0.48));

      const bars = items
        .map((item, idx) => {
          const val = Number(item.value) || 0;
          const h = val > 0 ? Math.max(3, (val / maxVal) * plotH) : 0;
          const x = left + idx * slotW + (slotW - barW) / 2;
          const y = bottom - h;
          const color = chartColors[idx % chartColors.length];
          return `
            ${h > 0 ? `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${color}" />` : ""}
            <text x="${(x + barW / 2).toFixed(1)}" y="${Math.max(12, y - 5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#17212e">${val}</text>
            <text x="${(x + barW / 2).toFixed(1)}" y="${bottom + 15}" text-anchor="middle" font-size="9.5" fill="#475569">${sanitizeHtml(item.name)}</text>
          `;
        })
        .join("");

      return `<svg viewBox="0 0 324 162" width="100%" height="162" style="display:block;">
        <line x1="${left}" y1="${top}" x2="${right}" y2="${top}" stroke="#e5e9f0" stroke-dasharray="3 3" />
        <line x1="${left}" y1="${(top + plotH / 2).toFixed(1)}" x2="${right}" y2="${(top + plotH / 2).toFixed(1)}" stroke="#e5e9f0" stroke-dasharray="3 3" />
        <line x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}" stroke="#cbd5e1" />
        <text x="${left - 6}" y="${top + 3}" text-anchor="end" font-size="9" fill="#64748b">${maxVal}</text>
        ${midVal > 0 && midVal < maxVal ? `<text x="${left - 6}" y="${(top + plotH / 2 + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="#64748b">${midVal}</text>` : ""}
        <text x="${left - 6}" y="${bottom + 3}" text-anchor="end" font-size="9" fill="#64748b">0</text>
        ${bars}
      </svg>`;
    };

    const totalDocTypesCount = documentTypes.reduce((sum, item) => sum + (Number(item.count) || 0), 0);
    const maxPurposeCount = Math.max(1, ...documentPurposes.map((item) => Number(item.count) || 0));

    reportWindow.document.write(`
      <html>
        <head>
          <title>Barangay Sto. Niño - Reports & Analytics</title>
          <style>
            @page { size: A4 portrait; margin: 16mm 15mm 18mm; }
            * { box-sizing: border-box; }
            body {
              font-family: "Segoe UI", Arial, sans-serif;
              color: #17212e;
              margin: 0;
              font-size: 10.5px;
              line-height: 1.45;
              background: #e9eef5;
              padding: 20px 14px;
              print-color-adjust: exact;
              -webkit-print-color-adjust: exact;
            }
            .sheet {
              max-width: 794px;
              margin: 0 auto;
              background: #ffffff;
              border: 1px solid #cfd7e3;
              border-radius: 10px;
              box-shadow: 0 8px 28px rgba(15, 23, 42, 0.08);
              padding: 24px 26px;
            }
            .brand { padding: 0; margin-bottom: 14px; }
            .eyebrow { text-transform: uppercase; letter-spacing: .1em; color: #000000; font-size: 9.5px; font-weight: 400; }
            h1 { margin: 4px 0 4px; font-size: 21px; color: #000000; font-weight: 800; }
            h2 { font-size: 13px; margin: 0; color: #000000; font-weight: 800; }
            .desc { margin: 3px 0 10px; color: #566274; font-size: 9.8px; }
            .report-meta { display: flex; flex-wrap: wrap; gap: 4px 16px; color: #566274; font-size: 9.8px; }
            .meta { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin: 14px 0 16px; }
            .card {
              border: 1px solid #d5dce6;
              border-radius: 7px;
              padding: 10px 12px;
              background: #ffffff;
              break-inside: avoid;
            }
            .card-heading { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
            .card-icon { width: 17px; height: 17px; flex-shrink: 0; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
            .label { font-size: 9px; text-transform: uppercase; letter-spacing: .04em; color: #000000; font-weight: 800; }
            .value { font-size: 19px; font-weight: 800; margin-top: 4px; color: #111111; }
            .cards-grid {
              display: grid;
              grid-template-columns: repeat(2, minmax(0, 1fr));
              gap: 12px;
              margin-top: 12px;
            }
            .analytics-card {
              border: 1px solid #d5dce6;
              border-radius: 8px;
              padding: 12px 14px;
              background: #ffffff;
              break-inside: avoid;
            }
            .span-2 { grid-column: span 2; }
            .card-top {
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 8px;
              padding-bottom: 5px;
              border-bottom: 1px solid #eef1f5;
            }
            .total-pill {
              background: #f1f5f9;
              border: 1px solid #d5dce6;
              border-radius: 999px;
              padding: 2px 9px;
              font-size: 9px;
              font-weight: 700;
              color: #1e293b;
              white-space: nowrap;
            }
            .pie-layout {
              display: grid;
              grid-template-columns: 112px minmax(0, 1fr);
              gap: 12px;
              align-items: center;
            }
            .bar-layout {
              display: grid;
              grid-template-columns: 1.1fr 0.9fr;
              gap: 18px;
              align-items: center;
            }
            .legend-stack { display: flex; flex-direction: column; gap: 4px; }
            .legend-item {
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 8px;
              padding: 4px 8px;
              border: 1px solid #e4e9f0;
              border-radius: 5px;
              background: #fafbfd;
            }
            .legend-left { display: flex; align-items: center; gap: 6px; min-width: 0; }
            .dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; display: inline-block; }
            .legend-name { color: #1e293b; font-weight: 600; font-size: 9.6px; }
            .legend-val { color: #000000; font-weight: 800; font-size: 10px; white-space: nowrap; }
            .subhead {
              font-size: 9px;
              font-weight: 800;
              text-transform: uppercase;
              letter-spacing: .05em;
              color: #000000;
              margin: 0 0 6px;
            }
            .breakdown-box { border: 1px solid #d5dce6; border-radius: 6px; overflow: hidden; }
            .breakdown-row {
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 8px;
              padding: 6px 10px;
              border-bottom: 1px solid #e5e9f0;
              font-size: 9.8px;
            }
            .breakdown-row:last-child { border-bottom: none; }
            .breakdown-row:nth-child(odd) { background: #f9fafb; }
            .breakdown-row:nth-child(even) { background: #ffffff; }
            /* Aligned bordered tables for Details Only mode */
            .details-stack { display: flex; flex-direction: column; gap: 12px; margin-top: 12px; }
            .aligned-table {
              width: 100%;
              table-layout: fixed;
              border-collapse: collapse;
              border: 1px solid #d5dce6;
              margin-top: 6px;
            }
            .aligned-table th, .aligned-table td {
              border: 1px solid #e2e8f0;
              padding: 6px 10px;
              font-size: 10px;
            }
            .aligned-table th {
              background: #f1f5f9;
              font-size: 9px;
              font-weight: 800;
              text-transform: uppercase;
              letter-spacing: .04em;
              color: #1e293b;
            }
            .col-cat { width: 64%; text-align: left; }
            .col-num { width: 18%; text-align: right; font-weight: 700; }
            .doc-types-grid {
              display: grid;
              grid-template-columns: repeat(2, minmax(0, 1fr));
              gap: 10px;
              margin-bottom: 14px;
            }
            .doc-type-card {
              border: 1px solid #ead8d6;
              background: #fbf7f6;
              border-radius: 7px;
              padding: 10px 12px;
            }
            .doc-type-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 7px; }
            .doc-type-title { font-weight: 800; color: #000000; font-size: 10.5px; }
            .doc-type-sub { color: #64748b; font-size: 8.8px; font-weight: 600; margin-top: 2px; }
            .doc-type-count { font-weight: 800; color: #000000; font-size: 15px; line-height: 1; text-align: right; }
            .progress-track { width: 100%; height: 6px; background: #ead8d6; border-radius: 999px; overflow: hidden; }
            .progress-fill { height: 100%; border-radius: 999px; }
            .purpose-bar-row { margin-bottom: 8px; }
            .purpose-bar-label { display: flex; justify-content: space-between; font-size: 9.5px; font-weight: 600; margin-bottom: 3px; color: #1e293b; }
            .purpose-track { width: 100%; height: 10px; background: #eef1f5; border-radius: 4px; overflow: hidden; border: 1px solid #e2e8f0; }
            .purpose-fill { height: 100%; background: #9F423C; border-radius: 3px; }
            .footer { margin-top: 18px; padding-top: 8px; border-top: 1px solid #d5dce6; color: #64748b; font-size: 9px; display: flex; justify-content: space-between; }
            @media print {
              body { background: #ffffff; padding: 0; }
              .sheet { max-width: none; margin: 0; border: none; border-radius: 0; box-shadow: none; padding: 0; }
            }
          </style>
        </head>
        <body>
          <div class="sheet">
            <div class="brand">
              <div class="eyebrow">Barangay Sto. Niño • Profiling and Record Management System</div>
              <h1>Reports &amp; Analytics</h1>
              <div class="report-meta">
                <span><strong>Generated:</strong> ${sanitizeHtml(generatedAt)} (PHT)</span>
                <span><strong>Document period:</strong> ${sanitizeHtml(periodLabel)}</span>
              </div>
            </div>
            ${
              includeSummary
                ? `
            <div class="meta">
              <div class="card"><div class="card-heading"><div class="label">Total Residents</div><svg class="card-icon" style="stroke:#9F423C" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 11a3 3 0 1 0-1-5M19 20h2v-2a6 6 0 0 0-4-5.7"/></svg></div><div class="value">${sanitizeHtml(
                stats.residentCount,
              )}</div></div>
              <div class="card"><div class="card-heading"><div class="label">Total Households</div><svg class="card-icon" style="stroke:#5D7FA3" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 11 9-7 9 7M5 10v10h14V10M10 20v-7h4v7"/></svg></div><div class="value">${sanitizeHtml(
                stats.householdCount,
              )}</div></div>
              <div class="card"><div class="card-heading"><div class="label">Total Families</div><svg class="card-icon" style="stroke:#6E8C6B" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="2.5"/><circle cx="16" cy="8" r="2.5"/><path d="M2 20v-2a5 5 0 0 1 10 0v2M12 20v-2a5 5 0 0 1 10 0v2"/></svg></div><div class="value">${sanitizeHtml(
                stats.familyCount,
              )}</div></div>
              <div class="card"><div class="card-heading"><div class="label">Avg. Members per Household</div><svg class="card-icon" style="stroke:#C9A227" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="2.5"/><circle cx="16" cy="8" r="2.5"/><path d="M2 20v-2a5 5 0 0 1 10 0v2M12 20v-2a5 5 0 0 1 10 0v2"/></svg></div><div class="value">${sanitizeHtml(
                stats.averageHouseholdMembers,
              )}</div></div>
            </div>`
                : ""
            }

            ${
              withVisuals
                ? `<div class="cards-grid">
                    ${categoriesToPrint
                      .map((category) => {
                        const isBar = category.chartType === "bar";
                        return `
                          <div class="analytics-card ${isBar ? "span-2" : ""}">
                            <div class="card-top">
                              <h2>${sanitizeHtml(category.label)}</h2>
                              <span class="total-pill">Total: ${sanitizeHtml(category.total)}</span>
                            </div>
                            <div class="desc">${sanitizeHtml(category.description)}</div>
                            ${
                              isBar
                                ? `<div class="bar-layout">
                                    <div>${buildVerticalBarSvg(category.data)}</div>
                                    <div>
                                      <div class="subhead">Age Breakdown</div>
                                      <div class="breakdown-box">
                                        ${category.data
                                          .map(
                                            (item, idx) => `
                                              <div class="breakdown-row">
                                                <span class="legend-left">
                                                  <span class="dot" style="background:${chartColors[idx % chartColors.length]}"></span>
                                                  <span class="legend-name">${sanitizeHtml(item.name)}</span>
                                                </span>
                                                <span class="legend-val">${sanitizeHtml(item.value)}</span>
                                              </div>
                                            `,
                                          )
                                          .join("")}
                                      </div>
                                    </div>
                                  </div>`
                                : `<div class="pie-layout">
                                    <div>${buildPieSvg(category.data, category.total)}</div>
                                    <div class="legend-stack">
                                      ${category.data
                                        .map(
                                          (item, idx) => `
                                            <div class="legend-item">
                                              <span class="legend-left">
                                                <span class="dot" style="background:${chartColors[idx % chartColors.length]}"></span>
                                                <span class="legend-name">${sanitizeHtml(item.name)}</span>
                                              </span>
                                              <span class="legend-val">${sanitizeHtml(item.value)}</span>
                                            </div>
                                          `,
                                        )
                                        .join("")}
                                    </div>
                                  </div>`
                            }
                          </div>
                        `;
                      })
                      .join("")}
                  </div>`
                : `<div class="details-stack">
                    ${categoriesToPrint
                      .map(
                        (category) => `
                          <div class="analytics-card">
                            <div class="card-top">
                              <h2>${sanitizeHtml(category.label)}</h2>
                              <span class="total-pill">Total: ${sanitizeHtml(category.total)}</span>
                            </div>
                            <div class="desc">${sanitizeHtml(category.description)}</div>
                            <table class="aligned-table">
                              <thead>
                                <tr>
                                  <th class="col-cat">Category</th>
                                  <th class="col-num">Total</th>
                                  <th class="col-num">Share</th>
                                </tr>
                              </thead>
                              <tbody>
                                ${category.data
                                  .map((item, idx) => {
                                    const val = Number(item.value) || 0;
                                    const pct = category.total > 0 ? Math.round((val / category.total) * 100) : 0;
                                    return `
                                      <tr>
                                        <td class="col-cat">
                                          <span class="legend-left">
                                            <span class="dot" style="background:${chartColors[idx % chartColors.length]}"></span>
                                            <span class="legend-name">${sanitizeHtml(item.name)}</span>
                                          </span>
                                        </td>
                                        <td class="col-num">${sanitizeHtml(val)}</td>
                                        <td class="col-num">${pct}%</td>
                                      </tr>
                                    `;
                                  })
                                  .join("")}
                              </tbody>
                            </table>
                          </div>
                        `,
                      )
                      .join("")}
                  </div>`
            }

            ${
              options?.includeDocumentPurposes && (documentTypes.length > 0 || documentPurposes.length > 0)
                ? `<div class="analytics-card" style="margin-top:12px;">
                    <div class="card-top">
                      <h2>Document Requests &amp; Purposes</h2>
                      <span class="total-pill">Period: ${sanitizeHtml(periodLabel)}</span>
                    </div>
                    <div class="desc">Breakdown of requested document types and purposes.</div>

                    ${
                      documentTypes.length > 0
                        ? `<div class="subhead">Top Requested Document Types</div>
                           ${
                             withVisuals
                               ? `<div class="doc-types-grid">
                                    ${documentTypes
                                      .map((item, idx) => {
                                        const countVal = Number(item.count) || 0;
                                        const pct = totalDocTypesCount > 0 ? Math.round((countVal / totalDocTypesCount) * 100) : 0;
                                        const accent = chartColors[idx % chartColors.length];
                                        return `
                                          <div class="doc-type-card">
                                            <div class="doc-type-top">
                                              <div>
                                                <div class="doc-type-title">${sanitizeHtml(item.label || item.document_type)}</div>
                                                <div class="doc-type-sub">Rank #${idx + 1} • ${pct}% of issued</div>
                                              </div>
                                              <div class="doc-type-count">${sanitizeHtml(countVal)}</div>
                                            </div>
                                            <div class="progress-track">
                                              <div class="progress-fill" style="width:${pct}%;background:${accent};"></div>
                                            </div>
                                          </div>
                                        `;
                                      })
                                      .join("")}
                                  </div>`
                               : `<table class="aligned-table" style="margin-bottom:14px;">
                                    <thead>
                                      <tr>
                                        <th class="col-cat">Document Type</th>
                                        <th class="col-num">Total</th>
                                        <th class="col-num">Share</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      ${documentTypes
                                        .map((item, idx) => {
                                          const countVal = Number(item.count) || 0;
                                          const pct = totalDocTypesCount > 0 ? Math.round((countVal / totalDocTypesCount) * 100) : 0;
                                          return `
                                            <tr>
                                              <td class="col-cat">
                                                <span class="legend-left">
                                                  <span class="dot" style="background:${chartColors[idx % chartColors.length]}"></span>
                                                  <span class="legend-name">${sanitizeHtml(item.label || item.document_type)}</span>
                                                </span>
                                              </td>
                                              <td class="col-num">${sanitizeHtml(countVal)}</td>
                                              <td class="col-num">${pct}%</td>
                                            </tr>
                                          `;
                                        })
                                        .join("")}
                                    </tbody>
                                  </table>`
                           }`
                        : ""
                    }

                    ${
                      documentPurposes.length > 0
                        ? `${
                            withVisuals
                              ? `<div class="bar-layout">
                                  <div>
                                    <div class="subhead">Purpose Comparison</div>
                                    ${documentPurposes
                                      .map((item) => {
                                        const countVal = Number(item.count) || 0;
                                        const widthPct = Math.round((countVal / maxPurposeCount) * 100);
                                        return `
                                          <div class="purpose-bar-row">
                                            <div class="purpose-bar-label">
                                              <span>${sanitizeHtml(item.purpose)}</span>
                                              <strong>${sanitizeHtml(countVal)}</strong>
                                            </div>
                                            <div class="purpose-track">
                                              <div class="purpose-fill" style="width:${widthPct}%;"></div>
                                            </div>
                                          </div>
                                        `;
                                      })
                                      .join("")}
                                  </div>
                                  <div>
                                    <div class="subhead">Purpose Breakdown</div>
                                    <div class="breakdown-box">
                                      ${documentPurposes
                                        .map(
                                          (item) => `
                                            <div class="breakdown-row">
                                              <span class="legend-name">${sanitizeHtml(item.purpose)}</span>
                                              <span class="legend-val">${sanitizeHtml(item.count)}</span>
                                            </div>
                                          `,
                                        )
                                        .join("")}
                                    </div>
                                  </div>
                                </div>`
                              : `<div class="subhead">Purpose Breakdown</div>
                                 <table class="aligned-table">
                                   <thead>
                                     <tr>
                                       <th class="col-cat">Purpose</th>
                                       <th class="col-num">Total</th>
                                       <th class="col-num">Share</th>
                                     </tr>
                                   </thead>
                                   <tbody>
                                     ${(() => {
                                       const totalPurposes = documentPurposes.reduce((s, i) => s + (Number(i.count) || 0), 0);
                                       return documentPurposes
                                         .map((item) => {
                                           const countVal = Number(item.count) || 0;
                                           const pct = totalPurposes > 0 ? Math.round((countVal / totalPurposes) * 100) : 0;
                                           return `
                                             <tr>
                                               <td class="col-cat">${sanitizeHtml(item.purpose)}</td>
                                               <td class="col-num">${sanitizeHtml(countVal)}</td>
                                               <td class="col-num">${pct}%</td>
                                             </tr>
                                           `;
                                         })
                                         .join("");
                                     })()}
                                   </tbody>
                                 </table>`
                          }`
                        : ""
                    }
                  </div>`
                : ""
            }
            <div class="footer">
              <span>Aggregate counts only • Generated from selected report sections</span>
              <span>Barangay Sto. Niño</span>
            </div>
          </div>
        </body>
      </html>
    `);
    reportWindow.document.close();
    reportWindow.focus();
    reportWindow.print();

  };

  const recordPdfOutcome = async (outcome) => {
    if (!pdfExportLogId || pdfOutcomeLoading) return;
    setPdfOutcomeLoading(true);
    try {
      await API.post("/audit-trails/log-export/", {
        action: "PDF REPORT OUTCOME",
        details: { export_log_id: pdfExportLogId, outcome },
      });
      setExportOutcomeOpen(false);
      setPdfExportLogId(null);
    } catch {
      setErrorMsg("Could not record the PDF outcome in Audit Trails. Please try again.");
    } finally {
      setPdfOutcomeLoading(false);
    }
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
        overflowX: "auto",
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
            <Typography variant="h6" sx={{ fontWeight: 800, color: "#000000" }}>
              Analytics Filters
            </Typography>
            <Button
              onClick={(e) => setMainFilterAnchor(e.currentTarget)}
              startIcon={<FilterAltOutlinedIcon />}
              sx={{
                bgcolor: mainFilterAnchor || !allTypesChecked ? "#fbeeee" : "#f8fafc",
                color: mainFilterAnchor || !allTypesChecked ? "#9F423C" : "#475569",
                border: "1px solid",
                borderColor: mainFilterAnchor || !allTypesChecked ? "#f0b6b2" : "#e2e8f0",
                textTransform: "none",
                borderRadius: "8px",
                px: 2.5,
                py: 0.9,
                fontWeight: 600,
                "&:hover": { bgcolor: "#fbeeee", borderColor: "#f0b6b2" },
              }}
            >
              Filters {!allTypesChecked && `(${Object.values(visibleCategories).filter(Boolean).length}/${analyticsCategories.length})`}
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

        {/* Analytics Categories Filter Popover (Matches Resident & Household Design) */}
        <Popover
          open={Boolean(mainFilterAnchor)}
          anchorEl={mainFilterAnchor}
          onClose={() => setMainFilterAnchor(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
          transformOrigin={{ vertical: "top", horizontal: "left" }}
          marginThreshold={12}
          disableScrollLock
          transitionDuration={0}
          slotProps={{
            paper: {
              sx: {
                mt: 1,
                borderRadius: 1.5,
                boxShadow: "0 4px 20px rgba(0,0,0,0.12)",
                border: "1px solid rgba(159,66,60,0.16)",
                bgcolor: "#fbf7f6",
                maxWidth: "calc(100vw - 24px)",
                maxHeight: "min(78vh, 620px)",
                overflowY: "auto",
                overflowX: "hidden",
              },
            },
          }}
        >
          <Box
            sx={{
              p: { xs: 1.5, sm: 2 },
              width: "min(460px, calc(100vw - 24px))",
              boxSizing: "border-box",
            }}
          >
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  sm: "repeat(2, minmax(0, 1fr))",
                },
                gap: 1.25,
                alignItems: "stretch",
              }}
            >
              {[
                {
                  title: "Demographics",
                  keys: ["age", "gender", "civil_status", "life_status"],
                },
                {
                  title: "Status & Household",
                  keys: ["employment_status", "sector", "indigent", "household_role"],
                },
              ].map((group) => (
                <Box
                  key={group.title}
                  sx={{
                    p: 1.25,
                    bgcolor: "#fff",
                    border: "1px solid #eedcdc",
                    borderRadius: 1.5,
                    display: "flex",
                    flexDirection: "column",
                    height: "100%",
                    boxSizing: "border-box",
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 700,
                      color: "#111",
                      mb: 0.4,
                      fontSize: "0.68rem",
                      textTransform: "uppercase",
                    }}
                  >
                    {group.title}
                  </Typography>
                  {group.keys.map((key) => {
                    const cat = analyticsCategories.find((c) => c.key === key);
                    if (!cat) return null;
                    return (
                      <FormControlLabel
                        key={cat.key}
                        sx={{
                          m: 0,
                          "& .MuiFormControlLabel-label": {
                            fontWeight: 500,
                            color: "#222",
                            fontSize: "0.75rem",
                          },
                        }}
                        control={
                          <Checkbox
                            size="small"
                            checked={Boolean(visibleCategories[cat.key])}
                            onChange={() => handleToggleCategory(cat.key)}
                            sx={{
                              color: "#9F423C",
                              padding: "2px 6px 2px 0",
                              "&.Mui-checked": { color: "#9F423C" },
                            }}
                          />
                        }
                        label={cat.label}
                      />
                    );
                  })}
                </Box>
              ))}
            </Box>

            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: 1.5,
                mt: 2,
                flexWrap: "wrap",
              }}
            >
              <Button
                variant="outlined"
                onClick={() => handleToggleAllTypes(!allTypesChecked)}
                sx={{
                  textTransform: "none",
                  borderRadius: "8px",
                  border: "1px solid #9F423C",
                  color: "#9F423C",
                  fontWeight: 700,
                  px: 3,
                  "&:hover": { bgcolor: "#fbeeee", borderColor: "#803430" },
                }}
              >
                {allTypesChecked ? "Unselect All" : "Show All"}
              </Button>
              <Button
                variant="contained"
                onClick={() => setMainFilterAnchor(null)}
                sx={{
                  textTransform: "none",
                  borderRadius: "8px",
                  bgcolor: "#9F423C",
                  color: "#fff",
                  fontWeight: 700,
                  px: 3.5,
                  "&:hover": { bgcolor: "#803430" },
                }}
              >
                Close
              </Button>
            </Box>
          </Box>
        </Popover>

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
              sm: "repeat(2, minmax(0, 1fr))",
              md: "repeat(4, minmax(0, 1fr))",
            },
            gap: 2.5,
            mb: 3,
          }}
        >
          <Paper sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', p: 2.2, borderRadius: 2, boxShadow: "none", border: "1px solid #eef1f4", height: "100%", boxSizing: "border-box", minHeight: { md: 120 }, overflow: "hidden" }}>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: '100%' }}>
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ color: "#000000", fontWeight: 800 }}>Total Residents</Typography>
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
                <Typography sx={{ color: "#000000", fontWeight: 800 }}>Total Households</Typography>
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
                <Typography sx={{ color: "#000000", fontWeight: 800 }}>Total Families</Typography>
              </Box>
              <Groups2OutlinedIcon sx={{ color: "#6E8C6B", ml: 1 }} />
            </Box>
            <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800, color: "#111", width: '100%' }}>
              {stats.familyCount.toLocaleString()}
            </Typography>
          </Paper>

          <Paper sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', p: 2.2, borderRadius: 2, boxShadow: "none", border: "1px solid #eef1f4", height: "100%", boxSizing: "border-box", minHeight: { md: 120 }, overflow: "hidden" }}>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: '100%' }}>
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ color: "#000000", fontWeight: 800 }}>Avg. Members per Household</Typography>
              </Box>
              <Groups2OutlinedIcon sx={{ color: "#C9A227", ml: 1 }} />
            </Box>
            <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800, color: "#111", width: '100%' }}>
              {stats.averageHouseholdMembers}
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
                        startIcon={<FilterAltOutlinedIcon sx={{ fontSize: "1rem !important" }} />}
                        onClick={(e) => openFilter(category.key, e)}
                        sx={{
                          ml: 1,
                          bgcolor: filterAnchors[category.key] || !allSelected ? "#fbeeee" : "#f8fafc",
                          color: filterAnchors[category.key] || !allSelected ? "#9F423C" : "#475569",
                          border: "1px solid",
                          borderColor: filterAnchors[category.key] || !allSelected ? "#f0b6b2" : "#e2e8f0",
                          textTransform: "none",
                          borderRadius: "8px",
                          px: 1.5,
                          py: 0.35,
                          fontWeight: 600,
                          fontSize: "0.78rem",
                          "&:hover": { bgcolor: "#fbeeee", borderColor: "#f0b6b2" },
                        }}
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
                      marginThreshold={12}
                      disableScrollLock
                      transitionDuration={0}
                      slotProps={{
                        paper: {
                          sx: {
                            mt: 1,
                            borderRadius: 1.5,
                            boxShadow: "0 4px 20px rgba(0,0,0,0.12)",
                            border: "1px solid rgba(159,66,60,0.16)",
                            bgcolor: "#fbf7f6",
                            maxWidth: "calc(100vw - 24px)",
                            maxHeight: "min(70vh, 420px)",
                            overflowY: "auto",
                            overflowX: "hidden",
                          },
                        },
                      }}
                    >
                      <Box sx={{ p: 1.5, width: "min(250px, calc(100vw - 24px))", boxSizing: "border-box" }}>
                        <Box
                          sx={{
                            p: 1.25,
                            bgcolor: "#fff",
                            border: "1px solid #eedcdc",
                            borderRadius: 1.5,
                            display: "flex",
                            flexDirection: "column",
                          }}
                        >
                          <Typography
                            variant="body2"
                            sx={{ fontWeight: 700, color: "#111", mb: 0.4, fontSize: "0.68rem", textTransform: "uppercase" }}
                          >
                            {category.label}
                          </Typography>
                          <FormControlLabel
                            sx={{
                              m: 0,
                              mb: 0.3,
                              "& .MuiFormControlLabel-label": {
                                fontWeight: 700,
                                color: "#4a4a4a",
                                fontSize: "0.75rem",
                              },
                            }}
                            control={
                              <Checkbox
                                size="small"
                                checked={allSelected}
                                indeterminate={!allSelected && someSelected}
                                onChange={(event) =>
                                  toggleAllCategoryValues(
                                    category.key,
                                    category.originalData.map((item) => item.name),
                                    event.target.checked,
                                  )
                                }
                                sx={{
                                  color: "#9F423C",
                                  padding: "2px 6px 2px 0",
                                  "&.Mui-checked, &.MuiCheckbox-indeterminate": { color: "#9F423C" },
                                }}
                              />
                            }
                            label="Select All"
                          />
                          {category.originalData.map((item) => (
                            <FormControlLabel
                              key={`${category.key}-${item.name}-popover`}
                              sx={{
                                m: 0,
                                "& .MuiFormControlLabel-label": {
                                  fontWeight: 500,
                                  color: "#222",
                                  fontSize: "0.75rem",
                                },
                              }}
                              control={
                                <Checkbox
                                  size="small"
                                  checked={(category.selectedValues || []).includes(item.name)}
                                  onChange={() => handleCategorySelectionToggle(category.key, item.name)}
                                  sx={{
                                    color: "#9F423C",
                                    padding: "2px 6px 2px 0",
                                    "&.Mui-checked": { color: "#9F423C" },
                                  }}
                                />
                              }
                              label={item.name}
                            />
                          ))}
                        </Box>
                        <Box sx={{ display: "flex", justifyContent: "center", mt: 1.5 }}>
                          <Button
                            size="small"
                            variant="contained"
                            onClick={() => closeFilter(category.key)}
                            sx={{
                              textTransform: "none",
                              borderRadius: "8px",
                              bgcolor: "#9F423C",
                              color: "#fff",
                              fontWeight: 700,
                              px: 3,
                              "&:hover": { bgcolor: "#803430" },
                            }}
                          >
                            Close
                          </Button>
                        </Box>
                      </Box>
                    </Popover>
                  </Box>
                  <Typography sx={{ color: "#666", mb: 2 }}>
                    {category.description}
                  </Typography>

                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: {
                        xs: "1fr",
                        md: category.chartType === "bar" ? "1fr 1fr" : "1.15fr 0.85fr",
                      },
                      gap: { xs: 2, md: category.chartType === "bar" ? 4 : 2 },
                      alignItems: "center",
                      minWidth: 0,
                    }}
                  >
                    <Box sx={{ minWidth: 0, height: { xs: 240, md: 320 }, position: "relative" }}>
                      <MeasuredChart>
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
                      </MeasuredChart>
                    </Box>
                    {category.chartType === "bar" ? (
                      <Box sx={{ minWidth: 0, alignSelf: "center" }}>
                        <Typography
                          sx={{
                            fontWeight: 700,
                            fontSize: "0.85rem",
                            color: "#111",
                            mb: 2,
                            textTransform: "uppercase",
                            letterSpacing: "0.05em",
                          }}
                        >
                          Age Breakdown
                        </Typography>
                        {category.data.length > 0 ? (
                          <Box sx={{ border: "1px solid #e9ecef", borderRadius: 2, overflow: "hidden" }}>
                            {category.data.map((item, index) => (
                              <Box
                                key={`${category.key}-${item.name}`}
                                sx={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: 1.5,
                                  p: 1.5,
                                  borderBottom:
                                    index < category.data.length - 1 ? "1px solid #e9ecef" : "none",
                                  bgcolor: index % 2 === 0 ? "#fafafa" : "#fff",
                                }}
                              >
                                <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                                  <Box
                                    sx={{
                                      width: 10,
                                      height: 10,
                                      borderRadius: "50%",
                                      bgcolor: chartColors[index % chartColors.length],
                                      flexShrink: 0,
                                    }}
                                  />
                                  <Typography sx={{ fontSize: "0.85rem", color: "#333", fontWeight: 600 }} noWrap>
                                    {item.name}
                                  </Typography>
                                </Box>
                                <Typography sx={{ fontSize: "0.85rem", color: "#111", fontWeight: 800 }}>
                                  {item.value}
                                </Typography>
                              </Box>
                            ))}
                          </Box>
                        ) : (
                          <Typography sx={{ color: "#777", fontSize: "0.9rem" }}>No data to display.</Typography>
                        )}
                      </Box>
                    ) : (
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

      {/* Document Analytics Section */}
      <Paper sx={{ p: 4, mb: 4, borderRadius: 3, border: "1px solid #e9ecef", boxShadow: "0px 4px 20px rgba(0,0,0,0.03)" }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800, color: "#111" }}>
              Document Requests & Purposes
            </Typography>
            <Typography variant="body2" sx={{ color: "#666" }}>
              Breakdown of requested document types and purposes.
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
        <Box sx={{ mb: 3 }}></Box>

        {documentTypes.length > 0 && (() => {
          const totalByType = documentTypes.reduce((sum, item) => sum + (Number(item.count) || 0), 0);
          return (
            <Box sx={{ mb: 4 }}>
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1.75, flexWrap: "wrap", gap: 1 }}>
                <Typography sx={{ fontWeight: 800, fontSize: "0.85rem", color: "#000000", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Top Requested Document Types
                </Typography>
                <Chip
                  size="small"
                  label={`Total Issued: ${totalByType.toLocaleString()}`}
                  sx={{ fontWeight: 700, bgcolor: "#fbf7f6", color: "#9F423C", border: "1px solid #ead8d6" }}
                />
              </Box>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "1fr",
                    sm: "repeat(2, minmax(0, 1fr))",
                    lg: documentTypes.length >= 3 ? "repeat(3, minmax(0, 1fr))" : "repeat(2, minmax(0, 1fr))",
                  },
                  gap: 2,
                }}
              >
                {documentTypes.map((item, index) => {
                  const accent = chartColors[index % chartColors.length];
                  const countVal = Number(item.count) || 0;
                  const pct = totalByType > 0 ? Math.round((countVal / totalByType) * 100) : 0;
                  return (
                    <Box
                      key={item.document_type || index}
                      sx={{
                        p: 2.25,
                        borderRadius: 2.5,
                        border: "1px solid #ead8d6",
                        bgcolor: "#fbf7f6",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        gap: 1.5,
                      }}
                    >
                      <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 1.5 }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
                          <Box
                            sx={{
                              width: 40,
                              height: 40,
                              borderRadius: 2,
                              bgcolor: "#ffffff",
                              border: "1px solid #ead8d6",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            <DescriptionOutlinedIcon sx={{ color: accent, fontSize: 22 }} />
                          </Box>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontSize: "0.95rem", color: "#000000", fontWeight: 800, lineHeight: 1.3 }}>
                              {item.label || item.document_type}
                            </Typography>
                            <Typography sx={{ fontSize: "0.78rem", color: "#64748b", fontWeight: 600, mt: 0.25 }}>
                              Rank #{index + 1} • {pct}% of issued
                            </Typography>
                          </Box>
                        </Box>
                        <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                          <Typography sx={{ fontSize: "1.5rem", color: "#000000", fontWeight: 800, lineHeight: 1.1 }}>
                            {countVal.toLocaleString()}
                          </Typography>
                          <Typography sx={{ fontSize: "0.7rem", color: "#64748b", fontWeight: 700, textTransform: "uppercase" }}>
                            {countVal === 1 ? "Copy" : "Copies"}
                          </Typography>
                        </Box>
                      </Box>

                      <Box sx={{ width: "100%", height: 7, borderRadius: 999, bgcolor: "#ead8d6", overflow: "hidden" }}>
                        <Box
                          sx={{
                            width: `${pct}%`,
                            height: "100%",
                            borderRadius: 999,
                            bgcolor: accent,
                            transition: "width 0.3s ease",
                          }}
                        />
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            </Box>
          );
        })()}

        {documentPurposes.length > 0 ? (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 4 }}>
            <Box sx={{ width: '100%', height: 320 }}>
              <MeasuredChart>
                <BarChart data={documentPurposes} layout="vertical" margin={{ top: 10, right: 30, left: 100, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#eaeaea" />
                  <XAxis type="number" tick={{ fontSize: 12, fill: "#777" }} />
                  <YAxis type="category" dataKey="purpose" tick={{ fontSize: 11, fill: "#444" }} width={90} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f3f5" }} />
                  <Bar dataKey="count" fill="#9F423C" radius={[0, 4, 4, 0]} barSize={24} />
                </BarChart>
              </MeasuredChart>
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
              Choose a report style and the sections to include. Use Save as PDF in the print window.
            </Typography>
          </Box>
          <IconButton onClick={() => setOpenPdfModal(false)} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ py: 2.5 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>Report Style</Typography>
          <RadioGroup
            row
            value={pdfPrintOptions.reportStyle}
            onChange={(event) => setPdfPrintOptions((prev) => ({ ...prev, reportStyle: event.target.value }))}
            sx={{ mb: 2 }}
          >
            <FormControlLabel value="details" control={<Radio sx={{ color: "#9F423C", "&.Mui-checked": { color: "#9F423C" } }} />} label="Details Only" />
            <FormControlLabel value="visuals" control={<Radio sx={{ color: "#9F423C", "&.Mui-checked": { color: "#9F423C" } }} />} label="Details + Visuals" />
          </RadioGroup>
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
                  Summary Cards (Total Residents, Total Households, Total Families, Avg. Members per Household)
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
                  Document Types & Request Purposes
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
            variant="outlined"
            onClick={() => setOpenPdfModal(false)}
            sx={{
              textTransform: "none",
              borderRadius: 2,
              fontWeight: 600,
              color: "#64748b",
              borderColor: "#cbd5e1",
              px: 2.5,
              "&:hover": { borderColor: "#94a3b8", bgcolor: "#f8fafc" },
            }}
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
              !Object.values(pdfPrintOptions.categories).some(Boolean) &&
              !pdfPrintOptions.includeDocumentPurposes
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
      <Dialog open={exportOutcomeOpen} onClose={() => {}} maxWidth="xs" fullWidth>
        <DialogTitle>Was the PDF saved or printed?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            The browser cannot tell whether you saved, printed, or canceled. Your answer and account will be recorded in Audit Trails.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button disabled={pdfOutcomeLoading} onClick={() => recordPdfOutcome("not_saved")}>No</Button>
          <Button disabled={pdfOutcomeLoading} variant="contained" onClick={() => recordPdfOutcome("saved_or_printed")}>Yes, Saved or Printed</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default SuperAdminReports;
