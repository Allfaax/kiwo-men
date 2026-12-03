
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  getCurrentUser,
  logoutUser,
} from "../services/auth.services";

const AuthContext = createContext(null);


export function AuthProvider({ children }) {

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);


  // ------------------------------------
  // Check Authentication
  // ------------------------------------

  useEffect(() => {

    let active = true;

    async function checkAuth() {

      try {

        const result = await getCurrentUser();

        if (active) {

          setUser(result?.data ?? null);
          setError(null);

        }

      } catch (err) {

        if (active) {

          setUser(null);
          setError(err.message);

        }

      } finally {

        if (active) {

          setLoading(false);

        }

      }

    }

    checkAuth();

    return () => {
      active = false;
    };

  }, []);


  // ------------------------------------
  // Logout Current Session
  // ------------------------------------

const logout = async ({ redirectTo } = {}) => {
  try {
    setLoggingOut(true);

    await logoutUser();

    if (redirectTo) {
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


// ------------------------------------
// Authentication Hook
// ------------------------------------

export function useAuth() {

  const context = useContext(AuthContext);

  if (!context) {

    throw new Error(
      "useAuth must be used inside AuthProvider"
    );

  }

  return context;

}
