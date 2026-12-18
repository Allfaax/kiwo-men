
import { useState, useEffect, useRef } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import "../styles/auth.css";
import authImage from "../assets/login-page-pic.png";

function AuthLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const timerRef = useRef(null);

  const hideAuthTabs = [
    "/admin/login","/admin/reset-password","/admin/forgot-password",
    "/verify-otp",
    "/forgot-password",
    "/reset-password",
  ].includes(location.pathname);
  
  const isRegister =
    location.pathname === "/register" ||
    location.pathname === "/verify-otp";

  const [isFading, setIsFading] = useState(false);
  const [targetRegister,setSlideToRegister]=useState(isRegister);
  const slideToRegister=isFading?targetRegister:isRegister;

  useEffect(() => {
    return () => clearTimeout(timerRef.current);
  }, []);



  const switchPage = (path) => {
    if (location.pathname === path || isFading) return;

    // Start sliding and fading simultaneously
    setSlideToRegister(path === "/register");
    setIsFading(true);

    // Switch the form after it fades out
    timerRef.current = setTimeout(() => {
      navigate(path, { state: location.state });
      setIsFading(false);
    }, 300);
  };

  return (
    <main
      className={`auth-container ${slideToRegister ? "register-mode" : ""}`}
    >
      <section
        className="auth-image-panel"
        style={{ backgroundImage: `url(${authImage})` }}
      >
        <div className="auth-image-content">
          <span>KIWO / MEN</span>
          <h1>Architectural essentials for modern masculinity.</h1>
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-form-content">
          {!hideAuthTabs && (
            <div className="auth-tabs">
              <button
                type="button"
                className={!slideToRegister ? "active" : ""}
                onClick={() => switchPage("/login")}
              >
                SIGN IN
              </button>

              <button
                type="button"
                className={slideToRegister ? "active" : ""}
                onClick={() => switchPage("/register")}
              >
                REGISTER
              </button>
            </div>
          )}

          <div
            className={`auth-form-transition ${
              isFading ? "fade-out" : "fade-in"
            }`}
          >
            <Outlet context={{ switchPage }} />
          </div>
        </div>
      </section>
    </main>
  );
}

export default AuthLayout;
