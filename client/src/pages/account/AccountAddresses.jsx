
import { useEffect, useState } from "react";
import {
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
} from "../../services/address.services";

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

export default function AccountAddresses() {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ ...emptyForm });

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadAddresses() {
      try {
        const result = await getAddresses();
        if (active) setAddresses(result.data || []);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAddresses();

    return () => {
      active = false;
    };
  }, []);

  const refreshAddresses = async () => {
    const result = await getAddresses();
    setAddresses(result.data || []);
  };

  const openAddForm = () => {
    setForm({ ...emptyForm });
    setEditingId(null);
    setError("");
    setMessage("");
    setShowForm(true);
  };

  const openEditForm = (address) => {
    setForm({
      fullName: address.fullName,
      phone: address.phone,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2 || "",
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      isDefault: address.isDefault,
    });

    setEditingId(address._id);
    setError("");
    setMessage("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm({ ...emptyForm });
    setError("");
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);

    try {
      if (editingId) {
        const { isDefault, ...updates } = form;
        await updateAddress(editingId, updates);
        setMessage("Address updated successfully.");
      } else {
        await addAddress(form);
        setMessage("Address added successfully.");
      }

      await refreshAddresses();
      closeForm();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (addressId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this address?"
    );

    if (!confirmed) return;

    setError("");
    setMessage("");
    setBusyId(addressId);

    try {
      await deleteAddress(addressId);
      await refreshAddresses();
      setMessage("Address deleted successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleSetDefault = async (addressId) => {
    setError("");
    setMessage("");
    setBusyId(addressId);

    try {
      await setDefaultAddress(addressId);
      await refreshAddresses();
      setMessage("Default address updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="account-profile-page">
      <header className="profile-page-header">
        <div>
          <p className="account-eyebrow">
            ACCOUNT / DELIVERY DETAILS
          </p>
          <h1>My Addresses</h1>
          <p className="account-subtitle">
            Manage your saved delivery destinations.
          </p>
        </div>

        <button
          type="button"
          className="account-primary-button"
          onClick={showForm ? closeForm : openAddForm}
          disabled={saving}
        >
          {showForm ? "CANCEL" : "+ ADD ADDRESS"}
        </button>
      </header>

      {message && (
        <p className="account-inline-message success" role="status">
          {message}
        </p>
      )}

      {error && (
        <p className="account-inline-message error" role="alert">
          {error}
        </p>
      )}

      {showForm && (
        <div className="profile-card">
          <div className="profile-card-heading">
            <div>
              <p className="profile-section-number">
                ADDRESS DETAILS
              </p>
              <h2>
                {editingId ? "Edit Address" : "Add New Address"}
              </h2>
              <p>Enter your delivery information below.</p>
            </div>
          </div>

          <form
            className="account-profile-form"
            onSubmit={handleSubmit}
          >
            <div className="address-form-grid">
              {[
                ["fullName", "FULL NAME"],
                ["phone", "PHONE NUMBER"],
                ["addressLine1", "ADDRESS LINE 1"],
                ["addressLine2", "ADDRESS LINE 2 (OPTIONAL)"],
                ["city", "CITY"],
                ["state", "STATE"],
                ["postalCode", "PIN CODE"],
              ].map(([name, label]) => (
                <div
                  className={`account-form-field ${
                    name.startsWith("addressLine")
                      ? "address-field-wide"
                      : ""
                  }`}
                  key={name}
                >
                  <label htmlFor={`address-${name}`}>
                    {label}
                  </label>

                  <input
                    id={`address-${name}`}
                    name={name}
                    type={name === "phone" ? "tel" : "text"}
                    value={form[name]}
                    onChange={handleChange}
                    maxLength={
                      name === "phone" ? 10 :
                      name === "postalCode" ? 6 : undefined
                    }
                    pattern={
                      name === "phone" ? "[6-9][0-9]{9}" :
                      name === "postalCode" ? "[1-9][0-9]{5}" :
                      undefined
                    }
                    required={name !== "addressLine2"}
                  />
                </div>
              ))}
            </div>

            {!editingId && (
              <label className="address-default-checkbox">
                <input
                  type="checkbox"
                  name="isDefault"
                  checked={form.isDefault}
                  onChange={handleChange}
                />
                Set as my default delivery address
              </label>
            )}

            <div className="profile-form-footer">
              <button
                type="button"
                className="account-outline-button"
                onClick={closeForm}
                disabled={saving}
              >
                CANCEL
              </button>

              <button
                type="submit"
                className="account-primary-button"
                disabled={saving}
              >
                {saving
                  ? "SAVING..."
                  : editingId
                    ? "SAVE CHANGES"
                    : "SAVE ADDRESS"}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <p className="account-subtitle">Loading addresses...</p>
      ) : addresses.length === 0 ? (
        <div className="profile-card address-empty-state">
          <h2>No saved addresses yet</h2>
          <p>
            Add a delivery address to make checkout easier.
          </p>
          <button
            type="button"
            className="account-outline-button"
            onClick={openAddForm}
          >
            ADD YOUR FIRST ADDRESS
          </button>
        </div>
      ) : (
        <div className="address-card-grid">
          {addresses.map((address) => (
            <article
              key={address._id}
              className={`address-card ${
                address.isDefault ? "address-card-default" : ""
              }`}
            >
              <div className="address-card-top">
                <span className="address-card-title">
                  DELIVERY ADDRESS
                </span>

                {address.isDefault && (
                  <span className="address-default-badge">
                    DEFAULT
                  </span>
                )}
              </div>

              <h3>{address.fullName}</h3>

              <div className="address-card-details">
                <p>{address.addressLine1}</p>
                {address.addressLine2 && (
                  <p>{address.addressLine2}</p>
                )}
                <p>
                  {address.city}, {address.state} -{" "}
                  {address.postalCode}
                </p>
                <p>{address.country || "India"}</p>
                <p className="address-phone">
                  +91 {address.phone}
                </p>
              </div>

              <div className="address-card-actions">
                <button
                  type="button"
                  onClick={() => openEditForm(address)}
                  disabled={busyId !== null || saving}
                >
                  EDIT
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(address._id)}
                  disabled={busyId !== null || saving}
                >
                  DELETE
                </button>

                {!address.isDefault && (
                  <button
                    type="button"
                    onClick={() => handleSetDefault(address._id)}
                    disabled={busyId !== null || saving}
                  >
                    SET DEFAULT
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
