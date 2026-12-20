import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";

//Admin Layout & Pages
import Admin from "./pages/admin pages/AdminLayout";
import AdminDashboard from "./pages/admin pages/AdminDashboard";
import AdminResident from "./pages/admin pages/AdminResident";
import AdminHouseholds from "./pages/admin pages/AdminHouseholds";
import AdminDocuments from "./pages/admin pages/AdminDocuments";
import AdminRequest from "./pages/admin pages/AdminRequest";
import AdminSetting from "./pages/admin pages/AdminSetting";

//Super Admin Layout
import SuperAdmin from "./pages/super admin pages/SuperAdmin";

//Super Admin Pages
import SuperAdminDashboard from "./pages/super admin pages/SuperAdminDashboard";
import SuperAdminResident from "./pages/super admin pages/SuperAdminResident";
import SuperAdminHouseholds from "./pages/super admin pages/SuperAdminHouseholds";
import SuperAdminDocuments from "./pages/super admin pages/SuperAdminDocuments";
import SuperAdminRequest from "./pages/super admin pages/SuperAdminRequest";
import SuperAdminReports from "./pages/super admin pages/SuperAdminReports";
import SuperAdminAccount from "./pages/super admin pages/SuperAdminAccount";
import SuperAdminTrails from "./pages/super admin pages/SuperAdminTrails";
import SuperAdminSettings from "./pages/super admin pages/SuperAdminSettings";
import SuperAdminArchive from "./pages/super admin pages/SuperAdminArchive";

import LoginForm from "./pages/LoginForm";
import DiagnosticsPage from "./pages/DiagnosticsPage";
import ForceChangePassword from "./pages/ForceChangePassword";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Diagnostics Route - restricted to authenticated Super Admin only */}
        <Route
          path="/diagnostics"
          element={
            <ProtectedRoute
              element={<DiagnosticsPage />}
              requiredRole="super_admin"
            />
          }
        />

        {/* Root redirect to login */}
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Login Route - accessible without authentication */}
        <Route path="/login" element={<LoginForm />} />
        <Route path="/change-password" element={<ForceChangePassword />} />

        {/* Super Admin Layout with nested routes - Only for super_admin role */}
        <Route
          path="/super-admin"
          element={
            <ProtectedRoute
              element={<SuperAdmin />}
              requiredRole="super_admin"
            />
          }
        >
          <Route index element={<SuperAdminDashboard />} />
          <Route path="dashboard" element={<SuperAdminDashboard />} />
          <Route path="resident" element={<SuperAdminResident />} />
          <Route path="households" element={<SuperAdminHouseholds />} />
          <Route path="documents" element={<SuperAdminDocuments />} />
          <Route path="request" element={<SuperAdminRequest />} />
          <Route path="reports" element={<SuperAdminReports />} />
          <Route path="accounts" element={<SuperAdminAccount />} />
          <Route path="audit-trails" element={<SuperAdminTrails />} />
          <Route path="settings" element={<SuperAdminSettings />} />
          <Route path="archive" element={<SuperAdminArchive />} />
        </Route>

        {/* Admin Layout with nested routes - Only for admin role */}
        <Route
          path="/admin"
          element={<ProtectedRoute element={<Admin />} requiredRole="admin" />}
        >
          <Route index element={<AdminDashboard />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="resident" element={<AdminResident />} />
          <Route path="households" element={<AdminHouseholds />} />
          <Route path="documents" element={<AdminDocuments />} />
          <Route path="request" element={<AdminRequest />} />
          <Route path="settings" element={<AdminSetting />} />
        </Route>

        {/* Catch-all: Redirect to login if route not found */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
