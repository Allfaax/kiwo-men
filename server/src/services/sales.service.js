const Order = require("../models/order.model");
const Payment = require("../models/payment.model");
const Return = require("../models/returnRequest.model");
const Product = require("../models/product.model");
const Category = require("../models/category.model");
const { paise } = require("../utils/order");
const { fail } = require("../config/checkout");
const { key, day } = require("../validators/sales.validator");

const sum = (list, fn) => list.reduce((s, x) => s + fn(x), 0);
const valid = (n) => Number.isSafeInteger(n) && n >= 0;
const measures = () => ({
  gross: 0,
  discount: 0,
  coupon: 0,
  cancel: 0,
  returned: 0,
  net: 0,
  shipping: 0,
  total: 0,
  quantity: 0,
});
function add(target, row) {
  for (const k of Object.keys(measures())) {
    target[k] += row[k];
    if (!Number.isSafeInteger(target[k]))
      fail("Reporting precision exceeded. Narrow your range.", 422);
  }
}
function group(map, id, name) {
  if (!map.has(id)) map.set(id, { id, name, ...measures() });
  return map.get(id);
}
const ranked = (m) => Array.from(m.values()).sort((a, b) => b.net - a.net);
function series(period, interval) {
  const bins = new Map();
  for (let t = period.start; t < period.end; t += day) {
    const date =
      interval === "month"
        ? key(t).slice(0, 7)
        : key(interval === "week" ? t - ((t - period.start) % (day * 7)) : t);
    if (!bins.has(date)) bins.set(date, { date, ...measures(), orders: 0 });
  }
  return Array.from(bins.values());
}
function normalize(o) {
  const confirmed = o.history?.find(
    (h) => h.to === "confirmed" && h.from !== "confirmed",
  )?.at;
  if (
    !confirmed ||
    !Number.isFinite(+new Date(confirmed)) ||
    !o.key ||
    !o.reference ||
    !o.items?.length ||
    !o.payment ||
    o.payment.status === "failed" ||
    !valid(o.payment.walletPaise) ||
    !valid(o.paidPaise) ||
    !valid(o.outstanding) ||
    !["ONLINE", "COD", "WALLET"].includes(o.method)
  )
    return null;
  const lines = new Map();
  for (const line of o.items) {
    const gross = paise(line.originalPrice) * line.quantity,
      value = paise(line.itemTotal);
    if (
      !line._id ||
      !line.productId ||
      !Number.isInteger(line.quantity) ||
      line.quantity <= 0 ||
      line.units?.length !== line.quantity ||
      !valid(line.couponPaise) ||
      gross < value ||
      !line.units.every((u) => valid(u.net)) ||
      sum(line.units, (u) => u.net) !== value - line.couponPaise
    )
      return null;
    lines.set(String(line._id), {
      ...line,
      gross,
      discount: gross - value,
      coupon: line.couponPaise,
      net: value - line.couponPaise,
    });
  }
  const shipping = paise(o.shipping);
  if (
    lines.size !== o.items.length ||
    sum([...lines.values()], (l) => l.net) + shipping !== paise(o.total) ||
    sum([...lines.values()], (l) => l.coupon) !== paise(o.couponDiscount)
  )
    return null;
  const events = [],
    seen = new Set(),
    transactions = new Set();
  // Credits settle adjustments. They never create a second revenue entry.
  const credits = new Set(o.payment.credits?.map(String));
  for (const [type, list] of [
    ["Cancellation", o.cancellations || []],
    ["Return", o.returns || []],
  ]) {
    for (const a of list) {
      if (type === "Return" && a.status !== "completed") continue;
      const date = a.completedAt || a.at;
      if (!date || !Number.isFinite(+new Date(date)) || !a.items?.length)
        return null;
      const parts = [];
      for (const entry of a.items) {
        const line = lines.get(String(entry.line));
        if (!line || !entry.units?.length) return null;
        for (const i of entry.units) {
          const unit = line.units[i];
          if (
            !unit ||
            unit.state !== (type === "Return" ? "returned" : "cancelled")
          )
            return null;
          parts.push({ line, unit, id: entry.line + ":" + i });
        }
      }
      const ids = parts.map((x) => x.id);
      if (ids.every((id) => seen.has(id))) continue;
      if (
        ids.some((id) => seen.has(id)) ||
        new Set(ids).size !== ids.length ||
        (a.transaction && transactions.has(String(a.transaction)))
      )
        return null;
      if (a.transaction) transactions.add(String(a.transaction));
      if (
        a.credit > 0 &&
        o.payment.credits &&
        !credits.has(String(a.transaction))
      )
        return null;
      ids.forEach((id) => seen.add(id));
      const freight = a.full ? shipping : 0;
      if (
        sum(parts, (p) => p.unit.net) + freight !==
        (type === "Return" ? a.credit : a.amount)
      )
        return null;
      // Pending online holds can be reduced before capture. Only the
      // remaining units were ever confirmed, even across an IST midnight.
      if (
        type === "Cancellation" &&
        (+new Date(date) < +new Date(confirmed) ||
          (a.credit == null &&
            o.history.some((h) => h.to === "pending") &&
            +new Date(date) === +new Date(confirmed)))
      ) {
        for (const { line, unit } of parts) {
          const original = paise(line.originalPrice);
          const selling = paise(line.displayPrice);
          line.gross -= original;
          line.discount -= original - selling;
          line.coupon -= selling - unit.net;
          line.net -= unit.net;
          line.quantity--;
        }
        continue;
      }
      events.push({ type, date, parts, freight });
    }
  }
  if (
    o.items.some((l) =>
      l.units.some(
        (u, i) => u.state === "cancelled" && !seen.has(l._id + ":" + i),
      ),
    )
  )
    return null;
  return { confirmed, lines, shipping, events };
}
function calculate(data, period, { q, group: interval }) {
  const rows = [],
    products = new Map(),
    categories = new Map(),
    methods = new Map(),
    cancelled = new Set();
  const trend = series(period, interval),
    totals = { ...measures(), orders: 0, cancelled: 0, returns: 0 };
  let unavailable = 0,
    fallback = false;
  const scoped = !!(q.product || q.category);
  for (const o of data) {
    if (
      ["pending", "expired", "review"].includes(o.status) ||
      (q.status && q.status !== o.status) ||
      (q.search && !o.reference?.toUpperCase().includes(q.search)) ||
      (q.code && q.code !== o.code?.toUpperCase()) ||
      (q.coupon && !!o.code !== (q.coupon === "yes"))
    )
      continue;
    if (
      o.status === "cancelled" &&
      o.history?.some((h) => h.to === "pending") &&
      !o.history.some((h) => h.to === "confirmed")
    )
      continue;
    let snapshot;
    try {
      snapshot = normalize(o);
    } catch (e) {
      if (e.message !== "Invalid currency amount") throw e;
    }
    if (!snapshot) {
      unavailable++;
      continue;
    }
    const { confirmed, lines, shipping, events } = snapshot;
    const wallet = o.payment.walletPaise || 0;
    const method = wallet
      ? o.paidPaise > wallet ||
        o.outstanding > 0 ||
        (o.method === "COD" && wallet < paise(o.total))
        ? "MIXED"
        : "WALLET"
      : o.method;
    if (q.method && method !== q.method) continue;
    const selected = new Set();
    for (const l of lines.values()) {
      if (!l.quantity) continue;
      if (!l.categoryId && !l.category) fallback = true;
      const id = String(
        l.categoryId ||
          l.category?._id ||
          l.category ||
          l.catalog?.category ||
          "unknown",
      );
      l.categoryKey = id;
      l.label =
        l.categoryName ||
        l.category?.name ||
        o.labels?.get(id) ||
        "Unavailable";
      if (
        (!q.product || String(l.productId) === q.product) &&
        (!q.category || id === q.category)
      )
        selected.add(l);
    }
    function emit(type, date, freight, parts) {
      const t = +new Date(date);
      if (t < period.start || t >= period.end) return;
      const row = {
        id: String(o._id),
        reference: o.reference,
        date: new Date(t).toISOString(),
        customer: o.address?.fullName || "Unavailable",
        type,
        method,
        payment: o.paymentState || "Unavailable",
        status: o.status,
        ...measures(),
      };
      let matched = false;
      for (const { line, unit } of parts) {
        if (!selected.has(line)) continue;
        matched = true;
        const values = measures();
        if (type === "Sale") {
          Object.assign(values, {
            gross: line.gross,
            discount: line.discount,
            coupon: line.coupon,
            net: line.net,
            quantity: line.quantity,
          });
        } else {
          values[type === "Return" ? "returned" : "cancel"] = unit.net;
          values.net = -unit.net;
          values.quantity = -1;
        }
        values.total = values.net;
        add(row, values);
        add(group(products, String(line.productId), line.name), values);
        add(group(categories, line.categoryKey, line.label), values);
      }
      if (!matched) return;
      row.shipping = scoped ? 0 : freight;
      row.total += row.shipping;
      rows.push(row);
      add(totals, row);
      add(group(methods, method, method), row);
      const bin =
        interval === "month"
          ? trend.find((b) => b.date === key(t).slice(0, 7))
          : trend[
              Math.floor(
                (t - period.start) / day / (interval === "week" ? 7 : 1),
              )
            ];
      add(bin, row);
      if (type === "Sale") {
        totals.orders++;
        bin.orders++;
      } else if (type === "Return") totals.returns++;
      else cancelled.add(row.id);
    }
    emit(
      "Sale",
      confirmed,
      shipping,
      [...lines.values()].map((line) => ({ line })),
    );
    for (const e of events) emit(e.type, e.date, -e.freight, e.parts);
  }
  totals.cancelled = cancelled.size;
  totals.average = totals.orders
    ? Math.round(
        (totals.gross - totals.discount - totals.coupon) / totals.orders,
      )
    : null;
  const { sort, direction } = q;
  rows.sort(
    (a, b) =>
      (direction === "asc" ? 1 : -1) *
        (typeof a[sort] === "string"
          ? a[sort].localeCompare(b[sort])
          : a[sort] - b[sort]) || a.id.localeCompare(b.id),
  );
  return {
    period,
    interval,
    totals,
    trend,
    rows,
    products: ranked(products),
    categories: ranked(categories),
    methods: ranked(methods),
    unavailable,
    fallback,
    scoped,
  };
}
async function bounded(query) {
  const records = await query.lean().limit(10001).maxTimeMS(15000);
  if (records.length > 10000)
    fail("Over 10,000 candidate records. Narrow the date range.", 422);
  return records;
}
async function report(options) {
  const { current, previous, q } = options;
  const windows = [current, previous]
    .filter(Boolean)
    .map((p) => ({ $gte: new Date(p.start), $lt: new Date(p.end) }));
  const returns = await bounded(
    Return.find(
      {
        status: "completed",
        $or: windows.map((completedAt) => ({ completedAt })),
      },
      "order items credit completedAt transaction status",
    ),
  );
  const filter = {
    $or: [
      { _id: { $in: returns.map((r) => r.order) } },
      ...windows.flatMap((range) => [
        { createdAt: range },
        { history: { $elemMatch: { to: "confirmed", at: range } } },
        { "cancellations.at": range },
      ]),
    ],
  };
  if (q.status) filter.status = q.status;
  if (q.search) filter.reference = new RegExp(q.search, "i");
  if (q.product)
    filter["items.productId"] = {
      $in: [q.product, new (require("mongoose").Types.ObjectId)(q.product)],
    };
  const orders = await bounded(
    Order.find(
      filter,
      "key reference history cancellations method paymentState outstanding paidPaise status address.fullName items code shipping total couponDiscount",
    ),
  );
  const ids = orders.map((o) => o._id);
  const products = [
    ...new Set(
      orders
        .flatMap((o) => (o.items || []).map((l) => String(l.productId)))
        .filter((x) => /^[a-f\d]{24}$/i.test(x)),
    ),
  ];
  const [payments, catalog] = await Promise.all([
    bounded(
      Payment.find({ order: { $in: ids } }, "order walletPaise credits status"),
    ),
    bounded(Product.find({ _id: { $in: products } }, "category")),
  ]);
  const categories = await bounded(
    Category.find(
      { _id: { $in: catalog.map((p) => p.category).filter(Boolean) } },
      "name",
    ),
  );
  const labels = new Map(categories.map((c) => [String(c._id), c.name]));
  const byProduct = new Map(catalog.map((p) => [String(p._id), p]));
  const byOrder = new Map(orders.map((o) => [String(o._id), o]));
  for (const p of payments) {
    const o = byOrder.get(String(p.order));
    if (o) o.payment = p;
  }
  for (const r of returns) {
    const o = byOrder.get(String(r.order));
    if (o) (o.returns ??= []).push(r);
  }
  for (const o of orders) {
    o.labels = labels;
    for (const l of o.items || [])
      l.catalog = byProduct.get(String(l.productId));
  }
  const result = calculate(orders, current, options);
  if (previous) {
    const { totals, trend, unavailable } = calculate(orders, previous, options);
    result.comparison = { period: previous, totals, trend, unavailable };
  }
  return result;
}
function paginate({ rows, ...rest }, q) {
  const offset = (q.page - 1) * q.limit;
  return {
    ...rest,
    count: rows.length,
    page: q.page,
    limit: q.limit,
    rows: rows.slice(offset, offset + q.limit),
  };
}
module.exports = { report, calculate, paginate };
