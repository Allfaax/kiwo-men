
const {
  getCustomerProducts,
  getCustomerProductById,
} = require("../../services/product.services");


// ------------------------------------
// Get Products Controller (Customer)
// ------------------------------------

const getCustomerProductsController = async (req, res, next) => {
  try {

    // 1. Pagination

    const pageValue = req.query.page;
    const limitValue = req.query.limit;

    const page = pageValue === undefined
      ? 1
      : Number(pageValue);

    if (!Number.isInteger(page) || page < 1) {
      const error = new Error(
        "Page must be a positive integer"
      );

      error.statusCode = 400;
      throw error;
    }

    let limit = limitValue === undefined
      ? 10
      : Number(limitValue);

    if (!Number.isInteger(limit) || limit < 1) {
      const error = new Error(
        "Limit must be a positive integer"
      );

      error.statusCode = 400;
      throw error;
    }

    // Maximum 50 products per request.
    limit = Math.min(limit, 50);


    // 2. Search

    const search = req.query.search?.trim() || "";


    // 3. Category filter

    const category = req.query.category?.trim() || "";


    // 4. Price filters

    const parsePrice = (value, fieldName) => {

      if (value === undefined || value.trim() === "") {
        return undefined;
      }

      const price = Number(value);

      if (!Number.isFinite(price) || price < 0) {

        const error = new Error(
          `${fieldName} must be a valid non-negative number`
        );

        error.statusCode = 400;
        throw error;
      }

      return price;
    };


    const minPrice = req.query.minPrice === undefined

      ? undefined

      : parsePrice(
          req.query.minPrice,
          "Minimum price"
        );


    const maxPrice = req.query.maxPrice === undefined

      ? undefined

      : parsePrice(
          req.query.maxPrice,
          "Maximum price"
        );


    // 5. Sorting

    const sortBy = req.query.sortBy?.trim() || "";

    const sortOrder = req.query.sortOrder?.trim() || "asc";


    if (sortBy && !["price", "name"].includes(sortBy)) {

      const error = new Error(
        "sortBy must be either price or name"
      );

      error.statusCode = 400;
      throw error;
    }


    if (!["asc", "desc"].includes(sortOrder)) {

      const error = new Error(
        "sortOrder must be either asc or desc"
      );

      error.statusCode = 400;
      throw error;
    }


    // 6. Call Product Service

    const result = await getCustomerProducts({
      page,
      limit,
      search,
      category,
      minPrice,
      maxPrice,
      sortBy,
      sortOrder,
    });


    // 7. Send Response

    res.status(200).json({
      success: true,
      data: result,
    });

  } catch (error) {
    next(error);
  }
};




// ------------------------------------
// Get Product Details Controller
// ------------------------------------

const getCustomerProductByIdController = async (
  req,
  res,
  next
) => {

  try {

    // 1. Extract product ID.

    const { productId } = req.params;


    // 2. Call Product Details service.

    const result = await getCustomerProductById(
      productId
    );


    // 3. Send successful response.

    res.status(200).json({

      success: true,

      data: result,

    });

  } catch (error) {

    next(error);

  }

};




// ------------------------------------
// Exports
// ------------------------------------

module.exports = {
  getCustomerProductsController,
  getCustomerProductByIdController,
};
