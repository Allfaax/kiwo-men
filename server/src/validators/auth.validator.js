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

module.exports = {
  registerSchema,
  loginSchema,
};