import axios from "axios";

const api = axios.create({
  baseURL: `${import.meta.env.VITE_AUTH_API_BASE_URL}/api`,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = String(error.config?.url || "").toLowerCase();
    const authorization =
      error.config?.headers?.Authorization ||
      error.config?.headers?.authorization ||
      error.config?.headers?.get?.("Authorization");
    const failedToken = typeof authorization === "string"
      ? authorization.replace(/^Bearer\s+/i, "")
      : null;
    const currentToken = localStorage.getItem("token");

    if (
      [401, 403].includes(error.response?.status) &&
      /\/auth\/profile(?:\/identity)?(?:\?|$)/.test(requestUrl) &&
      currentToken &&
      failedToken === currentToken
    ) {
      localStorage.removeItem("token");
      localStorage.removeItem("role");
      if (window.location.pathname !== "/login" && window.location.pathname !== "/auth/callback") {
        window.location.replace("/login");
      }
    }
    return Promise.reject(error);
  },
);

export default api;
