const Razorpay = require("razorpay");
const { fail } = require("./checkout");

exports.client = () => {
  const {
    RAZORPAY_KEY_ID: key_id,
    RAZORPAY_KEY_SECRET: key_secret,
  } = process.env;
  if (
    !/^rzp_test_[a-zA-Z0-9]+$/.test(key_id) ||
    !key_secret?.trim()
  )
    fail("Online payments require Razorpay test API credentials.");
  return new Razorpay({ key_id, key_secret });
};

exports.webhookSecret = () => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret?.trim()) fail("Webhook verification is unavailable.", 503);
  return secret;
};
