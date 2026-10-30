const {z} = require('zod');

const registerSchema = z.object({
  name : z.string().trim().min(2).max(60),

  email : z.email().trim().toLowerCase(),

  password : z.string()
                  .min(8,"Password must contain atleast 8 characters")
                  .max(72,"Password is too long"),

}).strict();

const loginSchema = z.object({
  email : z.email().trim().toLowerCase(),

  password : z.string().min(1, "Password is required"),
}).strict();


const resendOtpSchema = z.object({
  email: z.email().trim().toLowerCase(),
}).strict();


const verifyOtpSchema = z.object({
  email: z.email().trim().toLowerCase(),
  code: z.string().regex(/^\d{6}$/, "OTP must contain exactly 6 digits"),
}).strict();


const forgotPasswordSchema = z.object({
  email: z.email().trim().toLowerCase(),
}).strict();

const resetPasswordSchema = z.object({
  email: z.email().trim().toLowerCase(),
  code: z.string().regex(/^\d{6}$/, "OTP must contain 6 digits"),
  newPassword: z.string().min(8).max(72),
}).strict();


module.exports = {
  registerSchema,
  loginSchema,
  resendOtpSchema,
  verifyOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
};