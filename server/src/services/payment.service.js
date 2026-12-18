const mongoose = require("mongoose");
const crypto = require("node:crypto");
const gateway = require("../config/razorpay");
const { fail } = require("../config/checkout");
const Order = require("../models/order.model");
const Payment = require("../models/payment.model");
const Coupon = require("../models/coupon.model");
const { owned, inventory, clearItems } = require("./checkout.service");
const { activeItems } = require("./checkout.service");
const { post } = require("./wallet.service");
const { transition, allocate, event, payable } = require("../utils/order");

function authenticate(message, signature, secret) {
  if (
    !secret ||
    !/^[a-f0-9]{64}$/.test(signature) ||
    !crypto.timingSafeEqual(
      crypto.createHmac("sha256", secret).update(message).digest(),
      Buffer.from(signature, "hex"),
    )
  )
    fail("Invalid payment signature.", 400);
}

async function remote(request) {
  let timer;
  try {
    return await Promise.race([
      request,
      new Promise((_, reject) => {
        timer = setTimeout(reject, 12000);
      }),
    ]);
  } catch {
    fail("Payment service unavailable. Check payment status before retrying.");
  } finally {
    clearTimeout(timer);
  }
}

function validateAmount(payment, entity) {
  if (
    !entity ||
    Number(entity.amount) !== payment.amount ||
    entity.currency !== "INR"
  )
    fail("Payment amount or currency mismatch.");
}

// No gateway request runs inside a retryable database transaction.
exports.start = async (user, id) => {
  const order = await owned(user, id);
  if (order.status !== "pending" || order.expiresAt <= new Date())
    fail("Payment window closed. Check status.");
  const api = gateway.client();
  let payment = await Payment.findOne({ order: id });
  if (payment.gatewayId) {
    await reconcile(id);
    payment = await Payment.findOne({ order: id });
    if (
      payment.uncertain ||
      ["authorized", "captured"].includes(payment.status)
    )
      fail("Payment received. Check status.");
  } else {
    const lease = new Date(Date.now() + 30000);
    const claim = await Payment.updateOne(
      {
        order: id,
        status: { $in: ["pending", "failed", "cancelled"] },
        amount: payment.amount,
        gatewayId: { $exists: false },
        $or: [{ creatingUntil: null }, { creatingUntil: { $lt: new Date() } }],
      },
      { $set: { creatingUntil: lease } },
    );
    if (!claim.modifiedCount)
      fail("Payment setup is in progress. Check again shortly.");
    try {
      const entity = await remote(
        api.orders.create({
          amount: payment.amount,
          currency: "INR",
          receipt: payment.retired.length
            ? String(id) + "-" + payment.retired.length
            : String(id),
          partial_payment: false,
        }),
      );
      validateAmount(payment, entity);
      if (!/^order_[a-zA-Z0-9]+$/.test(entity.id))
        fail("Invalid gateway order.");
      payment = await Payment.findOneAndUpdate(
        { order: id, creatingUntil: lease },
        { $set: { gatewayId: entity.id }, $unset: { creatingUntil: 1 } },
        { returnDocument: "after" },
      );
      if (!payment) fail("Payment setup changed. Please retry.");
    } finally {
      await Payment.updateOne(
        { order: id, creatingUntil: lease },
        { $unset: { creatingUntil: 1 } },
      );
    }
  }
  if (
    !(await Order.exists({
      _id: id,
      status: "pending",
      expiresAt: { $gt: new Date() },
    }))
  )
    fail("Check order status.");
  return {
    key: process.env.RAZORPAY_KEY_ID,
    amount: payment.amount,
    currency: "INR",
    order_id: payment.gatewayId,
    name: "KIWO MEN",
    prefill: {
      name: order.address.fullName,
      contact: "+91" + order.address.phone,
    },
    timeout: Math.max(1, Math.floor((order.expiresAt - Date.now()) / 1000)),
  };
};

async function settle(
  id,
  entity,
  eventId,
  fallback,
  expire = false,
  checkedGateway,
) {
  return mongoose.connection.transaction(async (session) => {
    const order = await Order.findById(id).session(session);
    const payment = await Payment.findOne({ order: id }).session(session);
    if (expire && payment.gatewayId !== checkedGateway)
      fail("Payment changed. Check status again.");
    const retired = payment.retired.find((r) => r.id === entity?.order_id);
    if (retired) {
      validateAmount(retired, entity);
      if (entity.status === "captured" && !retired.paymentId) {
        retired.paymentId = entity.id;
        order.exceptions.push(
          "Capture on a superseded payment attempt requires manual review.",
        );
        order.paymentState = "review";
        transition(order, "review", null, "Superseded payment captured");
        await payment.save({ session });
        await order.save({ session });
      }
      return order;
    }
    if (
      payment.status === "captured" ||
      (eventId && payment.events.includes(eventId))
    )
      return order;
    if (eventId) payment.events.push(eventId);
    if (entity) {
      validateAmount(payment, entity);
      if (
        !payment.gatewayId ||
        entity.order_id !== payment.gatewayId ||
        !entity.id
      )
        fail("Payment does not match this order.");
    }
    if (entity?.status === "captured" && entity.captured !== true)
      fail("Inconsistent payment status.");
    if (entity?.status === "captured") {
      payment.paymentId = entity.id;
      payment.status = "captured";
      if (order.status === "pending") {
        if (!order.paymentState) allocate(order);
        if (payment.amount + order.reservedPaise !== payable(order))
          fail("Order balance mismatch.");
        const items = activeItems(order);
        await inventory(items, "capture", session);
        await clearItems({ user: order.user, items }, session);
        payment.walletPaise = order.reservedPaise;
        if (order.reservedPaise)
          await post(
            order,
            "redemption",
            order.reservedPaise,
            "capture",
            session,
          );
        order.outstanding = 0;
        order.paidAt = new Date();
        order.paymentState = "paid";
        payment.paidPaise = order.paidPaise = payable(order);
        payment.history.push(
          event("pending", "captured", null, "Verified capture"),
        );
        transition(order, "confirmed", null, "Payment verified");
      } else {
        // A late capture must never fulfil stock already released to another buyer.
        order.paymentState = "review";
        transition(order, "review", null, "Late capture");
      }
    } else {
      if (expire)
        payment.uncertain = Boolean(
          entity && !["failed", "captured"].includes(entity.status),
        );
      if (entity?.status === "authorized") payment.status = "authorized";
      else if (entity?.status === "failed" && expire) payment.status = "failed";
      else if (payment.status !== "authorized") {
        if (entity?.status === "failed") payment.status = "failed";
        else if (fallback) payment.status = fallback;
      }
      if (
        expire &&
        !payment.uncertain &&
        payment.status !== "authorized" &&
        !(payment.creatingUntil > new Date()) &&
        order.status === "pending" &&
        order.expiresAt <= new Date()
      ) {
        await inventory(activeItems(order), "release", session, order);
        if (order.reservedPaise)
          await post(
            order,
            "restoration",
            order.reservedPaise,
            "expiry",
            session,
          );
        if (order.couponId) {
          const changed = await Coupon.updateOne(
            { _id: order.couponId, used: { $gt: 0 } },
            { $inc: { used: -1 } },
            { session },
          );
          if (!changed.modifiedCount) fail("Unable to release coupon.");
        }
        order.outstanding = 0;
        order.paymentState = "cancelled";
        transition(order, "expired", null, "Payment reservation expired");
      }
    }
    await payment.save({ session });
    await order.save({ session });
    return order;
  });
}

async function fetchPayment(payment, id, eventId) {
  const entity = await remote(gateway.client().payments.fetch(id));
  if (entity.id !== id) fail("Unexpected payment reference.");
  return settle(payment.order, entity, eventId);
}

exports.verify = async (user, id, response) => {
  await owned(user, id);
  const payment = await Payment.findOne({ order: id });
  const gatewayId =
    payment?.retired.find((r) => r.id === response.razorpay_order_id)?.id ||
    payment?.gatewayId;
  if (!gatewayId || response.razorpay_order_id !== gatewayId)
    fail("Invalid order reference.", 400);
  authenticate(
    gatewayId + "|" + response.razorpay_payment_id,
    response.razorpay_signature,
    process.env.RAZORPAY_KEY_SECRET,
  );
  return fetchPayment(payment, response.razorpay_payment_id);
};

async function reconcile(id, fallback) {
  const payment = await Payment.findOne({ order: id });
  if (!payment || payment.status === "captured") return Order.findById(id);
  let entity;
  if (payment.gatewayId) {
    const { items } = await remote(
      gateway.client().orders.fetchPayments(payment.gatewayId),
    );
    if (!Array.isArray(items)) fail("Unable to check payments.");
    entity =
      items.find((p) => p.status === "captured") ||
      items.find((p) => p.status === "authorized") ||
      items.find((p) => p.status !== "failed") ||
      items[0];
  }
  return settle(id, entity, null, fallback, true, payment.gatewayId);
}

exports.check = async (user, id, fallback) => {
  const order = await owned(user, id);
  if (order.method !== "ONLINE") return order;
  const result = await reconcile(id, fallback);
  const payment = await Payment.findOne({ order: id });
  return { ...result.toObject(), paymentStatus: payment.status };
};

exports.webhook = async (raw, signature, eventId) => {
  authenticate(raw, signature, gateway.webhookSecret());
  if (!eventId || eventId.length > 150) fail("Missing event ID.", 400);
  const data = JSON.parse(raw.toString());
  if (
    ![
      "payment.failed",
      "payment.authorized",
      "payment.captured",
      "order.paid",
    ].includes(data.event)
  )
    return;
  const entity = data.payload?.payment?.entity;
  if (!entity?.order_id || !entity.id) fail("Missing payment.", 400);
  const payment = await Payment.findOne({
    $or: [{ gatewayId: entity.order_id }, { "retired.id": entity.order_id }],
  });
  if (
    !payment ||
    payment.events.includes(eventId) ||
    (payment.status === "captured" && payment.gatewayId === entity.order_id)
  )
    return;
  await fetchPayment(payment, entity.id, eventId);
};

let running = false;
exports.sweep = async () => {
  if (running) return;
  running = true;
  try {
    const due = await Order.find({
      status: "pending",
      expiresAt: { $lte: new Date() },
    })
      .select("_id expiresAt")
      .lean();
    for (const order of due) {
      try {
        await reconcile(order._id);
      } catch {
        // An unavailable gateway is not evidence of a failed payment.
        console.warn("Payment check deferred", order._id);
      }
    }
  } finally {
    running = false;
  }
};
