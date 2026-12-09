export async function fillDefaultInputField(input, value) {
  const isUnavailable = () => !input || input.isConnected === false || input.disabled || input.readOnly || input.matches?.(":disabled") === true || input.getAttribute?.("aria-disabled") === "true";
  if (isUnavailable()) return false;
  const inputType = input.type;
  if (/^(number|date|datetime-local|month|week|time)$/.test(inputType) && String(value) !== "" && typeof input.cloneNode === "function") {
    const probeInput = input.cloneNode(false);
    probeInput.value = value;
    if (!probeInput.value) return false;
  }
  input.focus();
  if (isUnavailable()) return false;
  const prototype = Object.getPrototypeOf(input);
  if (!Object.getOwnPropertyDescriptor(prototype, "value")) return;
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value").set;
  valueSetter.call(input, value);
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  return !isUnavailable() && (input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  })), !isUnavailable() && (input.dispatchEvent(new Event("blur")), !isUnavailable() && (input.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    keyCode: 13
  })), !isUnavailable() && (input.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true,
    cancelable: true,
    keyCode: 13
  })), !isUnavailable() && (input.blur(), !isUnavailable() && (input.dispatchEvent(new FocusEvent("focus", {
    bubbles: true,
    cancelable: true
  })), !isUnavailable() && (input.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  })), !isUnavailable() && (input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  })), !isUnavailable() && (input.dispatchEvent(new FocusEvent("blur", {
    bubbles: true,
    cancelable: true
  })), !isUnavailable() && undefined)))))))));
}
