const API_URL = "http://localhost:5000/api/auth";

const authUrl = admin => admin ? "http://localhost:5000/api/admin/auth" : API_URL;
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

export async function loginCustomer(data,admin=false){
  const response = await fetch(admin ? `${authUrl(true)}/login` : "http://localhost:5000/api/login",{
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


export async function getCurrentUser(admin=false) {
  const response = await fetch(`${authUrl(admin)}/me`, {
    cache: "no-store",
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



export async function forgotPassword(email,admin=false) {
  const response = await fetch(`${authUrl(admin)}/forgot-password`, {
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




export async function resetPassword(data,admin=false) {
  const response = await fetch(`${authUrl(admin)}/reset-password`, {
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

export async function logoutUser(admin=false) {
  const response = await fetch(`${authUrl(admin)}/logout`, {
    method: "POST",
    credentials: "include",
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Logout failed");
  }

  return result;
}
