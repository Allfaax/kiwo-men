const PDFDocument = require("pdfkit");
const { details } = require("./orders.service");
const { fail } = require("../config/checkout");
const money = (n) => "INR " + n.toFixed(2);
const date = (d) =>
  new Date(d).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });

async function invoice(id, user) {
  const order = await details(id, user);
  if (!order.invoice)
    fail("An invoice requires verified payment or delivery.", 403);
  const number = "INV-" + order.reference.replace(/[^A-Za-z0-9-]/g, "");
  const pdf = new PDFDocument({
    size: "A4",
    margin: 48,
    info: { Title: number },
  });
  const chunks = [];
  pdf.on("data", (c) => chunks.push(c));
  const result = new Promise((resolve, reject) => {
    pdf.on("end", () => resolve({ number, buffer: Buffer.concat(chunks) }));
    pdf.on("error", reject);
  });
  const line = (text, size = 11, bold = false) =>
    pdf
      .font(bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(size)
      .text(String(text), { lineGap: 4 })
      .moveDown(0.35);
  const space = (h) => {
    if (pdf.y + h > pdf.page.height - 55) pdf.addPage();
  };
  line("KIWO MEN", 24, true);
  line("INVOICE   /   " + number, 14, true);
  line(
    "Order " +
      order.reference +
      "     |     Invoice date " +
      date(order.paidAt || order.deliveredAt),
  );
  const a = order.address;
  line("DELIVER TO", 10, true);
  line(
    [
      a.fullName,
      a.addressLine1,
      a.addressLine2,
      a.city,
      a.state,
      a.postalCode,
      a.country,
      a.phone,
    ]
      .filter(Boolean)
      .join(", "),
  );
  line("ITEMS", 12, true);
  for (const i of order.items) {
    space(105);
    line(
      i.name +
        "  " +
        (i.attributes || []).map((v) => v.name + " " + v.value).join(" / "),
      12,
      true,
    );
    line(
      i.quantity +
        " x " +
        money(i.originalPrice) +
        "   |   Discount " +
        money(i.discountAmount) +
        "   |   Line total " +
        money(i.itemTotal),
    );
    line("Allocated coupon " + money(i.couponPaise / 100), 10);
  }
  space(215);
  line(
    "Subtotal " +
      money(order.subtotal) +
      "     Product discounts " +
      money(order.totalDiscount),
  );
  line(
    "Coupon " +
      money(order.couponDiscount) +
      "     Shipping " +
      money(order.shipping),
  );
  line("Original total   " + money(order.total), 16, true);
  line("Payment   " + order.method + " / " + order.paymentState);
  line("Subsequent adjustments", 11, true);
  line(
    "Cancelled value " +
      money(order.cancellations.reduce((n, c) => n + c.amount, 0) / 100) +
      "     Store credit issued " +
      money(order.refunded / 100),
  );
  pdf.end();
  return result;
}
module.exports = invoice;
