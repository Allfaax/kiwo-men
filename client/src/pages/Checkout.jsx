import TestModeNotice from "../components/checkout/TestModeNotice";
import { paymentMethods, checkoutMessage } from "../utils/checkoutDisplay";
import Recovery from "../components/checkout/Recovery";
import { feedback as notify } from "../utils/notify";
import Form from "../components/Form";
import { useEffect, useEffectEvent, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import Delivery from "../components/checkout/Delivery";
import Summary from "../components/checkout/Summary";
import StoreCredit from "../components/checkout/StoreCredit";
import { getAddresses } from "../services/address.services";
import { checkout, inr } from "../services/checkout";
import { useCart } from "../context/CartContext";
import "../styles/checkout.css";

export default function Checkout() {
  const [summary, setSummary] = useState(null);
  const [reservation, setReservation] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [addressId, select] = useState("");
  const [editing, setEditing] = useState(null);
  const [savedId, setSavedId] = useState("");
  const [stale, setStale] = useState(false);
  const [offers, setOffers] = useState([]);
  const [code, setCode] = useState("");
  const [method, setMethod] = useState("COD");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [placingError, setPlacingError] = useState(false);
  const lock = useRef(false);
  const navigate = useNavigate();
  const { cart, refreshCart } = useCart();

  const refreshPreview = useEffectEvent(() => {
    if (summary && !reservation && !editing && !savedId)
      apply(summary.code, summary.walletPaise > 0, true);
  });
  useEffect(() => {
    const refresh = () => refreshPreview();
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [cart]);

  useEffect(() => {
    let active = true;
    async function load() {
      const pending = await checkout("pending");
      if (!active) return;
      if (pending) {
        setReservation(pending);
        const current = await checkout("orders/" + pending._id + "/check", {});
        if (!active) return;
        if (current.status !== "pending") {
          const page = current.status === "confirmed" ? "success" : "failure";
          return navigate("/checkout/" + page + "/" + pending._id, {
            replace: true,
          });
        }
        return;
      }
      const [cart, saved, coupons] = await Promise.all([
        checkout("preview", {}),
        getAddresses(),
        checkout("coupons"),
      ]);
      if (!active) return;
      setSummary(cart);
      setAddresses(saved.data);
      select((saved.data.find((a) => a.isDefault) || saved.data[0])?._id || "");
      setOffers(coupons);
    }
    load().catch((e) => {
      if (active) setError(checkoutMessage(e));
    });
    return () => {
      active = false;
    };
  }, [navigate, attempt]);

  async function run(task, placing = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setPlacingError(placing);
      setError(checkoutMessage(e));
      notify.error(
        placing
          ? "Order confirmation unavailable. Check My Orders before trying again."
          : "Review your order summary.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function apply(
    value,
    useWallet = summary.walletPaise > 0,
    refreshing = false,
    pendingAddress = savedId,
  ) {
    run(async () => {
      setStale(true);
      // Retry reads only. The address write has already succeeded.
      if (pendingAddress) {
        const { data } = await getAddresses();
        if (!data.some((a) => a._id === pendingAddress))
          throw new Error(
            "Saved address unavailable. Reload your address book.",
          );
        setAddresses(data);
        select(pendingAddress);
      }
      const next = await checkout("preview", {
        code: value || undefined,
        useWallet,
      });
      setSummary(next);
      setSavedId("");
      setStale(false);
      if (!refreshing)
        notify.info(
          useWallet && !next.walletPaise
            ? "Your wallet is empty."
            : next.walletPaise !== summary.walletPaise
              ? "Wallet preview updated."
              : "Order summary updated.",
        );
      if (!refreshing) setCode(next.code || "");
    });
  }
  function place() {
    if (editing || savedId || stale || !addressId) return;
    run(async () => {
      const token = ["kiwo", summary.quote, addressId, method].join("-");
      const key = sessionStorage.getItem(token) || crypto.randomUUID();
      sessionStorage.setItem(token, key);
      const order = await checkout("orders", {
        key,
        method,
        addressId,
        quote: summary.quote,
        code: summary.code,
        walletPaise: summary.walletPaise,
      });
      sessionStorage.removeItem(token);
      refreshCart();
      if (order.status === "pending")
        navigate("/checkout/payment/" + order._id, { replace: true });
      else
        navigate(
          "/checkout/" +
            (order.status === "confirmed" ? "success/" : "failure/") +
            order._id,
          { replace: true },
        );
    }, true);
  }
  if (!summary && !reservation && error)
    return (
      <main className="order-result">
        <Recovery
          title="Checkout unavailable"
          message={error}
          cart
          retry={() => {
            setError("");
            setAttempt((value) => value + 1);
          }}
        />
      </main>
    );
  if (reservation)
    return (
      <main className="checkout checkout-result">
        <h1>Resume checkout</h1>
        <TestModeNotice />
        <p>
          Your online order is reserved until{" "}
          {new Date(reservation.expiresAt).toLocaleString("en-IN")}. Changes to
          your cart apply to your next order.
        </p>
        <p>
          {reservation.address.fullName} · {reservation.address.addressLine1},{" "}
          {reservation.address.city} {reservation.address.postalCode}
        </p>
        <Recovery
          pending={!error}
          title={error ? "Order status unavailable" : "Order pending"}
          message={error || "Check your order status before retrying payment."}
          cart
        >
          <Link
            className="result-primary"
            to={"/checkout/failure/" + reservation._id}
          >
            View order status
          </Link>
        </Recovery>
        <Summary summary={reservation} />
      </main>
    );
  return (
    <main className="checkout">
      <div className="result-actions cart-navigation">
        <Link to="/cart">Back to cart</Link>
      </div>
      <h1>Checkout</h1>
      {!summary ? (
        <p role="status">Checking stock and prices…</p>
      ) : (
        <div className="checkout-grid">
          <div>
            <Delivery
              {...{ addresses, select, editing, setEditing }}
              selected={addressId}
              disabled={busy || !!savedId}
              saved={(a) => {
                setSavedId(a._id);
                select("");
                apply(summary.code, summary.walletPaise > 0, true, a._id);
              }}
            />
            <section className="checkout-panel">
              <h2>02 / Coupons</h2>
              {summary.code ? (
                <div className="checkout-row">
                  {summary.code} applied{" "}
                  <button disabled={busy} onClick={() => apply("")}>
                    Remove
                  </button>
                </div>
              ) : (
                <>
                  <Form
                    className="checkout-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      apply(code);
                    }}
                  >
                    <input
                      required
                      name="coupon"
                      aria-label="Coupon code"
                      placeholder="Coupon code"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                    <button disabled={busy}>Apply</button>
                  </Form>
                  {offers.map((c) => (
                    <article key={c._id} className="checkout-option">
                      <strong>
                        {c.title} ·{" "}
                        {c.kind === "fixed" ? inr(c.value) : c.value + "%"} off
                      </strong>
                      <p>{c.description}</p>
                      <p>
                        Min. {inr(c.minimum)}{" "}
                        {c.maximum && "· Up to " + inr(c.maximum)} · Ends{" "}
                        {new Date(c.expiresAt).toLocaleString("en-IN")}
                      </p>
                      <button disabled={busy} onClick={() => apply(c.code)}>
                        Apply {c.code}
                      </button>
                    </article>
                  ))}
                </>
              )}
            </section>
            <section className="checkout-panel">
              <h2>03 / Payment</h2>
              <TestModeNotice />
              <StoreCredit
                summary={summary}
                busy={busy}
                apply={(selected) => apply(summary.code, selected)}
              />
              {summary.outstanding > 0 &&
                ["COD", "ONLINE"].map((m) => (
                  <label key={m} className="checkout-option">
                    <input
                      type="radio"
                      name="payment"
                      checked={method === m}
                      onChange={() => setMethod(m)}
                    />
                    {paymentMethods[m]}
                  </label>
                ))}
            </section>
          </div>
          <Summary summary={summary}>
            <p>Free shipping from ₹1,999 after discounts. Otherwise ₹80.</p>
            {error && (
              <Recovery
                retry={
                  stale && !busy
                    ? () => apply(summary.code, summary.walletPaise > 0, true)
                    : undefined
                }
                title={
                  savedId
                    ? "Address saved"
                    : placingError
                      ? "Confirmation unavailable"
                      : "Summary update unsuccessful"
                }
                message={
                  savedId
                    ? "Refresh checkout to continue. Your address is already saved. " +
                      error
                    : placingError
                      ? error + " Check My Orders before placing another order."
                      : error
                }
                cart
              >
                {placingError && (
                  <Link className="result-primary" to="/account/orders">
                    View order status
                  </Link>
                )}
              </Recovery>
            )}
            <button
              className="checkout-primary"
              disabled={busy || stale || !!savedId || !addressId || !!editing}
              onClick={place}
            >
              {busy
                ? "Please wait…"
                : method === "COD" || summary.outstanding === 0
                  ? "Place order"
                  : "Pay " + inr(summary.outstanding / 100)}
            </button>
          </Summary>
        </div>
      )}
    </main>
  );
}
