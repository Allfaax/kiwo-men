const mongoose = require("mongoose");
const { load, prepare, preShipment, refundable } = require("./orders.service");
const { post } = require("./wallet.service");
const { fail } = require("../config/checkout");
const {
  event,
  transition,
  reference,
  remaining,
  ref,
  paise,
  payable,
} = require("../utils/order");
const stock = require("./inventory.service");
const Coupon = require("../models/coupon.model");
const Payment = require("../models/payment.model");
const ReturnRequest = require("../models/returnRequest.model");

function select(o, input, state) {
  if ((o.__v || 0) !== input.version)
    fail("Order changed. Reload before submitting.");
  const seen = new Set();
  return input.items.map(({ line, quantity }) => {
    const item = o.items.find((i) => String(i._id) === line);
    if (
      !item ||
      seen.has(line) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > remaining(item).length
    )
      fail("Invalid item or quantity.");
    seen.add(line);
    const units = [],
      entry = { line, quantity, name: item.name, units, credit: 0 };
    for (const [index, u] of item.units.entries()) {
      if (u.state !== "active") continue;
      u.state = state;
      units.push(index);
      entry.credit += u.net;
      if (units.length === quantity) break;
    }
    return entry;
  });
}

async function restore(
  o,
  entry,
  amount,
  session,
  movement,
  releaseHold = false,
) {
  if (!amount) return;
  const item = o.items.find((i) => String(i._id) === entry.line);
  const q = {
    _id: item.productId,
    isDeleted: false,
    hasVariants: Boolean(item.variantId),
  };
  if (item.variantId) q["variants._id"] = item.variantId;
  const inc = {
    __v: 1,
    [item.variantId ? "variants.$.stock" : "stock"]: amount,
  };
  if (releaseHold && !remaining(item).length) {
    inc.checkoutHolds = -1;
    q.checkoutHolds = { $gt: 0 };
  }
  const changed = await stock.move(session, q, inc, item.variantId, movement);
  if (!changed) {
    entry.exception =
      "Review inventory for " +
      entry.name +
      " (" +
      entry.line +
      "), quantity " +
      amount;
    o.exceptions.push(entry.exception);
  }
}

async function credit(o, p, type, amount, key, actor, session, request) {
  if (!amount) return;
  if (amount < 0 || o.refunded + amount > o.paidPaise)
    fail("Credit exceeds confirmed payments.");
  const tx = await post(o, type, amount, key, session, request);
  o.refunded += amount;
  p.refunded = o.refunded;
  p.credits.push(tx._id);
  p.paidPaise = o.paidPaise;
  p.refundStatus =
    o.refunded === o.paidPaise ? "refunded" : "partially_refunded";
  o.paymentState = p.refundStatus;
  p.history.push({
    ...event(p.status, p.refundStatus, actor, type),
    amount,
    transaction: tx._id,
  });
  return tx._id;
}

async function cancel(id, user, input, actor = user) {
  // Reconcile any exposed gateway order before deciding what was actually paid.
  const snapshot = await load(id, user);
  let checked;
  if (snapshot.status === "pending") {
    checked = await Payment.findOne({ order: id }).select("gatewayId");
    const result = await require("./payment.service").check(snapshot.user, id);
    if (result.status !== "pending")
      fail("Payment status changed. Reload before cancelling.");
  }
  return mongoose.connection.transaction(async (session) => {
    const o = await load(id, user, session);
    if (o.cancellations.some((c) => c.key === input.key))
      fail("Cancellation already processed.");
    if (!preShipment(o)) fail("Cancellation is closed.");
    const p = await prepare(o, session);
    const pending = o.status === "pending";
    if (
      snapshot.status !== o.status ||
      (pending && checked?.gatewayId !== p.gatewayId)
    )
      fail("Payment changed. Reload before cancelling.");
    if (
      pending &&
      (p.creatingUntil > new Date() || p.status === "authorized" || p.uncertain)
    )
      fail("Payment is being reconciled.");
    const items = select(o, input, "cancelled");
    const full = o.items.every((i) => !remaining(i).length);
    for (const item of items)
      await restore(
        o,
        item,
        item.quantity,
        session,
        {
          type: "cancellation",
          reference: o.reference,
          admin: user ? undefined : actor,
          reason: input.reason?.trim() || "Order cancellation",
          operation: ["cancel", o._id, input.key, item.line].join(":"),
        },
        pending,
      );
    const amount = items.reduce(
      (sum, i) => sum + i.credit,
      full ? paise(o.shipping) : 0,
    );
    o.cancelledPaise += amount;
    if (full && o.couponId) {
      const update = await Coupon.updateOne(
        { _id: o.couponId, used: { $gt: 0 } },
        { $inc: { used: -1 } },
        { session },
      );
      if (!update.modifiedCount) fail("Coupon usage needs reconciliation.");
    }
    const due = payable(o);
    const adjustment = {
      key: input.key,
      items,
      amount,
      reason: input.reason,
      actor,
      at: new Date(),
      full,
    };
    if (pending) {
      if (p.gatewayId && !full) {
        p.retired.push({ id: p.gatewayId, amount: p.amount });
        p.gatewayId = undefined;
        p.status = "pending";
      }
      const release = Math.max(0, o.reservedPaise - due);
      if (release) {
        adjustment.transaction = (
          await post(o, "restoration", release, input.key, session)
        )._id;
        adjustment.restored = release;
      }
      o.outstanding = due - o.reservedPaise;
      if (!full) {
        p.amount = o.outstanding;
        if (o.outstanding === 0) {
          if (o.reservedPaise)
            await post(o, "redemption", o.reservedPaise, "capture", session);
          o.paidPaise = due;
          o.paidAt = new Date();
          o.paymentState = "paid";
          p.walletPaise = due;
          p.paidPaise = due;
          p.status = "captured";
          const checkout = require("./checkout.service");
          const active = checkout.activeItems(o);
          await checkout.inventory(active, "capture", session);
          await checkout.clearItems(
            { ...o.toObject(), items: active },
            session,
          );
          transition(
            o,
            "confirmed",
            actor,
            "Remaining balance covered by store credit",
          );
        }
      }
    } else {
      const refund = Math.max(0, o.paidPaise - o.refunded - due);
      adjustment.transaction = await credit(
        o,
        p,
        "cancellation",
        refund,
        input.key,
        actor,
        session,
      );
      adjustment.credit = refund;
      o.outstanding = Math.max(0, due - o.paidPaise + o.refunded);
      // Before delivery the COD payment amount is the cash still to collect.
      if (o.method === "COD") p.amount = o.outstanding;
      if (!o.outstanding && !full && !o.paidAt && o.paidPaise) {
        o.paidAt = new Date();
        p.status = "captured";
        if (!refund) o.paymentState = "paid";
      }
    }
    if (full) {
      transition(o, "cancelled", actor, input.reason);
      if (p.status !== "captured") p.status = "cancelled";
      if (!o.paidPaise) o.paymentState = "cancelled";
    } else
      o.history.push(event(o.status, o.status, actor, "Partial cancellation"));
    p.history.push({
      ...event(null, p.status, actor, "Cancellation"),
      amount,
      transaction: adjustment.transaction,
    });
    o.cancellations.push(adjustment);
    o.markModified("items");
    o.increment();
    await p.save({ session });
    await o.save({ session });
  });
}

async function request(id, user, input) {
  if (!input.reason?.trim()) fail("A return reason is required.", 400);
  return mongoose.connection.transaction(async (session) => {
    const o = await load(id, user, session);
    await prepare(o, session);
    if (!refundable(o))
      fail("Returns require delivery within the last seven days.");
    const items = select(o, input, "requested");
    const credit = items.reduce((sum, i) => sum + i.credit, 0);
    const r = new ReturnRequest({
      order: id,
      user,
      items,
      credit,
      key: input.key,
      orderReference: ref(o),
      reference: reference("RET"),
      reason: input.reason,
      history: [event(null, "requested", user, input.reason)],
    });
    await r.save({ session });
    o.markModified("items");
    o.increment();
    await o.save({ session });
    return r;
  });
}

const transitions = {
  review: ["requested"],
  approve: ["under_review"],
  reject: ["requested", "under_review", "received"],
  receive: ["approved"],
  complete: ["received"],
};
const targets = {
  review: "under_review",
  approve: "approved",
  reject: "rejected",
  receive: "received",
  complete: "completed",
};
async function processReturn(id, action, input, actor) {
  return mongoose.connection.transaction(async (session) => {
    const r = await ReturnRequest.findById(id).session(session);
    if (!r) fail("Return not found.", 404);
    if (action === "complete" && r.status === "completed") return;
    if (!transitions[action]?.includes(r.status))
      fail("Invalid return transition.");
    r.reviewer = actor;
    if (action === "approve") r.approvedAt = new Date();
    if (action === "receive") r.receivedAt = new Date();
    if (action === "reject" || action === "complete") {
      const o = await load(r.order, r.user, session);
      const p = await prepare(o, session);
      if (o.status !== "delivered") fail("Order needs review.");
      if (action === "reject") {
        if (!input.reason?.trim()) fail("A rejection reason is required.");
        r.rejection = input.reason;
        if (r.receivedAt) {
          r.inspection = input.reason;
          r.inspectedAt = new Date();
        }
      } else {
        if (
          !r.receivedAt ||
          !r.approvedAt ||
          !input.inspection?.trim() ||
          input.items.length !== r.items.length
        )
          fail("Receipt and inspection are required.");
        r.inspection = input.inspection;
        r.inspectedAt = new Date();
      }
      let total = 0;
      for (const entry of r.items) {
        const item = o.items.find((i) => String(i._id) === entry.line);
        for (const index of entry.units) {
          const u = item?.units[index];
          if (u?.state !== "requested") fail("Item needs reconciliation.");
          u.state = action === "reject" ? "active" : "returned";
          total += u.net;
        }
        if (action === "complete") {
          const qty = input.items.find((x) => x.line === entry.line)?.restock;
          if (!Number.isInteger(qty) || qty < 0 || qty > entry.quantity)
            fail("Choose a valid restock quantity for each line.");
          entry.restock = qty;
          await restore(o, entry, qty, session, {
            type: "restock",
            reference: r.reference,
            admin: actor,
            reason: input.inspection,
            operation: ["return", r._id, entry.line].join(":"),
          });
        }
      }
      if (action === "complete") {
        if (total !== r.credit) fail("Return credit mismatch.");
        r.transaction = await credit(
          o,
          p,
          "return",
          total,
          r._id,
          actor,
          session,
          r._id,
        );
        r.completedAt = new Date();
        await p.save({ session });
      }
      o.markModified("items");
      o.increment();
      await o.save({ session });
    }
    transition(r, targets[action], actor, input.reason || input.inspection);
    await r.save({ session });
  });
}
module.exports = { cancel, request, processReturn, transitions };
