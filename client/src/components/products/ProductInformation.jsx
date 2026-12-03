
import { useState } from "react";

import ProductVariantSelector from "./ProductVariantSelector";


// ------------------------------------
// Format Price
// ------------------------------------

function formatPrice(price) {

  if (!Number.isFinite(price)) {
    return "—";
  }

  return price.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

}


// ------------------------------------
// Product Information
// ------------------------------------

function ProductInformation({ product }) {

  const options = product.options || [];

  const variants = product.variants || [];

  const hasVariants = product.hasVariants;


  // ------------------------------------
  // State
  // ------------------------------------

  const [selectedOptions, setSelectedOptions] =
    useState({});

  const [quantity, setQuantity] = useState(1);

  const [actionMessage, setActionMessage] =
    useState("");


  // ------------------------------------
  // Product Availability
  // ------------------------------------

  const productOutOfStock =
    product.availability === "out_of_stock";


  // ------------------------------------
  // Check Variant Selection
  // ------------------------------------

  const allOptionsSelected =

    hasVariants &&

    options.length > 0 &&

    options.every(
      (option) =>
        Object.hasOwn(
          selectedOptions,
          option.name
        )
    );


  // ------------------------------------
  // Find Selected Variant
  // ------------------------------------

  const selectedVariant = allOptionsSelected

    ? variants.find((variant) =>

        options.every((option) =>

          variant.attributes.some(
            (attribute) =>
              attribute.name === option.name &&
              attribute.value ===
                selectedOptions[option.name]
          )

        )

      )

    : null;


  // ------------------------------------
  // Selected Variant Availability
  // ------------------------------------

  const selectedVariantOutOfStock =

    hasVariants &&

    allOptionsSelected &&

    (
      !selectedVariant ||
      selectedVariant.availability !== "in_stock"
    );


  const isUnavailable =

    productOutOfStock ||

    selectedVariantOutOfStock;


  // ------------------------------------
  // Determine Active Pricing
  // ------------------------------------

  const activePricing =

    hasVariants && allOptionsSelected

      ? selectedVariant

      : product;


  const originalPrice =
    activePricing?.originalPrice ?? null;

  const displayPrice =
    activePricing?.displayPrice ?? null;

  const discountPercentage =
    activePricing?.discountPercentage ??
    product.discountPercentage ??
    0;


  const hasValidPrice =

    Number.isFinite(displayPrice) &&

    displayPrice >= 0;


  const hasDiscount =

    !isUnavailable &&

    hasValidPrice &&

    Number.isFinite(originalPrice) &&

    originalPrice > displayPrice &&

    discountPercentage > 0 &&

    discountPercentage <= 100;


  const customerSavings = hasDiscount

    ? Number(
        (originalPrice - displayPrice).toFixed(2)
      )

    : 0;


  // ------------------------------------
  // Purchase Eligibility
  // ------------------------------------

  const canPurchase =

    !isUnavailable &&

    hasValidPrice &&

    (
      !hasVariants ||
      (
        allOptionsSelected &&
        Boolean(selectedVariant)
      )
    );


  // ------------------------------------
  // Handle Variant Selection
  // ------------------------------------

  const handleOptionSelect = (name, value) => {

    setSelectedOptions((previous) => ({

      ...previous,

      [name]: value,

    }));

    setQuantity(1);

    setActionMessage("");

  };


  // ------------------------------------
  // Clear Variant Selection
  // ------------------------------------

  const clearSelection = () => {

    setSelectedOptions({});

    setQuantity(1);

    setActionMessage("");

  };


  // ------------------------------------
  // Quantity Management
  // ------------------------------------

  const decreaseQuantity = () => {

    setQuantity((previous) =>
      Math.max(1, previous - 1)
    );

    setActionMessage("");

  };


  const increaseQuantity = () => {

    setQuantity((previous) =>
      Math.min(10, previous + 1)
    );

    setActionMessage("");

  };


  // ------------------------------------
  // Add to Cart Placeholder
  // ------------------------------------

  const handleAddToCart = () => {

    if (!canPurchase) return;

    setActionMessage(
      "Cart functionality will be available soon."
    );

  };


  // ------------------------------------
  // Determine Availability Message
  // ------------------------------------

  let availabilityMessage;

  if (productOutOfStock) {

    availabilityMessage = "Out of stock";

  } else if (selectedVariantOutOfStock) {

    availabilityMessage =
      "Selected combination is unavailable";

  } else if (hasVariants && !allOptionsSelected) {

    availabilityMessage =
      "Select your preferred options";

  } else if (!hasValidPrice) {

    availabilityMessage = "Currently unavailable";

  } else {

    availabilityMessage = "In stock";

  }


  // ------------------------------------
  // Determine Button Text
  // ------------------------------------

  let purchaseButtonText = "ADD TO CART";

  if (isUnavailable) {

    purchaseButtonText = "OUT OF STOCK";

  } else if (hasVariants && !allOptionsSelected) {

    purchaseButtonText = "SELECT OPTIONS";

  } else if (!hasValidPrice) {

    purchaseButtonText = "CURRENTLY UNAVAILABLE";

  }


  // ------------------------------------
  // Render
  // ------------------------------------

  return (

    <div className="details-product-information">


      {/* Category */}

      <span className="details-product-category">

        {product.category?.name || "KIWO MEN"}

      </span>


      {/* Product Name */}

      <h1 className="details-product-title">

        {product.name}

      </h1>


      {/* Product Pricing */}

      <div
        className="details-product-pricing"
        aria-live="polite"
      >

        {!isUnavailable && hasValidPrice ? (

          <>

            <div className="details-price-row">

              {hasVariants && !allOptionsSelected && (

                <span className="details-price-from">

                  From

                </span>

              )}


              <span className="details-selling-price">

                ₹{formatPrice(displayPrice)}

              </span>


              {hasDiscount && (

                <>

                  <del className="details-original-price">

                    ₹{formatPrice(originalPrice)}

                  </del>


                  <span className="details-discount-badge">

                    {discountPercentage}% OFF

                  </span>

                </>

              )}

            </div>


            {hasDiscount && (

              <p className="details-price-savings">

                You save ₹{formatPrice(customerSavings)}

              </p>

            )}

          </>

        ) : (

          <p className="details-price-unavailable">

            Currently unavailable

          </p>

        )}

      </div>


      {/* Stock Availability */}

      <div
        className={[
          "details-availability",
          isUnavailable || !hasValidPrice
            ? "out-of-stock"
            : hasVariants && !allOptionsSelected
              ? "selection-required"
              : "in-stock",
        ].join(" ")}
        aria-live="polite"
      >

        <span
          className="details-availability-dot"
          aria-hidden="true"
        />

        {availabilityMessage}

      </div>


      {/* Product Description */}

      {product.description?.trim() && (

        <div className="details-product-description">

          <p>{product.description}</p>

        </div>

      )}


      {/* Product Options */}

      {hasVariants && options.length > 0 && (

        <section className="details-options-section">

          <div className="details-options-heading">

            <h2>SELECT OPTIONS</h2>

            {Object.keys(selectedOptions).length > 0 && (

              <button
                type="button"
                className="details-clear-selection"
                onClick={clearSelection}
              >

                CLEAR

              </button>

            )}

          </div>


          <ProductVariantSelector

            options={options}

            variants={variants}

            selectedOptions={selectedOptions}

            onSelect={handleOptionSelect}

          />


          {selectedVariantOutOfStock && (

            <p
              className="details-variant-warning"
              role="status"
            >

              This combination is unavailable.
              Please choose another option.

            </p>

          )}

        </section>

      )}


      {/* Quantity */}

      <div className="details-quantity-section">

        <span className="details-quantity-label">

          QUANTITY

        </span>


        <div className="details-quantity-control">

          <button
            type="button"
            onClick={decreaseQuantity}
            disabled={!canPurchase || quantity <= 1}
            aria-label="Decrease quantity"
          >

            −

          </button>


          <span aria-live="polite">

            {quantity}

          </span>


          <button
            type="button"
            onClick={increaseQuantity}
            disabled={!canPurchase || quantity >= 10}
            aria-label="Increase quantity"
          >

            +

          </button>

        </div>

      </div>


      {/* Purchase Actions */}

      <div className="details-purchase-actions">

        <button
          type="button"
          className="details-add-to-cart"
          onClick={handleAddToCart}
          disabled={!canPurchase}
        >

          {purchaseButtonText}

        </button>


        {actionMessage && (

          <p
            className="details-action-message"
            role="status"
          >

            {actionMessage}

          </p>

        )}

      </div>

    </div>

  );

}

export default ProductInformation;
