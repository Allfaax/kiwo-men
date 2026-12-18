import { Link } from "react-router-dom";
import useAccountTitle from "../hooks/useAccountTitle";
export default function NotFound() {
  useAccountTitle("Page Not Found");
  return (
    <article className="store-info">
      <small>KIWO / MEN · 404</small>
      <h1>Page Not Found</h1>
      <p>The page may have moved or the address may be incomplete.</p>
      <Link className="info-action" to="/">
        Back to home
      </Link>
      <Link className="info-action secondary" to="/products">
        Explore collection
      </Link>
    </article>
  );
}
