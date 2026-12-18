import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ask } from "../utils/confirm";
import "../styles/modal.css";

export default function Modal({
  label,
  children,
  onClose,
  busy = false,
  wide = false,
  trackChanges = true,
  confirm = false,
  className = "",
}) {
  const ref = useRef(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    const dialog = ref.current,
      previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      previous?.focus();
    };
  }, []);
  async function close() {
    if (busy) return;
    if (dirty && !(await ask("Discard your unsaved changes?"))) return;
    onClose();
  }
  return createPortal(
    <dialog
      ref={ref}
      className={
        "kiwo-modal " +
        className +
        (wide ? " modal-wide" : "") +
        (confirm ? " modal-confirm" : "")
      }
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
      onChange={trackChanges ? () => setDirty(true) : undefined}
    >
      {!confirm && (
        <button
          type="button"
          className="modal-close"
          disabled={busy}
          onClick={close}
          aria-label="Close dialog"
        >
          ×
        </button>
      )}
      {typeof children === "function" ? children(close) : children}
    </dialog>,
    document.body,
  );
}

export function ConfirmationHost() {
  const [pending, setPending] = useState(null);
  useEffect(() => {
    const open = (e) => {
      if (pending) e.detail.resolve(false);
      else setPending(e.detail);
    };
    window.addEventListener("kiwo:confirm", open);
    return () => window.removeEventListener("kiwo:confirm", open);
  }, [pending]);
  if (!pending) return null;
  function answer(value) {
    pending.resolve(value);
    setPending(null);
  }
  return (
    <Modal confirm label="Confirm action" onClose={() => answer(false)}>
      <h2>Confirm action</h2>
      <p>{pending.message}</p>
      <div className="modal-buttons">
        <button type="button" onClick={() => answer(false)}>
          Cancel
        </button>
        <button type="button" onClick={() => answer(true)}>
          Confirm
        </button>
      </div>
    </Modal>
  );
}
