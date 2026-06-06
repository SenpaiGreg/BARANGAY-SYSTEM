import React, { useMemo, useState, useEffect } from "react";
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Typography,
  IconButton,
  Chip,
  Container,
  Alert,
  CircularProgress,
  MenuItem,
  InputAdornment,
  Autocomplete,
  Collapse,
  Grid,
  List,
  ListItem,
  ListItemText,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import API from "../../api/axiosConfig";
import FilterPanel from "../../components/FilterPanel";

const textFieldSx = (hasError) => ({
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#F9F3F3",
    borderRadius: "12px",
    minHeight: 48,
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
  },
  "& .MuiInputBase-input": {
    paddingTop: "13px",
    paddingBottom: "13px",
  },
  "& .MuiOutlinedInput-root.MuiInputBase-multiline": {
    alignItems: "flex-start",
  },
});

const selectSx = {
  backgroundColor: "#F9F3F3",
  borderRadius: "12px",
  "& .MuiOutlinedInput-notchedOutline": {
    borderColor: "#D4A5A5",
    borderWidth: 1,
  },
  "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "#9F423C" },
  "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
    borderColor: "#9F423C",
    borderWidth: 1.5,
  },
  "& .MuiSelect-select": {
    minHeight: 24,
    display: "flex",
    alignItems: "center",
  },
};

const dialogPaperSx = {
  borderRadius: 2,
  bgcolor: "#fff",
  boxShadow: "0 8px 32px rgba(0,0,0,0.1)",
};

const formBtnSx = {
  bgcolor: "#9F423C",
  color: "white",
  fontWeight: "bold",
  fontSize: "0.95rem",
  py: 1.25,
  px: 6,
  borderRadius: 3,
  textTransform: "none",
  "&:hover": {
    bgcolor: "#803430",
  },
};

const dialogContentSx = {
  pt: 4,
  pb: 4,
  px: { xs: 2, sm: 4 },
};

const sectionCardSx = {
  p: 2.5,
  borderRadius: 3,
  border: "1px solid #EDD9D9",
  bgcolor: "#fff",
  boxShadow: "0 6px 22px rgba(159, 66, 60, 0.06)",
};

const dialogHeaderSx = {
  fontWeight: "bold",
  color: "#9F423C",
  textAlign: "center",
  mb: 3,
  letterSpacing: 0.5,
  fontSize: "1.4rem",
  textTransform: "uppercase",
};

const fieldLabelSx = {
  fontWeight: 600,
  color: "#222",
  fontSize: "0.85rem",
  mb: 0.8,
  ml: 0.5,
};

function AdminHouseholds() {
  const [households, setHouseholds] = useState([]);
  const [residents, setResidents] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [openReviewDialog, setOpenReviewDialog] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedHousehold, setSelectedHousehold] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState({ tenure_type: [], status: [] });
  const [formData, setFormData] = useState({
    house_block_lot_no: "",
    street_purok_sitio_subd: "",
    barangay: "",
    city_municipality: "",
    address: "",
    purok: "",
    tenure_type: "owned",
    status: "active",
    household_head_resident_id: null,
    member_ids: [],
  });

  const buildCombinedAddress = (houseBlockLotNo, streetPurokSitioSubd) => {
    return [houseBlockLotNo, streetPurokSitioSubd]
      .map((v) => (v || "").trim())
      .filter(Boolean)
      .join(", ");
  };

  const fetchHouseholds = async () => {
    setLoading(true);
    try {
      const response = await API.get("/households/");
      if (response.data?.success) {
        setHouseholds(response.data.households || []);
      }
    } catch (error) {
      console.error("Failed to fetch households:", error);
      setErrorMsg("Failed to fetch households.");
    } finally {
      setLoading(false);
    }
  };

  const fetchResidents = async () => {
    try {
      const response = await API.get("/residents/");
      if (response.data?.success) {
        setResidents(response.data.residents || []);
      }
    } catch (error) {
      console.error("Failed to fetch residents:", error);
      setErrorMsg("Failed to load residents for household assignment.");
    }
  };

  useEffect(() => {
    fetchHouseholds();
    fetchResidents();
  }, []);

  const filteredHouseholds = useMemo(() => {
    return households.filter((household) => {
      const headName =
        `${household.household_head_resident?.first_name || ""} ${household.household_head_resident?.last_name || ""}`.trim();
      const text =
        `${household.household_no || ""} ${headName} ${household.address || ""} ${household.barangay || ""} ${household.city_municipality || ""}`.toLowerCase();

      if (searchQuery && !text.includes(searchQuery.toLowerCase()))
        return false;
      if (
        Array.isArray(filters.tenure_type) &&
        filters.tenure_type.length > 0 &&
        !filters.tenure_type.includes(household.tenure_type)
      )
        return false;
      if (
        Array.isArray(filters.status) &&
        filters.status.length > 0 &&
        !filters.status.includes(household.status)
      )
        return false;
      return true;
    });
  }, [households, searchQuery, filters]);

  const getResidentLabel = (resident) => {
    if (!resident) return "";
    const name =
      `${resident.first_name || ""} ${resident.last_name || ""}`.trim();
    const birth = resident.birth_date ? `(${resident.birth_date})` : "";
    return `${name || "Unnamed Resident"} ${birth}`.trim();
  };

  const getMemberRelationship = (household, member) => {
    if (!member) return "N/A";

    const headId = household?.household_head_resident?.id;
    if (headId && Number(member.id) === Number(headId)) {
      return "Head of the Family";
    }

    const relationshipEntry = (household?.member_relationships || []).find(
      (entry) =>
        Number(entry.resident_id || entry.resident?.id || entry.id) ===
        Number(member.id),
    );

    return relationshipEntry?.relationship || "N/A";
  };

  const handleOpenDialog = (household = null) => {
    if (household) {
      setEditingId(household.id);
      setFormData({
        house_block_lot_no: household.house_block_lot_no || "",
        street_purok_sitio_subd: household.street_purok_sitio_subd || "",
        barangay: household.barangay || "",
        city_municipality: household.city_municipality || "",
        address: household.address || "",
        purok: household.purok || "",
        tenure_type: household.tenure_type || "owned",
        status: household.status || "active",
        household_head_resident_id:
          household.household_head_resident?.id || null,
        member_ids: (household.members || []).map((member) => member.id),
      });
    } else {
      setEditingId(null);
      setFormData({
        house_block_lot_no: "",
        street_purok_sitio_subd: "",
        barangay: "",
        city_municipality: "",
        address: "",
        purok: "",
        tenure_type: "owned",
        status: "active",
        household_head_resident_id: null,
        member_ids: [],
      });
    }
    setOpenDialog(true);
  };

  const handleOpenReview = (household) => {
    setSelectedHousehold(household);
    setAddressDraft({
      house_block_lot_no: household.house_block_lot_no || "",
      street_purok_sitio_subd: household.street_purok_sitio_subd || "",
    });
    setOpenReviewDialog(true);
  };

  const [editingAddress, setEditingAddress] = useState(false);
  const [addressDraft, setAddressDraft] = useState({
    house_block_lot_no: "",
    street_purok_sitio_subd: "",
  });

  const handleOpenFamilyView = (member, familyNo = null, edit = false) => {
    setSelectedFamily(member);
    setSelectedFamilyNo(familyNo);
    setOpenFamilyDialog(true);
    setFamilyEditMode(!!edit);
    setFamilyReplaceMode(false);
    setReplacementHeadId("");
    setReplacementRelation("");
    setMemberToAdd(null);
    setMemberRelation("");
    setOpenReviewDialog(false);
  };

  const getFamilyMembersForHead = (household, head) => {
    const members = household?.members || [];
    if (!head) return [];

    const headEntry = members.find((member) => Number(member.id) === Number(head.id)) || head;
    let familyMembers = [];

    if (members.some((member) => member.family_head_id === head.id)) {
      familyMembers = members.filter((member) => member.family_head_id === head.id);
    } else {
      familyMembers = members.filter((member) => member.id !== head.id);
    }

    familyMembers = familyMembers.filter((member) => Number(member.id) !== Number(head.id));
    return [headEntry, ...familyMembers];
  };

  const getHouseholdMemberOptions = () => {
    const members = selectedHousehold?.members || [];
    return residents.filter((resident) => !members.some((member) => member.id === resident.id));
  };

  const getFamilyLabel = (familyNo) =>
    familyNo ? `Family ${familyNo}` : "Family";

  const getFamilyReplacementOptions = () => {
    const familyMembers = getFamilyMembersForHead(selectedHousehold, selectedFamily);
    return familyMembers.filter((member) => member.id !== selectedFamily?.id);
  };

  const [openFamilyDialog, setOpenFamilyDialog] = useState(false);
  const [selectedFamily, setSelectedFamily] = useState(null);
  const [selectedFamilyNo, setSelectedFamilyNo] = useState(null);
  const [familyEditMode, setFamilyEditMode] = useState(false);
  const [familyReplaceMode, setFamilyReplaceMode] = useState(false);
  const [replacementHeadId, setReplacementHeadId] = useState("");
  const [replacementRelation, setReplacementRelation] = useState("");
  const [memberToAdd, setMemberToAdd] = useState(null);
  const [memberRelation, setMemberRelation] = useState("");

  const resetFamilyDialogState = () => {
    setSelectedFamily(null);
    setSelectedFamilyNo(null);
    setFamilyEditMode(false);
    setFamilyReplaceMode(false);
    setReplacementHeadId("");
    setReplacementRelation("");
    setMemberToAdd(null);
    setMemberRelation("");
  };

  const handleCloseFamilyDialog = (reopenReview = false) => {
    setOpenFamilyDialog(false);
    if (reopenReview && selectedHousehold) {
      setOpenReviewDialog(true);
    }
  };

  const handleArchiveMember = async (householdId, memberId) => {
    if (!window.confirm('Remove this family/member?')) return;
    try {
      setLoading(true);
      const remainingMembers = (selectedHousehold?.members || []).filter(
        (member) => member.id !== memberId,
      );
      const memberRelationships = remainingMembers.map((member) => ({
        resident_id: member.id,
        relationship: getMemberRelationship(selectedHousehold, member),
      }));

      await API.put(`/households/${householdId}/`, {
        member_ids: remainingMembers.map((member) => member.id),
        member_relationships: memberRelationships,
      });
      setMessage('Member removed successfully.');
      setTimeout(() => setMessage(''), 3000);
      fetchHouseholds();
      handleCloseFamilyDialog();
    } catch (err) {
      console.error('Failed to remove member:', err);
      setErrorMsg('Failed to remove member.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddMemberToHousehold = async () => {
    if (!selectedHousehold || !memberToAdd) return;
    if (!memberRelation.trim()) {
      setErrorMsg('Relation to the head of the family is required.');
      return;
    }

    try {
      setLoading(true);
      const remainingMembers = selectedHousehold.members || [];
      const memberRelationships = remainingMembers.map((member) => ({
        resident_id: member.id,
        relationship: getMemberRelationship(selectedHousehold, member),
      }));

      memberRelationships.push({
        resident_id: memberToAdd.id,
        relationship: memberRelation.trim(),
      });

      await API.put(`/households/${selectedHousehold.id}/`, {
        member_ids: [...remainingMembers.map((member) => member.id), memberToAdd.id],
        member_relationships: memberRelationships,
      });
      setMessage('Member added successfully.');
      setTimeout(() => setMessage(''), 3000);
      fetchHouseholds();
      handleCloseFamilyDialog();
    } catch (err) {
      console.error('Failed to add member:', err);
      setErrorMsg('Failed to add member.');
    } finally {
      setLoading(false);
    }
  };

  const handleCloseReview = () => {
    setOpenReviewDialog(false);
    setEditingAddress(false);
    setAddressDraft({ house_block_lot_no: "", street_purok_sitio_subd: "" });
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingId(null);
  };

  const handleSave = async () => {
    const combinedAddress = buildCombinedAddress(
      formData.house_block_lot_no,
      formData.street_purok_sitio_subd,
    );

    if (!combinedAddress) {
      setErrorMsg("Address is required.");
      return;
    }

    if (!formData.household_head_resident_id) {
      setErrorMsg("Head of Family is required.");
      return;
    }

    try {
      const payload = { ...formData, address: combinedAddress };

      if (editingId) {
        const response = await API.put(`/households/${editingId}/`, payload);
        setMessage(response.data?.message || "Household updated successfully.");
      } else {
        const response = await API.post("/households/", payload);
        setMessage(response.data?.message || "Household created successfully.");
      }
      setTimeout(() => setMessage(""), 3000);
      handleCloseDialog();
      fetchHouseholds();
    } catch (error) {
      console.error("Failed to save household:", error);
      setErrorMsg(error.response?.data?.message || "Failed to save household.");
    }
  };

  const handleArchive = async (id) => {
    if (!window.confirm("Archive this household?")) return;

    try {
      const response = await API.put(`/households/${id}/`, {
        status: "inactive",
      });
      setMessage(response.data?.message || "Household archived successfully.");
      setTimeout(() => setMessage(""), 3000);
      fetchHouseholds();
    } catch (error) {
      console.error("Failed to archive household:", error);
      setErrorMsg(
        error.response?.data?.message || "Failed to archive household.",
      );
    }
  };

  const getStatusColor = (status) => {
    return status === "active"
      ? "success"
      : status === "pending"
        ? "warning"
        : "error";
  };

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
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 4,
        }}
      >
        <Typography variant="h4" sx={{ fontWeight: "bold" }}>
          Household Management
        </Typography>
      </Box>

      {message && (
        <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>
          {message}
        </Alert>
      )}
      {errorMsg && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
          {errorMsg}
        </Alert>
      )}

      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
          mb: 2,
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
      </Box>

      <Collapse in={showFilters}>
        <FilterPanel
          showTitle
          groups={[
            {
              label: "Type",
              name: "tenure_type",
              options: [
                { label: "Owned", value: "owned" },
                { label: "Rent", value: "rent" },
              ],
            },
            {
              label: "Status",
              name: "status",
              options: [
                { label: "Active", value: "active" },
                { label: "Pending", value: "pending" },
                { label: "Inactive", value: "inactive" },
              ],
            },
          ]}
          filters={filters}
          setFilters={setFilters}
        />
      </Collapse>

      <Typography sx={{ mb: 3, color: "#555", fontWeight: 600 }}>
        Total Households: {filteredHouseholds.length}
      </Typography>

      <TableContainer
        component={Paper}
        elevation={0}
        sx={{ mt: 2, borderRadius: 0 }}
      >
        <Table sx={{ minWidth: 900 }}>
          <TableHead>
            <TableRow sx={{ backgroundColor: "#f5f5f5" }}>
              {[
                "Household No",
                "Head of Family",
                "Address",
                "Families",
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
                    fontSize: "0.85rem",
                  }}
                >
                  {head}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                  <CircularProgress />
                </TableCell>
              </TableRow>
            ) : filteredHouseholds.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  align="center"
                  sx={{ py: 4, color: "#666" }}
                >
                  No households found.
                </TableCell>
              </TableRow>
            ) : (
              filteredHouseholds.map((household) => (
                <TableRow
                  key={household.id}
                  sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                >
                  <TableCell
                    align="center"
                    sx={{
                      color: "#555",
                      py: 2.5,
                      borderBottom: "1px solid #eee",
                      fontSize: "0.85rem",
                      fontWeight: 700,
                    }}
                  >
                    {household.household_no || `HH-${household.id}`}
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{
                      color: "#555",
                      py: 2.5,
                      borderBottom: "1px solid #eee",
                      fontSize: "0.85rem",
                      fontWeight: 700,
                    }}
                  >
                    {household.household_head_resident?.first_name
                      ? `${household.household_head_resident.first_name} ${household.household_head_resident.last_name || ""}`.trim()
                      : "N/A"}
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{
                      color: "#555",
                      py: 2.5,
                      borderBottom: "1px solid #eee",
                      fontSize: "0.85rem",
                    }}
                  >
                    {household.address}
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{
                      color: "#555",
                      py: 2.5,
                      borderBottom: "1px solid #eee",
                      fontSize: "0.85rem",
                    }}
                  >
                    {household.members?.length || 0}
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{ py: 2.5, borderBottom: "1px solid #eee" }}
                  >
                    <IconButton
                      size="small"
                      onClick={() => handleOpenReview(household)}
                    >
                      <VisibilityOutlinedIcon />
                    </IconButton>
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => handleArchive(household.id)}
                    >
                      <ArchiveOutlinedIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog
        open={openDialog}
        onClose={handleCloseDialog}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogContent sx={dialogContentSx}>
          <Typography variant="h5" sx={dialogHeaderSx}>
            {editingId ? "EDIT HOUSEHOLD" : "ADD HOUSEHOLD"}
          </Typography>

          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <Box sx={sectionCardSx}>
              <Typography variant="body2" sx={fieldLabelSx}>
                Head of Family
              </Typography>
              <Autocomplete
                options={residents}
                value={
                  residents.find(
                    (resident) =>
                      resident.id === formData.household_head_resident_id,
                  ) || null
                }
                onChange={(_, value) => {
                  const headId = value?.id || null;
                  const nextMemberIds = new Set(formData.member_ids);
                  if (headId) nextMemberIds.add(headId);
                  setFormData((prev) => ({
                    ...prev,
                    household_head_resident_id: headId,
                    member_ids: Array.from(nextMemberIds),
                  }));
                }}
                getOptionLabel={getResidentLabel}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Search resident by name and birthday"
                    sx={textFieldSx(false)}
                  />
                )}
              />
            </Box>

            <Box sx={sectionCardSx}>
              <Typography variant="body2" sx={fieldLabelSx}>
                Household Family Heads
              </Typography>
              <Autocomplete
                multiple
                options={residents}
                value={residents.filter((resident) =>
                  formData.member_ids.includes(resident.id),
                )}
                onChange={(_, values) => {
                  const memberIds = values.map((item) => item.id);
                  const headId = formData.household_head_resident_id;
                  if (headId && !memberIds.includes(headId))
                    memberIds.push(headId);
                  setFormData((prev) => ({ ...prev, member_ids: memberIds }));
                }}
                getOptionLabel={getResidentLabel}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Select members"
                    sx={textFieldSx(false)}
                  />
                )}
              />
            </Box>

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" sx={fieldLabelSx}>
                  House/Block/Lot No.
                </Typography>
                <TextField
                  fullWidth
                  value={formData.house_block_lot_no}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      house_block_lot_no: e.target.value,
                    }))
                  }
                  sx={textFieldSx(false)}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" sx={fieldLabelSx}>
                  St/Purok/Sitio/Subd
                </Typography>
                <TextField
                  fullWidth
                  value={formData.street_purok_sitio_subd}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      street_purok_sitio_subd: e.target.value,
                    }))
                  }
                  sx={textFieldSx(false)}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" sx={fieldLabelSx}>
                  Barangay
                </Typography>
                <TextField
                  fullWidth
                  value={formData.barangay}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      barangay: e.target.value,
                    }))
                  }
                  sx={textFieldSx(false)}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" sx={fieldLabelSx}>
                  City/Municipality
                </Typography>
                <TextField
                  fullWidth
                  value={formData.city_municipality}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      city_municipality: e.target.value,
                    }))
                  }
                  sx={textFieldSx(false)}
                />
              </Grid>
            </Grid>

            <Box sx={sectionCardSx}>
              <Typography variant="body2" sx={fieldLabelSx}>
                Address
              </Typography>
              <TextField
                fullWidth
                value={formData.address}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, address: e.target.value }))
                }
                multiline
                rows={2}
                sx={textFieldSx(!formData.address.trim())}
              />
            </Box>

            <Box sx={{ display: "flex", justifyContent: "center", mt: 1 }}>
              <Button onClick={handleSave} variant="contained" sx={formBtnSx}>
                {editingId ? "Update" : "Add"}
              </Button>
            </Box>
          </Box>
        </DialogContent>
      </Dialog>

      <Dialog
        open={openReviewDialog && !!selectedHousehold}
        onClose={(_, reason) => {
          if (reason === 'backdropClick') return;
          handleCloseReview();
        }}
        TransitionProps={{
          onExited: () => {
            if (!openFamilyDialog) {
              setSelectedHousehold(null);
            }
          },
        }}
        fullWidth
        maxWidth="md"
        PaperProps={{ sx: { ...dialogPaperSx, minHeight: '78vh' } }}
      >
        <DialogContent sx={dialogContentSx}>
          <Typography variant="h5" sx={dialogHeaderSx}>
            Household Review
          </Typography>
          {selectedHousehold && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <IconButton
                size="small"
                sx={{ position: 'absolute', top: 12, right: 12 }}
                onClick={() => {
                  setEditingAddress((prev) => !prev);
                  setAddressDraft({
                    house_block_lot_no: selectedHousehold.house_block_lot_no || "",
                    street_purok_sitio_subd: selectedHousehold.street_purok_sitio_subd || "",
                    barangay: selectedHousehold.barangay || "",
                    city_municipality: selectedHousehold.city_municipality || "",
                  });
                }}
              >
                <EditIcon />
              </IconButton>

              <Box>
                <Typography variant="body2" sx={fieldLabelSx}>
                  Household No.
                </Typography>
                <TextField
                  value={selectedHousehold.household_no || `HH-${selectedHousehold.id}`}
                  fullWidth
                  variant="outlined"
                  inputProps={{ readOnly: true }}
                  sx={textFieldSx(false)}
                />
              </Box>

              <Box>
                <Typography variant="body2" sx={fieldLabelSx}>
                  Head of Family
                </Typography>
                <TextField
                  value={selectedHousehold.household_head_resident ? getResidentLabel(selectedHousehold.household_head_resident) : 'N/A'}
                  fullWidth
                  variant="outlined"
                  inputProps={{ readOnly: true }}
                  sx={textFieldSx(false)}
                />
              </Box>

              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" sx={fieldLabelSx}>
                    House/Block/Lot No.
                  </Typography>
                  <TextField
                    value={editingAddress ? addressDraft.house_block_lot_no : (selectedHousehold.house_block_lot_no || '-')}
                    onChange={(e) => setAddressDraft((prev) => ({ ...prev, house_block_lot_no: e.target.value }))}
                    fullWidth
                    variant="outlined"
                    InputProps={{ readOnly: !editingAddress }}
                    sx={textFieldSx(false)}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" sx={fieldLabelSx}>
                    St/Purok/Sitio/Subd
                  </Typography>
                  <TextField
                    value={editingAddress ? addressDraft.street_purok_sitio_subd : (selectedHousehold.street_purok_sitio_subd || '-')}
                    onChange={(e) => setAddressDraft((prev) => ({ ...prev, street_purok_sitio_subd: e.target.value }))}
                    fullWidth
                    variant="outlined"
                    InputProps={{ readOnly: !editingAddress }}
                    sx={textFieldSx(false)}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" sx={fieldLabelSx}>
                    Barangay
                  </Typography>
                  <TextField
                    value={editingAddress ? addressDraft.barangay : (selectedHousehold.barangay || '-')}
                    onChange={(e) => setAddressDraft((prev) => ({ ...prev, barangay: e.target.value }))}
                    fullWidth
                    variant="outlined"
                    InputProps={{ readOnly: !editingAddress }}
                    sx={textFieldSx(false)}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" sx={fieldLabelSx}>
                    City/Municipality
                  </Typography>
                  <TextField
                    value={editingAddress ? addressDraft.city_municipality : (selectedHousehold.city_municipality || '-')}
                    onChange={(e) => setAddressDraft((prev) => ({ ...prev, city_municipality: e.target.value }))}
                    fullWidth
                    variant="outlined"
                    InputProps={{ readOnly: !editingAddress }}
                    sx={textFieldSx(false)}
                  />
                </Grid>
              </Grid>

              <Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: '80% 20%', columnGap: 2, alignItems: 'center' }}>
                  <Typography variant="body2" sx={fieldLabelSx}>
                    Household Family Heads ({selectedHousehold.members?.length || 0})
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#222', fontWeight: 800, textAlign: 'center' }}>
                    Actions
                  </Typography>
                </Box>
                {(selectedHousehold.members || []).length === 0 ? (
                  <Typography sx={{ color: '#666' }}>No families assigned.</Typography>
                ) : (
                  <List sx={{ mt: 1 }}>
                    {(selectedHousehold.members || []).map((member, idx) => (
                      <ListItem key={member.id} disableGutters sx={{ alignItems: 'flex-start', py: 1 }}>
                        <Box sx={{ display: 'grid', gridTemplateColumns: '80% 20%', columnGap: 2, width: '100%', alignItems: 'center' }}>
                          <ListItemText
                            primary={`Family ${idx + 1}`}
                            secondary={getResidentLabel(member)}
                            primaryTypographyProps={{ sx: { fontWeight: 700, color: '#222' } }}
                            secondaryTypographyProps={{ sx: { color: '#222' } }}
                          />
                          <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1 }}>
                            <Button onClick={() => handleOpenFamilyView(member, idx + 1)} variant="outlined" size="small" sx={{ color: '#000', borderColor: '#000', fontWeight: 700, textTransform: 'none', borderRadius: 2, minWidth: 72 }}>
                              View
                            </Button>
                            <Button onClick={() => handleArchiveMember(selectedHousehold.id, member.id)} variant="outlined" size="small" sx={{ color: '#000', borderColor: '#000', fontWeight: 700, textTransform: 'none', borderRadius: 2, minWidth: 88 }}>
                              Remove
                            </Button>
                          </Box>
                        </Box>
                      </ListItem>
                    ))}
                  </List>
                )}
              </Box>

              <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', mt: 1 }}>
                {editingAddress ? (
                  <>
                    <Button
                      onClick={async () => {
                        try {
                          setLoading(true);
                          await API.put(`/households/${selectedHousehold.id}/`, {
                            house_block_lot_no: addressDraft.house_block_lot_no,
                            street_purok_sitio_subd: addressDraft.street_purok_sitio_subd,
                            barangay: addressDraft.barangay,
                            city_municipality: addressDraft.city_municipality,
                            address: buildCombinedAddress(addressDraft.house_block_lot_no, addressDraft.street_purok_sitio_subd, addressDraft.barangay, addressDraft.city_municipality),
                          });
                          setMessage('Address updated successfully.');
                          setTimeout(() => setMessage(''), 3000);
                          handleCloseReview();
                          fetchHouseholds();
                        } catch (err) {
                          setErrorMsg('Failed to update address.');
                        } finally {
                          setLoading(false);
                        }
                      }}
                      variant="contained"
                      sx={formBtnSx}
                    >
                      Save
                    </Button>
                    <Button onClick={() => setEditingAddress(false)} variant="outlined" sx={{ borderColor: '#D4A5A5', color: '#111', fontWeight: 600 }}>
                      Cancel
                    </Button>
                  </>
                ) : (
                  <Button onClick={handleCloseReview} variant="contained" sx={formBtnSx}>
                    Close
                  </Button>
                )}
              </Box>
            </Box>
          )}
        </DialogContent>
      </Dialog>

      {/* Family view/edit dialog */}
      <Dialog
        open={openFamilyDialog}
        onClose={() => handleCloseFamilyDialog(false)}
        TransitionProps={{
          onExited: () => {
            resetFamilyDialogState();
          },
        }}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, minHeight: '78vh' } }}
      >
        <DialogContent sx={dialogContentSx}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
            <IconButton onClick={() => handleCloseFamilyDialog(true)}>
              <svg style={{ width: 20, height: 20 }} viewBox="0 0 24 24"><path fill="currentColor" d="M20,11H7.83l5.59-5.59L12,4l-8,8l8,8l1.41-1.41L7.83,13H20V11Z"/></svg>
            </IconButton>
            <Typography variant="h6" sx={{ fontWeight: 700, textAlign: 'center', color: '#222' }}>{getFamilyLabel(selectedFamilyNo)}</Typography>
            <IconButton onClick={() => setFamilyEditMode((p) => !p)}>
              <EditIcon />
            </IconButton>
          </Box>

          {selectedFamily && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25 }}>
              <Box sx={sectionCardSx}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1, pb: 1, borderBottom: '1px solid #E9D3D3', color: '#9F423C' }}>
                  Family Head
                </Typography>
                <Typography variant="body1" sx={{ fontWeight: 700, color: '#222', mt: 1 }}>
                  {selectedFamily ? `${selectedFamily.first_name || ''} ${selectedFamily.middle_name || ''} ${selectedFamily.last_name || ''} ${selectedFamily.suffix || ''}`.trim() : 'N/A'}
                </Typography>
                <Typography variant="caption" sx={{ color: '#222', fontWeight: 700, display: 'block', mt: 0.5 }}>
                  Head of the Family
                </Typography>

              {familyReplaceMode ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                  <Autocomplete
                    options={getFamilyReplacementOptions()}
                    value={getFamilyReplacementOptions().find((member) => member.id === replacementHeadId) || null}
                    getOptionLabel={(option) => `${option.first_name || ''} ${option.middle_name || ''} ${option.last_name || ''} ${option.suffix || ''}`.trim()}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    onChange={(_, value) => setReplacementHeadId(value?.id || "")}
                    renderInput={(params) => <TextField {...params} label="Choose replacement head" sx={textFieldSx(false)} />}
                  />
                  <TextField
                    label="Relation of the past family head to new family head"
                    value={replacementRelation}
                    onChange={(e) => setReplacementRelation(e.target.value)}
                    fullWidth
                    sx={textFieldSx(false)}
                  />
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5 }}>
                    <Button
                      variant="outlined"
                      onClick={() => {
                        setFamilyReplaceMode(false);
                        setReplacementHeadId("");
                        setReplacementRelation("");
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="contained"
                      sx={formBtnSx}
                      onClick={async () => {
                        if (!replacementHeadId) return;
                        if (!replacementRelation.trim()) {
                          setErrorMsg('Relation of the past family head to the new family head is required.');
                          return;
                        }
                        if (!window.confirm('Replace the current family head?')) return;
                        try {
                          setLoading(true);
                          const memberRelationships = (selectedHousehold?.members || []).map((member) => ({
                            resident_id: member.id,
                            relationship:
                              Number(member.id) === Number(selectedFamily?.id)
                                ? replacementRelation.trim()
                                : getMemberRelationship(selectedHousehold, member),
                          }));
                          await API.put(`/households/${selectedHousehold.id}/`, {
                            household_head_resident_id: replacementHeadId,
                            member_ids: (selectedHousehold?.members || []).map((member) => member.id),
                            member_relationships: memberRelationships,
                          });
                          setMessage('Family head replaced successfully.');
                          setTimeout(() => setMessage(''), 3000);
                          handleCloseFamilyDialog();
                          fetchHouseholds();
                        } catch (err) {
                          setErrorMsg('Failed to replace family head.');
                        } finally {
                          setLoading(false);
                        }
                      }}
                    >
                      Replace
                    </Button>
                  </Box>
                </Box>
              ) : (
                <Button
                  variant="outlined"
                  sx={{ borderColor: '#D4A5A5', color: '#111', fontWeight: 600, textTransform: 'none', borderRadius: 3, mt: 2 }}
                  onClick={() => setFamilyReplaceMode(true)}
                >
                  Replace Head
                </Button>
              )}
              </Box>

              <Box sx={sectionCardSx}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1, pb: 1, borderBottom: '1px solid #E9D3D3', color: '#9F423C' }}>
                  Family Members
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: familyEditMode ? '40% 40% 20%' : '50% 50%',
                    columnGap: 2,
                    alignItems: 'center',
                    px: 0,
                    py: 0.75,
                    mb: 0.5,
                  }}
                >
                  <Typography variant="caption" sx={{ color: '#222', fontWeight: 800, whiteSpace: 'nowrap' }}>
                    Name
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#222', fontWeight: 800, whiteSpace: 'nowrap' }}>
                    Relation to the head of the family
                  </Typography>
                  {familyEditMode && (
                    <Typography variant="caption" sx={{ color: '#222', fontWeight: 800, whiteSpace: 'nowrap', textAlign: 'center' }}>
                      Actions
                    </Typography>
                  )}
                </Box>
                {/* members belonging to this head: try family_head_id fallback to others */}
                {(() => {
                  const familyMembers = getFamilyMembersForHead(selectedHousehold, selectedFamily);
                  return familyMembers.length === 0 ? (
                    <Typography sx={{ color: '#666' }}>No members in this family.</Typography>
                  ) : (
                    <List sx={{ py: 0 }}>
                      {familyMembers.map((m) => (
                        <ListItem key={m.id} disableGutters sx={{ px: 0, py: 1.05, alignItems: 'flex-start' }}>
                          <Box sx={{ width: '100%' }}>
                            <Box sx={{ display: 'grid', gridTemplateColumns: familyEditMode ? '40% 40% 20%' : '50% 50%', columnGap: 2, alignItems: 'center' }}>
                              <Typography variant="body2" sx={{ color: '#222', fontWeight: 700, lineHeight: 1.35 }}>
                                {getResidentLabel(m)}
                              </Typography>
                              <Typography variant="body2" sx={{ color: '#222', fontWeight: 600, lineHeight: 1.35 }}>
                                {Number(m.id) === Number(selectedFamily?.id) ? 'Head of the Family' : getMemberRelationship(selectedHousehold, m)}
                              </Typography>
                              {familyEditMode && (
                                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                                  {Number(m.id) !== Number(selectedFamily?.id) && (
                                    <Button
                                      onClick={async () => {
                                        if (!window.confirm('Remove this member from family?')) return;
                                        try {
                                          setLoading(true);
                                          const remaining = (selectedHousehold.members || []).filter(x => x.id !== m.id).map(x => x.id);
                                          await API.put(`/households/${selectedHousehold.id}/`, { member_ids: remaining });
                                          setMessage('Member removed.');
                                          setTimeout(() => setMessage(''), 3000);
                                          fetchHouseholds();
                                          handleCloseFamilyDialog();
                                        } catch (err) { setErrorMsg('Failed to remove member.'); } finally { setLoading(false); }
                                      }}
                                      variant="outlined"
                                      size="small"
                                      sx={{ color: '#000', borderColor: '#000', fontWeight: 700, textTransform: 'none', borderRadius: 2, minWidth: 88 }}
                                    >
                                      Remove
                                    </Button>
                                  )}
                                </Box>
                              )}
                            </Box>
                          </Box>
                        </ListItem>
                      ))}
                    </List>
                  );
                })()}

                {familyEditMode && (
                  <Box sx={{ mt: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <Autocomplete
                        options={getHouseholdMemberOptions()}
                        value={memberToAdd}
                        getOptionLabel={(o) => `${o.first_name || ''} ${o.last_name || ''}`.trim()}
                        isOptionEqualToValue={(option, value) => option.id === value.id}
                        onChange={(_, value) => setMemberToAdd(value)}
                        renderInput={(params) => <TextField {...params} label="Add member" sx={textFieldSx(false)} />}
                      />
                      <TextField
                        label="Relation to the head of the family"
                        value={memberRelation}
                        onChange={(e) => setMemberRelation(e.target.value)}
                        fullWidth
                        sx={textFieldSx(false)}
                      />
                    </Box>
                  </Box>
                )}

                {familyEditMode && (
                  <Box sx={{ display: 'flex', gap: 2, mt: 3, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                    <Button onClick={() => { setFamilyEditMode(false); }} variant="outlined" sx={{ borderRadius: 3 }}>Cancel</Button>
                    <Button onClick={handleAddMemberToHousehold} variant="contained" sx={formBtnSx} disabled={!memberToAdd || !memberRelation.trim()}>Save</Button>
                  </Box>
                )}
              </Box>
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </Container>
  );
}

export default AdminHouseholds;
