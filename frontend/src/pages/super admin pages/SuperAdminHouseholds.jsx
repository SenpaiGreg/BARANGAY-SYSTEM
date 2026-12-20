import React, { useMemo, useState, useEffect } from "react";
import UnlinkedResidentsReview from "../../components/UnlinkedResidentsReview";
import ResidentAddressSuggestions from "../../components/ResidentAddressSuggestions";
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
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
  Snackbar,
  CircularProgress,
  MenuItem,
  InputAdornment,
  Autocomplete,
  Popover,
  Grid,
  List,
  ListItem,
  ListItemText,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Radio,
  RadioGroup,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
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
  color: "#000000",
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

// Helper function to group member relationships by family head
const computeFamilyGroups = (household) => {
  if (!household || !household.member_relationships) return [];

  const groups = {};
  const primaryHeadId = household.household_head_resident?.id;

  household.member_relationships.forEach(rel => {
    let headId = rel.family_head_id;
    if (!headId) {
      headId = primaryHeadId;
    }

    if (!groups[headId]) {
      groups[headId] = {
        headId: headId,
        headResident: null,
        members: []
      };
    }
    groups[headId].members.push(rel);

    if (rel.resident_id === headId) {
      groups[headId].headResident = rel.resident;
    } else if (headId === primaryHeadId && rel.resident_id === primaryHeadId) {
      groups[headId].headResident = rel.resident;
    }
  });

  const familyList = Object.values(groups);
  familyList.sort((a, b) => {
    if (a.headId === primaryHeadId) return -1;
    if (b.headId === primaryHeadId) return 1;
    return 0;
  });

  return familyList;
};

const SuperAdminHouseholds = () => {
  const [households, setHouseholds] = useState([]);
  const [residents, setResidents] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [openOverview, setOpenOverview] = useState(false);
  const [openConfirm, setOpenConfirm] = useState(false);
  const [updateReason, setUpdateReason] = useState("");
  const [openReviewDialog, setOpenReviewDialog] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedHousehold, setSelectedHousehold] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [errors, setErrors] = useState({});
  const [filterAnchor, setFilterAnchor] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState({
    tenure_type: [],
    status: [],
    familyCount: [],
    familyCountCustom: "",
    memberCount: [],
    memberCountCustom: "",
    sortOrder: "asc",
  });

  const toggleSelectAllFilter = (name, isChecked, options = []) => {
    setFilters((prev) => ({
      ...prev,
      [name]: isChecked ? [...options] : [],
    }));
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
  }, [searchQuery, filters]);

  const [formData, setFormData] = useState({
    house_block_lot_no: "",
    street_purok_sitio_subd: "",
    barangay: "Sto. Niño",
    city_municipality: "Quezon City",
    province: "Manila",
    tenure_type: "owned",
    status: "active",
    household_head_resident_id: null,
    member_ids: [],
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const [openArchiveConfirm, setOpenArchiveConfirm] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState({ type: null, householdId: null, memberId: null });
  const [archiveReason, setArchiveReason] = useState("");
  const [archiveReasonError, setArchiveReasonError] = useState("");
  const [openAddSubFamilyDialog, setOpenAddSubFamilyDialog] = useState(false);
  const [subFamilyHeadToAdd, setSubFamilyHeadToAdd] = useState(null);
  const [subFamilyRelation, setSubFamilyRelation] = useState("Renter");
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
    return households
      .filter((household) => {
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
        if (Array.isArray(filters.status) && filters.status.length > 0) {
          if (!filters.status.includes(household.status)) return false;
        } else {
          // By default, hide inactive (archived) households unless explicitly filtered
          if (household.status === "inactive") return false;
        }

        const activeMembersCount = (household.members || []).filter((m) => !m.is_archived).length;
        const familyGroupsCount = computeFamilyGroups(household).length;

        const customFam = String(filters.familyCountCustom || "").trim();
        if (customFam !== "" && !Number.isNaN(Number(customFam))) {
          if (familyGroupsCount !== Number(customFam)) return false;
        } else if (Array.isArray(filters.familyCount) && filters.familyCount.length > 0) {
          const matchesFamily = filters.familyCount.some((opt) => {
            if (opt === "1") return familyGroupsCount === 1;
            if (opt === "2+") return familyGroupsCount >= 2;
            return false;
          });
          if (!matchesFamily) return false;
        }

        const customMem = String(filters.memberCountCustom || "").trim();
        if (customMem !== "" && !Number.isNaN(Number(customMem))) {
          if (activeMembersCount !== Number(customMem)) return false;
        } else if (Array.isArray(filters.memberCount) && filters.memberCount.length > 0) {
          const matchesMember = filters.memberCount.some((opt) => {
            if (opt === "1-3") return activeMembersCount >= 1 && activeMembersCount <= 3;
            if (opt === "4-6") return activeMembersCount >= 4 && activeMembersCount <= 6;
            if (opt === "7+") return activeMembersCount >= 7;
            return false;
          });
          if (!matchesMember) return false;
        }
        return true;
      })
      .sort((a, b) => filters.sortOrder === "desc" ? b.id - a.id : a.id - b.id);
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



  const handleOpenReview = (household) => {
    setSelectedHousehold(household);
    setAddressDraft({
      tenure_type: household.tenure_type || "owned",
      house_block_lot_no: household.house_block_lot_no || "",
      street_purok_sitio_subd: household.street_purok_sitio_subd || "",
      barangay: household.barangay || "",
      city_municipality: household.city_municipality || "",
      province: household.province || "",
    });
    setOpenReviewDialog(true);
  };

  const [editingAddress, setEditingAddress] = useState(false);
  const [addressDraft, setAddressDraft] = useState({
    tenure_type: "owned",
    house_block_lot_no: "",
    street_purok_sitio_subd: "",
    barangay: "Sto. Niño",
    city_municipality: "Quezon City",
    province: "",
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
    if (!household || !head || !household.member_relationships) return [];

    const primaryHeadId = household.household_head_resident?.id;
    const targetHeadId = head.id;

    const familyRel = household.member_relationships.filter(rel => {
      let headId = rel.family_head_id;
      if (!headId) headId = primaryHeadId;
      return Number(headId) === Number(targetHeadId);
    });

    return familyRel.map(rel => rel.resident);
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
  const [memberToUpdate, setMemberToUpdate] = useState(null);
  const [updatedRelation, setUpdatedRelation] = useState("");
  const [updateMemberReason, setUpdateMemberReason] = useState("");

  const resetFamilyDialogState = () => {
    setSelectedFamily(null);
    setSelectedFamilyNo(null);
    setFamilyEditMode(false);
    setFamilyReplaceMode(false);
    setReplacementHeadId("");
    setReplacementRelation("");
    setMemberToAdd(null);
    setMemberRelation("");
    setMemberToUpdate(null);
    setUpdatedRelation("");
    setUpdateMemberReason("");
  };

  const handleCloseFamilyDialog = (reopenReview = false) => {
    setOpenFamilyDialog(false);
    if (reopenReview && selectedHousehold) {
      setOpenReviewDialog(true);
    }
  };

  const handleUpdateMemberRelationship = async () => {
    if (!selectedHousehold || !memberToUpdate || !selectedFamily || !updatedRelation.trim() || !updateMemberReason.trim()) return;
    if (Number(memberToUpdate.id) === Number(selectedFamily.id) || updatedRelation.trim().toLowerCase() === 'head of the family') {
      setErrorMsg('Use Replace Head to change the family head.');
      return;
    }
    try {
      setLoading(true);
      const relationships = (selectedHousehold.members || []).map((member) => {
        const original = (selectedHousehold.member_relationships || []).find((rel) => Number(rel.resident_id) === Number(member.id));
        return {
          resident_id: member.id,
          relationship: Number(member.id) === Number(memberToUpdate.id) ? updatedRelation.trim() : getMemberRelationship(selectedHousehold, member),
          family_head_id: original?.family_head_id || (Number(member.id) === Number(selectedFamily.id) ? selectedFamily.id : undefined),
        };
      });
      const response = await API.put(`/households/${selectedHousehold.id}/`, {
        member_ids: (selectedHousehold.members || []).map((member) => member.id),
        member_relationships: relationships,
        reason: updateMemberReason.trim(),
      });
      if (response.data?.household) setSelectedHousehold(response.data.household);
      setMessage(response.data?.message || 'Member relationship update submitted.');
      setMemberToUpdate(null);
      setUpdatedRelation('');
      setUpdateMemberReason('');
      fetchHouseholds();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Could not update the member relationship.');
    } finally {
      setLoading(false);
    }
  };

  const handleArchiveMemberClick = (householdId, memberId, type = 'member') => {
    setArchiveTarget({ type, householdId, memberId });
    setArchiveReason("");
    setArchiveReasonError("");
    setOpenArchiveConfirm(true);
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget.type) return;
    if (archiveTarget.type === 'household' && !archiveReason.trim()) {
      setArchiveReasonError("Reason is required to archive a household.");
      return;
    }
    setLoading(true);
    setArchiveReasonError("");
    try {
      if (archiveTarget.type === 'household') {
        const response = await API.delete(`/households/${archiveTarget.householdId}/`, {
          data: { reason: archiveReason.trim() },
        });
        setMessage(response.data?.message || "Household archived successfully.");
        if (selectedHousehold && Number(selectedHousehold.id) === Number(archiveTarget.householdId)) {
          setOpenReviewDialog(false);
          setSelectedHousehold(null);
        }
      } else if (archiveTarget.type === 'member' || archiveTarget.type === 'family') {
        let remainingMembers = selectedHousehold?.members || [];
        let newHouseholdHeadId = selectedHousehold?.household_head_resident?.id;
        if (archiveTarget.type === 'family' && Number(archiveTarget.memberId) === Number(selectedHousehold?.household_head_resident?.id)) {
          const familyGroups = computeFamilyGroups(selectedHousehold);
          if (familyGroups.length <= 1) {
            setErrorMsg("Cannot remove the only family. Please archive the entire household instead.");
            setOpenArchiveConfirm(false);
            setLoading(false);
            return;
          }
          newHouseholdHeadId = familyGroups[1].headId;
        }

        if (archiveTarget.type === 'family') {
          const familyMembers = getFamilyMembersForHead(selectedHousehold, remainingMembers.find(m => m.id === archiveTarget.memberId));
          const familyMemberIds = familyMembers.map(m => m.id);
          remainingMembers = remainingMembers.filter(m => !familyMemberIds.includes(m.id));
        } else {
          remainingMembers = remainingMembers.filter((member) => member.id !== archiveTarget.memberId);
        }

        const memberRelationships = remainingMembers.map((member) => {
          const existingRel = (selectedHousehold.member_relationships || []).find(rel => Number(rel.resident_id || rel.resident?.id || rel.id) === Number(member.id));
          return {
            resident_id: member.id,
            relationship: getMemberRelationship(selectedHousehold, member),
            family_head_id: existingRel?.family_head_id,
          };
        });

        const response = await API.put(`/households/${archiveTarget.householdId}/`, {
          member_ids: remainingMembers.map((member) => member.id),
          member_relationships: memberRelationships,
          household_head_resident_id: newHouseholdHeadId,
        });
        if (response.data?.household) {
          setSelectedHousehold(response.data.household);
        }
        setMessage(response.data?.message || `Remove ${archiveTarget.type === 'family' ? 'family' : 'member'} request submitted successfully.`);
      }
      setTimeout(() => setMessage(""), 3000);
      fetchHouseholds();
    } catch (error) {
      console.error("Failed to submit archive request:", error);
      setErrorMsg(error.response?.data?.message || "Failed to submit archive request.");
    } finally {
      setLoading(false);
      setOpenArchiveConfirm(false);
      setArchiveTarget({ type: null, householdId: null, memberId: null });
      setArchiveReason("");
      setArchiveReasonError("");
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
      const memberRelationships = remainingMembers.map((member) => {
        const existingRel = (selectedHousehold.member_relationships || []).find(rel => Number(rel.resident_id || rel.resident?.id || rel.id) === Number(member.id));
        return {
          resident_id: member.id,
          relationship: getMemberRelationship(selectedHousehold, member),
          family_head_id: existingRel?.family_head_id,
        };
      });

      const isNewHead = memberRelation.trim().toLowerCase() === "head of the family";

      memberRelationships.push({
        resident_id: memberToAdd.id,
        relationship: memberRelation.trim(),
        family_head_id: isNewHead ? memberToAdd.id : selectedFamily?.id,
      });

      const response = await API.put(`/households/${selectedHousehold.id}/`, {
        member_ids: [...remainingMembers.map((member) => member.id), memberToAdd.id],
        member_relationships: memberRelationships,
      });
      if (response.data?.household) {
        setSelectedHousehold(response.data.household);
      }
      setMessage('Member added successfully.');
      setTimeout(() => setMessage(''), 3000);
      fetchHouseholds();
      setFamilyEditMode(false);
    } catch (err) {
      console.error('Failed to add member:', err);
      setErrorMsg('Failed to add member.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddSubFamily = async () => {
    if (!selectedHousehold || !subFamilyHeadToAdd) return;
    if (!subFamilyRelation.trim()) {
      setErrorMsg('Relationship is required.');
      return;
    }

    try {
      setLoading(true);
      const remainingMembers = selectedHousehold.members || [];
      const memberRelationships = remainingMembers.map((member) => {
        const existingRel = (selectedHousehold.member_relationships || []).find(rel => Number(rel.resident_id || rel.resident?.id || rel.id) === Number(member.id));
        return {
          resident_id: member.id,
          relationship: getMemberRelationship(selectedHousehold, member),
          family_head_id: existingRel?.family_head_id,
        };
      });

      memberRelationships.push({
        resident_id: subFamilyHeadToAdd.id,
        relationship: subFamilyRelation.trim(),
        family_head_id: subFamilyHeadToAdd.id,
      });

      const response = await API.put(`/households/${selectedHousehold.id}/`, {
        member_ids: [...remainingMembers.map((member) => member.id), subFamilyHeadToAdd.id],
        member_relationships: memberRelationships,
      });
      if (response.data?.household) {
        setSelectedHousehold(response.data.household);
      }
      setMessage('Sub-family/Renter added successfully.');
      setTimeout(() => setMessage(''), 3000);
      fetchHouseholds();
      setOpenAddSubFamilyDialog(false);
      setSubFamilyHeadToAdd(null);
      setSubFamilyRelation("Renter");
    } catch (err) {
      console.error('Failed to add sub-family:', err);
      setErrorMsg('Failed to add sub-family.');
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
    setUpdateReason("");
    setOpenDialog(false);
    setEditingId(null);
    setErrors({});
    setFormData({
      house_block_lot_no: "",
      street_purok_sitio_subd: "",
      barangay: "Sto. Niño",
      city_municipality: "Quezon City",
      province: "Manila",
      tenure_type: "owned",
      status: "active",
      household_head_resident_id: null,
      member_ids: [],
    });
  };

  const handleAddClick = () => {
    setErrorMsg("");
    const newErrors = {};

    if (!formData.tenure_type) newErrors.tenure_type = "Required";
    if (!formData.house_block_lot_no.trim()) newErrors.house_block_lot_no = "Required";
    if (!formData.street_purok_sitio_subd.trim()) newErrors.street_purok_sitio_subd = "Required";
    if (!formData.barangay.trim()) newErrors.barangay = "Required";
    if (!formData.city_municipality.trim()) newErrors.city_municipality = "Required";
    if (!formData.province.trim()) newErrors.province = "Required";
    if (!formData.household_head_resident_id) newErrors.household_head_resident_id = "Required";
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setErrorMsg("Please fill in all required fields.");
      return;
    }

    setErrors({});
    setOpenOverview(true);
    setOpenDialog(false);
  };

  const handleSubmitHousehold = () => {
    setOpenConfirm(true);
    setOpenOverview(false);
  };

  const handleConfirmSave = async () => {
    if (editingId && !updateReason.trim()) return;
    setLoading(true);
    const parts = [
      formData.house_block_lot_no,
      formData.street_purok_sitio_subd,
      formData.barangay,
      formData.city_municipality,
      formData.province,
    ];
    const computedAddress = parts
      .map((part) => String(part || "").trim())
      .filter(Boolean)
      .filter((item, index, arr) => arr.findIndex(x => x.toLowerCase() === item.toLowerCase()) === index)
      .join(", ");

    try {
      const payload = {
        ...formData,
        address: computedAddress,
        household_head_resident_id: formData.household_head_resident_id
      };

      if (editingId) {
        const response = await API.put(`/households/${editingId}/`, {
          ...payload,
          reason: updateReason.trim(),
        });
        setMessage(response.data?.message || "Household updated successfully.");
      } else {
        const response = await API.post("/households/", payload);
        setMessage(response.data?.message || "Household created successfully.");
      }
      setTimeout(() => setMessage(""), 3000);
      handleCloseDialog();
      setOpenConfirm(false);
      fetchHouseholds();
    } catch (error) {
      console.error("Failed to save household:", error);
      setErrorMsg(error.response?.data?.message || "Failed to save household.");
      setOpenConfirm(false);
      setOpenDialog(true);
    } finally {
      setLoading(false);
    }
  };

  const handleArchiveClick = (id) => {
    setArchiveTarget({ type: 'household', householdId: id, memberId: null });
    setArchiveReason("");
    setArchiveReasonError("");
    setOpenArchiveConfirm(true);
  };



  const overviewFields = [
    { label: "House Type", value: formData.tenure_type },
    { label: "House/Block/Lot No.", value: formData.house_block_lot_no },
    { label: "St/Purok/Sitio/Subd", value: formData.street_purok_sitio_subd },
    { label: "Barangay", value: formData.barangay },
    { label: "City/Municipality", value: formData.city_municipality },
    { label: "Province", value: formData.province },
    { label: "Household Family Head", value: residents.filter(r => r.id === formData.household_head_resident_id).map((r) => `${r.first_name || ""} ${r.last_name || ""}`.trim()).join("") },
    { label: "Household Family Members", value: residents.filter(r => formData.member_ids.includes(r.id)).map((r, i) => `${i + 1}. ${r.first_name || ""} ${r.last_name || ""}`.trim()).join("\n") },
  ];

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.tenure_type?.length) count += filters.tenure_type.length;
    if (filters.status?.length) count += filters.status.length;
    if (String(filters.familyCountCustom || "").trim() !== "") count += 1;
    else if (filters.familyCount?.length) count += filters.familyCount.length;
    if (String(filters.memberCountCustom || "").trim() !== "") count += 1;
    else if (filters.memberCount?.length) count += filters.memberCount.length;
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
          Household Management
        </Typography>
        <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
        <UnlinkedResidentsReview households={households} isAdmin={false} onLinked={fetchHouseholds} />
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => {
            setErrorMsg("");
            setFormData({
              house_block_lot_no: "",
              street_purok_sitio_subd: "",
              barangay: "Sto. Niño",
              city_municipality: "Quezon City",
              province: "Manila",
              tenure_type: "owned",
              status: "active",
              household_head_resident_id: null,
              member_ids: [],
            });
            setOpenDialog(true);
          }}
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
          Add Household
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
            placeholder="Search by head, street, household no..."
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
            label={`Total Households: ${filteredHouseholds.length}`}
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
                maxHeight: "min(78vh, 620px)",
                overflowY: "auto",
                overflowX: "hidden",
              }
            }
          }}
        >
          <Box
            sx={{
              p: { xs: 1.5, sm: 2 },
              width: "min(540px, calc(100vw - 24px))",
              boxSizing: "border-box",
              position: "relative",
            }}
          >
            {/* Row 1: Type | Status */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 1.25,
                alignItems: "stretch",
                mb: 1.25,
              }}
            >
              {[
                {
                  label: "Type",
                  name: "tenure_type",
                  options: ["owned", "rent"],
                },
                {
                  label: "Status",
                  name: "status",
                  options: ["active", "pending"],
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
                            textTransform: "capitalize",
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

            {/* Row 2: Families | Total Members | Sort Order */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
                gap: 1.25,
                alignItems: "stretch",
              }}
            >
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
                  Families
                </Typography>
                <FormGroup sx={{ flexGrow: 1 }}>
                  {[
                    { value: "1", label: "1 Family" },
                    { value: "2+", label: "2+ Families" },
                  ].map((opt) => (
                    <FormControlLabel
                      key={opt.value}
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
                          checked={Array.isArray(filters.familyCount) && filters.familyCount.includes(opt.value)}
                          onChange={() => {
                            setFilters((prev) => ({ ...prev, familyCountCustom: "" }));
                            handleFilterToggle("familyCount", opt.value);
                          }}
                        />
                      }
                      label={opt.label}
                    />
                  ))}
                </FormGroup>
                <TextField
                  size="small"
                  type="number"
                  inputProps={{ min: 1 }}
                  placeholder="Exact # (e.g. 3)"
                  value={filters.familyCountCustom}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      familyCountCustom: e.target.value,
                      familyCount: e.target.value ? [] : prev.familyCount,
                    }))
                  }
                  sx={{ mt: 0.75, width: "100%", bgcolor: "#fbf7f6", "& input": { py: 0.5, fontSize: "0.72rem" } }}
                />
              </Box>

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
                  Total Members
                </Typography>
                <FormGroup sx={{ flexGrow: 1 }}>
                  {[
                    { value: "1-3", label: "1 - 3 Members" },
                    { value: "4-6", label: "4 - 6 Members" },
                    { value: "7+", label: "7+ Members" },
                  ].map((opt) => (
                    <FormControlLabel
                      key={opt.value}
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
                          checked={Array.isArray(filters.memberCount) && filters.memberCount.includes(opt.value)}
                          onChange={() => {
                            setFilters((prev) => ({ ...prev, memberCountCustom: "" }));
                            handleFilterToggle("memberCount", opt.value);
                          }}
                        />
                      }
                      label={opt.label}
                    />
                  ))}
                </FormGroup>
                <TextField
                  size="small"
                  type="number"
                  inputProps={{ min: 1 }}
                  placeholder="Exact # (e.g. 5)"
                  value={filters.memberCountCustom}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      memberCountCustom: e.target.value,
                      memberCount: e.target.value ? [] : prev.memberCount,
                    }))
                  }
                  sx={{ mt: 0.75, width: "100%", bgcolor: "#fbf7f6", "& input": { py: 0.5, fontSize: "0.72rem" } }}
                />
              </Box>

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
                    tenure_type: [],
                    status: [],
                    familyCount: [],
                    familyCountCustom: "",
                    memberCount: [],
                    memberCountCustom: "",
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
        <Table sx={{ minWidth: 900 }}>
          <TableHead>
            <TableRow sx={{ backgroundColor: "#f8fafc" }}>
              {[
                "Household No",
                "Head of Family",
                "House #",
                "Street Name",
                "Families",
                "Actions",
              ].map((head) => (
                <TableCell
                  key={head}
                  align="center"
                  sx={{
                    fontWeight: 800,
                    color: "#334155",
                    borderBottom: "1px solid #e2e8f0",
                    py: 2,
                    fontSize: "0.85rem",
                    bgcolor: "#f8fafc",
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
                <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                  <CircularProgress size={32} sx={{ color: "#9F423C" }} />
                </TableCell>
              </TableRow>
            ) : filteredHouseholds.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  align="center"
                  sx={{ py: 4, color: "#64748b" }}
                >
                  No households found.
                </TableCell>
              </TableRow>
            ) : (
              filteredHouseholds.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((household) => (
                <TableRow
                  key={household.id}
                  sx={{
                    "&:hover": { bgcolor: "#f8fafc" },
                    transition: "background-color 0.15s ease",
                    "&:last-child td, &:last-child th": { border: 0 },
                  }}
                >
                  <TableCell
                    align="center"
                    sx={{
                      color: "#334155",
                      py: 2,
                      borderBottom: "1px solid #f1f5f9",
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
                    {household.house_block_lot_no || "N/A"}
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
                    {household.street_purok_sitio_subd || "N/A"}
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
                    {household.household_head_resident ? new Set([
                      household.household_head_resident.id,
                      ...(household.member_relationships || []).map(m => m.family_head_id).filter(Boolean)
                    ]).size : 0}
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{ py: 2.5, borderBottom: "1px solid #eee" }}
                  >
                    <IconButton
                      size="small"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        handleOpenReview(household);
                      }}
                    >
                      <VisibilityOutlinedIcon />
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        handleArchiveClick(household.id);
                      }}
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
        {filteredHouseholds.length > 0 && (
          <TablePagination
            rowsPerPageOptions={[5, 10, 25, 50]}
            component="div"
            count={filteredHouseholds.length}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={handleChangePage}
            onRowsPerPageChange={handleChangeRowsPerPage}
          />
        )}
      </Paper>

      <Dialog
        open={openDialog}
        onClose={(e, reason) => {
          if (reason !== "backdropClick") {
            handleCloseDialog();
          }
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogContent sx={{ ...dialogContentSx, position: "relative" }}>
          <IconButton
            onClick={handleCloseDialog}
            sx={{ position: "absolute", left: 16, top: 16, color: "#555" }}
          >
            <ArrowBackIcon />
          </IconButton>
          <Typography variant="h5" sx={{ ...dialogHeaderSx, color: "#000", mt: 1 }}>
            {editingId ? "EDIT HOUSEHOLD" : "ADD HOUSEHOLD"}
          </Typography>

          {errorMsg && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
              {errorMsg}
            </Alert>
          )}

          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <Box sx={sectionCardSx}>
              <Typography variant="body2" sx={{ ...fieldLabelSx, color: errors.household_head_resident_id ? "#d32f2f" : "#222" }}>
                Household Family Head
              </Typography>
              <Autocomplete
                options={residents.filter(r => !formData.member_ids.includes(r.id))}
                value={residents.find(r => r.id === formData.household_head_resident_id) || null}
                onChange={(_, value) => {
                  setFormData((prev) => ({ ...prev, household_head_resident_id: value ? value.id : null }));
                  if (value) {
                    setErrors((prev) => ({ ...prev, household_head_resident_id: null }));
                    setErrorMsg("");
                  }
                }}
                getOptionLabel={getResidentLabel}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                renderOption={(props, option) => {
                  const { key, ...optionProps } = props;
                  return (
                    <li key={option.id} {...optionProps}>
                      {getResidentLabel(option)}
                    </li>
                  );
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Select head"
                    sx={textFieldSx(!!errors.household_head_resident_id)}
                    error={!!errors.household_head_resident_id}
                  />
                )}
              />
              {errors.household_head_resident_id && (
                <Typography variant="caption" color="error" sx={{ ml: 2, mt: 0.5, display: "block" }}>
                  This is required
                </Typography>
              )}

              <Typography variant="body2" sx={{ ...fieldLabelSx, color: errors.member_ids ? "#d32f2f" : "#222", mt: 2 }}>
                Household Family Members
              </Typography>
              <Autocomplete
                multiple
                filterSelectedOptions
                options={residents.filter(r => r.id !== formData.household_head_resident_id)}
                value={residents.filter((resident) =>
                  formData.member_ids.includes(resident.id),
                )}
                onChange={(_, values) => {
                  setFormData((prev) => ({ ...prev, member_ids: values.map((item) => item.id) }));
                  if (values.length > 0) {
                    setErrors((prev) => ({ ...prev, member_ids: null }));
                    setErrorMsg("");
                  }
                }}
                getOptionLabel={getResidentLabel}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                renderOption={(props, option) => {
                  const { key, ...optionProps } = props;
                  return (
                    <li key={option.id} {...optionProps}>
                      {getResidentLabel(option)}
                    </li>
                  );
                }}
                renderTags={(tagValue, getTagProps) =>
                  tagValue.map((option, index) => {
                    const { key, ...tagProps } = getTagProps({ index });
                    return (
                      <Chip
                        key={option.id}
                        label={getResidentLabel(option)}
                        {...tagProps}
                      />
                    );
                  })
                }
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Select members"
                    sx={textFieldSx(!!errors.member_ids)}
                    error={!!errors.member_ids}
                  />
                )}
              />
            </Box>

            <Box sx={sectionCardSx}>
              <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <Box>
                  <Typography variant="body2" sx={{ ...fieldLabelSx, color: errors.tenure_type ? "#d32f2f" : "#222" }}>
                    House Type
                  </Typography>
                  <TextField
                    select
                    name="tenure_type"
                    value={formData.tenure_type}
                    onChange={handleInputChange}
                    fullWidth
                    variant="outlined"
                    sx={textFieldSx(!!errors.tenure_type)}
                    error={!!errors.tenure_type}
                  >
                    <MenuItem value="owned">Owned</MenuItem>
                    <MenuItem value="rent">Rent</MenuItem>
                  </TextField>
                  {errors.tenure_type && (
                    <Typography variant="caption" color="error" sx={{ ml: 2, mt: 0.5, display: "block" }}>
                      This is required
                    </Typography>
                  )}
                </Box>

                <Box>
                  <Typography variant="body2" sx={{ ...fieldLabelSx, color: errors.house_block_lot_no ? "#d32f2f" : "#222" }}>
                    House/Block/Lot No.
                  </Typography>
                  <ResidentAddressSuggestions
                    residents={residents}
                    field="house"
                    value={formData.house_block_lot_no}
                    onType={(value) => setFormData((prev) => ({ ...prev, house_block_lot_no: value }))}
                    onSelect={({ house, street }) => {
                      setFormData((prev) => ({ ...prev, house_block_lot_no: house, street_purok_sitio_subd: street }));
                      setErrors((prev) => ({ ...prev, house_block_lot_no: null, street_purok_sitio_subd: null }));
                    }}
                    sx={textFieldSx(!!errors.house_block_lot_no)}
                    error={!!errors.house_block_lot_no}
                  />
                  {errors.house_block_lot_no && (
                    <Typography variant="caption" color="error" sx={{ ml: 2, mt: 0.5, display: "block" }}>
                      This is required
                    </Typography>
                  )}
                </Box>

                <Box>
                  <Typography variant="body2" sx={{ ...fieldLabelSx, color: errors.street_purok_sitio_subd ? "#d32f2f" : "#222" }}>
                    St/Purok/Sitio/Subd
                  </Typography>
                  <ResidentAddressSuggestions
                    residents={residents}
                    field="street"
                    value={formData.street_purok_sitio_subd}
                    onType={(value) => setFormData((prev) => ({ ...prev, street_purok_sitio_subd: value }))}
                    onSelect={({ house, street }) => {
                      setFormData((prev) => ({ ...prev, house_block_lot_no: house, street_purok_sitio_subd: street }));
                      setErrors((prev) => ({ ...prev, house_block_lot_no: null, street_purok_sitio_subd: null }));
                    }}
                    sx={textFieldSx(!!errors.street_purok_sitio_subd)}
                    error={!!errors.street_purok_sitio_subd}
                  />
                  {errors.street_purok_sitio_subd && (
                    <Typography variant="caption" color="error" sx={{ ml: 2, mt: 0.5, display: "block" }}>
                      This is required
                    </Typography>
                  )}
                </Box>

                <Box>
                  <Typography variant="body2" sx={{ ...fieldLabelSx, color: errors.barangay ? "#d32f2f" : "#222" }}>
                    Barangay
                  </Typography>
                  <TextField
                    name="barangay"
                    value={formData.barangay}
                    onChange={handleInputChange}
                    fullWidth
                    variant="outlined"
                    sx={textFieldSx(!!errors.barangay)}
                    error={!!errors.barangay}
                  />
                  {errors.barangay && (
                    <Typography variant="caption" color="error" sx={{ ml: 2, mt: 0.5, display: "block" }}>
                      This is required
                    </Typography>
                  )}
                </Box>

                <Box>
                  <Typography variant="body2" sx={{ ...fieldLabelSx, color: errors.city_municipality ? "#d32f2f" : "#222" }}>
                    City/Municipality
                  </Typography>
                  <TextField
                    name="city_municipality"
                    value={formData.city_municipality}
                    onChange={handleInputChange}
                    fullWidth
                    variant="outlined"
                    sx={textFieldSx(!!errors.city_municipality)}
                    error={!!errors.city_municipality}
                  />
                  {errors.city_municipality && (
                    <Typography variant="caption" color="error" sx={{ ml: 2, mt: 0.5, display: "block" }}>
                      This is required
                    </Typography>
                  )}
                </Box>

                <Box>
                  <Typography variant="body2" sx={{ ...fieldLabelSx, color: errors.province ? "#d32f2f" : "#222" }}>
                    Province
                  </Typography>
                  <TextField
                    name="province"
                    value={formData.province}
                    onChange={handleInputChange}
                    fullWidth
                    variant="outlined"
                    sx={textFieldSx(!!errors.province)}
                    error={!!errors.province}
                  />
                  {errors.province && (
                    <Typography variant="caption" color="error" sx={{ ml: 2, mt: 0.5, display: "block" }}>
                      This is required
                    </Typography>
                  )}
                </Box>

              </Box>
            </Box>

            <Box sx={{ display: "flex", justifyContent: "center", gap: 2, mt: 4 }}>
              <Button
                onClick={handleCloseDialog}
                variant="outlined"
                sx={{
                  borderColor: "#9F423C",
                  color: "#9F423C",
                  fontWeight: "bold",
                  fontSize: "0.95rem",
                  py: 1.25,
                  px: 5,
                  borderRadius: 3,
                  textTransform: "none",
                  "&:hover": { borderColor: "#803430", bgcolor: "rgba(159, 66, 60, 0.06)" },
                }}
              >
                Close
              </Button>
              <Button onClick={handleAddClick} variant="contained" sx={formBtnSx}>
                {editingId ? "Update" : "Add"}
              </Button>
            </Box>
          </Box>
        </DialogContent>
      </Dialog>

      <Dialog
        open={openOverview}
        onClose={(e, reason) => {
          if (reason !== "backdropClick") {
            setOpenOverview(false);
          }
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogContent sx={{ ...dialogContentSx, position: "relative" }}>
          <IconButton
            onClick={() => {
              setOpenOverview(false);
              setOpenDialog(true);
            }}
            sx={{
              position: "absolute",
              top: 24,
              left: 24,
              color: "#000",
              "&:hover": { bgcolor: "rgba(0, 0, 0, 0.08)" },
            }}
          >
            <ArrowBackIcon />
          </IconButton>

          <Typography variant="h5" sx={{ ...dialogHeaderSx, color: "#000" }}>
            {editingId ? "UPDATE OVERVIEW" : "OVERVIEW"}
          </Typography>

          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            {overviewFields.map((field, idx) => (
              <Box key={idx}>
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
                      padding: "0",
                      "& fieldset": { borderColor: "#D4A5A5", borderWidth: 1 },
                      "& input, & textarea": {
                        color: "#000",
                        fontSize: "0.95rem",
                        padding: "10px 14px",
                        fontWeight: 500,
                      },
                    },
                  }}
                  multiline={field.label === "Reason" || field.label === "Household Family Members"}
                  minRows={field.label === "Reason" || field.label === "Household Family Members" ? 3 : undefined}
                />
              </Box>
            ))}
          </Box>

          <Box sx={{ display: "flex", justifyContent: "center", gap: 2, mt: 4 }}>
            <Button
              onClick={() => {
                setOpenOverview(false);
                handleCloseDialog();
              }}
              variant="outlined"
              sx={{
                borderColor: "#9F423C",
                color: "#9F423C",
                fontWeight: "bold",
                fontSize: "0.95rem",
                py: 1.25,
                px: 5,
                borderRadius: 3,
                textTransform: "none",
                "&:hover": { borderColor: "#803430", bgcolor: "rgba(159, 66, 60, 0.06)" },
              }}
            >
              Close
            </Button>
            <Button
              onClick={handleSubmitHousehold}
              variant="contained"
              sx={formBtnSx}
            >
              Submit
            </Button>
          </Box>
        </DialogContent>
      </Dialog>

      <Dialog
        open={openConfirm}
        onClose={() => {
          if (!loading) {
            setOpenConfirm(false);
            setOpenOverview(true);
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
            {editingId ? "UPDATE HOUSEHOLD" : "ADD HOUSEHOLD"}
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
                bgcolor: "#9F423C",
                color: "#fff",
                fontWeight: "bold",
                px: 4,
                py: 1,
                borderRadius: "8px",
                "&:hover": { bgcolor: "#7A332F" },
              }}
            >
              {loading ? (
                <CircularProgress size={24} color="inherit" />
              ) : (
                "Proceed"
              )}
            </Button>
            <Button
              onClick={() => {
                if (!loading) {
                  setOpenConfirm(false);
                  setOpenOverview(true);
                }
              }}
              variant="outlined"
              disabled={loading}
              sx={{
                color: "#9F423C",
                borderColor: "#9F423C",
                fontWeight: "bold",
                px: 4,
                py: 1,
                borderRadius: "8px",
                "&:hover": {
                  borderColor: "#7A332F",
                  bgcolor: "rgba(159, 66, 60, 0.04)",
                },
              }}
            >
              Cancel
            </Button>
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
          <Typography variant="h5" sx={{ ...dialogHeaderSx, color: "#000" }}>
            Household Review
          </Typography>
          {selectedHousehold && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <IconButton
                size="small"
                sx={{ position: 'absolute', top: 12, right: 12 }}
                onClick={() => {
                  setEditingAddress((prev) => !prev);
                  if (!editingAddress) {
                    setAddressDraft({
                      tenure_type: selectedHousehold.tenure_type || "owned",
                      house_block_lot_no: selectedHousehold.house_block_lot_no || "",
                      street_purok_sitio_subd: selectedHousehold.street_purok_sitio_subd || "",
                      barangay: selectedHousehold.barangay || "",
                      city_municipality: selectedHousehold.city_municipality || "",
                      province: selectedHousehold.province || "",
                    });
                  }
                }}
              >
                <EditIcon />
              </IconButton>

              <Box sx={sectionCardSx}>
                <Box sx={{ mb: 2.5 }}>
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

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box>
                    <Typography variant="body2" sx={fieldLabelSx}>
                      House Type
                    </Typography>
                    <TextField
                      select={editingAddress}
                      fullWidth
                      value={editingAddress ? addressDraft.tenure_type : (selectedHousehold.tenure_type === 'owned' ? 'Owned' : selectedHousehold.tenure_type === 'rent' ? 'Rent' : 'N/A')}
                      onChange={editingAddress ? ((e) => setAddressDraft({ ...addressDraft, tenure_type: e.target.value })) : undefined}
                      inputProps={{ readOnly: !editingAddress }}
                      sx={textFieldSx(false)}
                    >
                      {editingAddress && [
                        <MenuItem key="owned" value="owned">Owned</MenuItem>,
                        <MenuItem key="rent" value="rent">Rent</MenuItem>
                      ]}
                    </TextField>
                  </Box>

                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                    <Box>
                      <Typography variant="body2" sx={fieldLabelSx}>
                        House/Block/Lot No.
                      </Typography>
                      <TextField
                        fullWidth
                        value={editingAddress ? addressDraft.house_block_lot_no : (selectedHousehold.house_block_lot_no || "N/A")}
                        onChange={editingAddress ? ((e) => setAddressDraft({ ...addressDraft, house_block_lot_no: e.target.value })) : undefined}
                        inputProps={{ readOnly: !editingAddress }}
                        sx={textFieldSx(false)}
                      />
                    </Box>

                    <Box>
                      <Typography variant="body2" sx={fieldLabelSx}>
                        St/Purok/Sitio/Subd
                      </Typography>
                      <TextField
                        fullWidth
                        value={editingAddress ? addressDraft.street_purok_sitio_subd : (selectedHousehold.street_purok_sitio_subd || "N/A")}
                        onChange={editingAddress ? ((e) => setAddressDraft({ ...addressDraft, street_purok_sitio_subd: e.target.value })) : undefined}
                        inputProps={{ readOnly: !editingAddress }}
                        sx={textFieldSx(false)}
                      />
                    </Box>
                  </Box>

                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                    <Box>
                      <Typography variant="body2" sx={fieldLabelSx}>
                        Barangay
                      </Typography>
                      <TextField
                        fullWidth
                        value={editingAddress ? addressDraft.barangay : (selectedHousehold.barangay || "N/A")}
                        onChange={editingAddress ? ((e) => setAddressDraft({ ...addressDraft, barangay: e.target.value })) : undefined}
                        inputProps={{ readOnly: !editingAddress }}
                        sx={textFieldSx(false)}
                      />
                    </Box>

                    <Box>
                      <Typography variant="body2" sx={fieldLabelSx}>
                        City/Municipality
                      </Typography>
                      <TextField
                        fullWidth
                        value={editingAddress ? addressDraft.city_municipality : (selectedHousehold.city_municipality || "N/A")}
                        onChange={editingAddress ? ((e) => setAddressDraft({ ...addressDraft, city_municipality: e.target.value })) : undefined}
                        inputProps={{ readOnly: !editingAddress }}
                        sx={textFieldSx(false)}
                      />
                    </Box>
                  </Box>

                  <Box>
                    <Typography variant="body2" sx={fieldLabelSx}>
                      Province
                    </Typography>
                    <TextField
                      fullWidth
                      value={editingAddress ? addressDraft.province : (selectedHousehold.province || "N/A")}
                      onChange={editingAddress ? ((e) => setAddressDraft({ ...addressDraft, province: e.target.value })) : undefined}
                      inputProps={{ readOnly: !editingAddress }}
                      sx={textFieldSx(false)}
                    />
                  </Box>

                  <Box>
                    <Typography variant="body2" sx={fieldLabelSx}>
                      Address
                    </Typography>
                    {(() => {
                      const source = editingAddress ? addressDraft : selectedHousehold;
                      const parts = [
                        source.house_block_lot_no,
                        source.street_purok_sitio_subd,
                        source.barangay,
                        source.city_municipality,
                        source.province
                      ];
                      const computedAddr = parts
                        .map((part) => String(part || "").trim())
                        .filter(Boolean)
                        .filter((item, index, arr) => arr.findIndex(x => x.toLowerCase() === item.toLowerCase()) === index)
                        .join(", ");
                      return (
                        <TextField
                          fullWidth
                          value={computedAddr || "N/A"}
                          inputProps={{ readOnly: true }}
                          multiline
                          rows={2}
                          sx={textFieldSx(false)}
                        />
                      );
                    })()}
                  </Box>
                </Box>
              </Box>

              <Box>
                <Box sx={{ display: 'grid', alignItems: 'center', mb: 2 }}>
                  <Typography variant="body2" sx={fieldLabelSx}>
                    Families in This Household ({computeFamilyGroups(selectedHousehold).length})
                  </Typography>

                </Box>
                {message && !openFamilyDialog && <Alert severity="success" sx={{ mb: 2, '& .MuiAlert-icon': { display: 'none' } }}>{message}</Alert>}
                {errorMsg && !openFamilyDialog && <Alert severity="error" sx={{ mb: 2, '& .MuiAlert-icon': { display: 'none' } }}>{errorMsg}</Alert>}
                {computeFamilyGroups(selectedHousehold).length === 0 ? (
                  <Typography sx={{ color: '#666' }}>No families assigned.</Typography>
                ) : (
                  <List sx={{ mt: 1, display: 'grid', gap: 1.5, p: 0 }}>
                    {computeFamilyGroups(selectedHousehold).map((family, idx) => (
                      <ListItem key={family.headId} disableGutters sx={{ p: { xs: 2, sm: 2.5 }, border: '1px solid #d9aaa6', borderLeft: '4px solid #9F423C', borderRadius: 2, bgcolor: '#fffaf9', boxShadow: '0 2px 8px rgba(75, 29, 29, 0.06)' }}>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, width: '100%', alignItems: 'center', justifyContent: 'space-between' }}>
                          <ListItemText
                            primary={family.headResident ? family.headResident.first_name + ' ' + family.headResident.last_name : `Family ${idx + 1}`}
                            secondary={family.headResident ? `${Number(family.headId) === Number(selectedHousehold.household_head_resident?.id) ? "Household Head" : "Family Head"} - ${family.members.length} ${family.members.length === 1 ? "member" : "members"}` : "Head not selected"}
                            primaryTypographyProps={{ sx: { fontWeight: 800, color: '#29211f', fontSize: '1rem' } }}
                            secondaryTypographyProps={{ sx: { color: '#6b4f4b', mt: 0.4, fontWeight: 600 } }}
                          />
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                            <Button
                              onClick={() => {
                                setMessage('');
                                setErrorMsg('');
                                handleOpenFamilyView(family.headResident, idx + 1);
                              }}
                              variant="outlined" size="small" sx={{ color: '#9F423C', borderColor: '#9F423C', fontWeight: 700, textTransform: 'none', borderRadius: 2, minWidth: 72, minHeight: 40 }}>
                              View
                            </Button>
                            <Button
                              onClick={() => {
                                // Need to archive the family head which also orphans their family, backend should handle
                                handleArchiveMemberClick(selectedHousehold.id, family.headId, 'family');
                              }}
                              variant="outlined"
                              size="small"
                              sx={{ color: '#9F423C', borderColor: '#d9aaa6', fontWeight: 700, textTransform: 'none', borderRadius: 2, minWidth: 88, minHeight: 40 }}
                            >
                              Remove
                            </Button>
                          </Box>
                        </Box>
                      </ListItem>
                    ))}
                  </List>
                )}
                <Box sx={{ display: 'flex', justifyContent: 'flex-start', mt: 1 }}>
                  <Button
                    variant="outlined"
                    startIcon={<AddIcon />}
                    onClick={() => {
                      setSubFamilyHeadToAdd(null);
                      setSubFamilyRelation("Renter");
                      setOpenAddSubFamilyDialog(true);
                    }}
                    sx={{ textTransform: 'none', borderRadius: 2, fontWeight: 700, borderColor: '#000', color: '#000' }}
                  >
                    Add Sub-Family / Renter
                  </Button>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', mt: 4 }}>
                {editingAddress ? (
                  <>
                    <Button
                      onClick={async () => {
                        try {
                          setLoading(true);
                          const parts = [
                            addressDraft.house_block_lot_no,
                            addressDraft.street_purok_sitio_subd,
                            addressDraft.barangay,
                            addressDraft.city_municipality,
                            addressDraft.province,
                          ];
                          const computedAddress = parts
                            .map((part) => String(part || "").trim())
                            .filter(Boolean)
                            .filter((item, index, arr) => arr.findIndex(x => x.toLowerCase() === item.toLowerCase()) === index)
                            .join(", ");

                          await API.put(`/households/${selectedHousehold.id}/`, {
                            ...addressDraft,
                            address: computedAddress,
                          });
                          setMessage('Household updated successfully.');
                          setTimeout(() => setMessage(''), 3000);
                          setEditingAddress(false);
                          fetchHouseholds();
                        } catch (err) {
                          console.error(err);
                          setErrorMsg('Failed to update household details.');
                          setTimeout(() => setErrorMsg(''), 3000);
                        } finally {
                          setLoading(false);
                        }
                      }}
                      variant="contained"
                      sx={formBtnSx}
                    >
                      Save
                    </Button>
                    <Button
                      onClick={() => setEditingAddress(false)}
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
                  </>
                ) : (
                  <>
                    <Button
                      onClick={() => handleArchiveClick(selectedHousehold.id)}
                      variant="outlined"
                      color="error"
                      sx={{ fontWeight: 600, px: 3, textTransform: 'none', borderRadius: 2 }}
                    >
                      Archive Household
                    </Button>
                    <Button onClick={handleCloseReview} variant="contained" sx={formBtnSx}>
                      Close
                    </Button>
                  </>
                )}
              </Box>
            </Box>
          )}
        </DialogContent>
      </Dialog>

      {/* Family view/edit dialog */}
      <Dialog
        open={openFamilyDialog}
        onClose={(e, reason) => {
          if (reason === "backdropClick") return;
          handleCloseFamilyDialog(false);
        }}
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
              <svg style={{ width: 20, height: 20 }} viewBox="0 0 24 24"><path fill="currentColor" d="M20,11H7.83l5.59-5.59L12,4l-8,8l8,8l1.41-1.41L7.83,13H20V11Z" /></svg>
            </IconButton>
            <Typography variant="h6" sx={{ fontWeight: 700, textAlign: 'center', color: '#222' }}>{getFamilyLabel(selectedFamilyNo)}</Typography>
            <IconButton onClick={() => setFamilyEditMode((p) => !p)}>
              <EditIcon />
            </IconButton>
          </Box>
          {message && <Alert severity="success" sx={{ mb: 2, '& .MuiAlert-icon': { display: 'none' } }}>{message}</Alert>}
          {errorMsg && <Alert severity="error" sx={{ mb: 2, '& .MuiAlert-icon': { display: 'none' } }}>{errorMsg}</Alert>}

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
                        sx={formBtnSx}
                        onClick={async () => {
                          if (!replacementHeadId) return;
                          if (!replacementRelation.trim()) {
                            setErrorMsg('Relation of the past family head to the new family head is required.');
                            return;
                          }
                          try {
                            setLoading(true);
                            const memberRelationships = (selectedHousehold?.members || []).map((member) => ({
                              resident_id: member.id,
                              relationship:
                                Number(member.id) === Number(selectedFamily?.id)
                                  ? replacementRelation.trim()
                                  : getMemberRelationship(selectedHousehold, member),
                            }));
                            const res = await API.put(`/households/${selectedHousehold.id}/`, {
                              household_head_resident_id: replacementHeadId,
                              member_ids: (selectedHousehold?.members || []).map((member) => member.id),
                              member_relationships: memberRelationships,
                            });
                            //update selectedHousehold immediately
                            if (res.data?.household) {
                              const updated = res.data.household;
                              setSelectedHousehold(updated);
                              setHouseholds((prev) =>
                                prev.map((h) => (h.id === updated.id ? updated : h))
                              );
                              // Update selectedFamily to the new head so the dialog shows correct members
                              const newHeadResident = (updated.members || []).find(
                                (m) => Number(m.id) === Number(replacementHeadId)
                              );
                              if (newHeadResident) setSelectedFamily(newHeadResident);
                            } else {
                              fetchHouseholds();
                            }
                            setMessage('Family head replaced successfully.');
                            setTimeout(() => setMessage(''), 3000);
                            setFamilyReplaceMode(false);
                            setReplacementHeadId('');
                            setReplacementRelation('');

                          } catch (err) {
                            console.error(err);
                            setErrorMsg('Failed to replace family head.');
                            setTimeout(() => setErrorMsg(''), 3000);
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

              {(() => {
                const ids = new Set(getFamilyMembersForHead(selectedHousehold, selectedFamily).map((member) => Number(member.id)));
                const heads = (selectedHousehold?.member_relationships || []).filter((rel) =>
                  ids.has(Number(rel.resident_id)) && String(rel.relationship || '').trim().toLowerCase() === 'head of the family'
                );
                return heads.length > 1 ? <Alert severity="warning">This family has {heads.length} members marked as head. Review their relationships and keep one head.</Alert> : null;
              })()}
              <Box sx={sectionCardSx}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1, pb: 1, borderBottom: '1px solid #E9D3D3', color: '#9F423C' }}>
                  Family Members
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: familyEditMode ? 'minmax(130px, 1fr) minmax(140px, 1fr) minmax(180px, auto)' : '50% 50%',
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
                            <Box sx={{ display: 'grid', gridTemplateColumns: familyEditMode ? 'minmax(130px, 1fr) minmax(140px, 1fr) minmax(180px, auto)' : '50% 50%', columnGap: 2, alignItems: 'center' }}>
                              <Typography variant="body2" sx={{ color: '#222', fontWeight: 700, lineHeight: 1.35 }}>
                                {getResidentLabel(m)}
                              </Typography>
                              <Typography variant="body2" sx={{ color: '#222', fontWeight: 600, lineHeight: 1.35 }}>
                                {Number(m.id) === Number(selectedFamily?.id) ? 'Head of the Family' : getMemberRelationship(selectedHousehold, m)}
                              </Typography>
                              {familyEditMode && (
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 1 }}>
                                  {Number(m.id) !== Number(selectedFamily?.id) && (
                                    <Button variant="outlined" size="small" onClick={() => {
                                      setMemberToUpdate(m);
                                      setUpdatedRelation(getMemberRelationship(selectedHousehold, m) === 'Head of the Family' ? '' : getMemberRelationship(selectedHousehold, m));
                                      setUpdateMemberReason('');
                                      setErrorMsg('');
                                    }} sx={{ color: '#9F423C', borderColor: '#9F423C', fontWeight: 700, textTransform: 'none' }}>
                                      Update
                                    </Button>
                                  )}
                                  {Number(m.id) !== Number(selectedFamily?.id) && (
                                    <Button
                                      onClick={() => handleArchiveMemberClick(selectedHousehold.id, m.id)}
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

                {familyEditMode && memberToUpdate && (
                  <Box sx={{ mt: 2, p: 2, border: '1px solid #d9aaa6', borderRadius: 2, bgcolor: '#fffaf9', display: 'grid', gap: 2 }}>
                    <Typography fontWeight={700} color="#9F423C">Update Relationship: {getResidentLabel(memberToUpdate)}</Typography>
                    <Autocomplete freeSolo options={['Spouse', 'Son', 'Daughter', 'Parent', 'Sibling', 'Grandchild', 'Renter', 'Other']}
                      value={updatedRelation} onInputChange={(_, value) => setUpdatedRelation(value)}
                      renderInput={(params) => <TextField {...params} label="Relationship to Family Head" helperText="To change the head, use Replace Head above." fullWidth />} />
                    <TextField label="Reason for Update" required multiline minRows={2} value={updateMemberReason}
                      onChange={(event) => setUpdateMemberReason(event.target.value)} fullWidth />
                    <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                      <Button onClick={() => { setMemberToUpdate(null); setUpdatedRelation(''); setUpdateMemberReason(''); }} variant="outlined" sx={{ textTransform: 'none' }}>Cancel</Button>
                      <Button onClick={handleUpdateMemberRelationship} disabled={loading || !updatedRelation.trim() || !updateMemberReason.trim()}
                        variant="contained" sx={formBtnSx}>Save Update</Button>
                    </Box>
                  </Box>
                )}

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
                    <Button
                      onClick={() => { setFamilyEditMode(false); }}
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
                    <Button onClick={handleAddMemberToHousehold} variant="contained" sx={formBtnSx} disabled={!memberToAdd || !memberRelation.trim()}>Save</Button>
                  </Box>
                )}
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", pb: 3, pt: 0 }}>
          <Button
            variant="contained"
            onClick={() => handleCloseFamilyDialog(false)}
            sx={formBtnSx}
          >
            Close
          </Button>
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
        disableRestoreFocus
        PaperProps={{ sx: { borderRadius: 3, p: 2 } }}
      >
        <DialogTitle sx={{ textAlign: "center", pb: 1 }}>
          <Typography variant="h6" component="div" sx={{ fontWeight: 800, color: "#000" }}>
            {archiveTarget.type === 'household' ? 'ARCHIVE HOUSEHOLD' : archiveTarget.type === 'family' ? 'REMOVE FAMILY' : 'REMOVE MEMBER'}
          </Typography>
        </DialogTitle>
        <DialogContent sx={{ textAlign: "center", pt: 1, pb: 2 }}>
          <Typography sx={{ color: "#555", mb: 2 }}>
            Are you sure you want to {archiveTarget.type === 'household' ? 'archive' : 'remove'}{" "}
            <Typography
              component="span"
              sx={{ fontWeight: "bold", color: "#333" }}
            >
              this {archiveTarget.type === 'household' ? 'household' : archiveTarget.type === 'family' ? 'family' : 'member'}
            </Typography>
            ?
          </Typography>
          {archiveTarget.type === 'household' && (
            <TextField
              label="Reason for Archiving (Required)"
              placeholder="Enter the reason for archiving this household..."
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
          )}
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
            disabled={loading || (archiveTarget.type === 'household' && !archiveReason.trim())}
            sx={{ borderRadius: 2, px: 4, bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" } }}
          >
            {loading ? <CircularProgress size={24} sx={{ color: "#fff" }} /> : (archiveTarget.type === 'household' ? "Archive" : "Remove")}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ===== Add Sub-Family/Renter Dialog ===== */}
      <Dialog
        open={openAddSubFamilyDialog}
        onClose={() => setOpenAddSubFamilyDialog(false)}
        PaperProps={{
          sx: {
            borderRadius: 3,
            border: "1px solid #D4A5A5",
            boxShadow: "0 8px 32px rgba(0,0,0,0.15)",
            minWidth: "320px",
            maxWidth: "400px",
            p: 1,
          },
        }}
      >
        <DialogTitle sx={{ textAlign: "center", pb: 1, pt: 3 }}>
          <Typography variant="h6" component="div" sx={{ fontWeight: 800, color: "#000" }}>
            ADD SUB-FAMILY / RENTER
          </Typography>
        </DialogTitle>
        <DialogContent sx={{ pt: 1, pb: 3 }}>
          {errorMsg && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
              {errorMsg}
            </Alert>
          )}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <Autocomplete
              options={getHouseholdMemberOptions()}
              value={subFamilyHeadToAdd}
              getOptionLabel={(o) => `${o.first_name || ''} ${o.last_name || ''}`.trim()}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              onChange={(_, value) => setSubFamilyHeadToAdd(value)}
              renderInput={(params) => <TextField {...params} label="Select Resident" sx={textFieldSx(false)} />}
            />
            <TextField
              select
              label="Relationship to Household"
              value={subFamilyRelation}
              onChange={(e) => setSubFamilyRelation(e.target.value)}
              fullWidth
              sx={textFieldSx(false)}
            >
              <MenuItem value="Sub-Family">Sub-Family</MenuItem>
              <MenuItem value="Renter">Renter</MenuItem>
              <MenuItem value="Boarder">Boarder</MenuItem>
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", pb: 3, gap: 2 }}>
          <Button
            onClick={() => setOpenAddSubFamilyDialog(false)}
            variant="outlined"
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
          <Button
            onClick={handleAddSubFamily}
            disabled={!subFamilyHeadToAdd || !subFamilyRelation.trim() || loading}
            variant="contained"
            sx={{
              bgcolor: "#9F423C",
              color: "#fff",
              fontWeight: "bold",
              px: 4,
              borderRadius: "8px",
              "&:hover": { bgcolor: "#7A332F" },
            }}
          >
            {loading ? <CircularProgress size={24} color="inherit" /> : "Save"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Floating Notification Toast */}
      <Snackbar
        open={Boolean(message)}
        autoHideDuration={4000}
        onClose={() => setMessage("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert severity="success" variant="filled" onClose={() => setMessage("")}>
          {message}
        </Alert>
      </Snackbar>
      <Snackbar
        open={Boolean(errorMsg && !openDialog && !openArchiveConfirm)}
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

export default SuperAdminHouseholds;
