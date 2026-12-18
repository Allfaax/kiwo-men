
const { z } = require("zod");

const {
  isValidCurrencyAmount,
} = require("../utils/pricing.utils");

// ------------------------------------
// Form Data Helpers
// ------------------------------------

// Convert "true" / "false" into booleans.

const formBoolean = z.preprocess(
  (value) => {
    if (value === "true") return true;
    if (value === "false") return false;

    return value;
  },
  z.boolean().optional()
);


// Convert numeric form-data strings into numbers.

const formNumber = (numberSchema) =>
  z.preprocess(
    (value) => {
      if (value === undefined || value === null) {
        return undefined;
      }

      if (typeof value === "string") {
        const trimmed = value.trim();

        if (trimmed === "") {
          return undefined;
        }

        return Number(trimmed);
      }

      return value;
    },
    numberSchema.optional()
  );


// Parse JSON strings received through multipart/form-data.

const formArray = (itemSchema) =>
  z.preprocess(
    (value) => {
      if (value === undefined || value === null) {
        return undefined;
      }

      if (typeof value === "string") {
        if (value.trim() === "") {
          return [];
        }

        try {
          return JSON.parse(value);
        } catch {
          return value;
        }
      }

      return value;
    },
    z.array(itemSchema).optional()
  );


// ------------------------------------
// Common Field Schemas
// ------------------------------------

const categoryIdSchema = z
  .string()
  .trim()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    "Invalid category ID"
  );


const priceSchema = formNumber(
  z.number()
    .finite()
    .min(0, "Price cannot be negative")
    .refine(isValidCurrencyAmount, {
      message:
        "Price must be a valid currency amount with at most two decimal places",
    })
);


const stockSchema = formNumber(
  z.number()
    .int("Stock must be a whole number")
    .min(0, "Stock cannot be negative")
);


// ------------------------------------
// Discount Percentage Schema
// ------------------------------------

const discountPercentageSchema = z.preprocess(
  (value) => {

    // Convert numeric form-data strings.

    if (typeof value === "string") {

      const trimmed = value.trim();

      // Empty values should not silently remove discounts.

      if (trimmed === "") {
        return value;
      }

      return Number(trimmed);
    }

    return value;

  },

  z.number()
    .finite("Discount must be a valid number")
    .min(0, "Discount cannot be negative")
    .max(100, "Discount cannot exceed 100%")
    .optional()
);


// ------------------------------------
// Product Highlights Schema
// ------------------------------------

const highlightsSchema = z.preprocess(
  (value) => {

    // Parse JSON received through multipart/form-data.

    if (typeof value === "string") {

      try {
        return JSON.parse(value);
      } catch {
        return value;
      }

    }

    return value;

  },

  z.array(
    z.string()
      .trim()
      .min(1, "Product highlight cannot be empty")
      .max(
        150,
        "Each product highlight cannot exceed 150 characters"
      )
  )
    .max(
      10,
      "A product cannot have more than 10 highlights"
    )
    .refine(
      (highlights) => {

        const normalizedHighlights = highlights.map(
          (highlight) => highlight.toLowerCase()
        );

        return (
          new Set(normalizedHighlights).size ===
          highlights.length
        );

      },
      {
        message: "Duplicate product highlights are not allowed",
      }
    )
    .optional()
);


// ------------------------------------
// Product Option Schema
// ------------------------------------

const productOptionSchema = z.object({

  name: z.string()
    .trim()
    .min(1, "Option name is required"),

  values: z.array(
    z.string()
      .trim()
      .min(1, "Option value cannot be empty")
  ).min(
    1,
    "Each option must have at least one value"
  ),

}).strict();


// ------------------------------------
// Variant Attribute Schema
// ------------------------------------

const variantAttributeSchema = z.object({

  name: z.string()
    .trim()
    .min(1),

  value: z.string()
    .trim()
    .min(1),

}).strict();


// ------------------------------------
// Product Variant Schema
// ------------------------------------

const productVariantSchema = z.object({

  attributes: z.array(variantAttributeSchema)
    .min(
      1,
      "A variant must have at least one attribute"
    ),

  price: z.number()
    .finite()
    .min(0, "Variant price cannot be negative")
    .refine(isValidCurrencyAmount, {
      message:
        "Variant price must be a valid currency amount with at most two decimal places",
    }),

  stock: z.number()
    .int("Variant stock must be a whole number")
    .min(0, "Variant stock cannot be negative"),

}).strict();


// ------------------------------------
// Product Array Schemas
// ------------------------------------

const optionsSchema = formArray(productOptionSchema);

const variantsSchema = formArray(productVariantSchema);


// ------------------------------------
// Create Product Validation
// ------------------------------------

const createProductSchema = z.object({

  name: z.string()
    .trim()
    .min(1, "Product name is required"),

  description: z.string()
    .trim()
    .default(""),

  // New: Product highlights.

  highlights: highlightsSchema.default([]),

  category: categoryIdSchema,

  hasVariants: formBoolean.default(false),

  price: priceSchema,

  stock: stockSchema,

  // New: Product-level discount.

  discountPercentage:
    discountPercentageSchema.default(0),

  options: optionsSchema.default([]),

  variants: variantsSchema.default([]),

  isPublished: formBoolean.default(false),

}).strict()

.superRefine((data, ctx) => {

  // ------------------------------------
  // Simple Product Validation
  // ------------------------------------

  if (!data.hasVariants) {

    if (data.price === undefined) {

      ctx.addIssue({
        code: "custom",
        path: ["price"],
        message: "Price is required for simple products",
      });

    }

    if (data.stock === undefined) {

      ctx.addIssue({
        code: "custom",
        path: ["stock"],
        message: "Stock is required for simple products",
      });

    }

    if (data.options.length > 0) {

      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Simple products cannot have variant options",
      });

    }

    if (data.variants.length > 0) {

      ctx.addIssue({
        code: "custom",
        path: ["variants"],
        message: "Simple products cannot have variants",
      });

    }

  }


  // ------------------------------------
  // Variable Product Validation
  // ------------------------------------

  else {

    if (data.price !== undefined) {

      ctx.addIssue({
        code: "custom",
        path: ["price"],
        message: "Use variant prices for variable products",
      });

    }

    if (data.stock !== undefined) {

      ctx.addIssue({
        code: "custom",
        path: ["stock"],
        message: "Use variant stock for variable products",
      });

    }

    if (data.options.length === 0) {

      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "At least one product option is required",
      });

    }

    if (data.variants.length === 0) {

      ctx.addIssue({
        code: "custom",
        path: ["variants"],
        message: "At least one product variant is required",
      });

    }

  }

});


// ------------------------------------
// Update Product Validation
// ------------------------------------

const updateProductSchema = z.object({
  stockReason: z.string().trim().max(500).optional(),

  expectedVersion: formNumber(
    z.number()
      .int("Product version must be a whole number")
      .min(0, "Invalid product version")
      .refine(Number.isSafeInteger, {
        message: "Invalid product version",
      })
  ).refine(
    (value) => value !== undefined,
    {
      message: "Product version is required",
    }
  ),

  name: z.string()
    .trim()
    .min(1, "Product name cannot be empty")
    .optional(),

  description: z.string()
    .trim()
    .optional(),

  // New: Optional highlights during update.

  highlights: highlightsSchema,

  category: categoryIdSchema.optional(),

  hasVariants: formBoolean,

  price: priceSchema,

  stock: stockSchema,

  // New: Optional discount during update.

  discountPercentage: discountPercentageSchema,

  options: optionsSchema,

  variants: variantsSchema,

  removeImages: formArray(
    z.string()
      .trim()
      .min(1, "Image public ID is required")
  ),

  isPublished: formBoolean,

}).strict();


// ------------------------------------
// Exports
// ------------------------------------

module.exports = {
  createProductSchema,
  updateProductSchema,
};
