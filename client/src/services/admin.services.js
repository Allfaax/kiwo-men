const API_URL = "http://localhost:5000/api/admin";

export async function getCustomers({ page = 1, limit = 10, search = "" } = {}) {
  const queryParams = new URLSearchParams({
    page,
    limit,
    search,
  });

  const response = await fetch(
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
  const response = await fetch(`${API_URL}/customers/${userId}/block`, {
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
  const response = await fetch(`${API_URL}/customers/${userId}/unblock`, {
    method: "PATCH",
    credentials: "include",
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Failed to unblock customer");
  }

  return result;
}