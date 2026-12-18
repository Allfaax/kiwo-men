import { sessionFetch } from "./sessionFetch";
export async function request(path, body, method = body ? "POST" : "GET") {
  const response = await sessionFetch("http://localhost:5000/api/" + path, {
    credentials: "include",
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) {
    const issue = data.errors?.[0];
    throw new Error(
      issue ? [issue.field, issue.message].join(" ") : data.message,
    );
  }
  return data;
}

export const checkout = (path, body) => request("checkout/" + path, body);
export const inr = (value) =>
  value.toLocaleString("en-IN", { style: "currency", currency: "INR" });
