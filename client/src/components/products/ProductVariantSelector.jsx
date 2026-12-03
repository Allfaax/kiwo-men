
function ProductVariantSelector({
  options = [],
  variants = [],
  selectedOptions = {},
  onSelect,
}) {

  // ------------------------------------
  // Check Option Availability
  // ------------------------------------

  const isOptionAvailable = (optionName, optionValue) => {

    const nextSelection = {
      ...selectedOptions,
      [optionName]: optionValue,
    };

    return variants.some((variant) => {

      if (variant.availability !== "in_stock") {
        return false;
      }

      return Object.entries(nextSelection).every(
        ([name, value]) =>
          variant.attributes.some(
            (attribute) =>
              attribute.name === name &&
              attribute.value === value
          )
      );

    });

  };


  // ------------------------------------
  // Render
  // ------------------------------------

  return (

    <div className="details-variant-selector">

      {options.map((option) => (

        <fieldset
          className="details-variant-group"
          key={option.name}
        >

          <legend className="details-variant-label">

            {option.name}

            <span>
              {selectedOptions[option.name] ||
                "Not selected"}
            </span>

          </legend>


          <div className="details-variant-values">

            {option.values.map((value) => {

              const isSelected =
                selectedOptions[option.name] === value;

              const isAvailable =
                isOptionAvailable(option.name, value);


              return (

                <button
                  type="button"
                  key={value}
                  className={[
                    "details-variant-button",
                    isSelected ? "selected" : "",
                    !isAvailable ? "unavailable" : "",
                  ].filter(Boolean).join(" ")}
                  onClick={() =>
                    onSelect(option.name, value)
                  }
                  aria-pressed={isSelected}
                  aria-label={
                    `${option.name}: ${value}` +
                    (!isAvailable
                      ? " — unavailable with current selection"
                      : "")
                  }
                >

                  {value}

                </button>

              );

            })}

          </div>

        </fieldset>

      ))}

    </div>

  );

}

export default ProductVariantSelector;
