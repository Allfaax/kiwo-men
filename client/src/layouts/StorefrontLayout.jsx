
import { Outlet } from "react-router-dom";

import Navbar from "../components/storefront/Navbar";

import "../styles/storefront.css";

function StorefrontLayout() {
  return (
    <div className="storefront-shell">

      <Navbar />

      <main className="storefront-main">
        <Outlet />
      </main>

    </div>
  );
}

export default StorefrontLayout;
