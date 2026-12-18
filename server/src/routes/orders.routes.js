const { Router } = require("express");
const { requireAuth, authorize } = require("../middlewares/auth.middleware");
const validate = require("../middlewares/validate.middleware");
const schemas = require("../validators/orders.validator");
const c = require("../controllers/orders.controller");
const { transitions } = require("../services/adjustments.service");

function routes(role) {
  const router = Router();
  router.use(requireAuth, authorize(role));
  router.param("id", (req, res, next, id) =>
    schemas.id.safeParse(id).success
      ? next()
      : res.status(400).json({ message: "Invalid reference." }),
  );
  return router;
}
const query = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success)
    return res.status(400).json({ message: "Invalid search parameters." });
  req.filters = result.data;
  next();
};
const customer = routes("customer");
customer.get("/orders", query(schemas.orders), c.list);
customer.get("/orders/:id", c.details);
customer.post("/orders/:id/cancel", validate(schemas.cancel), c.cancel);
customer.post("/orders/:id/return", validate(schemas.request), c.request);
customer.get("/orders/:id/returns", c.returns);
customer.get("/orders/:id/invoice", c.invoice);
customer.get("/wallet", c.wallet);
customer.get("/wallet/transactions", query(schemas.ledger), c.ledger);

const admin = routes("admin");
admin.get("/inventory", query(schemas.inventory), c.inventory);
admin.get("/inventory/:id/history", query(schemas.movements), c.movements);
admin.patch("/inventory/:id", validate(schemas.adjustment), c.adjustStock);
admin.get("/orders", query(schemas.admin), c.list);
admin.get("/orders/:id", c.details);
admin.patch("/orders/:id/status", validate(schemas.status), c.status);
admin.get("/returns", query(schemas.returns), c.returnList);
admin.get("/returns/:id", c.returnDetails);
for (const action of Object.keys(transitions))
  admin.patch(
    "/returns/:id/" + action,
    validate(schemas[action] || schemas.empty),
    c.processReturn(action),
  );
module.exports = { customer, admin };
