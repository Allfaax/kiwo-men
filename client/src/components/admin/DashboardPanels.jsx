import { Link } from "react-router-dom";
import { inr } from "../../services/checkout";
import AdminIcon from "./AdminIcon";
import Status from "../orders/Status";

export function Metrics({ metrics: m }) {
  const cards = [
    ["Value", "Total order value", inr(m.value / 100)],
    ["Orders", "Total orders", m.orders],
    ["Customers", "New customers", m.customers],
    [
      "Average",
      "Average order value",
      m.average == null ? "—" : inr(m.average / 100),
    ],
  ];
  return (
    <>
      <div className="dash-metrics">
        {cards.map(([name, label, value]) => (
          <article key={name} className="dash-panel">
            <div>
              <AdminIcon name={name} />
              {label}
            </div>
            <strong>{value}</strong>
          </article>
        ))}
      </div>
      <p>
        Order count includes all statuses. Values cover confirmed through
        delivered orders after cancellations and completed returns. They don’t
        measure collections.
      </p>
    </>
  );
}
export function Recent({ rows }) {
  return (
    <section className="dash-panel">
      <div className="dash-row">
        <h2>Recent orders</h2>
        <Link className="dash-action" to="/admin/orders">
          View all orders
        </Link>
      </div>
      {rows.length ? (
        <>
          <p>Original totals · Selected dates</p>
          {rows.map((r) => (
            <div className="dash-recent" key={r._id}>
              <div>
                <b>{r.reference || "Reference unavailable"}</b>
                <p>
                  {r.customer || "Customer unavailable"} ·{" "}
                  {new Date(r.createdAt).toLocaleDateString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  })}
                </p>
              </div>
              <span>
                {r.originalPaise == null ? "—" : inr(r.originalPaise / 100)}
              </span>
              <Status value={r.status} />
              <Link
                to={"/admin/orders/" + r._id}
                aria-label={"View details for " + r.reference}
              >
                View details
              </Link>
            </div>
          ))}
        </>
      ) : (
        <p className="dash-empty">No orders for these dates.</p>
      )}
    </section>
  );
}
export function Leaders({ rows }) {
  return (
    <section className="dash-panel">
      <h2>Top-selling products</h2>
      <p>Current category · Net units sold</p>
      {!rows.length && (
        <p className="dash-empty">No products sold in this period.</p>
      )}
      {rows.map((r) => (
        <div key={r._id} className="dash-product">
          {r.image ? (
            <img src={r.image} alt="" />
          ) : (
            <AdminIcon name="Products" />
          )}
          <div>
            {r.available ? (
              <Link to={"/products/" + r._id}>{r.name}</Link>
            ) : (
              <b>{r.name} · Unavailable</b>
            )}
            <p>{r.category}</p>
          </div>
          <strong>{r.units}</strong>
        </div>
      ))}
    </section>
  );
}
export function Attention({ current }) {
  const { orders, returns, stock } = current;
  const tasks = [
    ["Pending orders", "orders", "pending", orders.pending],
    ["Awaiting shipment", "orders", "confirmed", orders.confirmed],
    ["New return requests", "returns", "requested", returns.requested],
    ["Returns under review", "returns", "under_review", returns.under_review],
    ["Awaiting receipt", "returns", "approved", returns.approved],
    ["Awaiting inspection", "returns", "received", returns.received],
    ["Low stock", "inventory", "low", stock.low],
    ["Out of stock", "inventory", "out", stock.out],
  ];
  return (
    <section className="dash-panel">
      <h2>Needs attention</h2>
      <p>Current tasks · All dates</p>
      <div className="dash-tasks">
        {tasks.map(([title, path, status, count]) => (
          <Link key={status} to={"/admin/" + path + "?status=" + status}>
            {title}
            <b>{count || 0} →</b>
          </Link>
        ))}
      </div>
    </section>
  );
}
export function Stock({ current: { stock, lowStockLimit } }) {
  return (
    <section className="dash-panel">
      <h2>Inventory now</h2>
      <p>Current availability across simple products and variants</p>
      <div className="dash-row">
        Available units<strong>{stock.units}</strong>
      </div>
      <div className="dash-row">
        Low stock (1–{lowStockLimit})
        <strong className="dash-low">{stock.low}</strong>
      </div>
      <div className="dash-row">
        Out of stock<strong className="dash-out">{stock.out}</strong>
      </div>
      <Link className="dash-action" to="/admin/inventory">
        Manage inventory
      </Link>
    </section>
  );
}
export function QuickActions() {
  return (
    <nav aria-label="Quick actions" className="dash-actions">
      {[
        ["Add product", "products?create=1"],
        ["Create coupon", "offers"],
        ["View orders", "orders"],
        ["Manage inventory", "inventory"],
      ].map(([label, path]) => (
        <Link className="dash-action" key={path} to={"/admin/" + path}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
