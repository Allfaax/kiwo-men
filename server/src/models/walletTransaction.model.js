const { Schema, model } = require("mongoose");
const { ObjectId } = Schema.Types;
const ledger = new Schema(
  {
    wallet: { type: ObjectId, required: true },
    user: { type: ObjectId, required: true },
    type: {
      type: String,
      enum: [
        "cancellation",
        "return",
        "redemption",
        "restoration",
        "reservation",
      ],
      required: true,
    },
    amount: {
      type: Number,
      min: 1,
      validate: Number.isSafeInteger,
      required: true,
    },
    before: Number,
    after: Number,
    reservedBefore: Number,
    reservedAfter: Number,
    order: ObjectId,
    orderReference: String,
    request: ObjectId,
    description: String,
    reference: { type: String, unique: true, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);
ledger.index({ user: 1, createdAt: -1 });
ledger.pre("save", function () {
  if (!this.isNew) throw new Error("Immutable ledger");
});
ledger.pre(
  [
    "updateOne",
    "updateMany",
    "replaceOne",
    "findOneAndUpdate",
    "findOneAndReplace",
    "deleteOne",
    "deleteMany",
    "findOneAndDelete",
  ],
  () => {
    throw new Error("Immutable ledger");
  },
);
module.exports = model("WalletTransaction", ledger);
