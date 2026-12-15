
const {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
} = require("../../services/cart.services");


// ------------------------------------
// Get Customer Cart
// ------------------------------------

const getCartController = async (req, res, next) => {

  try {

    const userId = req.user._id;

    const cart = await getCart(userId);

    res.status(200).json({

      success: true,

      data: cart,

    });

  } catch (error) {

    next(error);

  }

};


// ------------------------------------
// Add Cart Item
// ------------------------------------

const addCartItemController = async (req, res, next) => {

  try {

    const userId = req.user._id;

    const cart = await addCartItem(
      userId,
      req.body
    );

    res.status(200).json({

      success: true,

      message: "Product added to cart",

      data: cart,

    });

  } catch (error) {

    next(error);

  }

};


// ------------------------------------
// Update Cart Item Quantity
// ------------------------------------

const updateCartItemController = async (req, res, next) => {

  try {

    const userId = req.user._id;

    const { itemId } = req.params;

    const cart = await updateCartItem(
      userId,
      itemId,
      req.body
    );

    res.status(200).json({

      success: true,

      message: "Cart item quantity updated",

      data: cart,

    });

  } catch (error) {

    next(error);

  }

};


// ------------------------------------
// Remove Cart Item
// ------------------------------------

const removeCartItemController = async (req, res, next) => {

  try {

    const userId = req.user._id;

    const { itemId } = req.params;

    const cart = await removeCartItem(
      userId,
      itemId
    );

    res.status(200).json({

      success: true,

      message: "Cart item removed",

      data: cart,

    });

  } catch (error) {

    next(error);

  }

};


// ------------------------------------
// Exports
// ------------------------------------

module.exports = {

  getCartController,

  addCartItemController,

  updateCartItemController,

  removeCartItemController,

};
