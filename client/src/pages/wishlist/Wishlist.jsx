
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useWishlist } from "../../context/WishlistContext";
import { useCart } from "../../context/CartContext";

import WishlistItem from "../../components/wishlist/WishlistItem";
import EmptyWishlist from "../../components/wishlist/EmptyWishlist";
import "../../styles/wishlist.css";


// ------------------------------------
// Wishlist Page
// ------------------------------------

export default function Wishlist() {

  const {
    wishlist,
    loading,
    updating: wishlistUpdating,
    error,
    refreshWishlist,
    removeFromWishlist,
  } = useWishlist();


  const {
    addToCart,
    updating: cartUpdating,
  } = useCart();


  const [actionError, setActionError] =
    useState(null);

  const [successMessage, setSuccessMessage] =
    useState(null);


  const updating =
    wishlistUpdating || cartUpdating;


// ------------------------------------
// Page Initialization
// ------------------------------------

  useEffect(() => {

    document.title = "My Wishlist | KIWO MEN";

    window.scrollTo(0, 0);

    refreshWishlist();

  }, [refreshWishlist]);


// ------------------------------------
// Remove Wishlist Product
// ------------------------------------

  const handleRemoveItem = async (productId) => {

    setActionError(null);

    setSuccessMessage(null);


    try {

      await removeFromWishlist(productId);

    } catch (err) {

      setActionError(
        err.message || "Failed to remove product"
      );

      if (err.statusCode === 409) {

        await refreshWishlist();

      }

    }

  };


// ------------------------------------
// Add Wishlist Product To Cart
// ------------------------------------

  const handleAddToCart = async (productId) => {

    setActionError(null);

    setSuccessMessage(null);


    try {

      const result = await addToCart({

        productId,

        variantId: null,

        quantity: 1,

      });


      if (result) {

        setSuccessMessage(
          "Product successfully added to your cart."
        );

      }

    } catch (err) {

      setActionError(
        err.message || "Failed to add product to cart"
      );

      if (
        err.statusCode === 409 ||
        err.statusCode === 404
      ) {

        await refreshWishlist();

      }

    }

  };


// ------------------------------------
// Retry Wishlist Request
// ------------------------------------

  const handleRetry = async () => {

    setActionError(null);

    setSuccessMessage(null);

    await refreshWishlist();

  };


// ------------------------------------
// Render Wishlist Page
// ------------------------------------

  return (

    <main className="wishlist-page">

      <div className="wishlist-container">


        {/* Breadcrumbs */}

        <nav
          className="wishlist-breadcrumbs"
          aria-label="Breadcrumb"
        >

          <Link to="/">HOME</Link>

          <span aria-hidden="true">/</span>

          <span aria-current="page">
            WISHLIST
          </span>

        </nav>


        {/* Page Header */}

        <header className="wishlist-page-header">

          <h1>MY WISHLIST</h1>

          {!loading && wishlist.totalItems > 0 && (

            <p>

              {wishlist.totalItems}{" "}

              {wishlist.totalItems === 1
                ? "SAVED PRODUCT"
                : "SAVED PRODUCTS"}

            </p>

          )}

        </header>


        {/* Success Notification */}

        {successMessage && (

          <div
            className="wishlist-success-message"
            role="status"
          >

            <p>{successMessage}</p>

            <Link to="/cart">

              VIEW CART →

            </Link>

          </div>

        )}


        {/* Action Error */}

        {actionError && (

          <div
            className="wishlist-action-error"
            role="alert"
          >

            <p>{actionError}</p>

            <button
              type="button"
              disabled={updating || loading}
              onClick={handleRetry}
            >

              REFRESH WISHLIST

            </button>

          </div>

        )}


        {/* Loading State */}

        {loading ? (

          <div
            className="wishlist-loading"
            role="status"
          >

            <div className="wishlist-loading-spinner" />

            <p>LOADING YOUR WISHLIST...</p>

          </div>

        ) : error && wishlist.totalItems === 0 ? (

          /* Error State */

          <section className="wishlist-error-state">

            <h2>UNABLE TO LOAD YOUR WISHLIST</h2>

            <p>{error}</p>

            <button
              type="button"
              className="wishlist-retry-button"
              onClick={handleRetry}
              disabled={updating}
            >

              TRY AGAIN

            </button>

            <Link to="/products">

              CONTINUE SHOPPING

            </Link>

          </section>

        ) : wishlist.totalItems === 0 ? (

          /* Empty Wishlist */

          <EmptyWishlist />

        ) : (

          <>

            {/* Refresh Error */}

            {error && !actionError && (

              <div
                className="wishlist-action-error"
                role="alert"
              >

                <p>{error}</p>

                <button
                  type="button"
                  disabled={updating}
                  onClick={handleRetry}
                >

                  REFRESH WISHLIST

                </button>

              </div>

            )}


            {/* Wishlist Product Grid */}

            <section
              className="wishlist-grid"
              aria-label="Saved products"
            >

              {wishlist.items.map((item) => (

                <WishlistItem

                  key={item.productId}

                  item={item}

                  updating={updating}

                  onAddToCart={handleAddToCart}

                  onRemove={handleRemoveItem}

                />

              ))}

            </section>


            {/* Continue Shopping */}

            <div className="wishlist-footer">

              <Link
                to="/products"
                className="wishlist-continue-shopping"
              >

                ← CONTINUE SHOPPING

              </Link>

            </div>

          </>

        )}

      </div>

    </main>

  );

}
