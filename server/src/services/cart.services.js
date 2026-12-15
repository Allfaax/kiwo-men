
const mongoose = require("mongoose");
const Decimal = require("decimal.js");

const Cart = require("../models/cart.model");
const Product = require("../models/product.model");
const Category = require("../models/category.model");
const Wishlist = require("../models/wishlist.model");

const {
  calculateDiscountedPrice,
} = require("../utils/pricing.utils");


// ------------------------------------
// Cart Configuration
// ------------------------------------

const MAX_QUANTITY = 10;


// ------------------------------------
// Validate Cart Product
// ------------------------------------

const validateCartProduct = async ({
  productId,
  variantId = null,
  quantity,
  session = null,
}) => {

  // Validate quantity.

  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX_QUANTITY
  ) {

    const error = new Error(
      `Quantity must be between 1 and ${MAX_QUANTITY}`
    );

    error.statusCode = 400;
    throw error;

  }


  // Find an active and published product.

const product = await Product.findOne({

  _id: productId,

  isPublished: true,

  isDeleted: false,

})
  .session(session)
  .lean();


  if (!product) {

    const error = new Error(
      "Product is not available"
    );

    error.statusCode = 404;
    throw error;

  }


  // Verify that the category is active.

const category = await Category.exists({

  _id: product.category,

  isDeleted: false,

}).session(session); 


  if (!category) {

    const error = new Error(
      "Product category is unavailable"
    );

    error.statusCode = 404;
    throw error;

  }


  let selectedVariant = null;

  let availableStock;

  let originalPrice;


  // ------------------------------------
  // Handle Variable Products
  // ------------------------------------

  if (product.hasVariants) {

    if (!variantId) {

      const error = new Error(
        "Please select a product variant"
      );

      error.statusCode = 400;
      throw error;

    }


    selectedVariant = product.variants.find(
      (variant) =>
        String(variant._id) ===
        String(variantId).toLowerCase()
    );


    if (!selectedVariant) {

      const error = new Error(
        "Selected variant is unavailable"
      );

      error.statusCode = 404;
      throw error;

    }


    availableStock = selectedVariant.stock;

    originalPrice = selectedVariant.price;

  }


  // ------------------------------------
  // Handle Simple Products
  // ------------------------------------

  else {

    if (variantId !== null) {

      const error = new Error(
        "Simple products cannot have a variant ID"
      );

      error.statusCode = 400;
      throw error;

    }


    availableStock = product.stock;

    originalPrice = product.price;

  }


  // ------------------------------------
  // Validate Stock
  // ------------------------------------

if (availableStock <= 0) {

  const error = new Error(
    "Product is out of stock"
  );

  error.statusCode = 409;

  error.availableStock = 0;

  error.maxAllowedQuantity = 0;

  error.canCorrectQuantity = false;

  throw error;

}


if (quantity > availableStock) {

  const error = new Error(
    `Only ${availableStock} units are available`
  );

  error.statusCode = 409;

  error.availableStock = availableStock;

  error.maxAllowedQuantity = Math.min(
    availableStock,
    MAX_QUANTITY
  );

  error.canCorrectQuantity = true;

  throw error;

}


  // ------------------------------------
  // Calculate Product Pricing
  // ------------------------------------

  const discountPercentage =
    product.discountPercentage ?? 0;


  const displayPrice =
    calculateDiscountedPrice(
      originalPrice,
      discountPercentage
    );


  return {

    product,

    selectedVariant,

    availableStock,

    originalPrice,

    displayPrice,

    discountPercentage,

    maxAllowedQuantity: Math.min(
      availableStock,
      MAX_QUANTITY
    ),

  };

};









// ------------------------------------
// Format Cart
// ------------------------------------

const formatCart = async (cart, session = null) => {

  const items = [];

  let subtotal = new Decimal(0);

  let totalDiscount = new Decimal(0);

  let cartTotal = new Decimal(0);

  let totalQuantity = 0;


  // ------------------------------------
  // Handle Empty Cart
  // ------------------------------------

  if (!cart || cart.items.length === 0) {

    return {
      items: [],
      totalItems: 0,
      totalQuantity: 0,
      subtotal: 0,
      totalDiscount: 0,
      cartTotal: 0,
      hasInvalidItems: false,
      canCheckout: false,
    };

  }


  // ------------------------------------
  // Format Each Cart Item
  // ------------------------------------

  for (const item of cart.items) {

    totalQuantity += item.quantity;


    try {

      const {

        product,

        selectedVariant,

        availableStock,

        originalPrice,

        displayPrice,

        discountPercentage,

        maxAllowedQuantity,

      } = await validateCartProduct({
        session,

        productId: item.product,

        variantId: item.variantId ?? null,

        quantity: item.quantity,

      });


      // ------------------------------------
      // Calculate Item Totals
      // ------------------------------------

      const originalTotal = new Decimal(
        originalPrice
      ).mul(item.quantity);


      const itemTotal = new Decimal(
        displayPrice
      ).mul(item.quantity);


      const discountAmount =
        originalTotal.minus(itemTotal);


      // ------------------------------------
      // Calculate Cart Totals
      // ------------------------------------

      subtotal = subtotal.plus(originalTotal);

      totalDiscount =
        totalDiscount.plus(discountAmount);

      cartTotal = cartTotal.plus(itemTotal);


      // ------------------------------------
      // Prepare Valid Cart Item
      // ------------------------------------

      items.push({

        _id: item._id,

        productId: product._id,

        name: product.name,

        image: product.images?.[0]?.url ?? null,

        hasVariants: product.hasVariants,

        variantId: item.variantId ?? null,

        attributes:
          selectedVariant?.attributes ?? [],

        quantity: item.quantity,

        availableStock,

        maxAllowedQuantity,

        originalPrice,

        displayPrice,

        discountPercentage,

        itemTotal: itemTotal.toNumber(),

        discountAmount:
          discountAmount.toNumber(),

        isValid: true,

        canCorrectQuantity: false,

        message: null,

      });

    } catch (error) {


      // Only handle expected business errors.
      // Unexpected database errors must propagate.

      if (
        ![400, 404, 409].includes(error.statusCode)
      ) {
        throw error;
      }


      // Retrieve basic product information
      // for unavailable cart items.

      const product = await Product.findById(
        item.product
      )
        .session(session)
        .select("name images hasVariants variants")
        .lean();


      const selectedVariant =
        product?.variants?.find(
          (variant) =>
            String(variant._id) ===
            String(item.variantId)
        );


      // ------------------------------------
      // Prepare Invalid Cart Item
      // ------------------------------------


// ------------------------------------
// Prepare Invalid Cart Item
// ------------------------------------

items.push({

  _id: item._id,

  productId: item.product,

  name:
    product?.name ?? "Unavailable product",

  image:
    product?.images?.[0]?.url ?? null,

  hasVariants:
    product?.hasVariants ??
    Boolean(item.variantId),

  variantId: item.variantId ?? null,

  attributes:
    selectedVariant?.attributes ?? [],

  quantity: item.quantity,

  availableStock:
    error.availableStock ?? null,

  maxAllowedQuantity:
    error.maxAllowedQuantity ?? null,

  canCorrectQuantity:
    error.canCorrectQuantity === true,

  originalPrice: null,

  displayPrice: null,

  discountPercentage: null,

  itemTotal: null,

  discountAmount: null,

  isValid: false,

  message: error.message,

});

    }

  }


  // ------------------------------------
  // Determine Checkout Eligibility
  // ------------------------------------

  const hasInvalidItems = items.some(
    (item) => !item.isValid
  );


  const canCheckout =
    items.length > 0 && !hasInvalidItems;


  // ------------------------------------
  // Return Formatted Cart
  // ------------------------------------

  return {

    items,

    totalItems: items.length,

    totalQuantity,

    subtotal: subtotal
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      .toNumber(),

    totalDiscount: totalDiscount
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      .toNumber(),

    cartTotal: cartTotal
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      .toNumber(),

    hasInvalidItems,

    canCheckout,

  };

};










// ------------------------------------
// Get Customer Cart
// ------------------------------------

const getCart = async (userId) => {

  const cart = await Cart.findOne({
    user: userId,
  }).lean();

  return formatCart(cart);

};


// ------------------------------------
// Add Cart Item
// ------------------------------------


// ------------------------------------
// Add Cart Item
// ------------------------------------

const addCartItem = async (
  userId,
  {
    productId,
    variantId = null,
    quantity = 1,
  }
) => {

  const session = await mongoose.startSession();

  let updatedCart;


  try {

    await session.withTransaction(async () => {


      // ------------------------------------
      // Validate Requested Product
      // ------------------------------------

      await validateCartProduct({

        productId,

        variantId,

        quantity,

        session,

      });


      // ------------------------------------
      // Find or Create Customer Cart
      // ------------------------------------

      let cart = await Cart.findOne({

        user: userId,

      }).session(session);


      if (!cart) {

        cart = new Cart({

          user: userId,

          items: [],

        });

      }


      // ------------------------------------
      // Check for Existing Cart Item
      // ------------------------------------

      const existingItem = cart.items.find(
        (item) => {

          const sameProduct =
            String(item.product) ===
            String(productId).toLowerCase();

          const sameVariant =
            String(item.variantId ?? null) ===
            String(variantId ?? null).toLowerCase();

          return sameProduct && sameVariant;

        }
      );


      // ------------------------------------
      // Update Existing Cart Item
      // ------------------------------------

      if (existingItem) {

        const nextQuantity =
          existingItem.quantity + quantity;


        await validateCartProduct({

          productId,

          variantId,

          quantity: nextQuantity,

          session,

        });


        existingItem.quantity = nextQuantity;

      }


      // ------------------------------------
      // Add New Cart Item
      // ------------------------------------

      else {

        cart.items.push({

          product: productId,

          variantId,

          quantity,

        });

      }


      // ------------------------------------
      // Save Cart Within Transaction
      // ------------------------------------

      await cart.save({ session });


      // ------------------------------------
      // Remove Product From Wishlist
      // ------------------------------------

      await Wishlist.updateOne(

        {
          user: userId,
          "items.product": productId,
        },

        {

          $pull: {
            items: {
              product: productId,
            },
          },

          $inc: {
            __v: 1,
          },

        },

        {
          session,
        }

      );


      updatedCart = cart.toObject();

    });

  } catch (error) {


    // Handle concurrent modifications.

    if (
      error instanceof mongoose.Error.VersionError ||
      error.code === 11000
    ) {

      const conflictError = new Error(
        "Your cart was updated by another request. Please try again."
      );

      conflictError.statusCode = 409;

      throw conflictError;

    }


    throw error;

  } finally {

    await session.endSession();

  }


  // ------------------------------------
  // Format Cart After Transaction Commits
  // ------------------------------------

  return formatCart(updatedCart);

};











// ------------------------------------
// Update Cart Item Quantity
// ------------------------------------

const updateCartItem = async (
  userId,
  itemId,
  { quantity }
) => {

  // Validate cart item ID.

  if (!/^[0-9a-fA-F]{24}$/.test(itemId)) {

    const error = new Error("Invalid cart item ID");

    error.statusCode = 400;
    throw error;

  }


  try {

    // Find customer's cart.

    const cart = await Cart.findOne({
      user: userId,
    });


    if (!cart) {

      const error = new Error("Cart not found");

      error.statusCode = 404;
      throw error;

    }


    // Find the requested cart item.

    const item = cart.items.id(itemId);


    if (!item) {

      const error = new Error("Cart item not found");

      error.statusCode = 404;
      throw error;

    }


    // Validate product, stock and quantity.

    await validateCartProduct({

      productId: item.product,

      variantId: item.variantId ?? null,

      quantity,

    });


    // Update quantity.

    item.quantity = quantity;


    // Save the updated cart.

    await cart.save();


    // Return formatted cart.

    return await formatCart(cart);

  } catch (error) {

    if (error instanceof mongoose.Error.VersionError) {

      const conflictError = new Error(
        "Your cart was updated by another request. Please try again."
      );

      conflictError.statusCode = 409;
      throw conflictError;

    }

    throw error;

  }

};


// ------------------------------------
// Remove Cart Item
// ------------------------------------

const removeCartItem = async (
  userId,
  itemId
) => {

  // Validate cart item ID.

  if (!/^[0-9a-fA-F]{24}$/.test(itemId)) {

    const error = new Error("Invalid cart item ID");

    error.statusCode = 400;
    throw error;

  }


  try {

    // Find customer's cart.

    const cart = await Cart.findOne({
      user: userId,
    });


    if (!cart) {

      const error = new Error("Cart not found");

      error.statusCode = 404;
      throw error;

    }


    // Find the requested cart item.

    const item = cart.items.id(itemId);


    if (!item) {

      const error = new Error("Cart item not found");

      error.statusCode = 404;
      throw error;

    }


    // Remove item from the cart.

    cart.items.pull(itemId);


    // Save the updated cart.

    await cart.save();


    // Return formatted cart.

    return await formatCart(cart);

  } catch (error) {

    if (error instanceof mongoose.Error.VersionError) {

      const conflictError = new Error(
        "Your cart was updated by another request. Please try again."
      );

      conflictError.statusCode = 409;
      throw conflictError;

    }

    throw error;

  }

};


// ------------------------------------
// Exports
// ------------------------------------

module.exports = {
  formatCart,

  validateCartProduct,

  getCart,

  addCartItem,

  updateCartItem,

  removeCartItem,

};
