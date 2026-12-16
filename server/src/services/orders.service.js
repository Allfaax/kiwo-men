const mongoose = require("mongoose");
const Order = require("../models/order.model");
const Payment = require("../models/payment.model");
const User = require("../models/user.model");
const ReturnRequest = require("../models/returnRequest.model");
const {
  allocate,
  deadline,
  ref,
  paise,
  remaining,
  transition,
  event,
} = require("../utils/order");
const { fail } = require("../config/checkout");

const next = {
  pending: "confirmed",
  confirmed: "shipped",
  shipped: "out_for_delivery",
  out_for_delivery: "delivered",
};
const preShipment = (o) => ["pending", "confirmed"].includes(o.status);
const paid = (o) => Boolean(o.paidAt && o.outstanding === 0);
const refundable = (o) =>
  o.status === "delivered" &&
  paid(o) &&
  deadline(o) &&
  Date.now() <= +deadline(o);
const state = (o) =>
  o.paymentState || (o.key && o.method === "COD" ? "unpaid" : "review");
const customerFields = "name email";

async function load(id, user, session) {
  const order = await Order.findOne({ _id: id, ...(user ? { user } : {}) })
    .select("+orderId")
    .session(session || null);
  if (!order) fail("Order not found.", 404);
  return order;
}

// Derive only verifiable facts for orders created by the preceding Checkout version.
async function prepare(o, session) {
  if (!o.key || o.status === "review") fail("This order needs reconciliation.");
  let payment = await Payment.findOne({ order: o._id }).session(
    session || null,
  );
  if (!o.paymentState) {
    if (!["confirmed", "pending"].includes(o.status) || !o.items.length)
      fail("Historical order requires review.");
    allocate(o);
    o.outstanding = paise(o.total);
    o.paymentState = o.method === "COD" ? "unpaid" : "pending";
    if (o.method === "ONLINE" && o.status === "confirmed") {
      if (
        payment?.status !== "captured" ||
        payment.amount !== o.outstanding ||
        !payment.paymentId
      )
        fail("Payment requires review.");
      o.paidPaise = payment.amount;
      o.outstanding = 0;
      o.paidAt = payment.updatedAt;
      o.paymentState = "paid";
    }
  }
  if (!payment && o.method === "COD")
    payment = new Payment({ order: o._id, amount: o.outstanding });
  if (
    !payment ||
    (o.method === "ONLINE" &&
      (o.status === "pending"
        ? ["authorized", "captured"].includes(payment.status)
        : payment.status !== "captured"))
  )
    fail("Payment requires reconciliation.");
  if (
    o.method === "ONLINE" &&
    o.status !== "pending" &&
    payment.amount + payment.walletPaise !== o.paidPaise
  )
    fail("Payment contributions need reconciliation.");
  return payment;
}

function lineView(line) {
  if (!line.units)
    return {
      ...line,
      name: line.name || line.productName,
      image: line.image || line.productImage,
      displayPrice: line.displayPrice ?? line.sellingPricePaise / 100,
      originalPrice: line.originalPrice ?? line.originalPricePaise / 100,
      itemTotal: line.itemTotal ?? line.itemTotalPaise / 100,
    };
  const count = (s) => line.units.filter((u) => u.state === s).length;
  const { units, ...snapshot } = line;
  return {
    ...snapshot,
    itemStatus: count("requested")
      ? "return requested"
      : count("active")
        ? "active"
        : count("returned")
          ? "returned"
          : "cancelled",
    cancelled: count("cancelled"),
    returned: count("returned"),
    requested: count("requested"),
    eligible: remaining(line).map((u) => u.net),
  };
}
function summary(o) {
  return {
    _id: o._id,
    reference: ref(o),
    createdAt: o.createdAt,
    status: o.status || o.orderStatus || "review",
    method: o.method || o.paymentMethod?.toUpperCase(),
    paymentState: o.paymentState || o.paymentStatus || state(o),
    total:
      o.total ?? (o.totalAmountPaise != null ? o.totalAmountPaise / 100 : null),
    items: o.items.map(lineView),
  };
}
async function list(query, user, returns = false) {
  const { page, size, q, status, sort, method, payment, from, to } = query;
  const match = user ? { user: new mongoose.Types.ObjectId(String(user)) } : {};
  if (status) match.status = status;
  if (method) match.method = method;
  if (payment) match.paymentState = payment;
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from + "T00:00:00+05:30");
    if (to)
      match.createdAt.$lt = new Date(
        +new Date(to + "T00:00:00+05:30") + 86400000,
      );
  }
  if (q) {
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    match.$or = [
      "reference",
      "orderId",
      "items.name",
      "items.productName",
      "orderReference",
    ].map((k) => ({ [k]: regex }));
    if (!user)
      match.$or.push({
        user: {
          $in: await User.find({
            $or: [{ name: regex }, { email: regex }],
          }).distinct("_id"),
        },
      });
  }
  const model = returns ? ReturnRequest : Order;
  const ordering = {
    high: { total: -1 },
    low: { total: 1 },
    oldest: { createdAt: 1 },
  }[sort] || { createdAt: -1 };
  const normalize = returns
    ? []
    : [
        {
          $lookup: {
            from: "payments",
            localField: "_id",
            foreignField: "order",
            as: "paymentRecords",
            pipeline: [{ $project: { status: 1, amount: 1, paymentId: 1 } }],
          },
        },
        {
          $set: {
            status: { $ifNull: ["$status", "$orderStatus"] },
            method: { $ifNull: ["$method", { $toUpper: "$paymentMethod" }] },
            total: {
              $ifNull: ["$total", { $divide: ["$totalAmountPaise", 100] }],
            },
            paymentState: {
              $ifNull: [
                "$paymentState",
                "$paymentStatus",
                {
                  $switch: {
                    branches: [
                      { case: { $eq: ["$method", "COD"] }, then: "unpaid" },
                      {
                        case: { $eq: ["$status", "pending"] },
                        then: "pending",
                      },
                      {
                        case: { $eq: ["$status", "expired"] },
                        then: "cancelled",
                      },
                      {
                        case: {
                          $and: [
                            { $eq: ["$status", "confirmed"] },
                            {
                              $eq: [
                                { $first: "$paymentRecords.status" },
                                "captured",
                              ],
                            },
                            {
                              $eq: [
                                { $first: "$paymentRecords.amount" },
                                { $round: [{ $multiply: ["$total", 100] }, 0] },
                              ],
                            },
                            {
                              $gt: [
                                { $first: "$paymentRecords.paymentId" },
                                "",
                              ],
                            },
                          ],
                        },
                        then: "paid",
                      },
                    ],
                    default: "review",
                  },
                },
              ],
            },
          },
        },
        { $unset: "paymentRecords" },
      ];
  const [result] = await model.aggregate([
    ...(user ? [{ $match: { user: match.user } }] : []),
    ...normalize,
    { $match: match },
    {
      $facet: {
        data: [
          { $sort: { ...ordering, _id: -1 } },
          { $skip: (page - 1) * size },
          { $limit: size },
        ],
        count: [{ $count: "n" }],
      },
    },
  ]);
  const users = user
    ? []
    : await User.find({ _id: { $in: result.data.map((x) => x.user) } })
        .select(customerFields)
        .lean();
  const data = result.data.map((o) => ({
    ...(returns ? o : summary(o)),
    customer: users.find((c) => String(c._id) === String(o.user)),
  }));
  return { data, total: result.count[0]?.n || 0, page, size };
}

async function details(id, user) {
  const o = await load(id, user);
  let review = !o.key || o.status === "review";
  let payment;
  if (!review && !["expired", "cancelled"].includes(o.status)) {
    try {
      payment = await prepare(o);
    } catch (e) {
      if (e.statusCode !== 409) throw e;
      review = true;
    }
  }
  const raw = o.toObject();
  if (!payment && !review) payment = await Payment.findOne({ order: id });
  const active = !review && o.items.some((i) => i.units && remaining(i).length);
  const requests = await ReturnRequest.find({ order: id })
    .sort("-createdAt")
    .lean();
  return {
    ...summary(raw),
    review,
    version: o.__v || 0,
    customer: user
      ? undefined
      : await User.findById(o.user).select(customerFields),
    address: o.address || raw.shippingAddress,
    subtotal: o.subtotal ?? raw.subtotalPaise / 100,
    totalDiscount: o.totalDiscount ?? raw.productDiscountPaise / 100,
    couponDiscount: o.couponDiscount ?? raw.couponDiscountPaise / 100,
    shipping: o.shipping ?? raw.shippingChargePaise / 100,
    history: o.history,
    cancellations: o.cancellations,
    deliveredAt: o.deliveredAt,
    paidAt: o.paidAt,
    deadline: deadline(o),
    requests,
    exceptions: user ? undefined : o.exceptions,
    walletPaise: review ? null : o.walletPaise,
    paidPaise: review ? null : o.paidPaise,
    redeemed: review ? null : payment?.walletPaise || 0,
    paymentHistory: user ? undefined : payment?.history,
    outstanding: review ? null : o.outstanding,
    refunded: review ? null : o.refunded,
    reservedPaise: o.reservedPaise,
    canCancel:
      active &&
      preShipment(o) &&
      !(payment?.creatingUntil > new Date()) &&
      !payment?.uncertain,
    canReturn: Boolean(active && refundable(o)),
    invoice: !review && (paid(o) || o.status === "delivered"),
    next: active && o.status !== "pending" ? next[o.status] : undefined,
  };
}

async function advance(id, actor, { status, note, collect }) {
  return mongoose.connection.transaction(async (session) => {
    const o = await load(id, null, session);
    if (next[o.status] !== status) fail("Invalid order transition.");
    const p = await prepare(o, session);
    if (o.status === "pending") fail("Online orders require verified capture.");
    if (!o.items.some((i) => remaining(i).length)) fail("No active items.");
    if (o.method !== "COD" && !paid(o)) fail("Payment has not cleared.");
    if (status === "delivered") {
      o.deliveredAt = new Date();
      if (o.method === "COD" && o.outstanding) {
        if (!collect)
          fail("Confirm collection of the outstanding COD balance.");
        p.amount = o.outstanding;
        p.status = "captured";
        o.paidPaise += o.outstanding;
        o.outstanding = 0;
        o.paidAt = o.deliveredAt;
        p.paidPaise = o.paidPaise;
        o.paymentState = o.refunded ? "partially_refunded" : "paid";
        p.history.push(event("pending", "collected", actor, "COD received"));
        await p.save({ session });
      }
    }
    transition(o, status, actor, note);
    await o.save({ session });
  });
}
module.exports = {
  list,
  details,
  load,
  prepare,
  advance,
  preShipment,
  refundable,
};
