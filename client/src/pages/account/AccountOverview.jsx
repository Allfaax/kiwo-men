
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const accountSections = [
  {
    title: "PERSONAL DETAILS",
    description: "Manage your name and profile picture.",
    link: "/account/profile",
    action: "EDIT PROFILE",
  },
  {
    title: "ACCOUNT SECURITY",
    description: "Update your password and email address.",
    link: "/account/security",
    action: "MANAGE SECURITY",
  },
  {
    title: "SAVED ADDRESSES",
    description: "Manage your delivery addresses.",
    link: "/account/addresses",
    action: "VIEW ADDRESSES",
  },
  {
    title: "MY ORDERS",
    description: "Track your purchases and order history.",
    link: "/account/orders",
    action: "VIEW ORDERS",
  },
];

export default function AccountOverview() {
  const { user } = useAuth();

  return (
    <div className="account-overview">
      <div className="account-page-heading">
        <p className="account-eyebrow">YOUR ACCOUNT</p>
        <h1>ACCOUNT OVERVIEW</h1>
        <p className="account-subtitle">
          Welcome back, {user?.name || "Customer"}.
        </p>
      </div>

      <div className="account-user-summary">
        <div className="account-user-avatar">
          {user?.profileImageUrl ? (
            <img
              src={user.profileImageUrl}
              alt="Profile"
            />
          ) : (
            <span>
              {user?.name?.charAt(0).toUpperCase() || "K"}
            </span>
          )}
        </div>

        <div>
          <h2>{user?.name}</h2>
          <p>{user?.email}</p>
        </div>
      </div>

      <div className="account-section-grid">
        {accountSections.map((section) => (
          <Link
            to={section.link}
            key={section.link}
            className="account-section-card"
          >
            <h3>{section.title}</h3>
            <p>{section.description}</p>
            <span>{section.action} →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
