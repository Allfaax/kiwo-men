const service = require("../../services/coupon.service");
exports.list = async (req, res) => res.json(await service.list());
exports.create = async (req, res) =>
  res.status(201).json(await service.create(req.body));
exports.edit = async (req, res) =>
  res.json(await service.edit(req.params.id, req.body));
exports.remove = async (req, res) =>
  res.json(await service.remove(req.params.id));
