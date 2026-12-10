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
  })), !isUnavailable() && (blurInput(input), !isUnavailable() && (input.dispatchEvent(new FocusEvent("focus", {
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
/**
 * The input's blur, with the focusout Chrome sends with it. 2026-12-09 (TailorIT, engine/README.md "Changes since v4.0";
 * the owner: "every element filled and the application completed end to end with no human, in every case, including
 * background tabs and unfocused windows"): in a page that has no focus (a background tab, a window behind another
 * application's) Chrome sends no focus event, so React 17 and later, whose onBlur is the focusout its root hears, and a
 * widget that takes its value once it is left, never heard the field left (the reference's synthetic blurs do not reach
 * them). Where the blur sent no focusout, one is sent; where it did (a page with focus, or the run's focus emulation),
 * nothing more, as before.
 */
function blurInput(input) {
  let isLeaveHeard = false;
  const hearLeave = () => {
    isLeaveHeard = true;
  };
  input.addEventListener?.("focusout", hearLeave, true);
  try {
    input.blur();
  } finally {
    input.removeEventListener?.("focusout", hearLeave, true);
  }
  if (!isLeaveHeard) input.dispatchEvent(new FocusEvent("focusout", {
    bubbles: true,
    composed: true
  }));
}
