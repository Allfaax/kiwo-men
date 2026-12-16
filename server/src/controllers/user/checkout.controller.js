const service = require("../../services/checkout.service");
const coupons = require("../../services/coupon.service");
exports.preview = async (req, res) =>
  res.json(
    await service.preview(
      req.user._id,
      req.body.code,
      null,
      req.body.walletPaise,
      req.body.useWallet,
    ),
  );
exports.coupons = async (req, res) => res.json(await coupons.available());
exports.place = async (req, res) =>
  res.json(await service.place(req.user._id, req.body));
exports.pending = async (req, res) =>
  res.json(await service.pending(req.user._id));
exports.result = async (req, res) =>
  res.json(await service.owned(req.user._id, req.params.id));
