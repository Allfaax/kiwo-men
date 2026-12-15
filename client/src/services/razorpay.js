let loading;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!loading)
    loading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = resolve;
      script.onerror = () => {
        loading = null;
        script.remove();
        reject(new Error("Could not load Razorpay. Please retry."));
      };
      document.head.appendChild(script);
    });
  return loading;
}

export async function openPayment(options) {
  await loadCheckout();
  return new Promise((resolve) => {
    const modal = new window.Razorpay({
      ...options,
      handler: ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) =>
        resolve({
          response: { razorpay_order_id, razorpay_payment_id, razorpay_signature },
        }),
      retry: { enabled: false },
      modal: { ondismiss: () => resolve({ outcome: "cancelled" }) },
    });
    modal.on("payment.failed", () => {
      resolve({ outcome: "failed" });
      modal.close();
    });
    modal.open();
  });
}
