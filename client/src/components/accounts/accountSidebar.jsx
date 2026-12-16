
import { useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const menuItems = [
  { label: "Overview", path: "/account" },
  { label: "My Profile", path: "/account/profile" },
  { label: "Security", path: "/account/security" },
  { label: "My Addresses", path: "/account/addresses" },
  { label: "My Orders", path: "/account/orders" },
  { label: "My Wallet", path: "/account/wallet" },
];


function AccountSidebar() {

  const { logout, loggingOut } = useAuth();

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

const handleLogout = async () => {
  if (logoutPendingRef.current) return;

  logoutPendingRef.current = true;

  try {
    setLogoutError("");

    await logout({
      redirectTo: "/",
    });

  } catch (error) {
    setLogoutError(
      error.message || "Unable to logout. Please try again."
    );
  } finally {
    logoutPendingRef.current = false;
  }
};


  // ------------------------------------
  // Render Account Sidebar
  // ------------------------------------

  return (

    <aside className="account-sidebar">


      {/* Sidebar Header */}

      <div className="account-sidebar-header">

        <span className="account-sidebar-brand">
          KIWO.MEN
        </span>

        <p>MY ACCOUNT</p>

      </div>


      {/* Account Navigation */}

      <nav
        className="account-nav"
        aria-label="Account navigation"
      >

        {menuItems.map((item) => (

          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/account"}
            className={({ isActive }) =>
              `account-nav-link ${isActive ? "active" : ""}`
            }
          >

            {item.label}

          </NavLink>

        ))}

      </nav>


      {/* Logout Section */}

      <div className="account-logout-section">

        <button
          type="button"
          className="account-logout-button"
          onClick={openLogoutDialog}
          disabled={loggingOut}
        >

          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >

            <path d="M10 17l5-5-5-5" />
            <path d="M15 12H3" />
            <path d="M12 3h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-6" />

          </svg>

          <span>
            {loggingOut ? "Logging out..." : "Logout"}
          </span>

        </button>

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

          <span className="account-logout-eyebrow">

            KIWO / MEN

          </span>


          <h2 id="logout-dialog-title">

            LOGOUT

          </h2>


          <p id="logout-dialog-description">

            Are you sure you want to log out of your
            current session?

          </p>


          {logoutError && (

            <p
              className="account-logout-error"
              role="alert"
            >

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

              CANCEL

            </button>


            <button
              type="button"
              className="account-logout-confirm"
              onClick={handleLogout}
              disabled={loggingOut}
            >

              {loggingOut ? "LOGGING OUT..." : "LOGOUT"}

            </button>

          </div>

        </div>

      </dialog>

    </aside>

  );

}

export default AccountSidebar;
