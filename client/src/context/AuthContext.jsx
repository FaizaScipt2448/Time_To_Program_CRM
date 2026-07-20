import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("ttp_token");
    const stored = localStorage.getItem("ttp_user");
    if (token && stored) setUser(JSON.parse(stored));
    setLoading(false);
  }, []);

  async function login(email, password) {
    const { data } = await api.post("/auth/login", { email, password });
    localStorage.setItem("ttp_token", data.token);
    localStorage.setItem("ttp_user", JSON.stringify(data.user));
    setUser(data.user);
  }

  async function register(payload) {
    const { data } = await api.post("/auth/register", payload);
    localStorage.setItem("ttp_token", data.token);
    localStorage.setItem("ttp_user", JSON.stringify(data.user));
    setUser(data.user);
  }

  function demoLogin() {
    const demo = { name: "Alex", email: "alex@timetoprogram.com", avatar: "" };
    localStorage.setItem("ttp_token", "demo-token");
    localStorage.setItem("ttp_user", JSON.stringify(demo));
    setUser(demo);
  }

  function logout() {
    localStorage.removeItem("ttp_token");
    localStorage.removeItem("ttp_user");
    setUser(null);
  }

  async function updateProfile(payload) {
    const { data } = await api.patch("/auth/me", payload);
    localStorage.setItem("ttp_user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }

  async function changePassword(payload) {
    const { data } = await api.post("/auth/change-password", payload);
    return data;
  }

  const value = useMemo(
    () => ({ user, loading, login, register, demoLogin, logout, setUser, updateProfile, changePassword }),
    [user, loading]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
