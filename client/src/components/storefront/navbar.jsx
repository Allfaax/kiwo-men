
import { useState, useEffect } from "react";

import {
  Link,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useWishlist } from "../../context/WishlistContext";


// ------------------------------------
// Navbar
// ------------------------------------

function Navbar() {

  const {
    user,
    loading,
    loggingOut,
  } = useAuth();


  const { cartCount } = useCart();

  const { wishlistCount } = useWishlist();


  const location = useLocation();


  // ------------------------------------
  // State
  // ------------------------------------

  const [menuOpen, setMenuOpen] =
    useState(false);

  const [avatarError, setAvatarError] =
    useState(false);


  const closeMenu = () => setMenuOpen(false);


  // ------------------------------------
  // Active Navigation
  // ------------------------------------

  const isCollectionActive =
    (
      location.pathname === "/" &&
      location.hash === "#collection"
    ) ||
    location.pathname === "/products" ||
    location.pathname.startsWith("/products/");


  const isAboutActive =
    location.pathname === "/" &&
    location.hash === "#about";


  const isHomeActive =
    location.pathname === "/" &&
    !isCollectionActive &&
    !isAboutActive;


  const isCartActive =
    location.pathname === "/cart";


  const isWishlistActive =
    location.pathname === "/wishlist";


  // ------------------------------------
  // Authentication
  // ------------------------------------

  const isCustomer =
    user?.role === "customer" &&
    !loading &&
    !loggingOut;


  const showShoppingActions =
    !loading &&
    !loggingOut &&
    (!user || isCustomer);


  const visibleCartCount =
    isCustomer ? cartCount : 0;


  const visibleWishlistCount =
    isCustomer ? wishlistCount : 0;


  // ------------------------------------
  // Navigation Paths
  // ------------------------------------

  const accountPath = user

    ? user.role === "admin"

      ? "/admin"

      : "/account"

    : "/login";


  const cartPath =
    isCustomer ? "/cart" : "/login";


  const wishlistPath =
    isCustomer ? "/wishlist" : "/login";


  // ------------------------------------
  // Profile Avatar
  // ------------------------------------

  const profileImage =
    user?.profileImageUrl;


  const userInitial =
    user?.name?.trim()?.charAt(0)?.toUpperCase()
    || "U";


  useEffect(() => {

    setAvatarError(false);

  }, [profileImage]);


  // ------------------------------------
  // Close Mobile Menu On Navigation
  // ------------------------------------

  useEffect(() => {

    setMenuOpen(false);

  }, [
    location.pathname,
    location.search,
    location.hash,
  ]);


  // ------------------------------------
  // Format Badge Count
  // ------------------------------------

  const formatCount = (count) =>
    count > 99 ? "99+" : count;


  // ------------------------------------
  // Render
  // ------------------------------------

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
            aria-current={
              isHomeActive ? "page" : undefined
            }
            onClick={closeMenu}
          >

            HOME

          </Link>


          <Link
            to="/#collection"
            className={
              isCollectionActive ? "active" : ""
            }
            aria-current={
              isCollectionActive
                ? "location"
                : undefined
            }
            onClick={closeMenu}
          >

            THE COLLECTION

          </Link>


          <Link
            to="/#about"
            className={isAboutActive ? "active" : ""}
            aria-current={
              isAboutActive ? "location" : undefined
            }
            onClick={closeMenu}
          >

            ABOUT

          </Link>

        </nav>


        {/* Navigation Actions */}

        <div className="storefront-nav-actions">


          {/* Shopping Actions */}

          {showShoppingActions && (

            <>


              {/* Wishlist */}

              <Link

                to={wishlistPath}

                state={
                  !isCustomer
                    ? { from: "/wishlist" }
                    : undefined
                }

                className={`storefront-shopping-link ${
                  isWishlistActive ? "active" : ""
                }`}

                aria-label={
                  `Wishlist, ${visibleWishlistCount} saved products`
                }

                aria-current={
                  isWishlistActive
                    ? "page"
                    : undefined
                }

                title="My Wishlist"

                onClick={closeMenu}

              >

                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="23"
                  height="23"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >

                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" />

                </svg>


                {visibleWishlistCount > 0 && (

                  <span
                    className="storefront-shopping-count"
                    aria-hidden="true"
                  >

                    {formatCount(visibleWishlistCount)}

                  </span>

                )}

              </Link>


              {/* Shopping Cart */}

              <Link

                to={cartPath}

                state={
                  !isCustomer
                    ? { from: "/cart" }
                    : undefined
                }

                className={`storefront-shopping-link ${
                  isCartActive ? "active" : ""
                }`}

                aria-label={
                  `Shopping cart, ${visibleCartCount} items`
                }

                aria-current={
                  isCartActive ? "page" : undefined
                }

                title="Shopping Cart"

                onClick={closeMenu}

              >

                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="23"
                  height="23"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >

                  <path d="M6 7h12l2 14H4L6 7Z" />

                  <path d="M9 9V5a3 3 0 0 1 6 0v4" />

                </svg>


                {visibleCartCount > 0 && (

                  <span
                    className="storefront-shopping-count"
                    aria-hidden="true"
                  >

                    {formatCount(visibleCartCount)}

                  </span>

                )}

              </Link>

            </>

          )}


          {/* Account */}

          {loading || loggingOut ? (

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
            aria-label={
              menuOpen ? "Close menu" : "Open menu"
            }
            aria-expanded={menuOpen}
            onClick={() =>
              setMenuOpen((previous) => !previous)
            }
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
