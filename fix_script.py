import sys

path = r"c:\Users\Greg\OneDrive\Desktop\BARANGAY-SYSTEM\frontend\src\pages\super admin pages\SuperAdminHouseholds.jsx"

try:
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()

    content = content.replace("onClick={() => handleDelete(household.id)}", "onClick={() => handleArchive(household.id)}")
    content = content.replace("<DeleteIcon />", "<ArchiveOutlinedIcon />")

    status_func = """const getStatusColor = (status) => {
  switch (status?.toLowerCase()) {
    case "active":
      return "success";
    case "pending":
      return "warning";
    case "inactive":
      return "error";
    default:
      return "default";
  }
};\n\nconst fieldLabelSx = {"""

    if "const getStatusColor" not in content:
        content = content.replace("const fieldLabelSx = {", status_func, 1)

    with open(path, "w", encoding="utf-8") as f:
        f.write(content)

    print("File updated successfully.")
except Exception as e:
    print(f"Error: {e}")
