import { Link, useParams } from "react-router-dom";
import { inr } from "../../services/checkout";
import Resource from "../../components/orders/Resource";
import Records from "../../components/orders/Records";
import OrderInfo from "../../components/orders/OrderInfo";
import Status from "../../components/orders/Status";
import AdminActions from "../../components/orders/AdminActions";

export default function Returns() {
  const { id } = useParams();
  if (!id)
    return (
      <Records
        path="admin/returns"
        title="Returns"
        search="Reference, customer or product"
        filters={{
          status: [
            "requested",
            "under_review",
            "approved",
            "received",
            "completed",
            "rejected",
          ],
        }}
      >
        {(rows) =>
          rows.map((r) => (
            <article className="order-card" key={r._id}>
              <div className="order-flex">
                <strong>
                  {r.reference} · {r.orderReference}
                </strong>
                <Status value={r.status} />
                {inr(r.credit / 100)}
              </div>
              <p>
                {new Date(r.createdAt).toLocaleString("en-IN")} ·{" "}
                {r.customer?.name} · {r.customer?.email}
              </p>
              <p>
                {r.items.map((i) => i.name + " × " + i.quantity).join(", ")}
              </p>
              <Link to={"/admin/returns/" + r._id}>View details</Link>
            </article>
          ))
        }
      </Records>
    );
  return (
    <Resource path={"admin/returns/" + id}>
      {({ order, request: r }, submit, busy) => (
        <>
          <Link to="/admin/returns">← All returns</Link>
          <h1>{r.reference}</h1>
          <Status value={r.status} />
          <div className="order-card">
            <h2>Return reason</h2><p>{r.reason}</p>
            {r.items.map((i) => {
              const item = order.items.find((x) => x._id === i.line);
              return (
                <p key={i.line}>
                  {i.name} · {item?.attributes?.map((a) => a.value).join(" / ")}{" "}
                  × {i.quantity} · {inr(i.credit / 100)}{" "}
                  {i.restock != null && " · Restock " + i.restock} {i.exception}
                </p>
              );
            })}
            <strong>Eligible credit · {inr(r.credit / 100)}</strong>
            <p>{r.inspection || r.rejection}</p>
          </div>
          <AdminActions {...{ order, request: r, submit, busy }} />
          <OrderInfo order={order} admin />
        </>
      )}
    </Resource>
  );
}
