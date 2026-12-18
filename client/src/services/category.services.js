import { sessionFetch } from "./sessionFetch";
const PUBLIC_API_URL = "http://localhost:5000/api";
const API_URL = "http://localhost:5000/api/admin";

// GET categories
export async function getCategories({
  page = 1,
  limit = 10,
  search = "",
} = {}) {
  const queryParams = new URLSearchParams({
    page,
    limit,
    search,
  });

  const response = await sessionFetch(
    `${API_URL}/categories?${queryParams}`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || "Failed to fetch categories"
    );
  }

  return result;
}



// ------------------------------------
// GET Categories (Public)
// ------------------------------------

export async function getPublicCategories({
  page = 1,
  limit = 50,
  search = "",
} = {}) {

  const queryParams = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    search,
  });

  const response = await sessionFetch(
    `${PUBLIC_API_URL}/categories?${queryParams}`,
    {
      method: "GET",
      credentials: "omit",
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || "Failed to fetch categories"
    );
  }

  return result;
}


// CREATE category
export async function createCategory({ name, thumbnail }) {
  const formData = new FormData();

  formData.append("name", name);
  formData.append("thumbnail", thumbnail);

  const response = await sessionFetch(`${API_URL}/categories`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || "Failed to create category"
    );
  }

  return result;
}

// UPDATE category
export async function updateCategory(
  categoryId,
  { name, thumbnail }
) {
  const formData = new FormData();

  formData.append("name", name);

  if (thumbnail) {
    formData.append("thumbnail", thumbnail);
  }

  const response = await sessionFetch(
    `${API_URL}/categories/${categoryId}`,
    {
      method: "PATCH",
      credentials: "include",
      body: formData,
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || "Failed to update category"
    );
  }

  return result;
}

// DELETE category
export async function deleteCategory(categoryId) {
  const response = await sessionFetch(
    `${API_URL}/categories/${categoryId}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || "Failed to delete category"
    );
  }

  return result;
}
