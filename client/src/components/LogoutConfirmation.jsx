import { useRef, useState } from "react";
import LogoutButton from "./LogoutButton";

export default function LogoutConfirmation({
  onLogout,
  loggingOut,
  admin = false,
}) {
  const [logoutError, setLogoutError] = useState("");

  const dialogRef = useRef(null);

  const logoutPendingRef = useRef(false);

  // ------------------------------------
  // Open Logout Confirmation
  // ------------------------------------

  const openLogoutDialog = () => {
    setLogoutError("");

    dialogRef.current?.showModal();
  };

  // ------------------------------------
  // Close Logout Confirmation
  // ------------------------------------

  const closeLogoutDialog = () => {
    if (logoutPendingRef.current) return;

    dialogRef.current?.close();

    setLogoutError("");
  };

  // ------------------------------------
  // Handle Logout
  // ------------------------------------

  async function handleLogout() {
    if (logoutPendingRef.current || loggingOut) return;
    logoutPendingRef.current = true;
    setLogoutError("");
    try {
      await onLogout();
    } catch (err) {
      setLogoutError(err.message || "Unable to log out. Please try again.");
    } finally {
      logoutPendingRef.current = false;
    }
  }
  return (
    <>
      <div className="account-logout-section">
        <LogoutButton onClick={openLogoutDialog} loggingOut={loggingOut} />
      </div>

      {/* Logout Confirmation Dialog */}

      <dialog
        ref={dialogRef}
        className="account-logout-dialog"
        aria-labelledby="logout-dialog-title"
        aria-describedby="logout-dialog-description"
        onCancel={(event) => {
          event.preventDefault();

          closeLogoutDialog();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closeLogoutDialog();
          }
        }}
      >
        <div className="account-logout-dialog-content">
          <span className="account-logout-eyebrow">KIWO / MEN</span>

          <h2 id="logout-dialog-title">
            {admin ? "Confirm Logout" : "LOGOUT"}
          </h2>

          <p id="logout-dialog-description">
            {admin
              ? "Log out of the admin panel? This won’t affect any customer session."
              : "Are you sure you want to log out of your current session?"}
          </p>

          {logoutError && (
            <p className="account-logout-error" role="alert">
              {logoutError}
            </p>
          )}

          <div className="account-logout-actions">
            <button
              type="button"
              className="account-logout-cancel"
              onClick={closeLogoutDialog}
              disabled={loggingOut}
              autoFocus
            >
              {admin ? "Cancel" : "CANCEL"}
            </button>

            <button
              type="button"
              className="account-logout-confirm"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? "Logging out…" : admin ? "Logout" : "LOGOUT"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
