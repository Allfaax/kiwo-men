import { ask } from "../../utils/confirm";
import { feedback as notify } from "../../utils/notify";

import { useEffect, useState, useRef } from "react";

import {
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
} from "../../services/address.services";

import AddressForm from "../../components/addresses/AddressForm";

// ------------------------------------
// Account Addresses Page
// ------------------------------------

export default function AccountAddresses() {
  const [addresses, setAddresses] = useState([]);

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [busyId, setBusyId] = useState(null);

  // Address form state.

  const [showForm, setShowForm] = useState(false);

  const [editingAddress, setEditingAddress] = useState(null);

  // Error and success messages.

  const [error, setError] = useState("");

  const [formError, setFormError] = useState("");

  const [message, setMessage] = useState("");

  // Prevent duplicate mutation requests.

  const mutationLock = useRef(false);

  // ------------------------------------
  // Load Saved Addresses
  // ------------------------------------

  useEffect(() => {
    let active = true;

    async function loadAddresses() {
      try {
        const result = await getAddresses();

        if (active) {
          setAddresses(result.data || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadAddresses();

    return () => {
      active = false;
    };
  }, []);

  // ------------------------------------
  // Refresh Addresses
  // ------------------------------------

  const refreshAddresses = async () => {
    const result = await getAddresses();

    setAddresses(result.data || []);
  };

  // ------------------------------------
  // Open Add Address Form
  // ------------------------------------

  const openAddForm = () => {
    if (mutationLock.current) {
      return;
    }

    setEditingAddress(null);

    setError("");

    setFormError("");

    setMessage("");

    setShowForm(true);
  };

  // ------------------------------------
  // Open Edit Address Form
  // ------------------------------------

  const openEditForm = (address) => {
    if (mutationLock.current) {
      return;
    }

    setEditingAddress(address);

    setError("");

    setFormError("");

    setMessage("");

    setShowForm(true);
  };

  // ------------------------------------
  // Close Address Form
  // ------------------------------------

  const closeForm = () => {
    setShowForm(false);

    setEditingAddress(null);

    setFormError("");
  };

  // ------------------------------------
  // Save Address
  // ------------------------------------

  const handleSubmit = async (addressData) => {
    if (mutationLock.current) {
      return;
    }

    mutationLock.current = true;

    setFormError("");

    setError("");

    setMessage("");

    setSaving(true);

    try {
      // Update existing address.

      if (editingAddress) {
        await updateAddress(editingAddress._id, addressData);

        notify.success("Address updated successfully.");
      }

      // Create new address.
      else {
        await addAddress(addressData);

        notify.success("Address added successfully.");
      }

      // Close the form after a successful save.

      closeForm();

      // Refresh the saved addresses.

      try {
        await refreshAddresses();
      } catch {
        setError(
          "Address saved, but the address list could not be refreshed. Please reload the page.",
        );
      }
    } catch (err) {
      setFormError(err.message || "Unable to save address");
    } finally {
      setSaving(false);

      mutationLock.current = false;
    }
  };

  // ------------------------------------
  // Delete Address
  // ------------------------------------

  const handleDelete = async (addressId) => {
    if (mutationLock.current) {
      return;
    }

    const confirmed = await ask(
      "Are you sure you want to delete this address?",
    );

    if (!confirmed) {
      return;
    }

    mutationLock.current = true;

    setError("");

    setMessage("");

    setBusyId(addressId);

    try {
      await deleteAddress(addressId);

      // Remove the deleted address locally.

      setAddresses((previousAddresses) =>
        previousAddresses.filter((address) => address._id !== addressId),
      );

      // Close the form if this address
      // was being edited.

      if (editingAddress?._id === addressId) {
        closeForm();
      }

      notify.success("Address deleted successfully.");

      try {
        await refreshAddresses();
      } catch {
        setError(
          "Address deleted, but the address list could not be refreshed.",
        );
      }
    } catch (err) {
      setError(err.message || "Unable to delete address");
    } finally {
      setBusyId(null);

      mutationLock.current = false;
    }
  };

  // ------------------------------------
  // Set Default Address
  // ------------------------------------

  const handleSetDefault = async (addressId) => {
    if (mutationLock.current) {
      return;
    }

    mutationLock.current = true;

    setError("");

    setMessage("");

    setBusyId(addressId);

    try {
      await setDefaultAddress(addressId);

      // Update the local default address.

      setAddresses((previousAddresses) =>
        previousAddresses.map((address) => ({
          ...address,

          isDefault: address._id === addressId,
        })),
      );

      notify.success("Default address updated.");

      try {
        await refreshAddresses();
      } catch {
        setError(
          "Default address updated, but the address list could not be refreshed.",
        );
      }
    } catch (err) {
      setError(err.message || "Unable to update default address");
    } finally {
      setBusyId(null);

      mutationLock.current = false;
    }
  };

  // ------------------------------------
  // Render Account Addresses Page
  // ------------------------------------

  return (
    <section className="account-profile-page">
      {/* Page Header */}

      <header className="profile-page-header">
        <div>
          <p className="account-eyebrow">ACCOUNT / DELIVERY DETAILS</p>

          <h1>My Addresses</h1>

          <p className="account-subtitle">
            Manage your saved delivery destinations.
          </p>
        </div>

        <button
          type="button"
          className="account-primary-button"
          onClick={showForm ? closeForm : openAddForm}
          disabled={saving || busyId !== null}
        >
          {showForm ? "CANCEL" : "Add new address"}
        </button>
      </header>

      {/* Success Message */}

      {message && (
        <p className="account-inline-message success" role="status">
          {message}
        </p>
      )}

      {/* Error Message */}

      {error && (
        <p className="account-inline-message error" role="alert">
          {error}
        </p>
      )}

      {/* Reusable Address Form */}

      {showForm && (
        <AddressForm key={editingAddress?._id ?? "new-address"} address={editingAddress} onClose={closeForm} onSubmit={handleSubmit} saving={saving || busyId !== null} error={formError} />
      )}

      {/* Loading State */}

      {loading ? (
        <p className="account-subtitle">Loading addresses...</p>
      ) : addresses.length === 0 ? (
        /* Empty Address State */

        <div className="profile-card address-empty-state">
          <h2>No saved addresses yet</h2>

          <p>Add a delivery address to make checkout easier.</p>

          <button
            type="button"
            className="account-outline-button"
            onClick={openAddForm}
            disabled={saving || busyId !== null}
          >
            ADD YOUR FIRST ADDRESS
          </button>
        </div>
      ) : (
        /* Saved Address Cards */

        <div className="address-card-grid">
          {addresses.map((address) => (
            <article
              key={address._id}
              className={`address-card ${
                address.isDefault ? "address-card-default" : ""
              }`}
            >
              <div className="address-card-top">
                <h3>{address.fullName}</h3>

                {address.isDefault && (
                  <span className="address-default-badge">DEFAULT</span>
                )}
              </div>

              <div className="address-card-details">
                <p>{address.addressLine1}</p>

                {address.addressLine2 && <p>{address.addressLine2}</p>}

                <p>
                  {address.city}, {address.state} - {address.postalCode}
                </p>

                <p>{address.country || "India"}</p>

                <p className="address-phone">+91 {address.phone}</p>
              </div>

              {/* Address Actions */}

              <div className="address-card-actions">
                <button
                  type="button"
                  onClick={() => openEditForm(address)}
                  disabled={busyId !== null || saving}
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(address._id)}
                  disabled={busyId !== null || saving}
                >
                  Remove
                </button>

                {!address.isDefault && (
                  <button
                    type="button"
                    onClick={() => handleSetDefault(address._id)}
                    disabled={busyId !== null || saving}
                  >
                    Set default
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
