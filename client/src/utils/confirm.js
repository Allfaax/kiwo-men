export function ask(message) {
  return new Promise((resolve) =>
    window.dispatchEvent(
      new CustomEvent("kiwo:confirm", { detail: { message, resolve } }),
    ),
  );
}
