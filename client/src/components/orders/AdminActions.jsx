import Modal from "../Modal";
import { ask } from "../../utils/confirm";
import Form from "../../components/Form";
import { useRef, useState } from "react";
import { inr } from "../../services/checkout";
const steps = {
  requested: ["review", "reject"],
  under_review: ["approve", "reject"],
  approved: ["receive"],
  received: ["complete", "reject"],
};

export default function AdminActions({ order, request, submit, busy }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const actions = request
    ? steps[request.status]
    : [order.next, order.canCancel ? "cancelled" : null].filter(Boolean);
  if (!actions?.length) return null;
  const collect =
    !request &&
    order.next === "delivered" &&
    order.method === "COD" &&
    order.outstanding > 0;
  async function save(...args) {
    const ok = await submit(...args);
    if (ok) setOpen(false);
    else setError("Unable to save. Review the order and try again.");
  }
  async function send(e) {
    e.preventDefault();
    const action = e.nativeEvent.submitter?.value;
    if (busy || submitting.current || !actions.includes(action)) return;
    const form = new FormData(e.currentTarget);
    const note = form.get("note")?.trim() ?? "";
    const receiving = action === "receive";
    const prompt = receiving
      ? `Confirm that the returned products for ${request.reference} have arrived? This records receipt only. Credit and restocking follow inspection.`
      : `Confirm ${action.replaceAll("_", " ")} for ${(request || order).reference}?`;
    if (!(await ask(prompt))) return;
    if (!request)
      return save(
        "admin/orders/" + order._id + "/status",
        action === "cancelled"
          ? {
              status: action,
              version: order.version,
              key: crypto.randomUUID(),
              note,
            }
          : { status: action, note, collect: form.has("collect") },
        "PATCH",
      );
    const body =
      action === "complete"
        ? {
            inspection: note,
            items: request.items.map((i) => ({
              line: i.line,
              restock: Number(form.get(i.line)),
            })),
          }
        : action === "reject"
          ? { reason: note }
          : {};
    submitting.current = true;
    try {
      await save(
        "admin/returns/" + request._id + "/" + action,
        body,
        "PATCH",
        receiving
          ? {
              success:
                "Product receipt confirmed. Inspect the items and choose restock quantities.",
              error:
                "Could not confirm receipt. Refresh the return to check its status before retrying.",
            }
          : undefined,
      );
    } finally {
      submitting.current = false;
    }
  }
  const form = (
    <Form className="order-card" onSubmit={send} aria-busy={busy}>
      <h2>{request ? "Return decision" : "Update order"}</h2>
      {collect && (
        <label>
          <input name="collect" type="checkbox" required /> Collected{" "}
          {inr(order.outstanding / 100)} on delivery
        </label>
      )}
      {request?.status === "received" &&
        request.items.map((i) => (
          <label className="order-pair" key={i.line}>
            Restock {i.name} (of {i.quantity})
            <input
              required
              type="number"
              min="0"
              max={i.quantity}
              defaultValue="0"
              name={i.line}
            />
          </label>
        ))}
      {(!request || actions.includes("reject")) && (
        <label>
          {request ? "Inspection or rejection reason" : "Order note (optional)"}
          <textarea
            name="note"
            placeholder={
              request
                ? "Inspection result or rejection reason"
                : "Optional note"
            }
            maxLength={500}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="order-flex">
        {actions.map((action) => (
          <button
            className={
              ["cancelled", "reject"].includes(action)
                ? "admin-danger"
                : action === "approve"
                  ? "admin-positive"
                  : "admin-primary"
            }
            type="submit"
            disabled={busy}
            key={action}
            value={action}
          >
            {action === "receive"
              ? busy
                ? "Confirming receipt…"
                : "CONFIRM PRODUCT RECEIPT"
              : action === "cancelled"
                ? "Cancel full order"
                : action.replaceAll("_", " ")}
          </button>
        ))}
      </div>
    </Form>
  );
  if (!request || request.status === "approved") return form;
  return (
    <>
      <button className="order-primary" onClick={() => setOpen(true)}>
        {request.status === "received"
          ? "Inspect and restock"
          : "Review return"}
      </button>
      {open && (
        <Modal
          className="orders-view"
          label="Return decision"
          busy={busy}
          onClose={() => setOpen(false)}
        >
          {form}
        </Modal>
      )}
    </>
  );
}
