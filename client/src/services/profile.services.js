import { sessionFetch } from "./sessionFetch";
const API_URL = "http://localhost:5000/api/users";

export async function updateProfile(data) {
  const response = await sessionFetch(`${API_URL}/me`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Failed to update profile");
  }

  return result;
}


export async function uploadProfilePicture(file) {
  const formData = new FormData();
  formData.append("profileImage", file);

  const response = await sessionFetch(`${API_URL}/me/avatar`, {
    method: "PATCH",
    credentials: "include",
    body: formData,
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Failed to upload profile picture");
  }

  return result;
}



export async function changePassword(data) {
  const response = await sessionFetch(`${API_URL}/me/password`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Failed to change password");
  }

  return result;
}




export async function requestEmailChange(data) {
  const response = await sessionFetch(
    `${API_URL}/me/email/change-request`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(data),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Failed to request email change");
  }

  return result;
}

export async function verifyEmailChange(code) {
  const response = await sessionFetch(
    `${API_URL}/me/email/verify`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ code }),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Failed to verify email change");
  }

  return result;
}
