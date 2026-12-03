
const API_URL = "http://localhost:5000/api";


// ------------------------------------
// GET Latest Products (Homepage)
// ------------------------------------

export async function getHomeProducts({ limit = 4 } = {}) {

  const queryParams = new URLSearchParams({
    page: "1",
    limit: String(limit),
  });

  const response = await fetch(
    `${API_URL}/products?${queryParams}`,
    {
      method: "GET",
      credentials: "omit",
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || "Failed to fetch homepage products"
    );
  }

  return result;
}


// ------------------------------------
// GET Products (Customer Listing)
// ------------------------------------

export async function getStorefrontProducts({
  page = 1,
  limit = 12,
  search = "",
  category = "",
  minPrice,
  maxPrice,
  sortBy = "",
  sortOrder = "asc",
} = {}) {

  const queryParams = new URLSearchParams();


  // Pagination

  queryParams.set("page", String(page));
  queryParams.set("limit", String(limit));


  // Search

  if (search.trim()) {
    queryParams.set("search", search.trim());
  }


  // Category

  if (category) {
    queryParams.set("category", category);
  }


  // Minimum price

  if (
    minPrice !== undefined &&
    minPrice !== null &&
    minPrice !== ""
  ) {
    queryParams.set("minPrice", String(minPrice));
  }


  // Maximum price

  if (
    maxPrice !== undefined &&
    maxPrice !== null &&
    maxPrice !== ""
  ) {
    queryParams.set("maxPrice", String(maxPrice));
  }


  // Sorting

  if (sortBy) {
    queryParams.set("sortBy", sortBy);
    queryParams.set("sortOrder", sortOrder);
  }


  const response = await fetch(
    `${API_URL}/products?${queryParams.toString()}`,
    {
      method: "GET",
      credentials: "omit",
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
// GET Product Details (Customer)
// ------------------------------------

export async function getStorefrontProductById(
  productId,
  { signal } = {}
) {

  // Validate product ID.

  if (
    typeof productId !== "string" ||
    !/^[0-9a-fA-F]{24}$/.test(productId)
  ) {

    const error = new Error("Invalid product ID");

    error.statusCode = 400;

    throw error;

  }


  // Fetch product details.

  const response = await fetch(
    `${API_URL}/products/${encodeURIComponent(productId)}`,
    {
      method: "GET",
      credentials: "omit",
      signal,
    }
  );


  // Parse backend response.

  const result = await response.json();


  // Handle API errors.

  if (!response.ok) {

    const error = new Error(
      result.message || "Failed to fetch product details"
    );

    error.statusCode = response.status;

    throw error;

  }


  return result;
}
