import axios from "axios";

// Create an axios instance with base URL pointing to the Django backend
const API = axios.create({
  baseURL: "http://localhost:8000/api/",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000, // 30 second timeout
  withCredentials: false, // Don't send cookies for cross-origin requests
});

// Add a request interceptor to include user data in requests if available
API.interceptors.request.use(
  (config) => {
    const user = localStorage.getItem("user");
    if (user) {
      try {
        config.headers["X-User-ID"] = JSON.parse(user).id;
      } catch (e) {
        console.warn("Could not parse user from localStorage:", e);
      }
    }
    if (import.meta.env.DEV) {
      console.log("Request config:", {
        url: config.url,
        baseURL: config.baseURL,
        method: config.method,
        headers: config.headers,
      });
    }
    return config;
  },
  (error) => {
    console.error("Request interceptor error:", error);
    return Promise.reject(error);
  },
);

// Add a response interceptor to handle errors
API.interceptors.response.use(
  (response) => {
    if (import.meta.env.DEV) {
      console.log("Response success:", response.status, response.data);
    }
    return response;
  },
  (error) => {
    // Log the full error for debugging
    console.error("Response interceptor error:", {
      message: error.message,
      code: error.code,
      status: error.response?.status,
      data: error.response?.data,
      url: error.config?.url,
      method: error.config?.method,
    });

    if (error.response?.status === 401) {
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

export default API;
