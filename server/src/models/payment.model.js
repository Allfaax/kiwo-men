const { Schema, model } = require("mongoose");
module.exports = model(
  "Payment",
  new Schema(
    {
      order: { type: Schema.Types.ObjectId, unique: true, required: true },
      gatewayId: { type: String, unique: true, sparse: true },
      paymentId: { type: String, unique: true, sparse: true },
      creatingUntil: Date,
      amount: { type: Number, required: true }, // paise
      status: {
        type: String,
        enum: ["pending", "failed", "cancelled", "authorized", "captured"],
        default: "pending",
      },
      events: [String],
      retired: [{ _id: false, id: String, amount: Number, paymentId: String }],
      uncertain: Boolean,
      paidPaise: { type: Number, default: 0 },
      walletPaise: { type: Number, default: 0 },
      refunded: { type: Number, default: 0 },
      refundStatus: String,
      credits: [Schema.Types.ObjectId],
      history: [Schema.Types.Mixed],
    },
    { timestamps: true },
  ),
);
