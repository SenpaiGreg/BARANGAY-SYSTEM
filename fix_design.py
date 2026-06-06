import sys

path = r"c:\Users\Greg\OneDrive\Desktop\BARANGAY-SYSTEM\frontend\src\pages\super admin pages\SuperAdminHouseholds.jsx"

try:
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()

    # 1. Add 'Add Household' Button to Header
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

    content = content.replace(old_header, new_header)

    # 2. Update TableContainer border radius
    old_table = """      <TableContainer
        component={Paper}
        elevation={0}
        sx={{ mt: 2, borderRadius: 0 }}
      >"""

    new_table = """      <TableContainer
        component={Paper}
        elevation={0}
        sx={{ mt: 2, borderRadius: 2, border: "1px solid #eee" }}
      >"""

    content = content.replace(old_table, new_table)

    with open(path, "w", encoding="utf-8") as f:
        f.write(content)

    print("Design updated successfully.")
except Exception as e:
    print(f"Error: {e}")
