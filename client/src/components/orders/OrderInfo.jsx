import { Link } from "react-router-dom";
import { inr } from "../../services/checkout";
import Tracking from "./Tracking";
import Status from "./Status";
import DeliveryTimeline from "./DeliveryTimeline";
import PaymentSummary from "./PaymentSummary";

function ItemAdjustments({ item }) {
  const { cancelled, returned, requested, eligible, couponPaise } = item;
  const adjusted = cancelled > 0 || returned > 0 || requested > 0;
  if (!adjusted && !(couponPaise > 0)) return null;
  return (
    <div className="order-adjustments">
      {cancelled > 0 && <span>Cancelled · {cancelled}</span>}
      {returned > 0 && <span>Returned · {returned}</span>}
      {requested > 0 && <span>Return in progress · {requested}</span>}
      {adjusted && eligible && <span>Remaining · {eligible.length}</span>}
      {couponPaise > 0 && (
        <span>Coupon savings · {inr(couponPaise / 100)}</span>
      )}
    </div>
  );
}

export default function OrderInfo({ order: o, admin }) {
  const a = o.address;
  return (
    <>
      <header className="order-flex">
        <h1>{o.reference}</h1>
        <Status value={o.status} />
      </header>
      <p>
        {o.createdAt && new Date(o.createdAt).toLocaleString("en-IN")}
        {admin && (
          <>
            {" "}
            · {o.method} <Status value={o.paymentState} />
          </>
        )}
      </p>
      {o.review && (
        <p role="alert">
          Historical or unresolved payment data requires review. Adjustments are
          unavailable.
        </p>
      )}
      {o.exceptions?.map((e, i) => (
        <p role="alert" key={i}>
          {e}
        </p>
      ))}
      <div className="order-card">
        <h2>Original order</h2>
        {o.items.map((i) => (
          <article className="order-line order-flex" key={i._id}>
            {i.image && <img src={i.image} alt="" />}
            <div className="order-grow">
              <strong>{i.name}</strong>{" "}
              {i.attributes?.map((a) => a.name + " " + a.value).join(" / ")}
              <p>
                {i.quantity} × {inr(i.displayPrice)}{" "}
                {i.discountPercentage > 0 && (
                  <>
                    <s>{inr(i.originalPrice)}</s> · {i.discountPercentage}% off
                  </>
                )}
              </p>
              {!admin ? (
                <ItemAdjustments item={i} />
              ) : (
                i.eligible && (
                  <small>
                    Cancelled {i.cancelled} · Returned {i.returned} · In return{" "}
                    {i.requested} · Remaining {i.eligible.length} · Coupon{" "}
                    {inr(i.couponPaise / 100)}
                  </small>
                )
              )}
            </div>
            <strong>{inr(i.itemTotal)}</strong>
          </article>
        ))}
        {[
          ["Subtotal", o.subtotal],
          ["Product savings", o.totalDiscount],
          ["Coupon savings", o.couponDiscount],
          ["Shipping", o.shipping],
          ["Original total", o.total],
        ].map(([label, n]) => (
          <p className="order-pair" key={label}>
            {label}
            <strong>{Number.isFinite(n) ? inr(n) : "Unavailable"}</strong>
          </p>
        ))}
      </div>
      <div className="order-columns">
        <div className="order-card">
          <h2>Delivery</h2>
          {o.customer && (
            <p>
              {o.customer.name} · {o.customer.email}
            </p>
          )}
          {a && !admin && (
            <address className="order-address">
              <strong>{a.fullName}</strong>
              <span>{a.addressLine1}</span>
              {a.addressLine2 && <span>{a.addressLine2}</span>}
              <span>
                {[a.city, a.state].filter(Boolean).join(", ")} {a.postalCode}
              </span>
              {a.country && <span>{a.country}</span>}
              {a.phone && (
                <span className="order-phone">Phone · {a.phone}</span>
              )}
            </address>
          )}
          {a && admin && (
            <p>
              {[
                a.fullName,
                a.addressLine1,
                a.addressLine2,
                a.city,
                a.state,
                a.postalCode,
                a.country,
                a.phone,
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
          )}
          {o.deliveredAt && (
            <p>
              Delivered {new Date(o.deliveredAt).toLocaleString("en-IN")}
              <br />
              Return by {new Date(o.deadline).toLocaleString("en-IN")}
            </p>
          )}
        </div>
        {!admin ? (
          <PaymentSummary order={o} />
        ) : (
          !o.review && (
            <div className="order-card">
              <h2>Payments</h2>
              <p>Store credit redeemed · {inr((o.redeemed || 0) / 100)}</p>
              <p>Reserved · {inr(o.reservedPaise / 100)}</p>
              {o.method !== "WALLET" && (
                <p>
                  {o.method === "COD" ? "Cash collected" : "Online payment"} ·{" "}
                  {inr((o.paidPaise - (o.redeemed || 0)) / 100)}
                </p>
              )}
              <p>Total paid · {inr(o.paidPaise / 100)}</p>
              <p>Outstanding · {inr(o.outstanding / 100)}</p>
              <p>Credited · {inr(o.refunded / 100)}</p>
            </div>
          )
        )}
      </div>
      {admin && o.paymentHistory?.length > 0 && (
        <div className="order-card">
          <h2>Payment history</h2>
          <Tracking history={o.paymentHistory} />
        </div>
      )}
      <div className="order-card">
        <h2>Tracking</h2>
        {admin ? (
          <Tracking history={o.history} />
        ) : (
          <DeliveryTimeline order={o} />
        )}
        {admin && !o.history?.length && (
          <p>Earlier tracking history unavailable.</p>
        )}
        {o.cancellations?.map((c) => (
          <div key={c.key}>
            <p>
              {new Date(c.at).toLocaleDateString("en-IN")} · Cancelled{" "}
              {c.items.map((i) => i.name + " × " + i.quantity).join(", ")} ·{" "}
              {inr(c.amount / 100)} · {c.reason}
            </p>
            <p>
              {(admin || c.credit > 0) && (
                <>
                  {admin ? "Credit issued" : "Refunded to Wallet"}{" "}
                  {inr((c.credit || 0) / 100)}
                </>
              )}
              {c.restored > 0 && "Hold Released · " + inr(c.restored / 100)}
            </p>
          </div>
        ))}
      </div>
      {o.requests?.map((r) => (
        <div className="order-card" key={r._id}>
          <h2>
            {admin ? (
              <Link to={"/admin/returns/" + r._id}>{r.reference}</Link>
            ) : (
              r.reference
            )}
          </h2>
          <p>
            {r.items.map((i) => i.name + " × " + i.quantity).join(", ")} ·{" "}
            {inr(r.credit / 100)}
          </p>
          <p>{r.reason}</p>
          <Tracking history={r.history} />
        </div>
      ))}
    </>
  );
}
