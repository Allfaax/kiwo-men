
const mongoose = require("mongoose");

const {
  isValidCurrencyAmount,
} = require("../utils/pricing.utils");


// ------------------------------------
// Product Image Schema
// ------------------------------------

const productImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },

    publicId: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    _id: false,
  }
);


// ------------------------------------
// Product Option Schema
// ------------------------------------

const productOptionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    values: {
      type: [
        {
          type: String,
          required: true,
          trim: true,
        },
      ],

      required: true,

      validate: {
        validator: (values) => values.length > 0,
        message: "Each option must have at least one value",
      },
    },
  },
  {
    _id: false,
  }
);


// ------------------------------------
// Variant Attribute Schema
// ------------------------------------

const variantAttributeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    value: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    _id: false,
  }
);


// ------------------------------------
// Product Variant Schema
// ------------------------------------

const productVariantSchema = new mongoose.Schema({

  attributes: {
    type: [variantAttributeSchema],

    required: true,

    validate: {
      validator: (attributes) => attributes.length > 0,
      message: "A variant must have at least one attribute",
    },
  },

  price: {
    type: Number,
    required: true,
    min: [0, "Price cannot be negative"],

    validate: {
      validator: isValidCurrencyAmount,
      message: "Price must be a valid currency amount with at most two decimal places",
    },
  },

  stock: {
    type: Number,
    required: true,
    min: [0, "Stock cannot be negative"],

    validate: {
      validator: Number.isInteger,
      message: "Stock must be a whole number",
    },
  },

});


// ------------------------------------
// Product Schema
// ------------------------------------

const productSchema = new mongoose.Schema(
  {

    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },


    // ------------------------------------
    // Product Highlights
    // ------------------------------------

    highlights: {
      type: [
        {
          type: String,
          required: true,
          trim: true,
        },
      ],

      default: [],

      validate: {
        validator: (highlights) =>
          Array.isArray(highlights) &&
          highlights.every(
            (highlight) =>
              typeof highlight === "string" &&
              highlight.trim().length > 0
          ),

        message: "Product highlights must contain non-empty strings",
      },
    },


    // ------------------------------------
    // Category and Images
    // ------------------------------------

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },

    images: {
      type: [productImageSchema],
      default: [],
    },


    // ------------------------------------
    // Product Type
    // ------------------------------------

    hasVariants: {
      type: Boolean,
      default: false,
    },


    // ------------------------------------
    // Simple Product Price and Stock
    // ------------------------------------

    price: {
      type: Number,
      min: [0, "Price cannot be negative"],

      required: function () {
        return !this.hasVariants;
      },

      validate: {
        validator: isValidCurrencyAmount,
        message: "Price must be a valid currency amount with at most two decimal places",
      },
    },

    checkoutHolds: { type: Number, default: 0 },
    stock: {
      type: Number,
      min: [0, "Stock cannot be negative"],

      required: function () {
        return !this.hasVariants;
      },

      validate: {
        validator: Number.isInteger,
        message: "Stock must be a whole number",
      },
    },


    // ------------------------------------
    // Product-Level Discount
    // ------------------------------------

    discountPercentage: {
      type: Number,

      default: 0,

      required: true,

      min: [0, "Discount cannot be negative"],

      max: [100, "Discount cannot exceed 100%"],

      validate: {
        validator: Number.isFinite,
        message: "Discount must be a valid number",
      },
    },


    // ------------------------------------
    // Variable Product Options
    // ------------------------------------

    options: {
      type: [productOptionSchema],
      default: [],
    },

    variants: {
      type: [productVariantSchema],
      default: [],
    },


    // ------------------------------------
    // Product Status
    // ------------------------------------

    isPublished: {
      type: Boolean,
      default: false,
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },

  },

  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);


// ------------------------------------
// Product Validation
// ------------------------------------

productSchema.pre("validate", function () {

  const normalize = (value) =>
    String(value).trim().toLowerCase();


  // ------------------------------------
  // Simple Product Validation
  // ------------------------------------

  if (!this.hasVariants) {

    if (this.options.length > 0) {
      this.invalidate(
        "options",
        "Simple products cannot have variant options"
      );
    }

    if (this.variants.length > 0) {
      this.invalidate(
        "variants",
        "Simple products cannot have variants"
      );
    }

    return;
  }


  // ------------------------------------
  // Variable Product Validation
  // ------------------------------------

  if (this.price !== undefined && this.price !== null) {
    this.invalidate(
      "price",
      "Variant products must have prices defined in their variants"
    );
  }

  if (this.stock !== undefined && this.stock !== null) {
    this.invalidate(
      "stock",
      "Variant products must have stock defined in their variants"
    );
  }

  if (this.options.length === 0) {
    this.invalidate(
      "options",
      "Variant products must have at least one option"
    );

    return;
  }

  if (this.variants.length === 0) {
    this.invalidate(
      "variants",
      "Variant products must have at least one variant"
    );

    return;
  }


  // ------------------------------------
  // Validate Duplicate Options
  // ------------------------------------

  const optionNames = new Set();

  this.options.forEach((option, optionIndex) => {

    const optionName = normalize(option.name || "");

    if (optionNames.has(optionName)) {
      this.invalidate(
        `options.${optionIndex}.name`,
        "Duplicate option names are not allowed"
      );
    }

    optionNames.add(optionName);

    const optionValues = new Set();

    option.values.forEach((value, valueIndex) => {

      const normalizedValue = normalize(value);

      if (optionValues.has(normalizedValue)) {
        this.invalidate(
          `options.${optionIndex}.values.${valueIndex}`,
          "Duplicate option values are not allowed"
        );
      }

      optionValues.add(normalizedValue);

    });

  });


  // ------------------------------------
  // Validate Variant Combinations
  // ------------------------------------

  const combinations = new Set();

  this.variants.forEach((variant, variantIndex) => {

    const attributeMap = new Map();

    variant.attributes.forEach((attribute) => {

      const attributeName = normalize(attribute.name);

      if (attributeMap.has(attributeName)) {
        this.invalidate(
          `variants.${variantIndex}.attributes`,
          "Duplicate variant attributes are not allowed"
        );
      }

      attributeMap.set(
        attributeName,
        normalize(attribute.value)
      );

    });


    // Every variant must contain exactly
    // the attributes defined in product options.

    if (
      attributeMap.size !== this.options.length ||
      this.options.some(
        (option) => !attributeMap.has(normalize(option.name))
      )
    ) {
      this.invalidate(
        `variants.${variantIndex}.attributes`,
        "Each variant must contain all product options"
      );

      return;
    }


    // Every selected value must be allowed.

    for (const option of this.options) {

      const optionName = normalize(option.name);

      const selectedValue = attributeMap.get(optionName);

      const allowedValues = option.values.map(normalize);

      if (!allowedValues.includes(selectedValue)) {
        this.invalidate(
          `variants.${variantIndex}.attributes`,
          `Invalid value for option: ${option.name}`
        );
      }

    }


    // Prevent duplicate variant combinations.

    const combinationKey = JSON.stringify(
      this.options.map((option) => ({
        name: normalize(option.name),

        value: attributeMap.get(
          normalize(option.name)
        ),
      }))
    );

    if (combinations.has(combinationKey)) {
      this.invalidate(
        `variants.${variantIndex}.attributes`,
        "Duplicate product variants are not allowed"
      );
    }

    combinations.add(combinationKey);

  });

});


// ------------------------------------
// Database Indexes
// ------------------------------------

productSchema.index({
  isPublished: 1,
  isDeleted: 1,
  category: 1,
  createdAt: -1,
});


// ------------------------------------
// Export Model
// ------------------------------------

module.exports = mongoose.model("Product", productSchema);
