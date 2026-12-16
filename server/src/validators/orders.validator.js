const { z } = require("zod");
const id = z.string().regex(/^[0-9a-f]{24}$/);
const note = z.string().trim().max(500);
const reason = note.min(1);
const qty = z.int().min(0).max(10);
const line = z.strictObject({ line: id, quantity: qty.positive() });
const selection = z.strictObject({
  key: z.uuid(),
  items: z.array(line).min(1).max(500),
  reason: note.optional(),
  version: z.int().nonnegative(),
});
const pagination = {
  page: z.coerce.number().int().min(1).max(100000).default(1),
  size: z.coerce.number().int().min(1).max(50).default(10),
};
const search = { ...pagination, q: z.string().trim().max(100).optional() };
const orders = z.strictObject({
  ...search,
  status: z
    .enum([
      "pending",
      "confirmed",
      "shipped",
      "out_for_delivery",
      "delivered",
      "cancelled",
      "expired",
      "review",
    ])
    .optional(),
});
module.exports = {
  id,
  orders,
  admin: orders.extend({
    method: z.enum(["COD", "ONLINE", "WALLET"]).optional(),
    payment: z
      .enum([
        "paid",
        "unpaid",
        "partial",
        "pending",
        "refunded",
        "partially_refunded",
        "review",
        "cancelled",
      ])
      .optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    sort: z.enum(["newest", "oldest", "high", "low"]).optional(),
  }),
  returns: z.strictObject({
    ...search,
    status: z
      .enum([
        "requested",
        "under_review",
        "approved",
        "received",
        "completed",
        "rejected",
      ])
      .optional(),
  }),
  ledger: z.strictObject({
    ...pagination,
    type: z
      .enum([
        "redemption",
        "reservation",
        "restoration",
        "cancellation",
        "return",
      ])
      .optional(),
  }),
  cancel: selection,
  request: selection.extend({ reason }),
  status: z.union([
    z.strictObject({
      status: z.enum(["confirmed", "shipped", "out_for_delivery", "delivered"]),
      note: note.optional(),
      collect: z.boolean().optional(),
    }),
    z.strictObject({
      status: z.literal("cancelled"),
      key: z.uuid(),
      version: z.int().nonnegative(),
      note: note.optional(),
    }),
  ]),
  reject: z.strictObject({ reason }),
  complete: z.strictObject({
    inspection: reason,
    items: z
      .array(z.strictObject({ line: id, restock: qty }))
      .min(1)
      .max(500),
  }),
  empty: z.strictObject({}),
};
