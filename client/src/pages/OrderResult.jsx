import TestModeNotice from "../components/checkout/TestModeNotice";
import { paymentMethods, checkoutMessage } from "../utils/checkoutDisplay";
import { useState, useEffect, useCallback } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { checkout, inr } from "../services/checkout";
import { openPayment } from "../services/razorpay";
import { useCart } from "../context/CartContext";
import Summary from "../components/checkout/Summary";

import useAccountTitle from "../hooks/useAccountTitle";
import "../styles/order-result.css";

function presentation(order, error) {
  if (error && order?.status === "pending")
    return [
      "waiting",
      "Payment status unavailable",
      "Check the latest status before retrying payment.",
    ];
  if (!order)
    return error
      ? [
          "waiting",
          "Order status unavailable",
          "Check the status again before placing another order.",
        ]
      : [
          "waiting",
          "Checking order status",
          "Please wait while we retrieve your order.",
        ];
  if (order.status === "confirmed")
    return [
      "success",
      "Order confirmed",
      "Thank you for shopping with KIWO MEN.",
    ];
  if (order.status === "expired")
    return [
      "failure",
      "Order unsuccessful",
      "Your reservation expired. Return to checkout to start again. If you have a payment concern, contact support with your order number.",
    ];
  if (order.status === "review")
    return [
      "waiting",
      "Payment under review",
      "Contact support with your order number before placing another order.",
    ];
  if (order.status === "pending") {
    if (order.paymentStatus === "failed")
      return [
        "failure",
        "Payment unsuccessful",
        "This payment attempt failed. Your order is still pending. You can retry using the same order.",
      ];
    if (order.paymentStatus === "cancelled")
      return [
        "failure",
        "Payment cancelled",
        "Your order is still pending. Retry payment to complete checkout.",
      ];
    if (order.paymentStatus === "authorized")
      return [
        "waiting",
        "Payment authorised",
        "We’re waiting for payment confirmation. Check the status again before paying.",
      ];
    return [
      "waiting",
      "Order pending",
      "Payment hasn’t been confirmed. If you already attempted payment, check the status before retrying.",
    ];
  }
  return [
    "waiting",
    "Order status",
    "Check your order details for the latest update.",
  ];
}

function OrderFacts({ order }) {
  const method = paymentMethods[order.method];
  return (
    <dl className="result-facts">
      {order.reference && (
        <div>
          <dt>Order number</dt>
          <dd>{order.reference}</dd>
        </div>
      )}
      {order.createdAt && (
        <div>
          <dt>Order date</dt>
          <dd>
            <time dateTime={order.createdAt}>
              {new Date(order.createdAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </time>
          </dd>
        </div>
      )}
      {order.status && (
        <div>
          <dt>Order status</dt>
          <dd>
            <span className="result-badge">
              {order.status.replaceAll("_", " ")}
            </span>
          </dd>
        </div>
      )}
      {method && (
        <div>
          <dt>Payment method</dt>
          <dd>
            {order.walletPaise > 0 && order.method !== "WALLET" && "Wallet + "}
            {method}
          </dd>
        </div>
      )}
      {Number.isFinite(order.total) && (
        <div>
          <dt>Order total</dt>
          <dd className="result-total">{inr(order.total)}</dd>
        </div>
      )}
    </dl>
  );
}

function ResultCard({ order, error, busy, run }) {
  const [tone, heading, message] = presentation(order, error);
  const confirmed = tone === "success";
  const pending = order?.status === "pending";
  const retry = pending && order.paymentStatus !== "authorized";
  useAccountTitle(
    confirmed
      ? "Order Confirmed"
      : tone === "failure"
        ? "Order Unsuccessful"
        : heading,
  );
  return (
    <main className="order-result">
      <section
        className={"result-card result-" + tone}
        aria-labelledby="result-title"
      >
        <div className="result-icon" aria-hidden="true">
          <svg
            viewBox="0 0 40 40"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {confirmed ? (
              <path d="M8 20l8 8 16-17" />
            ) : tone === "failure" ? (
              <path d="M10 10l20 20M30 10L10 30" />
            ) : (
              <>
                <circle cx="20" cy="20" r="15" />
                <path d="M20 11v10l6 4" />
              </>
            )}
          </svg>
        </div>
        <header aria-live="polite">
          <h1 id="result-title">{heading}</h1>
          <p>{message}</p>
        </header>
        {error && <p role="alert">{error}</p>}
        {busy && order && <p role="status">Checking payment…</p>}
        {(order || error) && <TestModeNotice />}
        {order && <OrderFacts order={order} />}
        {confirmed && <p>Track delivery updates in My Orders.</p>}
        {pending && order.expiresAt && (
          <p>
            Reserved until {new Date(order.expiresAt).toLocaleString("en-IN")}
          </p>
        )}
        {!confirmed && order?.items?.length > 0 && (
          <details className="result-details">
            <summary>View order summary</summary>
            {pending && order.address && (
              <p>
                {order.address.fullName}, {order.address.city}{" "}
                {order.address.postalCode}
              </p>
            )}
            <div className="checkout">
              <Summary summary={order} />
            </div>
          </details>
        )}
        <div className="result-actions">
          {confirmed ? (
            <Link
              className="result-primary"
              to={"/account/orders/" + order._id}
            >
              View order details
            </Link>
          ) : (
            <>
              {retry && (
                <button
                  className={error ? undefined : "result-primary"}
                  disabled={busy}
                  onClick={() => run(true)}
                >
                  Retry payment
                </button>
              )}
              <button
                className={retry && !error ? undefined : "result-primary"}
                disabled={busy}
                onClick={() => run(false)}
              >
                {busy
                  ? "Checking…"
                  : !order
                    ? "Try again"
                    : "View order status"}
              </button>
              {(order || error) && <Link to="/checkout">Back to checkout</Link>}
            </>
          )}
          <Link to="/products">Continue shopping</Link>
        </div>
      </section>
    </main>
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
        if (
          ["shipped", "out_for_delivery", "delivered", "cancelled"].includes(
            result.status,
          )
        )
          return navigate("/account/orders/" + id, { replace: true });
        const target = result.status === "confirmed" ? "success" : "failure";
        setOrder(result);
        if (target !== view)
          navigate("/checkout/" + target + "/" + id, { replace: true });
        else refreshCart();
      } catch (e) {
        if (!active()) return;
        setError(checkoutMessage(e));
        try {
          const saved = await checkout(path);
          if (!active()) return;
          if (saved.status === "confirmed")
            navigate("/checkout/success/" + id, { replace: true });
          setOrder(saved);
        } catch {
          if (active()) setOrder(null);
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
    <ResultCard
      order={order?._id === id ? order : null}
      {...{ error, busy, run }}
    />
  );
}
