import { sessionFetch } from "./sessionFetch";

const API_URL = "http://localhost:5000/api/admin";


// ------------------------------------
// Prepare Product FormData
// ------------------------------------

function buildProductFormData({
  images = [],
  removeImages = [],
  ...productData
}) {

  const formData = new FormData();


  // Append product information.

  Object.entries(productData).forEach(([key, value]) => {

    // Ignore fields that were not supplied.

    if (value === undefined || value === null) {
      return;
    }


    // Convert array fields into JSON strings.
    // Includes options, variants and highlights.

    if (
      key === "options" ||
      key === "variants" ||
      key === "highlights"
    ) {

      formData.append(
        key,
        JSON.stringify(value)
      );

      return;
    }


    // Convert remaining values into strings.
    // Includes discountPercentage, price, stock
    // and publication status.

    formData.append(key, String(value));

  });


  // Append IDs of existing images selected for removal.

  if (removeImages.length > 0) {

    formData.append(
      "removeImages",
      JSON.stringify(removeImages)
    );

  }


  // Append newly processed product images.

  images.forEach((image) => {

    formData.append("images", image);

  });


  return formData;
}


// ------------------------------------
// Get Products
// ------------------------------------

export async function getProducts({
  page = 1,
  limit = 10,
  search = "",
  category = "",
  isPublished,
} = {}) {

  const queryParams = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    search,
  });


  // Category filter.

  if (category) {
    queryParams.set("category", category);
  }


  // Publication status filter.

  if (typeof isPublished === "boolean") {

    queryParams.set(
      "isPublished",
      String(isPublished)
    );

  }


  const response = await sessionFetch(
    `${API_URL}/products?${queryParams}`,
    {
      method: "GET",
      credentials: "include",
    }
  );


  const result = await response.json();


  if (!response.ok) {

    throw new Error(
      result.message || "Failed to fetch products"
    );

  }


  return result;
}


// ------------------------------------
// Create Product
// ------------------------------------

export async function createProduct(productData) {

  // Create multipart form data.

  const formData = buildProductFormData(productData);


  // Send product data and images to backend.

  const response = await sessionFetch(
    `${API_URL}/products`,
    {
      method: "POST",
      credentials: "include",
      body: formData,
    }
  );


  const result = await response.json();


  if (!response.ok) {

    throw new Error(
      result.message || "Failed to create product"
    );

  }


  return result;
}


// ------------------------------------
// Update Product
// ------------------------------------

export async function updateProduct(
  productId,
  productData
) {

  const formData = buildProductFormData(productData);


  // Include the original product version.
  if (productData.stockReason) formData.set("stockReason", productData.stockReason);

  formData.set(
    "expectedVersion",
    String(productData.expectedVersion)
  );


  const response = await sessionFetch(
    `${API_URL}/products/${productId}`,
    {
      method: "PATCH",
      credentials: "include",
      body: formData,
    }
  );


  const result = await response.json();


  if (!response.ok) {

    const error = new Error(
      result.message || "Failed to update product"
    );

    error.statusCode = response.status;

    throw error;

  }


  return result;

}


// ------------------------------------
// Delete Product (Soft Delete)
// ------------------------------------

export async function deleteProduct(productId) {

  const response = await sessionFetch(
    `${API_URL}/products/${productId}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  );


  const result = await response.json();


  if (!response.ok) {

    throw new Error(
      result.message || "Failed to delete product"
    );

  }


  return result;
}
