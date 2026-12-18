import { useAuth } from "../../context/AuthContext";

export default function AdminHeader() {
  const { user } = useAuth();
  return (
    <header className="admin-header">
      <div>
        <h1>Admin Panel</h1>
        <p>KIWO MEN · Store management</p>
      </div>
      <div className="admin-user-info">
        <span>{user?.name}</span>
        <small>Administrator</small>
      </div>
    </header>
  );
}
