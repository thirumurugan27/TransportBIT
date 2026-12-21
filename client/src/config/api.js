import axios from "axios";

export const API_BASE = (
  import.meta.env.VITE_API_BASE || "http://localhost:8080"
).replace(/\/+$/, "");

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    "X-Tunnel-Skip-Efficiency-Check": "true",
  },
});

api.interceptors.request.use((config) => {
  // Let browser set Content-Type with multipart boundary for FormData
  if (config.data instanceof FormData) {
    if (config.headers && typeof config.headers.delete === "function") {
      config.headers.delete("Content-Type");
    } else if (config.headers) {
      delete config.headers["Content-Type"];
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "";
    if (
      status === 401 &&
      typeof window !== "undefined" &&
      window.location.pathname !== "/login" &&
      !url.includes("/api/me") &&
      !url.includes("/api/login")
    ) {
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;
