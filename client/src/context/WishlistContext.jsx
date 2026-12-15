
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
  getWishlist as getWishlistRequest,
  addWishlistItem as addWishlistItemRequest,
  removeWishlistItem as removeWishlistItemRequest,
} from "../services/wishlist.services";


const WishlistContext = createContext(null);


// ------------------------------------
// Default Empty Wishlist
// ------------------------------------

const EMPTY_WISHLIST = {
  items: [],
  totalItems: 0,
};


// ------------------------------------
// Wishlist Provider
// ------------------------------------

export function WishlistProvider({ children }) {

  const {
    user,
    loading: authLoading,
    loggingOut,
  } = useAuth();


  const [wishlist, setWishlist] =
    useState(EMPTY_WISHLIST);

  const [loading, setLoading] = useState(true);

  const [updating, setUpdating] = useState(false);

  const [error, setError] = useState(null);

  const [wishlistOwner, setWishlistOwner] =
    useState(null);


  const requestVersion = useRef(0);

  const updatingRef = useRef(false);

  const pendingRefresh = useRef(false);


  const userId = user?._id ?? user?.id ?? null;

  const isCustomer =
    Boolean(userId) &&
    user?.role === "customer";


  // ------------------------------------
  // Fetch Customer Wishlist
  // ------------------------------------

  const refreshWishlist = useCallback(async () => {

    if (authLoading || loggingOut || !isCustomer) {
      return;
    }


    if (updatingRef.current) {

      pendingRefresh.current = true;

      return;

    }


    const version = ++requestVersion.current;


    try {

      setLoading(true);

      setError(null);


      const result = await getWishlistRequest();


      if (version !== requestVersion.current) {
        return;
      }


      setWishlist(result.data ?? EMPTY_WISHLIST);

      setWishlistOwner(userId);

    } catch (err) {

      if (version !== requestVersion.current) {
        return;
      }


      setError(err.message);


      if (
        err.statusCode === 401 ||
        err.statusCode === 403
      ) {

        setWishlist(EMPTY_WISHLIST);

        setWishlistOwner(null);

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
  // Synchronize With Authentication
  // ------------------------------------

  useEffect(() => {

    requestVersion.current++;

    updatingRef.current = false;

    pendingRefresh.current = false;


    setWishlist(EMPTY_WISHLIST);

    setWishlistOwner(null);

    setError(null);

    setUpdating(false);


    if (authLoading) {

      setLoading(true);

    } else if (!isCustomer || loggingOut) {

      setLoading(false);

    } else {

      refreshWishlist();

    }


    return () => {

      requestVersion.current++;

    };

  }, [
    userId,
    isCustomer,
    authLoading,
    loggingOut,
    refreshWishlist,
  ]);


  // ------------------------------------
  // Listen For Cart Updates
  // ------------------------------------

  useEffect(() => {

    const handleWishlistUpdate = () => {

      refreshWishlist();

    };


    window.addEventListener(
      "kiwo:wishlist-updated",
      handleWishlistUpdate
    );


    return () => {

      window.removeEventListener(
        "kiwo:wishlist-updated",
        handleWishlistUpdate
      );

    };

  }, [refreshWishlist]);


  // ------------------------------------
  // Execute Wishlist Mutation
  // ------------------------------------

  const executeWishlistAction = async (action) => {

    if (!isCustomer || authLoading || loggingOut) {

      const err = new Error(
        "Please sign in to access your wishlist"
      );

      err.statusCode = 401;

      throw err;

    }


    if (updatingRef.current) {

      const err = new Error(
        "Another wishlist operation is in progress"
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


      setWishlist(
        result.data ?? EMPTY_WISHLIST
      );

      setWishlistOwner(userId);


      return result.data;

    } catch (err) {

      if (version === requestVersion.current) {

        setError(err.message);


        if (
          err.statusCode === 401 ||
          err.statusCode === 403
        ) {

          setWishlist(EMPTY_WISHLIST);

          setWishlistOwner(null);

        }

      }

      throw err;

    } finally {

      if (version === requestVersion.current) {

        updatingRef.current = false;

        setUpdating(false);


        if (pendingRefresh.current) {

          pendingRefresh.current = false;

          refreshWishlist();

        }

      }

    }

  };


  // ------------------------------------
  // Add Product To Wishlist
  // ------------------------------------

  const addToWishlist = (productId) => {

    return executeWishlistAction(
      () => addWishlistItemRequest(productId)
    );

  };


  // ------------------------------------
  // Remove Product From Wishlist
  // ------------------------------------

  const removeFromWishlist = (productId) => {

    return executeWishlistAction(
      () => removeWishlistItemRequest(productId)
    );

  };


  // ------------------------------------
  // Prevent Previous Account Data Exposure
  // ------------------------------------

  const visibleWishlist =
    isCustomer &&
    !authLoading &&
    !loggingOut &&
    wishlistOwner === userId
      ? wishlist
      : EMPTY_WISHLIST;


  // ------------------------------------
  // Check Whether Product Is Wishlisted
  // ------------------------------------

  const isWishlisted = (productId) => {

    return visibleWishlist.items.some(
      (item) =>
        String(item.productId) ===
        String(productId).toLowerCase()
    );

  };


  // ------------------------------------
  // Toggle Wishlist Product
  // ------------------------------------

  const toggleWishlist = (productId) => {

    if (isWishlisted(productId)) {

      return removeFromWishlist(productId);

    }

    return addToWishlist(productId);

  };


  // ------------------------------------
  // Context Provider
  // ------------------------------------

  return (

    <WishlistContext.Provider

      value={{

        wishlist: visibleWishlist,

        wishlistCount:
          visibleWishlist.totalItems,

        loading,

        updating,

        error,

        refreshWishlist,

        addToWishlist,

        removeFromWishlist,

        isWishlisted,

        toggleWishlist,

      }}

    >

      {children}

    </WishlistContext.Provider>

  );

}


// ------------------------------------
// Wishlist Hook
// ------------------------------------

export function useWishlist() {

  const context = useContext(WishlistContext);


  if (!context) {

    throw new Error(
      "useWishlist must be used inside WishlistProvider"
    );

  }


  return context;

}
