
const Decimal = require("decimal.js");


// ------------------------------------
// Validate Currency Amount
// ------------------------------------

const isValidCurrencyAmount = (amount) => {

  if (
    !Number.isFinite(amount) ||
    amount < 0
  ) {
    return false;
  }

  const decimalAmount = new Decimal(amount);

  return (
    decimalAmount.decimalPlaces() <= 2 &&
    Number.isSafeInteger(
      decimalAmount.mul(100).toNumber()
    )
  );

};


// ------------------------------------
// Convert Rupees to Paise
// ------------------------------------

const rupeesToPaise = (amount) => {

  if (!isValidCurrencyAmount(amount)) {

    throw new Error(
      "Invalid currency amount"
    );

  }

  return new Decimal(amount)
    .mul(100)
    .toNumber();

};


// ------------------------------------
// Convert Paise to Rupees
// ------------------------------------

const paiseToRupees = (amountPaise) => {

  if (
    !Number.isSafeInteger(amountPaise) ||
    amountPaise < 0
  ) {

    throw new Error(
      "Invalid amount in paise"
    );

  }

  return new Decimal(amountPaise)
    .div(100)
    .toNumber();

};


// ------------------------------------
// Calculate Discounted Price
// ------------------------------------

const calculateDiscountedPrice = (
  originalPrice,
  discountPercentage = 0
) => {

  if (!isValidCurrencyAmount(originalPrice)) {

    throw new Error(
      "Invalid original price"
    );

  }

  if (
    !Number.isFinite(discountPercentage) ||
    discountPercentage < 0 ||
    discountPercentage > 100
  ) {

    throw new Error(
      "Invalid discount percentage"
    );

  }

  return new Decimal(originalPrice)
    .mul(
      new Decimal(100).minus(discountPercentage)
    )
    .div(100)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
    .toNumber();

};


// ------------------------------------
// Calculate Percentage Discount
// in Integer Paise
// ------------------------------------

const calculatePercentageDiscountPaise = (
  amountPaise,
  discountPercentage
) => {

  if (
    !Number.isSafeInteger(amountPaise) ||
    amountPaise < 0
  ) {

    throw new Error(
      "Invalid amount in paise"
    );

  }

  if (
    !Number.isFinite(discountPercentage) ||
    discountPercentage < 0 ||
    discountPercentage > 100
  ) {

    throw new Error(
      "Invalid discount percentage"
    );

  }

  return new Decimal(amountPaise)
    .mul(discountPercentage)
    .div(100)
    .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
    .toNumber();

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


  // Calculate final selling price.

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
  isValidCurrencyAmount,
  rupeesToPaise,
  paiseToRupees,
  calculateDiscountedPrice,
  calculatePercentageDiscountPaise,
  getProductPricing,
};
