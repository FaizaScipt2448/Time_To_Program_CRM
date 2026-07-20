import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5050/api"
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("ttp_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
