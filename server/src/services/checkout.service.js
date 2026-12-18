const { createHash } = require("node:crypto");
const Decimal = require("decimal.js");
const Cart = require("../models/cart.model");
const { formatCart } = require("./cart.services");
const { shipping, fail } = require("../config/checkout");
const coupons = require("./coupon.service");

const Wallet = require("../models/wallet.model");
const { post } = require("./wallet.service");
const { allocate, event, remaining, reference } = require("../utils/order");

async function preview(
  user,
  code,
  session = null,
  walletPaise = 0,
  useWallet = false,
) {
  const cart = await Cart.findOne({ user }).session(session).lean();
  if (!cart?.items.length) fail("Your cart is empty.");
  const { items, subtotal, totalDiscount, cartTotal, canCheckout } =
    await formatCart(cart, session);
  if (!canCheckout) fail(items.find((i) => !i.isValid).message);
  const { couponId, couponDiscount } = await coupons.discount(
    code,
    cartTotal,
    session,
  );
  const net = new Decimal(cartTotal).minus(couponDiscount);
  const charges = shipping(net.toNumber());
  const summary = {
    items,
    subtotal,
    totalDiscount,
    code,
    couponId,
    couponDiscount,
    shipping: charges,
    total: net.plus(charges).toNumber(),
  };
  const wallet = await Wallet.findOne({ user }).session(session).lean();
  const available = wallet?.available || 0;
  const original = rupeesToPaise(summary.total);
  // Resolve opt-in only for previews. Placement revalidates the quoted integer amount.
  if (useWallet) walletPaise = Math.min(available, original);
  if (
    !Number.isSafeInteger(walletPaise) ||
    walletPaise < 0 ||
    walletPaise > available ||
    walletPaise > original
  )
    fail("Choose credit within the available balance and order total.");
  summary.walletPaise = walletPaise;
  summary.outstanding = original - walletPaise;
  // Bind the customer's displayed prices to this cart revision.
  const quote = createHash("sha256")
    .update(JSON.stringify([cart.__v, summary]))
    .digest("hex");
  return { ...summary, quote, available };
}
exports.preview = preview;

const mongoose = require("mongoose");
const stock = require("./inventory.service");
const User = require("../models/user.model");
const Order = require("../models/order.model");
const Payment = require("../models/payment.model");
const { holdMs } = require("../config/checkout");
const { rupeesToPaise } = require("../utils/pricing.utils");

exports.pending = (user) => Order.findOne({ user, status: "pending" });
exports.owned = async (user, _id) =>
  (await Order.findOne({ user, _id, key: { $type: "string" } })) ||
  fail("Order not found.", 404);

// A hold reduces sellable stock once. Capture removes only the hold marker.
async function inventory(items, action, session, order) {
  for (const { productId, variantId, quantity, _id } of items) {
    const deduct = action === "hold" || action === "sell";
    const filter = { _id: productId, hasVariants: Boolean(variantId) };
    if (deduct) Object.assign(filter, { isDeleted: false, isPublished: true });
    const match = variantId ? { _id: variantId } : filter;
    if (deduct) match.stock = { $gte: quantity };
    else filter.checkoutHolds = { $gt: 0 };
    if (variantId) filter.variants = { $elemMatch: match };
    const inc = { __v: 1 };
    if (action !== "sell") inc.checkoutHolds = deduct ? 1 : -1;
    if (action !== "capture")
      inc[variantId ? "variants.$.stock" : "stock"] = deduct
        ? -quantity
        : quantity;
    const changed = await stock.move(session, filter, inc, variantId, {
      type: deduct ? "allocation" : "release",
      reference: order?.reference,
      reason: {
        sell: "Order placed",
        hold: "Checkout reservation",
        release: "Reservation expired",
      }[action],
      operation: [action, order?._id, _id].join(":"),
    });
    if (!changed) fail("Stock changed. Refresh your cart.");
  }
}
exports.inventory = inventory;

async function clearItems(order, session) {
  const cart = await Cart.findOne({ user: order.user }).session(session);
  if (!cart) return;
  for (const item of order.items) {
    const line = cart.items.id(item._id);
    if (!line) continue;
    if (line.quantity > item.quantity) line.quantity -= item.quantity;
    else cart.items.pull(item._id);
  }
  await cart.save({ session });
}
exports.clearItems = clearItems;
exports.activeItems = (order) =>
  order.items
    .map((i) => ({
      ...i,
      quantity: i.units ? remaining(i).length : i.quantity,
    }))
    .filter((i) => i.quantity);

exports.place = async (user, input) => {
  const { key, method, addressId, code, quote } = input;
  function replay(order) {
    if (
      (order.method !== method && order.method !== "WALLET") ||
      order.walletPaise !== (input.walletPaise || 0) ||
      order.quote !== quote ||
      String(order.address._id) !== addressId ||
      order.code !== code
    )
      fail("This checkout reference was already used.");
    return order;
  }
  try {
    return await mongoose.connection.transaction(async (session) => {
      const prior = await Order.findOne({ user, key }).session(session);
      if (prior) return replay(prior);
      if (await Order.exists({ user, status: "pending" }).session(session))
        fail("An online order is pending. Refresh checkout to resume payment.");
      const customer = await User.findById(user)
        .select("addresses")
        .session(session);
      const address = customer?.addresses.id(addressId);
      if (!address || address.country !== "India")
        fail("Select your own Indian delivery address.", 400);
      const summary = await preview(user, code, session, input.walletPaise);
      if (summary.quote !== quote)
        fail("Your cart or pricing changed. Refresh checkout before ordering.");
      const { walletPaise, outstanding: amount } = summary;
      const online = method === "ONLINE" && amount > 0;
      if (online) require("../config/razorpay").client();
      if (summary.couponId) await coupons.reserve(summary.couponId, session);
      const order = new Order({
        ...summary,
        user,
        key,
        method: amount ? method : "WALLET",
        reference: reference("KIWO"),
        paidPaise: online ? 0 : walletPaise,
        paidAt: amount ? undefined : new Date(),
        paymentState: online
          ? "pending"
          : !amount
            ? "paid"
            : walletPaise
              ? "partial"
              : "unpaid",
        address: address.toObject(),
        status: online ? "pending" : "confirmed",
        expiresAt: online ? new Date(Date.now() + holdMs) : undefined,
      });
      await inventory(summary.items, online ? "hold" : "sell", session, order);
      allocate(order);
      order.history.push(event(null, order.status, user, "Order placed"));
      if (walletPaise)
        await post(
          order,
          online ? "reservation" : "redemption",
          walletPaise,
          "checkout",
          session,
        );
      await order.save({ session });
      await new Payment({
        order: order._id,
        amount,
        walletPaise: online ? 0 : walletPaise,
        paidPaise: order.paidPaise,
        status: amount ? "pending" : "captured",
        history: [event(null, order.paymentState, user, "Checkout")],
      }).save({ session });
      if (!online) await clearItems(order, session);
      return order;
    });
  } catch (error) {
    if (error.code === 11000) {
      const existing = await Order.findOne({ user, key });
      if (existing) return replay(existing);
    }
    throw error;
  }
};
