import { inr } from "../../services/checkout";
import Status from "./Status";

const methods = {
  COD: "Cash on delivery",
  ONLINE: "Online payment",
  WALLET: "Store credit",
};

export default function PaymentSummary({ order }) {
  const {
    method,
    paymentState,
    redeemed,
    reservedPaise,
    outstanding,
    refunded,
    paidPaise,
  } = order;
  const split = redeemed > 0 && paidPaise > redeemed;
  const amounts = [
    [
      method === "COD" ? "Cash collected" : "Online payment",
      split ? paidPaise - redeemed : 0,
    ],
    ["Store credit redeemed", method === "WALLET" ? 0 : redeemed],
    ["Store Credit on Hold", reservedPaise],
    ["Amount Due", outstanding],
    ["Refunded to Wallet", refunded],
  ];
  return (
    <section className="order-card order-payment">
      <h2 className="order-pair">
        Payment <Status value={paymentState} />
      </h2>
      <p>{methods[method] || method}</p>
      {amounts.map(
        ([label, amount]) =>
          amount > 0 && (
            <p key={label} className="order-pair">
              {label}
              <span>{inr(amount / 100)}</span>
            </p>
          ),
      )}
      {Number.isFinite(paidPaise) && (
        <div className="order-pair order-paid-total">
          Total Paid <strong>{inr(paidPaise / 100)}</strong>
        </div>
      )}
    </section>
  );
}
