const { z } = require("zod");

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(60),
}).strict();

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8).max(72),
}).strict();

module.exports = {
   updateProfileSchema,
   changePasswordSchema,
  };