const test = require("node:test");
const assert = require("node:assert/strict");
const { validate } = require("../src/validators/sales.validator");
const { calculate, paginate } = require("../src/services/sales.service");
const { xlsx, pdf } = require("../src/services/salesExport.service");
const { allocate } = require("../src/utils/order");
const now = new Date("2026-03-10T00:00:00Z");
const id = "a".repeat(24),
  cat = "b".repeat(24);
function fixture(index = 1) {
  const o = {
    _id: index,
    key: "key",
    reference: "KIWO-" + String(index).padStart(12, "0"),
    method: "COD",
    paymentState: "unpaid",
    status: "confirmed",
    code: "SAVE",
    address: { fullName: "=2+2" },
    history: [{ to: "confirmed", at: "2026-02-28T18:30:00Z" }],
    payment: { walletPaise: 0 },
    paidPaise: 0,
    outstanding: 32999,
    total: 329.99,
    shipping: 80,
    couponDiscount: 10.01,
    items: [
      {
        _id: "one",
        name: "Oxford shirt",
        productId: id,
        categoryId: cat,
        categoryName: "Shirts",
        catalog: { category: id },
        originalPrice: 120,
        itemTotal: 200,
        quantity: 2,
      },
      {
        _id: "two",
        name: "Linen trousers",
        productId: cat,
        categoryId: id,
        categoryName: "Trousers",
        originalPrice: 60,
        itemTotal: 60,
        quantity: 1,
      },
    ],
  };
  allocate(o);
  return o;
}
function run(data, q = {}) {
  const options = validate({ range: "month", ...q }, now);
  return calculate(data, options.current, options);
}
test("presets, comparisons, invalid query and IST boundary", () => {
  for (const [range, from, to] of [
    ["today", "2026-03-10"],
    ["yesterday", "2026-03-09", "2026-03-09"],
    ["7", "2026-03-04"],
    ["30", "2026-02-09"],
    ["month", "2026-03-01"],
    ["lastMonth", "2026-02-01", "2026-02-28"],
    ["year", "2026-01-01"],
    ["lastYear", "2025-01-01", "2025-12-31"],
  ]) {
    const { current } = validate({ range }, now);
    assert.equal(current.from, from);
    assert.equal(current.to, to || "2026-03-10");
  }
  assert.equal(
    validate({ range: "month", compare: "previous" }, now).previous.from,
    "2026-02-19",
  );
  assert.equal(
    validate({ range: "month", compare: "year" }, now).previous.from,
    "2025-03-01",
  );
  for (const q of [
    { page: "0" },
    { limit: "101" },
    { product: "bad" },
    { category: "$ne" },
    { method: "UPI" },
    { unknown: "x" },
    { range: "custom" },
    { range: "custom", from: "2026-02-29", to: "2026-03-01" },
    { range: "custom", from: "2024-01-01", to: "2026-01-01" },
  ])
    assert.throws(() => validate(q, now));
  const o = fixture();
  assert.equal(run([o]).totals.orders, 1);
  o.history[0].at = "2026-02-28T18:29:59.999Z";
  assert.equal(run([o]).totals.orders, 0);
});
test("snapshot allocation, combined filters, historical category, payment contributions and exclusions", () => {
  const o = fixture();
  assert.deepEqual(run([o]).totals, {
    gross: 30000,
    discount: 4000,
    coupon: 1001,
    cancel: 0,
    returned: 0,
    net: 24999,
    shipping: 8000,
    total: 32999,
    quantity: 3,
    orders: 1,
    cancelled: 0,
    returns: 0,
    average: 24999,
  });
  assert.equal(run([o]).rows[0].payment, "unpaid");
  o.paidPaise = o.payment.walletPaise = 1000;
  o.outstanding -= 1000;
  const d = run([o], {
    product: id,
    category: cat,
    method: "MIXED",
    coupon: "yes",
    code: "save",
    status: "confirmed",
    search: "kiwo",
  });
  assert.equal(d.totals.total, 20000 - o.items[0].couponPaise);
  assert.equal(d.categories[0].name, "Shirts");
  assert.equal(d.totals.shipping, 0);
  assert.equal(run([o], { coupon: "no" }).rows.length, 0);
  o.paymentState = "paid";
  o.paidPaise = 32999;
  o.outstanding = 0;
  assert.equal(run([o]).rows[0].payment, "paid");
  o.payment.walletPaise = 32999;
  o.method = "WALLET";
  assert.equal(run([o]).rows[0].method, "WALLET");
  assert.equal(run([{ ...o, key: null }]).unavailable, 1);
  for (const status of ["pending", "expired", "review"])
    assert.equal(run([{ ...o, status }]).rows.length, 0);
});
test("partial and full cancellation reversals, shipping, duplicate units and later inspected returns", () => {
  for (const type of ["returned", "cancelled"]) {
    const o = fixture();
    const parts = o.items.map((l) => ({
      line: l._id,
      units: l.units.map((u, i) => {
        u.state = type;
        return i;
      }),
    }));
    const at = "2026-03-05T12:00:00Z";
    const credit = 20000 - o.items[0].couponPaise;
    if (type === "returned") {
      o.returns = [
        { status: "completed", completedAt: at, items: [parts[0]], credit },
        {
          status: "completed",
          completedAt: at,
          items: [parts[1]],
          credit: 24999 - credit,
        },
      ];
      o.returns.push(o.returns[0]);
    } else {
      o.cancellations = [
        { at, items: [parts[0]], amount: credit },
        { at, items: [parts[1]], full: true, amount: 32999 - credit },
      ];
      o.cancellations.push(o.cancellations[0]);
    }
    const d = run([o]);
    assert.equal(d.totals.total, type === "returned" ? 8000 : 0);
    assert.equal(d.rows.length, 3);
    const later = run([o], {
      range: "custom",
      from: "2026-03-05",
      to: "2026-03-05",
      category: cat,
    });
    assert.equal(later.totals.total, -credit);
    assert.equal(later.totals.orders, 0);
    assert.equal(later.totals.average, null);
  }
});
test("pending reductions never reverse unrecognized sales and failed payments are excluded", () => {
  const o = fixture();
  o.method = "ONLINE";
  o.history.unshift({ to: "pending", at: "2026-02-26T10:00:00Z" });
  const line = o.items[0];
  line.displayPrice = 100;
  line.units[0].state = "cancelled";
  const amount = line.units[0].net;
  o.cancellations = [
    {
      at: "2026-02-27T10:00:00Z",
      amount,
      items: [{ line: "one", units: [0] }],
    },
  ];
  o.paidPaise = 32999 - amount;
  o.outstanding = 0;
  o.paymentState = "paid";
  const d = run([o]);
  assert.equal(d.totals.quantity, 2);
  assert.equal(d.totals.total, 32999 - amount);
  assert.equal(d.totals.cancel, 0);
  assert.equal(run([o], { range: "lastMonth" }).rows.length, 0);
  o.payment.status = "failed";
  assert.equal(run([o]).rows.length, 0);
});
test("complete paginated PDF and typed XLSX match sales and neutralize formula text", async () => {
  const orders = Array.from({ length: 48 }, (_, i) => {
    const o = fixture(i);
    o.history[0].at = new Date(Date.UTC(2026, 2, 1 + (i % 9)));
    if (i % 3 === 0) {
      o.method = "ONLINE";
      o.paymentState = "paid";
      o.paidPaise = 32999;
      o.outstanding = 0;
    }
    if (i) o.address.fullName = "Demo Customer " + i;
    if (i % 12 === 0) {
      o.method = "WALLET";
      o.payment.walletPaise = 32999;
    } else if (i % 4 === 0) {
      o.payment.walletPaise = o.paidPaise = 1000;
      o.outstanding -= 1000;
      o.paymentState = "partial";
    }
    if (i >= 20 && i % 5 === 0) {
      const line = o.items[0];
      const unit = line.units[0];
      const items = [{ line: "one", units: [0] }];
      const at = new Date(+o.history[0].at + 86400000);
      if (o.paidPaise === 32999) {
        unit.state = "returned";
        o.status = "delivered";
        o.paymentState = "partially_refunded";
        o.returns = [
          { status: "completed", completedAt: at, items, credit: unit.net },
        ];
      } else {
        unit.state = "cancelled";
        o.outstanding -= unit.net;
        o.cancellations = [{ at, items, amount: unit.net }];
      }
    }
    return o;
  });
  const q = validate(
    {
      range: "month",
      page: "2",
      limit: "10",
      sort: "reference",
      direction: "asc",
    },
    now,
  ).q;
  const d = run(orders, {
    page: "2",
    limit: "10",
    sort: "reference",
    direction: "asc",
  });
  assert.equal(paginate(d, q).rows[0].id, "10");
  const bytes = await xlsx(d, q);
  const book = new (require("exceljs").Workbook)();
  await book.xlsx.load(bytes);
  assert.equal(book.worksheets.length, 7);
  const s = book.worksheets[1];
  assert.equal(s.rowCount, d.rows.length + 4);
  assert.equal(s.getCell("D4").value, "=2+2");
  assert.equal(s.getCell("D4").formula, undefined);
  assert.ok(s.getCell("B4").value instanceof Date);
  assert.equal(s.getCell("M" + s.rowCount).value, d.totals.total / 100);
  const file = await pdf(d, q);
  assert.ok(file.toString("latin1").match(/\/Type \/Page\b/g).length >= 4);
  if (process.env.KIWO_SAMPLE_DIR) {
    const fs = require("node:fs"),
      path = require("node:path");
    for (const [name, value] of Object.entries({
      "sales.pdf": file,
      "sales.xlsx": bytes,
      "sales.json": JSON.stringify(paginate(d, q)),
    }))
      fs.writeFileSync(path.join(process.env.KIWO_SAMPLE_DIR, name), value);
  }
});
