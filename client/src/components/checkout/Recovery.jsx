import { Link } from "react-router-dom";
import "../../styles/order-result.css";

export default function Recovery({
  title,
  message,
  retry,
  cart,
  pending,
  children,
}) {
  return (
    <section className="result-card recovery-card">
      <div className="result-icon" aria-hidden="true">
        {pending ? "…" : "!"}
      </div>
      <h2>{title}</h2>
      <p role={pending ? "status" : "alert"}>{message}</p>
      <div className="result-actions">
        {retry && (
          <button
            type="button"
            className="result-primary order-primary"
            onClick={retry}
          >
            Try again
          </button>
        )}
        {children}
        {cart && <Link to="/cart">Back to cart</Link>}
        <Link to="/products">Continue shopping</Link>
      </div>
    </section>
  );
}
