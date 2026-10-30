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
router.get("/me",requireAuth,getMe);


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


module.exports = router;