import React from "react";
import { Container, Typography } from "@mui/material";
import UserProfileSettings from "../../components/UserProfileSettings";

function AdminSetting() {
  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" sx={{ fontWeight: "bold", mb: 4 }}>
        Settings
      </Typography>

      <UserProfileSettings title="My Profile" />
    </Container>
  );
}

export default AdminSetting;
