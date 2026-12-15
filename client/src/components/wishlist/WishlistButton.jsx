
import { useState } from "react";
import {
  useNavigate,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import { useWishlist } from "../../context/WishlistContext";

import "../../styles/wishlist-button.css";


// ------------------------------------
// Reusable Wishlist Button
// ------------------------------------

export default function WishlistButton({
  productId,
  className = "",
  disabled = false,
  onError,
}) {

  const navigate = useNavigate();

  const location = useLocation();


  const {
    user,
    loading: authLoading,
    loggingOut,
  } = useAuth();


  const {
    isWishlisted,
    toggleWishlist,
    loading: wishlistLoading,
    updating: wishlistUpdating,
    refreshWishlist,
  } = useWishlist();


  const [processing, setProcessing] =
    useState(false);

  const [errorMessage, setErrorMessage] =
    useState(null);


  const saved = isWishlisted(productId);


  const isDisabled =
    disabled ||
    !productId ||
    authLoading ||
    loggingOut ||
    wishlistLoading ||
    wishlistUpdating ||
    processing;


// ------------------------------------
// Handle Wishlist Toggle
// ------------------------------------

  const handleToggle = async (event) => {

    event.preventDefault();

    event.stopPropagation();


    if (isDisabled) return;


    setErrorMessage(null);


    // Redirect unauthenticated users

    if (!user) {

      navigate("/login", {

        state: {

          from: location.pathname + location.search,

        },

      });

      return;

    }


    // Only customers can use wishlist

    if (user.role !== "customer") {

      const message =
        "Wishlist is available only for customers.";

      setErrorMessage(message);

      onError?.(message);

      return;

    }


    setProcessing(true);


    try {

      await toggleWishlist(productId);

    } catch (err) {

      const message =
        err.message || "Failed to update wishlist";


      if (err.statusCode === 401) {

        navigate("/login", {

          state: {

            from: location.pathname + location.search,

          },

        });

        return;

      }


      setErrorMessage(message);

      onError?.(message);


      if (err.statusCode === 409) {

        await refreshWishlist();

      }

    } finally {

      setProcessing(false);

    }

  };


// ------------------------------------
// Render Wishlist Button
// ------------------------------------

  return (

    <div className="wishlist-toggle-wrapper">

      <button

        type="button"

        className={`wishlist-toggle-button ${
          saved ? "wishlist-toggle-active" : ""
        } ${className}`}

        disabled={isDisabled}

        onClick={handleToggle}

        aria-pressed={saved}

        aria-busy={processing}

        aria-label={
          saved
            ? "Remove from wishlist"
            : "Add to wishlist"
        }

        title={
          saved
            ? "Remove from wishlist"
            : "Add to wishlist"
        }

      >

        {processing ? (

          <span
            className="wishlist-toggle-spinner"
            aria-hidden="true"
          />

        ) : (

          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill={saved ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >

            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" />

          </svg>

        )}

      </button>


      {errorMessage && !onError && (

        <span
          className="wishlist-toggle-error"
          role="alert"
        >

          {errorMessage}

        </span>

      )}

    </div>

  );

}
