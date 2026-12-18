import GoogleSignIn from "../../components/GoogleSignIn";
import {feedback as notify} from "../../utils/notify";
import { getSafeReturnPath } from "../../utils/returnPath";
import Form from "../../components/Form";

import { useState } from "react";
import { Link, useLocation, useOutletContext, useNavigate } from "react-router-dom";
import { registerCustomer } from "../../services/auth.services";

function Register() {
  const { switchPage } = useOutletContext();
  const navigate = useNavigate();
  const location = useLocation();

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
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
    setSuccess("");

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);

    try {
      await registerCustomer({
        name: form.name,
        email: form.email,
        password: form.password,
      });

      notify.info("Check your email for the verification code.");
      navigate(
        `/verify-otp?email=${encodeURIComponent(form.email.trim().toLowerCase())}`,
        { replace: true }
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <><Form className="auth-form" onSubmit={handleSubmit}>
      <h1>CREATE ACCOUNT</h1>
      <p>Become part of the kiwo.men collection.</p>

      <label htmlFor="register-name">FULL NAME</label>
      <input
        id="register-name"
        name="name"
        type="text"
        placeholder="Your full name"
        value={form.name}
        onChange={handleChange}
        minLength={2}
        maxLength={60}
        required
      />

      <label htmlFor="register-email">EMAIL ADDRESS</label>
      <input
        id="register-email"
        name="email"
        type="email"
        placeholder="name@example.com"
        value={form.email}
        onChange={handleChange}
        required
      />

      <label htmlFor="register-password">PASSWORD</label>
      <div className="password-field">
        <input
          id="register-password"
          name="password"
          type={showPassword ? "text" : "password"}
          placeholder="Minimum 8 characters"
          value={form.password}
          onChange={handleChange}
          minLength={8}
          maxLength={72}
          required
        />
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
        >
          {showPassword ? "HIDE" : "SHOW"}
        </button>
      </div>

      <label htmlFor="register-confirm">CONFIRM PASSWORD</label>
      <input
        id="register-confirm"
        name="confirmPassword"
        type={showPassword ? "text" : "password"}
        placeholder="Repeat your password"
        value={form.confirmPassword}
        onChange={handleChange}
        required
      />

      {success && (
        <p role="status" className="auth-success">
          {success}
        </p>
      )}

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
        {loading ? "CREATING ACCOUNT..." : "CREATE ACCOUNT →"}
      </button>

      <p className="auth-switch">
        Already a member?{" "}
        <Link
          to="/login"
          onClick={(e) => {
            e.preventDefault();
            switchPage("/login");
          }}
        >
          Sign in
        </Link>
      </p>
    </Form><GoogleSignIn to={getSafeReturnPath(location.state?.from)}/></>
  );
}

export default Register;
