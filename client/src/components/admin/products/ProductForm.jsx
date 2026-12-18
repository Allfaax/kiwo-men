import Form from "../../../components/Form";

import { useState } from "react";

import ProductImageUploader from "./ProductImageUploader";
import ProductVariants from "./ProductVarient";


// ------------------------------------
// Discount Price Preview
// ------------------------------------

function calculateSellingPrice(price, discount) {
  return Number(
    (
      Number(price) *
      (1 - Number(discount) / 100)
    ).toFixed(2)
  );
}


function formatPrice(price) {
  return Number(price).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}


// ------------------------------------
// Validate Variable Product
// ------------------------------------

function validateVariantConfiguration(options, variants) {

  if (options.length === 0) {
    return "Add at least one product option.";
  }

  if (variants.length === 0) {
    return "Generate product variants before saving.";
  }

  const normalizedOptions = [];
  const optionNames = new Set();

  for (const option of options) {

    const name = option.name.trim();
    const normalizedName = name.toLowerCase();

    if (!name) {
      return "Every product option must have a name.";
    }

    if (optionNames.has(normalizedName)) {
      return "Duplicate option names are not allowed.";
    }

    optionNames.add(normalizedName);

    const values = option.values.map((value) =>
      value.trim()
    );

    if (
      values.length === 0 ||
      values.some((value) => !value)
    ) {
      return `Every value in "${name}" must be filled in.`;
    }

    const normalizedValues = values.map((value) =>
      value.toLowerCase()
    );

    if (
      new Set(normalizedValues).size !== values.length
    ) {
      return `Duplicate values in "${name}" are not allowed.`;
    }

    normalizedOptions.push({
      name,
      normalizedName,
      values,
      normalizedValues,
    });

  }


  // Generate expected combinations.

  let expectedCombinations = [[]];

  normalizedOptions.forEach((option) => {

    expectedCombinations = expectedCombinations.flatMap(
      (combination) =>
        option.values.map((value) => [
          ...combination,
          value.toLowerCase(),
        ])
    );

  });


  const expectedKeys = new Set(
    expectedCombinations.map((combination) =>
      JSON.stringify(combination)
    )
  );

  const actualKeys = new Set();


  // Validate variants.

  for (const variant of variants) {

    if (
      variant.price === "" ||
      !Number.isFinite(Number(variant.price)) ||
      Number(variant.price) < 0
    ) {
      return "Every variant must have a valid non-negative price.";
    }

    if (
      variant.stock === "" ||
      !Number.isInteger(Number(variant.stock)) ||
      Number(variant.stock) < 0
    ) {
      return "Every variant must have a valid non-negative whole-number stock.";
    }


    const attributes = variant.attributes || [];

    if (attributes.length !== normalizedOptions.length) {
      return "Every variant must contain all product options.";
    }


    const attributeMap = new Map();

    for (const attribute of attributes) {

      const attributeName =
        attribute.name.trim().toLowerCase();

      if (attributeMap.has(attributeName)) {
        return "Duplicate variant attributes are not allowed.";
      }

      attributeMap.set(
        attributeName,
        attribute.value.trim().toLowerCase()
      );

    }


    const combination = [];

    for (const option of normalizedOptions) {

      const selectedValue = attributeMap.get(
        option.normalizedName
      );

      if (selectedValue === undefined) {
        return "Every variant must contain all product options.";
      }

      if (!option.normalizedValues.includes(selectedValue)) {
        return `Invalid value for option "${option.name}".`;
      }

      combination.push(selectedValue);

    }


    const combinationKey = JSON.stringify(combination);

    if (!expectedKeys.has(combinationKey)) {
      return "One or more variants do not match the current options.";
    }

    if (actualKeys.has(combinationKey)) {
      return "Duplicate variant combinations are not allowed.";
    }

    actualKeys.add(combinationKey);

  }


  if (actualKeys.size !== expectedKeys.size) {
    return "Your product variants are outdated. Generate variants again.";
  }

  return "";
}


// ------------------------------------
// Product Form
// ------------------------------------

function ProductForm({
  product = null,
  categories,
  onSubmit,
  onCancel,
  submitting = false,
}) {

  // Preserve the product version when the editor opens.
  const [stockReason, setStockReason] = useState("");

  const [expectedVersion] = useState(
    product?.__v ?? null
  );

  // ------------------------------------
  // Basic Product State
  // ------------------------------------

  const [name, setName] = useState(
    product?.name ?? ""
  );

  const [description, setDescription] = useState(
    product?.description ?? ""
  );


  // Category may be a populated object
  // or an ObjectId string.

  const [category, setCategory] = useState(
    product?.category?._id ?? product?.category ?? ""
  );


  // ------------------------------------
  // Discount State
  // ------------------------------------

  const [discountPercentage, setDiscountPercentage] =
    useState(
      String(product?.discountPercentage ?? 0)
    );


  // ------------------------------------
  // Product Highlights State
  // ------------------------------------

  const [highlights, setHighlights] = useState(
    [...(product?.highlights ?? [])]
  );


  // ------------------------------------
  // Product Type
  // ------------------------------------

  const [hasVariants, setHasVariants] = useState(
    product?.hasVariants ?? false
  );


  // ------------------------------------
  // Simple Product State
  // ------------------------------------

  const [price, setPrice] = useState(
    product?.price != null ? String(product.price) : ""
  );

  const [stock, setStock] = useState(
    product?.stock != null ? String(product.stock) : ""
  );


  // ------------------------------------
  // Variable Product State
  // ------------------------------------

  const [options, setOptions] = useState(
    (product?.options ?? []).map((option) => ({
      name: option.name,
      values: [...option.values],
    }))
  );

  const [variants, setVariants] = useState(
    (product?.variants ?? []).map((variant) => ({
      attributes: variant.attributes.map((attribute) => ({
        name: attribute.name,
        value: attribute.value,
      })),
      price: Number(variant.price),
      stock: Number(variant.stock),
    }))
  );


  // ------------------------------------
  // Other Product State
  // ------------------------------------

  const [isPublished, setIsPublished] = useState(
    product?.isPublished ?? false
  );

  const [images, setImages] = useState([]);

  const [removeImages, setRemoveImages] = useState([]);

  const [validationError, setValidationError] =
    useState("");


  // ------------------------------------
  // Discount Validation and Preview
  // ------------------------------------

  const numericDiscount = Number(discountPercentage);

  const isValidDiscount =
    discountPercentage.trim() !== "" &&
    Number.isFinite(numericDiscount) &&
    numericDiscount >= 0 &&
    numericDiscount <= 100;


  const isValidPrice =
    price.trim() !== "" &&
    Number.isFinite(Number(price)) &&
    Number(price) >= 0;


  const sellingPrice =
    isValidPrice && isValidDiscount
      ? calculateSellingPrice(price, numericDiscount)
      : null;


  // ------------------------------------
  // Handle Product Highlights
  // ------------------------------------

  const handleAddHighlight = () => {

    setHighlights((previousHighlights) => {

      if (previousHighlights.length >= 10) {
        return previousHighlights;
      }

      return [...previousHighlights, ""];

    });

    setValidationError("");
  };


  const handleHighlightChange = (index, value) => {

    setHighlights((previousHighlights) =>
      previousHighlights.map((highlight, currentIndex) =>
        currentIndex === index ? value : highlight
      )
    );

    setValidationError("");
  };


  const handleRemoveHighlight = (index) => {

    setHighlights((previousHighlights) =>
      previousHighlights.filter(
        (_, currentIndex) => currentIndex !== index
      )
    );

    setValidationError("");
  };


  // ------------------------------------
  // Handle Product Type
  // ------------------------------------

  const handleProductTypeChange = (value) => {

    setHasVariants(value === "variable");

    setValidationError("");
  };


  // ------------------------------------
  // Submit Product
  // ------------------------------------

  const handleSubmit = (event) => {

    event.preventDefault();

    setValidationError("");

    // Ensure an existing product has a valid version.

    if (
      product &&
      (
        !Number.isSafeInteger(expectedVersion) ||
        expectedVersion < 0
      )
    ) {

      setValidationError(
        "Product version is unavailable. Refresh the product and try again."
      );

      return;

   }


    // Validate basic information.

    if (!name.trim()) {
      setValidationError("Product name is required.");
      return;
    }

    if (!category) {
      setValidationError("Please select a product category.");
      return;
    }


    // ------------------------------------
    // Validate Discount
    // ------------------------------------

    if (!isValidDiscount) {

      setValidationError(
        "Discount must be a valid percentage between 0 and 100."
      );

      return;
    }


    // ------------------------------------
    // Validate Product Highlights
    // ------------------------------------

    const normalizedHighlights = highlights.map(
      (highlight) => highlight.trim()
    );


    if (normalizedHighlights.length > 10) {

      setValidationError(
        "A product cannot have more than 10 highlights."
      );

      return;
    }


    if (
      normalizedHighlights.some(
        (highlight) => highlight.length === 0
      )
    ) {

      setValidationError(
        "Product highlights cannot be empty. Fill or remove empty highlights."
      );

      return;
    }


    if (
      normalizedHighlights.some(
        (highlight) => highlight.length > 150
      )
    ) {

      setValidationError(
        "Each highlight cannot exceed 150 characters."
      );

      return;
    }


    const uniqueHighlights = new Set(
      normalizedHighlights.map(
        (highlight) => highlight.toLowerCase()
      )
    );


    if (
      uniqueHighlights.size !== normalizedHighlights.length
    ) {

      setValidationError(
        "Duplicate product highlights are not allowed."
      );

      return;
    }


    // ------------------------------------
    // Validate Simple Product
    // ------------------------------------

    if (!hasVariants) {

      if (!isValidPrice) {

        setValidationError(
          "Enter a valid product price."
        );

        return;
      }


      if (
        stock.trim() === "" ||
        !Number.isInteger(Number(stock)) ||
        Number(stock) < 0
      ) {

        setValidationError(
          "Enter a valid whole-number stock quantity."
        );

        return;
      }

    }


    // ------------------------------------
    // Validate Variable Product
    // ------------------------------------

    if (hasVariants) {

      const error = validateVariantConfiguration(
        options,
        variants
      );

      if (error) {
        setValidationError(error);
        return;
      }

    }


    // ------------------------------------
    // Prepare Product Information
    // ------------------------------------

    const productData = {

      name: name.trim(),

      description: description.trim(),

      category,


      // New discount and highlights fields.

      discountPercentage: numericDiscount,

      highlights: normalizedHighlights,


      hasVariants,

      price: hasVariants ? undefined : Number(price),

      stock: hasVariants ? undefined : Number(stock),

      options: hasVariants ? options : [],

      variants: hasVariants ? variants : [],

      isPublished,

      images,


  // Include update-specific fields only during editing.

  ...(product
    ? {
        removeImages,
        expectedVersion,
        stockReason,
      }
    : {}),

    };


    return onSubmit(productData);

  };


  // ------------------------------------
  // Render
  // ------------------------------------

  return (

    <Form
      className="product-form"
      onSubmit={handleSubmit}
    >


      <h3 className="admin-section-title">Product information</h3>

      <div className="product-form-field">

        <label htmlFor="product-name">
          Product Name *
        </label>

        <input
          id="product-name"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Enter product name"
          required
          disabled={submitting}
        />

      </div>


      {/* Description */}

      <div className="product-form-field">

        <label htmlFor="product-description">
          Product Description (optional)
        </label>

        <textarea
          id="product-description"
          value={description}
          onChange={(event) =>
            setDescription(event.target.value)
          }
          placeholder="Describe your product"
          rows={5}
          disabled={submitting}
        />

      </div>


      {/* Product Highlights */}

      <div className="product-form-field">

        <div className="product-highlights-header">

          <label>Product Highlights (optional)</label>

          <span className="product-highlights-count">
            {highlights.length}/10
          </span>

        </div>


        <p className="product-field-hint">
          Add important product features, materials,
          finishes or care information.
        </p>


        <div className="product-highlights-list">

          {highlights.map((highlight, index) => (

            <div
              className="product-highlight-row"
              key={index}
            >

              <input
                type="text"
                aria-label={`Product highlight ${index + 1}`}
                value={highlight}
                onChange={(event) =>
                  handleHighlightChange(
                    index,
                    event.target.value
                  )
                }
                data-group="highlight" required placeholder={`Highlight ${index + 1}`}
                maxLength={150}
                disabled={submitting}
              />

              <button
                type="button"
                className="product-highlight-remove"
                onClick={() =>
                  handleRemoveHighlight(index)
                }
                disabled={submitting}
                aria-label={`Remove highlight ${index + 1}`}
              >
                Remove
              </button>

            </div>

          ))}

        </div>


        <button
          type="button"
          className="product-highlight-add"
          onClick={handleAddHighlight}
          disabled={
            submitting || highlights.length >= 10
          }
        >
          + Add Highlight
        </button>


        <p className="product-field-hint">
          Maximum 10 highlights.
          Each highlight can contain up to 150 characters.
        </p>

      </div>


      <h3 className="admin-section-title">Category and pricing</h3>

      <div className="product-form-field">

        <label htmlFor="product-category">
          Category *
        </label>

        <select
          id="product-category"
          value={category}
          onChange={(event) =>
            setCategory(event.target.value)
          }
          required
          disabled={submitting}
        >

          <option value="">Select Category</option>

          {categories.map((item) => (

            <option key={item._id} value={item._id}>
              {item.name}
            </option>

          ))}

        </select>

      </div>


      {/* Product Type */}

      <div className="product-form-field">

        <label htmlFor="product-type">
          Product Type
        </label>

        <select
          id="product-type"
          value={hasVariants ? "variable" : "simple"}
          onChange={(event) =>
            handleProductTypeChange(event.target.value)
          }
          disabled={submitting}
        >

          <option value="simple">
            Simple Product (No Variants)
          </option>

          <option value="variable">
            Variable Product (With Variants)
          </option>

        </select>

      </div>


      {/* Simple Product Pricing */}

      {!hasVariants && (

        <div className="product-simple-inventory">

          <div className="product-form-field">

            <label htmlFor="product-price">
              Original Price (₹) *
            </label>

            <input
              id="product-price"
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={(event) =>
                setPrice(event.target.value)
              }
              placeholder="Enter product price"
              required
              disabled={submitting}
            />

          </div>


          <div className="product-form-field">

            <label htmlFor="product-stock">
              Stock Quantity *
            </label>

            <input
              id="product-stock"
              type="number"
              min="0"
              step="1"
              value={stock}
              onChange={(event) =>
                setStock(event.target.value)
              }
              placeholder="Available units"
              required
              disabled={submitting}
            />

          </div>

        </div>

      )}


      {/* Discount Management */}

      <div className="product-form-field">

        <label htmlFor="product-discount">
          Discount Percentage (%) *
        </label>

        <input
          id="product-discount"
          type="number"
          min="0"
          max="100"
          step="any"
          value={discountPercentage}
          onChange={(event) => {

            setDiscountPercentage(event.target.value);

            setValidationError("");

          }}
          placeholder="Enter discount percentage"
          required
          disabled={submitting}
        />


        <p className="product-field-hint">

          {hasVariants
            ? "This discount applies to every product variant."
            : "Enter 0 to remove the product discount."}

        </p>


        {!isValidDiscount && (

          <p className="product-form-error">
            Enter a valid discount between 0 and 100%.
          </p>

        )}

      </div>


      {/* Simple Product Selling Price Preview */}

      {!hasVariants && sellingPrice !== null && (

        <div className="product-discount-preview">

          <div className="product-discount-preview-row">

            <span>Original Price</span>

            <strong>
              ₹{formatPrice(price)}
            </strong>

          </div>


          <div className="product-discount-preview-row">

            <span>Discount</span>

            <strong>
              {numericDiscount}%
            </strong>

          </div>


          <div className="product-discount-preview-row">

            <span>Customer Savings</span>

            <strong>
              ₹{formatPrice(Number(price) - sellingPrice)}
            </strong>

          </div>


          <div className="product-discount-preview-total">

            <span>Final Selling Price</span>

            <strong>
              ₹{formatPrice(sellingPrice)}
            </strong>

          </div>


          {numericDiscount === 100 && (

            <p className="product-free-price-notice">
              A 100% discount makes this product free.
            </p>

          )}

        </div>

      )}


      {/* Variable Product Options */}

      {hasVariants && (

        <ProductVariants

          options={options}

          variants={variants}

          onOptionsChange={setOptions}

          onVariantsChange={setVariants}

          discountPercentage={
            isValidDiscount ? numericDiscount : null
          }

          disabled={submitting}

        />

      )}


      {/* Product Images */}
      {product && (
        <label>
          Reason for stock changes (required when quantities change)
          <input value={stockReason} onChange={(e) => setStockReason(e.target.value)}
            maxLength={500} disabled={submitting} placeholder="Physical inventory correction" />
        </label>
      )}

      <ProductImageUploader

        existingImages={product?.images ?? []}

        onChange={setImages}

        onRemoveImagesChange={setRemoveImages}

        disabled={submitting}

      />


      {/* Publication Status */}

      <div className="product-form-field">

        <label>
          Publication Status
        </label>

        <label className="product-publish-toggle">

          <input
            type="checkbox"
            checked={isPublished}
            onChange={(event) =>
              setIsPublished(event.target.checked)
            }
            disabled={submitting}
          />

          Publish this product

        </label>

      </div>


      {/* Validation Error */}

      {validationError && (

        <p className="product-form-error">
          {validationError}
        </p>

      )}


      {/* Form Actions */}

      <div className="product-form-actions">

        <button
          type="submit"
          disabled={submitting}
        >

          {submitting
            ? "Saving..."
            : product
              ? "Update Product"
              : "Create Product"}

        </button>


        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>

      </div>

    </Form>

  );

}

export default ProductForm;
