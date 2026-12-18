import GoogleSignIn from "../../components/GoogleSignIn";
import {feedback as notify} from "../../utils/notify";
import { getSafeReturnPath } from "../../utils/returnPath";
import Form from "../../components/Form";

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
// Login Component
// ------------------------------------

function Login({admin=false}) {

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

      const login = await loginCustomer(form, admin);


      // Retrieve authenticated user

      const result = await getCurrentUser(login.data.role === "admin");


      if (!result?.data) {

        throw new Error(
          "Unable to retrieve your account"
        );

      }


      const authenticatedUser = result.data;


      // Update Auth Context

      if (authenticatedUser.role !== "admin" || admin) setUser(authenticatedUser);
      notify.success("Signed in successfully.");


      // Admin Redirect

      if (authenticatedUser.role === "admin") {

        navigate(location.state?.from?.startsWith("/admin/")?location.state.from:"/admin", {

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

    <><Form
      className="auth-form"
      onSubmit={handleSubmit}
      aria-busy={loading}
    >

      <h1>{admin?"ADMIN SIGN IN":"WELCOME BACK"}</h1>

      <p>{admin?"Sign in to manage KIWO MEN.":"Sign in to your kiwo.men account."}</p>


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
        to={admin?"/admin/forgot-password":"/forgot-password"}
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

      {!admin&&<p className="auth-switch">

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

      </p>}

    </Form>{!admin&&<GoogleSignIn to={getSafeReturnPath(location.state?.from)}/>}</>

  );

}


export default Login;
