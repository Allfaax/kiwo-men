const {
  createCategory,
  getCategories,
  updateCategory,
  deleteCategory,
} = require("../../services/category.services");


const createCategoryController = async (req, res, next) => {
  try {
    if (!req.file) {
      const error = new Error("Category thumbnail is required");
      error.statusCode = 400;
      throw error;
    }

    const category = await createCategory({
      name: req.body.name,
      thumbnailBuffer: req.file.buffer,
    });

    res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: category,
    });
  } catch (error) {
    next(error);
  }
};



const getCategoriesController = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    const limit = Math.min(
      50,
      Math.max(1, parseInt(req.query.limit, 10) || 10)
    );

    const search = req.query.search?.trim() || "";

    const result = await getCategories({
      page,
      limit,
      search,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};




const updateCategoryController = async (req, res, next) => {
  try {
    const category = await updateCategory(req.params.categoryId, {
      name: req.body.name,
      thumbnailBuffer: req.file?.buffer,
    });

    res.status(200).json({
      success: true,
      message: "Category updated successfully",
      data: category,
    });
  } catch (error) {
    next(error);
  }
};




const deleteCategoryController = async (req, res, next) => {
  try {
    const category = await deleteCategory(req.params.categoryId);

    res.status(200).json({
      success: true,
      message: "Category deleted successfully",
      data: category,
    });
  } catch (error) {
    next(error);
  }
};




module.exports = {
  createCategoryController,
  getCategoriesController,
  updateCategoryController, 
  deleteCategoryController,
};