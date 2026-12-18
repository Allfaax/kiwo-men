import { useState, useEffect } from "react";
import { feedback } from "../../utils/notify";
import { request } from "../../services/checkout";
import "../../styles/orders.css";

export default function Resource({ path, children, skeleton, renderError }) {
  const [version, setVersion] = useState(0);
  const [result, set] = useState({});
  const [busy, setBusy] = useState(false);
  const [notice, notify] = useState(null);
  const key = path + "#" + version;
  useEffect(() => {
    let active = true;
    request(path)
      .then((data) => {
        if (active) set({ key, data });
      })
      .catch((e) => {
        if (active) set({ key, error: e });
      });
    return () => {
      active = false;
    };
  }, [key, path]);
  const refresh = () => setVersion((v) => v + 1);
  async function mutate(url, body, method = "POST", messages = {}) {
    if (busy) return false;
    setBusy(true);
    notify(null);
    try {
      await request(url, body, method);
      feedback.success(messages.success || "Changes saved.");
      refresh();
      return true;
    } catch (e) {
      feedback.error("Changes could not be saved.");
      notify({
        path,
        role: "alert",
        text: [messages.error, e.message].filter(Boolean).join(" "),
      });
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="orders-view">
      {notice?.path === path && (
        <p role={notice.role}>
          {notice.text} <button onClick={refresh}>Refresh</button>
        </p>
      )}
      {result.key !== key ? (
        skeleton || (
          <div className="orders-loading" role="status">
            Loading…
          </div>
        )
      ) : result.error && renderError ? (
        renderError(result.error, refresh)
      ) : result.error ? (
        <p role="alert">
          {result.error.message} <button onClick={refresh}>Retry</button>
        </p>
      ) : (
        children(result.data, mutate, busy)
      )}
    </section>
  );
}
