const { Schema, model } = require("mongoose");
const ref = Schema.Types.ObjectId;
const movement = new Schema(
  {
    product: { type: ref, ref: "Product", required: true },
    variant: { type: ref, default: null },
    type: {
      type: String,
      required: true,
      enum: [
        "add",
        "remove",
        "correct",
        "allocation",
        "cancellation",
        "release",
        "restock",
      ],
    },
    before: { type: Number, required: true, min: 0 },
    after: { type: Number, required: true, min: 0 },
    change: { type: Number, required: true },
    reason: { type: String, required: true },
    reference: String,
    admin: { type: ref, ref: "User" },
    operation: { type: String, required: true, unique: true },
  },
  { timestamps: { updatedAt: false } },
);
movement.index({ product: 1, variant: 1, createdAt: -1, _id: -1 });
module.exports = model("InventoryMovement", movement);
