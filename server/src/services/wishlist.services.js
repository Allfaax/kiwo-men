
const mongoose = require("mongoose");

const Wishlist = require("../models/wishlist.model");
const Product = require("../models/product.model");
const Category = require("../models/category.model");

const {
  getProductPricing,
} = require("../utils/pricing.utils");


// ------------------------------------
// Validate Wishlist Product
// ------------------------------------

const validateWishlistProduct = async (productId) => {

  // Validate product ID.

  if (!/^[0-9a-fA-F]{24}$/.test(productId)) {

    const error = new Error("Invalid product ID");

    error.statusCode = 400;
    throw error;

  }


  // Find published and non-deleted product.

  const product = await Product.findOne({

    _id: productId,

    isPublished: true,

    isDeleted: false,

  }).lean();


  if (!product) {

    const error = new Error(
      "Product is not available"
    );

    error.statusCode = 404;
    throw error;

  }


  // Verify that the category is active.

  const category = await Category.findOne({

    _id: product.category,

    isDeleted: false,

  })
    .select("_id name slug")
    .lean();


  if (!category) {

    const error = new Error(
      "Product category is unavailable"
    );

    error.statusCode = 404;
    throw error;

  }


  // Return validated product information.

  return {

    product,

    category,

  };

};








// ------------------------------------
// Format Wishlist
// ------------------------------------

const formatWishlist = async (wishlist) => {

  // Handle empty wishlist.

  if (!wishlist || wishlist.items.length === 0) {

    return {
      items: [],
      totalItems: 0,
    };

  }


  const items = [];


  // ------------------------------------
  // Format Each Wishlist Item
  // ------------------------------------

  for (const item of wishlist.items) {

    try {

      const {
        product,
        category,
      } = await validateWishlistProduct(
        item.product
      );


      // Calculate current product pricing.

      const pricing = getProductPricing(product);


      // Prepare available wishlist product.

      items.push({

        productId: product._id,

        name: product.name,

        images: product.images.map((image) => ({
          url: image.url,
        })),

        category,

        hasVariants: product.hasVariants,

        availability: pricing.availability,

        originalPrice: pricing.originalPrice,

        displayPrice: pricing.displayPrice,

        discountPercentage:
          pricing.discountPercentage,

        addedAt: item.addedAt,

        isAvailable: true,

        canAddToCart:
          pricing.availability === "in_stock",

        message: null,

      });

    } catch (error) {


      // Unexpected errors must propagate.

      if (![400, 404].includes(error.statusCode)) {
        throw error;
      }


      // Keep unavailable items removable.

      items.push({

        productId: item.product,

        name: "Unavailable product",

        images: [],

        category: null,

        hasVariants: false,

        availability: "unavailable",

        originalPrice: null,

        displayPrice: null,

        discountPercentage: null,

        addedAt: item.addedAt,

        isAvailable: false,

        canAddToCart: false,

        message: error.message,

      });

    }

  }


  // Show recently added products first.

  items.sort(
    (a, b) =>
      new Date(b.addedAt) - new Date(a.addedAt)
  );


  return {

    items,

    totalItems: items.length,

  };

};


// ------------------------------------
// Get Customer Wishlist
// ------------------------------------

const getWishlist = async (userId) => {

  const wishlist = await Wishlist.findOne({
    user: userId,
  }).lean();


  return formatWishlist(wishlist);

};








// ------------------------------------
// Add Wishlist Item
// ------------------------------------

const addWishlistItem = async (
  userId,
  { productId }
) => {

  try {

    // Validate product and category.

    await validateWishlistProduct(productId);


    // Find customer's wishlist.

    let wishlist = await Wishlist.findOne({
      user: userId,
    });


    // Create wishlist if it does not exist.

    if (!wishlist) {

      wishlist = new Wishlist({
        user: userId,
        items: [],
      });

    }


    // Check whether the product already exists.

    const existingItem = wishlist.items.find(
      (item) =>
        String(item.product) ===
        String(productId).toLowerCase()
    );


    // Prevent duplicate wishlist items.

    if (existingItem) {

      return await formatWishlist(wishlist);

    }


    // Add product to wishlist.

    wishlist.items.push({

      product: productId,

      addedAt: new Date(),

    });


    // Save wishlist.

    await wishlist.save();


    // Return updated wishlist.

    return await formatWishlist(wishlist);

  } catch (error) {

    // Handle concurrent wishlist modifications.

    if (
      error instanceof mongoose.Error.VersionError ||
      error.code === 11000
    ) {

      const conflictError = new Error(
        "Your wishlist was updated by another request. Please try again."
      );

      conflictError.statusCode = 409;

      throw conflictError;

    }

    throw error;

  }

};


// ------------------------------------
// Remove Wishlist Item
// ------------------------------------

const removeWishlistItem = async (
  userId,
  productId
) => {

  // Validate product ID.

  if (!/^[0-9a-fA-F]{24}$/.test(productId)) {

    const error = new Error("Invalid product ID");

    error.statusCode = 400;

    throw error;

  }


  try {

    // Find customer's wishlist.

    const wishlist = await Wishlist.findOne({
      user: userId,
    });


    // Handle nonexistent wishlist.

    if (!wishlist) {

      return formatWishlist(null);

    }


    // Find the requested product.

    const existingItem = wishlist.items.find(
      (item) =>
        String(item.product) ===
        String(productId).toLowerCase()
    );


    // Product already removed.

    if (!existingItem) {

      return await formatWishlist(wishlist);

    }


    // Remove product from wishlist.

    wishlist.items = wishlist.items.filter(
      (item) =>
        String(item.product) !==
        String(productId).toLowerCase()
    );


    // Save updated wishlist.

    await wishlist.save();


    // Return updated wishlist.

    return await formatWishlist(wishlist);

  } catch (error) {

    if (
      error instanceof mongoose.Error.VersionError
    ) {

      const conflictError = new Error(
        "Your wishlist was updated by another request. Please try again."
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

  getWishlist,

  addWishlistItem,

  removeWishlistItem,

};
