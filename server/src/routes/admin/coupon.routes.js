const router = require("express").Router();
const controller = require("../../controllers/admin/coupon.controller");
const validate = require("../../middlewares/validate.middleware");
const { coupon } = require("../../validators/checkout.validator");
router.param("id", (req, res, next, id) =>
  /^[a-f\d]{24}$/.test(id)
    ? next()
    : res.status(400).json({ message: "Invalid coupon ID" }),
);
router.get("/", controller.list);
router.post("/", validate(coupon), controller.create);
router.put("/:id", validate(coupon), controller.edit);
router.delete("/:id", controller.remove);
module.exports = router;
