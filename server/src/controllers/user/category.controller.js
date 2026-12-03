
const {
  getCategories,
} = require("../../services/category.services");


// ------------------------------------
// Get Categories Controller (Public)
// ------------------------------------

const getPublicCategoriesController = async (req, res, next) => {
  try {
    // 1. Pagination

    const page = req.query.page === undefined
      ? 1
      : Number(req.query.page);

    const limit = req.query.limit === undefined
      ? 50
      : Number(req.query.limit);

    if (!Number.isInteger(page) || page < 1) {
      const error = new Error(
        "Page must be a positive integer"
      );
      error.statusCode = 400;
      throw error;
    }

    if (!Number.isInteger(limit) || limit < 1) {
      const error = new Error(
        "Limit must be a positive integer"
      );
      error.statusCode = 400;
      throw error;
    }

    // Maximum 50 categories per request.
    const safeLimit = Math.min(limit, 50);


    // 2. Search

    if (
      req.query.search !== undefined &&
      typeof req.query.search !== "string"
    ) {
      const error = new Error("Invalid search parameter");
      error.statusCode = 400;
      throw error;
    }

    const search = req.query.search?.trim() || "";


    // 3. Get active categories

    const result = await getCategories({
      page,
      limit: safeLimit,
      search,
    });


    // 4. Send response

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
  getPublicCategoriesController,
};
