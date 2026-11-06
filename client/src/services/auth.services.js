const API_URL = "http://localhost:5000/api/auth";

export async function registerCustomer(data){
  const response = await fetch(`${API_URL}/register`,{
    method : "POST",  
    headers : {
      "Content-Type" : "application/json",
    },
    credentials : 'include',
    body : JSON.stringify(data),
  });

  const result = await response.json();

  if(!response.ok){
    throw new Error(result.message || "Registration failed")
  }

  return result;
}

export async function loginCustomer(data){
  const response = await fetch(`${API_URL}/login`,{
    method : "POST",
    headers : {
      "Content-Type" : "application/json"
    },
    credentials : "include",
    body : JSON.stringify(data),
  });

  const result = await response.json();

  if(!response.ok){
    throw new Error(result.message || "Login failed");
  }

  return result;
}


export async function verifyEmailOtp(data) {
  const response = await fetch(`${API_URL}/verify-otp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "OTP verification failed");
  }

  return result;
}


export async function resendVerificationOtp(email) {
  const response = await fetch(`${API_URL}/resend-otp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify({ email }),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Failed to resend OTP");
  }

  return result;
}


export async function getCurrentUser() {
  const response = await fetch(`${API_URL}/me`, {
    method: "GET",
    credentials: "include",
  });

  if (response.status === 401 || response.status === 403) {
    return null;
  }

  if (!response.ok) {
    throw new Error("Failed to check authentication");
  }

  const result = await response.json();

  return result;
}



export async function forgotPassword(email) {
  const response = await fetch(`${API_URL}/forgot-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify({ email }),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Unable to request password reset");
  }

  return result;
}




export async function resetPassword(data) {
  const response = await fetch(`${API_URL}/reset-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Password reset failed");
  }

  return result;
}

export async function logoutUser() {
  const response = await fetch(`${API_URL}/logout`, {
    method: "POST",
    credentials: "include",
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Logout failed");
  }

  return result;
}