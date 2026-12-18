const invoiceDocument = require("./invoiceDocument");
const { details } = require("./orders.service");
const { fail } = require("../config/checkout");

async function invoice(id, user) {
  const order = await details(id, user);
  if (!order.invoice)
    fail("An invoice requires verified payment or delivery.", 403);
  const number = "INV-" + order.reference.replace(/[^A-Za-z0-9-]/g, "");
  return { number, buffer: await invoiceDocument(order, number) };
}
module.exports = invoice;
