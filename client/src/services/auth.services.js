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