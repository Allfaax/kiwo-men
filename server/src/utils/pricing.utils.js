
// ------------------------------------
// Calculate Discounted Price
// ------------------------------------

const calculateDiscountedPrice = (
  originalPrice,
  discountPercentage = 0
) => {

  if (
    !Number.isFinite(originalPrice) ||
    originalPrice < 0
  ) {
    throw new Error("Invalid original price");
  }

  if (
    !Number.isFinite(discountPercentage) ||
    discountPercentage < 0 ||
    discountPercentage > 100
  ) {
    throw new Error("Invalid discount percentage");
  }

  const discountedPrice =
    originalPrice *
    (1 - discountPercentage / 100);

  return Number(discountedPrice.toFixed(2));
};


// ------------------------------------
// Calculate Product Pricing
// ------------------------------------

const getProductPricing = (product) => {

  const discountPercentage =
    product.discountPercentage ?? 0;

  let originalPrice = null;

  let isInStock = false;


  // Handle simple products.

  if (!product.hasVariants) {

    isInStock = product.stock > 0;

    originalPrice = product.price;

  }


  // Handle variable products.

  else {

    const availableVariants =
      (product.variants || []).filter(
        (variant) => variant.stock > 0
      );

    isInStock = availableVariants.length > 0;

    if (isInStock) {

      originalPrice = Math.min(
        ...availableVariants.map(
          (variant) => variant.price
        )
      );

    }

  }


  // Hide pricing for unavailable products.

  if (!isInStock) {

    return {
      availability: "out_of_stock",
      originalPrice: null,
      displayPrice: null,
      discountPercentage,
    };

  }


  // Calculate the final selling price.

  const displayPrice = calculateDiscountedPrice(
    originalPrice,
    discountPercentage
  );


  return {
    availability: "in_stock",
    originalPrice,
    displayPrice,
    discountPercentage,
  };
};


// ------------------------------------
// Exports
// ------------------------------------

module.exports = {
  calculateDiscountedPrice,
  getProductPricing,
};
