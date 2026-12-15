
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
// Wishlist Item Component
// ------------------------------------

export default function WishlistItem({
  item,
  updating,
  onAddToCart,
  onRemove,
}) {

  const productPath =
    `/products/${item.productId}`;

  const image = item.images?.[0]?.url;

  const isInStock =
    item.isAvailable &&
    item.availability === "in_stock";


  return (

    <article
      className={`wishlist-item ${
        !item.isAvailable
          ? "wishlist-item-unavailable"
          : ""
      }`}
    >

      {/* Product Image */}

      <div className="wishlist-item-image">

        {item.isAvailable && image ? (

          <Link to={productPath}>

            <img
              src={image}
              alt={item.name}
              loading="lazy"
            />

          </Link>

        ) : (

          <div className="wishlist-image-placeholder">

            No image available

          </div>

        )}


        {/* Discount Badge */}

        {isInStock &&
          item.discountPercentage > 0 && (

            <span className="wishlist-discount-badge">

              {item.discountPercentage}% OFF

            </span>

          )}


        {/* Remove Wishlist Button */}

        <button
          type="button"
          className="wishlist-remove-icon"
          aria-label={`Remove ${item.name} from wishlist`}
          disabled={updating}
          onClick={() =>
            onRemove(item.productId)
          }
        >

          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >

            <path d="M18 6 6 18" />

            <path d="m6 6 12 12" />

          </svg>

        </button>

      </div>


      {/* Product Information */}

      <div className="wishlist-item-info">

        {item.category && (

          <span className="wishlist-item-category">

            {item.category.name}

          </span>

        )}


        {item.isAvailable ? (

          <Link
            to={productPath}
            className="wishlist-item-name"
          >

            {item.name}

          </Link>

        ) : (

          <span className="wishlist-item-name">

            {item.name}

          </span>

        )}


        {/* Stock Availability */}

        <span
          className={`wishlist-stock-status ${
            isInStock
              ? "in-stock"
              : "unavailable"
          }`}
        >

          {!item.isAvailable
            ? "UNAVAILABLE"
            : isInStock
              ? "IN STOCK"
              : "OUT OF STOCK"}

        </span>


        {/* Product Pricing */}

        {isInStock ? (

          <div className="wishlist-item-pricing">

            <span className="wishlist-selling-price">

              {item.hasVariants && (

                <span className="wishlist-from-price">
                  From{" "}
                </span>

              )}

              {formatPrice(item.displayPrice)}

            </span>


            {item.discountPercentage > 0 && (

              <span className="wishlist-original-price">

                {formatPrice(item.originalPrice)}

              </span>

            )}

          </div>

        ) : (

          <p className="wishlist-unavailable-message">

            {item.message ||
              "Currently unavailable"}

          </p>

        )}


        {/* Product Actions */}

        <div className="wishlist-item-actions">

          {!isInStock || !item.canAddToCart ? (

            <button
              type="button"
              className="wishlist-cart-button"
              disabled
            >

              UNAVAILABLE

            </button>

          ) : item.hasVariants ? (

            <Link
              to={productPath}
              className="wishlist-select-button"
            >

              SELECT OPTIONS

            </Link>

          ) : (

            <button
              type="button"
              className="wishlist-cart-button"
              disabled={updating}
              onClick={() =>
                onAddToCart(item.productId)
              }
            >

              ADD TO CART

            </button>

          )}


          <button
            type="button"
            className="wishlist-remove-button"
            disabled={updating}
            onClick={() =>
              onRemove(item.productId)
            }
          >

            REMOVE

          </button>

        </div>

      </div>

    </article>

  );

}
