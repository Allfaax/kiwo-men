import { useRef } from "react";
import { inr } from "../../services/checkout";
const steps = {
  requested: ["review", "reject"],
  under_review: ["approve", "reject"],
  approved: ["receive"],
  received: ["complete", "reject"],
};

export default function AdminActions({ order, request, submit, busy }) {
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
  async function send(e) {
    e.preventDefault();
    const action = e.nativeEvent.submitter?.value;
    if (busy || submitting.current || !actions.includes(action)) return;
    const form = new FormData(e.currentTarget);
    const note = form.get("note")?.trim() ?? "";
    if (["complete", "reject"].includes(action) && !note)
      return window.alert("Enter an inspection result or rejection reason.");
    const receiving = action === "receive";
    const prompt = receiving
      ? `Confirm that the returned products for ${request.reference} have arrived? This records receipt only. Credit and restocking follow inspection.`
      : `Confirm ${action.replaceAll("_", " ")} for ${(request || order).reference}?`;
    if (!window.confirm(prompt)) return;
    if (!request)
      return submit(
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
      await submit(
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
  return (
    <form className="order-card" onSubmit={send} aria-busy={busy}>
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
        <textarea
          name="note"
          placeholder={
            request ? "Inspection result or rejection reason" : "Optional note"
          }
          maxLength={500}
        />
      )}
      <div className="order-flex">
        {actions.map((action) => (
          <button type="submit" disabled={busy} key={action} value={action}>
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
    </form>
  );
}
