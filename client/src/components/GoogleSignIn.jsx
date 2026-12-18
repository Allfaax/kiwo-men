import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { request } from "../services/checkout";
import { getCurrentUser } from "../services/auth.services";
import { feedback } from "../utils/notify";
import Form from "./Form";

let loading;
let configQueue = Promise.resolve();

function fetchGoogleConfig() {
  const next = configQueue.catch(() => {}).then(() => request("auth/google/config"));
  configQueue = next;
  return next;
}

function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = () => {
        if (window.google?.accounts?.id) {
          resolve();
        } else {
          loading = null;
          reject(new Error("Unable to load Google sign-in."));
        }
      };
      script.onerror = () => {
        loading = null;
        reject(new Error("Unable to load Google sign-in."));
      };
      document.head.append(script);
    });
  }
  return loading;
}

export default function GoogleSignIn({ link = false, to = "/" }) {
  const host = useRef(null);
  const lock = useRef(false);
  const onCredential = useRef(null);
  const { setUser } = useAuth();
  const navigate = useNavigate();

  const [status, setStatus] = useState("loading");
  const [config, setConfig] = useState(null);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState("");

  async function submit(credential, password) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await request(link ? "auth/google/link" : "auth/google", {
        credential,
        ...(link ? { password } : {}),
      });
      const result = await getCurrentUser();
      if (!result?.data) throw new Error("Sign in again to continue.");
      setUser(result.data);
      feedback.success(link ? "Google account linked." : "Signed in.");
      if (!link) navigate(to, { replace: true });
    } catch (e) {
      setError(e.message || "Google sign-in failed.");
      setToken("");
      retry((i) => i + 1);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    onCredential.current = (credential) =>
      link ? setToken(credential) : submit(credential);
  });

  useEffect(() => {
    let active = true;

    async function start() {
      const data = await fetchGoogleConfig();
      if (!active) return;
      if (!data?.enabled || !data?.clientId || !data?.nonce) {
        setConfig(null);
        setStatus("disabled");
        return;
      }
      await loadGoogle();
      if (!active) return;
      setConfig({ clientId: data.clientId, nonce: data.nonce });
      setStatus("ready");
    }

    start().catch(() => {
      if (!active) return;
      setConfig(null);
      setStatus("error");
      setError("Google sign-in is currently unavailable.");
    });

    return () => {
      active = false;
    };
  }, [attempt, link]);

  useEffect(() => {
    const container = host.current;
    if (status !== "ready" || !config || token || busy || !container) return;

    const gis = window.google?.accounts?.id;
    if (!gis) return;

    container.replaceChildren();
    const measuredWidth = Math.floor(container.clientWidth || 336);
    const width = Math.min(400, Math.max(220, measuredWidth));

    gis.initialize({
      client_id: config.clientId,
      nonce: config.nonce,
      callback: (response) => {
        if (response?.credential) {
          onCredential.current?.(response.credential);
        }
      },
    });

    gis.renderButton(container, {
      theme: "filled_black",
      size: "large",
      text: "continue_with",
      width,
    });

    return () => {
      container.replaceChildren();
    };
  }, [status, config, token, busy, link]);

  if (status === "disabled" || (status === "loading" && !error)) {
    return null;
  }

  const content = (
    <div className="google-sign-in">
      {link && status === "ready" && (
        <p className="google-link-note">
          Link Google using the same verified email and your current password.
        </p>
      )}

      {status === "ready" && !token && !busy && (
        <div ref={host} className="google-button-host" />
      )}

      {link && token && (
        <Form
          className="account-profile-form"
          onSubmit={(e) =>
            submit(token, new FormData(e.currentTarget).get("password"))
          }
        >
          <div className="account-form-field">
            <label htmlFor="google-link-password">CURRENT PASSWORD</label>
            <input
              id="google-link-password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter current password"
              disabled={busy}
              required
            />
          </div>
          <div className="profile-form-footer">
            <button
              className="account-outline-button"
              disabled={busy}
              type="button"
              onClick={() => {
                setToken("");
                setError("");
              }}
            >
              CANCEL
            </button>
            <button className="account-primary-button" disabled={busy}>
              {busy ? "LINKING..." : "LINK GOOGLE ACCOUNT"}
            </button>
          </div>
        </Form>
      )}

      {busy && (
        <p className="google-status" role="status">
          Verifying identity…
        </p>
      )}

      {error && (
        <p
          className={link ? "account-inline-message error" : "auth-error"}
          role="alert"
        >
          {error}
        </p>
      )}

      {status === "error" && !busy && (
        <button
          type="button"
          className={link ? "account-outline-button" : "google-retry-button"}
          onClick={() => {
            setError("");
            setStatus("loading");
            retry((i) => i + 1);
          }}
        >
          TRY AGAIN
        </button>
      )}
    </div>
  );

  if (link) {
    return content;
  }

  return (
    <div className="auth-alternative">
      <div className="auth-divider">OR</div>
      {content}
    </div>
  );
}
