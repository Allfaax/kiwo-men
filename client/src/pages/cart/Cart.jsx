
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useCart } from "../../context/CartContext";

import CartItem from "../../components/cart/CartItem";
import CartSummary from "../../components/cart/CartSummary";
import EmptyCart from "../../components/cart/EmptyCart";

import "../../styles/cart.css";


// ------------------------------------
// Cart Page
// ------------------------------------

export default function Cart() {
  const navigate = useNavigate();



  const {
    cart,
    loading,
    updating,
    error,
    refreshCart,
    updateQuantity,
    removeFromCart,
  } = useCart();


  const [actionError, setActionError] = useState(null);


  // ------------------------------------
  // Page Initialization
  // ------------------------------------

  useEffect(() => {

    document.title = "Shopping Cart | KIWO MEN";

    window.scrollTo(0, 0);

    refreshCart();

  }, [refreshCart]);


  // ------------------------------------
  // Update Item Quantity
  // ------------------------------------

  const handleUpdateQuantity = async (
    itemId,
    quantity
  ) => {

    setActionError(null);

    try {

      await updateQuantity(
        itemId,
        quantity
      );

    } catch (err) {

      setActionError(
        err.message || "Failed to update quantity"
      );

      if (err.statusCode === 409) {

        await refreshCart();

      }

    }

  };


  // ------------------------------------
  // Remove Cart Item
  // ------------------------------------

  const handleRemoveItem = async (itemId) => {

    setActionError(null);

    try {

      await removeFromCart(itemId);

    } catch (err) {

      setActionError(
        err.message || "Failed to remove product"
      );

      if (err.statusCode === 409) {

        await refreshCart();

      }

    }

  };


  // ------------------------------------
  // Retry Cart Request
  // ------------------------------------

  const handleRetry = async () => {

    setActionError(null);

    await refreshCart();

  };


  // ------------------------------------
  // Render Cart Page
  // ------------------------------------

  return (

    <main className="cart-page">

      <div className="cart-container">

        {/* Breadcrumbs */}

        <nav
          className="cart-breadcrumbs"
          aria-label="Breadcrumb"
        >

          <Link to="/">HOME</Link>

          <span aria-hidden="true">/</span>

          <span aria-current="page">
            SHOPPING CART
          </span>

        </nav>


        {/* Page Header */}

        <header className="cart-page-header">

          <h1>SHOPPING CART</h1>

          {!loading && cart.totalItems > 0 && (

            <p>
              {cart.totalItems}{" "}
              {cart.totalItems === 1
                ? "PRODUCT"
                : "PRODUCTS"}{" "}
              IN YOUR BAG
            </p>

          )}

        </header>


        {/* Loading State */}

        {loading ? (

          <div
            className="cart-loading"
            role="status"
          >

            <div className="cart-loading-spinner" />

            <p>LOADING YOUR CART...</p>

          </div>

        ) : error && cart.totalItems === 0 ? (

          /* Error State */

          <section className="cart-error-state">

            <h2>UNABLE TO LOAD YOUR CART</h2>

            <p>{error}</p>

            <button
              type="button"
              className="cart-retry-button"
              onClick={handleRetry}
            >
              TRY AGAIN
            </button>

            <Link to="/products">
              CONTINUE SHOPPING
            </Link>

          </section>

        ) : cart.totalItems === 0 ? (

          /* Empty Cart */

          <EmptyCart />

        ) : (

          <>

            {/* Error Notification */}

            {(actionError || error) && (

              <div
                className="cart-action-error"
                role="alert"
              >

                <p>{actionError || error}</p>

                <button
                  type="button"
                  disabled={updating}
                  onClick={handleRetry}
                >
                  REFRESH CART
                </button>

              </div>

            )}


            {/* Invalid Items Warning */}

            {cart.hasInvalidItems && (

              <div
                className="cart-invalid-notice"
                role="alert"
              >

                Some items in your cart are no longer
                available in the requested quantity.
                Please review them before checkout.

              </div>

            )}


            {/* Cart Content */}

            <div className="cart-layout">

              {/* Cart Items */}

              <section
                className="cart-items-section"
                aria-label="Cart items"
              >

                <div className="cart-items-heading">

                  <span>PRODUCT</span>

                  <span>TOTAL</span>

                </div>


                <div className="cart-items-list">

                  {cart.items.map((item) => (

                    <CartItem
                      key={item._id}
                      item={item}
                      updating={updating}
                      onUpdateQuantity={handleUpdateQuantity}
                      onRemove={handleRemoveItem}
                    />

                  ))}

                </div>

              </section>


              {/* Order Summary */}

              <div className="cart-summary-section">

                <CartSummary
                  onCheckout={() => navigate("/checkout")}
                  cart={cart}
                  updating={updating}
                  loading={loading || Boolean(error)}
                />

              </div>

            </div>

          </>

        )}

      </div>

    </main>

  );

}
