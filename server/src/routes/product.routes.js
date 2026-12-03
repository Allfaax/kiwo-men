const express = require("express");

const {
  getCustomerProductsController,
  getCustomerProductByIdController,
} = require("../controllers/user/product.controller");

const router = express.Router();


// ------------------------------------
// Public Product Listing
// ------------------------------------

router.get("/", getCustomerProductsController);


// ------------------------------------
// Public Product Details
// ------------------------------------

router.get("/:productId", getCustomerProductByIdController);


module.exports = router;