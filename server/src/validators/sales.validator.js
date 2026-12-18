const { z } = require("zod");
const { fail } = require("../config/checkout");
const day = 86400000;
const key = (t) => new Date(+t + 19800000).toISOString().slice(0, 10);
const midnight = (s) => Date.parse(s + "T00:00:00+05:30");
const page = (max) =>
  z
    .string()
    .regex(/^[1-9]\d{0,5}$/)
    .transform(Number)
    .pipe(z.number().max(max));
const id = z
  .string()
  .regex(/^[a-f\d]{24}$/i)
  .toLowerCase();
const schema = z.strictObject({
  range: z
    .enum([
      "today",
      "yesterday",
      "7",
      "30",
      "month",
      "lastMonth",
      "year",
      "lastYear",
      "custom",
    ])
    .default("30"),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  compare: z.enum(["none", "previous", "year"]).default("none"),
  status: z
    .enum([
      "confirmed",
      "shipped",
      "out_for_delivery",
      "delivered",
      "cancelled",
      "pending",
      "review",
      "expired",
    ])
    .optional(),
  method: z.enum(["COD", "ONLINE", "WALLET", "MIXED"]).optional(),
  product: id.optional(),
  category: z.union([id, z.literal("unknown")]).optional(),
  coupon: z.enum(["yes", "no"]).optional(),
  code: z
    .string()
    .regex(/^[\w-]{2,32}$/)
    .toUpperCase()
    .optional(),
  search: z
    .string()
    .regex(/^[\w-]{1,48}$/)
    .toUpperCase()
    .optional(),
  sort: z.enum(["date", "total", "reference", "quantity"]).default("date"),
  direction: z.enum(["asc", "desc"]).default("desc"),
  page: page(50000).default(1),
  limit: page(100).default(20),
});
function prior(t) {
  const d = new Date(key(t)),
    m = d.getUTCMonth();
  d.setUTCFullYear(d.getUTCFullYear() - 1);
  if (d.getUTCMonth() !== m) d.setUTCDate(0);
  return midnight(d.toISOString().slice(0, 10));
}
function validate(query, now = new Date()) {
  const parsed = schema.safeParse(query);
  if (!parsed.success) fail("Invalid report filters or pagination.", 400);
  const q = parsed.data,
    today = midnight(key(now)),
    tomorrow = today + day;
  const [y, m] = key(now).split("-").map(Number);
  const first = (year, month = 0) => Date.UTC(year, month, 1) - 19800000;
  const ranges = {
    today: [today, tomorrow],
    yesterday: [today - day, today],
    7: [tomorrow - 7 * day, tomorrow],
    30: [tomorrow - 30 * day, tomorrow],
    month: [first(y, m - 1), tomorrow],
    lastMonth: [first(y, m - 2), first(y, m - 1)],
    year: [first(y), tomorrow],
    lastYear: [first(y - 1), first(y)],
    custom: [midnight(q.from), midnight(q.to) + day],
  };
  const [start, end] = ranges[q.range];
  if (
    !(
      start >= first(1970) &&
      start < end &&
      end <= tomorrow &&
      end - start <= 366 * day
    ) ||
    (q.range !== "custom" && (q.from || q.to))
  )
    fail("Choose up to 366 days ending no later than today.", 400);
  const period = (start, end) => ({
    start,
    end,
    from: key(start),
    to: key(end - 1),
  });
  return {
    q,
    current: period(start, end),
    previous:
      q.compare === "previous"
        ? period(2 * start - end, start)
        : q.compare === "year"
          ? period(prior(start), prior(end - day) + day)
          : null,
    group:
      end - start <= 60 * day
        ? "day"
        : end - start <= 180 * day
          ? "week"
          : "month",
  };
}
module.exports = { validate, key, day, midnight };
