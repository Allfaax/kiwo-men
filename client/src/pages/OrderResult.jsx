import { useState, useEffect, useCallback } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { checkout, inr } from "../services/checkout";
import { openPayment } from "../services/razorpay";
import { useCart } from "../context/CartContext";
import Summary from "../components/checkout/Summary";

function Success({ order }) {
  return (
    <section className="checkout-panel">
      <h1>Order confirmed</h1>
      <p>Order reference · {order._id}</p>
      <p>
        {order.method === "COD"
          ? "Cash on delivery"
          : "Razorpay · Test payment captured"}
      </p>
      <h2>{inr(order.total)}</h2>
      <Link to="/account/orders">View Orders</Link>
    </section>
  );
}

function Failure({ order, run, busy }) {
  const pending = order.status === "pending";
  const messages = {
    failed: "Payment failed. You can try again using this order.",
    cancelled: "Payment cancelled. Your order is still pending.",
    authorized:
      "Payment authorized. Waiting for capture. Please check status before paying again.",
    pending:
      "Payment is incomplete. Resume this order before the reservation expires.",
  };
  return (
    <>
      <h1>
        Payment{" "}
        {order.status === "review"
          ? "under review"
          : pending
            ? "incomplete"
            : "expired"}
      </h1>
      <p>Order reference · {order._id}</p>
      <p>
        {pending
          ? messages[order.paymentStatus || "pending"]
          : order.status === "review"
            ? "Payment arrived after the reservation expired. Contact support with this reference before reordering."
            : "Your reservation was released. Check with support if you were charged."}
      </p>
      {pending && (
        <p>
          Reserved until {new Date(order.expiresAt).toLocaleString("en-IN")} ·{" "}
          {order.address.fullName}, {order.address.city}{" "}
          {order.address.postalCode}
        </p>
      )}
      <Summary summary={order}>
        {pending && order.paymentStatus !== "authorized" && (
          <button
            className="checkout-primary"
            disabled={busy}
            onClick={() => run(true)}
          >
            Retry Payment
          </button>
        )}
        <button disabled={busy} onClick={() => run(false)}>
          Check status
        </button>
      </Summary>
      <p>
        <Link to="/checkout">Return to Checkout</Link>
      </p>
    </>
  );
}

export default function OrderResult({ view }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { refreshCart } = useCart();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const run = useCallback(
    async (pay, active = () => true) => {
      const path = "orders/" + id;
      setBusy(true);
      setError("");
      try {
        let result;
        if (pay) {
          const options = await checkout(path + "/pay", {});
          if (!active()) return;
          const { response, outcome } = await openPayment(options);
          result = response
            ? await checkout(path + "/verify", response)
            : await checkout(path + "/check", { outcome });
        } else result = await checkout(path + "/check", {});
        if (!active()) return;
        const target = result.status === "confirmed" ? "success" : "failure";
        setOrder(result);
        if (target !== view)
          navigate("/checkout/" + target + "/" + id, { replace: true });
        else refreshCart();
      } catch (e) {
        if (!active()) return;
        setError(e.message);
        try {
          const saved = await checkout(path);
          if (!active()) return;
          if (saved.status === "confirmed")
            navigate("/checkout/success/" + id, { replace: true });
          setOrder(saved);
        } catch {
          /* Keep the first error visible. */
        }
      } finally {
        if (active()) setBusy(false);
      }
    },
    [id, navigate, refreshCart, view],
  );

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => run(view === "payment", () => active), 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [run, view]);
  return (
    <main className="checkout checkout-result">
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Checking payment…</p>}
      {order?._id === id &&
        (order.status === "confirmed" ? (
          <Success order={order} />
        ) : (
          <Failure {...{ order, run, busy }} />
        ))}
      <Link to="/products">Continue Shopping</Link>
    </main>
  );
}
