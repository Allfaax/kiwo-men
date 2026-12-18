import { sessionFetch } from "./sessionFetch";

const API_URL = "http://localhost:5000/api";


// ------------------------------------
// Get Customer Cart
// ------------------------------------

export const getCart = async () => {

  const response = await sessionFetch(
    `${API_URL}/cart`,
    {
      method: "GET",

      credentials: "include",
    }
  );

  const result = await response.json();

  if (!response.ok) {

    const error = new Error(
      result.message || "Failed to retrieve cart"
    );

    error.statusCode = response.status;

    throw error;

  }

  return result;

};


// ------------------------------------
// Add Cart Item
// ------------------------------------

export const addCartItem = async ({
  productId,
  variantId = null,
  quantity = 1,
}) => {

  const response = await sessionFetch(
    `${API_URL}/cart/items`,
    {
      method: "POST",

      credentials: "include",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        productId,
        variantId,
        quantity,
      }),
    }
  );

  const result = await response.json();

  if (!response.ok) {

    const error = new Error(
      result.message || "Failed to add product to cart"
    );

    error.statusCode = response.status;

    throw error;

  }

  return result;

};


// ------------------------------------
// Update Cart Item Quantity
// ------------------------------------

export const updateCartItem = async (
  itemId,
  quantity
) => {

  const response = await sessionFetch(
    `${API_URL}/cart/items/${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",

      credentials: "include",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        quantity,
      }),
    }
  );

  const result = await response.json();

  if (!response.ok) {

    const error = new Error(
      result.message || "Failed to update cart quantity"
    );

    error.statusCode = response.status;

    throw error;

  }

  return result;

};


// ------------------------------------
// Remove Cart Item
// ------------------------------------

export const removeCartItem = async (itemId) => {

  const response = await sessionFetch(
    `${API_URL}/cart/items/${encodeURIComponent(itemId)}`,
    {
      method: "DELETE",

      credentials: "include",
    }
  );

  const result = await response.json();

  if (!response.ok) {

    const error = new Error(
      result.message || "Failed to remove cart item"
    );

    error.statusCode = response.status;

    throw error;

  }

  return result;

};
