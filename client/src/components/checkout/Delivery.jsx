import { useState } from "react";
import AddressForm from "../addresses/AddressForm";
import { addAddress, updateAddress } from "../../services/address.services";

export default function Delivery({
  addresses,
  selected,
  select,
  saved,
  editing,
  setEditing,
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function submit(values) {
    setSaving(true);
    try {
      const result = editing._id
        ? await updateAddress(editing._id, values)
        : await addAddress(values);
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
      {editing ? (
        <AddressForm
          address={editing._id ? editing : null}
          saving={saving}
          error={error}
          onSubmit={submit}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <>
          {addresses.map((a) => (
            <article className="checkout-row checkout-option" key={a._id}>
              <label>
                <input
                  type="radio"
                  name="address"
                  checked={selected === a._id}
                  onChange={() => select(a._id)}
                />
                <strong>{a.fullName}</strong> · {a.phone}
                <p>
                  {[
                    a.addressLine1,
                    a.addressLine2,
                    a.city,
                    a.state,
                    a.postalCode,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </label>
              <button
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
            onClick={() => {
              setError("");
              setEditing({});
            }}
          >
            + Add address
          </button>
        </>
      )}
    </section>
  );
}
