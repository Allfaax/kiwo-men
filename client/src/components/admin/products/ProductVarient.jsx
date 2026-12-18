import { useState } from "react";

function ProductVariants({
  options,
  variants,
  onOptionsChange,
  onVariantsChange,
  disabled = false,
}) {
  const [error, setError] = useState("");

  const [generatedOptionsSignature, setGeneratedOptionsSignature] =
    useState(() => JSON.stringify(options));

  const currentOptionsSignature = JSON.stringify(options);

  const variantsOutdated =
    variants.length > 0 &&
    generatedOptionsSignature !== currentOptionsSignature;


  // ------------------------------------
  // Option Management
  // ------------------------------------

  const handleAddOption = () => {
    onOptionsChange([
      ...options,
      {
        name: "",
        values: [""],
      },
    ]);

    setError("");
  };


  const handleOptionNameChange = (index, value) => {
    const updatedOptions = options.map((option, optionIndex) =>
      optionIndex === index
        ? { ...option, name: value }
        : option
    );

    onOptionsChange(updatedOptions);
  };


  const handleRemoveOption = (index) => {
    const updatedOptions = options.filter(
      (_, optionIndex) => optionIndex !== index
    );

    onOptionsChange(updatedOptions);
    setError("");
  };


  // ------------------------------------
  // Option Value Management
  // ------------------------------------

  const handleAddValue = (optionIndex) => {
    const updatedOptions = options.map((option, index) =>
      index === optionIndex
        ? {
            ...option,
            values: [...option.values, ""],
          }
        : option
    );

    onOptionsChange(updatedOptions);
  };


  const handleValueChange = (
    optionIndex,
    valueIndex,
    value
  ) => {
    const updatedOptions = options.map((option, index) => {
      if (index !== optionIndex) {
        return option;
      }

      const updatedValues = option.values.map(
        (currentValue, currentIndex) =>
          currentIndex === valueIndex
            ? value
            : currentValue
      );

      return {
        ...option,
        values: updatedValues,
      };
    });

    onOptionsChange(updatedOptions);
  };


  const handleRemoveValue = (optionIndex, valueIndex) => {
    const updatedOptions = options.map((option, index) => {
      if (index !== optionIndex) {
        return option;
      }

      return {
        ...option,
        values: option.values.filter(
          (_, currentIndex) => currentIndex !== valueIndex
        ),
      };
    });

    onOptionsChange(updatedOptions);
  };


  // ------------------------------------
  // Variant Combination Key
  // ------------------------------------

  const getVariantKey = (attributes) => {
    return JSON.stringify(
      attributes
        .map((attribute) => [
          attribute.name.trim().toLowerCase(),
          attribute.value.trim().toLowerCase(),
        ])
        .sort(([a], [b]) => a.localeCompare(b))
    );
  };


  // ------------------------------------
  // Generate All Combinations
  // ------------------------------------

  const generateCombinations = (validOptions) => {
    let combinations = [[]];

    validOptions.forEach((option) => {
      const nextCombinations = [];

      combinations.forEach((combination) => {
        option.values.forEach((value) => {
          nextCombinations.push([
            ...combination,
            {
              name: option.name,
              value,
            },
          ]);
        });
      });

      combinations = nextCombinations;
    });

    return combinations;
  };


  // ------------------------------------
  // Generate Variants
  // ------------------------------------

  const handleGenerateVariants = () => {
    setError("");

    if (options.length === 0) {
      setError("Add at least one product option.");
      return;
    }

    const validOptions = options.map((option) => ({
      name: option.name.trim(),
      values: option.values.map((value) => value.trim()),
    }));


    // Validate option names.

    if (validOptions.some((option) => !option.name)) {
      setError("Every option must have a name.");
      return;
    }


    // Prevent duplicate option names.

    const optionNames = validOptions.map((option) =>
      option.name.toLowerCase()
    );

    if (new Set(optionNames).size !== optionNames.length) {
      setError("Option names must be unique.");
      return;
    }


    // Validate option values.

    for (const option of validOptions) {
      if (
        option.values.length === 0 ||
        option.values.some((value) => !value)
      ) {
        setError(
          `Every value in "${option.name}" must be filled in.`
        );
        return;
      }

      const normalizedValues = option.values.map((value) =>
        value.toLowerCase()
      );

      if (
        new Set(normalizedValues).size !==
        normalizedValues.length
      ) {
        setError(
          `Duplicate values are not allowed in "${option.name}".`
        );
        return;
      }
    }


    // Create combinations.

    const combinations = generateCombinations(validOptions);


    // Preserve existing prices and stock
    // for combinations that still exist.

    const existingVariants = new Map(
      variants.map((variant) => [
        getVariantKey(variant.attributes),
        variant,
      ])
    );


    const generatedVariants = combinations.map((attributes) => {
      const existingVariant = existingVariants.get(
        getVariantKey(attributes)
      );

      return {
        attributes,

        price: existingVariant?.price ?? 0,

        stock: existingVariant?.stock ?? 0,
      };
    });


    onOptionsChange(validOptions);
    onVariantsChange(generatedVariants);

    setGeneratedOptionsSignature(
      JSON.stringify(validOptions)
    );
  };


  // ------------------------------------
  // Update Variant Price / Stock
  // ------------------------------------

  const handleVariantChange = (
    index,
    field,
    value
  ) => {
    const updatedVariants = variants.map(
      (variant, variantIndex) => {
        if (variantIndex !== index) {
          return variant;
        }

        return {
          ...variant,
          [field]:
            value === ""
              ? ""
              : Number(value),
        };
      }
    );

    onVariantsChange(updatedVariants);
  };


  // ------------------------------------
  // Render
  // ------------------------------------

  return (
    <div className="product-variants">

      <div className="product-variants-heading">
        <h3>Product Variants</h3>

        <p>
          Add custom options such as Size, Material,
          Colour, Finish or any other attribute.
        </p>
      </div>


      {/* Options */}

      <div className="product-variant-options">

        {options.map((option, optionIndex) => (

          <div
            className="product-variant-option"
            key={optionIndex}
          >

            <div className="product-variant-option-header">

              <h4>Option {optionIndex + 1}</h4>

              <button
                type="button"
                onClick={() => handleRemoveOption(optionIndex)}
                disabled={disabled}
              >
                Remove Option
              </button>

            </div>


            {/* Option Name */}

            <div className="product-form-field">

              <label>
                Option Name
              </label>

              <input
                type="text"
                aria-label={`Option ${optionIndex+1} name`} data-group="option" required value={option.name}
                onChange={(event) =>
                  handleOptionNameChange(
                    optionIndex,
                    event.target.value
                  )
                }
                placeholder="Example: Size, Material, Colour"
                disabled={disabled}
              />

            </div>


            {/* Option Values */}

            <div className="product-variant-values">

              <label>
                Option Values
              </label>

              {option.values.map((value, valueIndex) => (

                <div
                  className="product-variant-value-row"
                  key={valueIndex}
                >

                  <input
                    type="text"
                    value={value}
                    onChange={(event) =>
                      handleValueChange(
                        optionIndex,
                        valueIndex,
                        event.target.value
                      )
                    }
                    aria-label={`Value for option ${optionIndex+1}`} data-group={"value-"+option.name} required placeholder="Enter option value"
                    disabled={disabled}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      handleRemoveValue(
                        optionIndex,
                        valueIndex
                      )
                    }
                    disabled={disabled}
                  >
                    Remove
                  </button>

                </div>

              ))}


              <button
                type="button"
                onClick={() => handleAddValue(optionIndex)}
                disabled={disabled}
              >
                + Add Value
              </button>

            </div>

          </div>

        ))}

      </div>


      {/* Add Option */}

      <button
        type="button"
        className="product-add-option-button"
        onClick={handleAddOption}
        disabled={disabled}
      >
        + Add Custom Option
      </button>


      {/* Generate Variants */}

      {options.length > 0 && (

        <button
          type="button"
          className="product-generate-variants-button"
          onClick={handleGenerateVariants}
          disabled={disabled}
        >
          Generate / Update Variants
        </button>

      )}


      {/* Validation Error */}

      {error && (
        <p className="product-variant-error">
          {error}
        </p>
      )}


      {/* Outdated Variants Warning */}

      {variantsOutdated && (

        <p className="product-variant-warning">
          Your options have changed. Generate variants again
          before saving the product.
        </p>

      )}


      {/* Generated Variant List */}

      {variants.length > 0 && (

        <div className="product-variant-list">

          <div className="product-variant-list-heading">
            <h4>Generated Variants</h4>

            <span>
              {variants.length} variants
            </span>
          </div>


          <div className="product-variant-table-container" role="region" aria-label="Variant prices and stock" tabIndex={0}>

            <table className="product-variant-table">

              <thead>
                <tr>
                  <th>Variant</th>
                  <th>Price (₹)</th>
                  <th>Stock</th>
                </tr>
              </thead>

              <tbody>

                {variants.map((variant, index) => (

                  <tr key={getVariantKey(variant.attributes)}>

                    <td>
                      {variant.attributes.map((attribute) => (
                        `${attribute.name}: ${attribute.value}`
                      )).join(" / ")}
                    </td>

                    <td>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        aria-label={`Price for variant ${index+1}`} placeholder="Price" required value={variant.price}
                        onChange={(event) =>
                          handleVariantChange(
                            index,
                            "price",
                            event.target.value
                          )
                        }
                        disabled={disabled}
                      />
                    </td>

                    <td>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        aria-label={`Stock for variant ${index+1}`} placeholder="Units" required value={variant.stock}
                        onChange={(event) =>
                          handleVariantChange(
                            index,
                            "stock",
                            event.target.value
                          )
                        }
                        disabled={disabled}
                      />
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        </div>

      )}

    </div>
  );
}

export default ProductVariants;
