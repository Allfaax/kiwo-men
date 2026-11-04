
const { z } = require("zod");

const addAddressSchema = z.object({
  fullName: z.string().trim().min(2).max(60),

  phone: z.string()
    .regex(/^[6-9]\d{9}$/, "Enter a valid Indian mobile number"),

  addressLine1: z.string().trim().min(5).max(200),

  addressLine2: z.string().trim().max(200).optional(),

  city: z.string().trim().min(2).max(100),

  state: z.string().trim().min(2).max(100),

  postalCode: z.string()
    .regex(/^[1-9]\d{5}$/, "Enter a valid Indian PIN code"),

  isDefault: z.boolean().optional(),
}).strict();


const updateAddressSchema = addAddressSchema
  .omit({ isDefault: true })
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );








module.exports = {
   addAddressSchema,
   updateAddressSchema,
  };
