import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.DEV
    ? import.meta.env.VITE_API_URL || "/api"
    : "/api",
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
});

let csrfToken = "";

export async function refreshCsrfToken() {
  const { data } = await api.get("/auth/csrf");
  csrfToken = data.csrfToken;
  return csrfToken;
}

export function clearCsrfToken() {
  csrfToken = "";
}

api.interceptors.request.use(async (config) => {
  if (["post", "put", "patch", "delete"].includes(config.method?.toLowerCase())) {
    if (!csrfToken) await refreshCsrfToken();
    config.headers["X-CSRFToken"] = csrfToken;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    if (response.data?.csrfToken) csrfToken = response.data.csrfToken;
    return response;
  },
  (error) => {
    if (
      error.response?.status === 401 &&
      !error.config?.url?.includes("/auth/login")
    ) {
      window.dispatchEvent(new Event("auth:expired"));
    }
    return Promise.reject(error);
  },
);

export const getErrorMessage = (error) =>
  error.response?.data?.error || error.message || "No se pudo completar la solicitud.";
