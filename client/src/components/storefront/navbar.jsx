
import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

function Navbar() {
  const { user, loading } = useAuth();
  const location = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const closeMenu = () => setMenuOpen(false);

const isCollectionActive =
  location.pathname === "/" &&
  location.hash === "#collection";

const isAboutActive =
  location.pathname === "/" &&
  location.hash === "#about";

const isHomeActive =
  location.pathname === "/" &&
  !isCollectionActive &&
  !isAboutActive;

  // Account navigation.
  const accountPath = user
    ? user.role === "admin"
      ? "/admin"
      : "/account"
    : "/login";

  const profileImage = user?.profileImageUrl;

  const userInitial =
    user?.name?.trim()?.charAt(0)?.toUpperCase() || "U";

  useEffect(() => {
    setAvatarError(false);
  }, [profileImage]);

  return (
    <header className="storefront-header">
      <div className="storefront-navbar">

        {/* Brand */}
        <Link
          to="/"
          className="storefront-brand"
          onClick={closeMenu}
        >
          KIWO <span>/</span> MEN
        </Link>

        {/* Navigation */}
        <nav
          className={`storefront-nav-links ${
            menuOpen ? "menu-open" : ""
          }`}
          aria-label="Main navigation"
        >
          <Link
            to="/"
            className={isHomeActive ? "active" : ""}
            aria-current={isHomeActive ? "page" : undefined}
            onClick={closeMenu}
          >
            HOME
          </Link>

          <Link
            to="/#collection"
            className={isCollectionActive ? "active" : ""}
            aria-current={isCollectionActive ? "location" : undefined}
            onClick={closeMenu}
          >
            THE COLLECTION
          </Link>

          <Link
            to="/#about"
            className={isAboutActive ? "active" : ""}
            aria-current={isAboutActive ? "location" : undefined}
            onClick={closeMenu}
          >
            ABOUT
          </Link>
        </nav>

        {/* Navigation Actions */}
        <div className="storefront-nav-actions">

          {loading ? (
            <div
              className="storefront-avatar-loading"
              aria-label="Loading account"
            />
          ) : user ? (
            <Link
              to={accountPath}
              className="storefront-account-avatar"
              aria-label="Open your account"
              title={user.name || "My Account"}
              onClick={closeMenu}
            >
              {profileImage && !avatarError ? (
                <img
                  src={profileImage}
                  alt={`${user.name || "User"} profile`}
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <span>{userInitial}</span>
              )}
            </Link>
          ) : (
           <Link
              to="/login"
              className="storefront-account-link"
              onClick={closeMenu}
            >
              SIGN IN
            </Link>
          )}

          {/* Mobile Menu */}
          <button
            type="button"
            className={`storefront-menu-toggle ${
              menuOpen ? "active" : ""
            }`}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span></span>
            <span></span>
          </button>

        </div>
      </div>
    </header>
  );
}

export default Navbar;
