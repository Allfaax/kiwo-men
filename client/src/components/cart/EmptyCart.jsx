
import { Link } from "react-router-dom";


// ------------------------------------
// Empty Cart Component
// ------------------------------------

export default function EmptyCart() {

  return (

    <section className="cart-empty">

      {/* Shopping Bag Icon */}

      <div
        className="cart-empty-icon"
        aria-hidden="true"
      >

        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="64"
          height="64"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >

          <path d="M6 7h12l2 14H4L6 7Z" />

          <path d="M9 9V5a3 3 0 0 1 6 0v4" />

        </svg>

      </div>


      {/* Empty Cart Message */}

      <span className="cart-empty-eyebrow">
        YOUR SHOPPING BAG
      </span>


      <h2 className="cart-empty-title">
        YOUR CART IS EMPTY
      </h2>


      <p className="cart-empty-description">

        Discover our collection of premium
        jewellery and find the pieces that
        define your style.

      </p>


      {/* Continue Shopping */}

      <Link
        to="/products"
        className="cart-empty-button"
      >
        EXPLORE COLLECTION
        <span aria-hidden="true">→</span>
      </Link>

    </section>

  );

}
