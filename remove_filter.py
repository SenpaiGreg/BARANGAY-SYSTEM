import sys

path = r"c:\Users\Greg\OneDrive\Desktop\BARANGAY-SYSTEM\frontend\src\pages\super admin pages\SuperAdminHouseholds.jsx"

try:
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()

    # 1. Remove state variables
    content = content.replace("  const [showFilters, setShowFilters] = useState(false);\n", "")
    content = content.replace("  const [filters, setFilters] = useState({ tenure_type: [], status: [] });\n", "")

    # 2. Remove filter logic inside useMemo
    filter_logic = """      if (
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
        return false;"""
    
    content = content.replace(filter_logic, "")

    # Update useMemo dependency array
    content = content.replace("  }, [households, searchQuery, filters]);", "  }, [households, searchQuery]);")

    # 3. Remove Filter Button
    filter_btn = """          <Button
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
          </Button>"""
    content = content.replace(filter_btn, "")

    # 4. Remove Collapse/FilterPanel
    collapse_panel = """      <Collapse in={showFilters}>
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
      </Collapse>"""
    
    content = content.replace(collapse_panel, "")

    # 5. Remove unused imports
    content = content.replace('import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";\n', '')
    content = content.replace('import FilterPanel from "../../components/FilterPanel";\n', '')

    with open(path, "w", encoding="utf-8") as f:
        f.write(content)

    print("Filter removed successfully.")
except Exception as e:
    print(f"Error: {e}")
