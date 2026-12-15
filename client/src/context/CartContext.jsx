
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  useCallback,
} from "react";

import { useAuth } from "./AuthContext";

import {
  getCart as getCartRequest,
  addCartItem as addCartItemRequest,
  updateCartItem as updateCartItemRequest,
  removeCartItem as removeCartItemRequest,
} from "../services/cart.services";


const CartContext = createContext(null);


// ------------------------------------
// Default Empty Cart
// ------------------------------------

const EMPTY_CART = {

  items: [],

  totalItems: 0,

  totalQuantity: 0,

  subtotal: 0,

  totalDiscount: 0,

  cartTotal: 0,

  hasInvalidItems: false,

  canCheckout: false,

};


// ------------------------------------
// Cart Provider
// ------------------------------------

export function CartProvider({ children }) {

  const {
    user,
    loading: authLoading,
    loggingOut,
  } = useAuth();


  const [cart, setCart] = useState(EMPTY_CART);

  const [loading, setLoading] = useState(true);

  const [updating, setUpdating] = useState(false);

  const [error, setError] = useState(null);

  const [cartOwner, setCartOwner] = useState(null);


  const requestVersion = useRef(0);

  const updatingRef = useRef(false);


  const userId = user?._id ?? user?.id ?? null;

  const isCustomer =
    Boolean(userId) &&
    user?.role === "customer";


  // ------------------------------------
  // Fetch Customer Cart
  // ------------------------------------

  const refreshCart = useCallback(async () => {

    if (authLoading || loggingOut || !isCustomer) {
      return;
    }

    if (updatingRef.current) {
      return;
    }


    const version = ++requestVersion.current;


    try {

      setLoading(true);

      setError(null);


      const result = await getCartRequest();


      if (version !== requestVersion.current) {
        return;
      }


      setCart(result.data ?? EMPTY_CART);

      setCartOwner(userId);

    } catch (err) {

      if (version !== requestVersion.current) {
        return;
      }

      setError(err.message);

      if (err.statusCode === 401 ||
          err.statusCode === 403) {

        setCart(EMPTY_CART);

        setCartOwner(null);

      }

    } finally {

      if (version === requestVersion.current) {

        setLoading(false);

      }

    }

  }, [
    userId,
    isCustomer,
    authLoading,
    loggingOut,
  ]);


  // ------------------------------------
  // Synchronize Cart With Authentication
  // ------------------------------------

  useEffect(() => {

    requestVersion.current++;

    updatingRef.current = false;

    setCart(EMPTY_CART);

    setCartOwner(null);

    setError(null);

    setUpdating(false);


    if (authLoading) {

      setLoading(true);

    } else if (!isCustomer || loggingOut) {

      setLoading(false);

    } else {

      refreshCart();

    }


    return () => {

      requestVersion.current++;

    };

  }, [
    userId,
    isCustomer,
    authLoading,
    loggingOut,
    refreshCart,
  ]);


  // ------------------------------------
  // Execute Cart Mutation
  // ------------------------------------

  const executeCartAction = async (
    action,
    { notifyWishlist = false } = {}
  ) => {

    if (!isCustomer || authLoading || loggingOut) {

      const err = new Error(
        "Please sign in to access your cart"
      );

      err.statusCode = 401;

      throw err;

    }


    if (updatingRef.current) {

      const err = new Error(
        "Another cart operation is in progress"
      );

      err.statusCode = 409;

      throw err;

    }


    updatingRef.current = true;

    const version = ++requestVersion.current;


    try {

      setUpdating(true);

      setLoading(false);

      setError(null);


      const result = await action();


      if (version !== requestVersion.current) {
        return null;
      }


      setCart(result.data ?? EMPTY_CART);

      setCartOwner(userId);


      // Notify Wishlist Context after adding
      // a product successfully to the cart.

      if (notifyWishlist) {

        window.dispatchEvent(
          new CustomEvent(
            "kiwo:wishlist-updated"
          )
        );

      }


      return result.data;

    } catch (err) {

      if (version === requestVersion.current) {

        setError(err.message);

        if (err.statusCode === 401 ||
            err.statusCode === 403) {

          setCart(EMPTY_CART);

          setCartOwner(null);

        }

      }

      throw err;

    } finally {

      if (version === requestVersion.current) {

        updatingRef.current = false;

        setUpdating(false);

      }

    }

  };


  // ------------------------------------
  // Add Product To Cart
  // ------------------------------------

  const addToCart = ({
    productId,
    variantId = null,
    quantity = 1,
  }) => {

    return executeCartAction(

      () => addCartItemRequest({

        productId,

        variantId,

        quantity,

      }),

      {
        notifyWishlist: true,
      }

    );

  };


  // ------------------------------------
  // Update Cart Item Quantity
  // ------------------------------------

  const updateQuantity = (
    itemId,
    quantity
  ) => {

    return executeCartAction(
      () => updateCartItemRequest(
        itemId,
        quantity
      )
    );

  };


  // ------------------------------------
  // Remove Cart Item
  // ------------------------------------

  const removeFromCart = (itemId) => {

    return executeCartAction(
      () => removeCartItemRequest(itemId)
    );

  };


  // ------------------------------------
  // Prevent Previous Account Data Exposure
  // ------------------------------------

  const visibleCart =
    isCustomer &&
    !authLoading &&
    !loggingOut &&
    cartOwner === userId
      ? cart
      : EMPTY_CART;


  // ------------------------------------
  // Context Provider
  // ------------------------------------

  return (

    <CartContext.Provider

      value={{

        cart: visibleCart,

        cartCount: visibleCart.totalQuantity,

        loading,

        updating,

        error,

        refreshCart,

        addToCart,

        updateQuantity,

        removeFromCart,

      }}

    >

      {children}

    </CartContext.Provider>

  );

}


// ------------------------------------
// Cart Hook
// ------------------------------------

export function useCart() {

  const context = useContext(CartContext);


  if (!context) {

    throw new Error(
      "useCart must be used inside CartProvider"
    );

  }


  return context;

}
