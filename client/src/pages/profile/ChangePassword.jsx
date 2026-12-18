import { useAuth } from "../../context/AuthContext";
import { feedback as notify } from "../../utils/notify";
import Form from "../../components/Form";

import { useState } from "react";
import { changePassword } from "../../services/profile.services";

function ChangePassword() {
  const { user } = useAuth();
  const [form, setForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (form.newPassword !== form.confirmPassword) {
      setError("New passwords do not match");
      return;
    }

    setLoading(true);

    try {
      await changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });

      notify.success("Password changed successfully");

      setForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "12px",
    marginTop: "8px",
    marginBottom: "18px",
    borderRadius: "6px",
    border: "1px solid #303036",
    background: "#1c1c20",
    color: "#f5f5f4",
    boxSizing: "border-box",
  };

  if (user?.hasPassword === false)
    return <p>Manage your password through Google.</p>;
  return (
    <main
      style={{
        background: "#09090b",
        color: "#f5f5f4",
        minHeight: "100vh",
        padding: "40px",
      }}
    >
      <div style={{ maxWidth: "500px" }}>
        <h1>CHANGE PASSWORD</h1>
        <p style={{ color: "#a1a1aa" }}>Update your account password.</p>

        <Form onSubmit={handleSubmit}>
          <label htmlFor="current-password">CURRENT PASSWORD</label>
          <input
            id="current-password"
            type="password"
            name="currentPassword"
            value={form.currentPassword}
            onChange={handleChange}
            autoComplete="current-password"
            required
            style={inputStyle}
          />

          <label htmlFor="new-password">NEW PASSWORD</label>
          <input
            id="new-password"
            type="password"
            name="newPassword"
            value={form.newPassword}
            onChange={handleChange}
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
            style={inputStyle}
          />

          <label htmlFor="confirm-password">CONFIRM NEW PASSWORD</label>
          <input
            id="confirm-password"
            type="password"
            name="confirmPassword"
            value={form.confirmPassword}
            onChange={handleChange}
            autoComplete="new-password"
            required
            style={inputStyle}
          />

          {error && (
            <p role="alert" style={{ color: "#f87171" }}>
              {error}
            </p>
          )}

          {success && (
            <p role="status" style={{ color: "#4ade80" }}>
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              padding: "14px 24px",
              background: "#f5f5f4",
              color: "#09090b",
              border: "none",
              borderRadius: "6px",
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "UPDATING..." : "CHANGE PASSWORD"}
          </button>
        </Form>
      </div>
    </main>
  );
}

export default ChangePassword;
