const { dashboard } = require("../../services/dashboard.service");

module.exports = async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(await dashboard(req.query));
};
