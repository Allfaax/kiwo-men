import Form from "../../components/Form";

import Modal from "../Modal";
import { useEffect, useId, useRef, useState } from "react";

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
  ["fullName", "Full name", "Enter your full name", "name"],
  ["phone", "Phone number", "Enter your mobile number", "tel-national"],
  [
    "addressLine1",
    "Address line 1",
    "House number, building, street",
    "address-line1",
  ],
  [
    "addressLine2",
    "Address line 2 (optional)",
    "Apartment, locality or landmark",
    "address-line2",
  ],
  ["city", "City", "Enter city", "address-level2"],
  ["state", "State", "Enter state", "address-level1"],
  ["postalCode", "PIN code", "Enter 6-digit PIN code", "postal-code"],
];

// ------------------------------------
// Reusable Address Form
// ------------------------------------

const AddressForm = ({
  address = null,

  onSubmit,
  onClose,
  saving = false,
  error = "",
}) => {
  const formId = useId();
  const feedback = useRef(null);
  useEffect(() => {
    if (error) feedback.current?.focus();
  }, [error]);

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
    const { name, value, type, checked } = e.target;

    setForm((previousForm) => ({
      ...previousForm,

      [name]: type === "checkbox" ? checked : value,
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

  const title = isEditing ? "Edit Address" : "Add New Address";
  return (
    <Modal
      className="account-address-modal"
      label={title}
      busy={saving}
      onClose={onClose}
    >
      {(close) => (
        <div className="profile-card">
          <div className="profile-card-heading">
            <h2>{title}</h2>
            <p>Fields marked * are required.</p>
          </div>
          <Form className="shared-address-form" onSubmit={handleSubmit}>
            <div className="address-fields-scroll">
              {error && (
                <p
                  ref={feedback}
                  tabIndex={-1}
                  className="shared-address-form-error"
                  role="alert"
                >
                  {error}
                </p>
              )}

              <fieldset className="shared-address-fieldset" disabled={saving}>
                <div className="shared-address-form-grid">
                  {addressFields.map(([name, label, hint, autocomplete]) => (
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
                        {name !== "addressLine2" && (
                          <span aria-hidden="true"> *</span>
                        )}
                      </label>

                      {name === "phone" && (
                        <span className="address-prefix" aria-hidden="true">
                          +91
                        </span>
                      )}
                      <input
                        placeholder={hint}
                        autoComplete={autocomplete}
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
                        required={name !== "addressLine2"}
                      />
                    </div>
                  ))}

                  {/* Delivery Country */}

                  <div className="shared-address-field">
                    <label htmlFor={`${formId}-country`}>Country</label>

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

                    <span>Set as my default delivery address</span>
                  </label>
                )}
              </fieldset>
            </div>

            {/* Form Actions */}

            <div className="shared-address-form-actions">
              <button
                type="button"
                className="shared-address-cancel-button"
                onClick={close}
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
                    : "SAVE ADDRESS"}
              </button>
            </div>
          </Form>
        </div>
      )}
    </Modal>
  );
};

export default AddressForm;
