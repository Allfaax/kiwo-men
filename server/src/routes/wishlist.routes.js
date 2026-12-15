
const express = require("express");

const {
  requireAuth,
  authorize,
} = require("../middlewares/auth.middleware");

const validate = require("../middlewares/validate.middleware");

const {
  addWishlistItemSchema,
} = require("../validators/wishlist.validator");

const {
  getWishlistController,
  addWishlistItemController,
  removeWishlistItemController,
} = require("../controllers/user/wishlist.controller");


const router = express.Router();


// ------------------------------------
// Protect All Wishlist Routes
// ------------------------------------

router.use(
  requireAuth,
  authorize("customer")
);


// ------------------------------------
// Get Customer Wishlist
// ------------------------------------

router.get(
  "/",
  getWishlistController
);


// ------------------------------------
// Add Wishlist Item
// ------------------------------------

router.post(
  "/items",
  validate(addWishlistItemSchema),
  addWishlistItemController
);


// ------------------------------------
// Remove Wishlist Item
// ------------------------------------

router.delete(
  "/items/:productId",
  removeWishlistItemController
);


// ------------------------------------
// Export Router
// ------------------------------------

module.exports = router;
