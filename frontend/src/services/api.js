import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000/api",
  headers: { "Content-Type": "application/json" },
});

export const getErrorMessage = (error) =>
  error.response?.data?.error || error.message || "No se pudo completar la solicitud.";
