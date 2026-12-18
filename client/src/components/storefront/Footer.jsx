import { Link } from "react-router-dom";
import "../../styles/information.css";
const sections = {
  Explore: [
    ["Home", "/"],
    ["The Collection", "/products"],
    ["New Arrivals", "/products?sortOrder=desc"],
    ["About Us", "/about"],
  ],
  "Customer Care": [
    ["Contact Us", "/contact"],
    ["Frequently Asked Questions", "/faq"],
    ["Shipping & Delivery", "/shipping-policy"],
    ["Returns & Refunds", "/return-policy"],
  ],
  "My Account": [
    ["My Profile", "/account/profile"],
    ["My Orders", "/account/orders"],
    ["My Wishlist", "/wishlist"],
    ["My Wallet", "/account/wallet"],
  ],
  Information: [
    ["Privacy Policy", "/privacy-policy"],
    ["Terms & Conditions", "/terms-and-conditions"],
    ["Cancellation Policy", "/cancellation-policy"],
  ],
};
export default function Footer() {
  return (
    <footer className="store-footer">
      <div className="footer-grid">
        <div>
          <Link to="/" className="storefront-brand">
            KIWO / MEN
          </Link>
          <p>Men’s jewellery for everyday wear. Clean lines, quiet details.</p>
        </div>
        {Object.entries(sections).map(([heading, links]) => (
          <nav key={heading} aria-label={heading}>
            <h2>{heading}</h2>
            {links.map(([name, to]) => (
              <Link key={to} to={to}>
                {name}
              </Link>
            ))}
          </nav>
        ))}
      </div>
      <small>© {new Date().getFullYear()} KIWO MEN</small>
    </footer>
  );
}
