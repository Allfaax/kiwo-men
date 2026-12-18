import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const accountSections = [
  {
    title: "My Profile",
    description: "Manage your name and profile picture.",
    link: "/account/profile",
  },
  {
    title: "Security",
    description: "Update your password and email address.",
    link: "/account/security",
  },
  {
    title: "My Addresses",
    description: "Manage your delivery addresses.",
    link: "/account/addresses",
  },
  {
    title: "My Orders",
    description: "Track your purchases and order history.",
    link: "/account/orders",
  },
  {
    title: "My Wallet",
    description: "View your store credit and transactions.",
    link: "/account/wallet",
  },
];

export default function AccountOverview() {
  const { user } = useAuth();

  return (
    <div className="account-overview">
      <div className="account-page-heading">
        <p className="account-eyebrow">Account overview</p>
        <h1>Welcome back{user?.name ? ", " + user.name.split(" ")[0] : ""}</h1>
      </div>
      <div className="account-user-summary">
        <div className="account-user-avatar">
          {user?.profileImageUrl ? (
            <img src={user.profileImageUrl} alt="Profile" />
          ) : (
            <span>{user?.name?.charAt(0).toUpperCase() || "K"}</span>
          )}
        </div>

        <div>
          <h2>{user?.name}</h2>
          <p>{user?.email}</p>
        </div>
        <Link className="account-outline-button" to="/account/profile">
          Edit profile
        </Link>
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
            <span aria-hidden="true">→</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
