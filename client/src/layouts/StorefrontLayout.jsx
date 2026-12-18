
import {useEffect} from "react";
import { Outlet,useLocation,Navigate } from "react-router-dom";

import Navbar from "../components/storefront/navbar";
import Footer from "../components/storefront/Footer";

import "../styles/storefront.css";

function StorefrontLayout() {
 const {pathname,hash}=useLocation();
 useEffect(()=>{const target=hash&&document.getElementById(hash.slice(1));if(target)target.scrollIntoView();else window.scrollTo(0,0)},[pathname,hash]);
 if(pathname==="/"&&hash==="#about")return <Navigate to="/about" replace/>;
  return (
    <div className="storefront-shell">

      <Navbar key={pathname+hash} />

      <main className="storefront-main">
        <Outlet />
      </main>
      <Footer />

    </div>
  );
}

export default StorefrontLayout;
