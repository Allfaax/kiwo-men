const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const mongoose = require("mongoose");
const { MongoClient } = mongoose.mongo;
const { ObjectId } = mongoose.Types;
const User = require("../src/models/user.model");
const Product = require("../src/models/product.model");
const Category = require("../src/models/category.model");
const Order = require("../src/models/order.model");
const Payment = require("../src/models/payment.model");
const Coupon = require("../src/models/coupon.model");
const cart = require("../src/services/cart.services");
const wishlist = require("../src/services/wishlist.services");
const addresses = require("../src/services/address.service");
const checkout = require("../src/services/checkout.service");
const coupons = require("../src/services/coupon.service");
const payments = require("../src/services/payment.service");
const gateway = require("../src/config/razorpay");
const schemas = require("../src/validators/checkout.validator");
const { shipping } = require("../src/config/checkout");
const category = new ObjectId();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kiwo-mongo-"));
const set = "kiwo" + crypto.randomBytes(5).toString("hex");
let child,
  api,
  entity,
  calls = 0;
const sign = (data, key) =>
  crypto.createHmac("sha256", key).update(data).digest("hex");

before(async () => {
  const port = 30000 + crypto.randomInt(20000);
  const host = "127.0.0.1:" + port;
  const url = "mongodb://" + host + "/checkout_test";
  child = spawn(
    "mongod",
    [
      "--bind_ip",
      "127.0.0.1",
      "--port",
      String(port),
      "--dbpath",
      dir,
      "--replSet",
      set,
      "--logpath",
      path.join(dir, "db.log"),
    ],
    { windowsHide: true, stdio: "ignore" },
  );
  const client = await MongoClient.connect(url + "?directConnection=true", {
    serverSelectionTimeoutMS: 120000,
  }).catch((error) => {
    const log = path.join(dir, "db.log");
    if (fs.existsSync(log))
      console.error(fs.readFileSync(log, "utf8").slice(-1200));
    throw error;
  });
  try {
    const admin = client.db("admin");
    const { parsed } = await admin.command({ getCmdLineOpts: 1 });
    assert.equal(parsed.storage.dbPath, dir);
    await admin.command({
      replSetInitiate: { _id: set, members: [{ _id: 0, host }] },
    });
    const deadline = Date.now() + 30000;
    while (!(await admin.command({ hello: 1 })).isWritablePrimary) {
      if (Date.now() >= deadline)
        throw new Error("Test replica set election timed out");
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    // Seed the rollback-era indexes and records before Mongoose builds indexes.
    const orders = client.db().collection("orders");
    await orders.createIndex({ orderId: 1 }, { unique: true });
    await orders.createIndex({ user: 1, idempotencyKey: 1 }, { unique: true });
    await orders.createIndex(
      { user: 1 },
      {
        unique: true,
        partialFilterExpression: {
          paymentMethod: "razorpay",
          orderStatus: "pending",
        },
      },
    );
    const user = new ObjectId();
    await orders.insertMany(
      [1, 2, 3].map((n) => ({
        user,
        orderId: "legacy-" + n,
        idempotencyKey: crypto.randomUUID(),
        orderStatus: "confirmed",
        paymentMethod: "cod",
      })),
    );
  } finally {
    await client.close();
  }
  await mongoose.connect(url + "?replicaSet=" + set);
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await Category.collection.insertOne({
    _id: category,
    isDeleted: false,
    name: "Test",
  });
  process.env.RAZORPAY_KEY_SECRET = crypto.randomUUID();
  process.env.RAZORPAY_WEBHOOK_SECRET = crypto.randomUUID();
  process.env.RAZORPAY_KEY_ID = "rzp_test_local";
  api = {
    orders: {
      create: async (data) => ({ ...data, id: "order_" + ++calls }),
      fetchPayments: async (id) => ({
        items: entity?.order_id === id ? [entity] : [],
      }),
    },
    payments: { fetch: async () => entity },
  };
  gateway.client = () => api;
});
after(async () => {
  await mongoose.disconnect();
  if (child?.pid && child.exitCode === null) {
    const exited = new Promise((resolve) => child.once("exit", resolve));
    child.kill();
    await exited;
  }
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

async function customer() {
  const { _id: user } = await User.create({
    name: "Test",
    email: crypto.randomUUID() + "@example.org",
    passwordHash: "unused",
    isEmailVerified: true,
  });
  const a = await addresses.addAddress(user, {
    fullName: "Test User",
    phone: "9876543210",
    addressLine1: "123 Test",
    state: "Kerala",
    city: "Kochi",
    postalCode: "682001",
  });
  await addresses.updateAddress(user, a._id, { addressLine1: "456 Test" });
  return { user, addressId: String(a._id) };
}
async function product(variable = false, stock = 5) {
  const variantId = variable ? new ObjectId() : null;
  const doc = {
    _id: new ObjectId(),
    category,
    name: "Ring",
    images: [],
    isDeleted: false,
    isPublished: true,
    hasVariants: variable,
    price: 1200,
    discountPercentage: 10,
    stock,
    __v: 0,
    variants: variable
      ? [
          {
            _id: variantId,
            price: 1200,
            stock,
            attributes: [{ name: "Size", value: "M" }],
          },
        ]
      : [],
  };
  await Product.collection.insertOne(doc);
  return {
    productId: String(doc._id),
    variantId: variantId?.toString() ?? null,
  };
}
async function offer(code) {
  return coupons.create(
    schemas.coupon.parse({
      code,
      title: "Test",
      description: "",
      kind: "percent",
      minimum: 500,
      value: 10,
      maximum: 180,
      limit: 1,
      active: true,
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
    }),
  );
}
async function prepare(c, p, code, method = "COD", quantity = 1) {
  await cart.addCartItem(c.user, { ...p, quantity });
  const { quote } = await checkout.preview(c.user, code);
  return schemas.place.parse({
    quote,
    key: crypto.randomUUID(),
    method,
    addressId: c.addressId,
    code,
  });
}
test("legacy orders coexist with validated, unique checkout keys", async () => {
  const legacy = await Order.collection
    .find({ key: { $exists: false } })
    .toArray();
  assert.equal(legacy.length, 3);
  const { user, _id } = legacy[0];
  await assert.rejects(checkout.owned(user, _id), /not found/);
  const fields = {
    user,
    method: "COD",
    status: "confirmed",
    address: { city: "Kochi" },
    total: 500,
  };
  for (const key of [undefined, null, "", "invalid"]) {
    await assert.rejects(Order.create({ ...fields, key }), /key/);
  }
  const key = crypto.randomUUID();
  const first = await Order.create({ ...fields, key });
  assert.equal(first.idempotencyKey, key);
  assert.equal(first.orderId, String(first._id));
  await Order.create({ ...fields, key: crypto.randomUUID() });
  await assert.rejects(Order.create({ ...fields, key }), { code: 11000 });
  await assert.rejects(
    Order.collection.insertOne({
      ...fields,
      key,
      orderId: "different",
      idempotencyKey: crypto.randomUUID(),
    }),
    { code: 11000 },
  );
  await Order.create({ ...fields, user: new ObjectId(), key });
});

test("shipping thresholds", () => {
  assert.equal(shipping(1998.99), 80);
  assert.equal(shipping(1999), 0);
});
test("coupon edits, expiry, fixed discounts, minimum spend and deletion", async () => {
  const c = await offer("FIXED");
  const fields = schemas.coupon.parse({
    code: c.code,
    title: "Fixed",
    kind: "fixed",
    minimum: 900,
    value: 123.45,
    maximum: null,
    description: "",
    active: true,
    limit: 5,
    expiresAt: c.expiresAt.toISOString(),
  });
  await coupons.edit(c._id, fields);
  assert.equal(
    (await coupons.discount("FIXED", 900, null)).couponDiscount,
    123.45,
  );
  await assert.rejects(coupons.discount("FIXED", 899, null), /Minimum/);
  await coupons.edit(c._id, { ...fields, active: false });
  await assert.rejects(coupons.discount("FIXED", 900, null), /inactive/);
  await coupons.edit(c._id, {
    ...fields,
    expiresAt: new Date(0).toISOString(),
  });
  await assert.rejects(coupons.discount("FIXED", 900, null), /expired/);
  await coupons.remove(c._id);
  assert.equal(await Coupon.countDocuments({ code: "FIXED" }), 0);
});
test("last unit and changed prices cannot be oversold", async () => {
  const p = await product(false, 1);
  const buyers = await Promise.all([customer(), customer()]);
  const args = await Promise.all(
    buyers.map(async (c) => [c.user, await prepare(c, p)]),
  );
  await Product.updateOne({ _id: p.productId }, { price: 1500 });
  await assert.rejects(checkout.place(...args[0]), /pricing/);
  await Product.updateOne({ _id: p.productId }, { price: 1200 });
  const outcomes = await Promise.allSettled(
    args.map((a) => checkout.place(...a)),
  );
  assert.equal(outcomes.filter((o) => o.status === "fulfilled").length, 1);
  assert.equal((await Product.findById(p.productId)).stock, 0);
});
test("pending recovery keeps later cart additions and blocks a second order", async () => {
  const c = await customer(),
    p = await product();
  const input = await prepare(c, p, undefined, "ONLINE");
  const { _id: id } = await checkout.place(c.user, input);
  const options = await payments.start(c.user, id);
  await assert.rejects(
    checkout.place(c.user, { ...input, key: crypto.randomUUID() }),
    /pending/,
  );
  await cart.addCartItem(c.user, p);
  entity = {
    id: "pay_recovered",
    order_id: options.order_id,
    amount: options.amount,
    currency: "INR",
    status: "authorized",
    captured: false,
  };
  assert.equal((await payments.check(c.user, id)).status, "pending");
  await assert.rejects(payments.start(c.user, id), /received/);
  entity.status = "captured";
  entity.captured = true;
  assert.equal((await payments.check(c.user, id)).status, "confirmed");
  assert.equal((await cart.getCart(c.user)).totalQuantity, 1);
});
test("wishlist, move to cart, quantities and removal", async () => {
  const { user } = await customer(),
    p = await product();
  await wishlist.addWishlistItem(user, p);
  assert.equal((await wishlist.getWishlist(user)).totalItems, 1);
  await wishlist.removeWishlistItem(user, p.productId);
  assert.equal((await wishlist.getWishlist(user)).totalItems, 0);
  await wishlist.addWishlistItem(user, p);
  const line = (await cart.addCartItem(user, p)).items[0];
  assert.equal((await wishlist.getWishlist(user)).totalItems, 0);
  const changed = await cart.updateCartItem(user, String(line._id), {
    quantity: 2,
  });
  assert.equal(changed.totalQuantity, 2);
  assert.equal(changed.cartTotal, 2160);
  assert.equal(
    (await cart.removeCartItem(user, String(line._id))).totalItems,
    0,
  );
});
test("COD snapshots, coupon threshold, ownership, conflicting replay and duplicate submission", async () => {
  const c = await customer(),
    other = await customer(),
    p = await product(true);
  const coupon = await offer("SAVE");
  const input = await prepare(c, p, "SAVE", "COD", 2);
  await assert.rejects(
    checkout.place(c.user, { ...input, addressId: other.addressId }),
    /address/,
  );
  const [order, otherOrder] = await Promise.all([
    checkout.place(c.user, input),
    checkout.place(c.user, input),
  ]);
  assert.equal(String(order._id), String(otherOrder._id));
  assert.equal(order.total, 2060);
  assert.equal(order.address.addressLine1, "456 Test");
  assert.equal(order.items[0].attributes[0].value, "M");
  assert.equal((await Product.findById(p.productId)).variants[0].stock, 3);
  assert.equal((await Coupon.findById(coupon._id)).used, 1);
  assert.equal((await cart.getCart(c.user)).totalItems, 0);
  await assert.rejects(checkout.owned(other.user, order._id), /not found/);
  await assert.rejects(
    checkout.place(c.user, { ...input, method: "ONLINE" }),
    /already used/,
  );
  await assert.rejects(coupons.remove(coupon._id), /unused/);
});
test("one coupon use across concurrent buyers", async () => {
  await offer("LAST");
  const inputs = await Promise.all(
    [1, 2].map(async () => {
      const c = await customer();
      return [c.user, await prepare(c, await product(), "LAST")];
    }),
  );
  const results = await Promise.allSettled(
    inputs.map((args) => checkout.place(...args)),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal((await Coupon.findOne({ code: "LAST" })).used, 1);
});
test("online retry, signatures, amount, currency, webhook and callback race", async () => {
  const c = await customer(),
    p = await product();
  await offer("ONLINE");
  const input = await prepare(c, p, "ONLINE", "ONLINE");
  const { _id: id } = await checkout.place(c.user, input);
  const start = await payments.start(c.user, id);
  const order_id = start.order_id;
  assert.equal(start.amount, 105200);
  assert.equal(
    (await payments.check(c.user, id, "cancelled")).paymentStatus,
    "cancelled",
  );
  entity = {
    order_id,
    id: "pay_1",
    status: "failed",
    amount: start.amount,
    currency: "INR",
  };
  assert.equal((await payments.check(c.user, id)).paymentStatus, "failed");
  assert.equal((await payments.start(c.user, id)).order_id, order_id);
  const response = {
    razorpay_order_id: order_id,
    razorpay_payment_id: "pay_2",
    razorpay_signature: "0".repeat(64),
  };
  await assert.rejects(payments.verify(c.user, id, response), /signature/);
  response.razorpay_signature = sign(
    order_id + "|pay_2",
    process.env.RAZORPAY_KEY_SECRET,
  );
  entity = {
    ...entity,
    id: "pay_2",
    status: "captured",
    captured: true,
    amount: 5,
  };
  await assert.rejects(payments.verify(c.user, id, response), /amount/);
  entity.amount = start.amount;
  entity.currency = "USD";
  await assert.rejects(payments.verify(c.user, id, response), /currency/);
  entity.currency = "INR";
  const raw = Buffer.from(
    JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity } },
    }),
  );
  const hook = () =>
    payments.webhook(
      raw,
      sign(raw, process.env.RAZORPAY_WEBHOOK_SECRET),
      "event",
    );
  await assert.rejects(payments.webhook(raw, "bad", "event"), /signature/);
  await Promise.all([hook(), payments.verify(c.user, id, response)]);
  await hook();
  assert.equal((await Order.findById(id)).status, "confirmed");
  assert.equal((await Product.findById(p.productId)).stock, 4);
  assert.equal((await Coupon.findOne({ code: "ONLINE" })).used, 1);
  assert.equal((await cart.getCart(c.user)).totalItems, 0);
});
test("expired holds release exactly once, late captures enter review", async () => {
  const c = await customer(),
    p = await product(true);
  await offer("EXPIRE");
  const input = await prepare(c, p, "EXPIRE", "ONLINE");
  const { _id: id } = await checkout.place(c.user, input);
  const options = await payments.start(c.user, id);
  await Order.updateOne({ _id: id }, { expiresAt: new Date(0) });
  await payments.sweep();
  await payments.sweep();
  assert.equal((await Order.findById(id)).status, "expired");
  assert.equal((await Coupon.findOne({ code: "EXPIRE" })).used, 0);
  entity = {
    order_id: options.order_id,
    id: "pay_3",
    status: "captured",
    captured: true,
    amount: options.amount,
    currency: "INR",
  };
  assert.equal((await payments.check(c.user, id)).status, "review");
  assert.equal((await Product.findById(p.productId)).variants[0].stock, 5);
});

const orders = require("../src/services/orders.service");
const adjust = require("../src/services/adjustments.service");
const wallets = require("../src/services/wallet.service");
const Wallet = require("../src/models/wallet.model");
const Ledger = require("../src/models/walletTransaction.model");
const Returns = require("../src/models/returnRequest.model");
const invoice = require("../src/services/invoice.service");
const admin = new ObjectId();
async function make({
  qty = 1,
  method = "COD",
  funds = 0,
  spend = 0,
  code,
  variable = false,
} = {}) {
  const c = await customer(),
    p = await product(variable);
  if (funds) await Wallet.create({ user: c.user, available: funds });
  if (code) await offer(code);
  const input = await prepare(c, p, code, method, qty);
  if (spend) {
    input.walletPaise = spend;
    input.quote = (await checkout.preview(c.user, code, null, spend)).quote;
  }
  const o = await checkout.place(c.user, input);
  return { ...c, ...p, id: o._id, o, input };
}
async function selection(c, n = 1) {
  const o = await orders.details(c.id, c.user);
  return {
    version: o.version,
    key: crypto.randomUUID(),
    reason: "Fit",
    items: [{ line: String(o.items[0]._id), quantity: n }],
  };
}
const balance = async (c) => (await wallets.account(c.user)).available;
const advance = (c, status) =>
  orders.advance(c.id, admin, { status, collect: true });
async function deliver(c) {
  await advance(c, "shipped");
  await advance(c, "out_for_delivery");
  await advance(c, "delivered");
}
const processStep = (r, a, data = {}) =>
  adjust.processReturn(r._id, a, data, admin);
const completion = (r, n) => ({
  inspection: "Checked",
  items: [{ line: r.items[0].line, restock: n }],
});
function captured(opt) {
  entity = {
    id: "pay_" + crypto.randomBytes(6).toString("hex"),
    order_id: opt.order_id,
    status: "captured",
    captured: true,
    amount: opt.amount,
    currency: "INR",
  };
}

test("scoped list, search, pagination, transitions, COD cancellation and concurrent shipment", async () => {
  const c = await make(),
    other = await customer();
  assert.equal(await balance(c), 0);
  const q = { page: 1, size: 1, q: "Ring" };
  assert.equal((await orders.list(q, c.user)).total, 1);
  assert.equal((await orders.list(q, other.user)).total, 0);
  assert.equal((await orders.list({ ...q, page: 2 }, c.user)).data.length, 0);
  assert.equal(
    (await orders.list({ ...q, q: c.o.reference }, null)).data[0].customer.name,
    "Test",
  );
  await assert.rejects(orders.details(c.id, other.user), /not found/);
  await assert.rejects(advance(c, "delivered"), /transition/);
  const body = await selection(c);
  await assert.rejects(adjust.cancel(c.id, other.user, body), /not found/);
  await adjust.cancel(c.id, c.user, body);
  await assert.rejects(adjust.cancel(c.id, c.user, body));
  assert.equal(await balance(c), 0);
  assert.equal((await Product.findById(c.productId)).stock, 5);
  const d = await make(),
    item = await selection(d);
  const race = await Promise.allSettled([
    advance(d, "shipped"),
    adjust.cancel(d.id, d.user, item),
  ]);
  assert.equal(race.filter((x) => x.status === "fulfilled").length, 1);
});

test("wallet preview follows consent, coupon, shipping and cart changes without writes", async () => {
  const c = await customer();
  const other = await customer();
  const p = await product();
  const wallet = await Wallet.create({
    user: c.user,
    available: 210005,
    reserved: 9900,
  });
  await offer("WALLETPREVIEW");
  const input = await prepare(c, p, undefined, "COD", 2);
  const preview = (useWallet, code) =>
    checkout.preview(c.user, code, null, undefined, useWallet);
  assert.equal(schemas.preview.safeParse({ useWallet: true }).success, true);
  assert.equal(
    schemas.preview.safeParse({ useWallet: true, walletPaise: 1 }).success,
    false,
  );
  assert.equal(
    schemas.place.safeParse({ ...input, useWallet: true }).success,
    false,
  );
  const initial = await preview();
  assert.equal(initial.walletPaise, 0);
  assert.equal(initial.outstanding, 216000);
  const partial = await preview(true);
  assert.equal(partial.walletPaise, 210005);
  assert.equal(partial.outstanding, 5995);
  assert.equal(partial.shipping, 0);
  const covered = await preview(true, "WALLETPREVIEW");
  assert.equal(covered.shipping, 80);
  assert.equal(covered.walletPaise, 206000);
  assert.equal(covered.outstanding, 0);
  assert.equal((await preview(true)).quote, partial.quote);
  assert.equal((await preview(false)).quote, initial.quote);
  await cart.updateCartItem(c.user, String(initial.items[0]._id), {
    quantity: 1,
  });
  const smaller = await preview(true);
  assert.equal(smaller.walletPaise, 116000);
  assert.equal(smaller.outstanding, 0);
  assert.equal(
    smaller.quote,
    (await checkout.preview(c.user, undefined, null, 116000)).quote,
  );
  await prepare(other, p);
  const empty = await checkout.preview(
    other.user,
    undefined,
    null,
    undefined,
    true,
  );
  assert.equal(empty.available, 0);
  assert.equal(empty.walletPaise, 0);
  assert.equal(empty.outstanding, 116000);
  assert.equal(await Wallet.countDocuments({ user: other.user }), 0);
  assert.deepEqual(
    (await Wallet.findById(wallet._id)).toObject(),
    wallet.toObject(),
  );
  assert.equal(await Ledger.countDocuments({ user: c.user }), 0);
  assert.equal(await Order.countDocuments({ user: c.user }), 0);
  assert.equal((await Coupon.findOne({ code: "WALLETPREVIEW" })).used, 0);
  assert.equal((await Product.findById(p.productId)).stock, 5);
});

test("mixed COD reduces cash due first and collects only the remainder at delivery", async () => {
  const c = await make({ qty: 2, funds: 50000, spend: 50000 });
  assert.equal(c.o.outstanding, 166000);
  await adjust.cancel(c.id, c.user, await selection(c));
  const partial = await Order.findById(c.id);
  assert.equal(partial.outstanding, 58000);
  assert.equal(partial.refunded, 0);
  assert.equal(await balance(c), 0);
  assert.equal(
    await Ledger.countDocuments({ order: c.id, type: "cancellation" }),
    0,
  );
  assert.equal((await Payment.findOne({ order: c.id })).amount, 58000);
  await deliver(c);
  const payment = await Payment.findOne({ order: c.id });
  assert.equal(payment.amount, 58000);
  assert.equal(payment.paidPaise, 108000);
  assert.equal(payment.walletPaise, 50000);
});

test("mixed COD credits only the excess across successive partial cancellations", async () => {
  const c = await make({ qty: 3, funds: 150000, spend: 150000 });
  assert.equal(c.o.outstanding, 174000);
  for (const [due, refunded, stock] of [
    [66000, 0, 3],
    [0, 42000, 4],
    [0, 150000, 5],
  ]) {
    const body = await selection(c);
    await adjust.cancel(c.id, c.user, body);
    await assert.rejects(
      adjust.cancel(c.id, c.user, body),
      /already processed/,
    );
    const o = await Order.findById(c.id);
    assert.equal(o.status, stock === 5 ? "cancelled" : "confirmed");
    assert.equal(o.total, 3240);
    assert.equal(o.outstanding, due);
    assert.equal(o.refunded, refunded);
    assert.equal(await balance(c), refunded);
    assert.equal((await Product.findById(c.productId)).stock, stock);
  }
  const credits = await Ledger.find({ order: c.id, type: "cancellation" }).sort(
    "_id",
  );
  assert.deepEqual(
    credits.map((tx) => tx.amount),
    [42000, 108000],
  );
  const p = await Payment.findOne({ order: c.id });
  assert.equal(p.refunded, 150000);
  assert.equal(p.refundStatus, "refunded");
  assert.equal(p.amount, 0);
});

test("mixed COD exact offset then concurrent final cancellation reverses shipping and coupon once", async () => {
  const c = await make({
    qty: 2,
    funds: 107000,
    spend: 107000,
    code: "OFFSET",
    variable: true,
  });
  // Two ₹990 units after coupon, plus ₹80 shipping. Exactly ₹990 remains unpaid.
  assert.equal(c.o.shipping, 80);
  assert.equal(c.o.outstanding, 99000);
  const stock = async () =>
    (await Product.findById(c.productId)).variants[0].stock;
  const uses = async () => (await Coupon.findById(c.o.couponId)).used;
  await adjust.cancel(c.id, c.user, await selection(c));
  const first = await Order.findById(c.id);
  assert.equal(first.outstanding, 0);
  assert.equal(first.paymentState, "paid");
  assert.equal((await Payment.findOne({ order: c.id })).amount, 0);
  assert.equal(first.cancelledPaise, 99000);
  assert.equal(await balance(c), 0);
  assert.equal(await uses(), 1);
  assert.equal(await stock(), 4);
  const last = await selection(c);
  const results = await Promise.allSettled(
    [last, last, { ...last, key: crypto.randomUUID() }].map((body) =>
      adjust.cancel(c.id, c.user, body),
    ),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  await assert.rejects(adjust.cancel(c.id, c.user, last));
  const final = await Order.findById(c.id);
  assert.equal(final.status, "cancelled");
  assert.equal(final.cancelledPaise, 206000);
  assert.deepEqual(
    final.cancellations.map((a) => a.credit),
    [0, 107000],
  );
  assert.equal(await balance(c), 107000);
  assert.equal(
    await Ledger.countDocuments({ order: c.id, type: "cancellation" }),
    1,
  );
  assert.equal(await uses(), 0);
  assert.equal(await stock(), 5);
});

test("pending mixed payment reduces the unpaid amount before releasing reserved credit", async () => {
  const c = await make({
    method: "ONLINE",
    qty: 3,
    funds: 150000,
    spend: 150000,
  });
  await adjust.cancel(c.id, c.user, await selection(c));
  const partial = await Order.findById(c.id);
  assert.equal(partial.outstanding, 66000);
  assert.equal(partial.reservedPaise, 150000);
  assert.equal(await balance(c), 0);

  // Only the ₹420 excess is released. The remaining ₹1,080 covers the last unit.
  const body = await selection(c);
  await adjust.cancel(c.id, c.user, body);
  await assert.rejects(adjust.cancel(c.id, c.user, body));
  const covered = await Order.findById(c.id);
  assert.equal(covered.status, "confirmed");
  assert.equal(covered.outstanding, 0);
  assert.equal(covered.paidPaise, 108000);
  assert.equal(covered.refunded, 0);
  assert.equal((await wallets.account(c.user)).reserved, 0);
  assert.equal(await balance(c), 42000);
  await adjust.cancel(c.id, c.user, await selection(c));
  assert.equal(await balance(c), 150000);
  const entries = await Ledger.find({ order: c.id }).sort("_id");
  assert.deepEqual(
    entries.map((tx) => [tx.type, tx.amount]),
    [
      ["reservation", 150000],
      ["restoration", 42000],
      ["redemption", 108000],
      ["cancellation", 108000],
    ],
  );
  const product = await Product.findById(c.productId);
  assert.equal(product.stock, 5);
  assert.equal(product.checkoutHolds, 0);
});

test("partial online cancellations restore quantity, shipping and coupon exactly once", async () => {
  const c = await make({
    qty: 2,
    method: "ONLINE",
    code: "PARTS",
    variable: true,
  });
  const opt = await payments.start(c.user, c.id);
  captured(opt);
  await payments.check(c.user, c.id);
  const input = await selection(c);
  const outcomes = await Promise.allSettled([
    adjust.cancel(c.id, c.user, input),
    adjust.cancel(c.id, c.user, input),
  ]);
  assert.equal(outcomes.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(await balance(c), 99000);
  assert.equal((await Coupon.findOne({ code: "PARTS" })).used, 1);
  assert.equal((await Order.findById(c.id)).status, "confirmed");
  await adjust.cancel(c.id, c.user, await selection(c));
  assert.equal(await balance(c), 206000);
  assert.equal((await Coupon.findOne({ code: "PARTS" })).used, 0);
  assert.equal((await Product.findById(c.productId)).variants[0].stock, 5);
  assert.equal((await Payment.findOne({ order: c.id })).refunded, 206000);
  assert.equal(await Ledger.countDocuments({ user: c.user }), 2);
  assert.equal((await orders.details(c.id, c.user)).total, 2060);
});

test("returns require delivery, reason, seven-day deadline, approval, receipt and inspection", async () => {
  const c = await make({ qty: 2, code: "RETURNS" });
  await assert.rejects(
    adjust.request(c.id, c.user, await selection(c)),
    /delivery/,
  );
  await advance(c, "shipped");
  await assert.rejects(
    adjust.cancel(c.id, c.user, await selection(c)),
    /closed/,
  );
  await advance(c, "out_for_delivery");
  await assert.rejects(
    orders.advance(c.id, admin, { status: "delivered" }),
    /collection/,
  );
  await advance(c, "delivered");
  const input = await selection(c, 2);
  await assert.rejects(adjust.request(c.id, c.user, { ...input, reason: " " }));
  await assert.rejects(adjust.request(c.id, c.user, await selection(c, 3)));
  const pending = await adjust.request(c.id, c.user, input);
  await assert.rejects(adjust.request(c.id, c.user, await selection(c)));
  await processStep(pending, "reject", { reason: "Missing details" });
  const r = await adjust.request(c.id, c.user, await selection(c, 2));
  await processStep(r, "review");
  await processStep(r, "approve");
  assert.equal(await balance(c), 0);
  await assert.rejects(processStep(r, "complete", completion(r, 1)));
  await processStep(r, "receive");
  await Order.updateOne(
    { _id: c.id },
    { deliveredAt: new Date(Date.now() - 8 * 86400000) },
  );
  await Promise.all([
    processStep(r, "complete", completion(r, 1)),
    processStep(r, "complete", completion(r, 1)),
  ]);
  assert.equal(await balance(c), 198000);
  assert.equal((await Coupon.findOne({ code: "RETURNS" })).used, 1);
  assert.equal((await Product.findById(c.productId)).stock, 4);
  assert.equal((await Returns.findById(r._id)).status, "completed");
  assert.equal(await Ledger.countDocuments({ user: c.user }), 1);
  const d = await make();
  await deliver(d);
  await Order.updateOne({ _id: d.id }, { deliveredAt: new Date(0) });
  await assert.rejects(
    adjust.request(d.id, d.user, await selection(d)),
    /seven/,
  );
});

test("wallet full and partial debit, no overdraft, immutable ledger, duplicate replay", async () => {
  const c = await make({ funds: 130000, spend: 116000, method: "ONLINE" });
  assert.equal(c.o.method, "WALLET");
  assert.equal(await balance(c), 14000);
  await checkout.place(c.user, c.input);
  assert.equal(await balance(c), 14000);
  await adjust.cancel(c.id, c.user, await selection(c));
  assert.equal(await balance(c), 130000);
  const entry = await Ledger.findOne({ user: c.user, type: "redemption" });
  assert.equal(entry.before, 130000);
  assert.equal(entry.after, 14000);
  entry.amount = 1;
  await assert.rejects(entry.save(), /Immutable/);
  const d = await make({ funds: 50000, spend: 50000 });
  assert.equal(d.o.outstanding, 66000);
  await adjust.cancel(d.id, d.user, await selection(d));
  assert.equal(await balance(d), 50000);
  const e = await customer(),
    p = await product();
  await Wallet.create({ user: e.user, available: 100000 });
  const input = await prepare(e, p);
  await assert.rejects(checkout.preview(e.user, null, null, 100001));
  input.walletPaise = 80000;
  input.quote = (await checkout.preview(e.user, undefined, null, 80000)).quote;
  const race = await Promise.allSettled(
    [1, 2].map(() =>
      checkout.place(e.user, { ...input, key: crypto.randomUUID() }),
    ),
  );
  assert.equal(race.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(await balance(e), 20000);
});

test("online reservation survives retry and ambiguous status, expires once or converts on capture", async () => {
  const c = await make({ method: "ONLINE", funds: 30000, spend: 30000 });
  const opt = await payments.start(c.user, c.id);
  assert.equal(opt.amount, 86000);
  assert.equal((await payments.start(c.user, c.id)).order_id, opt.order_id);
  entity = {
    order_id: opt.order_id,
    id: "pay_held",
    amount: 86000,
    currency: "INR",
    status: "authorized",
  };
  await Order.updateOne({ _id: c.id }, { expiresAt: new Date(0) });
  await payments.sweep();
  assert.equal(await balance(c), 0);
  entity.status = "failed";
  await payments.sweep();
  await payments.sweep();
  assert.equal(await balance(c), 30000);
  assert.equal((await wallets.account(c.user)).reserved, 0);
  const d = await make({ method: "ONLINE", funds: 10000, spend: 10000 });
  captured(await payments.start(d.user, d.id));
  await payments.check(d.user, d.id);
  assert.equal((await wallets.account(d.user)).reserved, 0);
  assert.equal((await Order.findById(d.id)).paidPaise, 116000);
  await adjust.cancel(d.id, d.user, await selection(d));
  assert.equal(await balance(d), 116000);
});

test("pending partial cancellation changes the outstanding gateway amount and retains only active stock", async () => {
  const c = await make({ method: "ONLINE", qty: 2 });
  const first = await payments.start(c.user, c.id);
  await adjust.cancel(c.id, c.user, await selection(c));
  const second = await payments.start(c.user, c.id);
  assert.notEqual(first.order_id, second.order_id);
  assert.equal(second.amount, 108000);
  captured(second);
  await payments.check(c.user, c.id);
  const p = await Product.findById(c.productId);
  assert.equal(p.checkoutHolds, 0);
  assert.equal(p.stock, 4);
  assert.equal((await cart.getCart(c.user)).totalQuantity, 1);
});

test("invoice requires ownership and payment, uses stored multi-product and address snapshots", async () => {
  const c = await customer(),
    other = await customer(),
    p = await product();
  await addresses.updateAddress(c.user, c.addressId, {
    addressLine1: "Long Street ".repeat(15),
  });
  await cart.addCartItem(c.user, p);
  const o = await checkout.place(c.user, await prepare(c, await product(true)));
  c.id = o._id;
  await assert.rejects(invoice(c.id, c.user), /payment/);
  await deliver(c);
  await assert.rejects(invoice(c.id, other.user), /not found/);
  await Product.updateOne({ _id: p.productId }, { name: "Changed" });
  const view = await orders.details(c.id, c.user);
  assert.equal(view.items[0].name, "Ring");
  assert.equal(view.total, 2160);
  assert.match(view.address.addressLine1, /Long Street/);
  const result = await invoice(c.id, c.user);
  assert.equal(result.buffer.subarray(0, 5).toString(), "%PDF-");
  // Read PDFKit text runs to check the generated document, including long wrapped lines.
  const textRuns = [];
  for (const stream of result.buffer
    .toString("latin1")
    .matchAll(/\nstream\n([\s\S]*?)\nendstream/g)) {
    const content = require("node:zlib")
      .inflateSync(Buffer.from(stream[1], "latin1"))
      .toString("latin1");
    for (const [, hex] of content.matchAll(/<([a-fA-F0-9]+)>/g))
      textRuns.push(Buffer.from(hex, "hex").toString("latin1"));
  }
  assert.match(textRuns.join(""), /Long Street/);
  assert.match(textRuns.join(""), /Ring/);
  assert.match(textRuns.join(""), /2160\.00/);
  assert.match(result.number, /^INV-KIWO-/);
});

async function ordersApi(t) {
  const express = require("express"),
    app = express();
  const routes = require("../src/routes/orders.routes");
  app.use(express.json(), (req, res, next) => {
    req.session = { userId: req.get("fixture"), sessionVersion: 0 };
    next();
  });
  app.use("/admin", routes.admin);
  app.use("/", routes.customer);
  app.use(require("../src/middlewares/error.middleware"));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  return (path, user, body) =>
    fetch("http://127.0.0.1:" + server.address().port + path, {
      method: body ? "PATCH" : "GET",
      headers: {
        "Content-Type": "application/json",
        ...(user ? { fixture: String(user) } : {}),
      },
      body: JSON.stringify(body),
    });
}

test("HTTP authentication, role restrictions, filters, ownership and wallet isolation", async (t) => {
  const get = await ordersApi(t);
  const c = await make(),
    other = await customer();
  await User.updateOne({ _id: other.user }, { isEmailVerified: true });
  await Wallet.create({ user: c.user, available: 5000 });
  assert.equal((await get("/orders")).status, 401);
  assert.equal((await get("/admin/orders", other.user)).status, 403);
  assert.equal((await get("/orders/" + c.id, other.user)).status, 404);
  assert.equal((await get("/orders?page=-1", other.user)).status, 400);
  assert.equal((await (await get("/wallet", other.user)).json()).available, 0);
  assert.equal(
    (await get("/wallet/transactions?user=" + c.user, other.user)).status,
    400,
  );
  await User.updateOne({ _id: other.user }, { role: "admin" });
  assert.equal((await get("/admin/orders?method=COD", other.user)).status, 200);
  assert.equal((await get("/orders", other.user)).status, 403);
});

test("admin receipt records custody once and defers credit and stock until inspection", async (t) => {
  const api = await ordersApi(t);
  const c = await make({ qty: 2 });
  const reviewer = await customer();
  await User.updateOne(
    { _id: reviewer.user },
    { role: "admin", isEmailVerified: true },
  );
  await deliver(c);
  const r = await adjust.request(c.id, c.user, await selection(c, 2));
  const path = "/admin/returns/" + r._id;
  const patch = (action, body = {}) =>
    api(path + "/" + action, reviewer.user, body);
  const details = async () =>
    (await (await api(path, reviewer.user)).json()).request;
  const stock = async () => (await Product.findById(c.productId)).stock;
  assert.equal((await patch("receive")).status, 409);
  assert.equal((await patch("review")).status, 200);
  assert.equal((await patch("approve")).status, 200);
  assert.equal((await details()).status, "approved");
  assert.equal((await api(path + "/receive", c.user, {})).status, 403);
  assert.equal((await patch("receive", { restock: 2 })).status, 400);
  const replies = await Promise.all([patch("receive"), patch("receive")]);
  assert.deepEqual(replies.map((res) => res.status).sort(), [200, 409]);
  const received = await details();
  assert.equal(received.status, "received");
  assert.ok(received.receivedAt);
  assert.equal(received.reviewer, String(reviewer.user));
  assert.equal(received.history.filter((e) => e.to === "received").length, 1);
  assert.equal(await stock(), 3);
  assert.equal(await balance(c), 0);
  assert.equal(await Ledger.countDocuments({ order: c.id }), 0);
  assert.equal((await Payment.findOne({ order: c.id })).refunded, 0);
  assert.equal((await patch("complete", {})).status, 400);
  assert.equal((await patch("complete", completion(r, 3))).status, 409);
  assert.equal((await details()).status, "received");
  assert.equal((await patch("complete", completion(r, 1))).status, 200);
  assert.equal((await details()).status, "completed");
  assert.equal(await stock(), 4);
  assert.equal(await balance(c), r.credit);
  assert.equal(await Ledger.countDocuments({ order: c.id, type: "return" }), 1);
});

test("proportional allocation, cumulative rounding and exact per-unit totals", () => {
  const { allocate } = require("../src/utils/order");
  const o = {
    items: [
      { quantity: 3, itemTotal: 1000 },
      { quantity: 7, itemTotal: 2000 },
    ],
    couponDiscount: 300,
    total: 2700,
    shipping: 0,
  };
  allocate(o);
  assert.deepEqual(
    o.items.map((i) => i.couponPaise),
    [10000, 20000],
  );
  o.couponDiscount = 300.01;
  o.total = 2699.99;
  allocate(o);
  assert.equal(
    o.items.reduce((s, i) => s + i.couponPaise, 0),
    30001,
  );
  assert.equal(
    o.items.flatMap((i) => i.units).reduce((s, u) => s + u.net, 0),
    269999,
  );
});

test("failed inspection unlocks units, missing products create an exception without recreating inventory", async () => {
  const c = await make();
  await deliver(c);
  const r = await adjust.request(c.id, c.user, await selection(c));
  for (const step of ["review", "approve", "receive"])
    await processStep(r, step);
  await assert.rejects(processStep(r, "reject", { reason: "" }));
  await processStep(r, "reject", { reason: "Wrong item" });
  assert.equal(await balance(c), 0);
  const another = await adjust.request(c.id, c.user, await selection(c));
  for (const step of ["review", "approve", "receive"])
    await processStep(another, step);
  const products = require("../src/services/product.services");
  await products.deleteProduct(c.productId);
  await processStep(another, "complete", completion(another, 1));
  assert.equal((await orders.details(c.id, null)).exceptions.length, 1);
  assert.equal((await Product.findById(c.productId)).stock, 4);
  assert.equal(await balance(c), 108000);
});

test("concurrent requests cannot reserve the same delivered unit", async () => {
  const c = await make();
  await deliver(c);
  const body = await selection(c);
  const result = await Promise.allSettled(
    [1, 2].map(() =>
      adjust.request(c.id, c.user, { ...body, key: crypto.randomUUID() }),
    ),
  );
  assert.equal(result.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(await Returns.countDocuments({ order: c.id }), 1);
});

test("wallet reservation cancellation and concurrent capture reconciliation", async () => {
  const c = await make({ method: "ONLINE", funds: 50000, spend: 50000 });
  await adjust.cancel(c.id, c.user, await selection(c));
  assert.equal(await balance(c), 50000);
  assert.equal((await wallets.account(c.user)).reserved, 0);
  const d = await make({ method: "ONLINE", funds: 50000, spend: 50000 });
  const body = await selection(d);
  const opt = await payments.start(d.user, d.id);
  const products = require("../src/services/product.services");
  const productDoc = await Product.findById(d.productId);
  await assert.rejects(
    products.updateProduct(d.productId, {
      productData: { expectedVersion: productDoc.__v, stock: 50 },
    }),
    /reserved/,
  );
  captured(opt);
  await Promise.allSettled([
    payments.check(d.user, d.id),
    adjust.cancel(d.id, d.user, body),
  ]);
  assert.equal((await Order.findById(d.id)).status, "confirmed");
  assert.equal(await balance(d), 0);
  assert.equal((await wallets.account(d.user)).reserved, 0);
  assert.equal((await Product.findById(d.productId)).stock, 4);
});

test("legacy financial snapshots are visible read-only and never credited", async () => {
  const c = await customer();
  const { _id } = new Order();
  await Order.collection.insertOne({
    _id,
    user: c.user,
    orderId: "TEST-HISTORIC",
    idempotencyKey: crypto.randomUUID(),
    orderStatus: "confirmed",
    paymentStatus: "unpaid",
    paymentMethod: "cod",
    totalAmountPaise: 150050,
    shippingAddress: { city: "Kochi" },
    items: [{ productName: "Legacy", itemTotalPaise: 150050 }],
  });
  const view = await orders.details(_id, c.user);
  assert.equal(view.review, true);
  assert.equal(view.total, 1500.5);
  assert.equal(view.address.city, "Kochi");
  assert.equal(view.canCancel, false);
  assert.equal(view.invoice, false);
  await assert.rejects(
    adjust.cancel(_id, c.user, { key: crypto.randomUUID() }),
  );
  assert.equal(await balance(c), 0);
});
