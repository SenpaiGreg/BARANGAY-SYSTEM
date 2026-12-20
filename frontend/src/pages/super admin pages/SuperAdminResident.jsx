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
  Snackbar,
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
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import CloseIcon from "@mui/icons-material/Close";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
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
  { key: "employment_status", label: "Employment Status" },
  { key: "educational_attainment", label: "Educational Attainment" },
  { key: "is_indigent", label: "Indigent" },
  { key: "household_group", label: "Household Group Code" },
  { key: "tenure_type", label: "Housing Tenure" },
  { key: "relationship_to_head", label: "Relationship to Head" },
];
const DASHBOARD_EXPORT_FIELDS = RESIDENT_FIELD_OPTIONS.filter((field) => ![
  "employment_status", "educational_attainment", "is_indigent",
  "household_group", "tenure_type", "relationship_to_head",
].includes(field.key)).map((field) => field.key);
const IMPORT_EXPORT_FIELDS = RESIDENT_FIELD_OPTIONS.filter((field) => ![
  "age", "is_housewife", "on_school", "out_of_school",
].includes(field.key)).map((field) => field.key);

const IMPORT_REQUIRED = ["first_name", "last_name", "birth_date", "gender", "civil_status", "employment_status", "educational_attainment", "house_block_lot_no", "street_purok_sitio_subd"];
const IMPORT_CIVIL_STATUS = ["Single", "Married", "Widow/er", "Separated", "Widowed", "Divorced"];
const IMPORT_EMPLOYMENT = ["Student", "Out of School", "Employed", "Unemployed", "Housewife", "Retired", "Unable to work", "Not applicable (young child)"];
const IMPORT_EDUCATION = ["No Formal Schooling", "Elementary Level", "Elementary Graduate", "Junior High School Level", "Junior High School Graduate", "Senior High School Level", "Senior High School Graduate", "Vocational/Technical", "College Level", "College Graduate", "Master's Degree Level", "Master's Degree Graduate", "Doctorate Degree Level", "Doctorate Degree Graduate", "Not Applicable (Young Child)"];
const canonicalChoice = (value, choices) => choices.find((choice) => choice.toLowerCase() === String(value || "").trim().toLowerCase()) || String(value || "").trim();
const capitalizeWords = (value) => String(value || "").trim().toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (match) => match.toUpperCase());
const normalizeImportPerson = (person) => {
  const result = { ...person };
  for (const key of ["first_name", "middle_name", "last_name", "street_purok_sitio_subd", "relationship_to_head"]) {
    if (result[key]) result[key] = capitalizeWords(result[key]);
  }
  result.civil_status = canonicalChoice(result.civil_status, IMPORT_CIVIL_STATUS);
  result.employment_status = canonicalChoice(result.employment_status, IMPORT_EMPLOYMENT);
  result.educational_attainment = canonicalChoice(result.educational_attainment, IMPORT_EDUCATION);
  result.tenure_type = canonicalChoice(result.tenure_type, ["Owned", "Rent"]);
  const gender = String(result.gender || "").trim().toLowerCase();
  result.gender = gender === "m" || gender === "male" ? "Male" : gender === "f" || gender === "female" ? "Female" : result.gender;
  if (result.household_group != null) result.household_group = String(result.household_group).trim().toUpperCase();
  return result;
};

const importIdentity = (person) => `${String(person.first_name || "").trim().toLowerCase()}|${String(person.last_name || "").trim().toLowerCase()}|${person.birth_date || ""}`;
const importRowError = (person) => {
  const missing = IMPORT_REQUIRED.filter((key) => !String(person[key] || "").trim());
  if (missing.length) return `Missing: ${missing.map((key) => RESIDENT_FIELD_OPTIONS.find((field) => field.key === key)?.label || key).join(", ")}`;
  const date = person.birth_date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(new Date(date).getTime()) ||
      new Date(date).toISOString().slice(0, 10) !== date || date > new Date().toISOString().slice(0, 10)) return "Enter a valid birth date.";
  if (!["Male", "Female"].includes(person.gender)) return "Choose a valid gender.";
  if (!IMPORT_CIVIL_STATUS.includes(person.civil_status)) return "Choose a valid civil status.";
  if (!IMPORT_EMPLOYMENT.includes(person.employment_status)) return "Choose an employment status.";
  if (!IMPORT_EDUCATION.includes(person.educational_attainment)) return "Choose an education level.";
  if (!person.sector) return "Choose one sector when multiple status boxes are marked.";
  return "";
};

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
  color: "#000000",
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

const emptySectorId = { has_id: false, issued_on: "", expires_on: "", lifetime: false };

function suggestedSectorIdExpiry(issuedOn, sector) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(issuedOn || "")) return "";
  const [year, month, day] = issuedOn.split("-").map(Number);
  const years = sector === "PWD" ? 5 : sector === "Single Parent" ? 1 : 0;
  if (!years) return "";
  const finalDay = Math.min(day, new Date(Date.UTC(year + years, month, 0)).getUTCDate());
  return [year + years, String(month).padStart(2, "0"), String(finalDay).padStart(2, "0")].join("-");
}

function renewalStatus(details) {
  if (details.lifetime) return "Lifetime ID — no scheduled renewal";
  if (!details.expires_on) return "Enter the expiry date printed on the ID";
  const [year, month, day] = details.expires_on.split("-").map(Number);
  const expiry = Date.UTC(year, month - 1, day);
  const today = new Date();
  const days = Math.ceil((expiry - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
  if (days < 0) return `Expired ${Math.abs(days)} day${days === -1 ? "" : "s"} ago`;
  if (days === 0) return "Expires today";
  return `${days} day${days === 1 ? "" : "s"} until renewal`;
}

function SuperAdminResident() {
  const [residents, setResidents] = useState([]);
  const [households, setHouseholds] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [openOverview, setOpenOverview] = useState(false);
  const [openConfirm, setOpenConfirm] = useState(false);
  const [updateReason, setUpdateReason] = useState("");
  const [isViewMode, setIsViewMode] = useState(false);
  const [filterAnchor, setFilterAnchor] = useState(null);
  const [openArchiveConfirm, setOpenArchiveConfirm] = useState(false);
  const [residentToArchive, setResidentToArchive] = useState(null);
  const [archiveReason, setArchiveReason] = useState("");
  const [archiveReasonError, setArchiveReasonError] = useState("");
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [sectorId, setSectorId] = useState(emptySectorId);
  const [openDataDialog, setOpenDataDialog] = useState(false);
  const [dataAction, setDataAction] = useState("export");
  const [importPreview, setImportPreview] = useState(null);
  const [confirmGroupedImport, setConfirmGroupedImport] = useState(false);
  const [importReason, setImportReason] = useState("");
  const [importPassword, setImportPassword] = useState("");
  const [showImportPassword, setShowImportPassword] = useState(false);
  const [importConfirmError, setImportConfirmError] = useState("");
  const [importEdit, setImportEdit] = useState(null);
  const [importEditError, setImportEditError] = useState("");
  const [previewViewList, setPreviewViewList] = useState(null);
  const [viewedImportGroup, setViewedImportGroup] = useState(null);
  const householdReview = useMemo(() => {
    if (!importPreview?.grouped) return [];
    const groups = new Map();
    importPreview.newRecords.forEach((item) => {
      const key = String(item.payload.household_group || '').trim().toLowerCase();
      if (!groups.has(key)) groups.set(key, { code: item.payload.household_group, rows: [] });
      groups.get(key).rows.push(item);
    });
    const addressesByGroup = [...groups.values()].map((group) => ({
      code: group.code,
      address: `${group.rows[0]?.payload.house_block_lot_no?.trim().toLowerCase()}|${group.rows[0]?.payload.street_purok_sitio_subd?.trim().toLowerCase()}`,
    }));
    return [...groups.values()].map((group) => {
      const heads = group.rows.filter((item) => item.payload.is_head);
      const addresses = new Set(group.rows.map((item) => `${item.payload.house_block_lot_no?.trim().toLowerCase()}|${item.payload.street_purok_sitio_subd?.trim().toLowerCase()}`));
      const issue = heads.length !== 1 ? 'Mark exactly one head.' : addresses.size !== 1 ? 'Member addresses do not match.' : '';
      const head = heads[0];
      const matchingAddress = households.some((household) => !household.is_archived &&
        String(household.house_block_lot_no || '').trim().toLowerCase() === String(head?.payload.house_block_lot_no || '').trim().toLowerCase() &&
        String(household.street_purok_sitio_subd || '').trim().toLowerCase() === String(head?.payload.street_purok_sitio_subd || '').trim().toLowerCase());
      const groupAddress = `${head?.payload.house_block_lot_no?.trim().toLowerCase()}|${head?.payload.street_purok_sitio_subd?.trim().toLowerCase()}`;
      const sharedAddress = addressesByGroup.some((entry) => entry.code !== group.code && entry.address === groupAddress);
      return { ...group, head, issue, matchingAddress, sharedAddress };
    }).sort((a, b) => `${a.head?.payload.house_block_lot_no || ''} ${a.head?.payload.street_purok_sitio_subd || ''}`.localeCompare(`${b.head?.payload.house_block_lot_no || ''} ${b.head?.payload.street_purok_sitio_subd || ''}`));
  }, [importPreview, households]);
  const importGroupSuggestions = useMemo(() => {
    if (!importPreview?.grouped) return [];
    const groupColumn = importPreview.normalizedHeaderMap.get("householdgroupcode") ?? importPreview.normalizedHeaderMap.get("groupinthisfile") ?? importPreview.normalizedHeaderMap.get("householdgroup");
    const labels = [...importPreview.newRecords, ...importPreview.existingRecords, ...importPreview.invalidRecords]
      .flatMap((item) => [item.payload.household_group, item.row?.[groupColumn]])
      .map((value) => String(value || "").trim().toUpperCase()).filter(Boolean);
    return [...new Set(labels)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [importPreview]);
  const [importProgress, setImportProgress] = useState(null);
  const [importReport, setImportReport] = useState(null);
  const [exportProgress, setExportProgress] = useState(null);
  const [exportReport, setExportReport] = useState(null);
  const [selectedFields, setSelectedFields] = useState(DASHBOARD_EXPORT_FIELDS);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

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
    isIndigent: false,
    householdRole: "",
    householdId: "",
    relationshipToHead: "",
    tenureType: "owned",
  });

  const [filters, setFilters] = useState({
    gender: [],
    civilStatus: [],
    age: [],
    lifeStatus: [],
    sector: [],
    employmentStatus: [],
    householdRole: [],
    indigent: [],
    sortOrder: "asc",
  });

  const openActionDialog = (action) => {
    setDataAction(action);
    setOpenDataDialog(true);
  };

  const closeActionDialog = () => {
    setOpenDataDialog(false);
  };

  const saveImportCorrection = () => {
    if (!importEdit || !importPreview) return;
    const payload = normalizeImportPerson(Object.fromEntries(Object.entries(importEdit.payload).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value])));
    const validation = importRowError(payload);
    if (validation) { setImportEditError(validation); return; }
    if (importPreview.grouped && (!payload.household_group?.trim() || (payload.is_head && !['Owned', 'Rent'].includes(payload.tenure_type)) || (!payload.is_head && !payload.relationship_to_head?.trim()))) {
      setImportEditError('Complete the Household Group, housing tenure for a head, or relationship for a member.');
      return;
    }
    const identity = importIdentity(payload);
    if (residents.some((resident) => importIdentity(resident) === identity)) {
      setImportEditError("A resident with this name and birth date is already in the system.");
      return;
    }
    const matchingRow = importPreview.newRecords.find((item) => item.rowNumber !== importEdit.rowNumber && importIdentity(item.payload) === identity);
    if (matchingRow) {
      setImportEditError(`Same name and birth date as row ${matchingRow.rowNumber} in this upload.`);
      return;
    }
    setImportPreview((previous) => ({
      ...previous,
      invalidRecords: previous.invalidRecords.filter((item) => item.rowNumber !== importEdit.rowNumber),
      existingRecords: previous.existingRecords.filter((item) => item.rowNumber !== importEdit.rowNumber),
      newRecords: [...previous.newRecords.filter((item) => item.rowNumber !== importEdit.rowNumber), { ...importEdit, payload }].sort((a, b) => a.rowNumber - b.rowNumber),
    }));
    setImportEdit(null);
    setImportEditError("");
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

  const downloadImportTemplate = async () => {
    try {
      const response = await API.post("/residents/export/", { template: true }, { responseType: "blob" });
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "resident_import_template.xlsx";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setErrorMsg("Could not download the resident template. Please try again.");
    }
  };

  const exportSelectedFields = async () => {
    const rows = filteredResidents;
    if (!rows.length || !selectedFieldDefs.length) {
      setErrorMsg("Choose residents and fields to export.");
      return;
    }
    setExportProgress({ current: 0, total: rows.length });
    try {
      const response = await API.post("/residents/export/", {
        fields: selectedFieldDefs.map((field) => field.key),
        resident_ids: rows.map((resident) => resident.id),
      }, { responseType: "blob" });
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `residents_export_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setExportReport({ count: rows.length, filename: anchor.download });
      closeActionDialog();
    } catch {
      setErrorMsg("Could not prepare the spreadsheet. Please try again.");
    } finally {
      setExportProgress(null);
    }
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
    return { headers, dataRows, headerIndex };
  };

  const importSelectedFields = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/\.(csv|xlsx)$/i.test(file.name)) {
      setErrorMsg("Only CSV and XLSX files are accepted.");
      event.target.value = "";
      return;
    }

    try {
      setLoading(true);
      setErrorMsg("");

      let headers, dataRows, headerIndex = 0, rowNumbers = [];
      if (file.name.toLowerCase().endsWith(".xlsx")) {
        const form = new FormData();
        form.append("file", file);
        const response = await API.post("/residents/import/preview/", form, { headers: { "Content-Type": "multipart/form-data" } });
        ({ headers, dataRows, rowNumbers } = response.data);
      } else {
        ({ headers, dataRows, headerIndex } = parseCsvRows(await file.text()));
      }

      if (!headers.length || !dataRows.length) {
        setErrorMsg(
          "The selected file has no resident rows. Choose a CSV or XLSX file with data.",
        );
        return;
      }
      if (dataRows.length > 1000) {
        setErrorMsg("This import supports up to 1,000 residents at a time. Split the spreadsheet into smaller files.");
        return;
      }

      const normalizedHeaderMap = new Map(
        headers.map((header, index) => [normalizeHeader(header), index]),
      );
      const grouped = normalizedHeaderMap.has('householdgroupcode') || normalizedHeaderMap.has('groupinthisfile') || normalizedHeaderMap.has('householdgroup');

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
          employment_status: ["employmentstatus", "currentactivity"],
          educational_attainment: ["educationalattainment", "education"],
          birth_date: ["birthdate", "birthday", "birth", "dob"],
          is_head: ["headofthefamily", "headoffamily", "head"],
          is_housewife: ["housewife"],
          on_school: ["onschool", "inschool", "school"],
          out_of_school: ["outofschool"],
          is_senior: ["senior", "seniorcitizen"],
          is_pwd: ["pwd"],
          is_solo_parent: ["soloparent", "singleparent"],
          is_indigent: ["indigent"],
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

      const selectedColumns = RESIDENT_FIELD_OPTIONS.map((field) => ({
        key: field.key,
        index: findColumnIndex(field),
      }));

      const newRecords = [];
      const existingRecords = [];
      const invalidRecords = [];
      const seenIdentities = new Set();

      dataRows.forEach((row, rowIndex) => {
        const payload = {};
        selectedColumns.forEach((column) => {
          if (column.index !== undefined) {
            payload[column.key] = row[column.index] || "";
          }
        });
        if (grouped) {
          payload.household_group = String(row[normalizedHeaderMap.get('householdgroupcode') ?? normalizedHeaderMap.get('groupinthisfile') ?? normalizedHeaderMap.get('householdgroup')] || '').trim();
          payload.tenure_type = String(row[normalizedHeaderMap.get('housingtenure')] || '').trim();
          payload.relationship_to_head = String(row[normalizedHeaderMap.get('relationshiptohead')] || '').trim();
        }

        const yearIndex = normalizedHeaderMap.get("year");
        const monthIndex = normalizedHeaderMap.get("m") ?? normalizedHeaderMap.get("a") ?? normalizedHeaderMap.get("month");
        const dayIndex = normalizedHeaderMap.get("day");
        if (yearIndex !== undefined && monthIndex !== undefined && dayIndex !== undefined) {
          const datePart = (value) => /^\d+(?:\.0+)?$/.test(String(value || "").trim()) ? String(Number(value)) : String(value || "").trim();
          payload.birth_date = `${datePart(row[yearIndex])}-${datePart(row[monthIndex]).padStart(2, "0")}-${datePart(row[dayIndex]).padStart(2, "0")}`;
        }
        payload.gender = payload.gender?.toUpperCase() === "M" ? "Male" : payload.gender?.toUpperCase() === "F" ? "Female" : payload.gender;
        const checked = (value) => ["✓", "✔", "x", "yes", "true", "1"].includes(String(value || "").trim().toLowerCase());
        const statusFields = ["is_head", "is_housewife", "on_school", "out_of_school", "is_senior", "is_pwd", "is_solo_parent", "is_indigent"];
        const invalidMark = statusFields.find((key) => payload[key] && !checked(payload[key]) && !["0", "no", "false"].includes(String(payload[key]).trim().toLowerCase()));
        Object.assign(payload, normalizeImportPerson(payload));
        if (invalidMark) {
          invalidRecords.push({ rowNumber: rowNumbers[rowIndex] ?? rowIndex + headerIndex + 2, reason: `Use X, 1, Yes, or a check mark for ${RESIDENT_FIELD_OPTIONS.find((field) => field.key === invalidMark)?.label}; leave it blank for No.`, row, payload });
          return;
        }
        if (!payload.employment_status) {
          if (checked(payload.is_housewife)) payload.employment_status = "Housewife";
          else if (checked(payload.on_school)) payload.employment_status = "Student";
          else if (checked(payload.out_of_school)) payload.employment_status = "Out of School";
        }
        const markedSectors = [["is_senior", "Senior Citizen"], ["is_pwd", "PWD"], ["is_solo_parent", "Single Parent"]]
          .filter(([key]) => checked(payload[key])).map(([, value]) => value);
        payload.sector = markedSectors.length === 1 ? markedSectors[0] : markedSectors.length ? "" : "N/A";
        payload.is_indigent = checked(payload.is_indigent);
        payload.is_head = checked(payload.is_head);
        const identity = importIdentity(payload);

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
            (dbFirst === csvFirstName || dbFullFirst === csvFirstName) &&
            String(r.birth_date || "") === payload.birth_date
          );
        });

        if (payload.first_name?.trim() && payload.last_name?.trim() && payload.birth_date &&
            (match || seenIdentities.has(identity))) {
          existingRecords.push({
            rowNumber: rowNumbers[rowIndex] ?? rowIndex + headerIndex + 2,
            existingId: match?.id,
            existingResident: match,
            row,
            payload,
          });
        } else {
          const reason = importRowError(payload);
          const groupError = grouped && (!payload.household_group || (payload.is_head && !['Owned', 'Rent'].includes(payload.tenure_type)) || (!payload.is_head && !payload.relationship_to_head))
            ? 'Enter a Household Group, housing tenure for a head, or relationship for a member.' : '';
          if (reason || groupError) {
            invalidRecords.push({ rowNumber: rowNumbers[rowIndex] ?? rowIndex + headerIndex + 2, reason: reason || groupError, row, payload });
            return;
          }
          seenIdentities.add(identity);
          newRecords.push({
            rowNumber: rowNumbers[rowIndex] ?? rowIndex + headerIndex + 2,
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
        grouped,
      });
      closeActionDialog();
    } catch (error) {
      console.error("Import error:", error);
      setErrorMsg(
        error.response?.data?.message || "Import preview failed. Check the file and try again.",
      );
    } finally {
      setLoading(false);
      event.target.value = "";
    }
  };

  const executeCsvImport = async () => {
    if (!importPreview || importProgress) return;
    const rows = importPreview.newRecords.map((item) => ({
      row_number: item.rowNumber,
      data: {
        first_name: item.payload.first_name.trim(),
        last_name: item.payload.last_name.trim(),
        middle_name: item.payload.middle_name?.trim() || "",
        birth_date: item.payload.birth_date,
        gender: item.payload.gender,
        civil_status: item.payload.civil_status,
        employment_status: item.payload.employment_status,
        educational_attainment: [item.payload.educational_attainment],
        sector: item.payload.sector || "N/A",
        is_indigent: item.payload.is_indigent === true,
        house_block_lot_no: item.payload.house_block_lot_no,
        street_purok_sitio_subd: item.payload.street_purok_sitio_subd,
        barangay: "Sto. Niño",
        city_municipality: "Quezon City",
        ...(importPreview.grouped ? {
          household_group: item.payload.household_group,
          is_head: item.payload.is_head === true,
          tenure_type: item.payload.tenure_type,
          relationship_to_head: item.payload.relationship_to_head,
        } : {}),
      },
    }));
    const previewSkipped = [
      ...importPreview.existingRecords.map((item) => `Row ${item.rowNumber}: Possible duplicate (same name and birth date)`),
      ...importPreview.invalidRecords.map((item) => `Row ${item.rowNumber}: ${item.reason}`),
    ];
    setImportProgress({ total: rows.length, label: "Saving reviewed residents..." });
    try {
      const response = rows.length
        ? await API.post(importPreview.grouped ? "/residents/import/households/" : "/residents/import/", {
            rows, confirmed_review: importPreview.grouped === true,
            import_reason: importReason.trim(), current_password: importPassword,
          })
        : { data: { results: [], counts: { added: 0, skipped: 0, failed: 0 } } };
      const results = response.data.results || [];
      setImportPreview(null);
      setConfirmGroupedImport(false);
      setImportPassword("");
      setImportReason("");
      setImportConfirmError("");
      await fetchResidents();
      await fetchHouseholds();
      setImportReport({
        created: response.data.counts?.added || 0,
        households: response.data.counts?.households || 0,
        updated: 0,
        skipped: [...previewSkipped, ...results.filter((row) => row.status === "skipped").map((row) => `Row ${row.row_number}: ${row.reason}`)],
        failed: results.filter((row) => row.status === "failed").map((row) => `Row ${row.row_number}: ${row.reason}`),
      });
    } catch (error) {
      setImportConfirmError(error.response?.data?.message || "Import failed. No rows were saved by this request.");
    } finally {
      setImportProgress(null);
    }
  };
  const handleOpenDialog = (resident = null, mode = "edit") => {
    if (resident) {
      setSectorId(emptySectorId);
      if (["PWD", "Single Parent"].includes(resident.sector)) {
        API.get(`/residents/${resident.id}/sector-id/`)
          .then((response) => setSectorId(response.data.sector_id || emptySectorId))
          .catch(() => setSectorId(emptySectorId));
      }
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
        isIndigent: Boolean(resident.is_indigent),
        householdRole: "",
        householdId: "",
        relationshipToHead: "",
        tenureType: "owned",
      });
    } else {
      setSectorId(emptySectorId);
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
        isIndigent: false,
        householdRole: "",
        householdId: "",
        relationshipToHead: "",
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
    setUpdateReason("");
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
      if (formData.householdRole === "member" && !formData.relationshipToHead.trim()) newErrors.relationshipToHead = "Required";
      if (formData.householdRole === "head" && !formData.tenureType) newErrors.tenureType = "Required";
    }
    if (!editingId && !formData.educationalAttainment.length) newErrors.educationalAttainment = "Required";
    if (["PWD", "Single Parent"].includes(formData.sector) && sectorId.has_id) {
      if (!sectorId.issued_on) newErrors.idIssuedOn = "Issue date is required";
      if (!sectorId.lifetime && !sectorId.expires_on) newErrors.idExpiresOn = "Expiry date is required";
      if (sectorId.issued_on && sectorId.expires_on && sectorId.expires_on <= sectorId.issued_on) newErrors.idExpiresOn = "Expiry must follow issue date";
    }
    if (!formData.houseBlockLotNo.trim()) newErrors.houseBlockLotNo = "Required";
    if (!formData.streetPurokSitioSubd.trim()) newErrors.streetPurokSitioSubd = "Required";
    if (!formData.barangay.trim()) newErrors.barangay = "Required";
    if (!formData.cityMunicipality.trim()) newErrors.cityMunicipality = "Required";
    if (formData.birthDate && formData.birthDate > new Date().toISOString().slice(0, 10)) newErrors.birthDate = "Date cannot be in the future";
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
    if (editingId && !updateReason.trim()) return;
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
        is_indigent: Boolean(formData.isIndigent),
        ...(["PWD", "Single Parent"].includes(formData.sector) ? { sector_id: sectorId } : {}),
      };

      if (editingId) {
        await API.put(`/residents/${editingId}/`, { ...payload, reason: updateReason.trim() });
        setSuccessMsg("✓ Resident updated successfully!");
      } else {
        const createPayload = {
          ...payload,
          household_role: formData.householdRole,
          household_id: formData.householdId,
          tenure_type: formData.tenureType,
          relationship_to_head: formData.relationshipToHead,
        };
        const residentResponse = await API.post(`/residents/`, createPayload);
        const newResidentId = residentResponse.data?.resident?.id;

        if (!newResidentId) throw new Error("The resident was not created.");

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
    setArchiveReason("");
    setArchiveReasonError("");
    setOpenArchiveConfirm(true);
  };

  const handleConfirmArchive = async () => {
    if (!residentToArchive) return;
    if (!archiveReason.trim()) {
      setArchiveReasonError("Reason is required to archive a resident.");
      return;
    }
    setLoading(true);
    setArchiveReasonError("");
    try {
      await API.delete(`/residents/${residentToArchive}/`, {
        data: { reason: archiveReason.trim() },
      });
      setSuccessMsg("Resident archived successfully.");
      setTimeout(() => setSuccessMsg(""), 3000);
      fetchResidents();
      setOpenArchiveConfirm(false);
      setResidentToArchive(null);
      setArchiveReason("");
    } catch (err) {
      console.error(err);
      setArchiveReasonError(
        err.response?.data?.message || "Failed to archive resident."
      );
    } finally {
      setLoading(false);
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
    if (filters.civilStatus && filters.civilStatus.length > 0) {
      const normalizedCivil = resident.civil_status === "Widowed" ? "Widow/er" : resident.civil_status;
      if (!filters.civilStatus.includes(normalizedCivil) && !filters.civilStatus.includes(resident.civil_status))
        return false;
    }
    if (
      filters.lifeStatus &&
      filters.lifeStatus.length > 0 &&
      !filters.lifeStatus.includes(resident.life_status)
    )
      return false;
    if (filters.sector && filters.sector.length > 0) {
      const normalizedSector = resident.sector === "Single Parent" ? "Solo Parent" : (resident.sector || "N/A");
      if (!filters.sector.includes(normalizedSector) && !filters.sector.includes(resident.sector))
        return false;
    }
    if (
      filters.employmentStatus &&
      filters.employmentStatus.length > 0 &&
      !filters.employmentStatus.includes(resident.employment_status)
    )
      return false;

    if (filters.householdRole && filters.householdRole.length > 0) {
      const isHead = households.some(
        (h) => h.status !== "inactive" && h.household_head_resident && Number(h.household_head_resident.id) === Number(resident.id),
      );
      const roleLabel = isHead ? "Head of Family" : "Member";
      if (!filters.householdRole.includes(roleLabel)) return false;
    }

    if (filters.indigent && filters.indigent.length > 0) {
      const indigentLabel = resident.is_indigent ? "Indigent" : "Non-Indigent";
      if (!filters.indigent.includes(indigentLabel)) return false;
    }

    // Age Logic (exact age using month and day)
    if (filters.age && filters.age.length > 0) {
      if (!resident.birth_date) return false;
      const parts = resident.birth_date.split("-");
      if (parts.length === 3) {
        const today = new Date();
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10);
        const day = parseInt(parts[2], 10);
        let age = today.getFullYear() - year;
        if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) {
          age -= 1;
        }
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
    if (filters.householdRole?.length) count += filters.householdRole.length;
    if (filters.indigent?.length) count += filters.indigent.length;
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
              maxHeight: "min(78vh, 680px)",
              overflowY: "auto",
              overflowX: "hidden",
            }
          }
        }}
      >
        <Box
          sx={{
            p: { xs: 1.5, sm: 2 },
            width: "min(720px, calc(100vw - 24px))",
            boxSizing: "border-box",
            position: "relative",
          }}
        >
          {/* Row 1: Gender, Civil Status, Age, Life Status, Sector */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0, 1fr))",
                sm: "repeat(3, minmax(0, 1fr))",
                md: "repeat(5, minmax(0, 1fr))",
              },
              gap: 1.25,
              alignItems: "stretch",
              mb: 1.25,
            }}
          >
            {[
              { label: "Gender", name: "gender", options: ["Female", "Male"] },
              {
                label: "Civil Status",
                name: "civilStatus",
                options: ["Single", "Married", "Widow/er", "Separated"],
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
                options: ["Senior Citizen", "PWD", "Solo Parent", "N/A"],
              },
            ].map((f) => (
              <Box
                key={f.name}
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
                  sx={{ fontWeight: 700, color: "#111", mb: 0.4, fontSize: "0.68rem", textTransform: "uppercase" }}
                >
                  {f.label}
                </Typography>
                <FormGroup>
                  <FormControlLabel
                    sx={{
                      m: 0,
                      mb: 0.3,
                      "& .MuiFormControlLabel-label": {
                        fontWeight: 700,
                        color: "#4a4a4a",
                        fontSize: "0.7rem",
                      },
                    }}
                    control={
                      <Checkbox
                        size="small"
                        sx={{
                          color: "#9F423C",
                          padding: "2px 4px 2px 0",
                          "& .MuiSvgIcon-root": { fontSize: "1rem" },
                          "&.Mui-checked": { color: "#9F423C" },
                        }}
                        checked={
                          Array.isArray(filters[f.name]) &&
                          f.options.every((opt) => filters[f.name].includes(opt))
                        }
                        onChange={(e) => toggleSelectAllFilter(f.name, e.target.checked, f.options)}
                      />
                    }
                    label="Select All"
                  />
                  {f.options.map((opt) => (
                    <FormControlLabel
                      key={opt}
                      sx={{
                        m: 0,
                        "& .MuiFormControlLabel-label": {
                          fontWeight: 500,
                          color: "#222",
                          fontSize: "0.7rem",
                        },
                      }}
                      control={
                        <Checkbox
                          size="small"
                          sx={{
                            color: "#9F423C",
                            padding: "2px 4px 2px 0",
                            "& .MuiSvgIcon-root": { fontSize: "0.98rem" },
                            "&.Mui-checked": { color: "#9F423C" },
                          }}
                          checked={Array.isArray(filters[f.name]) && filters[f.name].includes(opt)}
                          onChange={() => handleFilterToggle(f.name, opt)}
                        />
                      }
                      label={opt}
                    />
                  ))}
                </FormGroup>
              </Box>
            ))}
          </Box>

          {/* Row 2: Employment Status -> Household Role -> Indigent -> Sort Order (equal height) */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                md: "2fr 1fr 1fr 1fr",
              },
              gap: 1.25,
              alignItems: "stretch",
            }}
          >
            {[
              {
                label: "Employment Status",
                name: "employmentStatus",
                twoCol: true,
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
                label: "Household Role",
                name: "householdRole",
                options: ["Head of Family", "Member"],
              },
              {
                label: "Indigent",
                name: "indigent",
                options: ["Indigent", "Non-Indigent"],
              },
            ].map((f) => (
              <Box
                key={f.name}
                sx={{
                  gridColumn: f.twoCol ? { xs: "1 / -1", sm: "1 / -1", md: "auto" } : undefined,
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
                  sx={{ fontWeight: 700, color: "#111", mb: 0.4, fontSize: "0.68rem", textTransform: "uppercase" }}
                >
                  {f.label}
                </Typography>
                <FormControlLabel
                  sx={{
                    m: 0,
                    mb: 0.3,
                    "& .MuiFormControlLabel-label": {
                      fontWeight: 700,
                      color: "#4a4a4a",
                      fontSize: "0.7rem",
                    },
                  }}
                  control={
                    <Checkbox
                      size="small"
                      sx={{
                        color: "#9F423C",
                        padding: "2px 4px 2px 0",
                        "& .MuiSvgIcon-root": { fontSize: "1rem" },
                        "&.Mui-checked": { color: "#9F423C" },
                      }}
                      checked={
                        Array.isArray(filters[f.name]) &&
                        f.options.every((opt) => filters[f.name].includes(opt))
                      }
                      onChange={(e) => toggleSelectAllFilter(f.name, e.target.checked, f.options)}
                    />
                  }
                  label="Select All"
                />
                <Box
                  sx={{
                    display: f.twoCol ? "grid" : "flex",
                    gridTemplateColumns: f.twoCol ? "repeat(2, minmax(0, 1fr))" : undefined,
                    flexDirection: f.twoCol ? undefined : "column",
                    columnGap: f.twoCol ? 1 : 0,
                  }}
                >
                  {f.options.map((opt) => (
                    <FormControlLabel
                      key={opt}
                      sx={{
                        m: 0,
                        alignItems: "flex-start",
                        "& .MuiFormControlLabel-label": {
                          fontWeight: 500,
                          color: "#222",
                          fontSize: "0.7rem",
                          lineHeight: 1.35,
                          pt: "2px",
                        },
                      }}
                      control={
                        <Checkbox
                          size="small"
                          sx={{
                            color: "#9F423C",
                            padding: "2px 4px 2px 0",
                            "& .MuiSvgIcon-root": { fontSize: "0.98rem" },
                            "&.Mui-checked": { color: "#9F423C" },
                          }}
                          checked={Array.isArray(filters[f.name]) && filters[f.name].includes(opt)}
                          onChange={() => handleFilterToggle(f.name, opt)}
                        />
                      }
                      label={opt}
                    />
                  ))}
                </Box>
              </Box>
            ))}

            <Box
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
                sx={{ fontWeight: 700, color: "#111", mb: 0.4, fontSize: "0.68rem", textTransform: "uppercase" }}
              >
                Sort Order
              </Typography>
              <RadioGroup
                value={filters.sortOrder || "asc"}
                onChange={(e) => setFilters((prev) => ({ ...prev, sortOrder: e.target.value }))}
              >
                <FormControlLabel
                  value="asc"
                  sx={{
                    m: 0,
                    "& .MuiFormControlLabel-label": {
                      fontWeight: 500,
                      color: "#222",
                      fontSize: "0.7rem",
                    },
                  }}
                  control={<Radio size="small" sx={{ color: "#9F423C", "& .MuiSvgIcon-root": { fontSize: "1rem" }, "&.Mui-checked": { color: "#9F423C" }, padding: "2px 4px 2px 0" }} />}
                  label="Ascending"
                />
                <FormControlLabel
                  value="desc"
                  sx={{
                    m: 0,
                    "& .MuiFormControlLabel-label": {
                      fontWeight: 500,
                      color: "#222",
                      fontSize: "0.7rem",
                    },
                  }}
                  control={<Radio size="small" sx={{ color: "#9F423C", "& .MuiSvgIcon-root": { fontSize: "1rem" }, "&.Mui-checked": { color: "#9F423C" }, padding: "2px 4px 2px 0" }} />}
                  label="Descending"
                />
              </RadioGroup>
            </Box>
          </Box>

          <Box sx={{ width: '100%', display: 'flex', justifyContent: 'center', gap: 1.5, mt: 2, pb: 0.5 }}>
            <Button
              onClick={() =>
                setFilters({
                  gender: [],
                  civilStatus: [],
                  age: [],
                  lifeStatus: [],
                  sector: [],
                  employmentStatus: [],
                  householdRole: [],
                  indigent: [],
                  sortOrder: "asc",
                })
              }
              sx={{
                textTransform: "none",
                borderRadius: "8px",
                border: "1px solid #9F423C",
                color: "#9F423C",
                fontWeight: 700,
                px: 3.5,
                "&:hover": { bgcolor: "#fbeeee", borderColor: "#803430" },
              }}
            >
              Clear Filters
            </Button>
            <Button
              variant="contained"
              onClick={() => setFilterAnchor(null)}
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

      {/* Table */}
      <Paper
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
        <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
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
        </TableContainer>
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
      </Paper>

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
          {Object.keys(errors).length > 0 && (
            <Typography role="alert" color="error" sx={{ mb: 2, textAlign: "center" }}>
              Complete the required fields before continuing.
            </Typography>
          )}

          {errorMsg && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
              {errorMsg}
            </Alert>
          )}

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2.5 }}>
            <Typography sx={{ fontWeight: 700, color: "#000", mt: 0.5, textAlign: "center", gridColumn: "1 / -1", fontSize: "1rem", letterSpacing: 0.4, borderBottom: "1px solid #EDD9D9", pb: 0.75 }}>
              Personal Information
            </Typography>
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
                placeholder="e.g., Juan"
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
                placeholder="e.g., Dela Cruz"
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
                placeholder="e.g., Santos (optional)"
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
                placeholder="e.g., Jr. (optional)"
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
                <MenuItem value="" disabled>Choose Gender</MenuItem>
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
                placeholder="e.g., Quezon City"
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
                <MenuItem value="" disabled>Choose Civil Status</MenuItem>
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
                <MenuItem value="Senior Citizen">Senior Citizen</MenuItem>
                <MenuItem value="Single Parent">Solo Parent</MenuItem>
                <MenuItem value="PWD">PWD</MenuItem>
                {formData.sector === "Housewife" && (
                  <MenuItem value="Housewife">Housewife (Legacy)</MenuItem>
                )}
              </Select>
            </Box>

            {["PWD", "Single Parent"].includes(formData.sector) && (
              <Box sx={{ gridColumn: "1 / -1" }}>
                <FormControlLabel
                  control={<Checkbox checked={sectorId.has_id} onChange={(event) => setSectorId(event.target.checked ? { ...emptySectorId, has_id: true } : emptySectorId)} />}
                  label={`Has issued ${formData.sector === "PWD" ? "PWD" : "Solo Parent"} ID`}
                />
                {sectorId.has_id && (
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2, mt: 1 }}>
                    <TextField type="date" label="Date Issued" value={sectorId.issued_on}
                      onChange={(event) => setSectorId((prev) => ({
                        ...prev, issued_on: event.target.value,
                        expires_on: prev.lifetime ? "" :
                          (!prev.expires_on || prev.expires_on === suggestedSectorIdExpiry(prev.issued_on, formData.sector))
                            ? suggestedSectorIdExpiry(event.target.value, formData.sector) : prev.expires_on,
                      }))}
                      slotProps={{ inputLabel: { shrink: true } }} error={!!errors.idIssuedOn} helperText={errors.idIssuedOn || ""} />
                    {formData.sector === "PWD" && (
                      <TextField select label="PWD ID Validity" value={sectorId.lifetime ? "lifetime" : "five_years"}
                        onChange={(event) => setSectorId((prev) => ({ ...prev, lifetime: event.target.value === "lifetime",
                          expires_on: event.target.value === "lifetime" ? "" : suggestedSectorIdExpiry(prev.issued_on, formData.sector) }))}
                        helperText="Select the validity shown on the ID.">
                        <MenuItem value="five_years">5-Year Renewable</MenuItem>
                        <MenuItem value="lifetime">Lifetime</MenuItem>
                      </TextField>
                    )}
                    {!sectorId.lifetime && (
                      <TextField type="date" label="Expiry / Renewal Date" value={sectorId.expires_on}
                        onChange={(event) => setSectorId((prev) => ({ ...prev, expires_on: event.target.value }))}
                        slotProps={{ inputLabel: { shrink: true } }} error={!!errors.idExpiresOn} helperText={errors.idExpiresOn || "Suggested date. Confirm it against the ID and edit if needed."} />
                    )}
                    <Typography sx={{ gridColumn: "1 / -1", fontWeight: 600, color: "#9F423C" }}>
                      {renewalStatus(sectorId)}
                    </Typography>
                  </Box>
                )}
              </Box>
            )}

            <Box sx={{ display: "flex", flexDirection: "column" }}>
              <Typography variant="body2" sx={{ ...fieldLabelSx, minHeight: 22 }}>Indigent Status</Typography>
              <Select value={formData.isIndigent ? "Yes" : "No"}
                onChange={(event) => setFormData((prev) => ({ ...prev, isIndigent: event.target.value === "Yes" }))}
                fullWidth sx={selectSx(false)}>
                <MenuItem value="No">No</MenuItem>
                <MenuItem value="Yes">Yes</MenuItem>
              </Select>
            </Box>

            <Box sx={{ display: "flex", flexDirection: "column" }}>
              <Typography
                variant="body2"
                sx={{
                  ...fieldLabelSx,
                  minHeight: 22,
                  color: errors.empStatus ? "#d32f2f" : "#222",
                }}
              >
                Employment Status
              </Typography>
              <TextField
                name="empStatus"
                slotProps={{ select: { displayEmpty: true } }}
                value={formData.empStatus}
                onChange={handleInputChange}
                fullWidth
                select
                sx={selectSx(!!errors.empStatus)}
                error={!!errors.empStatus}
                helperText={errors.empStatus ? "This is required" : ""}
              >
                <MenuItem value="" disabled>Choose Employment Status (e.g., Student)</MenuItem>
                <MenuItem value="Student">Student</MenuItem>
                <MenuItem value="Out of School">Out of School</MenuItem>
                <MenuItem value="Employed">Employed</MenuItem>
                <MenuItem value="Unemployed">Unemployed</MenuItem>

                <MenuItem value="Housewife">Housewife</MenuItem>
                <MenuItem value="Retired">Retired</MenuItem>
                <MenuItem value="Unable to work">Unable to work</MenuItem>
                <MenuItem value="Not applicable (young child)">Not applicable (young child)</MenuItem>
              </TextField>
            </Box>

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                Contact No.
              </Typography>
              <TextField
                name="contact"
                placeholder="e.g., 09171234567 (optional)"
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
                placeholder="e.g., juan@example.com (optional)"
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
                placeholder="e.g., 170 cm (optional)"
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
                placeholder="e.g., 65 kg (optional)"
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
                placeholder="e.g., Roman Catholic (optional)"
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
              <TextField
                select
                fullWidth
                slotProps={{ select: { displayEmpty: true } }}
                value={formData.educationalAttainment[0] || ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, educationalAttainment: [e.target.value] }))}
                error={!!errors.educationalAttainment}
                helperText={errors.educationalAttainment || ""}
                sx={selectSx(!!errors.educationalAttainment)}
              >
                <MenuItem value="" disabled>Highest completed level (choose one)</MenuItem>
                {formData.educationalAttainment[0] &&
                  ["Elementary", "High School", "Vocational Course", "College/Course", "Postgraduate Studies"].includes(formData.educationalAttainment[0]) && (
                    <MenuItem value={formData.educationalAttainment[0]}>{formData.educationalAttainment[0]} (Existing)</MenuItem>
                  )}
                {[
                  "No Formal Schooling", "Elementary Level", "Elementary Graduate",
                  "Junior High School Level", "Junior High School Graduate",
                  "Senior High School Level", "Senior High School Graduate",
                  "Vocational/Technical", "College Level", "College Graduate",
                  "Master’s Degree Level", "Master’s Degree Graduate",
                  "Doctorate Degree Level", "Doctorate Degree Graduate",
                  "Not Applicable (Young Child)",
                ].map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
              </TextField>
            </Box>

            {/* Centered Household Details header + role/type moved here */}
            <Typography sx={{ fontWeight: 700, color: "#000", mt: 1.5, textAlign: "center", gridColumn: "1 / -1", fontSize: "1rem", letterSpacing: 0.4, borderBottom: "1px solid #EDD9D9", pb: 0.75 }}>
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
                    <MenuItem value="" disabled>Choose Household Role</MenuItem>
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
                      options={households
                        .filter((h) => h.status !== "inactive" && h.household_head_resident)
                        .map((h) => {
                          const headName = `${h.household_head_resident.first_name || ""} ${h.household_head_resident.last_name || ""}`.trim();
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
                          placeholder="Choose an Existing Household"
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

                {formData.householdRole === "member" && (
                  <Box>
                    <Typography variant="body2" sx={{ ...fieldLabelSx, color: errors.relationshipToHead ? "#d32f2f" : "#222" }}>
                      Relationship to Household Head
                    </Typography>
                    <TextField
                      name="relationshipToHead"
                      value={formData.relationshipToHead}
                      onChange={handleInputChange}
                      placeholder="e.g., spouse, child, parent, unrelated"
                      fullWidth
                      variant="outlined"
                      sx={textFieldSx(!!errors.relationshipToHead)}
                      error={!!errors.relationshipToHead}
                      helperText={errors.relationshipToHead || ""}
                    />
                  </Box>
                )}

                {formData.householdRole === "head" && (
                <Box>
                  <Typography
                    variant="body2"
                    sx={{
                      ...fieldLabelSx,
                      color: errors.tenureType ? "#d32f2f" : "#222",
                    }}
                  >
                    Housing Tenure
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
                    <MenuItem value="" disabled>Choose an Existing Household</MenuItem>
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
                )}
              </>
            )}

            {/* Household details header removed (moved above) */}

            <Box>
              <Typography variant="body2" sx={fieldLabelSx}>
                House/Block/Lot No.
              </Typography>
              <TextField
                name="houseBlockLotNo"
                placeholder="e.g., 12 or Block 3 Lot 4"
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
                placeholder="e.g., Purok 2, Mabini St."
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
                placeholder="e.g., Sto. Niño"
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
                placeholder="e.g., Quezon City"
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
                placeholder="e.g., Bulacan (leave blank for NCR)"
                value={formData.province}
                onChange={handleInputChange}
                fullWidth
                variant="outlined"
                sx={textFieldSx(false)}
              />
            </Box>

            <Box
              sx={{ display: "flex", justifyContent: "center", gap: 2, mt: 2, pt: 1, gridColumn: "1 / -1" }}
            >
              <Button
                onClick={handleCloseDialog}
                variant="outlined"
                sx={{
                  borderColor: "#9F423C",
                  color: "#9F423C",
                  fontWeight: "bold",
                  fontSize: "0.95rem",
                  py: 1.2,
                  px: 6,
                  borderRadius: 2,
                  textTransform: "none",
                  "&:hover": { borderColor: "#803430", bgcolor: "rgba(159, 66, 60, 0.06)" },
                }}
              >
                Close
              </Button>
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
            {isViewMode ? "RESIDENT DETAILS" : editingId ? "UPDATE OVERVIEW" : "OVERVIEW"}
          </Typography>

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2.5 }}>
            {[
              { isHeader: true, label: "Personal Information" },
              { label: "First Name", value: formData.firstName },
              { label: "Last Name", value: formData.lastName },
              { label: "Middle Name", value: formData.middleName },
              { label: "Suffix", value: formData.suffix },
              { label: "Birth Date", value: formData.birthDate },
              { label: "Gender", value: formData.gender },
              { label: "Place of Birth", value: formData.placeOfBirth },
              { label: "Civil Status", value: formData.civilStatus },
              { label: "Life Status", value: formData.lifeStatus },
              { label: "Sector", value: formData.sector === "Single Parent" ? "Solo Parent" : formData.sector },
              { label: "Indigent", value: formData.isIndigent ? "Yes" : "No" },
              ...(["PWD", "Single Parent"].includes(formData.sector)
                ? [
                    {
                      label: `Has Issued ${formData.sector === "PWD" ? "PWD" : "Solo Parent"} ID`,
                      value: sectorId.has_id ? "Yes" : "No",
                    },
                    ...(sectorId.has_id
                      ? [
                          { label: "ID Date Issued", value: sectorId.issued_on || "N/A" },
                          {
                            label: "ID Expiry / Renewal Date",
                            value: sectorId.lifetime ? "Lifetime" : (sectorId.expires_on || "N/A"),
                          },
                          { label: "ID Validity Status", value: renewalStatus(sectorId) },
                        ]
                      : []),
                  ]
                : []),
              { label: "Employment Status", value: formData.empStatus },
              { label: "Contact No.", value: formData.contact },
              { label: "E-mail Address", value: formData.emailAddress },
              { label: "Height", value: formData.height },
              { label: "Weight", value: formData.weight },
              { label: "Religion", value: formData.religion },
              {
                label: "Educational Attainment",
                value: (() => {
                  const arr = Array.isArray(formData.educationalAttainment)
                    ? formData.educationalAttainment.filter(Boolean)
                    : formData.educationalAttainment
                    ? [formData.educationalAttainment]
                    : [];
                  if (arr.length === 0) return "";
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
                  return arr.reduce((best, cur) =>
                    rank.indexOf(cur) >= rank.indexOf(best) ? cur : best
                  );
                })(),
              },
              { isHeader: true, label: "Household Details" },
              ...(() => {
                 let computedHouseholdRole = "N/A";
                 let computedHouseType = "N/A";
                 let computedHouseholdAddress = "";
                 let computedRelationshipToHead = "";
                 
                 if (editingId) {
                    const ownedHousehold = households.find(h => h.household_head_resident && h.household_head_resident.id === editingId);
                    if (ownedHousehold) {
                       computedHouseholdRole = "Head";
                       computedHouseType = ownedHousehold.tenure_type === "rent" ? "Rent" : "Owned";
                       computedHouseholdAddress = `${ownedHousehold.household_no ? `${ownedHousehold.household_no} - ` : ""}${ownedHousehold.address || "No address"}`;
                    } else {
                       const memberHousehold = households.find(h => {
                           if (h.member_relationships && h.member_relationships.some(rel => Number(rel.resident_id) === Number(editingId))) return true;
                           if (h.members && h.members.some(m => Number(m.id) === Number(editingId))) return true;
                           return false;
                       });
                       if (memberHousehold) {
                           computedHouseholdRole = "Member";
                           computedHouseType = memberHousehold.tenure_type === "rent" ? "Rent" : "Owned";
                           const headName = memberHousehold.household_head_resident 
                             ? `${memberHousehold.household_head_resident.first_name || ""} ${memberHousehold.household_head_resident.last_name || ""}`.trim() 
                             : "No head";
                           computedHouseholdAddress = `${headName} - ${memberHousehold.address || "No address"}`;
                           const relEntry = (memberHousehold.member_relationships || []).find(
                             (rel) => Number(rel.resident_id) === Number(editingId)
                           );
                           computedRelationshipToHead = relEntry?.relationship || "N/A";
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
                        computedRelationshipToHead = formData.relationshipToHead || "N/A";
                    }
                 }
                 
                 return [
                   { label: "Household Role", value: computedHouseholdRole },
                   ...(computedHouseholdAddress ? [{ label: "Household Address", value: computedHouseholdAddress }] : []),
                   ...(computedHouseholdRole === "Member" ? [{ label: "Relationship to Household Head", value: computedRelationshipToHead || "N/A" }] : []),
                   { label: "Housing Tenure", value: computedHouseType }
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
                <Typography key={idx} sx={{ fontWeight: 700, color: "#000", mt: idx === 0 ? 0.5 : 1.5, textAlign: "center", gridColumn: "1 / -1", fontSize: "1rem", letterSpacing: 0.4, borderBottom: "1px solid #EDD9D9", pb: 0.75 }}>
                  {field.label}
                </Typography>
              ) : (
                <Box key={idx} sx={field.label === "Address" ? { gridColumn: { xs: "1", sm: "1 / -1" } } : {}}>
                  <Typography variant="body2" sx={fieldLabelSx}>
                    {field.label}
                  </Typography>
                  <TextField
                    value={field.value ?? ""}
                    fullWidth
                    variant="outlined"
                    inputProps={{ readOnly: true }}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        backgroundColor: "#F9F3F3",
                        borderRadius: "6px",
                        "& fieldset": { borderColor: "#D4A5A5", borderWidth: 1 },
                        "& input": {
                          color: "#000",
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

          <Box sx={{ display: "flex", justifyContent: "center", gap: 2, mt: 3, pt: 2 }}>
            <Button
              onClick={handleCloseDialog}
              variant={isViewMode ? "contained" : "outlined"}
              sx={
                isViewMode
                  ? formBtnSx
                  : {
                      borderColor: "#9F423C",
                      color: "#9F423C",
                      fontWeight: "bold",
                      fontSize: "0.95rem",
                      py: 1.2,
                      px: 6,
                      borderRadius: 2,
                      textTransform: "none",
                      "&:hover": { borderColor: "#803430", bgcolor: "rgba(159, 66, 60, 0.06)" },
                    }
              }
            >
              Close
            </Button>
            {!isViewMode && (
              <Button
                onClick={handleSubmitResident}
                variant="contained"
                sx={formBtnSx}
              >
                Submit
              </Button>
            )}
          </Box>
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

          {editingId && (
            <TextField fullWidth required multiline minRows={2} label="Reason for Update"
              value={updateReason} onChange={(event) => setUpdateReason(event.target.value)}
              sx={{ mb: 3, textAlign: "left" }} />
          )}
          <Box sx={{ display: "flex", gap: 2, justifyContent: "center" }}>
            <Button
              onClick={handleConfirmSave}
              variant="contained"
              disabled={loading || (editingId && !updateReason.trim())}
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
                textTransform: "none",
                borderRadius: 2,
                fontWeight: 600,
                color: "#64748b",
                borderColor: "#cbd5e1",
                px: 3,
                "&:hover": { borderColor: "#94a3b8", bgcolor: "#f8fafc" },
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
                width: 38,
                height: 38,
                borderRadius: 2,
                bgcolor: "#f8fafc",
                border: "1px solid #f1f5f9",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#9F423C",
                flexShrink: 0,
              }}
            >
              {dataAction === "import" ? (
                <FileUploadOutlinedIcon sx={{ fontSize: 21 }} />
              ) : (
                <FileDownloadOutlinedIcon sx={{ fontSize: 21 }} />
              )}
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: "1.15rem", color: "#111" }}>
                {dataAction === "import" ? "Import Resident Data" : "Export Resident Data"}
              </Typography>
              <Typography variant="body2" sx={{ color: "#666", fontSize: "0.85rem", mt: 0.2 }}>
                {dataAction === "import"
                    ? "Fill in the resident spreadsheet, then review the entries before importing."
                  : "Select the fields to include in the RBI spreadsheet."}
              </Typography>
            </Box>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ p: 3, "&.MuiDialogContent-root": { pt: 2.5 }, maxHeight: "55vh", overflowY: "auto" }}>
          {dataAction === "export" && <>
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

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mb: 1.5 }}>
            <Button variant={selectedFields.length === DASHBOARD_EXPORT_FIELDS.length && DASHBOARD_EXPORT_FIELDS.every((key) => selectedFields.includes(key)) ? "contained" : "outlined"}
              onClick={() => setSelectedFields(DASHBOARD_EXPORT_FIELDS)}
              sx={{ textTransform: "none", color: selectedFields.length === DASHBOARD_EXPORT_FIELDS.length && DASHBOARD_EXPORT_FIELDS.every((key) => selectedFields.includes(key)) ? "#fff" : "#9F423C", bgcolor: selectedFields.length === DASHBOARD_EXPORT_FIELDS.length && DASHBOARD_EXPORT_FIELDS.every((key) => selectedFields.includes(key)) ? "#9F423C" : "transparent", borderColor: "#9F423C", "&:hover": { bgcolor: "#803430", color: "#fff" } }}>
              Dashboard Fields
            </Button>
            <Button variant={selectedFields.length === IMPORT_EXPORT_FIELDS.length && IMPORT_EXPORT_FIELDS.every((key) => selectedFields.includes(key)) ? "contained" : "outlined"}
              onClick={() => setSelectedFields(IMPORT_EXPORT_FIELDS)}
              sx={{ textTransform: "none", color: selectedFields.length === IMPORT_EXPORT_FIELDS.length && IMPORT_EXPORT_FIELDS.every((key) => selectedFields.includes(key)) ? "#fff" : "#9F423C", bgcolor: selectedFields.length === IMPORT_EXPORT_FIELDS.length && IMPORT_EXPORT_FIELDS.every((key) => selectedFields.includes(key)) ? "#9F423C" : "transparent", borderColor: "#9F423C", "&:hover": { bgcolor: "#803430", color: "#fff" } }}>
              For Import
            </Button>
          </Stack>
          <Typography variant="body2" sx={{ color: "#64748b", mb: 1.5 }}>
            Dashboard Fields match the resident table. For Import includes the required resident and household columns.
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
          </>}

          {dataAction === "import" && (
            <Stack spacing={2}>
              <Box
                sx={{
                  p: 2,
                  borderRadius: 2,
                  bgcolor: "#f8fafc",
                  border: "1px solid #cbd5e1",
                }}
              >
                <Typography
                  sx={{
                    fontSize: "0.84rem",
                    fontWeight: 800,
                    color: "#000000",
                    mb: 0.5,
                  }}
                >
                  Household Grouping Instructions
                </Typography>
                <Typography
                  sx={{
                    fontSize: "0.9rem",
                    color: "#1e293b",
                    fontWeight: 500,
                    lineHeight: 1.6,
                  }}
                >
                  To link households, give members the same group number. Mark one head, choose housing tenure, and enter each member&apos;s relationship. Review the groups before saving.
                </Typography>
              </Box>

              <Box
                sx={{
                  p: 1.75,
                  borderRadius: 2,
                  bgcolor: "#ffffff",
                  border: "1px solid #e2e8f0",
                  display: "flex",
                  flexDirection: { xs: "column", sm: "row" },
                  alignItems: { xs: "stretch", sm: "center" },
                  justifyContent: "space-between",
                  gap: 1.5,
                }}
              >
                <Box>
                  <Typography sx={{ fontSize: "0.86rem", fontWeight: 700, color: "#000000" }}>
                    Resident Import Template
                  </Typography>
                  <Typography sx={{ fontSize: "0.8rem", color: "#475569", mt: 0.2 }}>
                    CSV or XLSX only. Fill the <strong>Residents</strong> sheet.
                  </Typography>
                </Box>
                <Button
                  variant="contained"
                  startIcon={<FileDownloadOutlinedIcon />}
                  onClick={downloadImportTemplate}
                  sx={{
                    bgcolor: "#9F423C",
                    color: "#ffffff",
                    "&:hover": { bgcolor: "#803430" },
                    textTransform: "none",
                    fontWeight: 600,
                    borderRadius: 2,
                    px: 2.25,
                    py: 0.85,
                    boxShadow: "none",
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  Download XLSX Template
                </Button>
              </Box>
            </Stack>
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
            {dataAction === "export" ? `${selectedFields.length} of ${RESIDENT_FIELD_OPTIONS.length} fields selected` : "Required fields are checked during preview"}
          </Typography>
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button
              onClick={closeActionDialog}
              variant="outlined"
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
            {dataAction === "import" ? (
              <Button
                component="label"
                variant="contained"
                disabled={loading}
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
                {loading ? "Reading..." : "Choose File"}
                <input
                  type="file"
                  accept=".csv,.xlsx"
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
                Export Spreadsheet
              </Button>
            )}
          </Box>
        </DialogActions>
      </Dialog>

      {/* ===== Archive Confirmation Dialog ===== */}
      <Dialog
        open={openArchiveConfirm}
        onClose={() => {
          if (!loading) {
            setOpenArchiveConfirm(false);
            setArchiveReason("");
            setArchiveReasonError("");
          }
        }}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, p: 2 } }}
      >
        <DialogTitle sx={{ textAlign: "center", pb: 1 }}>
          <Typography variant="h6" component="div" sx={{ fontWeight: 800, color: "#000" }}>
            ARCHIVE RESIDENT
          </Typography>
        </DialogTitle>
        <DialogContent sx={{ textAlign: "center", pt: 1, pb: 2 }}>
          <Typography sx={{ color: "#555", mb: 2 }}>
            Are you sure you want to archive{" "}
            <Typography
              component="span"
              sx={{ fontWeight: "bold", color: "#333" }}
            >
              this resident
            </Typography>
            ?
          </Typography>
          <TextField
            label="Reason for Archiving (Required)"
            placeholder="Enter the reason for archiving this resident..."
            fullWidth
            required
            multiline
            rows={3}
            value={archiveReason}
            onChange={(e) => {
              setArchiveReason(e.target.value);
              if (archiveReasonError) setArchiveReasonError("");
            }}
            error={Boolean(archiveReasonError)}
            helperText={archiveReasonError || "This reason will be saved in the Archived Records."}
            sx={{ textAlign: "left" }}
          />
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", gap: 2, pb: 2 }}>
          <Button
            variant="outlined"
            onClick={() => {
              if (!loading) {
                setOpenArchiveConfirm(false);
                setArchiveReason("");
                setArchiveReasonError("");
              }
            }}
            disabled={loading}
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
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleConfirmArchive}
            disabled={loading || !archiveReason.trim()}
            sx={{ borderRadius: 2, px: 4, bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" } }}
          >
            {loading ? <CircularProgress size={24} sx={{ color: "#fff" }} /> : "Archive"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* CSV Import Preview Modal */}
      <Dialog
        open={Boolean(importPreview) && !confirmGroupedImport && !importEdit}
        onClose={() => { setImportPreview(null); setPreviewViewList(null); }}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            width: "min(720px, calc(100% - 32px))",
            maxWidth: 720,
            boxShadow: "0 12px 40px rgba(0, 0, 0, 0.14)",
            overflow: "hidden",
          },
        }}
      >
        <DialogTitle
          sx={{
            p: 2.5,
            pb: 2,
            borderBottom: "1px solid #f0f0f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: 2,
                bgcolor: "#f8fafc",
                border: "1px solid #f1f5f9",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#9F423C",
                flexShrink: 0,
              }}
            >
              <FileUploadOutlinedIcon sx={{ fontSize: 21 }} />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: "1.15rem", color: "#000000", lineHeight: 1.25 }}>
                Resident Import Preview
              </Typography>
              <Typography variant="body2" sx={{ color: "#64748b", fontSize: "0.83rem", mt: 0.2 }}>
                Review detected records and proposed households before confirming.
              </Typography>
            </Box>
          </Box>
          <IconButton
            size="small"
            onClick={() => { setImportPreview(null); setPreviewViewList(null); }}
            sx={{ color: "#64748b" }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>

        <DialogContent
          sx={{
            p: 3,
            "&.MuiDialogContent-root": { pt: 2.5 },
            maxHeight: "65vh",
            overflowY: "auto",
          }}
        >
          {importPreview && (
            <Box>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
                  gap: 1.5,
                  mb: 2,
                }}
              >
                <Paper
                  elevation={0}
                  sx={{
                    p: 1.4,
                    bgcolor: "#ecfdf5",
                    borderRadius: 2,
                    border: previewViewList === "new" ? "2px solid #059669" : "1px solid #a7f3d0",
                    textAlign: "center",
                  }}
                >
                  <Typography sx={{ fontSize: "1.25rem", fontWeight: 800, color: "#059669", lineHeight: 1.15 }}>
                    {importPreview.newRecords.length}
                  </Typography>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: "#047857", mt: 0.2 }}>
                    Ready to Add
                  </Typography>
                  <Button
                    size="small"
                    onClick={() => setPreviewViewList(previewViewList === "new" ? null : "new")}
                    disabled={importPreview.newRecords.length === 0}
                    sx={{
                      mt: 0.6,
                      textTransform: "none",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      color: "#047857",
                      bgcolor: "#d1fae5",
                      borderRadius: 1.5,
                      minWidth: 0,
                      px: 1.75,
                      py: 0.25,
                      "&:hover": { bgcolor: "#a7f3d0" },
                    }}
                  >
                    {previewViewList === "new" ? "Hide" : "View"}
                  </Button>
                </Paper>
                <Paper
                  elevation={0}
                  sx={{
                    p: 1.4,
                    bgcolor: "#fefce8",
                    borderRadius: 2,
                    border: previewViewList === "existing" ? "2px solid #ca8a04" : "1px solid #fde047",
                    textAlign: "center",
                  }}
                >
                  <Typography sx={{ fontSize: "1.25rem", fontWeight: 800, color: "#ca8a04", lineHeight: 1.15 }}>
                    {importPreview.existingRecords.length}
                  </Typography>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: "#a16207", mt: 0.2 }}>
                    Possible Duplicates
                  </Typography>
                  <Button
                    size="small"
                    onClick={() => setPreviewViewList(previewViewList === "existing" ? null : "existing")}
                    disabled={importPreview.existingRecords.length === 0}
                    sx={{
                      mt: 0.6,
                      textTransform: "none",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      color: "#92400e",
                      bgcolor: "#fef08a",
                      borderRadius: 1.5,
                      minWidth: 0,
                      px: 1.75,
                      py: 0.25,
                      "&:hover": { bgcolor: "#fde047" },
                    }}
                  >
                    {previewViewList === "existing" ? "Hide" : "View"}
                  </Button>
                </Paper>
                <Paper
                  elevation={0}
                  sx={{
                    p: 1.4,
                    bgcolor: "#fef2f2",
                    borderRadius: 2,
                    border: previewViewList === "invalid" ? "2px solid #dc2626" : "1px solid #fecaca",
                    textAlign: "center",
                  }}
                >
                  <Typography sx={{ fontSize: "1.25rem", fontWeight: 800, color: "#dc2626", lineHeight: 1.15 }}>
                    {importPreview.invalidRecords.length}
                  </Typography>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: "#b91c1c", mt: 0.2 }}>
                    Needs Correction
                  </Typography>
                  <Button
                    size="small"
                    onClick={() => setPreviewViewList(previewViewList === "invalid" ? null : "invalid")}
                    disabled={importPreview.invalidRecords.length === 0}
                    sx={{
                      mt: 0.6,
                      textTransform: "none",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      color: "#991b1b",
                      bgcolor: "#fecaca",
                      borderRadius: 1.5,
                      minWidth: 0,
                      px: 1.75,
                      py: 0.25,
                      "&:hover": { bgcolor: "#fca5a5" },
                    }}
                  >
                    {previewViewList === "invalid" ? "Hide" : "View"}
                  </Button>
                </Paper>
              </Box>

              {previewViewList && (
                <Box
                  sx={{
                    maxHeight: 320,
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
                    {previewViewList === "new" && "Ready to Add:"}
                    {previewViewList === "existing" && "Possible Duplicates:"}
                    {previewViewList === "invalid" && "Rows Needing Correction:"}
                  </Typography>
                  {previewViewList === "new" &&
                    importPreview.newRecords.map((item, idx) => (
                      <Box key={`new-${idx}`} sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.5, py: 1,
                        borderBottom: idx < importPreview.newRecords.length - 1 ? "1px solid #e2e8f0" : "none" }}>
                        <Box>
                          <Typography sx={{ fontWeight: 700, color: "#047857", fontSize: "0.88rem" }}>
                            Row {item.rowNumber} - {item.payload.first_name} {item.payload.last_name}
                          </Typography>
                          <Typography variant="body2" sx={{ color: "#475569" }}>
                            {item.payload.house_block_lot_no} {item.payload.street_purok_sitio_subd}{importPreview.grouped ? ` · Group ${item.payload.household_group}` : ""}
                          </Typography>
                        </Box>
                        <Button size="small" variant="outlined" onClick={() => { setImportEdit({ ...item, payload: { ...item.payload } }); setImportEditError(""); }}
                          sx={{ color: "#9F423C", borderColor: "#9F423C", textTransform: "none", flexShrink: 0, minWidth: 88, minHeight: 44,
                            "&:hover": { borderColor: "#803430", bgcolor: "#F9F3F3" } }}>Update</Button>
                      </Box>
                    ))}
                  {previewViewList === "existing" &&
                    importPreview.existingRecords.map((item, idx) => (
                      <Box key={`exist-${idx}`} sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.5, py: 1,
                        borderBottom: idx < importPreview.existingRecords.length - 1 ? "1px solid #e2e8f0" : "none" }}>
                        <Box>
                          <Typography sx={{ fontWeight: 700, color: "#a16207", fontSize: "0.88rem" }}>
                            Row {item.rowNumber} - {item.payload.first_name} {item.payload.last_name}
                          </Typography>
                          <Typography variant="body2" sx={{ color: "#475569" }}>
                            Same name and birth date {item.existingId ? "as a resident already in the system" : "as another row in this upload"}.
                          </Typography>
                        </Box>
                        <Button size="small" variant="outlined" onClick={() => { setImportEdit({ ...item, payload: { ...item.payload } }); setImportEditError(""); }}
                          sx={{ color: "#9F423C", borderColor: "#9F423C", textTransform: "none", flexShrink: 0, minWidth: 88, minHeight: 44,
                            "&:hover": { borderColor: "#803430", bgcolor: "#F9F3F3" } }}>Update</Button>
                      </Box>
                    ))}
                  {previewViewList === "invalid" &&
                    importPreview.invalidRecords.map((item, idx) => (
                      <Box
                        key={`inv-${idx}`}
                        sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.5, py: 1, borderBottom: idx < importPreview.invalidRecords.length - 1 ? "1px solid #e2e8f0" : "none" }}
                      >
                        <Typography sx={{ fontSize: "0.78rem", color: "#991b1b" }}>
                          Row {item.rowNumber} · {item.payload.first_name || "No first name"} {item.payload.last_name || ""}: {item.reason}
                        </Typography>
                        <Button size="small" variant="contained" onClick={() => { setImportEdit({ ...item, payload: { ...item.payload } }); setImportEditError(""); }}
                          sx={{ bgcolor: "#9F423C", color: "#fff", textTransform: "none", flexShrink: 0, minHeight: 44, px: 2, "&:hover": { bgcolor: "#803430" } }}>Update</Button>
                      </Box>
                    ))}
                </Box>
              )}

              {importPreview.invalidRecords.length > 0 && (
                <Alert
                  severity="error"
                  sx={{ mb: 1.5, borderRadius: 2, fontSize: "0.85rem" }}
                >
                  <strong>{importPreview.invalidRecords.length}</strong>{" "}
                  row(s) need correction. Update them here before importing.
                </Alert>
              )}

              {importPreview.existingRecords.length > 0 && (
                <Alert
                  severity="warning"
                  sx={{ mb: 1.5, borderRadius: 2, fontSize: "0.85rem" }}
                >
                  <strong>{importPreview.existingRecords.length}</strong>{" "}
                  {importPreview.grouped
                    ? "possible duplicate row(s) will be skipped. Only Ready to Add residents will be saved and linked to households. Use Update if a row was marked duplicate by mistake."
                    : "possible duplicate row(s). Use Update only to correct a mistaken row; true duplicates will be skipped. Existing residents are never changed."}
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
              {importPreview.grouped ? (
                <Box sx={{ mt: 2 }}>
                  <Typography sx={{ fontWeight: 800, fontSize: "0.98rem", color: "#000000", mb: 0.5 }}>
                    Proposed Households ({householdReview.length})
                  </Typography>
                  <Typography variant="body2" sx={{ color: "#64748b", fontSize: "0.82rem", mb: 1.5 }}>
                    Group labels apply only to this upload. Official Household numbers are assigned after confirmation.
                  </Typography>
                  <Stack spacing={1.1} sx={{ maxHeight: 280, overflowY: "auto", pr: 0.5 }}>
                    {householdReview.map((group) => (
                      <Box
                        key={group.code}
                        sx={{
                          border: "1px solid #ead8d6",
                          borderRadius: 2,
                          px: 1.75,
                          py: 1.15,
                          bgcolor: "#fbf7f6",
                        }}
                      >
                        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1.5 }}>
                          <Box>
                            <Typography sx={{ fontWeight: 700, fontSize: "0.9rem", color: "#9F423C" }}>
                              Group {group.code} • {group.head ? `${group.head.payload.first_name} ${group.head.payload.last_name}` : "No head assigned"}
                            </Typography>
                            <Typography sx={{ fontSize: "0.76rem", color: "#64748b", fontWeight: 500 }}>
                              {group.rows.length} {group.rows.length === 1 ? "resident" : "residents"} in this household
                            </Typography>
                          </Box>
                          <Button
                            size="small"
                            variant="outlined"
                            aria-expanded={viewedImportGroup === group.code}
                            onClick={() => setViewedImportGroup((current) => (current === group.code ? null : group.code))}
                            sx={{
                              color: "#9F423C",
                              borderColor: "#d9b8b5",
                              bgcolor: "#ffffff",
                              borderRadius: 1.75,
                              minWidth: 74,
                              py: 0.45,
                              fontWeight: 600,
                              textTransform: "none",
                              flexShrink: 0,
                              "&:hover": { borderColor: "#9F423C", bgcolor: "#fff5f4" },
                            }}
                          >
                            {viewedImportGroup === group.code ? "Hide" : "View"}
                          </Button>
                        </Box>
                        <Collapse in={viewedImportGroup === group.code} sx={{ maxHeight: 280, overflowY: "auto" }}>
                          <Box sx={{ mt: 1.1, pt: 1, borderTop: "1px solid #ead8d6" }}>
                            {group.issue && <Alert severity="error" sx={{ mb: 1, borderRadius: 1.5 }}>{group.issue}</Alert>}
                            {group.matchingAddress && <Alert severity="warning" sx={{ mb: 1, borderRadius: 1.5 }}>A household already uses this address. Confirm this is a separate household before importing.</Alert>}
                            {group.sharedAddress && <Alert severity="info" sx={{ mb: 1, borderRadius: 1.5 }}>Another proposed household uses the same address. Check that these groups are separate.</Alert>}
                            {group.rows.map((item, rowIdx) => (
                              <Box
                                key={item.rowNumber}
                                sx={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: 1.25,
                                  borderTop: rowIdx > 0 ? "1px solid #efe3e1" : "none",
                                  py: 0.75,
                                }}
                              >
                                <Typography variant="body2" sx={{ fontSize: "0.83rem", color: "#1e293b", overflowWrap: "anywhere" }}>
                                  <strong>Row {item.rowNumber}:</strong> {item.payload.first_name} {item.payload.last_name} ({item.payload.is_head ? "Head" : item.payload.relationship_to_head}) — {item.payload.house_block_lot_no} {item.payload.street_purok_sitio_subd}
                                </Typography>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  onClick={() => { setImportEdit({ ...item, payload: { ...item.payload } }); setImportEditError(""); }}
                                  sx={{
                                    color: "#9F423C",
                                    borderColor: "#9F423C",
                                    borderRadius: 1.5,
                                    minWidth: 72,
                                    py: 0.35,
                                    fontWeight: 600,
                                    textTransform: "none",
                                    flexShrink: 0,
                                    "&:hover": { borderColor: "#803430", bgcolor: "#fff" },
                                  }}
                                >
                                  Update
                                </Button>
                              </Box>
                            ))}
                          </Box>
                        </Collapse>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              ) : (
                <Typography sx={{ fontSize: "0.82rem", color: "#475569", mt: 1 }}>
                  This file has no group column. Residents will be imported without household links.
                </Typography>
              )}
              {importPreview.grouped && (importPreview.invalidRecords.length > 0 || householdReview.some((group) => group.issue)) && (
                <Typography variant="body2" sx={{ color: "#9F423C", mt: 2, fontWeight: 600 }}>
                  Review and Confirm becomes available after every row needing correction is updated and each proposed household has one head with matching member addresses. Possible duplicates will be skipped.
                </Typography>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions
          sx={{ px: 3, py: 2, borderTop: "1px solid #f0f0f0", justifyContent: "space-between" }}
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
              "&:hover": { borderColor: "#94a3b8", bgcolor: "#f8fafc" },
            }}
          >
            Cancel
          </Button>
          <Stack direction="row" spacing={1.5}>
            {importPreview?.newRecords.length > 0 && (
              <Button
                onClick={() => { setImportConfirmError(""); setConfirmGroupedImport(true); }}
                disabled={importPreview.grouped && (importPreview.invalidRecords.length > 0 || householdReview.some((group) => group.issue))}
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
                Review and Confirm
              </Button>
            )}
          </Stack>
        </DialogActions>
      </Dialog>

      <Dialog
        open={confirmGroupedImport}
        onClose={() => {
          if (!importProgress) {
            setConfirmGroupedImport(false);
            setImportPassword("");
            setShowImportPassword(false);
            setImportConfirmError("");
          }
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            width: "min(560px, calc(100% - 32px))",
            maxWidth: 560,
            boxShadow: "0 12px 40px rgba(0, 0, 0, 0.14)",
            overflow: "hidden",
          },
        }}
      >
        <DialogTitle
          sx={{
            p: 2.5,
            pb: 2,
            borderBottom: "1px solid #f0f0f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: 2,
                bgcolor: "#f8fafc",
                border: "1px solid #f1f5f9",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#9F423C",
                flexShrink: 0,
              }}
            >
              <FileUploadOutlinedIcon sx={{ fontSize: 21 }} />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: "1.15rem", color: "#000000", lineHeight: 1.25 }}>
                Confirm Resident Import
              </Typography>
              <Typography variant="body2" sx={{ color: "#64748b", fontSize: "0.82rem", mt: 0.2 }}>
                Duplicates are automatically skipped • Cancel returns to preview.
              </Typography>
            </Box>
          </Box>
          <IconButton
            size="small"
            disabled={Boolean(importProgress)}
            onClick={() => {
              if (!importProgress) {
                setConfirmGroupedImport(false);
                setImportPassword("");
                setShowImportPassword(false);
                setImportConfirmError("");
              }
            }}
            sx={{ color: "#64748b" }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ p: 3, "&.MuiDialogContent-root": { pt: 2.75 } }}>
          <Stack spacing={1.85}>
            {/* Summary Stat Tiles */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: importPreview?.grouped
                  ? { xs: "1fr", sm: "repeat(3, 1fr)" }
                  : { xs: "1fr", sm: "repeat(2, 1fr)" },
                gap: 1.25,
              }}
            >
              <Paper
                elevation={0}
                sx={{
                  py: 1.2,
                  px: 1.25,
                  bgcolor: "#ecfdf5",
                  border: "1px solid #a7f3d0",
                  borderRadius: 2,
                  textAlign: "center",
                }}
              >
                <Typography sx={{ fontSize: "1.25rem", fontWeight: 800, color: "#059669", lineHeight: 1.15 }}>
                  {importPreview?.newRecords.length || 0}
                </Typography>
                <Typography sx={{ fontSize: "0.74rem", fontWeight: 700, color: "#047857", mt: 0.2 }}>
                  Residents to Add
                </Typography>
              </Paper>

              {importPreview?.grouped && (
                <Paper
                  elevation={0}
                  sx={{
                    py: 1.2,
                    px: 1.25,
                    bgcolor: "#eff6ff",
                    border: "1px solid #bfdbfe",
                    borderRadius: 2,
                    textAlign: "center",
                  }}
                >
                  <Typography sx={{ fontSize: "1.25rem", fontWeight: 800, color: "#1d4ed8", lineHeight: 1.15 }}>
                    {householdReview.length}
                  </Typography>
                  <Typography sx={{ fontSize: "0.74rem", fontWeight: 700, color: "#1e40af", mt: 0.2 }}>
                    Households to Create
                  </Typography>
                </Paper>
              )}

              <Paper
                elevation={0}
                sx={{
                  py: 1.2,
                  px: 1.25,
                  bgcolor: (importPreview?.existingRecords.length || 0) > 0 ? "#fefce8" : "#f8fafc",
                  border:
                    (importPreview?.existingRecords.length || 0) > 0
                      ? "1px solid #fde047"
                      : "1px solid #e2e8f0",
                  borderRadius: 2,
                  textAlign: "center",
                }}
              >
                <Typography
                  sx={{
                    fontSize: "1.25rem",
                    fontWeight: 800,
                    color: (importPreview?.existingRecords.length || 0) > 0 ? "#ca8a04" : "#475569",
                    lineHeight: 1.15,
                  }}
                >
                  {importPreview?.existingRecords.length || 0}
                </Typography>
                <Typography
                  sx={{
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    color: (importPreview?.existingRecords.length || 0) > 0 ? "#a16207" : "#64748b",
                    mt: 0.2,
                  }}
                >
                  Duplicates Skipped
                </Typography>
              </Paper>
            </Box>

            {importPreview?.grouped && householdReview.some((group) => group.matchingAddress || group.sharedAddress) && (
              <Alert severity="warning" sx={{ borderRadius: 2, py: 0.6 }}>
                Some households share an address. Confirm that each group represents a separate household.
              </Alert>
            )}

            {importConfirmError && (
              <Alert severity="error" sx={{ borderRadius: 2 }}>
                {importConfirmError}
              </Alert>
            )}

            {/* Reason / Source Field */}
            <Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", mb: 0.6 }}>
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#000000" }}>
                  Reason or Source of Records <Box component="span" sx={{ color: "#dc2626" }}>*</Box>
                </Typography>
                <Typography sx={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 600 }}>
                  {importReason.trim().length} / 500
                </Typography>
              </Box>
              <TextField
                fullWidth
                required
                placeholder="Example: Barangay profiling records, December 2026."
                multiline
                minRows={2}
                maxRows={4}
                value={importReason}
                onChange={(event) => setImportReason(event.target.value)}
                inputProps={{ maxLength: 500 }}
                helperText={
                  importReason.trim().length > 0 && importReason.trim().length < 10
                    ? "Please enter at least 10 characters describing the reason or source."
                    : "At least 10 characters required • Recorded in Audit Trails."
                }
                sx={{
                  "& .MuiOutlinedInput-root": {
                    borderRadius: 2,
                    bgcolor: "#fff",
                    "&.Mui-focused fieldset": { borderColor: "#9F423C" },
                  },
                  "& .MuiFormHelperText-root": {
                    mx: 0.5,
                    color:
                      importReason.trim().length > 0 && importReason.trim().length < 10
                        ? "#9F423C"
                        : "#64748b",
                  },
                }}
              />
            </Box>

            {/* Password Confirmation Field */}
            <Box>
              <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#000000", mb: 0.6 }}>
                Your Current Password <Box component="span" sx={{ color: "#dc2626" }}>*</Box>
              </Typography>
              <TextField
                fullWidth
                required
                size="small"
                placeholder="Enter your Super Admin password to authorize"
                type={showImportPassword ? "text" : "password"}
                autoComplete="current-password"
                value={importPassword}
                onChange={(event) => setImportPassword(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !importProgress &&
                    importReason.trim().length >= 10 &&
                    importPassword
                  ) {
                    executeCsvImport();
                  }
                }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <LockOutlinedIcon sx={{ fontSize: 18, color: "#94a3b8" }} />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        edge="end"
                        onClick={() => setShowImportPassword((prev) => !prev)}
                        tabIndex={-1}
                        sx={{ color: "#64748b" }}
                      >
                        {showImportPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    borderRadius: 2,
                    minHeight: 44,
                    bgcolor: "#fff",
                    "&.Mui-focused fieldset": { borderColor: "#9F423C" },
                  },
                }}
              />
            </Box>
          </Stack>
        </DialogContent>

        <DialogActions
          sx={{
            px: 3,
            py: 2,
            borderTop: "1px solid #f0f0f0",
            justifyContent: "space-between",
          }}
        >
          <Button
            onClick={() => {
              setConfirmGroupedImport(false);
              setImportPassword("");
              setShowImportPassword(false);
              setImportConfirmError("");
            }}
            disabled={Boolean(importProgress)}
            variant="outlined"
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
            onClick={executeCsvImport}
            disabled={Boolean(importProgress) || importReason.trim().length < 10 || !importPassword}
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
            Confirm Import
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(importEdit)} onClose={() => setImportEdit(null)} maxWidth="md" fullWidth
        PaperProps={{ sx: { borderRadius: 3, border: "1px solid #EDD9D9" } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Update Resident Details - Row {importEdit?.rowNumber}</DialogTitle>
        <DialogContent dividers sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2, pt: 2 }}>
          {importEditError && <Alert severity="error" sx={{ gridColumn: "1 / -1" }}>{importEditError}</Alert>}
          {[
            ["first_name", "First Name"], ["last_name", "Last Name"], ["middle_name", "Middle Name (Optional)"],
            ["birth_date", "Birth Date"], ["house_block_lot_no", "House/Block/Lot No."],
            ["street_purok_sitio_subd", "Street/Purok/Sitio"],
            ...(importPreview?.grouped ? [["household_group", "Household Group Code"], ["relationship_to_head", "Relationship to Head (Members)"]] : []),
          ].map(([key, label]) => key === "household_group" ? (
            <Autocomplete key={key} freeSolo options={importGroupSuggestions}
              value={importEdit?.payload.household_group || ""}
              onInputChange={(_, value) => setImportEdit((previous) => previous ? ({ ...previous, payload: { ...previous.payload, household_group: value } }) : previous)}
              onChange={(_, value) => setImportEdit((previous) => previous ? ({ ...previous, payload: { ...previous.payload, household_group: value || "" } }) : previous)}
              renderInput={(params) => <TextField {...params} fullWidth size="small" label={label} helperText="Choose a group from this file or enter a new one." />}
            />
          ) : <TextField key={key} fullWidth size="small" label={label}
            type={key === "birth_date" ? "date" : "text"} InputLabelProps={key === "birth_date" ? { shrink: true } : undefined}
            value={importEdit?.payload[key] || ""}
            onChange={(event) => setImportEdit((previous) => ({ ...previous, payload: { ...previous.payload, [key]: event.target.value } }))} />)}
          {[
            ["gender", "Gender", ["Male", "Female"]],
            ["civil_status", "Civil Status", IMPORT_CIVIL_STATUS],
            ["employment_status", "Employment Status", IMPORT_EMPLOYMENT],
            ["educational_attainment", "Educational Attainment", IMPORT_EDUCATION],
            ["sector", "Sector", ["N/A", "Senior Citizen", "PWD", "Single Parent"]],
            ...(importPreview?.grouped ? [["tenure_type", "Housing Tenure (Head)", ["Owned", "Rent"]]] : []),
          ].map(([key, label, options]) => <TextField key={key} select fullWidth size="small" label={label}
            value={options.includes(importEdit?.payload[key]) ? importEdit.payload[key] : ""}
            onChange={(event) => setImportEdit((previous) => ({ ...previous, payload: { ...previous.payload, [key]: event.target.value } }))}>
            <MenuItem value="" disabled>Choose {label}</MenuItem>
            {options.map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
          </TextField>)}
          {importPreview?.grouped && <FormControlLabel label="Head of the Family" control={<Checkbox
            checked={Boolean(importEdit?.payload.is_head)}
            onChange={(event) => setImportEdit((previous) => ({ ...previous, payload: { ...previous.payload, is_head: event.target.checked } }))} />} />}
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button
            onClick={() => setImportEdit(null)}
            variant="outlined"
            sx={{
              textTransform: "none",
              borderRadius: 2,
              fontWeight: 600,
              color: "#64748b",
              borderColor: "#cbd5e1",
              minHeight: 44,
              px: 2.5,
              "&:hover": { borderColor: "#94a3b8", bgcolor: "#f8fafc" },
            }}
          >
            Cancel
          </Button>
          <Button onClick={saveImportCorrection} variant="contained" sx={{ textTransform: "none", borderRadius: 2, fontWeight: 600, boxShadow: "none", bgcolor: "#9F423C", minHeight: 44, px: 3, "&:hover": { bgcolor: "#803430" } }}>Update Row</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(exportProgress)} maxWidth="xs" fullWidth>
        <DialogTitle>Preparing resident spreadsheet</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>
            Preparing {exportProgress?.current || 0} of {exportProgress?.total || 0} records…
          </Typography>
          <LinearProgress variant="determinate" value={exportProgress?.total ? Math.round((exportProgress.current / exportProgress.total) * 100) : 0} />
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(exportReport)} onClose={() => setExportReport(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Spreadsheet export complete</DialogTitle>
        <DialogContent>
          <Alert severity="success">{exportReport?.count} resident records were exported successfully.</Alert>
          <Typography sx={{ mt: 2, overflowWrap: "anywhere" }}>File: {exportReport?.filename}</Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => setExportReport(null)}
            variant="outlined"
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
            Close
          </Button>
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
          Importing Residents...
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
          Saving {importProgress?.total} reviewed resident(s). Please wait for the result.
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
          ✓ Resident Import Result
        </DialogTitle>
        <DialogContent>
          {importReport && (
            <Box sx={{ mt: 1 }}>
              {importReport.households > 0 && (
                <Alert severity="success" sx={{ mb: 2 }}>
                  {importReport.households} households created and members linked.
                </Alert>
              )}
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
                    Residents Added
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
                    {importReport.failed.length}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "#b91c1c",
                    }}
                  >
                    Failed
                  </Typography>
                </Paper>
              </Stack>

              <Typography sx={{ mb: 1.5, color: "#475569" }}>
                Successful: {importReport.created + importReport.updated} · Skipped: {importReport.skipped.length} · Errors: {importReport.failed.length}
              </Typography>
              {importReport.skipped.length > 0 ||
              importReport.failed.length > 0 ? (
                <details>
                  <summary style={{ cursor: "pointer", fontWeight: 600, marginBottom: 8 }}>
                    View all {importReport.skipped.length + importReport.failed.length} skipped and failed rows
                  </summary>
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
                    Row details ({importReport.skipped.length} skipped, {importReport.failed.length} failed):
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
                </details>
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

      {/* Floating Notification Toast */}
      <Snackbar
        open={Boolean(successMsg)}
        autoHideDuration={4000}
        onClose={() => setSuccessMsg("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert severity="success" variant="filled" onClose={() => setSuccessMsg("")}>
          {successMsg}
        </Alert>
      </Snackbar>
      <Snackbar
        open={Boolean(errorMsg && !openDialog && !openConfirm && !openArchiveConfirm)}
        autoHideDuration={4500}
        onClose={() => setErrorMsg("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert severity="error" variant="filled" onClose={() => setErrorMsg("")}>
          {errorMsg}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default SuperAdminResident;
