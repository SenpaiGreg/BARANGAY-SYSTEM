import { useEffect, useState } from "react";
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Paper, TextField, Typography } from "@mui/material";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import CloseIcon from "@mui/icons-material/Close";
import API from "../api/axiosConfig";

export default function UnlinkedResidentsReview({ households, isAdmin, onLinked }) {
  const [residents, setResidents] = useState([]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [householdId, setHouseholdId] = useState("");
  const [relationship, setRelationship] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const visibleResidents = residents.filter((resident) =>
    `${resident.name || ""} ${resident.resident_no || ""} ${resident.address || ""}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  const refresh = async () => {
    try {
      const response = await API.get("/households/unlinked-residents/");
      setResidents(response.data.residents || []);
    } catch {
      setError("Could not load residents without a household.");
    }
  };

  useEffect(() => { refresh(); }, []);

  const close = () => {
    setSearch("");
    setOpen(false);
    setSelected(null);
    setHouseholdId("");
    setRelationship("");
    setReason("");
    setError("");
  };

  const submit = async () => {
    if (!householdId || !relationship.trim() || (isAdmin && !reason.trim())) {
      setError(isAdmin ? "Choose a household, enter the relationship, and explain your request." : "Choose a household and enter the relationship.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await API.post("/households/unlinked-residents/", {
        resident_id: selected.id, household_id: householdId,
        relationship: relationship.trim(), reason: reason.trim(),
      });
      setNotice(response.data.message);
      if (!isAdmin) await refresh();
      onLinked?.();
      close();
    } catch (err) {
      setError(err.response?.data?.message || "Could not submit the household link.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button variant="outlined" startIcon={<PeopleOutlineIcon />} onClick={() => { setNotice(""); setError(""); refresh(); setOpen(true); }}
        sx={{ borderColor: "#9F423C", color: "#9F423C", borderRadius: "8px", px: 2, py: 1.1,
          textTransform: "none", fontWeight: 700, "&:hover": { borderColor: "#803430", bgcolor: "#fff5f4" } }}>
        Residents Without a Household ({residents.length})
      </Button>
      <Dialog open={open} onClose={close} fullWidth maxWidth="md" PaperProps={{ sx: { borderRadius: 3, border: "1px solid #EDD9D9", bgcolor: "#fff", boxShadow: "0 6px 22px rgba(159,66,60,0.08)", maxHeight: "min(90dvh, 850px)" } }}>
        <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, color: "#1e293b", py: 2 }}>
          <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
            <Typography variant="h6" component="span" fontWeight={800}>Residents Without a Household</Typography>
            <Chip size="small" label={residents.length} sx={{ bgcolor: "#fff1ef", color: "#9F423C", fontWeight: 700 }} />
          </Box>
          <IconButton onClick={close} aria-label="Close" sx={{ color: "#9F423C" }}><CloseIcon /></IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ borderColor: "#f1e2e0", px: { xs: 2, sm: 3 } }}>
          {!selected && residents.length > 0 && <TextField fullWidth size="small" label="Search residents" placeholder="Name, resident no., or address" value={search} onChange={(event) => setSearch(event.target.value)} sx={{ mb: 2, mt: 0.5 }} />}
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          {!selected ? residents.length ? visibleResidents.length ? <Box role="list" aria-label="Residents without a household" sx={{ maxHeight: residents.length > 10 ? "min(65dvh, 820px)" : "none", overflowY: residents.length > 10 ? "auto" : "visible", pr: residents.length > 10 ? 1 : 0 }}>
            {visibleResidents.map((resident) => (
            <Paper key={resident.id} variant="outlined" sx={{ p: 2, mb: 1.5, borderRadius: 2, borderColor: "#EDD9D9", bgcolor: "#fffdfc", display: "flex", gap: 2, alignItems: { xs: "stretch", sm: "center" }, justifyContent: "space-between", flexDirection: { xs: "column", sm: "row" } }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography fontWeight={700} color="#1e293b">{resident.name}</Typography>
                <Typography variant="body2" color="#64748b">Resident No. {resident.resident_no || resident.id}</Typography>
                <Typography variant="body2" color="#475569" sx={{ overflowWrap: "anywhere", mt: 0.5 }}>{resident.address || "No address recorded"}</Typography>
              </Box>
              <Button variant="outlined" onClick={() => setSelected(resident)} sx={{ color: "#9F423C", borderColor: "#9F423C", fontWeight: 700, textTransform: "none", minHeight: 44, flexShrink: 0, "&:hover": { borderColor: "#803430", bgcolor: "#fff5f4" } }}>Review</Button>
            </Paper>
            ))}
          </Box> : <Typography sx={{ textAlign: "center", py: 4, color: "#64748b" }}>No residents match your search.</Typography> : (
            <Box sx={{ textAlign: "center", py: 3, borderRadius: 2, bgcolor: "#fff8f7", border: "1px dashed #EDD9D9" }}>
              <Typography color="#475569">All residents are assigned to a household.</Typography>
            </Box>
          ) : (
            <Box sx={{ display: "grid", gap: 2.5, pt: 0.5 }}>
              <Paper variant="outlined" sx={{ p: 2, borderColor: "#EDD9D9", borderRadius: 2, bgcolor: "#fffaf9" }}>
                <Typography variant="caption" sx={{ color: "#9F423C", fontWeight: 800, textTransform: "uppercase" }}>Resident to Link</Typography>
                <Typography fontWeight={800} color="#1e293b" sx={{ mt: 0.5 }}>{selected.name}</Typography>
                <Typography variant="body2" color="text.secondary">Resident No. {selected.resident_no || selected.id}</Typography>
                <Typography variant="body2" sx={{ mt: 1, overflowWrap: "anywhere", color: "#475569" }}>Current address: {selected.address || "No address recorded"}</Typography>
              </Paper>
              <Box>
                <Typography fontWeight={700} color="#1e293b" sx={{ mb: 1 }}>1. Choose the household</Typography>
                <TextField select fullWidth label="Existing Household" value={householdId} onChange={(event) => setHouseholdId(event.target.value)} helperText="Choose only if this resident belongs to that household." SelectProps={{ MenuProps: { PaperProps: { sx: { maxHeight: 300 } } } }}>
                  <MenuItem value="" disabled>Select a household</MenuItem>
                  {households.filter((household) => household.status === "active" && !household.is_archived).map((household) => (
                    <MenuItem key={household.id} value={household.id} sx={{ whiteSpace: "normal", py: 1 }}>
                      {household.household_no || `Household ${household.id}`} - {household.address || "No address recorded"}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>
              {householdId && <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, borderColor: "#e8d4d2" }}>
                <Typography variant="body2" fontWeight={700}>Selected household</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{households.find((household) => String(household.id) === String(householdId))?.address || "No address recorded"}</Typography>
              </Paper>}
              <Box>
                <Typography fontWeight={700} color="#1e293b" sx={{ mb: 1 }}>2. Enter the relationship</Typography>
                <TextField fullWidth label="Relationship to Household Head" placeholder="e.g., Spouse, Son, Daughter" value={relationship} onChange={(event) => setRelationship(event.target.value)} inputProps={{ maxLength: 120 }} />
              </Box>
              {isAdmin && <Box>
                <Typography fontWeight={700} color="#1e293b" sx={{ mb: 1 }}>3. Explain the request</Typography>
                <TextField fullWidth multiline minRows={2} label="Reason for Request" value={reason} onChange={(event) => setReason(event.target.value)} />
              </Box>}
              <Alert severity="info" sx={{ bgcolor: "#f8fafc", color: "#475569", "& .MuiAlert-icon": { color: "#9F423C" } }}>
                A separate family at the same address may need its own household. Use Add Household on the Household page if this resident does not belong to an existing one.
              </Alert>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 2, gap: 1, flexWrap: "wrap" }}>
          {selected && (
            <Button
              onClick={() => { setSelected(null); setError(""); }}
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
              Back to List
            </Button>
          )}
          <Button
            onClick={close}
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
          {selected && <Button onClick={submit} disabled={saving || !householdId || !relationship.trim() || (isAdmin && !reason.trim())} variant="contained" sx={{ bgcolor: "#9F423C", borderRadius: 2, boxShadow: "none", textTransform: "none", fontWeight: 700, "&:hover": { bgcolor: "#803430" } }}>{isAdmin ? "Submit Link Request" : "Link Resident"}</Button>}
        </DialogActions>
      </Dialog>
      {notice && <Alert severity="success" onClose={() => setNotice("")} sx={{ mt: 1 }}>{notice}</Alert>}
    </>
  );
}
