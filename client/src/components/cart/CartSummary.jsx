
import { Link } from "react-router-dom";


// ------------------------------------
// Format Price
// ------------------------------------

const formatPrice = (price) =>
  Number(price).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });


// ------------------------------------
// Cart Summary Component
// ------------------------------------

export default function CartSummary({
  cart,
  updating,
  loading,
  onCheckout,
}) {

  const canCheckout =
    Boolean(onCheckout) &&
    cart.canCheckout &&
    cart.totalItems > 0 &&
    !cart.hasInvalidItems &&
    !updating &&
    !loading;


  return (

    <aside className="cart-summary">

      <h2 className="cart-summary-title">
        ORDER SUMMARY
      </h2>


      {/* Cart Information */}

      <div className="cart-summary-information">

        <div className="cart-summary-row">

          <span>Total products</span>

          <span>{cart.totalItems}</span>

        </div>


        <div className="cart-summary-row">

          <span>Total quantity</span>

          <span>{cart.totalQuantity}</span>

        </div>

      </div>


      {/* Price Breakdown */}

      <div className="cart-summary-pricing">

        <div className="cart-summary-row">

          <span>Subtotal</span>

          <span>
            {formatPrice(cart.subtotal)}
          </span>

        </div>


        <div className="cart-summary-row">

          <span>Product discounts</span>

          <span className="cart-summary-discount">

            {cart.totalDiscount > 0
              ? `−${formatPrice(cart.totalDiscount)}`
              : formatPrice(0)}

          </span>

        </div>

      </div>


      {/* Cart Total */}

      <div className="cart-summary-total">

        <span>TOTAL</span>

        <strong>
          {formatPrice(cart.cartTotal)}
        </strong>

      </div>


      {/* Savings Message */}

      {cart.totalDiscount > 0 && (

        <div className="cart-savings-message">

          You're saving{" "}
          {formatPrice(cart.totalDiscount)}{" "}
          on your cart.

        </div>

      )}


      {/* Invalid Cart Warning */}

      {cart.hasInvalidItems && (

        <div
          className="cart-checkout-warning"
          role="alert"
        >

          Your cart contains unavailable items.
          Remove or correct them before proceeding
          to checkout.

        </div>

      )}


      {/* Checkout Button */}

      <button
        type="button"
        className="cart-checkout-button"
        disabled={!canCheckout}
        onClick={onCheckout}
      >

        {updating
          ? "UPDATING CART..."
          : loading
            ? "LOADING..."
            : "PROCEED TO CHECKOUT"}

      </button>


      <p className="cart-summary-note">

        Shipping charges, if applicable, will be
        calculated at checkout.

      </p>


      {/* Continue Shopping */}

      <Link
        to="/products"
        className="cart-continue-shopping"
      >
        ← CONTINUE SHOPPING
      </Link>

    </aside>

  );

}
