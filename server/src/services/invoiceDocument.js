const PDFDocument = require("pdfkit");
const { paise } = require("../utils/order");
const date = (d) =>
  new Date(d).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
const methods = {
  COD: "Cash on Delivery",
  ONLINE: "Online Payment",
  WALLET: "Wallet",
};
const ink = "#171719",
  grey = "#535359",
  paper = "#f4f4f5";
const clean = (v) =>
  String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
function fontFor(s, bold) {
  if (/[\u0900-\u097f₹]/.test(s)) return "indic";
  return bold ? "Helvetica-Bold" : "Helvetica";
}
const runs = (s) =>
  String(s).match(/[\u0900-\u097f₹]+|[^\u0900-\u097f₹]+/gu) || [];

module.exports = function invoiceDocument(order, number) {
  const pdf = new PDFDocument({
    size: "A4",
    margin: 0,
    info: { Title: number, Author: "KIWO MEN" },
  });
  pdf.registerFont(
    "indic",
    require.resolve("@fontsource/noto-sans/files/noto-sans-devanagari-400-normal.woff"),
  );
  const chunks = [];
  const result = new Promise((resolve, reject) => {
    pdf
      .on("data", (chunk) => chunks.push(chunk))
      .on("end", () => resolve(Buffer.concat(chunks)))
      .on("error", reject);
  });
  const left = 40,
    width = 515,
    bottom = 764;
  let y = 0,
    page = 0;
  function text(
    s,
    x,
    top,
    w,
    size = 10,
    bold = false,
    color = ink,
    align = "left",
  ) {
    // Fontsource subsets cover different scripts. Keep Latin digits and
    // punctuation in the body font even when a name includes Devanagari.
    const parts = runs(s);
    for (const part of parts) {
      const font = fontFor(part, bold);
      pdf.font(font).fontSize(size).fillColor(color);
      if (parts.length === 1) {
        pdf.text(part, x, top, { width: w, lineGap: 2, align });
      } else {
        pdf.text(part, x, top - (font === "indic" ? size * 0.3 : 0), {
          lineBreak: false,
        });
        x += pdf.widthOfString(part);
      }
    }
  }
  function rule(top) {
    pdf.rect(left, top, width, 0.6).fill("#d6d6da");
  }
  function amount(value, right, top, size = 10, bold = false, color = ink) {
    const valueText = (Math.abs(value) / 100).toFixed(2);
    // Leave a gap even between adjacent large amounts.
    size = Math.min(
      size,
      46 /
        pdf
          .font(bold ? "Helvetica-Bold" : "Helvetica")
          .fontSize(1)
          .widthOfString(valueText),
    );
    const w = pdf
      .font(bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(size)
      .widthOfString(valueText);
    text("₹", right - w - 9, top - size * 0.3, 10, size, false, color);
    if (value < 0) text("-", right - w - 14, top, 6, size, bold, color);
    text(valueText, right - w - 1, top, w + 2, size, bold, color);
  }
  function nextPage() {
    if (page++) pdf.addPage();
    text("KIWO MEN", left, 35, 270, 20, true);
    text("INVOICE", 325, 35, 230, 15, true, ink, "right");
    text(number, 290, 55, 265, 9, false, grey, "right");
    rule(75);
    text(
      "TEST MODE     /     Simulated payments and wallet credit. No real money moves.",
      left,
      87,
      width,
      9,
      true,
    );
    rule(789);
    text("KIWO MEN    /    " + order.reference, left, 802, 405, 8, true, grey);
    text("Page " + page, 460, 802, 95, 8, true, grey, "right");
    y = 119;
  }
  const fit = (h) => {
    if (y + h > bottom) nextPage();
  };
  function heading(label, x, top) {
    text(label, x, top, 215, 9, true, grey);
  }
  // Measure actual glyph widths, including unbroken names and long variant values.
  function wrap(value, w, size, bold = false) {
    const lines = [];
    let line = "";
    for (const word of clean(value).split(" ")) {
      const fits = (s) =>
        runs(s).reduce(
          (width, part) =>
            width +
            pdf.font(fontFor(part, bold)).fontSize(size).widthOfString(part),
          0,
        ) <=
        w - 3;
      if (line && !fits(line + " " + word)) {
        lines.push(line);
        line = "";
      }
      if (line) line += " ";
      for (const char of word) {
        if (line && !fits(line + char)) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    if (line) lines.push(line);
    return lines;
  }
  nextPage();
  const a = order.address;
  heading("DELIVER TO", left, y);
  heading("ORDER DETAILS", 320, y);
  const start = y + 19;
  y = start;
  for (const [value, bold] of [
    [a.fullName, true],
    [a.addressLine1],
    [a.addressLine2],
    [[a.city, a.state, a.postalCode].filter(Boolean).join(", ")],
    [a.country],
    [a.phone],
  ]) {
    for (const line of wrap(value, 248, 10, bold)) {
      text(line, left, y, 248, 10, bold);
      y += 16;
    }
  }
  const info = [
    ["Order", order.reference],
    ["Order date", date(order.createdAt)],
    ["Invoice date", date(order.paidAt || order.deliveredAt)],
    [
      "Payment status",
      (order.paymentState || "Unavailable").replaceAll("_", " "),
    ],
  ];
  info.forEach(([k, v], i) => {
    text(k, 320, start + 18 * i, 90, 9, false, grey);
    text(v, 408, start + 18 * i, 147, 9, true, ink, "right");
  });
  y = Math.max(y, start + 72) + 21;
  const columns = [
    ["PRODUCT / VARIANT", 50, 190],
    ["QTY", 242, 30],
    ["UNIT PRICE", 275, 74],
    ["DISCOUNT", 350, 63],
    ["COUPON", 416, 54],
    ["LINE TOTAL", 472, 73],
  ];
  function tableHead() {
    pdf.rect(left, y, width, 28).fill(ink);
    columns.forEach(([label, x, w], i) =>
      text(label, x, y + 10, w, 8, true, "white", i ? "right" : "left"),
    );
    y += 28;
  }
  for (const [i, item] of order.items.entries()) {
    const variants = (item.attributes || [])
      .map((v) => v.name + ": " + v.value)
      .join(" / ");
    const state = [
      item.cancelled && item.cancelled + " cancelled",
      item.returned && item.returned + " returned",
    ]
      .filter(Boolean)
      .join("   /   ");
    const lines = [
      ...wrap(item.name, 186, 10, true).map((s) => [s, true]),
      ...wrap(variants, 186, 9).map((s) => [s, false]),
      ...wrap(state, 186, 9).map((s) => [s, false]),
    ];
    let first = true;
    while (lines.length) {
      // Keep the final line and payment summary together when they fit.
      const last = i === order.items.length - 1;
      const needed = 16 + lines.length * 15 + (last ? 176 : 0);
      const initial = !i && first;
      const fresh =
        y + (initial ? 28 : 0) + Math.min(needed, bottom - 147) > bottom;
      if (fresh) nextPage();
      if (fresh || initial) tableHead();
      const part = lines.splice(0, Math.floor((bottom - y - 16) / 15));
      const height = 16 + part.length * 15;
      if (i % 2) pdf.rect(left, y, width, height).fill(paper);
      part.forEach(([s, b], j) =>
        text(s, 50, y + 10 + j * 15, 188, b ? 10 : 9, b, b ? ink : grey),
      );
      if (first) {
        text(item.quantity, 242, y + 10, 30, 9, false, ink, "right");
        amount(paise(item.originalPrice), 349, y + 10, 9);
        if (item.discountAmount)
          amount(paise(item.discountAmount), 413, y + 10, 9);
        if (item.couponPaise) amount(item.couponPaise, 470, y + 10, 9);
        amount(paise(item.itemTotal), 545, y + 10, 9, true);
        first = false;
      }
      y += height;
      rule(y);
    }
  }
  fit(30);
  text(
    "Original quantities and line totals before allocated coupons. Adjustments are listed separately when applicable.",
    left,
    y + 9,
    width,
    8,
    false,
    grey,
  );
  y += 28;
  const summary = [["Merchandise subtotal", paise(order.subtotal)]];
  if (order.totalDiscount)
    summary.push(["Product discounts", -paise(order.totalDiscount)]);
  if (order.couponDiscount)
    summary.push(["Coupon discount", -paise(order.couponDiscount)]);
  summary.push(["Shipping", order.shipping ? paise(order.shipping) : "Free"]);
  const pay = [];
  const other = order.paidPaise - order.redeemed;
  const method =
    order.redeemed && other
      ? "Mixed Payment"
      : order.redeemed
        ? "Wallet"
        : methods[order.method];
  if (order.redeemed) pay.push(["Wallet", order.redeemed]);
  if (other > 0) pay.push([methods[order.method], other]);
  pay.push(["Total paid", order.paidPaise]);
  if (order.outstanding) pay.push(["Outstanding", order.outstanding]);
  fit(Math.max(58 + 20 * pay.length, 55 + 20 * summary.length));
  const pair = (label, value, x, top, w, bold = false) => {
    text(label, x, top, w - 82, 10, bold);
    if (typeof value === "string")
      text(value, x + w - 80, top, 80, 10, bold, ink, "right");
    else amount(value, x + w, top, 10, bold);
  };
  heading("PAYMENT", left, y);
  text(method, left, y + 18, 220, 11, true);
  pay.forEach(([k, v], i) =>
    pair(k, v, left, y + 40 + i * 20, 218, k === "Total paid"),
  );
  summary.forEach(([k, v], i) => pair(k, v, 300, y + i * 20, 245));
  const totalTop = y + summary.length * 20;
  pdf.rect(290, totalTop, 265, 35).fill(ink);
  text("Original order total", 300, totalTop + 11, 145, 11, true, "white");
  amount(paise(order.total), 545, totalTop + 11, 11, true, "white");
  y = Math.max(totalTop + 56, y + 60 + pay.length * 20);
  const changes = [
    ...order.cancellations.map((c) => ["Cancellation", c.at, c.amount]),
    ...order.requests
      .filter((r) => r.status === "completed")
      .map((r) => ["Completed return", r.completedAt, r.credit]),
  ];
  if (order.refunded)
    changes.push([
      "Refunded to wallet (settlement of adjustments)",
      null,
      order.refunded,
    ]);
  function adjustmentHead() {
    rule(y);
    heading("SUBSEQUENT ADJUSTMENTS", left, y + 13);
    y += 36;
  }
  if (changes.length) {
    fit(60);
    adjustmentHead();
  }
  for (const [label, at, value] of changes) {
    if (y + 22 > bottom) {
      nextPage();
      adjustmentHead();
    }
    pair(label + (at ? "   /   " + date(at) : ""), value, left, y, width);
    y += 22;
  }
  pdf.end();
  return result;
};
