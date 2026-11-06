const express = require("express");
const { requireAuth, authorize } = require("../middlewares/auth.middleware");
const {
   getCustomersController,
   blockCustomerController,
   unblockCustomerController,
  } = require("../controllers/admin.controller");

const router = express.Router();

// Every admin endpoint requires authentication and admin role.
router.use(requireAuth);
router.use(authorize("admin"));

// Temporary endpoint to test admin authorization.
router.get("/dashboard", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to the admin dashboard",
    data: {
      id: req.user._id,
      name: req.user.name,
      role: req.user.role,
    },
  });
});

router.get("/customers", getCustomersController);

router.patch("/customers/:userId/block", blockCustomerController);
router.patch("/customers/:userId/unblock", unblockCustomerController);

module.exports = router;