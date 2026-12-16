
import { Routes, Route } from "react-router-dom";

import AuthLayout from "./layouts/AuthLayout";
import AdminLayout from "./layouts/AdminLayout";
import StorefrontLayout from "./layouts/StorefrontLayout";

import ProtectedRoute from "./components/ProtectedRoute";

import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import VerifyOtp from "./pages/auth/verify.otp";
import Home from "./pages/home";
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

import AdminDashboard from "./pages/admin/AdminDashboard";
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



function App() {
  return (

    <Routes>

      {/* =====================================
          CUSTOMER STOREFRONT
          Shared Navbar across customer pages
      ===================================== */}

      <Route element={<StorefrontLayout />}>

        {/* Public Pages */}

        <Route path="/" element={<Home />} />

        <Route
          path="/products"
          element={<ProductListing />}
        />

        <Route
          path="/products/:productId"
          element={<ProductDetails />}
        />


        {/* Customer-only Pages */}

        <Route element={<ProtectedRoute allowedRoles={["customer"]} />}>

          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          {["payment","success","failure"].map(view => (
            <Route key={view} path={"/checkout/"+view+"/:id"} element={<OrderResult key={view} view={view}/>} />
          ))}

          <Route path="/wishlist" element={<Wishlist />} />


          {/* Profile Routes */}

          <Route path="/profile" element={<Profile />} />

          <Route
            path="/profile/change-password"
            element={<ChangePassword />}
          />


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

          <Route index element={<AdminDashboard />} />

          <Route path="customers" element={<Customers />} />

          <Route path="categories" element={<Categories />} />

          <Route path="products" element={<Products />} />
          <Route path="offers" element={<Coupons />} />
          <Route path="orders" element={<AccountOrders admin />} />
          <Route path="orders/:id" element={<OrderDetails admin />} />
          <Route path="returns" element={<Returns />} />
          <Route path="returns/:id" element={<Returns />} />

        </Route>

      </Route>


      {/* =====================================
          AUTHENTICATION ROUTES
          Independent Auth Layout
      ===================================== */}

      <Route element={<AuthLayout />}>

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
