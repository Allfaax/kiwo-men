const stages = [
  ["pending", "Order Placed", "Your order has been received."],
  ["confirmed", "Confirmed", "Your order is being prepared."],
  ["shipped", "Shipped", "Your order is on its way."],
  ["out_for_delivery", "Out for Delivery", "Your order is arriving soon."],
  ["delivered", "Delivered", "Your order has been delivered."],
];

const stopped = {
  cancelled: "Order cancelled",
  expired: "Payment window expired",
  review: "Order under review",
};

function Timestamp({ value }) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return (
    <time dateTime={date.toISOString()}>
      {date.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })}
    </time>
  );
}

export default function DeliveryTimeline({ order }) {
  const { status, history = [], createdAt, deliveredAt } = order;
  // A same-status event can be a partial cancellation, not a delivery milestone.
  const events = history.filter((event) => event.from !== event.to);
  const current = stages.findIndex(([key]) => key === status);
  const end = events.find((event) => event.to === status);
  const dates = {
    pending: createdAt || events.find((event) => event.to === "pending")?.at,
    delivered:
      deliveredAt || events.find((event) => event.to === "delivered")?.at,
  };
  const steps = stages.map(([key, title, description], index) => ({
    key,
    title,
    description,
    date: dates[key] || events.find((event) => event.to === key)?.at,
    reached: index <= current,
    active: index === current,
  }));
  const visible =
    current >= 0
      ? steps
      : [
          ...steps
            .filter(
              (step) =>
                step.date &&
                (status !== "cancelled" ||
                  ["pending", "confirmed"].includes(step.key)),
            )
            .map((step) => ({ ...step, reached: true })),
          {
            key: status,
            title: stopped[status] || "Tracking unavailable",
            date: end?.at,
            active: true,
            stopped: true,
          },
        ];

  return (
    <ol className="delivery-timeline" aria-label="Delivery progress">
      {visible.map((step) => (
        <li
          key={step.key}
          aria-current={step.active ? "step" : undefined}
          className={
            step.stopped
              ? "delivery-stopped"
              : step.reached
                ? "delivery-reached"
                : "delivery-upcoming"
          }
        >
          <span className="delivery-marker" aria-hidden="true">
            {step.reached && (
              <svg viewBox="0 0 16 16" width="14" height="14">
                <path
                  d="m3 8 3.2 3.2L13 4.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            {step.stopped && (step.key === "cancelled" ? "×" : "!")}
          </span>
          <div className="delivery-step">
            <strong>{step.title}</strong>
            {step.active && step.description && <p>{step.description}</p>}
            {(step.reached || step.stopped) && <Timestamp value={step.date} />}
          </div>
        </li>
      ))}
    </ol>
  );
}
