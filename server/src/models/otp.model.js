const mongoose = require("mongoose");

const otpSchema = mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    purpose: {
      type: String,
      enum: ["email_verification", "password_reset", "email_change"],
      required: true,
    },

    codeHash: {
      type: String,
      required: true,
      select: false,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastSentAt: {
      type: Date,
      required: true,
    },

    pendingEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
    },
  },
  { timestamps: true }
);

otpSchema.index(
  { userId: 1, purpose: 1 },
  { unique: true }
);

otpSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

module.exports = mongoose.model("Otp", otpSchema);