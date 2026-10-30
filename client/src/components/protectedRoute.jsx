
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function ProtectedRoute() {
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

  return <Outlet />;
}

export default ProtectedRoute;
