const {
  createProduct,
  getProducts,
  updateProduct,
  deleteProduct,
} = require("../../services/product.services");


// ------------------------------------
// Create Product Controller
// ------------------------------------

const createProductController = async (req, res, next) => {
  try {

    const product = await createProduct({
      productData: req.body,

      imageBuffers: (req.files || []).map(
        (file) => file.buffer
      ),
    });

    res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: product,
    });

  } catch (error) {
    next(error);
  }
};


// ------------------------------------
// Get Products Controller (Admin)
// ------------------------------------

const getProductsController = async (req, res, next) => {
  try {
    // Pagination
    const page = Math.max(
      1,
      parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      50,
      Math.max(1, parseInt(req.query.limit, 10) || 10)
    );

    // Search
    const search = req.query.search?.trim() || "";

    // Category filter
    const category = req.query.category?.trim() || "";

    // Publication status filter
    let isPublished;

    if (req.query.isPublished !== undefined) {
      if (req.query.isPublished === "true") {
        isPublished = true;
      } else if (req.query.isPublished === "false") {
        isPublished = false;
      } else {
        const error = new Error(
          "isPublished must be either true or false"
        );

        error.statusCode = 400;
        throw error;
      }
    }

    // Call Product Service
    const result = await getProducts({
      page,
      limit,
      search,
      category,
      isPublished,
    });

    res.status(200).json({
      success: true,
      data: result,
    });

  } catch (error) {
    next(error);
  }
};



// ------------------------------------
// Update Product Controller
// ------------------------------------

const updateProductController = async (req, res, next) => {
  try {
    const product = await updateProduct(
      req.params.productId,
      {
        admin: req.user._id,
        productData: req.body,

        imageBuffers: (req.files || []).map(
          (file) => file.buffer
        ),
      }
    );

    res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: product,
    });

  } catch (error) {
    next(error);
  }
};



const deleteProductController = async (req, res, next) => {
  try {
    const product = await deleteProduct(
      req.params.productId
    );

    res.status(200).json({
      success: true,
      message: "Product deleted successfully",
      data: product,
    });

  } catch (error) {
    next(error);
  }
};




// ------------------------------------
// Exports
// ------------------------------------

module.exports = {
  createProductController,
  getProductsController,
  updateProductController,
  deleteProductController,
};
