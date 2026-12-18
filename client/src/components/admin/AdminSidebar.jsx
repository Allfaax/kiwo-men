import { useAuth } from "../../context/AuthContext";
import LogoutConfirmation from "../LogoutConfirmation";
import AdminIcon from "./AdminIcon";
import { NavLink } from "react-router-dom";

function AdminSidebar() {
  const { logout, loggingOut } = useAuth();
  const handleLogout = () => logout({ redirectTo: "/" });
  const navigationItems = [
    { label: "Dashboard", path: "/admin" },
    { label: "Sales Report", path: "/admin/sales-report" },
    { label: "Customers", path: "/admin/customers" },
    { label: "Products", path: "/admin/products" },
    { label: "Categories", path: "/admin/categories" },
    { label: "Orders", path: "/admin/orders" },
    { label: "Returns", path: "/admin/returns" },
    { label: "Coupons & Offers", path: "/admin/offers" },
    { label: "Inventory", path: "/admin/inventory" },
  ];

  return (
    <aside className="admin-sidebar">
      <div className="admin-brand">
        <h2>KIWO.MEN</h2>
        <span>ADMIN PANEL</span>
      </div>

      <nav className="admin-navigation" aria-label="Administration">
        {navigationItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/admin"}
            className={({ isActive }) =>
              isActive ? "admin-nav-link active" : "admin-nav-link"
            }
          >
            <AdminIcon
              name={item.label === "Coupons & Offers" ? "Offers" : item.label}
            />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <LogoutConfirmation
        admin
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />
    </aside>
  );
}

export default AdminSidebar;
