import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, clearCsrfToken, getErrorMessage } from "../services/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshSession = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/auth/session");
      setUser(data);
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        setUser(null);
      } else {
        setError(getErrorMessage(requestError));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
    const handleExpiredSession = () => {
      setUser(null);
      setLoading(false);
    };
    window.addEventListener("auth:expired", handleExpiredSession);
    return () => window.removeEventListener("auth:expired", handleExpiredSession);
  }, [refreshSession]);

  const login = async (credentials) => {
    const { data } = await api.post("/auth/login", credentials);
    setUser({ username: data.username });
    setError("");
  };

  const logout = async () => {
    await api.post("/auth/logout");
    clearCsrfToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, login, logout, refreshSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth debe usarse dentro de AuthProvider.");
  return context;
}
