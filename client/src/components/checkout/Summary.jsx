import { inr } from "../../services/checkout";

export default function Summary({ summary, children }) {
  const { items, subtotal, totalDiscount, couponDiscount, shipping, total } =
    summary;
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
        ["Subtotal", subtotal],
        ["Product discounts", -totalDiscount || 0],
        ["Coupon discount", -couponDiscount || 0],
        ["Shipping", shipping],
      ].map(([name, value]) => (
        <p className="checkout-row" key={name}>
          <span>{name}</span>
          {name === "Shipping" && !value ? "Free" : inr(value)}
        </p>
      ))}
      <div className="checkout-row checkout-total">
        <strong>Payable</strong>
        {inr(total)}
      </div>
      {children}
    </aside>
  );
}
