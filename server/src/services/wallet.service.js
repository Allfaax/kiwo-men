const Wallet = require("../models/wallet.model");
const Ledger = require("../models/walletTransaction.model");
const { fail } = require("../config/checkout");
const { ref } = require("../utils/order");

async function account(user, session) {
  const existing = await Wallet.findOne({ user }).session(session || null);
  if (existing) return existing;
  return Wallet.findOneAndUpdate(
    { user },
    { $setOnInsert: { user } },
    { upsert: true, returnDocument: "after", session },
  );
}
async function transactions(user, { page, size, type }) {
  const filter = { user, ...(type ? { type } : {}) };
  const data = await Ledger.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * size)
    .limit(size)
    .lean();
  return { data, total: await Ledger.countDocuments(filter), page, size };
}

// Called exclusively within the same transaction as the validated order mutation.
async function post(order, type, amount, key, session, request) {
  if (!session?.inTransaction() || !Number.isSafeInteger(amount) || amount <= 0)
    fail("Invalid wallet operation.");
  const wallet = await account(order.user, session);
  const before = wallet.available,
    reservedBefore = wallet.reserved;
  const reference = [type, order._id, key].join("-");
  const fromHold = type === "redemption" && order.reservedPaise > 0;
  if (type === "reservation" || (type === "redemption" && !fromHold))
    wallet.available -= amount;
  if (type === "reservation") {
    wallet.reserved += amount;
    order.reservedPaise += amount;
  }
  if (fromHold || type === "restoration") {
    if (order.reservedPaise < amount) fail("Insufficient reserved credit.");
    wallet.reserved -= amount;
    order.reservedPaise -= amount;
  }
  if (["restoration", "cancellation", "return"].includes(type))
    wallet.available += amount;
  if (wallet.available < 0 || wallet.reserved < 0)
    fail("Insufficient store credit.");
  await wallet.save({ session });
  const description = {
    reservation: "Held for payment",
    redemption: "Store credit applied",
    restoration: "Checkout hold released",
    cancellation: "Cancellation credit",
    return: "Inspected return credit",
  }[type];
  return new Ledger({
    wallet: wallet._id,
    user: order.user,
    type,
    amount,
    before,
    after: wallet.available,
    reservedBefore,
    reservedAfter: wallet.reserved,
    order: order._id,
    orderReference: ref(order),
    request,
    description,
    reference,
  }).save({ session });
}
module.exports = { account, transactions, post };
