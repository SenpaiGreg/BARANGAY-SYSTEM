import React from "react";
import { Navigate } from "react-router-dom";

const ProtectedRoute = ({ element, requiredRole = null }) => {
  const user = localStorage.getItem("user");
  const token = localStorage.getItem("access_token");

  // Require both user metadata and a signed access token
  if (!user || !token) {
    localStorage.removeItem("user");
    localStorage.removeItem("access_token");
    return <Navigate to="/login" replace />;
  }

  let userData = null;
  try {
    userData = JSON.parse(user);
  } catch (error) {
    // If user data is corrupted, clear it and redirect to login
    console.error("Error parsing user data:", error);
    localStorage.removeItem("user");
    return <Navigate to="/login" replace />;
  }

  // Check if user is active
  if (!userData || !userData.role) {
    localStorage.removeItem("user");
    return <Navigate to="/login" replace />;
  }

  // Force first-login password change before accessing protected areas
  if (userData.requires_password_change) {
    return <Navigate to="/change-password" replace />;
  }

  // If a specific role is required, check if user has that role
  if (requiredRole) {
    if (userData.role !== requiredRole) {
      // Redirect to user's home based on their role
      if (userData.role === "super_admin") {
        return <Navigate to="/super-admin" replace />;
      } else if (userData.role === "admin") {
        return <Navigate to="/admin" replace />;
      } else {
        return <Navigate to="/login" replace />;
      }
    }
  }

  // User is authenticated and has the required role (if specified)
  return element;
};

export default ProtectedRoute;
