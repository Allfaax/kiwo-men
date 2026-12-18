import {feedback as notify} from "../../utils/notify";
import Form from "../../components/Form";

import { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import {
  verifyEmailOtp,
  resendVerificationOtp,
} from "../../services/auth.services";
import { useAuth } from "../../context/AuthContext";
import { getCurrentUser } from "../../services/auth.services";

function VerifyOtp() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setUser } = useAuth();

  const email = searchParams.get("email") || "";

  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [resendLoading, setResendLoading] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [resendMessage, setResendMessage] = useState("");

  // Countdown timer
  useEffect(() => {
    if (countdown <= 0) return;

    const timer = setTimeout(() => {
      setCountdown((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown]);

  // Verify OTP
  
const handleSubmit = async (e) => {
  e.preventDefault();

  setError("");
  setResendMessage("");

  if (!email) {
    setError("Email address is missing");
    return;
  }

  if (!/^\d{6}$/.test(code)) {
    setError("Enter a valid 6-digit OTP");
    return;
  }

  setLoading(true);

  try {
    // Verify OTP only once.
    // The backend also creates the login session.
    await verifyEmailOtp({
      email,
      code,
    });

    // Retrieve the now-authenticated customer.
    const result = await getCurrentUser();

    if (!result?.data) {
      throw new Error("Unable to retrieve your account");
    }

    // Synchronize React state with the backend session.
    setUser(result.data);notify.success("Email verified.");

    // Navigate only after authentication state is updated.
    navigate("/", { replace: true });

  } catch (err) {
    setError(err.message);
  } finally {
    setLoading(false);
  }
};


  // Resend OTP
  const handleResend = async () => {
    if (!email || countdown > 0 || resendLoading) return;

    setResendLoading(true);
    setError("");
    setResendMessage("");

    try {
      const result = await resendVerificationOtp(email);

      setResendMessage(result.message);
      setCountdown(60);
      setCode("");
    } catch (err) {
      setError(err.message);
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <Form className="auth-form" onSubmit={handleSubmit}>
      <h1>VERIFY EMAIL</h1>

      <p>
        Enter the six-digit verification code sent to{" "}
        <strong>{email}</strong>.
      </p>

      <label htmlFor="verification-code">
        VERIFICATION CODE
      </label>

      <input
        id="verification-code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="000000"
        value={code}
        onChange={(e) => {
          const value = e.target.value.replace(/\D/g, "");
          setCode(value);
        }}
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
        disabled={loading || resendLoading}
      >
        {loading ? "VERIFYING..." : "VERIFY EMAIL →"}
      </button>

      <p className="auth-switch">
        Didn't receive the code?{" "}
        <button
          type="button"
          onClick={handleResend}
          disabled={countdown > 0 || resendLoading || loading}
          style={{
            background: "none",
            border: "none",
            padding: 0,
            color: countdown > 0 ? "#71717a" : "#f5f5f4",
            cursor:
              countdown > 0 || resendLoading || loading
                ? "not-allowed"
                : "pointer",
            textDecoration: "underline",
            font: "inherit",
          }}
        >
          {resendLoading
            ? "Sending..."
            : countdown > 0
              ? `Resend in ${countdown}s`
              : "Resend OTP"}
        </button>
      </p>

      {resendMessage && (
        <p role="status" className="auth-success">
          {resendMessage}
        </p>
      )}

      <p className="auth-switch">
        Already verified? <Link to="/login">Sign in</Link>
      </p>
    </Form>
  );
}

export default VerifyOtp;
