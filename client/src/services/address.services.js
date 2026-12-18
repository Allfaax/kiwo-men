import { sessionFetch } from "./sessionFetch";

const API_URL = "http://localhost:5000/api/users/me/addresses";

async function addressRequest(path = "", options = {}) {
  const response = await sessionFetch(`${API_URL}${path}`, {
    credentials: "include",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Address request failed");
  }

  return result;
}

export function getAddresses() {
  return addressRequest();
}

export function addAddress(data) {
  return addressRequest("", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateAddress(addressId, data) {
  return addressRequest(`/${addressId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteAddress(addressId) {
  return addressRequest(`/${addressId}`, {
    method: "DELETE",
  });
}

export function setDefaultAddress(addressId) {
  return addressRequest(`/${addressId}/default`, {
    method: "PATCH",
  });
}
