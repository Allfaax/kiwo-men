import { useEffect, useState } from "react";
import { request } from "../../services/checkout";
import "../../styles/checkout.css";

const url = "admin/coupons";
const fields = {
  code: "Code",
  title: "Title",
  description: "Description",
  value: "Discount",
  minimum: "Minimum spend (₹)",
  maximum: "Discount cap (₹)",
  limit: "Total uses",
  expiresAt: "Expires (local time)",
};

function localDate(date) {
  if (!date) return "";
  const d = new Date(date);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

export default function Coupons() {
  const [list, setList] = useState([]);
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    request(url)
      .then(setList)
      .catch((e) => setError(e.message));
  }, []);

  async function save(event, remove) {
    event.preventDefault();
    if (remove && !window.confirm("Delete " + remove.code + "?")) return;
    setBusy(true);
    setError("");
    try {
      if (remove) await request(url + "/" + remove._id, undefined, "DELETE");
      else {
        const values = Object.fromEntries(new FormData(event.currentTarget));
        for (const key of ["value", "minimum", "maximum", "limit"])
          values[key] = values[key] === "" ? null : Number(values[key]);
        values.active = Boolean(values.active);
        values.expiresAt = new Date(values.expiresAt).toISOString();
        await request(
          edit ? url + "/" + edit._id : url,
          values,
          edit ? "PUT" : "POST",
        );
      }
      setEdit(null);
      if (!remove) event.target.reset();
      setList(await request(url));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="checkout">
      <h1>Coupons & offers</h1>
      <form
        className="checkout-panel"
        key={edit?._id || "new"}
        onSubmit={(e) => save(e)}
      >
        <h2>{edit ? "Edit coupon" : "Create coupon"}</h2>
        <div className="checkout-fields">
          <label>
            Discount type
            <select name="kind" defaultValue={edit?.kind}>
              <option value="fixed">Fixed (₹)</option>
              <option value="percent">Percentage</option>
            </select>
          </label>
          {Object.entries(fields).map(([name, label]) => {
            const type =
              name === "expiresAt"
                ? "datetime-local"
                : ["value", "minimum", "maximum", "limit"].includes(name)
                  ? "number"
                  : "text";
            return (
              <label key={name}>
                {label}
                <input
                  name={name}
                  type={type}
                  required={!["description", "maximum"].includes(name)}
                  min={type === "number" ? 0 : undefined}
                  step={
                    type === "number" && name !== "limit" ? "0.01" : undefined
                  }
                  defaultValue={
                    name === "expiresAt"
                      ? localDate(edit?.expiresAt)
                      : (edit?.[name] ?? (name === "minimum" ? 0 : ""))
                  }
                />
              </label>
            );
          })}
          <label>
            <input
              type="checkbox"
              name="active"
              defaultChecked={edit?.active ?? true}
            />{" "}
            Active
          </label>
        </div>
        <button className="checkout-primary" disabled={busy}>
          Save coupon
        </button>
        {edit && (
          <button type="button" onClick={() => setEdit(null)}>
            Cancel
          </button>
        )}
      </form>
      {error && <p role="alert">{error}</p>}
      {list.map((c) => (
        <article className="checkout-panel checkout-row" key={c._id}>
          <strong>
            {c.code} · {c.title}
          </strong>
          <span>
            {c.active ? "Active" : "Inactive"} · {c.used}/{c.limit} used or held
          </span>
          <button
            disabled={busy}
            onClick={() => {
              setEdit(c);
              window.scrollTo(0, 0);
            }}
          >
            Edit
          </button>
          <button disabled={busy || c.used > 0} onClick={(e) => save(e, c)}>
            Delete
          </button>
        </article>
      ))}
    </main>
  );
}
