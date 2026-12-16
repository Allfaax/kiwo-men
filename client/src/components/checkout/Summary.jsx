import { inr } from "../../services/checkout";

export default function Summary({ summary, children }) {
  const { items, subtotal, totalDiscount, couponDiscount, shipping, total } =
    summary;
  const credit = summary.reservedPaise ?? summary.walletPaise;
  return (
    <aside className="checkout-panel">
      <h2>Order summary</h2>
      {items.map((item) => (
        <article key={item._id} className="checkout-item">
          {item.image && <img src={item.image} alt="" />}
          <div>
            <strong>{item.name}</strong>
            <p>
              {item.attributes.map((a) => a.name + " · " + a.value).join(" / ")}
            </p>
            {item.discountAmount > 0 && (
              <small>
                <s>{inr(item.originalPrice)}</s> · {item.discountPercentage}%
                off
              </small>
            )}
            <p>
              {item.quantity} × {inr(item.displayPrice)}
            </p>
          </div>
          <strong>{inr(item.itemTotal)}</strong>
        </article>
      ))}
      {[
        ["Product subtotal", subtotal],
        ["Product discounts", -totalDiscount || 0],
        ["Coupon discount", -couponDiscount || 0],
        ["Shipping", shipping],
      ]
        .filter(([name, value]) => value || name === "Shipping")
        .map(([name, value]) => (
          <p className="checkout-row" key={name}>
            <span>{name}</span>
            {name === "Shipping" && !value ? "Free" : inr(value)}
          </p>
        ))}
      {(credit > 0 || summary.cancelledPaise > 0) && (
        <p className="checkout-row">
          Original order total <strong>{inr(total)}</strong>
        </p>
      )}
      {credit > 0 && (
        <p className="checkout-row">
          {summary.reservedPaise
            ? "Wallet credit reserved"
            : "Wallet credit applied"}
          <span>−{inr(credit / 100)}</span>
        </p>
      )}
      {summary.cancelledPaise > 0 && (
        <p className="checkout-row">
          Cancelled <span>−{inr(summary.cancelledPaise / 100)}</span>
        </p>
      )}
      <div className="checkout-row checkout-total">
        <strong>
          {credit > 0 || summary.cancelledPaise > 0
            ? "Remaining amount"
            : "Order total"}
        </strong>
        {inr(summary.outstanding == null ? total : summary.outstanding / 100)}
      </div>
      {children}
    </aside>
  );
}
