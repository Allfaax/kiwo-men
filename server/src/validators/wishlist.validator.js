
const { z } = require("zod");


// ------------------------------------
// MongoDB ObjectId Validation
// ------------------------------------

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    "Invalid product ID"
  );


// ------------------------------------
// Add Wishlist Item Schema
// ------------------------------------

const addWishlistItemSchema = z.object({

  productId: objectIdSchema,

}).strict();


// ------------------------------------
// Exports
// ------------------------------------

module.exports = {
  addWishlistItemSchema,
};
