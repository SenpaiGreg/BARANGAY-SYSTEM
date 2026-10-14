import React, { useState, useEffect } from "react";
import {
  Container,
  Paper,
  Typography,
  Box,
  Button,
  Alert,
  CircularProgress,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import WarningIcon from "@mui/icons-material/Warning";
import API from "../api/axiosConfig";

function DiagnosticsPage() {
  const [results, setResults] = useState({
    backendUrl: "http://localhost:8000/api",
    frontendUrl: window.location.origin,
    tests: {},
  });
  const [loading, setLoading] = useState(true);

  const runDiagnostics = async () => {
    const newTests = {};

    // Test 1: Simple backend connectivity
    try {
      const response = await fetch("http://localhost:8000/api/", {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      newTests.basicFetch = {
        status: "success",
        message: `✓ Basic fetch works (Status: ${response.status})`,
        data: await response.json(),
      };
    } catch (error) {
      newTests.basicFetch = {
        status: "error",
        message: `✗ Basic fetch failed: ${error.message}`,
        error: error.toString(),
      };
    }

    // Test 2: Axios connectivity
    try {
      const response = await API.get("/");
      newTests.axiosGet = {
        status: "success",
        message: `✓ Axios GET works (Status: ${response.status})`,
        data: response.data,
      };
    } catch (error) {
      newTests.axiosGet = {
        status: "error",
        message: `✗ Axios GET failed: ${error.message}`,
        error: {
          code: error.code,
          message: error.message,
          status: error.response?.status,
          data: error.response?.data,
        },
      };
    }

    // Test 3: Login endpoint
    try {
      const response = await API.post("/login/", {
        username: "superadmin",
        password: "superadmin123",
      });
      newTests.login = {
        status: "success",
        message: `✓ Login endpoint works (Status: ${response.status})`,
        data: response.data,
      };
    } catch (error) {
      newTests.login = {
        status: "error",
        message: `✗ Login endpoint failed: ${error.message}`,
        error: {
          code: error.code,
          message: error.message,
          status: error.response?.status,
          data: error.response?.data,
        },
      };
    }

    // Test 4: User create endpoint
    try {
      const response = await API.post("/user/create/", {
        username: "diagtest" + Date.now(),
        password: "password123",
        first_name: "Diag",
        last_name: "Test",
        role: "admin",
        email: "test@example.com",
      });
      newTests.userCreate = {
        status: "success",
        message: `✓ User create endpoint works (Status: ${response.status})`,
        data: response.data,
      };
    } catch (error) {
      newTests.userCreate = {
        status: "error",
        message: `✗ User create endpoint failed: ${error.message}`,
        error: {
          code: error.code,
          message: error.message,
          status: error.response?.status,
          data: error.response?.data,
        },
      };
    }

    setResults((prev) => ({
      ...prev,
      tests: newTests,
    }));
    setLoading(false);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    runDiagnostics();
  }, []);

  const testCount = Object.keys(results.tests).length;
  const successCount = Object.values(results.tests).filter(
    (t) => t.status === "success",
  ).length;

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h4" sx={{ mb: 2, fontWeight: "bold" }}>
          Backend Connectivity Diagnostics
        </Typography>

        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle1">
            <strong>Frontend URL:</strong> {results.frontendUrl}
          </Typography>
          <Typography variant="subtitle1">
            <strong>Backend URL:</strong> {results.backendUrl}
          </Typography>
        </Box>

        {loading ? (
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <CircularProgress size={30} />
            <Typography>Running diagnostics...</Typography>
          </Box>
        ) : (
          <>
            <Alert
              severity={successCount === testCount ? "success" : "warning"}
              sx={{ mb: 3 }}
            >
              {successCount}/{testCount} tests passed
            </Alert>

            <Box sx={{ mt: 3 }}>
              {Object.entries(results.tests).map(([testName, result]) => (
                <Paper
                  key={testName}
                  sx={{
                    p: 2,
                    mb: 2,
                    border: `2px solid ${result.status === "success" ? "#4caf50" : "#f44336"}`,
                    backgroundColor:
                      result.status === "success" ? "#f1f8e9" : "#ffebee",
                  }}
                >
                  <Box
                    sx={{ display: "flex", alignItems: "flex-start", gap: 2 }}
                  >
                    {result.status === "success" ? (
                      <CheckCircleIcon sx={{ color: "#4caf50", mt: 0.5 }} />
                    ) : (
                      <ErrorIcon sx={{ color: "#f44336", mt: 0.5 }} />
                    )}
                    <Box sx={{ flex: 1 }}>
                      <Typography
                        variant="subtitle1"
                        sx={{ fontWeight: "bold" }}
                      >
                        {testName}
                      </Typography>
                      <Typography variant="body2" sx={{ mb: 1 }}>
                        {result.message}
                      </Typography>
                      {result.data && (
                        <Typography
                          variant="caption"
                          component="pre"
                          sx={{
                            backgroundColor: "#fff",
                            p: 1,
                            borderRadius: 1,
                            overflow: "auto",
                            fontSize: "0.75rem",
                          }}
                        >
                          {JSON.stringify(result.data, null, 2)}
                        </Typography>
                      )}
                      {result.error && (
                        <>
                          <Typography
                            variant="caption"
                            sx={{ color: "#d32f2f" }}
                          >
                            Error Details:
                          </Typography>
                          <Typography
                            variant="caption"
                            component="pre"
                            sx={{
                              backgroundColor: "#fff",
                              p: 1,
                              borderRadius: 1,
                              overflow: "auto",
                              fontSize: "0.75rem",
                              color: "#d32f2f",
                            }}
                          >
                            {JSON.stringify(result.error, null, 2)}
                          </Typography>
                        </>
                      )}
                    </Box>
                  </Box>
                </Paper>
              ))}
            </Box>
          </>
        )}

        <Button
          variant="contained"
          onClick={() => { setLoading(true); runDiagnostics(); }}
          disabled={loading}
          sx={{ mt: 3 }}
        >
          Re-run Diagnostics
        </Button>
      </Paper>
    </Container>
  );
}

export default DiagnosticsPage;
