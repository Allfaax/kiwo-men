import { AuthContext } from "./AuthContext";

import { useEffect, useState } from "react";

import { getCurrentUser, logoutUser } from "../services/auth.services";

export function AuthProvider({ children, admin = false }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // ------------------------------------
  // Check Authentication
  // ------------------------------------

  useEffect(() => {
    let active = true;

    let generation = 0;
    function invalidate(event) {
      if (event.detail !== (admin ? "admin" : "customer")) return;
      generation++;
      setUser(null);
      setError(null);
      setLoading(false);
    }
    function restore(event) {
      if (event.persisted) {
        setLoading(true);
        checkAuth();
      }
    }
    async function checkAuth() {
      const current = ++generation;
      try {
        const result = await getCurrentUser(admin);

        if (active && current === generation) {
          setUser(result?.data ?? null);
          setError(null);
        }
      } catch (err) {
        if (active && current === generation) {
          setUser(null);
          setError(err.message);
        }
      } finally {
        if (active && current === generation) {
          setLoading(false);
        }
      }
    }

    window.addEventListener("kiwo:invalid-session", invalidate);
    window.addEventListener("pageshow", restore);
    checkAuth();

    return () => {
      window.removeEventListener("kiwo:invalid-session", invalidate);
      window.removeEventListener("pageshow", restore);
      active = false;
    };
  }, [admin]);

  // ------------------------------------
  // Logout Current Session
  // ------------------------------------

  const logout = async ({ redirectTo } = {}) => {
    try {
      setLoggingOut(true);

      await logoutUser(admin);

      if (redirectTo) {
        try {
          sessionStorage.setItem("kiwo.logout", "1");
        } catch {
          /* Storage can be disabled. */
        }
        window.location.replace(redirectTo);
        return;
      }

      setUser(null);
      setError(null);
    } finally {
      setLoggingOut(false);
    }
  };

  // ------------------------------------
  // Authentication Context Provider
  // ------------------------------------

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        error,
        logout,
        loggingOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
