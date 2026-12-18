import Modal from "../../components/Modal";
import { ask } from "../../utils/confirm";
import { feedback as notify } from "../../utils/notify";
import Form from "../../components/Form";
import { useEffect, useState } from "react";
import { request } from "../../services/checkout";
import "../../styles/checkout.css";

const url = "admin/coupons";
const hints = {
  code: "e.g. WELCOME10",
  title: "Offer name",
  description: "Eligibility or offer details",
  value: "Amount or percentage",
  minimum: "0",
  maximum: "No cap",
  limit: "Number of redemptions",
};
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
  const [list, setList] = useState(null);
  const [open, show] = useState(false);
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
    if (remove && !(await ask("Delete " + remove.code + "?"))) return;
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
      notify.success(remove ? "Coupon deleted." : "Coupon saved.");
      setEdit(null);
      show(false);
      if (!remove) event.target.reset();
      setList(await request(url));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="checkout admin-coupons">
      <h1>Coupons & offers</h1>
      <button
        className="checkout-primary"
        onClick={() => {
          setError("");
          setEdit(null);
          show(true);
        }}
      >
        Create coupon
      </button>
      {open && (
        <Modal
          label="Coupon details"
          busy={busy}
          onClose={() => {
            show(false);
            setError("");
          }}
        >
          {(close) => (
            <div className="checkout">
              <Form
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
                        : ["value", "minimum", "maximum", "limit"].includes(
                              name,
                            )
                          ? "number"
                          : "text";
                    return (
                      <label key={name}>
                        {label}
                        {["description", "maximum"].includes(name)
                          ? " (optional)"
                          : " *"}
                        <input
                          placeholder={hints[name]}
                          name={name}
                          type={type}
                          required={!["description", "maximum"].includes(name)}
                          min={type === "number" ? 0 : undefined}
                          step={
                            type === "number" && name !== "limit"
                              ? "0.01"
                              : undefined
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
                <div className="admin-editor-actions">
                  <button className="checkout-primary" disabled={busy}>
                    {busy ? "Saving…" : "Save coupon"}
                  </button>
                  {
                    <button type="button" disabled={busy} onClick={close}>
                      Cancel
                    </button>
                  }
                </div>
              </Form>
              {error && <p role="alert">{error}</p>}
            </div>
          )}
        </Modal>
      )}
      {!open && error && <p role="alert">{error}</p>}
      {!error && list === null && <p role="status">Loading coupons…</p>}
      {!error && list?.length === 0 && <p>No coupons yet.</p>}
      {list?.map((c) => (
        <article
          className="checkout-panel checkout-row admin-coupon"
          key={c._id}
        >
          <div>
            <strong>{c.code}</strong>
            <p>{c.title}</p>
          </div>
          <div>
            <b>{c.kind === "percent" ? c.value + "%" : "₹" + c.value} off</b>
            <p>Expires {new Date(c.expiresAt).toLocaleDateString("en-IN")}</p>
          </div>
          <div>
            <span className={"admin-state" + (c.active ? " active" : "")}>
              {c.active ? "Active" : "Inactive"}
            </span>
            <p>
              {c.used}/{c.limit} used or held
            </p>
          </div>
          <button
            disabled={busy}
            onClick={() => {
              setEdit(c);
              setError("");
              show(true);
            }}
          >
            Edit
          </button>
          <button
            className="admin-danger"
            disabled={busy || c.used > 0}
            onClick={(e) => save(e, c)}
          >
            Delete
          </button>
        </article>
      ))}
    </div>
  );
}
