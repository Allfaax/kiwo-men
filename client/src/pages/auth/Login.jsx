
import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { loginCustomer , getCurrentUser} from "../../services/auth.services";

function Login() {
  const { switchPage } = useOutletContext();
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);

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
  setLoading(true);

  try {
    await loginCustomer(form);

    const result = await getCurrentUser();

    console.log("GET ME RESPONSE:", result);

    if (!result?.data) {
      throw new Error("Unable to retrieve your account");
    }

    setUser(result.data);

    if (result.data.role === "admin") {
      navigate("/admin", { replace: true });
    } else {
      navigate("/", { replace: true });
    }
  } catch (err) {
    setError(err.message);
  } finally {
    setLoading(false);
  }
};

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h1>WELCOME BACK</h1>
      <p>Sign in to your kiwo.men account.</p>

      <label htmlFor="login-email">EMAIL ADDRESS</label>
      <input
        id="login-email"
        type="email"
        name="email"
        placeholder="name@example.com"
        value={form.email}
        onChange={handleChange}
        required
      />

      <label htmlFor="login-password">PASSWORD</label>
      <div className="password-field">
        <input
          id="login-password"
          type={showPassword ? "text" : "password"}
          name="password"
          placeholder="Enter password"
          value={form.password}
          onChange={handleChange}
          required
        />
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
        >
          {showPassword ? "HIDE" : "SHOW"}
        </button>
      </div>

      <Link to="/forgot-password" className="forgot-link">
        Forgot password?
      </Link>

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
        {loading ? "SIGNING IN..." : "SIGN IN →"}
      </button>

      <p className="auth-switch">
        New to kiwo.men?{" "}
        <Link
          to="/register"
          onClick={(e) => {
            e.preventDefault();
            switchPage("/register");
          }}
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}

export default Login;
