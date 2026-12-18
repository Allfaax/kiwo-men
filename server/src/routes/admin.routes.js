const express = require("express");
const { requireAuth, authorize } = require("../middlewares/auth.middleware");
const {
   getCustomersController,
   blockCustomerController,
   unblockCustomerController,
  } = require("../controllers/admin/customer.controller");

const categoryRoutes = require("./admin/category.routes");
const productRoutes = require("./admin/product.routes");

const router = express.Router();

// Every admin endpoint requires authentication and admin role.
router.use(requireAuth);
router.use(authorize("admin"));
router.get("/dashboard", require("../controllers/admin/dashboard.controller"));
const sales = require("../controllers/admin/sales.controller");
router.get("/reports/sales", sales("report"));
router.get("/reports/sales/transactions", sales("transactions"));
router.get("/reports/sales/export/pdf", sales("pdf"));
router.get("/reports/sales/export/excel", sales("xlsx"));


router.get("/customers", getCustomersController);

router.patch("/customers/:userId/block", blockCustomerController);
router.patch("/customers/:userId/unblock", unblockCustomerController);

router.use("/categories", categoryRoutes);
router.use("/products", productRoutes);
router.use("/coupons", require("./admin/coupon.routes"));

module.exports = router;
