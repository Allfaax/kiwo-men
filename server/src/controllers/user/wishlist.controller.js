
const {
  getWishlist,
  addWishlistItem,
  removeWishlistItem,
} = require("../../services/wishlist.services");


// ------------------------------------
// Get Customer Wishlist
// ------------------------------------

const getWishlistController = async (req, res, next) => {

  try {

    const userId = req.user._id;

    const wishlist = await getWishlist(userId);

    res.status(200).json({

      success: true,

      data: wishlist,

    });

  } catch (error) {

    next(error);

  }

};


// ------------------------------------
// Add Wishlist Item
// ------------------------------------

const addWishlistItemController = async (req, res, next) => {

  try {

    const userId = req.user._id;

    const wishlist = await addWishlistItem(
      userId,
      req.body
    );

    res.status(200).json({

      success: true,

      message: "Product saved to wishlist",

      data: wishlist,

    });

  } catch (error) {

    next(error);

  }

};


// ------------------------------------
// Remove Wishlist Item
// ------------------------------------

const removeWishlistItemController = async (req, res, next) => {

  try {

    const userId = req.user._id;

    const { productId } = req.params;

    const wishlist = await removeWishlistItem(
      userId,
      productId
    );

    res.status(200).json({

      success: true,

      message: "Product removed from wishlist",

      data: wishlist,

    });

  } catch (error) {

    next(error);

  }

};


// ------------------------------------
// Exports
// ------------------------------------

module.exports = {

  getWishlistController,

  addWishlistItemController,

  removeWishlistItemController,

};
