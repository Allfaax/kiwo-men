import LogoutConfirmation from "../LogoutConfirmation";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const menuItems = [
  { label: "Overview", path: "/account" },
  { label: "My Profile", path: "/account/profile" },
  { label: "Security", path: "/account/security" },
  { label: "My Addresses", path: "/account/addresses" },
  { label: "My Orders", path: "/account/orders" },
  { label: "My Wallet", path: "/account/wallet" },
];

function AccountSidebar() {
  const { logout, loggingOut } = useAuth();

  return (
    <aside className="account-sidebar">
      {/* Sidebar Header */}

      <div className="account-sidebar-header">
        <span className="account-sidebar-brand">KIWO.MEN</span>

        <p>MY ACCOUNT</p>
      </div>

      {/* Account Navigation */}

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

      <LogoutConfirmation
        loggingOut={loggingOut}
        onLogout={() => logout({ redirectTo: "/" })}
      />
    </aside>
  );
}

export default AccountSidebar;
