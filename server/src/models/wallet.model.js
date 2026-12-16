const { Schema, model } = require("mongoose");
const balance = {
  type: Number,
  required: true,
  min: 0,
  default: 0,
  validate: Number.isSafeInteger,
};
module.exports = model(
  "Wallet",
  new Schema(
    {
      user: {
        type: Schema.Types.ObjectId,
        required: true,
        unique: true,
        ref: "User",
      },
      available: balance,
      reserved: balance,
      currency: { type: String, default: "INR", immutable: true },
    },
    { timestamps: true },
  ),
);
