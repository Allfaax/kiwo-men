import { paymentMethods } from "../../utils/checkoutDisplay";
import { Link } from "react-router-dom";
import useAccountTitle from "../../hooks/useAccountTitle";
import Records from "../../components/orders/Records";
import Status from "../../components/orders/Status";
import { inr } from "../../services/checkout";
export default function AccountOrders({ admin = false }) {
  useAccountTitle(admin ? null : "My Orders");
  const filters = {
    status: [
      "pending",
      "confirmed",
      "shipped",
      "out_for_delivery",
      "delivered",
      "cancelled",
      "expired",
      "review",
    ],
  };
  if (admin)
    Object.assign(filters, {
      method: ["COD", "ONLINE", "WALLET"],
      payment: [
        "unpaid",
        "pending",
        "partial",
        "paid",
        "partially_refunded",
        "refunded",
        "cancelled",
        "review",
      ],
      from: null,
      to: null,
      sort: ["oldest", "high", "low"],
    });
  return (
    <Records
      title={admin ? "Orders" : "My Orders"}
      search={admin ? "Order, customer or email" : "Order or product"}
      emptyMessage={
        admin
          ? undefined
          : "No orders to show. Try a different search or reset your filters."
      }
      path={admin ? "admin/orders" : "orders"}
      filters={filters}
    >
      {(data) =>
        data.map((o) => (
          <article key={o._id} className="order-card order-flex">
            {o.items[0]?.image && <img src={o.items[0].image} alt="" />}
            <div className="order-grow">
              <strong>{o.reference}</strong>
              <p>
                {new Date(o.createdAt).toLocaleDateString("en-IN")} ·{" "}
                {o.items
                  .map((i) =>
                    admin
                      ? i.name
                      : [i.name, i.attributes?.map((a) => a.value).join(" / ")]
                          .filter(Boolean)
                          .join(" · "),
                  )
                  .join(", ")}
              </p>
              {admin && (
                <p>
                  {o.customer?.name} · {o.customer?.email}
                </p>
              )}
              <Status value={o.status} /> <Status value={o.paymentState} />{" "}
              {admin ? o.method : paymentMethods[o.method] || o.method}
            </div>
            <strong>{o.total == null ? "Review" : inr(o.total)}</strong>
            <Link to={(admin ? "/admin" : "/account") + "/orders/" + o._id}>
              View details
            </Link>
          </article>
        ))
      }
    </Records>
  );
}
