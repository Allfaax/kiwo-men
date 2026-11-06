import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { logoutUser } from "../../services/auth.services";

function AdminHeader() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogout = async () => {
    setLoading(true);
    setError("");

    try {
      await logoutUser();

      setUser(null);
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <header className="admin-header">
      <div>
        <h1>Admin Panel</h1>
        <p>Manage your kiwo.men store</p>
      </div>

      <div className="admin-header-actions">
        <div className="admin-user-info">
          <span>{user?.name}</span>
          <small>Administrator</small>
        </div>

        <button
          className="admin-logout-button"
          onClick={handleLogout}
          disabled={loading}
        >
          {loading ? "Logging out..." : "Logout"}
        </button>
      </div>

      {error && <p className="admin-error">{error}</p>}
    </header>
  );
}

export default AdminHeader;