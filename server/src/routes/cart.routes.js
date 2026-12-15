
const express = require("express");

const {
  requireAuth,
  authorize,
} = require("../middlewares/auth.middleware");

const validate = require("../middlewares/validate.middleware");

const {
  addCartItemSchema,
  updateCartItemSchema,
} = require("../validators/cart.validator");

const {
  getCartController,
  addCartItemController,
  updateCartItemController,
  removeCartItemController,
} = require("../controllers/user/cart.controller");


const router = express.Router();


// ------------------------------------
// Protect All Cart Routes
// ------------------------------------

router.use(
  requireAuth,
  authorize("customer")
);


// ------------------------------------
// Get Customer Cart
// ------------------------------------

router.get(
  "/",
  getCartController
);


// ------------------------------------
// Add Cart Item
// ------------------------------------

router.post(
  "/items",
  validate(addCartItemSchema),
  addCartItemController
);


// ------------------------------------
// Update Cart Item Quantity
// ------------------------------------

router.patch(
  "/items/:itemId",
  validate(updateCartItemSchema),
  updateCartItemController
);


// ------------------------------------
// Remove Cart Item
// ------------------------------------

router.delete(
  "/items/:itemId",
  removeCartItemController
);


// ------------------------------------
// Export Router
// ------------------------------------

module.exports = router;
