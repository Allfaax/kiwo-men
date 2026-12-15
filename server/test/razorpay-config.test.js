const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { client: createClient } = require("../src/config/razorpay");
const payments = require("../src/services/payment.service");
const sign = (data, key) => crypto.createHmac("sha256", key).update(data).digest("hex");

test("test API credentials and webhook verification are independent", async () => {
  const RAZORPAY_KEY_ID = "rzp_test_local";
  const RAZORPAY_KEY_SECRET = crypto.randomUUID();
  const RAZORPAY_WEBHOOK_SECRET = crypto.randomUUID();
  const original = process.env;
  process.env = { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET };
  try {
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    assert.doesNotThrow(() => createClient());
    const raw = Buffer.from("{}");
    await assert.rejects(
      payments.webhook(raw, sign(raw, RAZORPAY_KEY_SECRET), "event"),
      { statusCode: 503 },
    );
    process.env.RAZORPAY_WEBHOOK_SECRET = RAZORPAY_WEBHOOK_SECRET;
    await assert.rejects(
      payments.webhook(raw, sign(raw, RAZORPAY_KEY_SECRET), "event"),
      { statusCode: 400 },
    );
    process.env.RAZORPAY_KEY_ID = "rzp_live_invalid";
    assert.throws(() => createClient(), /test API credentials/);
    process.env.RAZORPAY_KEY_ID = RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    assert.throws(() => createClient(), /test API credentials/);
  } finally {
    process.env = original;
  }
});

