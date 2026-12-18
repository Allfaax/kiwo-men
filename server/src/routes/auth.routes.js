const express =  require('express');

const validate = require('../middlewares/validate.middleware');

const {
  registerSchema,
  loginSchema,
  resendOtpSchema,
  verifyOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} = require('../validators/auth.validator');

const {
  register,
  login,
  logout,
  getMe,
  resendOtp,
  verifyOtp,
  requestPasswordReset,
  confirmPasswordReset,
} = require('../controllers/auth.controller');

const {
  authRequestLimiter,
  otpAttemptLimiter,
  loginLimiter,
} = require("../middlewares/authRateLimit.middleware");


const {requireAuth , authorize} = require("../middlewares/auth.middleware")

const router = express.Router();

router.post(
  "/register",
  authRequestLimiter,
  validate(registerSchema),
  register
);

router.post(
  "/login",
  loginLimiter,
  validate(loginSchema),
  login
);


router.post("/logout",logout);
router.get("/me",requireAuth,authorize("customer"),getMe);


router.post(
  "/resend-otp",
  authRequestLimiter,
  validate(resendOtpSchema),
  resendOtp
);


router.post(
  "/verify-otp",
  otpAttemptLimiter,
  validate(verifyOtpSchema),
  verifyOtp
);


router.post(
  "/forgot-password",
  authRequestLimiter,
  validate(forgotPasswordSchema),
  requestPasswordReset
);

router.post(
  "/reset-password",
  otpAttemptLimiter,
  validate(resetPasswordSchema),
  confirmPasswordReset
);


const {googleLogin,googleConfig}=require("../controllers/auth.controller");
const {z}=require("zod");
const google=z.strictObject({credential:z.string().min(1).max(10000)});
router.get("/google/config",googleConfig);
router.post("/google",loginLimiter,validate(google),googleLogin);
router.post("/google/link",requireAuth,authorize("customer"),loginLimiter,validate(google.extend({password:z.string().min(1)})),googleLogin);
const admin = express.Router();
admin.post("/login",loginLimiter,validate(loginSchema),login);
admin.post("/forgot-password",authRequestLimiter,validate(forgotPasswordSchema),requestPasswordReset);
admin.post("/reset-password",otpAttemptLimiter,validate(resetPasswordSchema),confirmPasswordReset);
admin.post("/logout",logout);
admin.get("/me",requireAuth,authorize("admin"),getMe);
module.exports = router;
module.exports.admin = admin;
