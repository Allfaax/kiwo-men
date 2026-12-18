const orders = require("../services/orders.service");
const inventory = require("../services/inventory.service");
exports.inventory = async (req, res) =>
  res.json(await inventory.list(req.filters));
exports.movements = async (req, res) =>
  res.json(await inventory.history(req.params.id, req.filters));
exports.adjustStock = async (req, res) =>
  res.json(await inventory.adjust(req.params.id, req.user._id, req.body));
const adjustments = require("../services/adjustments.service");
const wallets = require("../services/wallet.service");
const ReturnRequest = require("../models/returnRequest.model");
const invoice = require("../services/invoice.service");
const { fail } = require("../config/checkout");
const owner = (req) => (req.user.role === "customer" ? req.user._id : null);

exports.list = async (req, res) =>
  res.json(await orders.list(req.filters, owner(req)));
exports.details = async (req, res) =>
  res.json(await orders.details(req.params.id, owner(req)));
exports.status = async (req, res) => {
  if (req.body.status === "cancelled") {
    const o = await orders.details(req.params.id);
    if (!o.canCancel) fail("Cancellation unavailable.");
    const items = o.items
      .filter((i) => i.eligible.length)
      .map((i) => ({ line: String(i._id), quantity: i.eligible.length }));
    await adjustments.cancel(
      req.params.id,
      null,
      {
        items,
        key: req.body.key,
        version: req.body.version,
        reason: req.body.note,
      },
      req.user._id,
    );
  } else await orders.advance(req.params.id, req.user._id, req.body);
  res.json({ success: true });
};
exports.cancel = async (req, res) => {
  await adjustments.cancel(req.params.id, owner(req), req.body);
  res.json({ success: true });
};
exports.request = async (req, res) => {
  await adjustments.request(req.params.id, owner(req), req.body);
  res.status(201).json({ success: true });
};
exports.returns = async (req, res) =>
  res.json((await orders.details(req.params.id, owner(req))).requests);
exports.invoice = async (req, res) => {
  const { number, buffer } = await invoice(req.params.id, owner(req));
  res
    .set("Cache-Control", "private, no-store")
    .attachment(number + ".pdf")
    .type("application/pdf")
    .send(buffer);
};
exports.returnList = async (req, res) =>
  res.json(await orders.list(req.filters, null, true));
exports.returnDetails = async (req, res) => {
  const request = await ReturnRequest.findById(req.params.id).lean();
  if (!request) fail("Return not found.", 404);
  res.json({ request, order: await orders.details(request.order) });
};
exports.processReturn = (action) => async (req, res) => {
  await adjustments.processReturn(
    req.params.id,
    action,
    req.body,
    req.user._id,
  );
  res.json({ success: true });
};
exports.wallet = async (req, res) => {
  const { available, reserved, currency } = await wallets.account(owner(req));
  res.json({ available, reserved, currency });
};
exports.ledger = async (req, res) =>
  res.json(await wallets.transactions(owner(req), req.filters));
