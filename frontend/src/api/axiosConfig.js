import axios from "axios";

// Create an axios instance with base URL pointing to the Django backend
const API = axios.create({
  baseURL: "/api/",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000, // 30 second timeout
  withCredentials: false, // Don't send cookies for cross-origin requests
});

// Attach signed short-lived Bearer token on every API request
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("access_token");
    if (token) {
      config.headers["Authorization"] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Automatically persist refreshed tokens and enforce 401 session termination
API.interceptors.response.use(
  (response) => {
    if (response.data?.access_token) {
      localStorage.setItem("access_token", response.data.access_token);
    }
    if (response.data?.idle_timeout_seconds) {
      localStorage.setItem("idle_timeout_seconds", String(response.data.idle_timeout_seconds));
    }
    return response;
  },
  (error) => {
    const expectedLoginRejection = error.config?.url?.includes("login/") &&
      [400, 401, 429].includes(error.response?.status);
    if (import.meta.env.DEV && !expectedLoginRejection) {
      console.error("Response interceptor error:", {
        status: error.response?.status,
        url: error.config?.url,
        method: error.config?.method,
      });
    }

    if (error.response?.status === 401 && !error.config?.url?.includes("login/")) {
      if (localStorage.getItem("access_token")) {
        sessionStorage.setItem("session_notice", "Your session expired. Please log in again.");
      }
      localStorage.removeItem("access_token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

export default API;
