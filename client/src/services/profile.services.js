const API_URL = "http://localhost:5000/api/users";

export async function updateProfile(data) {
  const response = await fetch(`${API_URL}/me`, {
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

  const response = await fetch(`${API_URL}/me/avatar`, {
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
  const response = await fetch(`${API_URL}/me/password`, {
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