const router = require("express").Router();
const { requireAuth, authorize } = require("../middlewares/auth.middleware");
const validate = require("../middlewares/validate.middleware");
const schemas = require("../validators/checkout.validator");
const controller = require("../controllers/user/checkout.controller");

router.use(requireAuth, authorize("customer"));
router.param("id", (req, res, next, id) =>
  /^[a-f\d]{24}$/.test(id)
    ? next()
    : res.status(400).json({ message: "Invalid order reference" }),
);
router.get("/coupons", controller.coupons);
router.post("/preview", validate(schemas.preview), controller.preview);
router.post("/orders", validate(schemas.place), controller.place);
router.get("/pending", controller.pending);
router.get("/orders/:id", controller.result);
const payment = require("../controllers/user/payment.controller");
router.post("/orders/:id/pay", payment.start);
router.post("/orders/:id/verify", validate(schemas.verify), payment.verify);
router.post("/orders/:id/check", validate(schemas.check), payment.check);
module.exports = router;
