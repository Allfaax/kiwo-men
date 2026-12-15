
const mongoose = require("mongoose");


// ------------------------------------
// Cart Item Schema
// ------------------------------------

const cartItemSchema = new mongoose.Schema({

  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Product",
    required: true,
  },

  variantId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null,
  },

  quantity: {
    type: Number,
    required: true,

    min: [1, "Quantity must be at least 1"],

    max: [10, "Quantity cannot exceed 10"],

    validate: {
      validator: Number.isInteger,
      message: "Quantity must be a whole number",
    },
  },

});


// ------------------------------------
// Cart Schema
// ------------------------------------

const cartSchema = new mongoose.Schema(

  {

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    items: {
      type: [cartItemSchema],
      default: [],
    },

  },

  {
    timestamps: true,
    optimisticConcurrency: true,
  }

);


// ------------------------------------
// Prevent Duplicate Cart Items
// ------------------------------------

cartSchema.pre("validate", function () {

  const combinations = new Set();

  this.items.forEach((item, index) => {

    const key = JSON.stringify([
      String(item.product),
      item.variantId
        ? String(item.variantId)
        : null,
    ]);

    if (combinations.has(key)) {

      this.invalidate(
        `items.${index}`,
        "Duplicate cart items are not allowed"
      );

    }

    combinations.add(key);

  });

});


// ------------------------------------
// Export Model
// ------------------------------------

module.exports = mongoose.model("Cart", cartSchema);
 