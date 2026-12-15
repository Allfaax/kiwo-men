const { Schema, model } = require("mongoose");
module.exports = model(
  "Coupon",
  new Schema(
    {
      code: { type: String, required: true, unique: true },
      title: String,
      description: String,
      kind: { type: String, enum: ["fixed", "percent"] },
      value: Number,
      minimum: Number,
      maximum: Number,
      expiresAt: Date,
      active: Boolean,
      limit: Number,
      used: { type: Number, default: 0 }, // includes unexpired holds
    },
    { timestamps: true },
  ),
);
