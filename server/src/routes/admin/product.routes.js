const express = require("express");

const {
  createProductController,
  getProductsController,
  updateProductController,
  deleteProductController,
} = require("../../controllers/admin/product.controller");

const {
  uploadProductImages,
} = require("../../middlewares/upload.middleware");

const validate = require("../../middlewares/validate.middleware");

const {
  createProductSchema,
  updateProductSchema,
} = require("../../validators/product.validator");

const router = express.Router();




router.get(
  "/",
  getProductsController
);


router.post(
  "/",
  uploadProductImages,
  validate(createProductSchema),
  createProductController
);



router.patch(
  "/:productId",
  uploadProductImages,
  validate(updateProductSchema),
  updateProductController
);



router.delete(
  "/:productId",
  deleteProductController
);

module.exports = router;