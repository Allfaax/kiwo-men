
import { useState, useRef } from "react";

import {
  Link,
  useOutletContext,
  useNavigate,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../../context/AuthContext";

import {
  loginCustomer,
  getCurrentUser,
} from "../../services/auth.services";


// ------------------------------------
// Validate Login Return Destination
// ------------------------------------


// ------------------------------------
// Validate Login Return Destination
// ------------------------------------


// ------------------------------------
// Validate Login Return Destination
// ------------------------------------


// ------------------------------------
// Validate Login Return Destination
// ------------------------------------

function getSafeReturnPath(from) {

  if (
    typeof from !== "string" ||
    !from.startsWith("/") ||
    from.startsWith("//") ||
    /[\\\u0000-\u001f\u007f]/.test(from)
  ) {
    return "/";
  }

  try {

    const destination = new URL(
      from,
      window.location.origin
    );

    if (
      destination.origin !== window.location.origin
    ) {
      return "/";
    }

    const allowedPaths = [
      "/",
      "/products",
      "/cart",
      "/wishlist",
      "/profile",
      "/profile/change-password",
      "/account",
      "/account/profile",
      "/account/security",
      "/account/addresses",
      "/account/orders",
    ];

    const isProductDetails =
      /^\/products\/[a-fA-F0-9]{24}$/.test(
        destination.pathname
      );

    if (
      !allowedPaths.includes(destination.pathname) &&
      !isProductDetails
    ) {
      return "/";
    }

    return (
      destination.pathname +
      destination.search +
      destination.hash
    );

  } catch {

    return "/";

  }

}





// ------------------------------------
// Login Component
// ------------------------------------

function Login() {

  const { switchPage } = useOutletContext();

  const navigate = useNavigate();

  const location = useLocation();

  const { setUser } = useAuth();


  // ------------------------------------
  // State
  // ------------------------------------

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const submittingRef = useRef(false);


  const [form, setForm] = useState({

    email: "",

    password: "",

  });


  // ------------------------------------
  // Handle Input Change
  // ------------------------------------

  const handleChange = (e) => {

    const { name, value } = e.target;

    setForm((previous) => ({

      ...previous,

      [name]: value,

    }));

  };


  // ------------------------------------
  // Handle Login Submission
  // ------------------------------------

  const handleSubmit = async (e) => {

    e.preventDefault();


    if (submittingRef.current) {
      return;
    }


    submittingRef.current = true;

    setError("");

    setLoading(true);


    try {

      // Create authenticated session

      await loginCustomer(form);


      // Retrieve authenticated user

      const result = await getCurrentUser();


      if (!result?.data) {

        throw new Error(
          "Unable to retrieve your account"
        );

      }


      const authenticatedUser = result.data;


      // Update Auth Context

      setUser(authenticatedUser);


      // Admin Redirect

      if (authenticatedUser.role === "admin") {

        navigate("/admin", {

          replace: true,

        });

        return;

      }


      // Customer Redirect

      const returnPath = getSafeReturnPath(
        location.state?.from
      );


      navigate(returnPath, {

        replace: true,

      });


    } catch (err) {

      setError(
        err.message || "Unable to sign in"
      );

    } finally {

      submittingRef.current = false;

      setLoading(false);

    }

  };


  // ------------------------------------
  // Render
  // ------------------------------------

  return (

    <form
      className="auth-form"
      onSubmit={handleSubmit}
      aria-busy={loading}
    >

      <h1>WELCOME BACK</h1>

      <p>Sign in to your kiwo.men account.</p>


      {/* Email Address */}

      <label htmlFor="login-email">

        EMAIL ADDRESS

      </label>

      <input
        id="login-email"
        type="email"
        name="email"
        placeholder="name@example.com"
        value={form.email}
        onChange={handleChange}
        autoComplete="email"
        disabled={loading}
        required
      />


      {/* Password */}

      <label htmlFor="login-password">

        PASSWORD

      </label>

      <div className="password-field">

        <input
          id="login-password"
          type={showPassword ? "text" : "password"}
          name="password"
          placeholder="Enter password"
          value={form.password}
          onChange={handleChange}
          autoComplete="current-password"
          disabled={loading}
          required
        />

        <button
          type="button"
          disabled={loading}
          onClick={() =>
            setShowPassword((previous) => !previous)
          }
        >

          {showPassword ? "HIDE" : "SHOW"}

        </button>

      </div>


      {/* Forgot Password */}

      <Link
        to="/forgot-password"
        className="forgot-link"
      >

        Forgot password?

      </Link>


      {/* Error Message */}

      {error && (

        <p
          role="alert"
          className="auth-error"
        >

          {error}

        </p>

      )}


      {/* Submit Button */}

      <button
        type="submit"
        className="auth-submit"
        disabled={loading}
      >

        {loading ? "SIGNING IN..." : "SIGN IN →"}

      </button>


      {/* Registration */}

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
