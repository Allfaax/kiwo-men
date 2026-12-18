const test = require("node:test");
const assert = require("node:assert/strict");
const render = require("../src/services/invoiceDocument");
const at = new Date("2026-03-10T04:00:00Z");
function fixture(count) {
  const items = Array.from({ length: count }, (_, i) => ({
    name:
      i === 1
        ? "Tailored cotton shirt with a textured finish and extended collar, limited collection in a lightweight linen blend with a contrast placket and single cuffs"
        : "Oxford shirt " + (i + 1),
    attributes: [
      { name: "Size", value: "M" },
      { name: "Colour", value: "Slate" },
    ],
    quantity: 1,
    originalPrice: 1200,
    discountAmount: 200,
    couponPaise: 5000,
    itemTotal: 1000,
  }));
  const total = count * 950 + (count === 1 ? 80 : 0);
  return {
    reference: "KIWO-DEMO00000001",
    createdAt: at,
    paidAt: at,
    paymentState: "paid",
    method: "ONLINE",
    address: {
      fullName: "Demo Customer",
      addressLine1: "Sample Avenue 12",
      city: "Kochi",
      state: "Kerala",
      postalCode: "682001",
      country: "India",
      phone: "0000000000",
    },
    items,
    subtotal: 1200 * count,
    totalDiscount: 200 * count,
    couponDiscount: 50 * count,
    shipping: count === 1 ? 80 : 0,
    total,
    paidPaise: total * 100,
    redeemed: 10000,
    outstanding: 0,
    cancellations: [],
    requests: [],
    refunded: 0,
  };
}
for (const [name, count] of [
  ["single", 1],
  ["adjustments", 3],
  ["cancelled", 1],
  ["multipage", 45],
]) {
  test("invoice PDF " + name, async () => {
    const o = fixture(count);
    if (name === "cancelled") {
      o.method = "WALLET";
      o.redeemed = o.paidPaise;
    }
    if (name === "single") o.address.addressLine2 = "सागर भवन 12";
    if (name === "multipage") o.method = "COD";
    if (name === "multipage") {
      o.address.fullName =
        "A long customer name for the delivery address example";
      o.address.addressLine1 = "Block A, Sample Street, Near the park, ".repeat(
        5,
      );
      o.address.addressLine2 = "Sample Landmark ".repeat(12);
    }
    if (name === "cancelled" || name === "adjustments") {
      o.items[0].cancelled = 1;
      o.cancellations.push({ at, amount: count === 1 ? 103000 : 95000 });
      o.paymentState = count === 1 ? "refunded" : "partially_refunded";
      o.refunded = o.cancellations[0].amount;
      if (count > 1) {
        o.items[1].returned = 1;
        o.requests.push(
          { status: "completed", completedAt: at, credit: 95000 },
          { status: "requested", credit: 333 },
        );
        o.refunded += 95000;
      }
    }
    const original = structuredClone(o);
    const file = await render(o, "INV-" + o.reference);
    assert.deepEqual(o, original);
    const raw = file.toString("latin1");
    const pages = raw.match(/\/Type \/Page\b/g).length;
    assert.ok(count === 45 ? pages > 2 : pages === 1);
    const runs = [];
    for (const match of raw.matchAll(/\nstream\n([\s\S]*?)\nendstream/g)) {
      const content = require("node:zlib")
        .inflateSync(Buffer.from(match[1], "latin1"))
        .toString("latin1");
      if (!content.includes("BT")) continue;
      for (const [, hex] of content.matchAll(/<([a-f\d]+)>/gi))
        runs.push(Buffer.from(hex, "hex").toString("latin1"));
    }
    const text = runs.join("");
    for (const expected of [
      "TEST MODE",
      name === "cancelled" ? "Wallet" : "Mixed Payment",
      "Size: M",
      (o.redeemed / 100).toFixed(2),
      o.total.toFixed(2),
      ...(o.paidPaise > o.redeemed
        ? [((o.paidPaise - o.redeemed) / 100).toFixed(2)]
        : []),
      count === 1 ? "80.00" : "Free",
    ])
      assert.ok(text.includes(expected), expected);
    assert.equal(text.split("PRODUCT / VARIANT").length - 1, pages);
    if (name === "adjustments") {
      assert.match(text, /Completed return/);
      assert.match(text, /1900\.00/);
      assert.doesNotMatch(text, /3\.33/);
    }
    if (process.env.KIWO_INVOICE_DIR)
      require("node:fs").writeFileSync(
        require("node:path").join(process.env.KIWO_INVOICE_DIR, name + ".pdf"),
        file,
      );
  });
}
