import { toast } from "react-toastify";
const send = (type) => (message) =>
  toast[type](message, { toastId: type + ":" + message });
export const feedback = {
  success: send("success"),
  error: send("error"),
  warning: send("warning"),
  info: send("info"),
};
export function showLogout() {
  try {
    if (sessionStorage.getItem("kiwo.logout")) {
      sessionStorage.removeItem("kiwo.logout");
      feedback.success("Signed out.");
    }
  } catch {
    /* No storage available. */
  }
}
