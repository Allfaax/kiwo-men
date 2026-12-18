import Form from "../../components/Form";

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { forgotPassword } from "../../services/auth.services";

function ForgotPassword({ admin = false }) {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      await forgotPassword(normalizedEmail, admin);

      navigate(
        `${admin ? "/admin" : ""}/reset-password?email=${encodeURIComponent(normalizedEmail)}`,
        { replace: true },
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form className="auth-form" onSubmit={handleSubmit}>
      <h1>FORGOT PASSWORD</h1>
      <p>Enter your email address to request a password reset code.</p>

      <label htmlFor="forgot-email">EMAIL ADDRESS</label>
      <input
        id="forgot-email"
        name="email"
        type="email"
        placeholder="name@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />

      {error && (
        <p role="alert" className="auth-error">
          {error}
        </p>
      )}

      <button type="submit" className="auth-submit" disabled={loading}>
        {loading ? "SENDING..." : "CONTINUE →"}
      </button>

      <p className="auth-switch">
        Remember your password?{" "}
        <Link to={admin ? "/admin/login" : "/login"}>Sign in</Link>
      </p>
    </Form>
  );
}

export default ForgotPassword;
