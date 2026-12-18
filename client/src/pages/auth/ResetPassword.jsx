import {feedback as notify} from "../../utils/notify";
import Form from "../../components/Form";

import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  resetPassword,
  getCurrentUser,
} from "../../services/auth.services";
import { useAuth } from "../../context/AuthContext";

function ResetPassword({admin=false}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setUser } = useAuth();

  const email = searchParams.get("email") || "";

  const [form, setForm] = useState({
    code: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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

    if (!email) {
      setError("Email address is missing");
      return;
    }

    if (!/^\d{6}$/.test(form.code)) {
      setError("Enter a valid 6-digit OTP");
      return;
    }

    if (form.newPassword !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);

    try {
      await resetPassword({
        email,
        code: form.code,
        newPassword: form.newPassword,
      },admin);

      // Backend creates the new authenticated session.
      const result = await getCurrentUser(admin);

      if (!result?.data) {
        throw new Error("Unable to retrieve your account");
      }

      setUser(result.data);notify.success("Password reset.");
      navigate(admin?"/admin":"/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form className="auth-form" onSubmit={handleSubmit}>
      <h1>RESET PASSWORD</h1>

      <p>
        Enter the code sent to <strong>{email}</strong> and
        choose a new password.
      </p>

      <label htmlFor="reset-code">RESET CODE</label>
      <input
        id="reset-code"
        name="code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="000000"
        value={form.code}
        onChange={(e) =>
          setForm((prev) => ({
            ...prev,
            code: e.target.value.replace(/\D/g, ""),
          }))
        }
        required
      />

      <label htmlFor="reset-password">NEW PASSWORD</label>
      <div className="password-field">
        <input
          id="reset-password"
          name="newPassword"
          type={showPassword ? "text" : "password"}
          placeholder="Minimum 8 characters"
          value={form.newPassword}
          onChange={handleChange}
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          required
        />
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
        >
          {showPassword ? "HIDE" : "SHOW"}
        </button>
      </div>

      <label htmlFor="reset-confirm">CONFIRM NEW PASSWORD</label>
      <input
        id="reset-confirm"
        name="confirmPassword"
        type={showPassword ? "text" : "password"}
        placeholder="Repeat new password"
        value={form.confirmPassword}
        onChange={handleChange}
        autoComplete="new-password"
        required
      />

      {error && (
        <p role="alert" className="auth-error">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="auth-submit"
        disabled={loading}
      >
        {loading ? "RESETTING..." : "RESET PASSWORD →"}
      </button>

      <p className="auth-switch">
        Remember your password? <Link to={admin?"/admin/login":"/login"}>Sign in</Link>
      </p>
    </Form>
  );
}

export default ResetPassword;
