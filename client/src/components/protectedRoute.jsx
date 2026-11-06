import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function ProtectedRoute({ allowedRoles }) {
  const { user, loading, error } = useAuth();

  if (loading) {
    return <p>Checking authentication...</p>;
  }

  if (error) {
    return <p>Unable to verify your session. Please refresh the page.</p>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

if (allowedRoles && !allowedRoles.includes(user.role)) {
  return (
    <Navigate
      to={user.role === "admin" ? "/admin" : "/"}
      replace
    />
  );
}

  return <Outlet />;
}

export default ProtectedRoute;