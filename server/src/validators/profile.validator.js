const { z } = require("zod");

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(60),
}).strict();

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8).max(72),
}).strict();



const requestEmailChangeSchema = z.object({
  newEmail: z.email().toLowerCase(),
  currentPassword: z.string().min(1),
}).strict();


const verifyEmailChangeSchema = z.object({
  code: z.string().regex(/^\d{6}$/, "OTP must be 6 digits"),
}).strict();


module.exports = {
   updateProfileSchema,
   changePasswordSchema,
   requestEmailChangeSchema,
   verifyEmailChangeSchema,
  };