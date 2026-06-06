import React from "react";
import { Box, Paper, Typography, Button, Stack } from "@mui/material";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";

function SuperAdminDocuments() {
  return (
    <Box
      sx={{
        width: "100%",
        boxSizing: "border-box",
        px: { xs: 3, sm: 4, md: 6, lg: 8 },
        py: { xs: 4, md: 6 },
        bgcolor: "#f9fafc",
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
        <Typography variant="h4" sx={{ fontWeight: 800, color: "#111" }}>
          Document Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<FileDownloadIcon />}
          sx={{ bgcolor: "#9F423C", "&:hover": { bgcolor: "#803430" } }}
        >
          Export Documents
        </Button>
      </Box>

      <Paper
        sx={{
          p: 3.5,
          borderRadius: 2,
          border: "1px solid #e9ecef",
          boxShadow: "none",
        }}
      >
        <Stack spacing={2}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.2 }}>
            <DescriptionOutlinedIcon sx={{ color: "#9F423C" }} />
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Documents Overview
            </Typography>
          </Box>
        </Stack>
      </Paper>
    </Box>
  );
}

export default SuperAdminDocuments;
