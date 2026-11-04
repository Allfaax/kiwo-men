
import { NavLink } from "react-router-dom";

const menuItems = [
  { label: "Overview", path: "/account" },
  { label: "My Profile", path: "/account/profile" },
  { label: "Security", path: "/account/security" },
  { label: "My Addresses", path: "/account/addresses" },
  { label: "My Orders", path: "/account/orders" },
];

function AccountSidebar() {
  return (
    <aside className="account-sidebar">
      <div className="account-sidebar-header">
        <span className="account-sidebar-brand">KIWO.MEN</span>
        <p>MY ACCOUNT</p>
      </div>

      <nav className="account-nav" aria-label="Account navigation">
        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/account"}
            className={({ isActive }) =>
              `account-nav-link ${isActive ? "active" : ""}`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

export default AccountSidebar;
