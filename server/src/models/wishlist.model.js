
const mongoose = require("mongoose");


// ------------------------------------
// Wishlist Item Schema
// ------------------------------------

const wishlistItemSchema = new mongoose.Schema(

  {

    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    addedAt: {
      type: Date,
      default: Date.now,
    },

  },

  {
    _id: false,
  }

);


// ------------------------------------
// Wishlist Schema
// ------------------------------------

const wishlistSchema = new mongoose.Schema(

  {

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    items: {
      type: [wishlistItemSchema],
      default: [],
    },

  },

  {
    timestamps: true,
    optimisticConcurrency: true,
  }

);


// ------------------------------------
// Prevent Duplicate Wishlist Products
// ------------------------------------

wishlistSchema.pre("validate", function () {

  const products = new Set();

  this.items.forEach((item, index) => {

    const productId = String(item.product);

    if (products.has(productId)) {

      this.invalidate(
        `items.${index}.product`,
        "Duplicate wishlist products are not allowed"
      );

    }

    products.add(productId);

  });

});


// ------------------------------------
// Export Model
// ------------------------------------

module.exports = mongoose.model(
  "Wishlist",
  wishlistSchema
);
