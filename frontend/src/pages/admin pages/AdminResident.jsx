import React, { useState, useEffect } from "react";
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
  Alert,
  DialogTitle,
  DialogActions,
  FormGroup,
  FormControlLabel,
  Checkbox,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import ArchiveIcon from "@mui/icons-material/Archive";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import API from "../../api/axiosConfig";
import FilterPanel from "../../components/FilterPanel";

const RESIDENT_FIELD_OPTIONS = [
  { key: "resident_no", label: "Resident No." },
  { key: "first_name", label: "First Name" },
  { key: "middle_name", label: "Middle Name" },
  { key: "suffix", label: "Suffix" },
  { key: "last_name", label: "Last Name" },
  { key: "house_block_lot_no", label: "House/Block/Lot No." },
  { key: "street_purok_sitio_subd", label: "St/Purok/Sitio/Subd" },
  { key: "barangay", label: "Barangay" },
  { key: "city_municipality", label: "City/Municipality" },
  { key: "address", label: "Address" },
  { key: "gender", label: "Gender" },
  { key: "birth_date", label: "Birth Date" },
  { key: "civil_status", label: "Civil Status" },
  { key: "employment_status", label: "Employment Status" },
  { key: "contact_no", label: "Contact No." },
  { key: "life_status", label: "Life Status" },
  { key: "sector", label: "Sector" },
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

const primaryBtnSx = {
  backgroundColor: "#9F423C",
  color: "white",
  fontWeight: "bold",
  fontSize: "1rem",
  py: 1.5,
  mt: 2,
  borderRadius: 2,
  textTransform: "uppercase",
  letterSpacing: 1,
  "&:hover": {
    backgroundColor: "#803430",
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
  const [showFilters, setShowFilters] = useState(false);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingResident, setEditingResident] = useState(null);
  const [errors, setErrors] = useState({});
  const [openDataDialog, setOpenDataDialog] = useState(false);
  const [dataAction, setDataAction] = useState("export");
  const [selectedFields, setSelectedFields] = useState(
    RESIDENT_FIELD_OPTIONS.map((field) => field.key),
  );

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
    reasonOfUpdate: "",
  });

  const [filters, setFilters] = useState({
    gender: [],
    civilStatus: [],
    age: [],
    lifeStatus: [],
    sector: [],
    employmentStatus: [],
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

  const exportSelectedFields = () => {
    if (selectedFieldDefs.length === 0) {
      setErrorMsg("Select at least one field before exporting.");
      return;
    }

    const rows = filteredResidents;
    if (rows.length === 0) {
      setErrorMsg("No resident records available for export.");
      return;
    }

    const headerRow = selectedFieldDefs.map((field) => field.label).join(",");
    const bodyRows = rows.map((resident) =>
      selectedFieldDefs
        .map((field) => csvEscape(resident[field.key]))
        .join(","),
    );

    const csvContent = [headerRow, ...bodyRows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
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

    const headers = parseLine(lines[0]);
    const dataRows = lines.slice(1).map((line) => parseLine(line));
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

      const selectedColumns = selectedFieldDefs.map((field) => {
        const indexFromLabel = normalizedHeaderMap.get(
          normalizeHeader(field.label),
        );
        const indexFromKey = normalizedHeaderMap.get(
          normalizeHeader(field.key),
        );
        return {
          key: field.key,
          index: indexFromLabel ?? indexFromKey,
        };
      });

      const missingColumns = selectedColumns
        .filter((column) => column.index === undefined)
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

      let importedCount = 0;
      for (const row of dataRows) {
        const payload = {};

        selectedColumns.forEach((column) => {
          payload[column.key] = row[column.index] || "";
        });

        if (payload.birth_date === "") {
          delete payload.birth_date;
        }

        if (!payload.first_name || !payload.last_name) {
          continue;
        }

        await API.post("/residents/", payload);
        importedCount += 1;
      }

      await fetchResidents();
      closeActionDialog();
      setSuccessMsg(`✓ Imported ${importedCount} resident record(s).`);
      setTimeout(() => setSuccessMsg(""), 3000);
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

  const handleOpenDialog = (resident = null) => {
    if (resident) {
      setEditingId(resident.id);
      setEditingResident(resident);
      setFormData({
        firstName: resident.first_name || "",
        lastName: resident.last_name || "",
        middleName: resident.middle_name || "",
        suffix: resident.suffix || "",
        houseBlockLotNo: "",
        streetPurokSitioSubd: "",
        barangay: "",
        cityMunicipality: "",
        province: "",
        placeOfBirth: "",
        address: "",
        gender: "",
        birthDate: resident.birth_date || "",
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
        reasonOfUpdate: "",
      });
    } else {
      setEditingId(null);
      setEditingResident(null);
      setFormData({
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
        reasonOfUpdate: "",
      });
    }
    setErrors({});
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setOpenOverview(false);
    setOpenConfirm(false);
    setEditingId(null);
    setEditingResident(null);
    setErrors({});
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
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
    if (editingId && !formData.reasonOfUpdate.trim()) {
      newErrors.reasonOfUpdate = "Required";
      setErrors(newErrors);
      return Object.keys(newErrors).length === 0;
    }

    if (!editingId) {
      if (!formData.firstName.trim()) newErrors.firstName = "Required";
      if (!formData.lastName.trim()) newErrors.lastName = "Required";
      if (!formData.birthDate) newErrors.birthDate = "Required";
      if (!formData.gender) newErrors.gender = "Required";
      if (!formData.civilStatus) newErrors.civilStatus = "Required";
      if (!formData.empStatus.trim()) newErrors.empStatus = "Required";
    }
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
      const originalResident = editingResident || {};
      const payload = {
        first_name: editingId ? formData.firstName : formData.firstName,
        last_name: editingId ? formData.lastName : formData.lastName,
        middle_name: editingId ? formData.middleName : formData.middleName,
        suffix: editingId ? formData.suffix : formData.suffix,
        house_block_lot_no: editingId
          ? originalResident.house_block_lot_no || ""
          : formData.houseBlockLotNo,
        street_purok_sitio_subd: editingId
          ? originalResident.street_purok_sitio_subd || ""
          : formData.streetPurokSitioSubd,
        barangay: editingId ? originalResident.barangay || "" : formData.barangay,
        city_municipality: editingId
          ? originalResident.city_municipality || ""
          : formData.cityMunicipality,
        province: editingId ? originalResident.province || "" : formData.province,
        place_of_birth: editingId
          ? originalResident.place_of_birth || ""
          : formData.placeOfBirth,
        birth_date: editingId ? formData.birthDate : formData.birthDate,
        gender: editingId ? originalResident.gender || "" : formData.gender,
        civil_status: editingId
          ? originalResident.civil_status || ""
          : formData.civilStatus,
        address: editingId ? originalResident.address || "" : resolvedAddress,
        employment_status: editingId
          ? originalResident.employment_status || ""
          : formData.empStatus,
        contact_no: editingId ? originalResident.contact_no || "" : formData.contact,
        email_address: editingId
          ? originalResident.email_address || ""
          : formData.emailAddress,
        height: editingId ? originalResident.height || "" : formData.height,
        weight: editingId ? originalResident.weight || "" : formData.weight,
        religion: editingId ? originalResident.religion || "" : formData.religion,
        educational_attainment: editingId
          ? originalResident.educational_attainment || []
          : formData.educationalAttainment,
        life_status: editingId ? originalResident.life_status || "Alive" : formData.lifeStatus,
        sector: editingId ? originalResident.sector || "N/A" : formData.sector,
      };

      if (editingId) {
        await API.put(`/residents/${editingId}/`, {
          ...payload,
          reason: formData.reasonOfUpdate,
        });
        setSuccessMsg("✓ Resident updated successfully!");
      } else {
        const residentResponse = await API.post(`/residents/`, payload);
        const newResidentId = residentResponse.data?.resident?.id;

        if (newResidentId) {
          if (formData.householdRole === "head") {
            await API.post("/households/", {
              household_head_resident_id: newResidentId,
              member_ids: [newResidentId],
              house_block_lot_no: formData.houseBlockLotNo,
              street_purok_sitio_subd: formData.streetPurokSitioSubd,
              barangay: formData.barangay,
              city_municipality: formData.cityMunicipality,
              address: resolvedAddress,
              tenure_type: formData.tenureType,
            });
          }

          if (formData.householdRole === "member" && formData.householdId) {
            const selectedHousehold = households.find(
              (household) =>
                String(household.id) === String(formData.householdId),
            );
            const existingMemberIds = (selectedHousehold?.members || []).map(
              (member) => member.id,
            );
            const nextMemberIds = Array.from(
              new Set([...existingMemberIds, newResidentId]),
            );

            await API.put(`/households/${formData.householdId}/`, {
              house_block_lot_no: formData.houseBlockLotNo,
              street_purok_sitio_subd: formData.streetPurokSitioSubd,
              barangay: formData.barangay,
              city_municipality: formData.cityMunicipality,
              address: resolvedAddress,
              tenure_type: formData.tenureType,
              member_ids: nextMemberIds,
            });
          }
        }

        setSuccessMsg("✓ Resident added successfully!");
      }

      fetchResidents();
      handleCloseDialog();
    } catch (err) {
      console.error(err);
      alert("Failed to save resident.");
    } finally {
      setLoading(false);
      setTimeout(() => setSuccessMsg(""), 3000);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this resident?")) {
      try {
        await API.delete(`/residents/${id}/`);
        fetchResidents();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleArchive = async (id) => {
    if (!window.confirm("Are you sure you want to archive this resident?")) return;
    try {
      // try a dedicated archive endpoint first
      await API.post(`/residents/${id}/archive/`);
      await fetchResidents();
      setSuccessMsg("✓ Resident archived successfully.");
      setTimeout(() => setSuccessMsg(""), 3000);
    } catch (err) {
      try {
        // fallback: mark as archived via update
        await API.put(`/residents/${id}/`, { life_status: "Archived" });
        await fetchResidents();
        setSuccessMsg("✓ Resident archived successfully.");
        setTimeout(() => setSuccessMsg(""), 3000);
      } catch (e) {
        // final fallback: remove from UI locally
        setResidents((prev) => prev.filter((r) => r.id !== id));
        setSuccessMsg("✓ Resident archived locally.");
        setTimeout(() => setSuccessMsg(""), 3000);
      }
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
      return leftNumber - rightNumber;
    });

  const computedAddress = buildAddressFromParts() || formData.address || "";
  const overviewFields = [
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
    { label: "Educational Attainment", value: formData.educationalAttainment.join(", ") },
    { label: "Household Role", value: formData.householdRole },
    { label: "House Type", value: formData.tenureType },
    { label: "House/Block/Lot No.", value: formData.houseBlockLotNo },
    { label: "St/Purok/Sitio/Subd", value: formData.streetPurokSitioSubd },
    { label: "Barangay", value: formData.barangay },
    { label: "City/Municipality", value: formData.cityMunicipality },
    { label: "Province", value: formData.province },
    { label: "Address", value: computedAddress },
    ...(editingId ? [{ label: "Reason of Update", value: formData.reasonOfUpdate }] : []),
  ];

  return (
    <Container
      maxWidth="xl"
      sx={{
        py: { xs: 4, md: 6 },
        px: { xs: 2, md: 4 },
        bgcolor: "#fff",
        minHeight: "100vh",
      }}
    >
      {/* Header Row */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 4,
        }}
      >
        <Typography variant="h4" sx={{ fontWeight: "bold" }}>
          Residents
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleOpenDialog}
          sx={{
            bgcolor: "#9F423C",
            "&:hover": { bgcolor: "#803430" },
            textTransform: "none",
            borderRadius: "6px",
            px: 3,
            py: 1.5,
            fontWeight: 600,
            boxShadow: "none",
          }}
        >
          Add Resident
        </Button>
      </Box>

      {/* Controls Row */}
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
        <Box
          sx={{
            display: "flex",
            gap: 2,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <TextField
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            variant="outlined"
            size="small"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: "#9e9e9e" }} />
                </InputAdornment>
              ),
              sx: {
                bgcolor: "#f4f0ef",
                "& fieldset": { border: "none" },
                borderRadius: "6px",
                width: "300px",
              },
            }}
          />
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

        <Box sx={{ display: "flex", gap: 2 }}>
          <Button
            startIcon={<FileDownloadOutlinedIcon />}
            variant="contained"
            onClick={() => openActionDialog("import")}
            sx={{
              bgcolor: "#9F423C",
              "&:hover": { bgcolor: "#803430" },
              textTransform: "none",
              borderRadius: "6px",
              px: { xs: 2, sm: 3 },
              py: 1,
              boxShadow: "none",
              fontWeight: 600,
            }}
          >
            Import Data
          </Button>
          <Button
            startIcon={<FileDownloadOutlinedIcon />}
            variant="contained"
            onClick={() => openActionDialog("export")}
            sx={{
              bgcolor: "#9F423C",
              "&:hover": { bgcolor: "#803430" },
              textTransform: "none",
              borderRadius: "6px",
              px: { xs: 2, sm: 3 },
              py: 1,
              boxShadow: "none",
              fontWeight: 600,
            }}
          >
            Export Data
          </Button>
        </Box>
      </Box>

      {successMsg && (
        <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>
          {successMsg}
        </Alert>
      )}

      {errorMsg && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
          {errorMsg}
        </Alert>
      )}

      {/* Filter Section */}
      <Collapse in={showFilters}>
        <Box
          sx={{
            mb: 4,
            p: { xs: 2.5, md: 3 },
            border: "1px solid rgba(159,66,60,0.12)",
            borderRadius: "16px",
            bgcolor: "#fbf7f6",
            position: "relative",
            boxShadow: "0 4px 12px rgba(0,0,0,0.03)",
            mt: 2,
          }}
        >
          <Typography
            sx={{
              position: "absolute",
              top: "-12px",
              left: "24px",
              bgcolor: "#f5f7fa",
              color: "#888",
              fontWeight: 600,
              fontSize: "0.85rem",
              px: 1,
              letterSpacing: 1,
            }}
          >
            FILTER
          </Typography>
          <Grid container spacing={3} justifyContent="center">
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
                options: ["Senior Citizen", "PWD", "Single Parent"],
              },
              {
                label: "Employment Status",
                name: "employmentStatus",
                options: ["Student", "Employed", "Unemployed", "Out of School"],
              },
            ].map((f) => (
              <Grid item xs={12} sm={6} md={3} key={f.name}>
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 600, color: "#333", mb: 0.5 }}
                >
                  {f.label}
                </Typography>
                <FormGroup>
                  <FormControlLabel
                    sx={{
                      "& .MuiFormControlLabel-label": {
                        fontWeight: 700,
                        color: "#4a4a4a",
                      },
                      mb: 0.5,
                    }}
                    control={
                      <Checkbox
                        size="small"
                        sx={{
                          color: "#9F423C",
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
                          fontWeight: 600,
                          color: "#333",
                        },
                      }}
                      control={
                        <Checkbox
                          size="small"
                          sx={{
                            color: "#9F423C",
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
              </Grid>
            ))}
            <Grid item xs={12} sm={6} md={2}>
              <Button
                fullWidth
                onClick={() =>
                  setFilters({
                    gender: [],
                    civilStatus: [],
                    age: [],
                    lifeStatus: [],
                    sector: [],
                    employmentStatus: [],
                  })
                }
                sx={{
                  mt: { md: 3 },
                  textTransform: "none",
                  borderRadius: "8px",
                  border: "1px solid #9F423C",
                  color: "#9F423C",
                  fontWeight: 700,
                  "&:hover": { bgcolor: "#fbeeee", borderColor: "#803430" },
                }}
              >
                Clear Filters
              </Button>
            </Grid>
          </Grid>
        </Box>
      </Collapse>

      <Typography sx={{ mb: 3, color: "#555", fontWeight: 600 }}>
        Total Residents: {filteredResidents.length}
      </Typography>

      {/* Table */}
      <TableContainer
        component={Paper}
        elevation={0}
        sx={{ mt: 2, borderRadius: 0 }}
      >
        <Table sx={{ minWidth: 600 }}>
          <TableHead>
            <TableRow sx={{ backgroundColor: "#f5f5f5" }}>
              {[
                "Resident No.",
                "Name",
                "Birth Date",
                "Actions",
              ].map((head) => (
                <TableCell
                  key={head}
                  align="center"
                  sx={{
                    fontWeight: 800,
                    color: "#1a1a1a",
                    borderBottom: "1px solid #e0e0e0",
                    borderTop: "1px solid #e0e0e0",
                    py: 2,
                    fontSize: "0.95rem",
                  }}
                >
                  {head}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredResidents.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={4}
                  align="center"
                  sx={{ py: 4, color: "#666" }}
                >
                  No residents found matching the search or filter criteria.
                </TableCell>
              </TableRow>
            ) : (
              filteredResidents.map((row) => (
                <TableRow
                  key={row.id}
                  sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                >
                  <TableCell
                    align="center"
                    sx={{
                      color: "#555",
                      py: 2.5,
                      borderBottom: "1px solid #eee",
                      fontSize: "0.95rem",
                    }}
                  >
                    {row.resident_no}
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{
                      color: "#555",
                      py: 2.5,
                      borderBottom: "1px solid #eee",
                      fontSize: "0.95rem",
                      fontWeight: 700,
                    }}
                  >
                    {[
                      row.first_name,
                      row.middle_name,
                      row.last_name,
                      row.suffix,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{
                      color: "#555",
                      py: 2.5,
                      borderBottom: "1px solid #eee",
                      fontSize: "0.95rem",
                    }}
                  >
                      {row.birth_date}
                    </TableCell>
                    <TableCell
                      align="center"
                      sx={{ py: 2.5, borderBottom: "1px solid #eee" }}
                    >
                      <IconButton
                        size="small"
                        sx={{ color: "#4a4a4a", mr: 0.5 }}
                        onClick={() => handleOpenDialog(row)}
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        sx={{ color: "#4a4a4a" }}
                        onClick={() => handleArchive(row.id)}
                      >
                        <ArchiveIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* ===== Add/Edit Resident Dialog ===== */}
      <Dialog
        open={openDialog}
        onClose={handleCloseDialog}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxWidth: 900 } }}
      >
        <DialogContent
          sx={{
            px: { xs: 3, md: 5 },
            py: 4,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <Typography variant="h5" sx={dialogHeaderSx}>
            {editingId ? "EDIT RESIDENT" : "ADD NEW RESIDENT"}
          </Typography>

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
                sx={textFieldSx(!!errors.birthDate)}
                error={!!errors.birthDate}
                helperText={errors.birthDate ? "This is required" : ""}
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
                      Household
                    </Typography>
                    <Select
                      name="householdId"
                      value={formData.householdId}
                      onChange={handleInputChange}
                      fullWidth
                      displayEmpty
                      sx={selectSx(!!errors.householdId)}
                      error={!!errors.householdId}
                    >
                      <MenuItem value="" disabled></MenuItem>
                      {households.length === 0 ? (
                        <MenuItem value="" disabled>
                          No households available
                        </MenuItem>
                      ) : (
                        households.map((household) => (
                          <MenuItem key={household.id} value={household.id}>
                            {household.household_no || `HH-${household.id}`} -
                            {" "}
                            {household.household_head_resident
                              ? `${household.household_head_resident.first_name || ""} ${household.household_head_resident.last_name || ""}`.trim()
                              : "No head"}
                          </MenuItem>
                        ))
                      )}
                    </Select>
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

            {editingId && (
              <Box sx={{ gridColumn: "1 / -1" }}>
                <Typography
                  variant="body2"
                  sx={{
                    ...fieldLabelSx,
                    color: errors.reasonOfUpdate ? "#d32f2f" : "#222",
                  }}
                >
                  Reason of Update
                </Typography>
                <TextField
                  name="reasonOfUpdate"
                  value={formData.reasonOfUpdate}
                  onChange={handleInputChange}
                  fullWidth
                  variant="outlined"
                  multiline
                  minRows={3}
                  sx={textFieldSx(!!errors.reasonOfUpdate)}
                  error={!!errors.reasonOfUpdate}
                  helperText={errors.reasonOfUpdate ? "This is required" : ""}
                />
              </Box>
            )}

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
        onClose={handleCloseDialog}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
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
              setOpenDialog(true);
            }}
            sx={{ position: "absolute", top: 12, left: 16, color: "#333" }}
          >
            <ArrowBackIcon />
          </IconButton>

          <Typography variant="h5" sx={dialogHeaderSx}>
            OVERVIEW
          </Typography>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
              gap: 2.5,
            }}
          >
            {overviewFields.map((field, idx) => (
              <Box
                key={idx}
                sx={
                  field.label === "Reason of Update" || field.label === "Address"
                    ? { gridColumn: "1 / -1" }
                    : undefined
                }
              >
                <Typography variant="body2" sx={fieldLabelSx}>
                  {field.label}
                </Typography>
                <TextField
                  value={field.value}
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
                  multiline={field.label === "Reason of Update"}
                  minRows={field.label === "Reason of Update" ? 3 : undefined}
                />
              </Box>
            ))}
          </Box>

          <Box sx={{ display: "flex", justifyContent: "center", mt: 3, pt: 2 }}>
            <Button
              onClick={handleSubmitResident}
              variant="contained"
              sx={formBtnSx}
            >
              Submit
            </Button>
          </Box>
        </Box>
      </Dialog>

      {/* ===== Add/Edit Confirmation Dialog ===== */}
      <Dialog
        open={openConfirm}
        onClose={() => !loading && handleCloseDialog()}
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
              onClick={() => setOpenConfirm(false)}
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
      >
        <DialogTitle
          sx={{ fontWeight: 700, color: "#9F423C", textTransform: "uppercase" }}
        >
          {dataAction === "import" ? "Import Data" : "Export Data"}
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" sx={{ mb: 1.5, color: "#666" }}>
            Select resident fields to{" "}
            {dataAction === "import"
              ? "read from your CSV file"
              : "include in the exported file"}
            .
          </Typography>
          <FormControlLabel
            control={
              <Checkbox
                checked={
                  selectedFields.length === RESIDENT_FIELD_OPTIONS.length
                }
                indeterminate={
                  selectedFields.length > 0 &&
                  selectedFields.length < RESIDENT_FIELD_OPTIONS.length
                }
                onChange={(event) =>
                  toggleSelectAllFields(event.target.checked)
                }
              />
            }
            label="Select All"
          />
          <FormGroup sx={{ mt: 1 }}>
            {RESIDENT_FIELD_OPTIONS.map((field) => (
              <FormControlLabel
                key={field.key}
                control={
                  <Checkbox
                    checked={selectedFields.includes(field.key)}
                    onChange={() => handleFieldCheckbox(field.key)}
                  />
                }
                label={field.label}
              />
            ))}
          </FormGroup>

          {dataAction === "import" && (
            <Typography
              variant="caption"
              sx={{ display: "block", mt: 1.5, color: "#777" }}
            >
              Import currently supports CSV format.
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={closeActionDialog} sx={{ color: "#666" }}>
            Cancel
          </Button>
          {dataAction === "import" ? (
            <Button
              component="label"
              variant="contained"
              disabled={loading || selectedFieldDefs.length === 0}
              sx={{ bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" } }}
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
              sx={{ bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" } }}
            >
              Export CSV
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Container>
  );
}

export default SuperAdminResident;
