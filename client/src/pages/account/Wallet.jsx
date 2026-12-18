import TestModeNotice from "../../components/checkout/TestModeNotice";
import { Link } from "react-router-dom";
import useAccountTitle from "../../hooks/useAccountTitle";
import Records from "../../components/orders/Records";
import Resource from "../../components/orders/Resource";
import { inr } from "../../services/checkout";

const labels = {
  cancellation: "Cancellation Refund",
  return: "Return Refund",
  redemption: "Wallet Amount Used",
  reservation: "Amount on Hold",
  restoration: "Hold Released",
};
const descriptions = {
  cancellation: "Refunded to Wallet.",
  return: "Refunded to Wallet.",
  redemption: "Store credit used to pay for this order.",
  reservation: "Temporarily held while payment is pending.",
  restoration: "Previously held credit is available again.",
};

function Transactions({ rows }) {
  return rows.map((t) => {
    const credit = t.type === "return" || t.type === "cancellation";
    const spent = t.type === "redemption";
    return (
      <article key={t._id} className="order-card">
        <div className="order-flex">
          <strong>{labels[t.type]}</strong>
          <strong
            className={
              credit ? "order-credit" : spent ? "order-debit" : "wallet-hold"
            }
          >
            {credit ? "+" : spent ? "−" : ""}
            {inr(t.amount / 100)}
          </strong>
        </div>
        <p>
          {spent && t.before === t.after
            ? "Previously held credit used for this order. No further deduction."
            : descriptions[t.type]}
        </p>
        <p>
          <time dateTime={t.createdAt}>
            {new Date(t.createdAt).toLocaleString("en-IN")}
          </time>{" "}
          · <Link to={"/account/orders/" + t.order}>{t.orderReference}</Link>
        </p>
        <small>{t.reference}</small>
      </article>
    );
  });
}
export default function Wallet() {
  useAccountTitle("My Wallet");
  return (
    <div className="wallet-view">
      <Resource path="wallet">
        {({ available, reserved }) => (
          <section className="order-card wallet-summary">
            <h1>My Wallet</h1>
            <p>Available Wallet Balance</p>
            <strong className="wallet-balance">{inr(available / 100)}</strong>
            {reserved > 0 && (
              <p className="wallet-hold">
                Amount on Hold · {inr(reserved / 100)}
              </p>
            )}
          </section>
        )}
      </Resource>
      <TestModeNotice />
      <Records
        title="Transaction history"
        heading="h2"
        path="wallet/transactions"
        labels={labels}
        filters={{ type: Object.keys(labels) }}
        emptyMessage="No wallet transactions to show."
      >
        {(rows) => <Transactions rows={rows} />}
      </Records>
    </div>
  );
}
