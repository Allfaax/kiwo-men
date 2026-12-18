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
const Movement = require("../src/models/inventoryMovement.model");
const movements = async (product) =>
  (await Movement.find({ product }).sort("createdAt _id")).map((m) => [
    m.type,
    m.before,
    m.after,
  ]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kiwo-mongo-"));
const set = "kiwo" + crypto.randomBytes(5).toString("hex");
let fixtureUri, child,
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
  fixtureUri = url + "?replicaSet=" + set;
  await mongoose.connect(fixtureUri);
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
test("empty dashboard and admin logout invalidate the original session", async (t) => {
  const express = require("express"),
    session = require("express-session"),
    app = express();
  const { user } = await customer();
  await User.updateOne({ _id: user }, { role: "admin" });
  app.use(
    session({
      name: "kiwo.admin.sid",
      secret: crypto.randomUUID(),
      resave: false,
      saveUninitialized: false,
    }),
  );
  app.post("/fixture", (req, res) => {
    req.session.userId = String(user);
    req.session.sessionVersion = 0;
    res.sendStatus(200);
  });
  app.use((req,res,next)=>{req.sessionCookie="kiwo.admin.sid";next()});
  app.post("/logout", require("../src/controllers/auth.controller").logout);
  app.use("/admin", require("../src/routes/admin.routes"));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port;
  const cookie = (await fetch(url + "/fixture", { method: "POST" })).headers
    .get("set-cookie")
    .split(";")[0];
  const read = () => fetch(url + "/admin/dashboard", { headers: { cookie } });
  const initial = await read();
  assert.equal(initial.status, 200);
  const report = await initial.json();
  assert.equal(report.metrics.orders, 0);
  assert.equal(report.metrics.customers, 0);
  assert.equal(report.current.stock.units, 0);
  assert.deepEqual(report.current.returns, {});
  const logout = await fetch(url + "/logout", {
    method: "POST",
    headers: { cookie },
  });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get("set-cookie"), /^kiwo\.admin\.sid=;/);
  assert.equal((await read()).status, 401);
});

test("one cookie jar isolates login, rotation, customer carts, logout and revocation",async t=>{
const express=require("express"),app=express(),session=require("express-session"),sessions=require("../src/config/session"),routes=require("../src/routes/auth.routes");
const password=crypto.randomUUID(),passwordHash=await require("bcrypt").hash(password,4);
const users={};
for(const role of ["customer","admin"])users[role]=await User.create({name:"Fixture",email:crypto.randomUUID()+"@example.org",passwordHash,isEmailVerified:true,role});
process.env.SESSION_SECRET=crypto.randomUUID();
app.use(express.json());
app.use("/admin",sessions("admin",new session.MemoryStore()));
app.use("/admin/auth",routes.admin);
app.use("/admin",require("../src/routes/admin.routes"));
app.use(sessions("customer",new session.MemoryStore()));
app.use("/auth",routes);
app.use("/cart",require("../src/routes/cart.routes"));
app.use("/wishlist",require("../src/routes/wishlist.routes"));
app.use(require("../src/middlewares/error.middleware"));
const server=app.listen(0,"127.0.0.1");
await new Promise(r=>server.once("listening",r));t.after(()=>server.close());
const jar=new Map();
async function call(path,body){
 const res=await fetch("http://127.0.0.1:"+server.address().port+path,{method:body?"POST":"GET",headers:{"Content-Type":"application/json",cookie:[...jar.values()].join("; ")},body:JSON.stringify(body)});
 const cookie=res.headers.get("set-cookie");
 if(cookie){assert.match(cookie,/HttpOnly/);assert.match(cookie,/SameSite=Lax/i);jar.set(cookie.split("=")[0],cookie.split(";")[0])}
 return res;
}
const login=(path,role)=>call(path+"/login",{email:users[role].email,password});
assert.equal((await login("/auth","admin")).status,401);
assert.equal((await login("/admin/auth","customer")).status,401);
assert.equal((await login("/auth","customer")).status,200);
assert.equal((await call("/admin/dashboard")).status,401);
const old=jar.get("kiwo.customer.sid");
await login("/auth","customer");assert.notEqual(jar.get("kiwo.customer.sid"),old);
assert.equal((await login("/admin/auth","admin")).status,200);
for(const path of ["/cart","/wishlist","/admin/dashboard"])assert.equal((await call(path)).status,200);
for(const path of ["/auth","/admin/auth"])assert.equal((await (await call(path+"/me")).json()).data.role,path==="/auth"?"customer":"admin");
await call("/admin/auth/logout",{});assert.equal((await call("/auth/me")).status,200);
await login("/admin/auth","admin");await call("/auth/logout",{});
for(const path of ["/cart","/wishlist","/auth/me"])assert.equal((await call(path)).status,401);
assert.equal((await call("/admin/auth/me")).status,200);
await login("/auth","customer");
await User.updateOne({_id:users.admin._id},{$inc:{sessionVersion:1}});
assert.equal((await call("/admin/auth/me")).status,401);
assert.equal((await call("/auth/me")).status,200);
await User.updateOne({_id:users.customer._id},{isBlocked:true});
assert.equal((await call("/auth/me")).status,401);
});
test("Google verifies claims, keeps customer identities separate and requires explicit password linking",async t=>{
 const {authenticate}=require("../src/services/google.service");
 const previous=process.env.GOOGLE_CLIENT_ID;
 t.after(()=>{if(previous===undefined)delete process.env.GOOGLE_CLIENT_ID;else process.env.GOOGLE_CLIENT_ID=previous});
 delete process.env.GOOGLE_CLIENT_ID;
 const challenge={nonce:crypto.randomUUID(),expires:Date.now()+60000};
 const base={aud:"fixture",iss:"https://accounts.google.com",sub:crypto.randomUUID(),name:"Fixture",email:crypto.randomUUID()+"@example.org",email_verified:true,nonce:challenge.nonce,exp:Date.now()/1000+120};
 const sign=(data={},account,password)=>authenticate("mock",challenge,account,password,{verifyIdToken:async({audience})=>{assert.equal(audience,"fixture");return {getPayload:()=>({...base,...data})}}});
 await assert.rejects(sign(),/unavailable/);
 process.env.GOOGLE_CLIENT_ID="fixture";
 for(const changes of [{aud:"wrong"},{iss:"wrong"},{exp:0},{nonce:"bad"},{email_verified:false},{sub:""},{name:""}])await assert.rejects(sign(changes));
 await assert.rejects(authenticate("invalid",challenge,null,null,{verifyIdToken:async()=>{throw Error()}}),/verify/);
 const first=await sign();assert.equal(first.role,"customer");assert.equal(first.passwordHash,undefined);
 assert.equal((await sign()).id,first.id);
 const auth=require("../src/services/auth.service");
 await assert.rejects(auth.loginCustomer({email:first.email,password:"wrong"}),/Invalid/);
 await assert.rejects(auth.resetPassword(first.email,"123456","newpassword"),/Invalid/);
 await User.updateOne({_id:first._id},{isBlocked:true});await assert.rejects(sign(),/unavailable/);
 const password=crypto.randomUUID();
 const local=await User.create({email:crypto.randomUUID()+"@example.org",name:"Local",passwordHash:await require("bcrypt").hash(password,4),role:"customer",isEmailVerified:true});
 const identity={sub:crypto.randomUUID(),email:local.email};
 await assert.rejects(sign(identity),/existing/);
 await assert.rejects(sign(identity,local,"wrong"),/password/);
 assert.equal((await sign(identity,local,password)).id,local.id);
 assert.equal((await sign(identity)).id,local.id);
 await User.updateOne({_id:local._id},{role:"admin"});
 await assert.rejects(sign(identity),/unavailable/);
 await assert.rejects(sign({...identity,sub:"another"}),/existing/);
});
test("Mongo-backed shared login, invalidation, OTP, password recovery and Google sessions", async t => {
  const { MongoStore } = require("connect-mongo");
  const stores = new Set();
  const get = MongoStore.prototype.get;
  t.mock.method(MongoStore.prototype, "get", function (...args) {
    stores.add(this);
    return get.apply(this, args);
  });
  const previous = { ...process.env };
  delete process.env.GOOGLE_CLIENT_ID;
  process.env.SESSION_SECRET = crypto.randomUUID();
  process.env.OTP_SECRET = crypto.randomUUID();
  process.env.MONGO_URI = fixtureUri;
  // The preceding HTTP fixture shares this process and loopback address.
  await require("../src/middlewares/authRateLimit.middleware").loginLimiter.resetKey("127.0.0.1");
  const server = require("../src/app").listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(async () => {
    server.close();
    await Promise.all([...stores].map(store => store.close()));
    for (const key of ["MONGO_URI","OTP_SECRET","SESSION_SECRET","GOOGLE_CLIENT_ID"]) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });
  const jar = new Map();
  async function call(path, body, expected = 200) {
    const response = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
      method: body ? "POST" : "GET",
      headers: { cookie: [...jar.values()].join("; "), "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const cookie = response.headers.get("set-cookie");
    if (cookie) jar.set(cookie.split("=")[0], cookie.split(";")[0]);
    assert.equal(response.status, expected, path + " returned " + response.status);
    if (path.endsWith("/me")) {
      assert.match(response.headers.get("cache-control"), /no-store/);
      if (expected === 401) assert.equal(response.headers.get("x-invalid-session"), path.startsWith("admin/") ? "admin" : "customer");
    }
    return response.json();
  }
  const password = crypto.randomUUID();
  const passwordHash = await require("bcrypt").hash(password,4);
  const create = (role, isEmailVerified = true) => User.create({
    name:"Fixture", role, email:crypto.randomUUID()+"@example.org", passwordHash, isEmailVerified,
  });
  const customer = await create("customer"), admin = await create("admin");
  const login = (user, path = "login") => call(path, {email:user.email,password});
  assert.equal((await call("auth/google/config")).enabled, false);
  await call("login", {email:admin.email,password:"incorrect"}, 401);
  await login(customer);
  await call("auth/me");
  await login(admin);
  for (let i=0;i<2;i++) {
    assert.equal((await call("auth/me")).data.id, customer.id);
    assert.equal((await call("admin/auth/me")).data.id, admin.id);
  }
  await call("cart");
  await call("wishlist");
  const collection = mongoose.connection.db.collection("customer_sessions");
  const record = await collection.findOne({});
  assert.equal(JSON.parse(record.session).userId, customer.id);
  const store = [...stores].find(s => s.options.collectionName === "customer_sessions");
  const stale = store.createSession({sessionID:record._id}, JSON.parse(record.session));
  await collection.deleteOne({_id:record._id});
  stale.google = {nonce:"old"};
  await assert.rejects(new Promise((resolve,reject) => store.set(record._id,stale,err=>err?reject(err):resolve())), /expired/);
  assert.equal(await collection.countDocuments({}),0);
  for (const path of ["auth/me","cart","wishlist"]) await call(path,undefined,401);
  await call("admin/auth/me");
  await login(customer);
  await collection.updateOne({},{$set:{expires:new Date(0)}});
  await call("auth/me",undefined,401);
  await login(customer);
  await User.updateOne({_id:admin._id},{$inc:{sessionVersion:1}});
  await call("admin/auth/me",undefined,401);
  await call("auth/me");
  await login(admin,"admin/auth/login");
  await call("auth/logout",{});
  await call("auth/me",undefined,401);
  await call("admin/auth/me");
  const unverified = await create("customer",false);
  const code = "034569";
  async function seedCode(user,purpose) {
    await require("../src/models/otp.model").create({
      userId:user._id, purpose, lastSentAt:new Date(), expiresAt:new Date(Date.now()+60000),
      codeHash:require("../src/utils/otp.util").hashOtp(code,user.id,purpose),
    });
  }
  await seedCode(unverified,"email_verification");
  await call("auth/verify-otp",{email:unverified.email,code:"999999"},400);
  await call("auth/verify-otp",{email:unverified.email,code});
  assert.equal((await call("auth/me")).data.id,unverified.id);
  await seedCode(unverified,"password_reset");
  const newPassword=crypto.randomUUID();
  await call("auth/reset-password",{email:unverified.email,code,newPassword});
  await call("login",{email:unverified.email,password},401);
  await call("login",{email:unverified.email,password:newPassword});
  process.env.GOOGLE_CLIENT_ID="fixture";
  const {nonce}=await call("auth/google/config");
  const email=crypto.randomUUID()+"@example.org";
  t.mock.method(require("google-auth-library").OAuth2Client.prototype,"verifyIdToken",async()=>({
    getPayload:()=>({nonce,sub:crypto.randomUUID(),name:"Fixture",email,email_verified:true,
      aud:"fixture",iss:"https://accounts.google.com",exp:Date.now()/1000+60}),
  }));
  await call("auth/google",{credential:"mock"});
  assert.equal((await call("auth/me")).data.email,email);
  await call("admin/auth/logout",{});
  await call("admin/auth/me",undefined,401);
  await call("auth/me");
});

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
  assert.deepEqual(await movements(p.productId), [["allocation", 5, 4]]);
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
  assert.deepEqual(await movements(p.productId), [
    ["allocation", 5, 4],
    ["release", 4, 5],
  ]);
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
  assert.deepEqual(await movements(c.productId), [
    ["allocation", 5, 3],
    ["restock", 3, 4],
  ]);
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
  app.use("/admin", require("../src/routes/admin.routes"));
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

test("admin inventory filters, boundaries, global totals, pagination and isolated variants", async (t) => {
  const api = await ordersApi(t),
    { user } = await customer();
  const simple = await product(false, 6),
    variable = await product(true, 5);
  const extra = new ObjectId();
  await Product.updateOne({ _id: simple.productId }, { name: "Audit B" });
  await Product.updateOne(
    { _id: variable.productId },
    {
      name: "Audit A",
      $push: {
        variants: {
          _id: extra,
          attributes: [{ name: "Size", value: "S" }],
          stock: 0,
          price: 100,
        },
      },
    },
  );
  const path = "/admin/inventory";
  const body = {
    key: crypto.randomUUID(),
    version: 0,
    variant: variable.variantId,
    type: "remove",
    quantity: 4,
    reason: "Damage",
  };
  await User.updateOne({ _id: user }, { isEmailVerified: true });
  assert.equal((await api(path)).status, 401);
  assert.equal((await api(path, user)).status, 403);
  const url = path + "/" + variable.productId;
  assert.equal((await api(url, user, body)).status, 403);
  await User.updateOne({ _id: user }, { role: "admin" });
  const list = async (query) => {
    const r = await api(path + "?q=audit&" + query, user);
    assert.equal(r.status, 200);
    return r.json();
  };
  const first = await list("sort=low");
  assert.deepEqual(
    first.data.map((x) => x.stock),
    [0, 5, 6],
  );
  assert.deepEqual(
    first.data.map((x) => x.status),
    ["out", "low", "in_stock"],
  );
  assert.equal(
    first.summary.products,
    await Product.countDocuments({ isDeleted: false }),
  );
  assert.equal(
    first.summary.units,
    (await Product.find({ isDeleted: false }).lean()).reduce(
      (n, p) =>
        n +
        (p.hasVariants ? p.variants.reduce((a, b) => a + b.stock, 0) : p.stock),
      0,
    ),
  );
  assert.equal((await list("size=1&page=2&sort=high")).data[0].stock, 5);
  assert.equal((await list("type=simple&category=" + category)).total, 1);
  assert.equal(
    (await list("type=variable&status=out")).data[0].variant,
    String(extra),
  );
  assert.equal((await list("sort=reverse")).data[0].name, "Audit B");
  assert.equal((await list("category=" + new ObjectId())).total, 0);
  for (const change of [
    { quantity: 6 },
    { quantity: -1 },
    { quantity: 0.5 },
    { reason: " " },
    { quantity: 0 },
  ])
    assert.equal((await api(url, user, { ...body, ...change })).status, 400);
  assert.equal((await api(url, user, { ...body, variant: null })).status, 409);
  const replies = await Promise.all([
    api(url, user, body),
    api(url, user, body),
  ]);
  assert.deepEqual(replies.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await list("status=low")).data[0].stock, 1);
  const history = async (id) =>
    await (await api(url + "/history?variant=" + id, user)).json();
  const h = await history(variable.variantId);
  assert.equal(h.total, 1);
  assert.equal(h.data[0].admin, String(user));
  assert.equal(h.data[0].change, -4);
  assert.equal((await history(extra)).total, 0);
  assert.equal(
    (
      await api(url, user, {
        ...body,
        key: crypto.randomUUID(),
        variant: String(extra),
        type: "add",
      })
    ).status,
    409,
  );
});

test("simple stock corrections, concurrent additions, catalog editing and storefront availability", async () => {
  const inventory = require("../src/services/inventory.service");
  const products = require("../src/services/product.services");
  const { productId } = await product(false, 0);
  await Product.updateOne({ _id: productId }, { name: "Physical count" });
  const availability = async () =>
    (
      await products.getCustomerProducts({
        page: 1,
        limit: 10,
        search: "Physical count",
        sortBy: "createdAt",
        sortOrder: "desc",
      })
    ).products[0].availability;
  assert.equal(await availability(), "out_of_stock");
  const adjustStock = (type, quantity, version) =>
    inventory.adjust(productId, admin, {
      type,
      quantity,
      version,
      key: crypto.randomUUID(),
      reason: "Recount",
    });
  const replies = await Promise.allSettled([
    adjustStock("add", 8, 0),
    adjustStock("add", 8, 0),
  ]);
  assert.equal(replies.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(await availability(), "in_stock");
  await adjustStock("correct", 0, 1);
  assert.equal(await availability(), "out_of_stock");
  const edit = (stockReason) =>
    products.updateProduct(productId, {
      admin,
      productData: { expectedVersion: 2, stock: 4, stockReason },
    });
  await assert.rejects(edit(), /reason/);
  await edit("Counted");
  assert.deepEqual(await movements(productId), [
    ["add", 0, 8],
    ["correct", 8, 0],
    ["correct", 0, 4],
  ]);
});

test("catalog edit keeps an existing variant ID and rejects a stale editor", async () => {
  const { productId, variantId } = await product(true, 5);
  const edit = () => require("../src/services/product.services").updateProduct(productId, {
    admin: new ObjectId(),
    productData: {
      expectedVersion: 0,
      hasVariants: true,
      options: [{ name: "Size", values: ["M"] }],
      variants: [{ attributes: [{ name: "Size", value: "M" }], price: 1400, stock: 5 }],
    },
  });
  await edit();
  const saved = await Product.findById(productId);
  assert.equal(String(saved.variants[0]._id), variantId);
  assert.equal(Number(saved.variants[0].price), 1400);
  await assert.rejects(edit(), { statusCode: 409 });
});

test("variant cancellation and unsellable returns record only actual stock changes", async () => {
  const c = await make({ variable: true, qty: 2 });
  await adjust.cancel(c.id, c.user, await selection(c));
  await deliver(c);
  const r = await adjust.request(c.id, c.user, await selection(c));
  await processStep(r, "review");
  await processStep(r, "approve");
  await processStep(r, "receive");
  await processStep(r, "complete", completion(r, 0));
  assert.deepEqual(await movements(c.productId), [
    ["allocation", 5, 3],
    ["cancellation", 3, 4],
  ]);
  assert.equal((await Product.findById(c.productId)).variants[0].stock, 4);
});

test("checkout competes with a manual removal for one unit and holds block corrections", async () => {
  const inventory = require("../src/services/inventory.service");
  const c = await customer(),
    p = await product(false, 1);
  const input = await prepare(c, p);
  const remove = (productId, version) =>
    inventory.adjust(productId, admin, {
      type: "remove",
      quantity: 1,
      version,
      reason: "Damaged",
      key: crypto.randomUUID(),
    });
  const results = await Promise.allSettled([
    remove(p.productId, 0),
    checkout.place(c.user, input),
  ]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal((await Product.findById(p.productId)).stock, 0);
  assert.equal(await Movement.countDocuments({ product: p.productId }), 1);
  assert.equal(
    await Order.countDocuments({ user: c.user }),
    Number(results[1].status === "fulfilled"),
  );
  const held = await make({ method: "ONLINE" });
  const doc = await Product.findById(held.productId);
  await assert.rejects(remove(held.productId, doc.__v), /reserved/);
  assert.deepEqual(await movements(held.productId), [["allocation", 5, 4]]);
});

test("admin order list defaults to newest and enforces fulfillment transitions", async (t) => {
  const api = await ordersApi(t),
    { user } = await customer();
  await User.updateOne({ _id: user }, { role: "admin" });
  const first = await make({ qty: 2 }),
    second = await make();
  await User.updateMany(
    { _id: { $in: [first.user, second.user] } },
    { name: "Fulfillment Sample" },
  );
  const path =
    "/admin/orders?q=Fulfillment&method=COD&payment=unpaid&status=confirmed&size=1";
  const list = async (query) => (await api(path + query, user)).json();
  const newest = await list("");
  assert.equal(newest.total, 2);
  assert.equal(newest.data[0].reference, second.o.reference);
  assert.equal(newest.data[0].customer.name, "Fulfillment Sample");
  assert.equal((await list("&page=2")).data[0].reference, first.o.reference);
  assert.equal(
    (await list("&sort=oldest")).data[0].reference,
    first.o.reference,
  );
  assert.equal((await list("&sort=high")).data[0].total, first.o.total);
  const url = "/admin/orders/" + first.id;
  const details = await (await api(url, user)).json();
  assert.equal(details.next, "shipped");
  assert.equal(details.items[0].quantity, 2);
  const update = (status) => api(url + "/status", user, { status });
  assert.equal((await update("delivered")).status, 409);
  assert.equal((await update("shipped")).status, 200);
  assert.equal((await update("shipped")).status, 409);
  assert.equal((await list("")).total, 1);
});

test("sales reports enforce admin scope and reconcile confirmed units against cancellations and inspected returns", async (t) => {
  const api = await ordersApi(t);
  const c = await make({ qty: 4, variable: true });
  const { user } = await customer();
  const path = "/admin/reports/sales";
  for (const suffix of ["", "/transactions", "/export/pdf", "/export/excel"]) {
    assert.equal((await api(path + suffix)).status, 401);
    assert.equal((await api(path + suffix, user)).status, 403);
  }
  await User.updateOne({ _id: user }, { role: "admin" });
  await adjust.cancel(c.id, c.user, await selection(c, 1));
  await deliver(c);
  const r = await adjust.request(c.id, c.user, await selection(c, 1));
  for (const step of ["review", "approve", "receive"]) await processStep(r, step);
  await processStep(r, "complete", completion(r, 1));
  const query = "?search=" + c.o.reference + "&product=" + c.productId;
  const snapshot = await Order.findById(c.id).lean();
  const res = await api(path + query, user);
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.equal(d.count, 3);
  assert.equal(d.totals.total, 216000);
  assert.equal(d.totals.returns, 1);
  assert.equal(d.totals.cancelled, 1);
  assert.equal(d.totals.quantity, 2);
  assert.equal(d.rows[0].customer, snapshot.address.fullName);
  assert.equal(d.rows[0].address, undefined);
  for (const suffix of ["/transactions", "/export/pdf", "/export/excel"]) {
    const result = await api(path + suffix + query, user);
    assert.equal(result.status, 200);
    await result.arrayBuffer();
  }
  assert.deepEqual(await Order.findById(c.id).lean(), snapshot);
});

test("admin dashboard scopes and validates dates, returns zero-filled empty intervals", async (t) => {
  const api = await ordersApi(t),
    { user } = await customer();
  const path = "/admin/dashboard";
  assert.equal((await api(path)).status, 401);
  assert.equal((await api(path, user)).status, 403);
  await User.updateOne({ _id: user }, { role: "admin" });
  for (const q of [
    "range=invalid",
    "range=custom&from=2001-02-29&to=2001-03-01",
    "range=custom&from=2002-01-01&to=2001-01-01",
    "range=custom&from=2099-01-01&to=2099-01-10",
    "range=7&from=2000-01-01",
  ]) {
    assert.equal((await api(path + "?" + q, user)).status, 400);
  }
  const res = await api(
    path + "?range=custom&from=2001-01-01&to=2001-01-07",
    user,
  );
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.deepEqual(data.metrics, {
    value: 0,
    orders: 0,
    customers: 0,
    included: 0,
    average: null,
  });
  assert.equal(data.series.length, 7);
  assert.ok(data.series.every((p) => p.value === 0));
  assert.deepEqual(data.recent, []);
  assert.deepEqual(data.top, []);
  const { dashboard } = require("../src/services/dashboard.service");
  const now = new Date("2003-06-01T00:00:00+05:30");
  assert.equal((await dashboard({}, now)).series.length, 30);
  assert.equal((await dashboard({ range: "today" }, now)).series.length, 1);
  assert.equal((await dashboard({ range: "90" }, now)).series.length, 13);
  assert.equal(
    (await dashboard({ range: "month" }, now)).period.from,
    "2003-06-01",
  );
});

test("dashboard reports adjusted paise, IST boundaries, variant grouping, current stock and private recent orders", async () => {
  const { dashboard } = require("../src/services/dashboard.service");
  const c = await make({ qty: 4, variable: true });
  await adjust.cancel(c.id, c.user, await selection(c, 1));
  await deliver(c);
  const r = await adjust.request(c.id, c.user, await selection(c, 1));
  await processStep(r, "review");
  await processStep(r, "approve");
  await processStep(r, "receive");
  await processStep(r, "complete", completion(r, 1));
  const d = await make();
  await adjust.cancel(d.id, d.user, await selection(d));
  const when = new Date("2005-05-01T18:30:00.000Z");
  await User.collection.updateOne(
    { _id: c.user },
    { $set: { createdAt: when } },
  );
  await Order.collection.updateOne(
    { _id: c.id },
    { $set: { createdAt: when } },
  );
  await Order.collection.updateOne(
    { _id: d.id },
    { $set: { createdAt: new Date(+when + 1000) } },
  );
  const query = { range: "custom", from: "2005-05-01", to: "2005-05-03" };
  const a = await dashboard(query);
  assert.deepEqual(a.metrics, {
    orders: 2,
    customers: 1,
    included: 1,
    value: 216000,
    average: 216000,
  });
  assert.deepEqual(
    a.series.map((s) => s.value),
    [0, 216000, 0],
  );
  assert.equal(a.recent[0].reference, d.o.reference);
  assert.equal(a.recent[1].originalPaise, 432000);
  assert.equal(a.recent[1].customer, "Test");
  assert.equal(a.recent[1].email, undefined);
  assert.equal(a.statuses.cancelled, 1);
  assert.equal(a.top[0].units, 2);
  assert.deepEqual(a.categories, [{ name: "Test", units: 2 }]);
  const stock = await require("../src/services/inventory.service").list({
    page: 1,
    size: 1,
  });
  assert.deepEqual(a.current.stock, stock.summary);
  const items = (await Order.findById(c.id)).items;
  const line = items[0];
  items.push({
    ...line,
    variantId: new ObjectId(),
    quantity: 1,
    units: [line.units.pop()],
  });
  line.quantity--;
  await Order.collection.updateOne({ _id: c.id }, { $set: { items } });
  await Product.updateOne({ _id: c.productId }, { isDeleted: true });
  const b = await dashboard(query);
  assert.equal(b.top.length, 1);
  assert.equal(b.top[0].units, 2);
  assert.equal(b.top[0].available, false);
  assert.equal(b.categories[0].name, "Category unavailable");
});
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
