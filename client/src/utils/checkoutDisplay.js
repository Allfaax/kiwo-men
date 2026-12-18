export const paymentMethods = {
  COD: "Cash on delivery",
  ONLINE: "Online Payment",
  WALLET: "Store Credit",
};

export function checkoutMessage(error) {
  if (
    /failed to fetch|networkerror|load failed|network request failed/i.test(
      error.message,
    )
  )
    return "Connection interrupted. Check your internet connection and try again.";
  if (/razorpay/i.test(error.message))
    return "Online Payment is currently unavailable in test mode.";
  if (
    error instanceof SyntaxError ||
    /internal server error/i.test(error.message)
  )
    return "The store couldn’t retrieve the latest information. Please try again.";
  return error.message || "The request could not be completed.";
}
