const { z } = require("zod");
const { isValidCurrencyAmount } = require("../utils/pricing.utils");
const money = z
  .number()
  .refine(
    isValidCurrencyAmount,
    "Use a nonnegative amount with up to two decimals",
  );
const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[A-Z0-9_-]{2,32}$/,
    "Use 2–32 letters, digits, underscores or hyphens",
  );
exports.coupon = z
  .strictObject({
    code,
    title: z.string().trim().min(1).max(80),
    description: z.string().trim().max(400),
    kind: z.enum(["fixed", "percent"]),
    value: money.positive(),
    minimum: money,
    maximum: money.positive().nullable(),
    limit: z.int().positive(),
    expiresAt: z.iso.datetime(),
    active: z.boolean(),
  })
  .refine(
    (c) => c.kind !== "percent" || c.value <= 100,
    "Percentage cannot exceed 100",
  );
const checkoutFields = z.strictObject({
  code: code.optional(),
  walletPaise: z.int().nonnegative().optional(),
});
exports.preview = checkoutFields
  .extend({ useWallet: z.boolean().optional() })
  .refine(
    (input) => input.useWallet === undefined || input.walletPaise === undefined,
    "Choose either automatic wallet coverage or an explicit amount.",
  );
exports.check = z.strictObject({
  outcome: z.enum(["failed", "cancelled"]).optional(),
});
exports.place = checkoutFields.extend({
  key: z.uuid(),
  quote: z.hash("sha256"),
  addressId: z.string().regex(/^[a-f\d]{24}$/),
  method: z.enum(["COD", "ONLINE"]),
});
exports.verify = z.strictObject({
  razorpay_payment_id: z
    .string()
    .regex(/^pay_[a-zA-Z0-9]+$/)
    .max(80),
  razorpay_order_id: z
    .string()
    .regex(/^order_[a-zA-Z0-9]+$/)
    .max(80),
  razorpay_signature: z.hash("sha256"),
});
