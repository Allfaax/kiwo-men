
import { useState, useRef } from "react";

import {
  Link,
  useNavigate,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";

import ProductVariantSelector from "./ProductVariantSelector";
import WishlistButton from "../wishlist/WishlistButton";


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

  const navigate = useNavigate();

  const location = useLocation();


  // ------------------------------------
  // Contexts
  // ------------------------------------

  const {
    user,
    loading: authLoading,
    loggingOut,
  } = useAuth();


  const {
    addToCart,
    updating: cartUpdating,
  } = useCart();


  // ------------------------------------
  // Product Data
  // ------------------------------------

  const options = product.options || [];

  const variants = product.variants || [];

  const hasVariants = product.hasVariants;


  // ------------------------------------
  // State
  // ------------------------------------

  const [selectedOptions, setSelectedOptions] =
    useState({});

  const [quantity, setQuantity] =
    useState(1);

  const [actionMessage, setActionMessage] =
    useState("");

  const [actionError, setActionError] =
    useState("");

  const [addingToCart, setAddingToCart] =
    useState(false);

  const submittingRef = useRef(false);


  const isProcessing =
    addingToCart || cartUpdating;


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
        Boolean(selectedVariant?._id)
      )
    );


  const purchaseDisabled =

    !canPurchase ||

    authLoading ||

    loggingOut ||

    isProcessing;


  // ------------------------------------
  // Clear Action Messages
  // ------------------------------------

  const clearActionMessages = () => {

    setActionMessage("");

    setActionError("");

  };


  // ------------------------------------
  // Handle Variant Selection
  // ------------------------------------

  const handleOptionSelect = (name, value) => {

    if (isProcessing || submittingRef.current) {
      return;
    }

    setSelectedOptions((previous) => ({

      ...previous,

      [name]: value,

    }));

    setQuantity(1);

    clearActionMessages();

  };


  // ------------------------------------
  // Clear Variant Selection
  // ------------------------------------

  const clearSelection = () => {

    if (isProcessing || submittingRef.current) {
      return;
    }

    setSelectedOptions({});

    setQuantity(1);

    clearActionMessages();

  };


  // ------------------------------------
  // Quantity Management
  // ------------------------------------

  const decreaseQuantity = () => {

    if (purchaseDisabled) return;

    setQuantity((previous) =>
      Math.max(1, previous - 1)
    );

    clearActionMessages();

  };


  const increaseQuantity = () => {

    if (purchaseDisabled) return;

    setQuantity((previous) =>
      Math.min(10, previous + 1)
    );

    clearActionMessages();

  };


  // ------------------------------------
  // Redirect To Login
  // ------------------------------------

  const redirectToLogin = () => {

    navigate("/login", {

      state: {

        from: location.pathname + location.search,

      },

    });

  };


  // ------------------------------------
  // Add To Cart
  // ------------------------------------

  const handleAddToCart = async () => {

    if (
      purchaseDisabled ||
      submittingRef.current
    ) {
      return;
    }


    clearActionMessages();


    // Authentication Check

    if (!user) {

      redirectToLogin();

      return;

    }


    // Customer Authorization

    if (user.role !== "customer") {

      setActionError(
        "Only customers can add products to the cart."
      );

      return;

    }


    // Validate Variant Selection

    if (
      hasVariants &&
      !selectedVariant?._id
    ) {

      setActionError(
        "Please select a valid product combination."
      );

      return;

    }


    // Validate Quantity

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 10
    ) {

      setActionError(
        "Quantity must be between 1 and 10."
      );

      return;

    }


    submittingRef.current = true;

    setAddingToCart(true);


    try {

      const result = await addToCart({

        productId: product._id,

        variantId: hasVariants
          ? selectedVariant._id
          : null,

        quantity,

      });


      if (result) {

        setActionMessage(
          "Product successfully added to your cart."
        );

      }

    } catch (err) {

      if (err.statusCode === 401) {

        redirectToLogin();

        return;

      }


      setActionError(
        err.message ||
        "Unable to add product to your cart."
      );

    } finally {

      submittingRef.current = false;

      setAddingToCart(false);

    }

  };


  // ------------------------------------
  // Handle Wishlist Error
  // ------------------------------------

  const handleWishlistError = (message) => {

    setActionMessage("");

    setActionError(message);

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

  if (addingToCart) {

    purchaseButtonText = "ADDING TO CART...";

  } else if (cartUpdating) {

    purchaseButtonText = "UPDATING CART...";

  } else if (isUnavailable) {

    purchaseButtonText = "OUT OF STOCK";

  } else if (hasVariants && !allOptionsSelected) {

    purchaseButtonText = "SELECT OPTIONS";

  } else if (!canPurchase) {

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
                disabled={isProcessing}
              >

                CLEAR

              </button>

            )}

          </div>


          <fieldset
            disabled={isProcessing}
            style={{
              border: 0,
              padding: 0,
              margin: 0,
              minWidth: 0,
            }}
          >

            <ProductVariantSelector

              options={options}

              variants={variants}

              selectedOptions={selectedOptions}

              onSelect={handleOptionSelect}

            />

          </fieldset>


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
            disabled={
              purchaseDisabled || quantity <= 1
            }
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
            disabled={
              purchaseDisabled || quantity >= 10
            }
            aria-label="Increase quantity"
          >

            +

          </button>

        </div>

      </div>


      {/* Purchase Actions */}

      <div className="details-purchase-actions">

        <div className="details-purchase-button-row">

          {/* Add To Cart Button */}

          <button
            type="button"
            className="details-add-to-cart"
            onClick={handleAddToCart}
            disabled={purchaseDisabled}
            aria-busy={addingToCart}
          >

            {purchaseButtonText}

          </button>


          {/* Wishlist Button */}

          <WishlistButton

            productId={product._id}

            disabled={isProcessing}

            onError={handleWishlistError}

          />

        </div>


        {/* Success Message */}

        {actionMessage && (

          <div
            className="details-cart-success"
            role="status"
          >

            <p>{actionMessage}</p>

            <Link
              to="/cart"
              className="details-view-cart-link"
            >

              VIEW CART →

            </Link>

          </div>

        )}


        {/* Error Message */}

        {actionError && (

          <p
            className="details-cart-error"
            role="alert"
          >

            {actionError}

          </p>

        )}

      </div>

    </div>

  );

}


export default ProductInformation;
