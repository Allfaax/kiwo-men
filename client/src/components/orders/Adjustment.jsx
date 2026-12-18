import TestModeNotice from "../checkout/TestModeNotice";
import Modal from "../Modal";
import Form from "../../components/Form";
import { useState } from "react";
import { inr } from "../../services/checkout";

export default function Adjustment({ order, returns, submit, close, busy }) {
  const [qty, setQty] = useState({});
  const [error, setError] = useState("");
  const [key] = useState(() => crypto.randomUUID());

  const lines = order.items.filter((i) => i.eligible?.length);
  const items = lines
    .map((i) => ({ line: i._id, quantity: qty[i._id] || 0 }))
    .filter((i) => i.quantity);
  const amount = lines.reduce(
    (n, i) =>
      n + i.eligible.slice(0, qty[i._id] || 0).reduce((a, b) => a + b, 0),
    0,
  );
  const full = lines.every((i) => qty[i._id] === i.eligible.length);
  const credit = returns
    ? amount
    : Math.max(
        0,
        amount +
          (full ? Math.round(order.shipping * 100) : 0) -
          order.outstanding,
      );
  async function send(e) {
    e.preventDefault();
    const reason = new FormData(e.currentTarget).get("reason").trim();
    if (returns && !reason) return setError("Enter a return reason.");
    if (
      await submit("orders/" + order._id + (returns ? "/return" : "/cancel"), {
        items,
        reason,
        key,
        version: order.version,
      })
    )
      close();
    else
      setError(
        "Unable to submit. Close this dialog to review the server message.",
      );
  }
  return (
    <Modal
      className="orders-view"
      busy={busy}
      label={returns ? "Request a return" : "Cancel items"}
      onClose={close}
    >
      {(cancel) => (
        <Form onSubmit={send}>
          <h2>{returns ? "Request a return" : "Cancel items"}</h2>
          <p>
            {returns
              ? "Store Credit is added only after approval, receipt and successful inspection. Shipping is excluded."
              : "Cancellation reduces the unpaid balance first. Any eligible remainder releases a hold or adds Store Credit. Full cancellation includes shipping."}
          </p>
          <button
            type="button"
            onClick={() =>
              setQty(
                Object.fromEntries(
                  lines.map((i) => [i._id, i.eligible.length]),
                ),
              )
            }
          >
            Select all eligible units
          </button>
          {lines.map((i) => (
            <label className="order-flex order-line" key={i._id}>
              {i.image && <img src={i.image} alt="" />}
              <span>
                {i.name} · {i.attributes?.map((a) => a.value).join(" / ")}
              </span>
              <select
                aria-label={"Quantity for " + i.name}
                value={qty[i._id] || 0}
                onChange={(e) =>
                  setQty({ ...qty, [i._id]: Number(e.target.value) })
                }
              >
                {Array.from({ length: i.eligible.length + 1 }, (_, n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          ))}
          <textarea
            name="reason"
            maxLength={500}
            required={returns}
            placeholder={
              returns ? "Reason for return" : "Cancellation reason (optional)"
            }
          />
          <p>Estimated wallet adjustment · {inr(credit / 100)}</p>
          <TestModeNotice />
          {error && <p role="alert">{error}</p>}
          <div className="order-flex">
            <button disabled={busy || !items.length} className="order-primary">
              {returns ? "Submit request" : "Confirm cancellation"}
            </button>
            <button type="button" onClick={cancel}>
              Close
            </button>
          </div>
        </Form>
      )}
    </Modal>
  );
}
