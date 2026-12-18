import { Routes, Route } from "react-router-dom";

import AuthLayout from "./layouts/AuthLayout";
import AdminLayout from "./layouts/AdminLayout";
import StorefrontLayout from "./layouts/StorefrontLayout";

import ProtectedRoute from "./components/protectedRoute";

import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import VerifyOtp from "./pages/auth/verify.otp";
import Home from "./pages/home";
import About from "./pages/About";
import Information from "./pages/Information";
import { information } from "./pages/storeInformation";
import NotFound from "./pages/NotFound";
import { useLocation } from "react-router-dom";
import useAccountTitle from "./hooks/useAccountTitle";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";

import Profile from "./pages/profile/Profile";
import ChangePassword from "./pages/profile/ChangePassword";

import AccountLayout from "./components/accounts/accountLayout";
import AccountOverview from "./pages/account/AccountOverview";
import AccountProfile from "./pages/account/AccountProfile";
import AccountSecurity from "./pages/account/AccountSecurity";
import AccountAddresses from "./pages/account/AccountAddresses";
import AccountOrders from "./pages/account/AccountOrders";
import OrderDetails from "./pages/account/OrderDetails";
import Wallet from "./pages/account/Wallet";
import Returns from "./pages/admin/Returns";
import Inventory from "./pages/admin/Inventory";

import { lazy, Suspense } from "react";
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const SalesReport = lazy(() => import("./pages/admin/SalesReport"));
import Customers from "./pages/admin/Customers";
import Categories from "./pages/admin/Categories";
import Products from "./pages/admin/Products";

import ProductListing from "./pages/products/ProductListing";
import ProductDetails from "./pages/products/ProductDetails";

import Cart from "./pages/cart/Cart";
import Coupons from "./pages/admin/Coupons";
import Checkout from "./pages/Checkout";
import OrderResult from "./pages/OrderResult";
import Wishlist from "./pages/wishlist/Wishlist";

const titles = {
  "/": "Home",
  "/about": "About Us",
  "/products": "The Collection",
  "/account": "My Account",
  "/profile": "My Profile",
  "/profile/change-password": "Change Password",
  "/account/profile": "My Profile",
  "/account/security": "Account Security",
  "/account/addresses": "My Addresses",
  "/checkout": "Checkout",
  "/login": "Sign In",
  "/admin/login": "Admin Sign In",
  "/admin/forgot-password": "Admin Password Recovery",
  "/admin/reset-password": "Admin Password Reset",
  "/register": "Register",
  "/verify-otp": "Verify Email",
  "/reset-password": "Reset Password",
  "/forgot-password": "Forgot Password",
  "/admin/offers": "Coupons & Offers",
};
function App() {
  const { pathname } = useLocation();
  const path = pathname.toLowerCase().replace(/\/$/, "") || "/";
  const adminPage = path.split("/")[2];
  const adminTitle =
    path.startsWith("/admin/") && adminPage
      ? "Admin " + adminPage[0].toUpperCase() + adminPage.slice(1)
      : null;
  useAccountTitle(
    titles[path] || information[path.slice(1)]?.[0] || adminTitle,
  );
  return (
    <Routes>
      {/* =====================================
          CUSTOMER STOREFRONT
          Shared Navbar across customer pages
      ===================================== */}

      <Route element={<StorefrontLayout />}>
        {/* Public Pages */}

        <Route path="/" element={<Home />} />
        <Route path="*" element={<NotFound />} />
        <Route path="/about" element={<About />} />
        {Object.keys(information).map((page) => (
          <Route
            key={page}
            path={"/" + page}
            element={<Information page={page} />}
          />
        ))}

        <Route path="/products" element={<ProductListing />} />

        <Route path="/products/:productId" element={<ProductDetails />} />

        {/* Customer-only Pages */}

        <Route element={<ProtectedRoute allowedRoles={["customer"]} />}>
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          {["payment", "success", "failure"].map((view) => (
            <Route
              key={view}
              path={"/checkout/" + view + "/:id"}
              element={<OrderResult key={view} view={view} />}
            />
          ))}

          <Route path="/wishlist" element={<Wishlist />} />

          {/* Profile Routes */}

          <Route path="/profile" element={<Profile />} />

          <Route path="/profile/change-password" element={<ChangePassword />} />

          {/* Customer Account Routes */}

          <Route path="/account" element={<AccountLayout />}>
            <Route index element={<AccountOverview />} />

            <Route path="profile" element={<AccountProfile />} />

            <Route path="security" element={<AccountSecurity />} />

            <Route path="addresses" element={<AccountAddresses />} />

            <Route path="orders" element={<AccountOrders />} />
            <Route path="orders/:id" element={<OrderDetails />} />
            <Route path="wallet" element={<Wallet />} />
          </Route>
        </Route>
      </Route>

      {/* =====================================
          ADMIN ROUTES
          Independent Admin Layout
      ===================================== */}

      <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route
            index
            element={
              <Suspense fallback={<p role="status">Loading dashboard…</p>}>
                <AdminDashboard />
              </Suspense>
            }
          />

          <Route path="sales-report" element={<Suspense fallback={<p role="status">Loading sales report…</p>}><SalesReport /></Suspense>} />
          <Route path="customers" element={<Customers />} />

          <Route path="categories" element={<Categories />} />

          <Route path="products" element={<Products />} />
          <Route path="offers" element={<Coupons />} />
          <Route path="orders" element={<AccountOrders admin />} />
          <Route path="orders/:id" element={<OrderDetails admin />} />
          <Route path="returns" element={<Returns />} />
          <Route path="inventory" element={<Inventory />} />
          <Route path="returns/:id" element={<Returns />} />
        </Route>
      </Route>

      {/* =====================================
          AUTHENTICATION ROUTES
          Independent Auth Layout
      ===================================== */}

      <Route element={<AuthLayout />}>
        <Route
          path="/admin/forgot-password"
          element={<ForgotPassword admin />}
        />
        <Route path="/admin/reset-password" element={<ResetPassword admin />} />
        <Route path="/admin/*" element={<NotFound />} />
        <Route path="/admin/login" element={<Login admin />} />
        <Route path="/login" element={<Login />} />

        <Route path="/register" element={<Register />} />

        <Route path="/verify-otp" element={<VerifyOtp />} />

        <Route path="/forgot-password" element={<ForgotPassword />} />

        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>
    </Routes>
  );
}

export default App;
