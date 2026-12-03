
const mongoose = require("mongoose");
const slugify = require("slugify");

const Category = require("../models/category.model");
const Product = require("../models/product.model");

const cloudinary = require("../config/cloudinary");

const {
  uploadCategoryThumbnail,
} = require("./upload.service");


// ------------------------------------
// Create Category
// ------------------------------------

const createCategory = async ({ name, thumbnailBuffer }) => {

  const normalizedName = name.trim().toUpperCase();

  const existingCategory = await Category.findOne({
    name: normalizedName,
    isDeleted: false,
  });

  if (existingCategory) {
    const error = new Error("Category already exists");
    error.statusCode = 409;
    throw error;
  }

  const slug = slugify(normalizedName, {
    lower: true,
    strict: true,
  });

  // Generate the category ID before uploading the image.

  const categoryId = new mongoose.Types.ObjectId();

  // Upload thumbnail using the category ID.

  const uploadResult = await uploadCategoryThumbnail(
    thumbnailBuffer,
    categoryId
  );

  try {

    const category = await Category.create({
      _id: categoryId,
      name: normalizedName,
      slug,
      thumbnail: uploadResult.secure_url,
    });

    return category;

  } catch (error) {

    await cloudinary.uploader.destroy(
      uploadResult.public_id
    );

    throw error;
  }
};


// ------------------------------------
// Get Categories
// ------------------------------------

const getCategories = async ({ page, limit, search }) => {

  const filter = {
    isDeleted: false,
  };

  if (search) {

    const escapedSearch = search.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    filter.name = {
      $regex: escapedSearch,
      $options: "i",
    };
  }

  const skip = (page - 1) * limit;

  const [categories, totalCategories] = await Promise.all([

    Category.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Category.countDocuments(filter),

  ]);

  return {
    categories,

    pagination: {
      currentPage: page,
      totalPages: Math.ceil(totalCategories / limit),
      totalCategories,
      limit,
    },
  };
};


// ------------------------------------
// Update Category
// ------------------------------------

const updateCategory = async (
  categoryId,
  { name, thumbnailBuffer }
) => {

  const category = await Category.findOne({
    _id: categoryId,
    isDeleted: false,
  });

  if (!category) {
    const error = new Error("Category not found");
    error.statusCode = 404;
    throw error;
  }

  // Update name and slug.

  if (name !== undefined) {

    const normalizedName = name.trim().toUpperCase();

    const existingCategory = await Category.findOne({
      name: normalizedName,
      isDeleted: false,
      _id: { $ne: categoryId },
    });

    if (existingCategory) {
      const error = new Error("Category already exists");
      error.statusCode = 409;
      throw error;
    }

    category.name = normalizedName;

    category.slug = slugify(normalizedName, {
      lower: true,
      strict: true,
    });
  }

  // Replace thumbnail using the same Cloudinary public_id.

  if (thumbnailBuffer) {

    const uploadResult = await uploadCategoryThumbnail(
      thumbnailBuffer,
      category._id
    );

    category.thumbnail = uploadResult.secure_url;
  }

  await category.save();

  return category;
};


// ------------------------------------
// Delete Category (Cascading Soft Delete)
// ------------------------------------

const deleteCategory = async (categoryId) => {

  // 1. Validate category ID.

  if (!/^[0-9a-fA-F]{24}$/.test(categoryId)) {
    const error = new Error("Invalid category ID");
    error.statusCode = 400;
    throw error;
  }

  // 2. Create a MongoDB session.

  const session = await mongoose.startSession();

  let deletedCategory;

  try {

    // 3. Execute both updates inside a transaction.

    await session.withTransaction(async () => {

      // 4. Find and soft-delete the active category.

      const category = await Category.findOneAndUpdate(
        {
          _id: categoryId,
          isDeleted: false,
        },
        {
          $set: {
            isDeleted: true,
          },
        },
        {
          returnDocument: "after",
          session,
        }
      );

      if (!category) {
        const error = new Error("Category not found");
        error.statusCode = 404;
        throw error;
      }

      // 5. Soft-delete all associated active products.
      // Includes both published and unpublished products.

      await Product.updateMany(
        {
          category: category._id,
          isDeleted: false,
        },
        {
          $set: {
            isDeleted: true,
          },
        },
        {
          session,
        }
      );

      // 6. Preserve the existing category response.

      deletedCategory = category;

      // Transaction commits automatically if no error occurs.

    });

    return deletedCategory;

  } finally {

    // 7. Always close the MongoDB session.

    await session.endSession();
  }
};


// ------------------------------------
// Exports
// ------------------------------------

module.exports = {
  createCategory,
  getCategories,
  updateCategory,
  deleteCategory,
};
