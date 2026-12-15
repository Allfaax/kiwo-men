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
    },
    { timestamps: true },
  ),
);
