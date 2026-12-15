
const { z } = require("zod");


// ------------------------------------
// MongoDB ObjectId Validation
// ------------------------------------

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    "Invalid ID"
  );


// ------------------------------------
// Quantity Validation
// ------------------------------------

const quantitySchema = z
  .number()
  .int("Quantity must be a whole number")
  .min(1, "Quantity must be at least 1")
  .max(10, "Quantity cannot exceed 10");


// ------------------------------------
// Add Cart Item Schema
// ------------------------------------

const addCartItemSchema = z.object({

  productId: objectIdSchema,

  variantId: objectIdSchema
    .nullable()
    .optional()
    .default(null),

  quantity: quantitySchema
    .optional()
    .default(1),

}).strict();


// ------------------------------------
// Update Cart Item Quantity Schema
// ------------------------------------

const updateCartItemSchema = z.object({

  quantity: quantitySchema,

}).strict();


// ------------------------------------
// Exports
// ------------------------------------

module.exports = {
  addCartItemSchema,
  updateCartItemSchema,
};
