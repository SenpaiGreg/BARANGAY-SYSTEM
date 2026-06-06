import sys

path = r"c:\Users\Greg\OneDrive\Desktop\BARANGAY-SYSTEM\frontend\src\pages\super admin pages\SuperAdminHouseholds.jsx"

try:
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()

    # 1. Remove Add Household Button
    old_header = """      <Box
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
        <Button
          variant="contained"
          onClick={() => handleOpenDialog(null)}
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
          Add Household
        </Button>
      </Box>"""

    new_header = """      <Box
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
      </Box>"""

    content = content.replace(old_header, new_header)

    # 2. Update TableHead
    old_table_head = """            <TableRow sx={{ backgroundColor: "#f5f5f5" }}>
              {[
                "Household No.",
                "Address",
                "No. of Family",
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
            </TableRow>"""

    new_table_head = """            <TableRow sx={{ backgroundColor: "#f5f5f5" }}>
              {[
                { label: "Household No.", width: "20%" },
                { label: "Address", width: "40%" },
                { label: "No. of Family", width: "20%" },
                { label: "Actions", width: "20%" },
              ].map((head) => (
                <TableCell
                  key={head.label}
                  align="center"
                  sx={{
                    fontWeight: 800,
                    color: "#1a1a1a",
                    borderBottom: "1px solid #e0e0e0",
                    borderTop: "1px solid #e0e0e0",
                    py: 2,
                    fontSize: "0.85rem",
                    width: head.width,
                  }}
                >
                  {head.label}
                </TableCell>
              ))}
            </TableRow>"""

    content = content.replace(old_table_head, new_table_head)

    # 3. Update colSpans from 7 to 4
    content = content.replace("colSpan={7}", "colSpan={4}")

    # 4. Replace TableBody Rows
    old_row = """                  <TableCell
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
                    sx={{ py: 2.5, borderBottom: "1px solid #eee" }}
                  >
                    <Chip
                      label={
                        household.tenure_type === "rent" ? "Rent" : "Owned"
                      }
                      variant="outlined"
                      size="small"
                    />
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
                    <Chip
                      label={
                        household.status.charAt(0).toUpperCase() +
                        household.status.slice(1)
                      }
                      color={getStatusColor(household.status)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{ py: 2.5, borderBottom: "1px solid #eee" }}
                  >"""

    new_row = """                  <TableCell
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
                  >"""

    content = content.replace(old_row, new_row)

    with open(path, "w", encoding="utf-8") as f:
        f.write(content)

    print("Table updated successfully.")
except Exception as e:
    print(f"Error: {e}")
