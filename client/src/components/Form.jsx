import { useId, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { formSchema } from "../utils/formSchema";
import "../styles/forms.css";

function fieldIssue(el, action) {
  const v = el.validity;
  if (v.badInput) return "Enter a valid number.";
  if (
    v.valueMissing ||
    ((el.required ||
      el.dataset.group ||
      (el.name === "note" && ["complete", "reject"].includes(action))) &&
      !el.value.trim())
  )
    return "This field is required.";
  if (v.rangeUnderflow) return "Minimum: " + el.min;
  if (v.rangeOverflow) return "Maximum: " + el.max;
  if (v.stepMismatch)
    return el.step === "0.01"
      ? "Use up to two decimal places."
      : "Enter a whole number.";
  if (!v.valid) return "Check the format of this field.";
  if (el.type === "file" && el.files.length && el.id === "category-thumbnail") {
    const file = el.files[0];
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 2097152
    )
      return "Choose a JPG, PNG or WebP image up to 2 MB.";
  }
}
function clear(el) {
  const id = el.dataset?.validation;
  if (!id) return;
  document.getElementById(id)?.remove();
  el.removeAttribute("aria-invalid");
  el.removeAttribute("aria-errormessage");
  delete el.dataset.validation;
}
function mark(el, message, id) {
  clear(el);
  const feedback = document.createElement("span");
  feedback.className = "field-message";
  feedback.id = id;
  feedback.role = "alert";
  feedback.textContent = message;
  el.dataset.validation = id;
  el.setAttribute("aria-invalid", "true");
  el.setAttribute("aria-errormessage", id);
  const anchor = el.closest(".password-field") || el;
  anchor.after(feedback);
}

// Keep the existing controlled inputs and their asynchronous submit handlers.
export default function Form({ children, onSubmit, ...props }) {
  const id = useId(),
    lock = useRef(false);
  const {
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm({ resolver: zodResolver(formSchema) });
  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget,
      nativeEvent = event.nativeEvent;
    const controls = Array.from(form.elements).filter(
      (c) => c.matches("input,textarea,select") && !c.disabled && !c.readOnly,
    );
    controls.forEach(clear);
    const fields = controls.map((el, i) => ({
      key: el.name || el.id || String(i),
      value: el.value,
      group: el.dataset.group,
      issue: fieldIssue(el, nativeEvent.submitter?.value),
    }));
    setValue("fields", fields);
    lock.current = true;
    try {
      await handleSubmit(
        () =>
          onSubmit({
            currentTarget: form,
            target: form,
            nativeEvent,
            preventDefault: () => {},
          }),
        (errors) => {
          let first;
          controls.forEach((el, i) => {
            const message = errors.fields?.[i]?.value?.message;
            if (message) {
              mark(el, message, id + "-" + i);
              first ??= el;
            }
          });
          first?.focus();
        },
      )();
    } finally {
      lock.current = false;
    }
  }
  return (
    <form
      {...props}
      noValidate
      aria-busy={isSubmitting || props["aria-busy"]}
      onInputCapture={(e) => clear(e.target)}
      onSubmit={submit}
    >
      {children}
    </form>
  );
}
