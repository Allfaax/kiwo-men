const icons = {
  "Sales Report": "M3 3v18h18M7 17v-4m5 4V9m5 8V6M6 9l6-5 4 1 5-3",
  Dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  Customers:
    "M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2a6 6 0 0 1 6-5h4a6 6 0 0 1 6 5v2",
  Products: "M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10M7 5l9 5",
  Categories: "M2 6h8l2 3h10v11H2z",
  Orders: "M4 7h16l1 14H3z M8 10V6a4 4 0 0 1 8 0v4",
  Returns: "M8 4l-6 6 6 6M2 10h12a6 6 0 0 1 0 12h-3",
  Offers: "M3 4h9l10 10-8 8L3 11zM8 8h.2",
  Inventory: "M3 4h18v5H3z M5 9v12h14V9M10 13h4",
  Value: "M5 4h14M5 9h14M6 4h5a5 5 0 0 1 0 10H6l8 8",
  Average: "M3 20V4M3 20h18M7 15l4-5 4 2 6-8",
  Refresh: "M20 4v6h-6M4 20v-6h6M5 9a8 8 0 0 1 15 1M4 14a8 8 0 0 0 15 1",
};
export default function AdminIcon({ name }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
