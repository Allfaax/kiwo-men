const { Schema, model } = require("mongoose");
const { z } = require("zod");
const uuid = z.uuid();
const order = new Schema(
  {
    user: { type: Schema.Types.ObjectId, required: true },
    key: {
      type: String,
      required: true,
      immutable: true,
      validate: {
        validator: (value) => uuid.safeParse(value).success,
        message: "Checkout key must be a UUID.",
      },
    },
    // Older databases retain unique orderId and (user, idempotencyKey) indexes.
    orderId: { type: String, immutable: true, select: false },
    idempotencyKey: { type: String, immutable: true, select: false },
    quote: String,
    method: { type: String, enum: ["COD", "ONLINE"], required: true },
    status: {
      type: String,
      enum: ["pending", "confirmed", "expired", "review"],
      required: true,
    },
    expiresAt: Date,
    address: { type: Schema.Types.Mixed, required: true },
    items: [Schema.Types.Mixed],
    subtotal: Number,
    totalDiscount: Number,
    couponDiscount: Number,
    couponId: Schema.Types.ObjectId,
    code: String,
    shipping: Number,
    total: { type: Number, required: true },
    currency: { type: String, default: "INR" },
  },
  { timestamps: true },
);
order.pre("validate", function () {
  if (!this.isNew) return;
  this.orderId = this._id.toString();
  this.idempotencyKey = this.key;
});

// Legacy orders have no key. UUID syntax is enforced above and at the API.
order.index(
  { user: 1, key: 1 },
  {
    name: "checkout_user_key_unique",
    unique: true,
    partialFilterExpression: { key: { $type: "string", $gt: "" } },
  },
);
// The legacy user_1 index filters on paymentMethod and orderStatus.
order.index(
  { user: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } },
);
order.index({ status: 1, expiresAt: 1 });
module.exports = model("Order", order);
