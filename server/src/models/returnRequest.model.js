const { Schema, model } = require("mongoose");
const { ObjectId } = Schema.Types;
const schema = new Schema(
  {
    reference: { type: String, unique: true, required: true },
    order: { type: ObjectId, ref: "Order", required: true, index: true },
    user: { type: ObjectId, ref: "User", required: true },
    orderReference: String,
    key: String,
    reason: String,
    rejection: String,
    items: [
      {
        _id: false,
        line: String,
        name: String,
        units: [Number],
        quantity: Number,
        credit: Number,
        restock: Number,
        exception: String,
      },
    ],
    status: {
      type: String,
      enum: [
        "requested",
        "under_review",
        "approved",
        "received",
        "completed",
        "rejected",
      ],
      default: "requested",
    },
    reviewer: ObjectId,
    approvedAt: Date,
    receivedAt: Date,
    inspectedAt: Date,
    inspection: String,
    completedAt: Date,
    credit: Number,
    transaction: ObjectId,
    history: [Schema.Types.Mixed],
  },
  { timestamps: true },
);
schema.index({ order: 1, key: 1 }, { unique: true });
schema.index({ createdAt: -1 });
module.exports = model("ReturnRequest", schema);
