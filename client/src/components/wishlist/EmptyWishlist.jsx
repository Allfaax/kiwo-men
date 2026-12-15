
import { Link } from "react-router-dom";


// ------------------------------------
// Empty Wishlist Component
// ------------------------------------

export default function EmptyWishlist() {

  return (

    <section className="wishlist-empty">

      {/* Heart Icon */}

      <div
        className="wishlist-empty-icon"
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

          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" />

        </svg>

      </div>


      {/* Empty Wishlist Message */}

      <span className="wishlist-empty-eyebrow">

        YOUR SAVED COLLECTION

      </span>


      <h2 className="wishlist-empty-title">

        YOUR WISHLIST IS EMPTY

      </h2>


      <p className="wishlist-empty-description">

        Save the pieces that catch your eye
        and build a collection that reflects
        your personal style.

      </p>


      {/* Explore Collection */}

      <Link
        to="/products"
        className="wishlist-empty-button"
      >

        EXPLORE COLLECTION

        <span aria-hidden="true">→</span>

      </Link>

    </section>

  );

}
