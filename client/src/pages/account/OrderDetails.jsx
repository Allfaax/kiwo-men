import { useState } from "react";
import useAccountTitle from "../../hooks/useAccountTitle";
import { Link, useParams } from "react-router-dom";
import Resource from "../../components/orders/Resource";
import Adjustment from "../../components/orders/Adjustment";
import OrderInfo from "../../components/orders/OrderInfo";
import AdminActions from "../../components/orders/AdminActions";

export default function OrderDetails({ admin = false }) {
  useAccountTitle(admin ? null : "Order Details");
  const { id } = useParams();
  const [action, setAction] = useState("");
  const path = (admin ? "admin/" : "") + "orders/" + id;
  return (
    <Resource path={path}>
      {(order, submit, busy) => (
        <>
          <Link to={admin ? "/admin/orders" : "/account/orders"}>
            ← All orders
          </Link>
          <OrderInfo order={order} admin={admin} />
          {admin ? (
            <AdminActions {...{ order, submit, busy }} />
          ) : (
            <div className="order-flex">
              {order.canCancel && (
                <button onClick={() => setAction("cancel")}>
                  Cancel order or items
                </button>
              )}
              {order.canReturn && (
                <button onClick={() => setAction("return")}>
                  Request return
                </button>
              )}
              {order.invoice && (
                <a
                  className="order-primary"
                  href={"http://localhost:5000/api/" + path + "/invoice"}
                >
                  Download invoice
                </a>
              )}
              {order.status === "pending" && (
                <Link to={"/checkout/failure/" + id}>Resume payment</Link>
              )}
              {action && (
                <Adjustment
                  returns={action === "return"}
                  {...{ submit, busy, order }}
                  close={() => setAction("")}
                />
              )}
            </div>
          )}
        </>
      )}
    </Resource>
  );
}
