import React from "react";
import {
  Box,
  Grid,
  Typography,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Button,
} from "@mui/material";

function FilterPanel({
  groups = [],
  filters = {},
  setFilters = () => {},
  title = "FILTER",
  showTitle = false,
  sx = {},
}) {
  const handleToggle = (name, value) => {
    setFilters((prev) => {
      const arr = prev[name] || [];
      if (arr.includes(value)) {
        return { ...prev, [name]: arr.filter((v) => v !== value) };
      }
      return { ...prev, [name]: [...arr, value] };
    });
  };

  const toggleSelectAll = (name, isChecked, options = []) => {
    setFilters((prev) => ({ ...prev, [name]: isChecked ? [...options] : [] }));
  };

  const clearFilters = () => {
    const reset = {};
    groups.forEach((g) => {
      reset[g.name] = [];
    });
    setFilters(reset);
  };

  return (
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
        ...sx,
      }}
    >
      {showTitle && (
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
          {title}
        </Typography>
      )}
      <Grid container spacing={3} justifyContent="center">
        {groups.map((f) => {
          const normalizedOptions = (f.options || []).map((opt) =>
            typeof opt === "string" ? { label: opt, value: opt } : opt,
          );
          const selectedValues = Array.isArray(filters[f.name])
            ? filters[f.name]
            : [];
          return (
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
                        normalizedOptions.length > 0 &&
                        normalizedOptions.every((opt) =>
                          selectedValues.includes(opt.value),
                        )
                      }
                      onChange={(e) =>
                        toggleSelectAll(
                          f.name,
                          e.target.checked,
                          normalizedOptions.map((opt) => opt.value),
                        )
                      }
                    />
                  }
                  label="Select All"
                />
                {normalizedOptions.map((opt) => (
                  <FormControlLabel
                    key={opt.value}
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
                        checked={selectedValues.includes(opt.value)}
                        onChange={() => handleToggle(f.name, opt.value)}
                      />
                    }
                    label={opt.label}
                  />
                ))}
              </FormGroup>
            </Grid>
          );
        })}

        <Grid item xs={12} sm={6} md={2}>
          <Button
            fullWidth
            onClick={clearFilters}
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
  );
}

export default FilterPanel;
