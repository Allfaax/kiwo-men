
import { useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";

function AdminHeader() {

  const { user, logout, loggingOut } = useAuth();

  const [error, setError] = useState("");

  const logoutPendingRef = useRef(false);


  // ------------------------------------
  // Logout Current Admin Session
  // ------------------------------------

  const handleLogout = async () => {

    if (logoutPendingRef.current) return;

    logoutPendingRef.current = true;

    setError("");

    try {

      await logout({
        redirectTo: "/",
      });

    } catch (err) {

      setError(
        err.message || "Unable to logout. Please try again."
      );

    } finally {

      logoutPendingRef.current = false;

    }

  };


  // ------------------------------------
  // Render Admin Header
  // ------------------------------------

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
          type="button"
          className="admin-logout-button"
          onClick={handleLogout}
          disabled={loggingOut}
        >

          {loggingOut ? "Logging out..." : "Logout"}

        </button>

      </div>

      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}

    </header>

  );

}

export default AdminHeader;
