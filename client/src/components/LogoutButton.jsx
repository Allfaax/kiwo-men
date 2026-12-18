export default function LogoutButton({ onClick, loggingOut }) {
  return (
    <button
      type="button"
      className="account-logout-button"
      onClick={onClick}
      disabled={loggingOut}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M10 17l5-5-5-5" />
        <path d="M15 12H3" />
        <path d="M12 3h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-6" />
      </svg>

      <span>{loggingOut ? "Logging out..." : "Logout"}</span>
    </button>
  );
}
