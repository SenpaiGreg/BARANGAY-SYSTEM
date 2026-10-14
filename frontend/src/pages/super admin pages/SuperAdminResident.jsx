import React, { useState, useEffect, useMemo } from "react";
import {
  Box,
  Typography,
  Button,
  TextField,
  InputAdornment,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Paper,
  IconButton,
  Container,
  Dialog,
  DialogContent,
  Select,
  MenuItem,
  Grid,
  Collapse,
  CircularProgress,
  LinearProgress,
  Alert,
  DialogTitle,
  DialogActions,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Radio,
  RadioGroup,
  Popover,
  Autocomplete,
  Stack,
  Chip,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import ArchiveIcon from "@mui/icons-material/Archive";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import VisibilityIcon from "@mui/icons-material/Visibility";
import API from "../../api/axiosConfig";
import FilterPanel from "../../components/FilterPanel";

const RESIDENT_FIELD_OPTIONS = [
  { key: "house_block_lot_no", label: "House #" },
  { key: "street_purok_sitio_subd", label: "Street Name" },
  { key: "last_name", label: "Surname" },
  { key: "first_name", label: "Given Name" },
  { key: "middle_name", label: "Middle Name" },
  { key: "age", label: "Age" },
  { key: "civil_status", label: "Marital Status" },
  { key: "birth_date", label: "Birth Date (Day/M/Year)" },
  { key: "gender", label: "Gender" },
  { key: "is_head", label: "Head of the Family" },
  { key: "is_housewife", label: "Housewife" },
  { key: "on_school", label: "on School" },
  { key: "out_of_school", label: "out of School" },
  { key: "is_senior", label: "Senior" },
  { key: "is_pwd", label: "PWD" },
  { key: "is_solo_parent", label: "Solo Parent" },
];

// Reusable styles for Dialog
const textFieldSx = (hasError) => ({
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#F9F3F3",
    borderRadius: "6px",
    "& fieldset": {
      borderColor: hasError ? "#d32f2f" : "#D4A5A5",
      borderWidth: 1,
    },
    "&:hover fieldset": {
      borderColor: hasError ? "#d32f2f" : "#9F423C",
    },
    "&.Mui-focused fieldset": {
      borderColor: hasError ? "#d32f2f" : "#9F423C",
      borderWidth: 1.5,
    },
    "& input": {
      color: "#333",
      fontSize: "0.95rem",
      padding: "10px 14px",
    },
    "& input:-webkit-autofill": {
      WebkitBoxShadow: "0 0 0 1000px #F9F3F3 inset !important",
      WebkitTextFillColor: "#333 !important",
    },
  },
});

const selectSx = (hasError) => ({
  backgroundColor: "#F9F3F3",
  borderRadius: "6px",
  "& .MuiOutlinedInput-notchedOutline": {
    borderColor: hasError ? "#d32f2f" : "#D4A5A5",
    borderWidth: 1,
  },
  "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "#9F423C" },
  "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
    borderColor: "#9F423C",
    borderWidth: 1.5,
  },
  "& .MuiSelect-select": {
    padding: "10px 14px",
    fontSize: "0.95rem",
    color: "#333",
  },
});

const dialogPaperSx = {
  borderRadius: 3,
  bgcolor: "#fff",
  boxShadow: "0 8px 32px rgba(0,0,0,0.1)",
};

const formBtnSx = {
  bgcolor: "#9F423C",
  color: "white",
  fontWeight: "bold",
  fontSize: "0.95rem",
  py: 1.2,
  px: 8,
  borderRadius: 2,
  textTransform: "none",
  "&:hover": {
    bgcolor: "#803430",
  },
};



const dialogHeaderSx = {
  fontWeight: "bold",
  color: "#9F423C",
  textAlign: "center",
  mb: 4,
  letterSpacing: 1,
  fontSize: "1.5rem",
  textTransform: "uppercase",
};

const fieldLabelSx = {
  fontWeight: 600,
  color: "#222",
  fontSize: "0.85rem",
  mb: 0.8,
  ml: 0.5,
};

function SuperAdminResident() {
  const [residents, setResidents] = useState([]);
  const [households, setHouseholds] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [openOverview, setOpenOverview] = useState(false);
  const [openConfirm, setOpenConfirm] = useState(false);
  const [isViewMode, setIsViewMode] = useState(false);
  const [filterAnchor, setFilterAnchor] = useState(null);
  const [openArchiveConfirm, setOpenArchiveConfirm] = useState(false);
  const [residentToArchive, setResidentToArchive] = useState(null);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [openDataDialog, setOpenDataDialog] = useState(false);
  const [dataAction, setDataAction] = useState("export");
  const [importPreview, setImportPreview] = useState(null);
  const [previewViewList, setPreviewViewList] = useState(null);
  const [importProgress, setImportProgress] = useState(null);
  const [importReport, setImportReport] = useState(null);
  const [selectedFields, setSelectedFields] = useState(
    RESIDENT_FIELD_OPTIONS.map((field) => field.key),
  );
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [jumpPage, setJumpPage] = useState("");

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };



  useEffect(() => {
    setPage(0);
  }, [searchQuery, filterAnchor]);

  const fetchResidents = async () => {
    try {
      const response = await API.get("/residents/");
      if (response.data.success) {
        setResidents(response.data.residents);
      }
    } catch (error) {
      console.error("Error fetching residents:", error);
    }
  };

  const fetchHouseholds = async () => {
    try {
      const response = await API.get("/households/");
      if (response.data.success) {
        setHouseholds(response.data.households || []);
      }
    } catch (error) {
      console.error("Error fetching households:", error);
    }
  };

  useEffect(() => {
    fetchResidents();
    fetchHouseholds();
  }, []);

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    middleName: "",
    suffix: "",
    houseBlockLotNo: "",
    streetPurokSitioSubd: "",
    barangay: "",
    cityMunicipality: "",
    province: "",
    placeOfBirth: "",
    address: "",
    gender: "",
    birthDate: "",
    civilStatus: "",
    empStatus: "",
    contact: "",
    emailAddress: "",
    height: "",
    weight: "",
    religion: "",
    educationalAttainment: [],
    lifeStatus: "Alive",
    sector: "N/A",
    householdRole: "",
    householdId: "",
    tenureType: "owned",
  });

  const [filters, setFilters] = useState({
    gender: [],
    civilStatus: [],
    age: [],
    lifeStatus: [],
    sector: [],
    employmentStatus: [],
    sortOrder: "asc",
  });

  const openActionDialog = (action) => {
    setDataAction(action);
    setOpenDataDialog(true);
  };

  const closeActionDialog = () => {
    setOpenDataDialog(false);
  };

  const handleFieldCheckbox = (fieldKey) => {
    setSelectedFields((prev) => {
      if (prev.includes(fieldKey)) {
        return prev.filter((value) => value !== fieldKey);
      }
      return [...prev, fieldKey];
    });
  };

  const toggleSelectAllFields = (isChecked) => {
    setSelectedFields(
      isChecked ? RESIDENT_FIELD_OPTIONS.map((field) => field.key) : [],
    );
  };

  const selectedFieldDefs = RESIDENT_FIELD_OPTIONS.filter((field) =>
    selectedFields.includes(field.key),
  );

  const normalizeHeader = (value) =>
    String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");

  const csvEscape = (value) => {
    const stringValue = String(value ?? "");
    if (/[",\n]/.test(stringValue)) {
      return `"${stringValue.replace(/"/g, '""')}"`;
    }
    return stringValue;
  };

  const exportSelectedFields = async () => {
    const rows = filteredResidents;
    if (rows.length === 0) {
      setErrorMsg("No resident records available for export.");
      return;
    }

    const FIELD_COLUMNS = {
      house_block_lot_no: { h1: "ADDRESS", h2: ["House #"], val: (r) => [r.house_block_lot_no || ""] },
      street_purok_sitio_subd: { h1: "", h2: ["Street Name"], val: (r) => [r.street_purok_sitio_subd || ""] },
      last_name: { h1: "NAME", h2: ["Surname"], val: (r) => [r.last_name || ""] },
      first_name: { h1: "", h2: ["Given"], val: (r) => [r.first_name || ""] },
      middle_name: { h1: "", h2: ["Middle"], val: (r) => [r.middle_name || ""] },
      age: { h1: "Age", h2: ["Age"], val: (r, ctx) => [ctx.age] },
      civil_status: { h1: "Marital Status", h2: ["Married/Single/Widowed"], val: (r) => [r.civil_status || ""] },
      birth_date: { h1: "BIRTHDAY", h2: ["Day", "M", "Year"], val: (r, ctx) => [ctx.day, ctx.month, ctx.year] },
      gender: { h1: "GENDER", h2: ["M/F"], val: (r) => [r.gender === "Male" ? "M" : r.gender === "Female" ? "F" : r.gender || ""] },
      is_head: { h1: "STATUS", h2: ["Head of the Family"], val: (r, ctx) => [ctx.isHead ? "✓" : ""] },
      is_housewife: { h1: "", h2: ["Housewife"], val: (r, ctx) => [ctx.isHousewife ? "✓" : ""] },
      on_school: { h1: "", h2: ["on School"], val: (r, ctx) => [ctx.onSchool ? "✓" : ""] },
      out_of_school: { h1: "", h2: ["out of School"], val: (r, ctx) => [ctx.outOfSchool ? "✓" : ""] },
      is_senior: { h1: "", h2: ["Senior"], val: (r, ctx) => [ctx.isSenior ? "✓" : ""] },
      is_pwd: { h1: "", h2: ["PWD"], val: (r, ctx) => [ctx.isPwd ? "✓" : ""] },
      is_solo_parent: { h1: "", h2: ["Solo Parent"], val: (r, ctx) => [ctx.isSoloParent ? "✓" : ""] },
    };

    const h1List = [];
    const h2List = [];
    selectedFieldDefs.forEach((field) => {
      const col = FIELD_COLUMNS[field.key];
      if (col) {
        col.h2.forEach((subName, idx) => {
          h1List.push(idx === 0 ? col.h1 : "");
          h2List.push(subName);
        });
      }
    });

    const headerRow1 = h1List.map(csvEscape).join(",");
    const headerRow2 = h2List.map(csvEscape).join(",");

    const bodyRows = rows.map((resident) => {
      let age = "";
      let day = "";
      let month = "";
      let year = "";
      if (resident.birth_date) {
        const parts = String(resident.birth_date).split("-");
        if (parts.length === 3) {
          year = parts[0];
          month = parseInt(parts[1], 10) || parts[1];
          day = parseInt(parts[2], 10) || parts[2];
          const bDate = new Date(resident.birth_date);
          if (!isNaN(bDate)) {
            const today = new Date();
            age = today.getFullYear() - bDate.getFullYear();
            const m = today.getMonth() - bDate.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < bDate.getDate())) {
              age--;
            }
          }
        }
      }

      const isHead = households.some(
        (h) =>
          h.household_head_resident &&
          String(h.household_head_resident.id) === String(resident.id),
      );
      const isHousewife =
        resident.sector === "Housewife" ||
        (resident.gender === "Female" &&
          (resident.employment_status === "Unemployed" ||
            resident.employment_status === "Housewife"));
      const onSchool = resident.employment_status === "Student";
      const outOfSchool = resident.employment_status === "Out of School";
      const isSenior =
        resident.sector === "Senior Citizen" || (age !== "" && age >= 60);
      const isPwd = resident.sector === "PWD";
      const isSoloParent = resident.sector === "Single Parent";

      const ctx = {
        age,
        day,
        month,
        year,
        isHead,
        isHousewife,
        onSchool,
        outOfSchool,
        isSenior,
        isPwd,
        isSoloParent,
      };

      const rowValues = [];
      selectedFieldDefs.forEach((field) => {
        const col = FIELD_COLUMNS[field.key];
        if (col) {
          rowValues.push(...col.val(resident, ctx));
        }
      });

      return rowValues.map(csvEscape).join(",");
    });

    const csvContent = [headerRow1, headerRow2, ...bodyRows].join("\n");
    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.setAttribute(
      "download",
      `residents_export_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    closeActionDialog();
    try {
      await API.post("/audit-trails/log-export/", {
        action: "EXPORT RESIDENT DATA",
        category: "security",
        target_name: "Resident Population Database",
        details: {
          file_type: "CSV Spreadsheet",
          total_records: rows.length,
          exported_fields: selectedFieldDefs.map((f) => f.label),
        },
      });
    } catch (e) {
      console.error("Failed to log export audit:", e);
    }

    setSuccessMsg(`✓ Exported ${rows.length} resident record(s).`);
    setTimeout(() => setSuccessMsg(""), 3000);
  };

  const parseCsvRows = (csvText) => {
    const lines = csvText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length < 2) return { headers: [], dataRows: [] };

    const parseLine = (line) => {
      const values = [];
      let current = "";
      let inQuotes = false;

      for (let i = 0; i < line.length; i += 1) {
        const char = line[i];
        const nextChar = line[i + 1];

        if (char === '"' && inQuotes && nextChar === '"') {
          current += '"';
          i += 1;
        } else if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === "," && !inQuotes) {
          values.push(current.trim());
          current = "";
        } else {
          current += char;
        }
      }

      values.push(current.trim());
      return values;
    };

    let headerIndex = 0;
    const firstLower = lines[0].toLowerCase();
    const secondLower = lines.length > 1 ? lines[1].toLowerCase() : "";
    if (
      secondLower.includes("surname") ||
      secondLower.includes("given") ||
      secondLower.includes("house") ||
      firstLower.includes("birthday") ||
      firstLower.includes("address")
    ) {
      headerIndex = 1;
    }

    const headers = parseLine(lines[headerIndex]);
    const dataRows = lines
      .slice(headerIndex + 1)
      .map((line) => parseLine(line));
    return { headers, dataRows };
  };

  const importSelectedFields = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (selectedFieldDefs.length === 0) {
      setErrorMsg("Select at least one field before importing.");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg("");

      const text = await file.text();
      const { headers, dataRows } = parseCsvRows(text);

      if (!headers.length || !dataRows.length) {
        setErrorMsg(
          "The selected file is empty or invalid. Please use a CSV file with data rows.",
        );
        return;
      }

      const normalizedHeaderMap = new Map(
        headers.map((header, index) => [normalizeHeader(header), index]),
      );

      const findColumnIndex = (field) => {
        const aliases = {
          house_block_lot_no: ["house", "houseblocklotno", "housenum"],
          street_purok_sitio_subd: ["streetname", "streetpuroksitiosubd", "street"],
          last_name: ["surname", "lastname", "last"],
          first_name: ["given", "givenname", "firstname", "first"],
          middle_name: ["middle", "middlename", "mid"],
          age: ["age"],
          civil_status: ["marriedsinglewidowed", "maritalstatus", "civilstatus"],
          gender: ["mf", "gender", "sex"],
          birth_date: ["birthdate", "birthday", "birth", "dob"],
          is_head: ["headofthefamily", "headoffamily", "head"],
          is_housewife: ["housewife"],
          on_school: ["onschool", "inschool", "school"],
          out_of_school: ["outofschool"],
          is_senior: ["senior", "seniorcitizen"],
          is_pwd: ["pwd"],
          is_solo_parent: ["soloparent", "singleparent"],
        };
        const directLabel = normalizedHeaderMap.get(
          normalizeHeader(field.label),
        );
        const directKey = normalizedHeaderMap.get(normalizeHeader(field.key));
        if (directLabel !== undefined) return directLabel;
        if (directKey !== undefined) return directKey;

        const aliasList = aliases[field.key] || [];
        for (const alias of aliasList) {
          if (normalizedHeaderMap.has(normalizeHeader(alias))) {
            return normalizedHeaderMap.get(normalizeHeader(alias));
          }
        }
        if (
          field.key === "birth_date" &&
          normalizedHeaderMap.has("year") &&
          normalizedHeaderMap.has("day")
        ) {
          return normalizedHeaderMap.get("year");
        }
        return undefined;
      };

      const selectedColumns = selectedFieldDefs.map((field) => ({
        key: field.key,
        index: findColumnIndex(field),
      }));

      const requiredKeys = ["last_name", "first_name"];
      const missingColumns = selectedColumns
        .filter(
          (column) =>
            column.index === undefined && requiredKeys.includes(column.key),
        )
        .map(
          (column) =>
            RESIDENT_FIELD_OPTIONS.find((field) => field.key === column.key)
              ?.label || column.key,
        );

      if (missingColumns.length > 0) {
        setErrorMsg(
          `Missing required column(s) in CSV: ${missingColumns.join(", ")}`,
        );
        return;
      }

      const newRecords = [];
      const existingRecords = [];
      const invalidRecords = [];

      dataRows.forEach((row, rowIndex) => {
        const payload = {};
        selectedColumns.forEach((column) => {
          if (column.index !== undefined) {
            payload[column.key] = row[column.index] || "";
          }
        });

        if (!payload.first_name || !payload.last_name) {
          invalidRecords.push({
            rowNumber: rowIndex + 1,
            reason: "Missing Surname or Given Name",
            row,
            payload,
          });
          return;
        }

        const suffixPattern = /\s+(Jr\.?|Sr\.?|III|IV|II|V|VI|VII|VIII)$/i;
        const suffixMatch = payload.first_name.match(suffixPattern);
        if (suffixMatch) {
          payload.suffix = suffixMatch[1];
          payload.first_name = payload.first_name
            .replace(suffixPattern, "")
            .trim();
        }

        const csvFirstName = String(payload.first_name).trim().toLowerCase();
        const csvLastName = String(payload.last_name).trim().toLowerCase();
        const match = residents.find((r) => {
          const dbFirst = String(r.first_name || "").trim().toLowerCase();
          const dbLast = String(r.last_name || "").trim().toLowerCase();
          const dbFullFirst = `${r.first_name || ""} ${r.suffix || ""}`
            .trim()
            .toLowerCase();
          return (
            dbLast === csvLastName &&
            (dbFirst === csvFirstName || dbFullFirst === csvFirstName)
          );
        });

        if (match) {
          existingRecords.push({
            rowNumber: rowIndex + 1,
            existingId: match.id,
            existingResident: match,
            row,
            payload,
          });
        } else {
          newRecords.push({
            rowNumber: rowIndex + 1,
            row,
            payload,
          });
        }
      });

      setImportPreview({
        newRecords,
        existingRecords,
        invalidRecords,
        selectedColumns,
        normalizedHeaderMap,
      });
      closeActionDialog();
    } catch (error) {
      console.error("Import error:", error);
      setErrorMsg(
        "Import failed. Please check your CSV content and try again.",
      );
    } finally {
      setLoading(false);
      event.target.value = "";
    }
  };

  const executeCsvImport = async (actionChoice = "rewrite") => {
    if (!importPreview) return;
    const {
      newRecords,
      existingRecords,
      invalidRecords,
      normalizedHeaderMap,
    } = importPreview;

    setImportPreview(null);
    const totalRows =
      newRecords.length + existingRecords.length + invalidRecords.length;

    setImportProgress({
      current: 0,
      total: totalRows,
      percentage: 0,
      label: "Starting import...",
    });

    let createdCount = 0;
    let updatedCount = 0;
    const skippedList = [
      ...invalidRecords.map(
        (item) => `Row ${item.rowNumber}: ${item.reason}`,
      ),
    ];
    const failedList = [];

    const workingHouseholds = [...(households || [])];
    let processedCount = 0;

    const preparePayload = (payload, row) => {
      const p = { ...payload };
      if (p.gender === "M" || p.gender === "m") p.gender = "Male";
      else if (p.gender === "F" || p.gender === "f") p.gender = "Female";

      if (
        normalizedHeaderMap.has("year") &&
        normalizedHeaderMap.has("day")
      ) {
        const yVal = row[normalizedHeaderMap.get("year")] || "";
        const mVal =
          row[
            normalizedHeaderMap.get("m") ?? normalizedHeaderMap.get("month")
          ] || "";
        const dVal = row[normalizedHeaderMap.get("day")] || "";
        if (yVal && mVal && dVal) {
          const mPadded = String(mVal).trim().padStart(2, "0");
          const dPadded = String(dVal).trim().padStart(2, "0");
          p.birth_date = `${String(yVal).trim()}-${mPadded}-${dPadded}`;
        }
      }

      const checkMark = (colName) => {
        const idx = normalizedHeaderMap.get(normalizeHeader(colName));
        if (idx === undefined) return false;
        const val = String(row[idx] || "").trim();
        return val === "✓" || val === "yes" || val === "true" || val === "1";
      };

      if (checkMark("Senior") || checkMark("Senior Citizen"))
        p.sector = "Senior Citizen";
      else if (checkMark("PWD")) p.sector = "PWD";
      else if (checkMark("Solo Parent") || checkMark("Single Parent"))
        p.sector = "Single Parent";
      else p.sector = "N/A";

      if (checkMark("on School") || checkMark("in School"))
        p.employment_status = "Student";
      else if (checkMark("out of School"))
        p.employment_status = "Out of School";
      else if (checkMark("Housewife"))
        p.employment_status = "Housewife";
      else p.employment_status = "Unemployed";

      if (p.birth_date === "") delete p.birth_date;
      return {
        prepared: p,
        isHead:
          checkMark("Head of the Family") ||
          checkMark("is_head") ||
          checkMark("Head"),
        isHousewife: checkMark("Housewife"),
      };
    };

    for (const item of existingRecords) {
      processedCount++;
      setImportProgress({
        current: processedCount,
        total: totalRows,
        percentage: Math.round((processedCount / totalRows) * 100),
        label: `Checking existing record: ${item.payload.first_name} ${item.payload.last_name}`,
      });

      if (actionChoice === "new_only") {
        skippedList.push(
          `Row ${item.rowNumber}: ${item.payload.first_name} ${item.payload.last_name} (Already Exists - Skipped)`,
        );
        continue;
      }

      try {
        const { prepared } = preparePayload(item.payload, item.row);
        await API.put(`/residents/${item.existingId}/`, prepared);
        updatedCount++;
      } catch (err) {
        failedList.push(
          `Row ${item.rowNumber}: ${item.payload.first_name} ${item.payload.last_name} (Failed to update)`,
        );
      }
    }

    const sortedNewRecords = [...newRecords].sort((a, b) => {
      const aIsHead = preparePayload(a.payload, a.row).isHead;
      const bIsHead = preparePayload(b.payload, b.row).isHead;
      return (bIsHead === true) - (aIsHead === true);
    });

    for (const item of sortedNewRecords) {
      processedCount++;
      setImportProgress({
        current: processedCount,
        total: totalRows,
        percentage: Math.round((processedCount / totalRows) * 100),
        label: `Importing new record: ${item.payload.first_name} ${item.payload.last_name}`,
      });

      try {
        const { prepared, isHead, isHousewife } = preparePayload(item.payload, item.row);
        const resResponse = await API.post("/residents/", prepared);
        const newResidentId = resResponse.data?.resident?.id;

        if (newResidentId) {
          createdCount++;
          
          if (prepared.house_block_lot_no && prepared.street_purok_sitio_subd) {
            const matchingHh = workingHouseholds.find(
              (hh) =>
                String(hh.house_block_lot_no || "").trim().toLowerCase() ===
                  String(prepared.house_block_lot_no).trim().toLowerCase() &&
                String(hh.street_purok_sitio_subd || "").trim().toLowerCase() ===
                  String(prepared.street_purok_sitio_subd).trim().toLowerCase(),
            );

            if (matchingHh && matchingHh.id) {
              const existingMemberIds = (matchingHh.members || []).map((m) => m.id || m);
              const nextMemberIds = Array.from(new Set([...existingMemberIds, newResidentId]));
              
              const payloadHh = {
                house_block_lot_no: matchingHh.house_block_lot_no || prepared.house_block_lot_no,
                street_purok_sitio_subd: matchingHh.street_purok_sitio_subd || prepared.street_purok_sitio_subd,
                barangay: matchingHh.barangay || prepared.barangay || "Malaruhat",
                city_municipality: matchingHh.city_municipality || prepared.city_municipality || "Tuy",
                address: matchingHh.address || "",
                tenure_type: matchingHh.tenure_type || "owned",
                member_ids: nextMemberIds,
              };

              if (isHead) {
                payloadHh.member_relationships = {
                  ...(payloadHh.member_relationships || {}),
                  [newResidentId]: "Head of the Family",
                };
              } else if (isHousewife) {
                payloadHh.member_relationships = {
                  ...(payloadHh.member_relationships || {}),
                  [newResidentId]: "Housewife",
                };
              }

              await API.put(`/households/${matchingHh.id}/`, payloadHh);
              matchingHh.members = nextMemberIds.map((id) => ({ id }));
            } else {
              const computedAddress = [
                prepared.house_block_lot_no,
                prepared.street_purok_sitio_subd,
                prepared.barangay || "Malaruhat",
                prepared.city_municipality || "Tuy",
                "Batangas",
              ].filter(Boolean).join(", ");

              const hhRes = await API.post("/households/", {
                household_head_resident_id: newResidentId,
                member_ids: [newResidentId],
                house_block_lot_no: prepared.house_block_lot_no || "",
                street_purok_sitio_subd: prepared.street_purok_sitio_subd || "",
                barangay: prepared.barangay || "Malaruhat",
                city_municipality: prepared.city_municipality || "Tuy",
                address: computedAddress,
                tenure_type: "owned",
              });
              
              const newHh = hhRes.data?.household || hhRes.data;
              if (newHh) {
                workingHouseholds.push({
                  ...newHh,
                  house_block_lot_no: prepared.house_block_lot_no || "",
                  street_purok_sitio_subd: prepared.street_purok_sitio_subd || "",
                  members: [{ id: newResidentId }],
                });
              }
            }
          }
        }
      } catch (err) {
        const errorMsg = err.response?.data?.errors || err.response?.data?.message || err.message;
        failedList.push(
          `Row ${item.rowNumber}: ${item.payload.first_name} ${item.payload.last_name} (Failed to create: ${JSON.stringify(errorMsg)})`,
        );
      }
    }

    await fetchResidents();
    await fetchHouseholds();

    try {
      await API.post("/audit-trails/log-export/", {
        action: "IMPORT RESIDENT DATA",
        category: "resident",
        target_name: "Resident Database CSV Import",
        details: {
          created_records: createdCount,
          updated_records: updatedCount,
          total_processed: processedCount,
        },
      });
    } catch (e) {
      console.error("Failed to log import audit:", e);
    }

    setImportProgress(null);
    setImportReport({
      created: createdCount,
      updated: updatedCount,
      skipped: skippedList,
      failed: failedList,
    });
  };

  const handleOpenDialog = (resident = null, mode = "edit") => {
    if (resident) {
      setEditingId(resident.id);
      setFormData({
        firstName: resident.first_name || "",
        lastName: resident.last_name || "",
        middleName: resident.middle_name || "",
        suffix: resident.suffix || "",
        houseBlockLotNo: resident.house_block_lot_no || "",
        streetPurokSitioSubd: resident.street_purok_sitio_subd || "",
        barangay: resident.barangay || "",
        cityMunicipality: resident.city_municipality || "",
        province: resident.province || "",
        placeOfBirth: resident.place_of_birth || "",
        address: resident.address || "",
        gender: resident.gender || "",
        birthDate: resident.birth_date || "",
        civilStatus: resident.civil_status || "",
        empStatus: resident.employment_status || "",
        contact: resident.contact_no || "",
        emailAddress: resident.email_address || "",
        height: resident.height || "",
        weight: resident.weight || "",
        religion: resident.religion || "",
        educationalAttainment: resident.educational_attainment || [],
        lifeStatus: resident.life_status || "Alive",
        sector: resident.sector || "N/A",
        householdRole: "",
        householdId: "",
        tenureType: "owned",
      });
    } else {
      setEditingId(null);
      setFormData({
        firstName: "",
        lastName: "",
        middleName: "",
        suffix: "",
        houseBlockLotNo: "",
        streetPurokSitioSubd: "",
        barangay: "Sto. Niño",
        cityMunicipality: "Quezon City",
        province: "",
        placeOfBirth: "",
        address: "",
        gender: "",
        birthDate: "",
        civilStatus: "",
        empStatus: "",
        contact: "",
        emailAddress: "",
        height: "",
        weight: "",
        religion: "",
        educationalAttainment: [],
        lifeStatus: "Alive",
        sector: "N/A",
        householdRole: "",
        householdId: "",
        tenureType: "owned",
      });
    }
    setErrors({});
    if (mode === "view") {
      setIsViewMode(true);
      setOpenOverview(true);
    } else {
      setIsViewMode(false);
      setOpenDialog(true);
    }
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setOpenOverview(false);
    setOpenConfirm(false);
    setEditingId(null);
    setErrors({});
    setIsViewMode(false);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === "birthDate" && value) {
      const year = value.split("-")[0];
      if (year && year.length > 4) {
        return;
      }
    }

    if (name === "householdId" && value) {
      const selectedHousehold = households.find((h) => String(h.id) === String(value));
      if (selectedHousehold) {
        setFormData((prev) => ({
          ...prev,
          [name]: value,
          houseBlockLotNo: selectedHousehold.house_block_lot_no || "",
          streetPurokSitioSubd: selectedHousehold.street_purok_sitio_subd || "",
          barangay: selectedHousehold.barangay || "",
          cityMunicipality: selectedHousehold.city_municipality || "",
          province: selectedHousehold.province || prev.province,
          tenureType: selectedHousehold.tenure_type || "owned",
        }));
      } else {
        setFormData((prev) => ({ ...prev, [name]: value }));
      }
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleEducationChange = (value) => {
    setFormData((prev) => {
      const exists = prev.educationalAttainment.includes(value);
      return {
        ...prev,
        educationalAttainment: exists
          ? prev.educationalAttainment.filter((item) => item !== value)
          : [...prev.educationalAttainment, value],
      };
    });
  };

  const handleFilterToggle = (name, value) => {
    setFilters((prev) => {
      const arr = prev[name] || [];
      if (arr.includes(value)) {
        return { ...prev, [name]: arr.filter((v) => v !== value) };
      }
      return { ...prev, [name]: [...arr, value] };
    });
  };

  const toggleSelectAllFilter = (name, isChecked, options = []) => {
    setFilters((prev) => ({ ...prev, [name]: isChecked ? [...options] : [] }));
  };

  const buildAddressFromParts = () => {
    const parts = [
      formData.houseBlockLotNo,
      formData.streetPurokSitioSubd,
      formData.barangay,
      formData.cityMunicipality,
      formData.province,
    ];
    return parts
      .map((part) => String(part || "").trim())
      .filter(Boolean)
      .join(", ");
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.firstName.trim()) newErrors.firstName = "Required";
    if (!formData.lastName.trim()) newErrors.lastName = "Required";
    if (!formData.birthDate) {
      newErrors.birthDate = "Required";
    } else {
      const year = formData.birthDate.split("-")[0];
      if (year && year.length > 4) {
        newErrors.birthDate = "Year must be 4 digits";
      }
    }
    if (!formData.gender) newErrors.gender = "Required";
    if (!formData.civilStatus) newErrors.civilStatus = "Required";
    if (!formData.empStatus.trim()) newErrors.empStatus = "Required";
    if (!editingId) {
      if (!formData.householdRole) newErrors.householdRole = "Required";
      if (formData.householdRole === "member" && !formData.householdId) {
        newErrors.householdId = "Required";
      }
      if (!formData.tenureType) newErrors.tenureType = "Required";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleAddClick = () => {
    if (!validateForm()) return;
    setOpenOverview(true);
    setOpenDialog(false);
  };

  const handleSubmitResident = () => {
    setOpenConfirm(true);
    setOpenOverview(false);
  };

  const handleConfirmSave = async () => {
    setLoading(true);
    try {
      const resolvedAddress = buildAddressFromParts() || formData.address || "";
      const payload = {
        first_name: formData.firstName,
        last_name: formData.lastName,
        middle_name: formData.middleName,
        suffix: formData.suffix,
        house_block_lot_no: formData.houseBlockLotNo,
        street_purok_sitio_subd: formData.streetPurokSitioSubd,
        barangay: formData.barangay,
        city_municipality: formData.cityMunicipality,
        province: formData.province,
        place_of_birth: formData.placeOfBirth,
        birth_date: formData.birthDate,
        gender: formData.gender,
        civil_status: formData.civilStatus,
        address: resolvedAddress,
        employment_status: formData.empStatus,
        contact_no: formData.contact,
        email_address: formData.emailAddress,
        height: formData.height,
        weight: formData.weight,
        religion: formData.religion,
        educational_attainment: formData.educationalAttainment,
        life_status: formData.lifeStatus,
        sector: formData.sector,
      };

      if (editingId) {
        await API.put(`/residents/${editingId}/`, payload);
        setSuccessMsg("✓ Resident updated successfully!");
      } else {
        const createPayload = {
          ...payload,
          household_role: formData.householdRole,
          household_id: formData.householdId,
          tenure_type: formData.tenureType,
        };
        const residentResponse = await API.post(`/residents/`, createPayload);
        const newResidentId = residentResponse.data?.resident?.id;

        if (newResidentId) {
          const streetStr = (formData.streetPurokSitioSubd || "").trim().toLowerCase();
          const houseStr = (formData.houseBlockLotNo || "").trim().toLowerCase();

          let matchingHousehold = null;
          if (formData.householdRole === "member" && formData.householdId) {
            matchingHousehold = households.find((hh) => String(hh.id) === String(formData.householdId));
          }

          if (!matchingHousehold && houseStr && streetStr) {
            matchingHousehold = households.find(
              (hh) =>
                String(hh.house_block_lot_no || "").trim().toLowerCase() === houseStr &&
                String(hh.street_purok_sitio_subd || "").trim().toLowerCase() === streetStr
            );
          }

          if (matchingHousehold && matchingHousehold.id) {
            const existingMemberIds = (matchingHousehold.members || []).map((m) => m.id || m);
            const nextMemberIds = Array.from(new Set([...existingMemberIds, newResidentId]));

            const payloadHh = {
              house_block_lot_no: matchingHousehold.house_block_lot_no || formData.houseBlockLotNo,
              street_purok_sitio_subd: matchingHousehold.street_purok_sitio_subd || formData.streetPurokSitioSubd,
              barangay: matchingHousehold.barangay || formData.barangay || "Malaruhat",
              city_municipality: matchingHousehold.city_municipality || formData.cityMunicipality || "Tuy",
              address: matchingHousehold.address || resolvedAddress,
              tenure_type: matchingHousehold.tenure_type || formData.tenureType || "owned",
              member_ids: nextMemberIds,
            };

            if (formData.householdRole === "head" || !matchingHousehold.household_head_resident) {
              payloadHh.household_head_resident_id = newResidentId;
              payloadHh.member_relationships = {
                ...(matchingHousehold.member_relationships || {}),
                [newResidentId]: "Head of the Family",
              };
            }

            await API.put(`/households/${matchingHousehold.id}/`, payloadHh);
          } else {
            await API.post("/households/", {
              household_head_resident_id: newResidentId,
              member_ids: [newResidentId],
              house_block_lot_no: formData.houseBlockLotNo,
              street_purok_sitio_subd: formData.streetPurokSitioSubd,
              barangay: formData.barangay || "Malaruhat",
              city_municipality: formData.cityMunicipality || "Tuy",
              address: resolvedAddress,
              tenure_type: formData.tenureType || "owned",
            });
          }
        }

        setSuccessMsg("✓ Resident added successfully!");
      }

      fetchResidents();
      handleCloseDialog();
    } catch (err) {
      console.error(err);
      const errorMessage = err.response?.data?.errors?.non_field_errors?.[0] || err.response?.data?.message || "Failed to save resident.";
      alert(errorMessage);
    } finally {
      setLoading(false);
      setTimeout(() => setSuccessMsg(""), 3000);
    }
  };

  const handleArchive = (id) => {
    setResidentToArchive(id);
    setOpenArchiveConfirm(true);
  };

  const handleConfirmArchive = async () => {
    if (!residentToArchive) return;
    setLoading(true);
    try {
      await API.delete(`/residents/${residentToArchive}/`);
      fetchResidents();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setOpenArchiveConfirm(false);
      setResidentToArchive(null);
    }
  };

  const filteredResidents = residents
    .filter((resident) => {
    // 1. Search Logic
    const fullName =
      `${resident.first_name} ${resident.last_name}`.toLowerCase();
    const searchString =
      `${resident.resident_no} ${fullName} ${resident.address}`.toLowerCase();
    if (searchQuery && !searchString.includes(searchQuery.toLowerCase())) {
      return false;
    }

    // 2. Filter Logic (checklist arrays)
    if (
      filters.gender &&
      filters.gender.length > 0 &&
      !filters.gender.includes(resident.gender)
    )
      return false;
    if (
      filters.civilStatus &&
      filters.civilStatus.length > 0 &&
      !filters.civilStatus.includes(resident.civil_status)
    )
      return false;
    if (
      filters.lifeStatus &&
      filters.lifeStatus.length > 0 &&
      !filters.lifeStatus.includes(resident.life_status)
    )
      return false;
    if (
      filters.sector &&
      filters.sector.length > 0 &&
      !filters.sector.includes(resident.sector)
    )
      return false;
    if (
      filters.employmentStatus &&
      filters.employmentStatus.length > 0 &&
      !filters.employmentStatus.includes(resident.employment_status)
    )
      return false;

    // Age Logic (multiple ranges possible)
    if (filters.age && filters.age.length > 0) {
      if (!resident.birth_date) return false;
      const parts = resident.birth_date.split("-");
      if (parts.length === 3) {
        const year = parseInt(parts[0], 10);
        const age = new Date().getFullYear() - year;
        const matches = filters.age.some((range) => {
          if (range === "0-17") return age >= 0 && age <= 17;
          if (range === "18-30") return age >= 18 && age <= 30;
          if (range === "31-59") return age >= 31 && age <= 59;
          if (range === "60 & up") return age >= 60;
          return false;
        });
        if (!matches) return false;
      } else {
        return false;
      }
    }

      return true;
    })
    .sort((leftResident, rightResident) => {
      const leftNumber = parseInt(leftResident.resident_no || "999999", 10);
      const rightNumber = parseInt(rightResident.resident_no || "999999", 10);
      return filters.sortOrder === "desc" ? rightNumber - leftNumber : leftNumber - rightNumber;
    });

  const computedAddress = buildAddressFromParts() || formData.address || "";

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.gender?.length) count += filters.gender.length;
    if (filters.civilStatus?.length) count += filters.civilStatus.length;
    if (filters.age?.length) count += filters.age.length;
    if (filters.lifeStatus?.length) count += filters.lifeStatus.length;
    if (filters.sector?.length) count += filters.sector.length;
    if (filters.employmentStatus?.length) count += filters.employmentStatus.length;
    return count;
  }, [filters]);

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
          Residents
        </Typography>
        <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
          <Button
            startIcon={<FileUploadOutlinedIcon />}
            variant="outlined"
            onClick={() => openActionDialog("import")}
            sx={{
              borderColor: "#e2e8f0",
              color: "#475569",
              bgcolor: "#fff",
              textTransform: "none",
              borderRadius: "8px",
              px: 2.5,
              py: 1,
              fontWeight: 600,
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
              "&:hover": { bgcolor: "#f8fafc", borderColor: "#cbd5e1" },
            }}
          >
            Import Data
          </Button>
          <Button
            startIcon={<FileDownloadOutlinedIcon />}
            variant="outlined"
            onClick={() => openActionDialog("export")}
            sx={{
              borderColor: "#e2e8f0",
              color: "#475569",
              bgcolor: "#fff",
              textTransform: "none",
              borderRadius: "8px",
              px: 2.5,
              py: 1,
              fontWeight: 600,
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
              "&:hover": { bgcolor: "#f8fafc", borderColor: "#cbd5e1" },
            }}
          >
            Export Data
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleOpenDialog}
            sx={{
              bgcolor: "#9F423C",
              "&:hover": { bgcolor: "#803430" },
              textTransform: "none",
              borderRadius: "8px",
              px: 3,
              py: 1.1,
              fontWeight: 700,
              boxShadow: "0 2px 6px rgba(159, 66, 60, 0.25)",
            }}
          >
            Add Resident
          </Button>
        </Box>
      </Box>

      {/* Search & Filter Toolbar */}
      <Paper
        elevation={0}
        sx={{
          p: 2,
          mb: 3,
          borderRadius: 2.5,
          border: "1px solid #e2e8f0",
          bgcolor: "#ffffff",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
        }}
      >
        <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
          <TextField
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, address, resident no..."
            variant="outlined"
            size="small"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: "#94a3b8", fontSize: "1.2rem" }} />
                </InputAdornment>
              ),
              sx: {
                bgcolor: "#f8fafc",
                borderRadius: "8px",
                "& fieldset": { borderColor: "#e2e8f0" },
                "&:hover fieldset": { borderColor: "#cbd5e1" },
                "&.Mui-focused fieldset": { borderColor: "#9F423C" },
                width: { xs: "100%", sm: "320px" },
                fontSize: "0.9rem",
              },
            }}
          />
          <Button
            onClick={(e) => setFilterAnchor(e.currentTarget)}
            startIcon={<FilterAltOutlinedIcon />}
            sx={{
              bgcolor: filterAnchor || activeFilterCount > 0 ? "#fbeeee" : "#f8fafc",
              color: filterAnchor || activeFilterCount > 0 ? "#9F423C" : "#475569",
              border: "1px solid",
              borderColor: filterAnchor || activeFilterCount > 0 ? "#f0b6b2" : "#e2e8f0",
              textTransform: "none",
              borderRadius: "8px",
              px: 2.5,
              py: 0.9,
              fontWeight: 600,
              "&:hover": { bgcolor: "#fbeeee", borderColor: "#f0b6b2" },
            }}
          >
            Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
          </Button>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Chip
            label={`Total Records: ${filteredResidents.length}`}
            size="small"
            sx={{
              bgcolor: "#f1f5f9",
              color: "#334155",
              fontWeight: 700,
              borderRadius: "6px",
              fontSize: "0.8rem",
            }}
          />
        </Box>
      </Paper>

      {successMsg && !openDialog && !openConfirm && !openArchiveConfirm && (
        <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>
          {successMsg}
        </Alert>
      )}

      {errorMsg && !openDialog && !openConfirm && !openArchiveConfirm && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
          {errorMsg}
        </Alert>
      )}

      {/* Filter Section */}
      <Popover
        open={Boolean(filterAnchor)}
        anchorEl={filterAnchor}
        onClose={() => setFilterAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        disableScrollLock
        transitionDuration={0}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              borderRadius: 0,
              boxShadow: "0 4px 20px rgba(0,0,0,0.1)",
              border: "1px solid rgba(159,66,60,0.12)",
              bgcolor: "#fbf7f6",
            }
          }
        }}
      >
        <Box
          sx={{
            p: 1.5,
            width: { xs: 300, sm: 380 },
            maxWidth: "100%",
            position: "relative",
          }}
        >
          <Grid container spacing={1} justifyContent="flex-start">
            {[
              { label: "Gender", name: "gender", options: ["Female", "Male"] },
              {
                label: "Civil Status",
                name: "civilStatus",
                options: ["Single", "Married", "Widowed"],
              },
              {
                label: "Age",
                name: "age",
                options: ["0-17", "18-30", "31-59", "60 & up"],
              },
              {
                label: "Life Status",
                name: "lifeStatus",
                options: ["Alive", "Deceased"],
              },
              {
                label: "Sector",
                name: "sector",
                options: ["Senior Citizen", "PWD", "Single Parent", "Housewife"],
              },
              {
                label: "Employment Status",
                name: "employmentStatus",
                options: ["Student", "Employed", "Unemployed", "Out of School"],
              },
            ].map((f) => (
              <Grid item xs={4} key={f.name}>
                <Box sx={{ mb: 1.5 }}>
                  <Typography
                    variant="body2"
                    sx={{ fontWeight: 700, color: "#333", mb: 0.2, fontSize: "0.65rem", textTransform: "uppercase" }}
                  >
                    {f.label}
                  </Typography>
                  <FormGroup>
                    <FormControlLabel
                      sx={{
                        "& .MuiFormControlLabel-label": {
                          fontWeight: 700,
                          color: "#4a4a4a",
                          fontSize: "0.7rem",
                        },
                        mb: 0.5,
                      }}
                      control={
                        <Checkbox
                          size="small"
                          sx={{
                            color: "#9F423C",
                            padding: "2px 6px",
                            "& .MuiSvgIcon-root": { fontSize: "1.1rem" },
                            "&.Mui-checked": { color: "#9F423C" },
                          }}
                          checked={
                            Array.isArray(filters[f.name]) &&
                            f.options.every((opt) =>
                              filters[f.name].includes(opt),
                            )
                          }
                          onChange={(e) =>
                            toggleSelectAllFilter(
                              f.name,
                              e.target.checked,
                              f.options,
                            )
                          }
                        />
                      }
                      label="Select All"
                    />
                    {f.options.map((opt) => (
                      <FormControlLabel
                        key={opt}
                        sx={{
                          "& .MuiFormControlLabel-label": {
                            fontWeight: 500,
                            color: "#333",
                            fontSize: "0.7rem",
                            textTransform: "capitalize",
                          },
                        }}
                        control={
                          <Checkbox
                            size="small"
                            sx={{
                              color: "#9F423C",
                              padding: "2px 6px",
                              "& .MuiSvgIcon-root": { fontSize: "1rem" },
                              "&.Mui-checked": { color: "#9F423C" },
                            }}
                            checked={
                              Array.isArray(filters[f.name]) &&
                              filters[f.name].includes(opt)
                            }
                            onChange={() => handleFilterToggle(f.name, opt)}
                          />
                        }
                        label={opt}
                      />
                    ))}
                  </FormGroup>
                </Box>
              </Grid>
            ))}
            <Grid item xs={12}>
              <Box sx={{ mb: 1, mt: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 700, color: "#333", mb: 0.5, fontSize: "0.65rem", textTransform: "uppercase" }}>
                  Sort Order
                </Typography>
                <RadioGroup
                  value={filters.sortOrder || "asc"}
                  onChange={(e) => setFilters((prev) => ({ ...prev, sortOrder: e.target.value }))}
                >
                  <FormControlLabel
                    value="asc"
                    sx={{
                      "& .MuiFormControlLabel-label": {
                        fontWeight: 500,
                        color: "#333",
                        fontSize: "0.7rem",
                      },
                    }}
                    control={<Radio size="small" sx={{ color: "#9F423C", "& .MuiSvgIcon-root": { fontSize: "1.1rem" }, "&.Mui-checked": { color: "#9F423C" }, padding: "2px 6px" }} />}
                    label="Ascending"
                  />
                  <FormControlLabel
                    value="desc"
                    sx={{
                      "& .MuiFormControlLabel-label": {
                        fontWeight: 500,
                        color: "#333",
                        fontSize: "0.7rem",
                      },
                    }}
                    control={<Radio size="small" sx={{ color: "#9F423C", "& .MuiSvgIcon-root": { fontSize: "1.1rem" }, "&.Mui-checked": { color: "#9F423C" }, padding: "2px 6px" }} />}
                    label="Descending"
                  />
                </RadioGroup>
              </Box>
            </Grid>
          </Grid>
          <Box sx={{ width: '100%', display: 'flex', justifyContent: 'center', mt: 3, pb: 1 }}>
            <Button
              onClick={() =>
                setFilters({
                  gender: [],
                  civilStatus: [],
                  age: [],
                  lifeStatus: [],
                  sector: [],
                  employmentStatus: [],
                  sortOrder: "asc",
                })
              }
              sx={{
                textTransform: "none",
                borderRadius: "8px",
                border: "1px solid #9F423C",
                color: "#9F423C",
                fontWeight: 700,
                px: 4,
                "&:hover": { bgcolor: "#fbeeee", borderColor: "#803430" },
              }}
            >
              Clear Filters
            </Button>
          </Box>
        </Box>
      </Popover>

      {/* Table */}
      <TableContainer
        component={Paper}
        elevation={0}
        sx={{
          mt: 2,
          borderRadius: 2.5,
          border: "1px solid #e2e8f0",
          overflow: "hidden",
          bgcolor: "#ffffff",
          boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
        }}
      >
        <Table sx={{ minWidth: 1500 }}>
          <TableHead>
            <TableRow sx={{ backgroundColor: "#f8fafc" }}>
              <TableCell rowSpan={2} align="center" sx={{ fontWeight: 800, color: "#334155", border: "1px solid #e2e8f0", py: 1.2, fontSize: "0.75rem", bgcolor: "#f8fafc" }}>Res. No.</TableCell>
              <TableCell colSpan={2} align="center" sx={{ fontWeight: 800, color: "#334155", border: "1px solid #e2e8f0", py: 1.2, fontSize: "0.75rem", bgcolor: "#f8fafc" }}>ADDRESS</TableCell>
              <TableCell colSpan={3} align="center" sx={{ fontWeight: 800, color: "#334155", border: "1px solid #e2e8f0", py: 1.2, fontSize: "0.75rem", bgcolor: "#f8fafc" }}>NAME</TableCell>
              <TableCell rowSpan={2} align="center" sx={{ fontWeight: 800, color: "#334155", border: "1px solid #e2e8f0", py: 1.2, fontSize: "0.75rem", bgcolor: "#f8fafc" }}>Age</TableCell>
              <TableCell colSpan={1} align="center" sx={{ fontWeight: 800, color: "#334155", border: "1px solid #e2e8f0", py: 1.2, fontSize: "0.75rem", bgcolor: "#f8fafc" }}>Marital<br/>Status</TableCell>
              <TableCell colSpan={3} align="center" sx={{ fontWeight: 800, color: "#334155", border: "1px solid #e2e8f0", py: 1.2, fontSize: "0.75rem", bgcolor: "#f8fafc" }}>BIRTHDAY</TableCell>
              <TableCell colSpan={1} align="center" sx={{ fontWeight: 800, color: "#334155", border: "1px solid #e2e8f0", py: 1.2, fontSize: "0.75rem", bgcolor: "#f8fafc" }}>GENDER</TableCell>
              <TableCell colSpan={7} align="center" sx={{ fontWeight: 800, color: "#334155", border: "1px solid #e2e8f0", py: 1.2, fontSize: "0.75rem", bgcolor: "#f8fafc" }}>STATUS</TableCell>
              <TableCell rowSpan={2} align="center" sx={{ fontWeight: 800, color: "#334155", border: "1px solid #e2e8f0", py: 1.2, fontSize: "0.75rem", bgcolor: "#f8fafc" }}>Actions</TableCell>
            </TableRow>
            <TableRow sx={{ backgroundColor: "#f8fafc" }}>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 60, bgcolor: "#f8fafc" }}>House #</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 100, bgcolor: "#f8fafc" }}>Street Name</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 80, bgcolor: "#f8fafc" }}>Surname</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 80, bgcolor: "#f8fafc" }}>Given</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 80, bgcolor: "#f8fafc" }}>Middle</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 80, bgcolor: "#f8fafc" }}>Married/Single/<br/>Widowed</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 40, bgcolor: "#f8fafc" }}>Day</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 40, bgcolor: "#f8fafc" }}>M</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 50, bgcolor: "#f8fafc" }}>Year</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 40, bgcolor: "#f8fafc" }}>M/F</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 60, bgcolor: "#f8fafc" }}>Head of<br/>the Family</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 60, bgcolor: "#f8fafc" }}>Housewife</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 50, bgcolor: "#f8fafc" }}>on<br/>School</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 50, bgcolor: "#f8fafc" }}>out of<br/>School</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 50, bgcolor: "#f8fafc" }}>Senior</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 40, bgcolor: "#f8fafc" }}>PWD</TableCell>
              <TableCell align="center" sx={{ fontWeight: 800, color: "#475569", border: "1px solid #e2e8f0", py: 1, fontSize: "0.7rem", minWidth: 50, bgcolor: "#f8fafc" }}>Solo<br/>Parent</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredResidents.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={20}
                  align="center"
                  sx={{ py: 4, color: "#64748b" }}
                >
                  No residents found matching the search or filter criteria.
                </TableCell>
              </TableRow>
            ) : (
              filteredResidents.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((row) => {
                const bDate = row.birth_date ? new Date(row.birth_date) : null;
                let age = "";
                let day = "";
                let month = "";
                let year = "";
                if (bDate && !isNaN(bDate)) {
                  const today = new Date();
                  age = today.getFullYear() - bDate.getFullYear();
                  const m = today.getMonth() - bDate.getMonth();
                  if (m < 0 || (m === 0 && today.getDate() < bDate.getDate())) {
                    age--;
                  }
                  day = bDate.getDate();
                  month = bDate.getMonth() + 1;
                  year = bDate.getFullYear();
                }

                const isHead = households.some(h => h.household_head_resident && String(h.household_head_resident.id) === String(row.id));
                const isHousewife = row.sector === 'Housewife' || (row.gender === 'Female' && (row.employment_status === 'Unemployed' || row.employment_status === 'Housewife'));
                const onSchool = row.employment_status === 'Student';
                const outOfSchool = row.employment_status === 'Out of School';
                const isSenior = row.sector === 'Senior Citizen' || (age !== "" && age >= 60);
                const isPwd = row.sector === 'PWD';
                const isSoloParent = row.sector === 'Single Parent';

                return (
                <TableRow
                  key={row.id}
                  sx={{
                    "& td": { borderBottom: "1px solid #f1f5f9", borderRight: "1px solid #f1f5f9", py: 1.4, px: 1, fontSize: "0.75rem", color: "#334155" },
                    "&:hover": { bgcolor: "#f8fafc" },
                    transition: "background-color 0.15s ease",
                  }}
                >
                  <TableCell align="center" sx={{ borderLeft: "1px solid #eee" }}>{row.resident_no}</TableCell>
                  <TableCell align="center">{row.house_block_lot_no}</TableCell>
                  <TableCell align="center">{row.street_purok_sitio_subd}</TableCell>
                  <TableCell align="center">{row.last_name}</TableCell>
                  <TableCell align="center">{row.first_name} {row.suffix}</TableCell>
                  <TableCell align="center">{row.middle_name}</TableCell>
                  <TableCell align="center">{age}</TableCell>
                  <TableCell align="center">{row.civil_status}</TableCell>
                  <TableCell align="center">{day}</TableCell>
                  <TableCell align="center">{month}</TableCell>
                  <TableCell align="center">{year}</TableCell>
                  <TableCell align="center">{row.gender === 'Male' ? 'M' : row.gender === 'Female' ? 'F' : ''}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{isHead ? '✓' : ''}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{isHousewife ? '✓' : ''}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{onSchool ? '✓' : ''}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{outOfSchool ? '✓' : ''}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{isSenior ? '✓' : ''}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{isPwd ? '✓' : ''}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{isSoloParent ? '✓' : ''}</TableCell>
                  <TableCell align="center" sx={{ whiteSpace: "nowrap" }}>
                    <IconButton
                      size="small"
                      sx={{ color: "#4a4a4a", mr: 0.5 }}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        handleOpenDialog(row, "view");
                      }}
                    >
                      <VisibilityIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      sx={{ color: "#4a4a4a", mr: 0.5 }}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        handleOpenDialog(row);
                      }}
                    >
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      sx={{ color: "#4a4a4a" }}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        handleArchive(row.id);
                      }}
                    >
                      <ArchiveIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
        {filteredResidents.length > 0 && (
          <TablePagination
            rowsPerPageOptions={[5, 10, 25, 50]}
            component="div"
            count={filteredResidents.length}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={handleChangePage}
            onRowsPerPageChange={handleChangeRowsPerPage}
          />
        )}
      </TableContainer>

      {/* ===== Add/Edit Resident Dialog ===== */}
      <Dialog
        open={openDialog}
        onClose={(event, reason) => {
          if (reason !== "backdropClick") {
            handleCloseDialog();
          }
        }}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxWidth: 900 } }}
      >
        <DialogContent
          sx={{
            position: "relative",
            px: { xs: 3, md: 5 },
            py: 4,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <IconButton
            onClick={handleCloseDialog}
            sx={{ position: "absolute", top: 12, left: 16, color: "#333" }}
          >
            <ArrowBackIcon />
          </IconButton>

          <Typography variant="h5" sx={{ ...dialogHeaderSx, color: "#000" }}>
            {editingId ? "EDIT RESIDENT" : "ADD RESIDENT"}
          </Typography>

          {errorMsg && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
              {errorMsg}
            </Alert>
          )}

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2.5 }}>
            <Box>
              <Typography
                variant="body2"
                sx={{
                  ...fieldLabelSx,
                  color: errors.firstName ? "#d32f2f" : "#222",
                }}
              >
                First Name
              </Typography>
              <TextField
                name="firstName"
                value={formData.firstName}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(!!errors.firstName)}
                error={!!errors.firstName}
                helperText={errors.firstName ? "This is required" : ""}
              />
            </Box>

            <Box>
              <Typography
                variant="body2"
                sx={{
                  ...fieldLabelSx,
                  color: errors.lastName ? "#d32f2f" : "#222",
                }}
              >
                Last Name
              </Typography>
              <TextField
                name="lastName"
                value={formData.lastName}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(!!errors.lastName)}
                error={!!errors.lastName}
                helperText={errors.lastName ? "This is required" : ""}
              />
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Middle Name
              </Typography>
              <TextField
                name="middleName"
                value={formData.middleName}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(false)}
              />
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Suffix
              </Typography>
              <TextField
                name="suffix"
                value={formData.suffix}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(false)}
              />
            </Box>

            <Box>
              <Typography
                variant="body2"
                sx={{
                  ...fieldLabelSx,
                  color: errors.birthDate ? "#d32f2f" : "#222",
                }}
              >
                Birth Date
              </Typography>
              <TextField
                name="birthDate"
                type="date"
                value={formData.birthDate}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                InputLabelProps={{ shrink: true }}
                inputProps={{ max: "9999-12-31" }}
                sx={textFieldSx(!!errors.birthDate)}
                error={!!errors.birthDate}
                helperText={errors.birthDate || ""}
              />
            </Box>

            <Box>
              <Typography
                variant="body2"
                sx={{
                  ...fieldLabelSx,
                  color: errors.gender ? "#d32f2f" : "#222",
                }}
              >
                Gender
              </Typography>
              <Select
                name="gender"
                value={formData.gender}
                onChange={handleInputChange}
                fullWidth
                displayEmpty
                sx={selectSx(!!errors.gender)}
                error={!!errors.gender}
              >
                <MenuItem value="" disabled></MenuItem>
                <MenuItem value="Male">Male</MenuItem>
                <MenuItem value="Female">Female</MenuItem>
              </Select>
              {errors.gender && (
                <Typography
                  variant="caption"
                  color="error"
                  sx={{ ml: 2, mt: 0.5, display: "block" }}
                >
                  This is required
                </Typography>
              )}
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Place of Birth
              </Typography>
              <TextField
                name="placeOfBirth"
                value={formData.placeOfBirth}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(false)}
              />
            </Box>

            <Box>
              <Typography
                variant="body2"
                sx={{
                  ...fieldLabelSx,
                  color: errors.civilStatus ? "#d32f2f" : "#222",
                }}
              >
                Civil Status
              </Typography>
              <Select
                name="civilStatus"
                value={formData.civilStatus}
                onChange={handleInputChange}
                fullWidth
                displayEmpty
                sx={selectSx(!!errors.civilStatus)}
                error={!!errors.civilStatus}
              >
                <MenuItem value="" disabled></MenuItem>
                <MenuItem value="Single">Single</MenuItem>
                <MenuItem value="Married">Married</MenuItem>
                <MenuItem value="Widow/er">Widow/er</MenuItem>
                <MenuItem value="Separated">Separated</MenuItem>
              </Select>
              {errors.civilStatus && (
                <Typography
                  variant="caption"
                  color="error"
                  sx={{ ml: 2, mt: 0.5, display: "block" }}
                >
                  This is required
                </Typography>
              )}
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Life Status
              </Typography>
              <Select
                name="lifeStatus"
                value={formData.lifeStatus}
                onChange={handleInputChange}
                fullWidth
                displayEmpty
                sx={selectSx(false)}
              >
                <MenuItem value=""></MenuItem>
                <MenuItem value="Alive">Alive</MenuItem>
                <MenuItem value="Deceased">Deceased</MenuItem>
              </Select>
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Sector
              </Typography>
              <Select
                name="sector"
                value={formData.sector}
                onChange={handleInputChange}
                fullWidth
                displayEmpty
                sx={selectSx(false)}
              >
                <MenuItem value=""></MenuItem>
                <MenuItem value="N/A">N/A</MenuItem>
                <MenuItem value="Senior">Senior</MenuItem>
                <MenuItem value="Single Parent">Single Parent</MenuItem>
                <MenuItem value="PWD">PWD</MenuItem>
                <MenuItem value="Housewife">Housewife</MenuItem>
              </Select>
            </Box>

            <Box>
              <Typography
                variant="body2"
                sx={{
                  ...fieldLabelSx,
                  color: errors.empStatus ? "#d32f2f" : "#222",
                }}
              >
                Employment Status
              </Typography>
              <TextField
                name="empStatus"
                value={formData.empStatus}
                onChange={handleInputChange}
                fullWidth
                select
                sx={selectSx(!!errors.empStatus)}
                error={!!errors.empStatus}
                helperText={errors.empStatus ? "This is required" : ""}
              >
                <MenuItem value="" disabled></MenuItem>
                <MenuItem value="Student">Student</MenuItem>
                <MenuItem value="Employed">Employed</MenuItem>
                <MenuItem value="Unemployed">Unemployed</MenuItem>
                <MenuItem value="Out of School">Out of School</MenuItem>
              </TextField>
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Contact No.
              </Typography>
              <TextField
                name="contact"
                value={formData.contact}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(false)}
              />
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                E-mail Address
              </Typography>
              <TextField
                name="emailAddress"
                value={formData.emailAddress}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(false)}
              />
            </Box>

            <Box sx={{ display: "contents" }}>
              <Box>
                <Typography variant="body2" sx={fieldLabelSx}>
                  Height
                </Typography>
                <TextField
                  name="height"
                  value={formData.height}
                  onChange={handleInputChange}
                  fullWidth
                  variant="outlined"
                  sx={textFieldSx(false)}
                />
              </Box>

              <Box>
                <Typography variant="body2" sx={fieldLabelSx}>
                  Weight
                </Typography>
                <TextField
                  name="weight"
                  value={formData.weight}
                  onChange={handleInputChange}
                  fullWidth
                  variant="outlined"
                  sx={textFieldSx(false)}
                />
              </Box>
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Religion
              </Typography>
              <TextField
                name="religion"
                value={formData.religion}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(false)}
              />
            </Box>

            

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Educational Attainment
              </Typography>
              <FormGroup>
                {[
                  "Elementary",
                  "High School",
                  "Vocational Course",
                  "College/Course",
                ].map((option) => (
                  <FormControlLabel
                    key={option}
                    control={
                      <Checkbox
                        checked={formData.educationalAttainment.includes(
                          option,
                        )}
                        onChange={() => handleEducationChange(option)}
                      />
                    }
                    label={option}
                  />
                ))}
              </FormGroup>
            </Box>

            {/* Centered Household Details header + role/type moved here */}
            <Typography sx={{ fontWeight: 700, color: "#444", mt: 1, textAlign: "center", gridColumn: "1 / -1" }}>
              Household Details
            </Typography>

            {!editingId && (
              <>
                <Box>
                  <Typography
                    variant="body2"
                    sx={{
                      ...fieldLabelSx,
                      color: errors.householdRole ? "#d32f2f" : "#222",
                    }}
                  >
                    Household Role
                  </Typography>
                  <Select
                    name="householdRole"
                    value={formData.householdRole}
                    onChange={handleInputChange}
                    fullWidth
                    displayEmpty
                    sx={selectSx(!!errors.householdRole)}
                    error={!!errors.householdRole}
                  >
                    <MenuItem value="" disabled></MenuItem>
                    <MenuItem value="head">Head</MenuItem>
                    <MenuItem value="member">Member</MenuItem>
                  </Select>
                  {errors.householdRole && (
                    <Typography
                      variant="caption"
                      color="error"
                      sx={{ ml: 2, mt: 0.5, display: "block" }}
                    >
                      This is required
                    </Typography>
                  )}
                </Box>

                {formData.householdRole === "member" && (
                  <Box>
                    <Typography
                      variant="body2"
                      sx={{
                        ...fieldLabelSx,
                        color: errors.householdId ? "#d32f2f" : "#222",
                      }}
                    >
                      Household Address
                    </Typography>
                    <Autocomplete
                      options={households.map((h) => {
                        const headName = h.household_head_resident
                          ? `${h.household_head_resident.first_name || ""} ${h.household_head_resident.last_name || ""}`.trim()
                          : "No head";
                        return {
                          id: h.id,
                          label: `${headName} - ${h.address || "No address"}`
                        };
                      })}
                      getOptionLabel={(option) => option.label || ""}
                      value={
                        formData.householdId
                          ? (() => {
                              const h = households.find((hh) => String(hh.id) === String(formData.householdId));
                              if (!h) return null;
                              const headName = h.household_head_resident
                                ? `${h.household_head_resident.first_name || ""} ${h.household_head_resident.last_name || ""}`.trim()
                                : "No head";
                              return {
                                id: h.id,
                                label: `${headName} - ${h.address || "No address"}`
                              };
                            })()
                          : null
                      }
                      onChange={(event, newValue) => {
                        handleInputChange({
                          target: {
                            name: "householdId",
                            value: newValue ? newValue.id : "",
                          },
                        });
                      }}
                      isOptionEqualToValue={(option, value) => String(option.id) === String(value.id)}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          name="householdId"
                          id="householdId"
                          placeholder="Select Household"
                          variant="outlined"
                          sx={textFieldSx(!!errors.householdId)}
                          error={!!errors.householdId}
                        />
                      )}
                      fullWidth
                    />
                    {errors.householdId && (
                      <Typography
                        variant="caption"
                        color="error"
                        sx={{ ml: 2, mt: 0.5, display: "block" }}
                      >
                        This is required
                      </Typography>
                    )}
                  </Box>
                )}

                <Box>
                  <Typography
                    variant="body2"
                    sx={{
                      ...fieldLabelSx,
                      color: errors.tenureType ? "#d32f2f" : "#222",
                    }}
                  >
                    House Type
                  </Typography>
                  <Select
                    name="tenureType"
                    value={formData.tenureType}
                    onChange={handleInputChange}
                    fullWidth
                    displayEmpty
                    sx={selectSx(!!errors.tenureType)}
                    error={!!errors.tenureType}
                  >
                    <MenuItem value="" disabled></MenuItem>
                    <MenuItem value="owned">Owned</MenuItem>
                    <MenuItem value="rent">Rent</MenuItem>
                  </Select>
                  {errors.tenureType && (
                    <Typography
                      variant="caption"
                      color="error"
                      sx={{ ml: 2, mt: 0.5, display: "block" }}
                    >
                      This is required
                    </Typography>
                  )}
                </Box>
              </>
            )}

            {/* Household details header removed (moved above) */}

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                House/Block/Lot No.
              </Typography>
              <TextField
                name="houseBlockLotNo"
                value={formData.houseBlockLotNo}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(false)}
              />
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                St/Purok/Sitio/Subd
              </Typography>
              <TextField
                name="streetPurokSitioSubd"
                value={formData.streetPurokSitioSubd}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(false)}
              />
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Barangay
              </Typography>
              <TextField
                name="barangay"
                value={formData.barangay}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(false)}
              />
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                City/Municipality
              </Typography>
              <TextField
                name="cityMunicipality"
                value={formData.cityMunicipality}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(false)}
              />
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Province
              </Typography>
              <TextField
                name="province"
                value={formData.province}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(false)}
              />
            </Box>

            <Box
              sx={{ display: "flex", justifyContent: "center", mt: 2, pt: 1, gridColumn: "1 / -1" }}
            >
              <Button
                onClick={handleAddClick}
                variant="contained"
                sx={formBtnSx}
              >
                {editingId ? "Update" : "Add"}
              </Button>
            </Box>
          </Box>
        </DialogContent>
      </Dialog>

      {/* ===== Overview Dialog ===== */}
      <Dialog
        open={openOverview}
        onClose={(event, reason) => {
          if (reason !== "backdropClick") {
            handleCloseDialog();
          }
        }}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxWidth: 900 } }}
      >
        <Box
          sx={{
            position: "relative",
            px: { xs: 3, md: 5 },
            pt: 4,
            pb: 4,
            height: "100%",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <IconButton
            onClick={() => {
              setOpenOverview(false);
              if (!isViewMode) {
                setOpenDialog(true);
              } else {
                setIsViewMode(false);
                setEditingId(null);
              }
            }}
            sx={{ position: "absolute", top: 12, left: 16, color: "#333" }}
          >
            <ArrowBackIcon />
          </IconButton>

          <Typography variant="h5" sx={{ ...dialogHeaderSx, color: "#000" }}>
            OVERVIEW
          </Typography>

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2.5 }}>
            {[
              { label: "First Name", value: formData.firstName },
              { label: "Last Name", value: formData.lastName },
              { label: "Middle Name", value: formData.middleName },
              { label: "Suffix", value: formData.suffix },
              { label: "Birth Date", value: formData.birthDate },
              { label: "Gender", value: formData.gender },
              { label: "Place of Birth", value: formData.placeOfBirth },
              { label: "Civil Status", value: formData.civilStatus },
              { label: "Life Status", value: formData.lifeStatus },
              { label: "Sector", value: formData.sector },
              { label: "Employment Status", value: formData.empStatus },
              { label: "Contact No.", value: formData.contact },
              { label: "E-mail Address", value: formData.emailAddress },
              { label: "Height", value: formData.height },
              { label: "Weight", value: formData.weight },
              { label: "Religion", value: formData.religion },
              { label: "Educational Attainment", value: (formData.educationalAttainment || []).join(", ") },
              { isHeader: true, label: "Household Details" },
              ...(() => {
                 let computedHouseholdRole = "N/A";
                 let computedHouseType = "N/A";
                 let computedHouseholdAddress = "";
                 
                 if (editingId) {
                    const ownedHousehold = households.find(h => h.household_head_resident && h.household_head_resident.id === editingId);
                    if (ownedHousehold) {
                       computedHouseholdRole = "Head";
                       computedHouseType = ownedHousehold.tenure_type === "rent" ? "Rent" : "Owned";
                    } else {
                       const memberHousehold = households.find(h => {
                           if (h.member_relationships && h.member_relationships.some(rel => rel.resident_id === editingId)) return true;
                           if (h.members && h.members.some(m => m.id === editingId)) return true;
                           return false;
                       });
                       if (memberHousehold) {
                           computedHouseholdRole = "Member";
                           computedHouseType = memberHousehold.tenure_type === "rent" ? "Rent" : "Owned";
                           const headName = memberHousehold.household_head_resident 
                             ? `${memberHousehold.household_head_resident.first_name || ""} ${memberHousehold.household_head_resident.last_name || ""}`.trim() 
                             : "No head";
                           computedHouseholdAddress = `${headName} - ${memberHousehold.address || "No address"}`;
                       }
                    }
                 } else {
                    computedHouseholdRole = formData.householdRole === "member" ? "Member" : (formData.householdRole === "head" ? "Head" : "");
                    computedHouseType = formData.tenureType === "rent" ? "Rent" : "Owned";
                    if (formData.householdRole === "member") {
                        const h = households.find(hh => String(hh.id) === String(formData.householdId));
                        if (h) {
                           const headName = h.household_head_resident 
                             ? `${h.household_head_resident.first_name || ""} ${h.household_head_resident.last_name || ""}`.trim() 
                             : "No head";
                           computedHouseholdAddress = `${headName} - ${h.address || "No address"}`;
                        } else {
                           computedHouseholdAddress = formData.householdId ? `HH-${formData.householdId}` : "";
                        }
                    }
                 }
                 
                 return [
                   { label: "Household Role", value: computedHouseholdRole },
                   ...(computedHouseholdRole === "Member" && computedHouseholdAddress ? [{ label: "Household Address", value: computedHouseholdAddress }] : []),
                   { label: "House Type", value: computedHouseType }
                 ];
              })(),
              { label: "House/Block/Lot No.", value: formData.houseBlockLotNo },
              { label: "St/Purok/Sitio/Subd", value: formData.streetPurokSitioSubd },
              { label: "Barangay", value: formData.barangay },
              { label: "City/Municipality", value: formData.cityMunicipality },
              { label: "Province", value: formData.province },
              { label: "Address", value: computedAddress },
            ].map((field, idx) => (
              field.isHeader ? (
                <Typography key={idx} sx={{ fontWeight: 700, color: "#444", mt: 1, textAlign: "center", gridColumn: "1 / -1" }}>
                  {field.label}
                </Typography>
              ) : (
                <Box key={idx} sx={field.label === "Address" ? { gridColumn: { xs: "1", sm: "1 / -1" } } : {}}>
                  <Typography variant="body2" sx={fieldLabelSx}>
                    {field.label}
                  </Typography>
                  <TextField
                    value={field.value || "N/A"}
                    fullWidth
                    variant="outlined"
                    inputProps={{ readOnly: true }}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        backgroundColor: "#F9F3F3",
                        borderRadius: "6px",
                        "& fieldset": { borderColor: "#D4A5A5", borderWidth: 1 },
                        "& input": {
                          color: "#666",
                          fontSize: "0.95rem",
                          padding: "10px 14px",
                          fontWeight: 500,
                        },
                      },
                    }}
                  />
                </Box>
              )
            ))}
          </Box>

          {!isViewMode && (
            <Box sx={{ display: "flex", justifyContent: "center", mt: 3, pt: 2 }}>
              <Button
                onClick={handleSubmitResident}
                variant="contained"
                sx={formBtnSx}
              >
                Submit
              </Button>
            </Box>
          )}
        </Box>
      </Dialog>

      {/* ===== Add/Edit Confirmation Dialog ===== */}
      <Dialog
        open={openConfirm}
        onClose={(event, reason) => {
          if (reason !== "backdropClick" && !loading) {
            handleCloseDialog();
          }
        }}
        PaperProps={{
          sx: {
            borderRadius: 2,
            border: "1px solid #D4A5A5",
            boxShadow: "0 8px 32px rgba(0,0,0,0.15)",
            minWidth: "320px",
            px: 2,
            py: 1,
          },
        }}
      >
        <DialogContent sx={{ textAlign: "center", pt: 4, pb: 3 }}>
          <Typography
            variant="h6"
            sx={{ fontWeight: 800, color: "#000", mb: 2, fontSize: "1.1rem" }}
          >
            {editingId ? "UPDATE RESIDENT" : "ADD RESIDENT"}
          </Typography>

          <Typography
            variant="body1"
            sx={{ color: "#111", mb: 4, fontWeight: 700, fontSize: "1rem" }}
          >
            Are you sure you want to proceed
            <br />
            with this action?
          </Typography>

          <Box sx={{ display: "flex", gap: 2, justifyContent: "center" }}>
            <Button
              onClick={handleConfirmSave}
              variant="contained"
              disabled={loading}
              sx={{
                bgcolor: "#A24848",
                color: "white",
                fontWeight: 600,
                borderRadius: 2,
                textTransform: "none",
                px: 3,
                "&:hover": { bgcolor: "#8a3a3a" },
              }}
            >
              {loading ? (
                <CircularProgress size={24} sx={{ color: "white" }} />
              ) : (
                "Confirm"
              )}
            </Button>
            <Button
              onClick={() => {
                setOpenConfirm(false);
                setOpenOverview(true);
              }}
              variant="outlined"
              disabled={loading}
              sx={{
                borderColor: "#D4A5A5",
                color: "#111",
                fontWeight: 600,
                borderRadius: 2,
                textTransform: "none",
                px: 3,
                "&:hover": { borderColor: "#A24848", bgcolor: "transparent" },
              }}
            >
              Cancel
            </Button>
          </Box>
        </DialogContent>
      </Dialog>

      <Dialog
        open={openDataDialog}
        onClose={closeActionDialog}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            boxShadow: "0 10px 40px rgba(0,0,0,0.12)",
            overflow: "hidden",
          },
        }}
      >
        <DialogTitle sx={{ p: 2.5, pb: 1.8, borderBottom: "1px solid #f0f0f0" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: 2,
                bgcolor: "#fef8f8",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#9F423C",
              }}
            >
              {dataAction === "import" ? (
                <FileUploadOutlinedIcon />
              ) : (
                <FileDownloadOutlinedIcon />
              )}
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: "1.15rem", color: "#111" }}>
                {dataAction === "import" ? "Import Resident Data" : "Export Resident Data"}
              </Typography>
              <Typography variant="body2" sx={{ color: "#666", fontSize: "0.85rem", mt: 0.2 }}>
                {dataAction === "import"
                  ? "Select the fields to read from your CSV file."
                  : "Select the fields to include in the exported CSV file."}
              </Typography>
            </Box>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ p: 3, pt: 2.5, maxHeight: "55vh", overflowY: "auto" }}>
          <Typography
            variant="subtitle2"
            sx={{
              fontWeight: 700,
              color: "#111",
              mb: 1.2,
              textTransform: "uppercase",
              fontSize: "0.75rem",
              letterSpacing: "0.05em",
            }}
          >
            Fields to Include
          </Typography>

          <FormControlLabel
            control={
              <Checkbox
                checked={selectedFields.length === RESIDENT_FIELD_OPTIONS.length}
                indeterminate={
                  selectedFields.length > 0 &&
                  selectedFields.length < RESIDENT_FIELD_OPTIONS.length
                }
                onChange={(event) =>
                  toggleSelectAllFields(event.target.checked)
                }
                sx={{
                  color: "#9F423C",
                  "&.Mui-checked, &.MuiCheckbox-indeterminate": {
                    color: "#9F423C",
                  },
                }}
              />
            }
            label={
              <Typography sx={{ fontWeight: 700, fontSize: "0.9rem", color: "#111" }}>
                Select All Fields
              </Typography>
            }
            sx={{ m: 0, mb: 1 }}
          />

          <Stack spacing={0.6} sx={{ pl: 0.5 }}>
            {RESIDENT_FIELD_OPTIONS.map((field) => (
              <FormControlLabel
                key={field.key}
                control={
                  <Checkbox
                    checked={selectedFields.includes(field.key)}
                    onChange={() => handleFieldCheckbox(field.key)}
                    sx={{
                      color: "#9F423C",
                      "&.Mui-checked": { color: "#9F423C" },
                    }}
                  />
                }
                label={
                  <Typography
                    sx={{ fontWeight: 500, fontSize: "0.88rem", color: "#333" }}
                  >
                    {field.label}
                  </Typography>
                }
                sx={{ m: 0 }}
              />
            ))}
          </Stack>

          {dataAction === "import" && (
            <Box
              sx={{
                mt: 2.5,
                p: 1.5,
                borderRadius: 2,
                bgcolor: "#f8fafc",
                border: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
                gap: 1,
              }}
            >
              <Typography
                sx={{ fontSize: "0.8rem", color: "#64748b", fontWeight: 500 }}
              >
                💡 Import currently supports CSV (.csv) files matching the selected columns.
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions
          sx={{
            p: 2.5,
            pt: 1.5,
            borderTop: "1px solid #f0f0f0",
            justifyContent: "space-between",
          }}
        >
          <Typography sx={{ fontSize: "0.8rem", color: "#888", fontWeight: 500 }}>
            {selectedFields.length} of {RESIDENT_FIELD_OPTIONS.length} fields selected
          </Typography>
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button
              onClick={closeActionDialog}
              sx={{
                textTransform: "none",
                color: "#666",
                fontWeight: 600,
                borderRadius: 2,
                px: 2,
              }}
            >
              Cancel
            </Button>
            {dataAction === "import" ? (
              <Button
                component="label"
                variant="contained"
                disabled={loading || selectedFieldDefs.length === 0}
                startIcon={<FileUploadOutlinedIcon />}
                sx={{
                  bgcolor: "#9F423C",
                  "&:hover": { bgcolor: "#803430" },
                  textTransform: "none",
                  fontWeight: 600,
                  borderRadius: 2,
                  px: 2.5,
                  boxShadow: "none",
                }}
              >
                {loading ? "Importing..." : "Choose CSV File"}
                <input
                  type="file"
                  accept=".csv"
                  hidden
                  onChange={importSelectedFields}
                />
              </Button>
            ) : (
              <Button
                variant="contained"
                disabled={selectedFieldDefs.length === 0}
                onClick={exportSelectedFields}
                startIcon={<FileDownloadOutlinedIcon />}
                sx={{
                  bgcolor: "#9F423C",
                  "&:hover": { bgcolor: "#803430" },
                  textTransform: "none",
                  fontWeight: 600,
                  borderRadius: 2,
                  px: 2.5,
                  boxShadow: "none",
                }}
              >
                Export CSV
              </Button>
            )}
          </Box>
        </DialogActions>
      </Dialog>

      {/* ===== Archive Confirmation Dialog ===== */}
      <Dialog
        open={openArchiveConfirm}
        onClose={() => !loading && setOpenArchiveConfirm(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, p: 2 } }}
      >
        <DialogTitle sx={{ textAlign: "center", pb: 1 }}>
          <Typography variant="h6" component="div" sx={{ fontWeight: 800 }}>
            ARCHIVE RESIDENT
          </Typography>
        </DialogTitle>
        <DialogContent sx={{ textAlign: "center", pt: 1, pb: 3 }}>
          <Typography sx={{ color: "#555" }}>
            Are you sure you want to archive{" "}
            <Typography
              component="span"
              sx={{ fontWeight: "bold", color: "#333" }}
            >
              this resident
            </Typography>
            ?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", gap: 2, pb: 2 }}>
          <Button
            variant="outlined"
            onClick={() => {
              if (!loading) setOpenArchiveConfirm(false);
            }}
            disabled={loading}
            sx={{
              borderRadius: 2,
              px: 4,
              borderColor: "#ccc",
              color: "#333",
            }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleConfirmArchive}
            disabled={loading}
            sx={{ borderRadius: 2, px: 4, bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" } }}
          >
            {loading ? <CircularProgress size={24} sx={{ color: "#fff" }} /> : "Archive"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* CSV Import Preview Modal */}
      <Dialog
        open={Boolean(importPreview)}
        onClose={() => { setImportPreview(null); setPreviewViewList(null); }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, p: 1 } }}
      >
        <DialogTitle sx={{ fontWeight: 700, color: "#9F423C", pb: 1 }}>
          CSV Import Preview
        </DialogTitle>
        <DialogContent>
          {importPreview && (
            <Box sx={{ mt: 1 }}>
              <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
                <Paper
                  elevation={0}
                  sx={{
                    flex: 1,
                    p: 1.5,
                    bgcolor: "#ecfdf5",
                    borderRadius: 2,
                    border: previewViewList === "new" ? "2px solid #059669" : "1px solid #a7f3d0",
                    textAlign: "center",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: "1.2rem",
                      fontWeight: 700,
                      color: "#059669",
                    }}
                  >
                    {importPreview.newRecords.length}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "#047857",
                    }}
                  >
                    New Residents
                  </Typography>
                  <Button
                    size="small"
                    onClick={() => setPreviewViewList(previewViewList === "new" ? null : "new")}
                    disabled={importPreview.newRecords.length === 0}
                    sx={{
                      mt: 0.5,
                      textTransform: "none",
                      fontSize: "0.7rem",
                      fontWeight: 600,
                      color: "#047857",
                      bgcolor: "#d1fae5",
                      borderRadius: 1.5,
                      minWidth: 0,
                      px: 1.5,
                      py: 0.2,
                      "&:hover": { bgcolor: "#a7f3d0" },
                    }}
                  >
                    {previewViewList === "new" ? "Hide" : "View"}
                  </Button>
                </Paper>
                <Paper
                  elevation={0}
                  sx={{
                    flex: 1,
                    p: 1.5,
                    bgcolor: "#fef9c3",
                    borderRadius: 2,
                    border: previewViewList === "existing" ? "2px solid #ca8a04" : "1px solid #fde047",
                    textAlign: "center",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: "1.2rem",
                      fontWeight: 700,
                      color: "#ca8a04",
                    }}
                  >
                    {importPreview.existingRecords.length}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "#a16207",
                    }}
                  >
                    Existing (Duplicate)
                  </Typography>
                  <Button
                    size="small"
                    onClick={() => setPreviewViewList(previewViewList === "existing" ? null : "existing")}
                    disabled={importPreview.existingRecords.length === 0}
                    sx={{
                      mt: 0.5,
                      textTransform: "none",
                      fontSize: "0.7rem",
                      fontWeight: 600,
                      color: "#92400e",
                      bgcolor: "#fef08a",
                      borderRadius: 1.5,
                      minWidth: 0,
                      px: 1.5,
                      py: 0.2,
                      "&:hover": { bgcolor: "#fde047" },
                    }}
                  >
                    {previewViewList === "existing" ? "Hide" : "View"}
                  </Button>
                </Paper>
                <Paper
                  elevation={0}
                  sx={{
                    flex: 1,
                    p: 1.5,
                    bgcolor: "#fef2f2",
                    borderRadius: 2,
                    border: previewViewList === "invalid" ? "2px solid #dc2626" : "1px solid #fecaca",
                    textAlign: "center",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: "1.2rem",
                      fontWeight: 700,
                      color: "#dc2626",
                    }}
                  >
                    {importPreview.invalidRecords.length}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "#b91c1c",
                    }}
                  >
                    Invalid / Missing Name
                  </Typography>
                  <Button
                    size="small"
                    onClick={() => setPreviewViewList(previewViewList === "invalid" ? null : "invalid")}
                    disabled={importPreview.invalidRecords.length === 0}
                    sx={{
                      mt: 0.5,
                      textTransform: "none",
                      fontSize: "0.7rem",
                      fontWeight: 600,
                      color: "#991b1b",
                      bgcolor: "#fecaca",
                      borderRadius: 1.5,
                      minWidth: 0,
                      px: 1.5,
                      py: 0.2,
                      "&:hover": { bgcolor: "#fca5a5" },
                    }}
                  >
                    {previewViewList === "invalid" ? "Hide" : "View"}
                  </Button>
                </Paper>
              </Stack>

              {previewViewList && (
                <Box
                  sx={{
                    maxHeight: 150,
                    overflowY: "auto",
                    bgcolor: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: 2,
                    p: 1.5,
                    mb: 2,
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      color: "#475569",
                      mb: 0.5,
                    }}
                  >
                    {previewViewList === "new" && "New Residents:"}
                    {previewViewList === "existing" && "Existing (Duplicate) Residents:"}
                    {previewViewList === "invalid" && "Invalid / Missing Name Rows:"}
                  </Typography>
                  {previewViewList === "new" &&
                    importPreview.newRecords.map((item, idx) => (
                      <Typography
                        key={`new-${idx}`}
                        sx={{ fontSize: "0.75rem", color: "#059669", mb: 0.3, fontFamily: "monospace" }}
                      >
                        • Row {item.rowNumber}: {item.payload.first_name} {item.payload.last_name}
                      </Typography>
                    ))}
                  {previewViewList === "existing" &&
                    importPreview.existingRecords.map((item, idx) => (
                      <Typography
                        key={`exist-${idx}`}
                        sx={{ fontSize: "0.75rem", color: "#ca8a04", mb: 0.3, fontFamily: "monospace" }}
                      >
                        • Row {item.rowNumber}: {item.payload.first_name} {item.payload.last_name}
                      </Typography>
                    ))}
                  {previewViewList === "invalid" &&
                    importPreview.invalidRecords.map((item, idx) => (
                      <Typography
                        key={`inv-${idx}`}
                        sx={{ fontSize: "0.75rem", color: "#dc2626", mb: 0.3, fontFamily: "monospace" }}
                      >
                        • Row {item.rowNumber}: {item.reason}
                      </Typography>
                    ))}
                </Box>
              )}

              {importPreview.invalidRecords.length > 0 && (
                <Alert
                  severity="error"
                  sx={{ mb: 1.5, borderRadius: 2, fontSize: "0.85rem" }}
                >
                  <strong>{importPreview.invalidRecords.length}</strong>{" "}
                  row(s) are invalid or missing a name and will be skipped.
                </Alert>
              )}

              {importPreview.existingRecords.length > 0 && (
                <Alert
                  severity="warning"
                  sx={{ mb: 1.5, borderRadius: 2, fontSize: "0.85rem" }}
                >
                  <strong>{importPreview.existingRecords.length}</strong>{" "}
                  resident(s) already exist in your database.
                  <br />
                  Choose how to proceed:
                </Alert>
              )}

              {importPreview.existingRecords.length === 0 &&
                importPreview.invalidRecords.length === 0 && (
                <Alert
                  severity="info"
                  sx={{ mb: 1.5, borderRadius: 2, fontSize: "0.85rem" }}
                >
                  All{" "}
                  <strong>{importPreview.newRecords.length}</strong>{" "}
                  resident(s) are new and ready to be imported.
                </Alert>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions
          sx={{ px: 3, pb: 2, justifyContent: "space-between" }}
        >
          <Button
            onClick={() => { setImportPreview(null); setPreviewViewList(null); }}
            variant="outlined"
            sx={{
              textTransform: "none",
              borderRadius: 2,
              fontWeight: 600,
              color: "#64748b",
              borderColor: "#cbd5e1",
            }}
          >
            Cancel
          </Button>
          <Stack direction="row" spacing={1.5}>
            {importPreview?.existingRecords.length > 0 ? (
              <>
                <Button
                  onClick={() => executeCsvImport("new_only")}
                  variant="outlined"
                  sx={{
                    textTransform: "none",
                    borderRadius: 2,
                    fontWeight: 600,
                    borderColor: "#9F423C",
                    color: "#9F423C",
                  }}
                >
                  Upload New Only
                </Button>
                <Button
                  onClick={() => executeCsvImport("rewrite")}
                  variant="contained"
                  sx={{
                    textTransform: "none",
                    borderRadius: 2,
                    fontWeight: 600,
                    bgcolor: "#9F423C",
                    "&:hover": { bgcolor: "#803430" },
                    boxShadow: "none",
                  }}
                >
                  Re-write Existing & Upload New
                </Button>
              </>
            ) : (
              <Button
                onClick={() => executeCsvImport("new_only")}
                variant="contained"
                sx={{
                  textTransform: "none",
                  borderRadius: 2,
                  fontWeight: 600,
                  bgcolor: "#9F423C",
                  "&:hover": { bgcolor: "#803430" },
                  boxShadow: "none",
                  px: 3,
                }}
              >
                Proceed with Import
              </Button>
            )}
          </Stack>
        </DialogActions>
      </Dialog>

      {/* 100% Progress Loading Modal */}
      <Dialog
        open={Boolean(importProgress)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: { borderRadius: 3, p: 3, textAlign: "center" },
        }}
      >
        <Typography
          sx={{ fontWeight: 700, color: "#1e293b", fontSize: "1.1rem" }}
        >
          Importing CSV Data...
        </Typography>
        <Typography
          sx={{
            fontSize: "0.85rem",
            color: "#64748b",
            mt: 0.5,
            mb: 2,
          }}
        >
          {importProgress?.label}
        </Typography>
        <LinearProgress
          variant="determinate"
          value={importProgress?.percentage || 0}
          sx={{
            height: 10,
            borderRadius: 5,
            bgcolor: "#f1f5f9",
            "& .MuiLinearProgress-bar": { bgcolor: "#9F423C" },
          }}
        />
        <Typography
          sx={{
            fontSize: "0.8rem",
            fontWeight: 600,
            color: "#475569",
            mt: 1.5,
          }}
        >
          {importProgress?.current} of {importProgress?.total} processed (
          {importProgress?.percentage}%)
        </Typography>
      </Dialog>

      {/* Import Summary Report Modal */}
      <Dialog
        open={Boolean(importReport)}
        onClose={() => setImportReport(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, p: 1 } }}
      >
        <DialogTitle
          sx={{
            fontWeight: 700,
            color: "#059669",
            pb: 1,
            display: "flex",
            alignItems: "center",
            gap: 1,
          }}
        >
          ✓ Import 100% Completed
        </DialogTitle>
        <DialogContent>
          {importReport && (
            <Box sx={{ mt: 1 }}>
              <Stack direction="row" spacing={2} sx={{ mb: 2.5 }}>
                <Paper
                  elevation={0}
                  sx={{
                    flex: 1,
                    p: 1.5,
                    bgcolor: "#ecfdf5",
                    borderRadius: 2,
                    border: "1px solid #a7f3d0",
                    textAlign: "center",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: "1.2rem",
                      fontWeight: 700,
                      color: "#059669",
                    }}
                  >
                    {importReport.created}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "#047857",
                    }}
                  >
                    New Created
                  </Typography>
                </Paper>
                <Paper
                  elevation={0}
                  sx={{
                    flex: 1,
                    p: 1.5,
                    bgcolor: "#fef9c3",
                    borderRadius: 2,
                    border: "1px solid #fde047",
                    textAlign: "center",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: "1.2rem",
                      fontWeight: 700,
                      color: "#ca8a04",
                    }}
                  >
                    {importReport.updated}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "#a16207",
                    }}
                  >
                    Re-written (Updated)
                  </Typography>
                </Paper>
                <Paper
                  elevation={0}
                  sx={{
                    flex: 1,
                    p: 1.5,
                    bgcolor: "#fef2f2",
                    borderRadius: 2,
                    border: "1px solid #fecaca",
                    textAlign: "center",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: "1.2rem",
                      fontWeight: 700,
                      color: "#dc2626",
                    }}
                  >
                    {importReport.skipped.length + importReport.failed.length}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "#b91c1c",
                    }}
                  >
                    Not Uploaded / Skipped
                  </Typography>
                </Paper>
              </Stack>

              {importReport.skipped.length > 0 ||
              importReport.failed.length > 0 ? (
                <Box
                  sx={{
                    maxHeight: 180,
                    overflowY: "auto",
                    bgcolor: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: 2,
                    p: 1.5,
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      color: "#475569",
                      mb: 1,
                    }}
                  >
                    Records Not Uploaded / Skipped details:
                  </Typography>
                  {importReport.skipped.map((reason, idx) => (
                    <Typography
                      key={`skip-${idx}`}
                      sx={{
                        fontSize: "0.75rem",
                        color: "#64748b",
                        mb: 0.5,
                        fontFamily: "monospace",
                      }}
                    >
                      • {reason}
                    </Typography>
                  ))}
                  {importReport.failed.map((reason, idx) => (
                    <Typography
                      key={`fail-${idx}`}
                      sx={{
                        fontSize: "0.75rem",
                        color: "#dc2626",
                        mb: 0.5,
                        fontFamily: "monospace",
                      }}
                    >
                      • {reason}
                    </Typography>
                  ))}
                </Box>
              ) : (
                <Typography
                  sx={{
                    fontSize: "0.85rem",
                    color: "#059669",
                    fontWeight: 500,
                    textAlign: "center",
                    mt: 1,
                  }}
                >
                  All records from your file were successfully processed!
                </Typography>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, justifyContent: "flex-end" }}>
          <Button
            onClick={() => setImportReport(null)}
            variant="contained"
            sx={{
              textTransform: "none",
              borderRadius: 2,
              fontWeight: 600,
              bgcolor: "#9F423C",
              "&:hover": { bgcolor: "#803430" },
              boxShadow: "none",
              px: 3,
            }}
          >
            Close Report
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default SuperAdminResident;
