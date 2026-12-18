// Only authentication middleware signals an invalid session. A rejected
// current password or an ordinary permission error must not log the user out.
export async function sessionFetch(url, options) {
  const response = await fetch(url, options);
  const role = response.headers.get("X-Invalid-Session");
  if ((response.status === 401 || response.status === 403) && role) {
    window.dispatchEvent(new CustomEvent("kiwo:invalid-session", { detail: role }));
  }
  return response;
}
