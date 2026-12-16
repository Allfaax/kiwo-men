import { NavLink } from "react-router-dom";

function AdminSidebar() {
  const navigationItems = [
    { label: "Dashboard", path: "/admin" },
    { label: "Customers", path: "/admin/customers" },
    { label: "Products", path: "/admin/products" },
    { label: "Categories", path: "/admin/categories" },
    { label: "Orders", path: "/admin/orders" },
    { label: "Returns", path: "/admin/returns" },
    { label: "Payments", path: "/admin/payments" },
    { label: "Coupons & Offers", path: "/admin/offers" },
    { label: "Wallet", path: "/admin/wallet" },
    { label: "Inventory", path: "/admin/inventory" },
    { label: "Settings", path: "/admin/settings" },
  ];

  return (
    <aside className="admin-sidebar">
      <div className="admin-brand">
        <h2>kiwo.men</h2>
        <span>ADMIN PANEL</span>
      </div>

      <nav className="admin-navigation">
        {navigationItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/admin"}
            className={({ isActive }) =>
              isActive ? "admin-nav-link active" : "admin-nav-link"
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="admin-sidebar-footer">
      </div>
    </aside>
  );
}

export default AdminSidebar;
