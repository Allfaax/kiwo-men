const express = require("express");

const {
  createCategoryController,
  getCategoriesController,
  updateCategoryController,
  deleteCategoryController,
} = require("../../controllers/admin/category.controller");

const {
  uploadCategoryImage,
} = require("../../middlewares/upload.middleware");

const router = express.Router();

router.get("/", getCategoriesController);

router.post("/", uploadCategoryImage, createCategoryController);

router.patch("/:categoryId", uploadCategoryImage, updateCategoryController);

router.delete("/:categoryId", deleteCategoryController);

module.exports = router;