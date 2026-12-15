const payment = require("../../services/payment.service");
exports.start = async (req, res) =>
  res.json(await payment.start(req.user._id, req.params.id));
exports.verify = async (req, res) =>
  res.json(await payment.verify(req.user._id, req.params.id, req.body));
exports.check = async (req, res) =>
  res.json(await payment.check(req.user._id, req.params.id, req.body.outcome));
exports.webhook = async (req, res) => {
  await payment.webhook(
    req.body,
    req.get("X-Razorpay-Signature"),
    req.get("x-razorpay-event-id"),
  );
  res.sendStatus(200);
};
