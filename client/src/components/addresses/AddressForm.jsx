
import { useId, useState } from "react";

import "../../styles/address-form.css";


// ------------------------------------
// Empty Address Form
// ------------------------------------

const emptyForm = {
  fullName: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  isDefault: false,
};


// ------------------------------------
// Address Fields
// ------------------------------------

const addressFields = [

  ["fullName", "FULL NAME"],

  ["phone", "PHONE NUMBER"],

  ["addressLine1", "ADDRESS LINE 1"],

  ["addressLine2", "ADDRESS LINE 2 (OPTIONAL)"],

  ["city", "CITY"],

  ["state", "STATE"],

  ["postalCode", "PIN CODE"],

];


// ------------------------------------
// Reusable Address Form
// ------------------------------------

const AddressForm = ({
  address = null,
  onSubmit,
  onCancel,
  saving = false,
  error = "",
}) => {

  const formId = useId();

  const isEditing = Boolean(address?._id);


  // Initialize form with existing address
  // details when editing.

  const [form, setForm] = useState(() => ({

    ...emptyForm,

    fullName: address?.fullName ?? "",

    phone: address?.phone ?? "",

    addressLine1: address?.addressLine1 ?? "",

    addressLine2: address?.addressLine2 ?? "",

    city: address?.city ?? "",

    state: address?.state ?? "",

    postalCode: address?.postalCode ?? "",

    isDefault: address?.isDefault === true,

  }));


  // ------------------------------------
  // Handle Input Changes
  // ------------------------------------

  const handleChange = (e) => {

    const {
      name,
      value,
      type,
      checked,
    } = e.target;


    setForm((previousForm) => ({

      ...previousForm,

      [name]:
        type === "checkbox"
          ? checked
          : value,

    }));

  };


  // ------------------------------------
  // Handle Form Submission
  // ------------------------------------

  const handleSubmit = async (e) => {

    e.preventDefault();

    if (saving) {
      return;
    }


    const addressData = {

      fullName: form.fullName.trim(),

      phone: form.phone.trim(),

      addressLine1: form.addressLine1.trim(),

      addressLine2: form.addressLine2.trim(),

      city: form.city.trim(),

      state: form.state.trim(),

      postalCode: form.postalCode.trim(),

    };


    // Default address selection is supported
    // only during address creation.

    if (!isEditing) {

      addressData.isDefault = form.isDefault;

    }


    await onSubmit(addressData);

  };


  // ------------------------------------
  // Render Address Form
  // ------------------------------------

  return (

    <form
      className="shared-address-form"
      onSubmit={handleSubmit}
    >

      {error && (

        <p
          className="shared-address-form-error"
          role="alert"
        >
          {error}
        </p>

      )}


      <fieldset
        className="shared-address-fieldset"
        disabled={saving}
      >

        <div className="shared-address-form-grid">

          {addressFields.map(([name, label]) => (

            <div
              key={name}
              className={`shared-address-field ${
                name.startsWith("addressLine")
                  ? "shared-address-field-wide"
                  : ""
              }`}
            >

              <label htmlFor={`${formId}-${name}`}>
                {label}
              </label>


              <input
                id={`${formId}-${name}`}
                name={name}
                type={name === "phone" ? "tel" : "text"}
                value={form[name]}
                onChange={handleChange}
                inputMode={
                  ["phone", "postalCode"].includes(name)
                    ? "numeric"
                    : "text"
                }
                maxLength={
                  name === "phone"
                    ? 10
                    : name === "postalCode"
                      ? 6
                      : undefined
                }
                pattern={
                  name === "phone"
                    ? "[6-9][0-9]{9}"
                    : name === "postalCode"
                      ? "[1-9][0-9]{5}"
                      : undefined
                }
                required={name !== "addressLine2"}
              />

            </div>

          ))}


          {/* Delivery Country */}

          <div className="shared-address-field">

            <label htmlFor={`${formId}-country`}>
              COUNTRY
            </label>

            <input
              id={`${formId}-country`}
              type="text"
              value="India"
              readOnly
            />

          </div>

        </div>


        {/* Default Address Selection */}

        {!isEditing && (

          <label className="shared-address-default">

            <input
              type="checkbox"
              name="isDefault"
              checked={form.isDefault}
              onChange={handleChange}
            />

            <span>
              Set as my default delivery address
            </span>

          </label>

        )}

      </fieldset>


      {/* Form Actions */}

      <div className="shared-address-form-actions">

        <button
          type="button"
          className="shared-address-cancel-button"
          onClick={onCancel}
          disabled={saving}
        >
          CANCEL
        </button>


        <button
          type="submit"
          className="shared-address-save-button"
          disabled={saving}
        >

          {saving

            ? "SAVING..."

            : isEditing

              ? "SAVE CHANGES"

              : "SAVE ADDRESS"

          }

        </button>

      </div>

    </form>

  );

};

export default AddressForm;
