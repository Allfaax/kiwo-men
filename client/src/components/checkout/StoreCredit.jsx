import { inr } from "../../services/checkout";

export default function StoreCredit({ summary, busy, apply }) {
  const { available = 0, walletPaise, outstanding } = summary;
  const selected = walletPaise > 0;
  return (
    <div className="checkout-wallet">
      <label>
        <input
          type="checkbox"
          checked={selected}
          disabled={busy || !available}
          aria-describedby="wallet-info"
          onChange={(e) => apply(e.target.checked)}
        />
        <svg
          aria-hidden="true"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        >
          <path d="M20 7V3L5 5a3 3 0 0 0-2 3v10a2 2 0 0 0 2 2h16V7H5" />
          <path d="M21 11h-5a2.5 2.5 0 0 0 0 5h5" />
        </svg>
        <strong>Pay with Wallet</strong>
      </label>
      <div id="wallet-info" role="status">
        <p>Development store credit available · {inr(available / 100)}</p>
        {!available ? (
          <p>No credit available. Choose a payment method below.</p>
        ) : selected ? (
          <p>
            {inr(walletPaise / 100)} applied.{" "}
            {outstanding > 0
              ? "Your balance covers part of this order. Choose how to pay the remaining " +
                inr(outstanding / 100) +
                "."
              : "No additional payment method required."}
          </p>
        ) : (
          <p>Use up to your full balance, capped at the order total.</p>
        )}
      </div>
    </div>
  );
}
