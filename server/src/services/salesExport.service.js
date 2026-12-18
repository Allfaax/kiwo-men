const names = {
  gross: "Gross merchandise",
  discount: "Product discounts",
  coupon: "Coupon discounts",
  cancel: "Cancellations",
  returned: "Returns",
  net: "Net merchandise",
  shipping: "Shipping retained",
  total: "Total sales",
  quantity: "Net units",
  orders: "Orders",
  average: "Average order value",
  cancelled: "Orders with cancellations",
  returns: "Completed returns",
  date: "Date (IST)",
  type: "Event",
  reference: "Order",
  customer: "Customer",
  method: "Method",
  payment: "Payment state",
  status: "Order status",
  name: "Name",
};
const money = [
  "gross",
  "discount",
  "coupon",
  "cancel",
  "returned",
  "net",
  "shipping",
  "total",
  "average",
];
const amounts = ["quantity", ...money.slice(0, -1)];
const details = [
  "reference",
  "date",
  "type",
  "customer",
  ...amounts,
  "method",
  "payment",
  "status",
];
const range = (p) => p.from + " to " + p.to;
function description(d, q) {
  const filters = Object.entries(q)
    .filter(
      ([k]) => !["from", "to", "page", "limit", "range", "compare"].includes(k),
    )
    .map(([k, v]) => k + " = " + v);
  return [
    range(d.period) + " IST",
    ...filters,
    d.comparison && "Comparison " + range(d.comparison.period),
    d.scoped && "Shipping excluded",
    d.fallback && "Catalog category fallback",
    d.unavailable + " unavailable orders",
  ]
    .filter(Boolean)
    .join("   |   ");
}
const currency = '"₹"#,##0.00;[Red]-"₹"#,##0.00;"₹"0.00';
const ist = (date) =>
  new Date(
    Date.parse(date.length === 7 ? date + "-01" : date) +
      (date.includes("T") ? 19800000 : 0),
  );
async function xlsx(d, q) {
  const Excel = require("exceljs");
  const book = new Excel.Workbook();
  function sheet(title, keys, rows, summary = false) {
    const s = book.addWorksheet(title, {
      views: [{ state: "frozen", ySplit: 3 }],
    });
    s.columns = keys.map((k) => ({
      width: summary
        ? 32
        : k === "name"
          ? 45
          : ["reference", "date", "customer"].includes(k)
            ? 27
            : 21,
    }));
    function paint(row, bg, fg, bold = false) {
      row.height = 23;
      row.eachCell({ includeEmpty: true }, (c) => {
        c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF" + bg },
        };
        c.font = {
          name: "Calibri",
          size: 11,
          bold,
          color: { argb: "FF" + fg },
        };
        c.alignment = { vertical: "middle", wrapText: true };
        c.border = { bottom: { style: "thin", color: { argb: "FFDDDDDD" } } };
      });
    }
    for (const [i, label] of [
      "KIWO MEN    /    " + title,
      description(d, q),
    ].entries()) {
      const r = s.addRow([label]);
      s.mergeCells(r.number, 1, r.number, keys.length);
      paint(r, "101012", "FFFFFF", !i);
      r.height = i ? Math.ceil(label.length / 75 + 1) * 17 : 32;
    }
    paint(s.addRow(keys.map((k) => names[k] || k)), "343438", "FFFFFF", true);
    const totals = {};
    rows.forEach((item, i) => {
      const row = s.addRow(
        keys.map((k) => {
          const v = item[k];
          if (v == null) return "Unavailable";
          if (k === "date") return ist(v);
          if (typeof v === "number") {
            totals[k] = (totals[k] || 0) + v;
            return money.includes(summary ? item.metric : k) ? v / 100 : v;
          }
          return String(v);
        }),
      );
      paint(row, i % 2 ? "F2F3F5" : "FFFFFF", "18181A");
      row.height = Math.max(
        23,
        ...keys.map(
          (k, j) =>
            Math.ceil(
              String(item[k] ?? "").length / (s.getColumn(j + 1).width - 4),
            ) * 17,
        ),
      );
      keys.forEach((k, j) => {
        const cell = row.getCell(j + 1);
        if (k === "date")
          cell.numFmt =
            title === "Periodic Sales" ? "yyyy-mm-dd" : "yyyy-mm-dd hh:mm:ss";
        if (
          money.includes(summary ? item.metric : k) &&
          typeof cell.value === "number"
        )
          cell.numFmt = currency;
      });
    });
    s.autoFilter = {
      from: { row: 3, column: 1 },
      to: { row: s.rowCount, column: keys.length },
    };
    if (!summary) {
      const total = s.addRow(
        keys.map((k, i) =>
          !i
            ? "Total"
            : money.includes(k)
              ? (totals[k] || 0) / 100
              : (totals[k] ?? (["quantity", "orders"].includes(k) ? 0 : "")),
        ),
      );
      paint(total, "222225", "FFFFFF", true);
      keys.forEach((k, j) => {
        if (money.includes(k)) total.getCell(j + 1).numFmt = currency;
      });
    }
  }
  sheet(
    "Sales Summary",
    ["Metric", "Selected", ...(d.comparison ? ["Comparison"] : [])],
    Object.keys(d.totals).map((k) => ({
      Metric: names[k],
      metric: k,
      Selected: d.totals[k],
      Comparison: d.comparison?.totals[k],
    })),
    true,
  );
  sheet("Sales Transactions", details, d.rows);
  sheet("Periodic Sales", ["date", "orders", ...amounts], d.trend);
  for (const [title, rows] of [
    ["Product Performance", d.products],
    ["Category Performance", d.categories],
    ["Payment Breakdown", d.methods],
  ])
    sheet(title, ["name", ...amounts], rows);
  sheet(
    "Cancellations and Returns",
    details,
    d.rows.filter((r) => r.type !== "Sale"),
  );
  return book.xlsx.writeBuffer();
}
async function pdf(d, q) {
  const PDF = require("pdfkit");
  const doc = new PDF({ size: "A4", layout: "landscape", margin: 0 });
  const chunks = [];
  const result = new Promise((resolve, reject) => {
    doc
      .on("data", (x) => chunks.push(x))
      .on("end", () => resolve(Buffer.concat(chunks)))
      .on("error", reject);
  });
  for (const [name, subset, weight] of [
    ["body", "latin", 400],
    ["bold", "latin", 700],
    ["in", "devanagari", 400],
  ]) {
    doc.registerFont(
      name,
      require.resolve(
        "@fontsource/noto-sans/files/noto-sans-" +
          subset +
          "-" +
          weight +
          "-normal.woff",
      ),
    );
  }
  const num = (v) => (v == null ? "N/A" : (v / 100).toFixed(2));
  function write(
    s,
    x,
    y,
    width,
    size = 9,
    bold = false,
    color = "#18181a",
    align = "left",
  ) {
    doc
      .font(/[\u0900-\u097f₹]/.test(s) ? "in" : bold ? "bold" : "body")
      .fontSize(size)
      .fillColor(color)
      .text(String(s), x, y, { width, align });
  }
  let n = 0;
  function page() {
    if (n++) doc.addPage();
    write("KIWO MEN", 32, 22, 200, 16, true);
    write(
      "SALES REPORT    /    " + range(d.period) + " IST",
      330,
      26,
      478,
      10,
      true,
      "#333333",
      "right",
    );
    doc.rect(32, 54, 776, 1).fill("#222222");
    write(
      "Generated " +
        new Date().toLocaleString("en-GB", { timeZone: "Asia/Kolkata" }) +
        " IST    /    All amounts in INR",
      32,
      564,
      620,
      8,
    );
    write("Page " + n, 702, 564, 106, 8, true, "#333333", "right");
  }
  page();
  write(description(d, q), 32, 65, 776, 8);
  write("Sales summary", 32, 110, 280, 13, true);
  write("₹", 164, 110, 24, 13);
  Object.entries(d.totals).forEach(([k, v], i) => {
    const y = 148 + i * 26;
    if (i % 2 === 0) doc.rect(32, y - 4, 340, 24).fill("#f2f2f4");
    write(names[k], 40, y, 180, 9, k === "total");
    write(
      money.includes(k) ? num(v) : v,
      220,
      y,
      142,
      9,
      true,
      "#222222",
      "right",
    );
  });
  write("Total sales by " + d.interval, 410, 110, 380, 13, true);
  const values = d.trend.map((b) => b.total),
    high = Math.max(0, ...values),
    low = Math.min(0, ...values);
  const y = (v) => 180 + (200 * (high - v)) / (high - low || 1);
  write(num(high), 410, 155, 200);
  write(num(low), 410, 387, 200);
  doc.rect(410, y(0), 394, 1).fill("#999999");
  values.forEach((v, i) => {
    const w = 394 / values.length;
    if (v)
      doc
        .rect(
          410 + i * w + 1,
          Math.min(y(0), y(v)),
          Math.min(48, w - 2),
          Math.abs(y(v) - y(0)),
        )
        .fill(v < 0 ? "#964648" : "#222225");
  });
  write(d.period.from, 410, 412, 120);
  write(d.period.to, 680, 412, 124, 9, false, "#222222", "right");
  write(
    "Sales reflect confirmations, including outstanding COD. Discounts and reversals are shown as positive deductions. Units are signed.",
    410,
    463,
    380,
    9,
  );
  const keys = [
    "reference",
    "date",
    "type",
    "customer",
    ...amounts,
    "method",
    "payment",
    "status",
  ];
  const widths = [
    80, 50, 51, 66, 24, 49, 42, 42, 44, 42, 48, 43, 52, 39, 52, 52,
  ];
  const labels = [
    "Order",
    "Date IST",
    "Event",
    "Customer",
    "Qty",
    "Gross",
    "Product off",
    "Coupon",
    "Cancel",
    "Return",
    "Net",
    "Shipping",
    "Total",
    "Method",
    "Payment",
    "Status",
  ];
  let top = 0;
  function cells(values, height, header = false) {
    let x = 32;
    if (header) doc.rect(32, top, 776, height).fill("#222224");
    values.forEach((v, i) => {
      write(
        v,
        x + 2,
        top + 4,
        widths[i] - 4,
        7,
        header,
        header ? "white" : "#181818",
        i >= 4 && i <= 12 ? "right" : "left",
      );
      x += widths[i];
    });
    top += height;
  }
  function table() {
    page();
    write("Sales transactions", 32, 66, 350, 13, true);
    top = 96;
    cells(labels, 24, true);
  }
  table();
  d.rows.forEach((r, index) => {
    const values = keys.map((k) =>
      k === "date"
        ? ist(r.date).toISOString().slice(0, 16).replace("T", " ")
        : money.includes(k)
          ? num(r[k])
          : String(r[k]),
    );
    const height =
      12 +
      Math.max(
        ...values.map((v, i) =>
          doc
            .font(/[\u0900-\u097f]/.test(v) ? "in" : "body")
            .fontSize(7)
            .heightOfString(v, { width: widths[i] - 4 }),
        ),
      );
    if (top + height > 542) table();
    if (index % 2 === 0) doc.rect(32, top, 776, height).fill("#f2f2f4");
    cells(values, height);
  });
  if (top > 514) table();
  cells(
    keys.map((k, i) =>
      !i
        ? "Total"
        : money.includes(k)
          ? num(d.totals[k])
          : k === "quantity"
            ? d.totals[k]
            : "",
    ),
    28,
    true,
  );
  doc.end();
  return result;
}
module.exports = { xlsx, pdf };
