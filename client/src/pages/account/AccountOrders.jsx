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
      title={admin ? "Orders" : "My orders"}
      search={admin ? "Order, customer or email" : "Order or product"}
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
                {o.items.map((i) => i.name).join(", ")}
              </p>
              {admin && (
                <p>
                  {o.customer?.name} · {o.customer?.email}
                </p>
              )}
              <Status value={o.status} /> <Status value={o.paymentState} />{" "}
              {o.method}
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
