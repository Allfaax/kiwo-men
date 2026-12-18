import { feedback as notify } from "../../utils/notify";
import { useState } from "react";
import AddressForm from "../addresses/AddressForm";
import { addAddress, updateAddress } from "../../services/address.services";

export default function Delivery({
  addresses,
  selected,
  disabled,
  select,
  saved,
  editing,
  setEditing,
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function submit(values) {
    setError("");
    setSaving(true);
    try {
      const result = editing._id
        ? await updateAddress(editing._id, values)
        : await addAddress(values);
      notify.success("Delivery address saved.");
      saved(result.data);
      setEditing(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="checkout-panel">
      <h2>01 / Delivery in India</h2>
      {editing && (
        <AddressForm
          key={editing._id || "new"}
          address={editing._id ? editing : null}
          saving={saving}
          error={error}
          onSubmit={submit}
          onClose={() => setEditing(null)}
        />
      )}
      {addresses.map((a) => (
        <article className="checkout-row checkout-option" key={a._id}>
          <label>
            <input
              type="radio"
              disabled={disabled}
              name="address"
              checked={selected === a._id}
              onChange={() => select(a._id)}
            />
            <strong>{a.fullName}</strong> · {a.phone}
            <p>
              {[a.addressLine1, a.addressLine2, a.city, a.state, a.postalCode]
                .filter(Boolean)
                .join(", ")}
            </p>
          </label>
          <button
            disabled={disabled}
            onClick={() => {
              setError("");
              setEditing(a);
            }}
          >
            Edit
          </button>
        </article>
      ))}
      <button
        disabled={disabled}
        onClick={() => {
          setError("");
          setEditing({});
        }}
      >
        + Add address
      </button>
    </section>
  );
}
