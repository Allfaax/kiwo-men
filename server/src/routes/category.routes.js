
const express = require("express");

const {
  getPublicCategoriesController,
} = require("../controllers/user/category.controller");

const router = express.Router();

// Public category listing.
// No authentication required.

router.get("/", getPublicCategoriesController);

module.exports = router;
