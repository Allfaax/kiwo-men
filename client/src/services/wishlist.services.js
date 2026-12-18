import { sessionFetch } from "./sessionFetch";

const API_URL = "http://localhost:5000/api";


// ------------------------------------
// Get Customer Wishlist
// ------------------------------------

export const getWishlist = async () => {

  const response = await sessionFetch(
    `${API_URL}/wishlist`,
    {
      method: "GET",

      credentials: "include",
    }
  );

  const result = await response.json();

  if (!response.ok) {

    const error = new Error(
      result.message || "Failed to retrieve wishlist"
    );

    error.statusCode = response.status;

    throw error;

  }

  return result;

};


// ------------------------------------
// Add Wishlist Item
// ------------------------------------

export const addWishlistItem = async (productId) => {

  const response = await sessionFetch(
    `${API_URL}/wishlist/items`,
    {
      method: "POST",

      credentials: "include",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        productId,
      }),
    }
  );

  const result = await response.json();

  if (!response.ok) {

    const error = new Error(
      result.message || "Failed to add product to wishlist"
    );

    error.statusCode = response.status;

    throw error;

  }

  return result;

};


// ------------------------------------
// Remove Wishlist Item
// ------------------------------------

export const removeWishlistItem = async (productId) => {

  const response = await sessionFetch(
    `${API_URL}/wishlist/items/${encodeURIComponent(productId)}`,
    {
      method: "DELETE",

      credentials: "include",
    }
  );

  const result = await response.json();

  if (!response.ok) {

    const error = new Error(
      result.message || "Failed to remove wishlist item"
    );

    error.statusCode = response.status;

    throw error;

  }

  return result;

};
