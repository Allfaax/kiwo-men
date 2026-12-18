import GoogleSignIn from "../../components/GoogleSignIn";
import {feedback as notify} from "../../utils/notify";
import Form from "../../components/Form";
import { useState } from "react";

import { useAuth } from "../../context/AuthContext";

import {

  changePassword,

  requestEmailChange,

  verifyEmailChange,

} from "../../services/profile.services";

function PasswordInput({ id, label, name, value, onChange, visible, onToggle, autoComplete, minLength, maxLength }) {
  return (
    <div className="account-form-field">
      <label htmlFor={id}>{label}</label>
      <div className="account-password-wrapper">
        <input
          id={id}
          type={visible ? "text" : "password"}
          placeholder={name === "confirmPassword" ? "Repeat your new password" : autoComplete === "new-password" ? "Enter a new password" : "Enter your current password"}
          name={name}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={maxLength}
          required
        />
        <button
          type="button"
          className="account-password-toggle"
          onClick={onToggle}
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          aria-pressed={visible}
        >
          {visible ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 3l18 18" />
              <path d="M10.6 5.2A10.8 10.8 0 0 1 12 5c5.2 0 9 4.5 10 7a12 12 0 0 1-3.2 4.5" />
              <path d="M6.2 6.2C3.9 7.7 2.6 10 2 12c1 2.5 4.8 7 10 7 1.7 0 3.3-.5 4.7-1.2" />
              <path d="M10 10a3 3 0 0 0 4 4" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}

export default function AccountSecurity() {

  const { user, setUser } = useAuth();
  const [visiblePasswords, setVisiblePasswords] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
    emailPassword: false,
  });
  const togglePassword = (field) => {
    setVisiblePasswords((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const [passwordForm, setPasswordForm] = useState({

    currentPassword: "",

    newPassword: "",

    confirmPassword: "",

  });

  const [passwordLoading, setPasswordLoading] = useState(false);

  const [passwordError, setPasswordError] = useState("");

  const [passwordSuccess, setPasswordSuccess] = useState("");

  const [emailForm, setEmailForm] = useState({

    newEmail: "",

    currentPassword: "",

    code: "",

  });

  const [emailStep, setEmailStep] = useState("request");

  const [emailLoading, setEmailLoading] = useState(false);

  const [emailError, setEmailError] = useState("");

  const [emailSuccess, setEmailSuccess] = useState("");

  const handlePasswordChange = (e) => {

    const { name, value } = e.target;

    setPasswordForm((prev) => ({ ...prev, [name]: value }));

    setPasswordError("");

    setPasswordSuccess("");

  };

  const handlePasswordSubmit = async (e) => {

    e.preventDefault();

    setPasswordError("");

    setPasswordSuccess("");

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {

      setPasswordError("New passwords do not match.");

      return;

    }

    if (passwordForm.currentPassword === passwordForm.newPassword) {

      setPasswordError("Your new password must be different.");

      return;

    }

    setPasswordLoading(true);

    try {

      await changePassword({

        currentPassword: passwordForm.currentPassword,

        newPassword: passwordForm.newPassword,

      });

      notify.success("Your password has been updated.");

      setPasswordForm({

        currentPassword: "",

        newPassword: "",

        confirmPassword: "",

      });

    } catch (err) {

      setPasswordError(err.message);

    } finally {

      setPasswordLoading(false);

    }

  };

  const handleEmailRequest = async (e) => {

    e.preventDefault();

    setEmailError("");

    setEmailSuccess("");

    setEmailLoading(true);

    try {

      await requestEmailChange({

        newEmail: emailForm.newEmail.trim(),

        currentPassword: emailForm.currentPassword,

      });

      setEmailStep("verify");

      notify.success("A verification code was sent to your new email.");

      setEmailForm((prev) => ({ ...prev, currentPassword: "" }));

    } catch (err) {

      setEmailError(err.message);

    } finally {

      setEmailLoading(false);

    }

  };

  const handleEmailVerify = async (e) => {

    e.preventDefault();

    setEmailError("");

    setEmailSuccess("");

    setEmailLoading(true);

    try {

      const result = await verifyEmailChange(emailForm.code.trim());

      setUser((prev) => ({

        ...prev,

        email: result.data.email,

      }));

      notify.success("Your email address has been updated.");

      setEmailStep("request");

      setEmailForm({

        newEmail: "",

        currentPassword: "",

        code: "",

      });

    } catch (err) {

      setEmailError(err.message);

    } finally {

      setEmailLoading(false);

    }

  };

  if (user?.hasPassword === false) {
    return (
      <section className="account-profile-page">
        <header className="profile-page-header">
          <div>
            <p className="account-eyebrow">ACCOUNT / SECURITY</p>
            <h1>Account Security</h1>
            <p className="account-subtitle">
              Your account is authenticated with Google.
            </p>
          </div>
        </header>
        <div className="profile-card">
          <div className="profile-card-heading">
            <div>
              <p className="profile-section-number">01 / GOOGLE SIGN-IN</p>
              <h2>Managed by Google</h2>
              <p>
                This account uses Google sign-in. Manage your password and email
                through your Google Account settings.
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }
  return (

    <section className="account-profile-page">

      <header className="profile-page-header">

        <div>

          <p className="account-eyebrow">ACCOUNT / SECURITY</p>

          <h1>Account Security</h1>


          <p className="account-subtitle">

            Manage your password and email address.

          </p>

        </div>

      </header>

      <div className="profile-card">
        <div className="profile-card-heading">
          <div>
            <p className="profile-section-number">01 / GOOGLE SIGN-IN</p>
            <h2>Google Account</h2>
            <p>
              {user?.googleLinked
                ? "Use your linked account to sign in."
                : "No Google account is linked to this email address."}
            </p>
          </div>
        </div>
        {user?.googleLinked ? (
          <p className="account-inline-message success" role="status">
            Google account linked.
          </p>
        ) : (
          <GoogleSignIn link />
        )}
      </div>

      <div className="profile-card">

        <div className="profile-card-heading">

          <div>

            <p className="profile-section-number">02 / Password</p>

            <h2>Change Password</h2>

            <p>Use 8 to 72 characters and choose a different password.</p>

          </div>

        </div>

        <Form className="account-profile-form" onSubmit={handlePasswordSubmit}>

          <PasswordInput id="security-current-password" label="CURRENT PASSWORD" name="currentPassword" value={passwordForm.currentPassword} onChange={handlePasswordChange} visible={visiblePasswords.currentPassword} onToggle={() => togglePassword("currentPassword")} autoComplete="current-password" />

          <PasswordInput id="security-new-password" label="NEW PASSWORD" name="newPassword" value={passwordForm.newPassword} onChange={handlePasswordChange} visible={visiblePasswords.newPassword} onToggle={() => togglePassword("newPassword")} autoComplete="new-password" minLength={8} maxLength={72} />

          <PasswordInput id="security-confirm-password" label="CONFIRM NEW PASSWORD" name="confirmPassword" value={passwordForm.confirmPassword} onChange={handlePasswordChange} visible={visiblePasswords.confirmPassword} onToggle={() => togglePassword("confirmPassword")} autoComplete="new-password" />

          {passwordError && (

            <p className="account-inline-message error" role="alert">{passwordError}</p>

          )}

          {passwordSuccess && (

            <p className="account-inline-message success" role="status">{passwordSuccess}</p>

          )}

          <div className="profile-form-footer">

            <button

              className="account-primary-button"

              type="submit"

              disabled={passwordLoading}

            >

              {passwordLoading ? "UPDATING..." : "UPDATE PASSWORD"}

            </button>

          </div>

        </Form>

      </div>

      <div className="profile-card">

        <div className="profile-card-heading">

          <div>

            <p className="profile-section-number">03 / Email</p>

            <h2>Change Email</h2>

          </div>

        </div>

        <div className="account-form-field" style={{ marginBottom: 26 }}>

          <label htmlFor="security-existing-email">CURRENT EMAIL</label>

          <input

            id="security-existing-email"

            type="email"

            value={user?.email || ""}

            readOnly

          />

        </div>

        {emailStep === "request" ? (

          <Form className="account-profile-form" onSubmit={handleEmailRequest}>

            <div className="account-form-field">

              <label htmlFor="security-new-email">NEW EMAIL</label>

              <input

                id="security-new-email" placeholder="Enter your new email address"

                type="email"

                value={emailForm.newEmail}

                onChange={(e) => {

                  setEmailForm((prev) => ({ ...prev, newEmail: e.target.value }));

                  setEmailError("");

                }}

                autoComplete="email"

                required

              />

            </div>

            <PasswordInput id="security-email-password" label="CURRENT PASSWORD" name="currentPassword" value={emailForm.currentPassword} onChange={(e) => setEmailForm((prev) => ({ ...prev, currentPassword: e.target.value }))} visible={visiblePasswords.emailPassword} onToggle={() => togglePassword("emailPassword")} autoComplete="current-password" />

            {emailError && <p className="account-inline-message error" role="alert">{emailError}</p>}

            {emailSuccess && <p className="account-inline-message success" role="status">{emailSuccess}</p>}

            <div className="profile-form-footer">

              <p>We'll send a verification code to your new email.</p>

              <button

                className="account-primary-button"

                type="submit"

                disabled={emailLoading}

              >

                {emailLoading ? "SENDING..." : "SEND VERIFICATION CODE"}

              </button>

            </div>

          </Form>

        ) : (

          <Form className="account-profile-form" onSubmit={handleEmailVerify}>

            <p className="account-subtitle">

              Enter the six-digit code sent to <strong>{emailForm.newEmail}</strong>.

            </p>

            <div className="account-form-field">

              <label htmlFor="security-email-code">VERIFICATION CODE</label>

              <input

                id="security-email-code" placeholder="Enter the 6-digit code"

                type="text"

                inputMode="numeric"

                autoComplete="one-time-code"

                maxLength={6}

                pattern="[0-9]{6}"

                value={emailForm.code}

                onChange={(e) => {

                  setEmailForm((prev) => ({

                    ...prev,

                    code: e.target.value.replace(/\D/g, ""),

                  }));

                  setEmailError("");

                }}

                required

              />

            </div>

            {emailError && <p className="account-inline-message error" role="alert">{emailError}</p>}

            {emailSuccess && <p className="account-inline-message success" role="status">{emailSuccess}</p>}

            <div className="profile-form-footer">

              <button

                type="button"

                className="account-outline-button"

                onClick={() => {

                  setEmailStep("request");

                  setEmailError("");

                  setEmailSuccess("");

                }}

              >

                BACK

              </button>

              <button

                className="account-primary-button"

                type="submit"

                disabled={emailLoading}

              >

                {emailLoading ? "VERIFYING..." : "VERIFY & CHANGE EMAIL"}

              </button>

            </div>

          </Form>

        )}

      </div>

    </section>

  );

}
