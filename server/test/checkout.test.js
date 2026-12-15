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
    serverSelectionTimeoutMS: 60000,
  }).catch(error => {
    const log = path.join(dir, "db.log");
    if (fs.existsSync(log)) console.error(fs.readFileSync(log,"utf8").slice(-1200));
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
      if (Date.now() >= deadline) throw new Error("Test replica set election timed out");
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    // Seed the rollback-era indexes and records before Mongoose builds indexes.
    const orders = client.db().collection("orders");
    await orders.createIndex({ orderId: 1 }, { unique: true });
    await orders.createIndex({ user: 1, idempotencyKey: 1 }, { unique: true });
    await orders.createIndex({ user: 1 }, {
      unique: true,
      partialFilterExpression: { paymentMethod: "razorpay", orderStatus: "pending" },
    });
    const user = new ObjectId();
    await orders.insertMany([1, 2, 3].map(n => ({
      user, orderId: "legacy-" + n, idempotencyKey: crypto.randomUUID(),
      orderStatus: "confirmed", paymentMethod: "cod",
    })));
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
  const legacy = await Order.collection.find({ key: { $exists: false } }).toArray();
  assert.equal(legacy.length, 3);
  const { user, _id } = legacy[0];
  await assert.rejects(checkout.owned(user, _id), /not found/);
  const fields = { user, method: "COD", status: "confirmed", address: { city: "Kochi" }, total: 500 };
  for (const key of [undefined, null, "", "invalid"]) {
    await assert.rejects(Order.create({ ...fields, key }), /key/);
  }
  const key = crypto.randomUUID();
  const first = await Order.create({ ...fields, key });
  assert.equal(first.idempotencyKey, key);
  assert.equal(first.orderId, String(first._id));
  await Order.create({ ...fields, key: crypto.randomUUID() });
  await assert.rejects(Order.create({ ...fields, key }), { code: 11000 });
  await assert.rejects(Order.collection.insertOne({
    ...fields, key, orderId: "different", idempotencyKey: crypto.randomUUID(),
  }), { code: 11000 });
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
