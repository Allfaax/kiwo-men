const Decimal = require("decimal.js");
const { randomBytes } = require("node:crypto");
const { rupeesToPaise: paise } = require("./pricing.utils");
const { fail } = require("../config/checkout");

const reference = (prefix) =>
  prefix + "-" + randomBytes(6).toString("hex").toUpperCase();
const event = (from, to, actor, note) => ({
  from,
  to,
  actor,
  note,
  at: new Date(),
});
function transition(record, to, actor, note) {
  record.history.push(event(record.status, to, actor, note));
  record.status = to;
}

// Differences of rounded cumulative shares distribute every last paise once.
function allocate(order) {
  const values = order.items.map((i) => paise(i.itemTotal));
  const sum = values.reduce((a, b) => a + b, 0),
    coupon = paise(order.couponDiscount);
  if (
    coupon > sum ||
    sum - coupon + paise(order.shipping) !== paise(order.total)
  )
    fail("Snapshot requires reconciliation.");
  let running = 0,
    assigned = 0;
  for (const [index, line] of order.items.entries()) {
    running += values[index];
    const cumulative = sum
      ? new Decimal(running).times(coupon).div(sum).round().toNumber()
      : 0;
    line.couponPaise = cumulative - assigned;
    assigned = cumulative;
    const net = values[index] - line.couponPaise;
    const base = Math.floor(net / line.quantity);
    line.units = Array.from({ length: line.quantity }, (_, i) => ({
      net: base + Number(i < net % line.quantity),
      state: "active",
    }));
  }
  order.markModified?.("items");
}
const deadline = (o) =>
  o.deliveredAt ? new Date(+new Date(o.deliveredAt) + 7 * 86400000) : null;
const remaining = (line) => line.units.filter((u) => u.state === "active");
const payable = (o) => paise(o.total) - o.cancelledPaise;
const ref = (o) => o.reference || o.orderId || String(o._id);
module.exports = {
  reference,
  event,
  transition,
  allocate,
  deadline,
  remaining,
  payable,
  ref,
  paise,
};
