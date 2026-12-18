import { sessionFetch } from "./sessionFetch";
const API_URL = "http://localhost:5000/api/admin";

export async function getCustomers({ page = 1, limit = 10, search = "" } = {}) {
  const queryParams = new URLSearchParams({
    page,
    limit,
    search,
  });

  const response = await sessionFetch(
    `${API_URL}/customers?${queryParams}`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Failed to fetch customers");
  }

  return result;
}

export async function blockCustomer(userId) {
  const response = await sessionFetch(`${API_URL}/customers/${userId}/block`, {
    method: "PATCH",
    credentials: "include",
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Failed to block customer");
  }

  return result;
}

export async function unblockCustomer(userId) {
  const response = await sessionFetch(`${API_URL}/customers/${userId}/unblock`, {
    method: "PATCH",
    credentials: "include",
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Failed to unblock customer");
  }

  return result;
}





// Get categories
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

// Create category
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

// Update category
export async function updateCategory(
  categoryId,
  { name, thumbnail }
) {
  const formData = new FormData();

  if (name !== undefined) {
    formData.append("name", name);
  }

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

// Delete category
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
