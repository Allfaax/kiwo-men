
import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../context/AuthContext";


// ------------------------------------
// Protected Route
// ------------------------------------

function ProtectedRoute({ allowedRoles }) {

  const {
    user,
    loading,
    error,
    loggingOut,
  } = useAuth();


  const location = useLocation();


  // ------------------------------------
  // Authentication Loading
  // ------------------------------------

  if (loading || loggingOut) {

    return <p>Checking authentication...</p>;

  }


  // ------------------------------------
  // Session Verification Error
  // ------------------------------------

  if (error) {

    return (

      <p>
        Unable to verify your session.
        Please refresh the page.
      </p>

    );

  }


  // ------------------------------------
  // Unauthenticated User
  // ------------------------------------

  if (!user) {

    return (

      <Navigate

        to={allowedRoles?.includes("admin")?"/admin/login":"/login"}

        replace

        state={{

          from:
            location.pathname +
            location.search +
            location.hash,

        }}

      />

    );

  }


  // ------------------------------------
  // Role-Based Authorization
  // ------------------------------------

  if (
    allowedRoles &&
    !allowedRoles.includes(user.role)
  ) {

    return (

      <Navigate

        to={
          user.role === "admin"
            ? "/admin"
            : "/"
        }

        replace

      />

    );

  }


  // ------------------------------------
  // Authorized User
  // ------------------------------------

  return <Outlet />;

}


export default ProtectedRoute;
