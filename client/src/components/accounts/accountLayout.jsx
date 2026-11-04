
import { Outlet } from "react-router-dom";
import AccountSidebar from "./AccountSidebar";
import "../../styles/account.css";

function AccountLayout() {
  return (
    <div className="account-layout">
      <AccountSidebar />

      <main className="account-content">
        <Outlet />
      </main>
    </div>
  );
}

export default AccountLayout;
