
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
// Cart Item Component
// ------------------------------------

export default function CartItem({
  item,
  updating,
  onUpdateQuantity,
  onRemove,
}) {

  // ------------------------------------
  // Quantity Validation
  // ------------------------------------

  const canIncrease =
    item.isValid &&
    item.quantity < (item.maxAllowedQuantity ?? 0);


  const canDecrease =
    item.isValid &&
    item.quantity > 1;


  // ------------------------------------
  // Invalid Quantity Correction
  // ------------------------------------

  const canCorrectQuantity =

    !item.isValid &&

    item.canCorrectQuantity === true &&

    Number.isInteger(item.maxAllowedQuantity) &&

    item.maxAllowedQuantity >= 1 &&

    item.maxAllowedQuantity < item.quantity;


  // ------------------------------------
  // Render Cart Item
  // ------------------------------------

  return (

    <article
      className={`cart-item ${
        !item.isValid ? "cart-item-invalid" : ""
      }`}
    >


      {/* Product Image */}

      <div className="cart-item-image">

        {item.image ? (

          <img
            src={item.image}
            alt={item.name}
            loading="lazy"
          />

        ) : (

          <div className="cart-image-placeholder">

            No image available

          </div>

        )}

      </div>


      {/* Product Information */}

      <div className="cart-item-info">

        <Link
          to={`/products/${item.productId}`}
          className="cart-item-name"
        >

          {item.name}

        </Link>


        {/* Variant Attributes */}

        {item.attributes?.length > 0 && (

          <div className="cart-item-attributes">

            {item.attributes.map((attribute, index) => (

              <span key={index}>

                {attribute.name}: {attribute.value}

              </span>

            ))}

          </div>

        )}


        {/* Stock Status */}

        {item.isValid ? (

          <span className="cart-stock-status in-stock">

            IN STOCK

          </span>

        ) : (

          <span className="cart-stock-status unavailable">

            {canCorrectQuantity

              ? "INSUFFICIENT STOCK"

              : "UNAVAILABLE"}

          </span>

        )}


        {/* Product Pricing */}

        {item.isValid && (

          <div className="cart-item-pricing">

            <span className="cart-selling-price">

              {formatPrice(item.displayPrice)}

            </span>


            {item.discountPercentage > 0 && (

              <>

                <span className="cart-original-price">

                  {formatPrice(item.originalPrice)}

                </span>


                <span className="cart-discount">

                  {item.discountPercentage}% OFF

                </span>

              </>

            )}

          </div>

        )}


        {/* Invalid Item Warning */}

        {!item.isValid && (

          <p
            className="cart-item-warning"
            role="alert"
          >

            {item.message ||
              "This product is currently unavailable"}

          </p>

        )}


        {/* Quantity and Remove Controls */}

        <div className="cart-item-actions">

          <div className="cart-quantity-control">


            {/* Decrease Quantity */}

            <button
              type="button"
              aria-label={`Decrease quantity of ${item.name}`}
              disabled={updating || !canDecrease}
              onClick={() =>
                onUpdateQuantity(
                  item._id,
                  item.quantity - 1
                )
              }
            >

              −

            </button>


            {/* Current Quantity */}

            <span aria-live="polite">

              {item.quantity}

            </span>


            {/* Increase Quantity */}

            <button
              type="button"
              aria-label={`Increase quantity of ${item.name}`}
              disabled={updating || !canIncrease}
              onClick={() =>
                onUpdateQuantity(
                  item._id,
                  item.quantity + 1
                )
              }
            >

              +

            </button>

          </div>


          {/* Remove Product */}

          <button
            type="button"
            className="cart-remove-button"
            disabled={updating}
            onClick={() =>
              onRemove(item._id)
            }
          >

            REMOVE

          </button>

        </div>


        {/* Correct Invalid Quantity */}

        {canCorrectQuantity && (

          <div className="cart-quantity-correction">

            <p className="cart-correction-message">

              Reduce your quantity to{" "}
              {item.maxAllowedQuantity} to continue
              with this product.

            </p>


            <button
              type="button"
              className="cart-correct-quantity-button"
              disabled={updating}
              onClick={() =>
                onUpdateQuantity(
                  item._id,
                  item.maxAllowedQuantity
                )
              }
            >

              {updating

                ? "UPDATING..."

                : `REDUCE QUANTITY TO ${item.maxAllowedQuantity}`}

            </button>

          </div>

        )}


        {/* Maximum Quantity Message */}

        {item.isValid && !canIncrease && (

          <p className="cart-quantity-message">

            Maximum available quantity reached

          </p>

        )}

      </div>


      {/* Item Total */}

      <div className="cart-item-total">

        <span className="cart-item-total-label">

          ITEM TOTAL

        </span>


        <strong>

          {item.isValid

            ? formatPrice(item.itemTotal)

            : "—"}

        </strong>

      </div>

    </article>

  );

}
