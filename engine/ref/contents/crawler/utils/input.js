var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
async function fillDefaultInputField(input, value) {
  let isUnavailable = () => !input
    || false === input.isConnected
    || input.disabled
    || input.readOnly
    || input.matches?.(":disabled") === true
    || input.getAttribute?.("aria-disabled") === "true";
  if (isUnavailable()) return false;
  let inputType = input.type;
  if (/^(number|date|datetime-local|month|week|time)$/.test(inputType)
    && "" !== String(value)
    && "function" == typeof input.cloneNode) {
    let probeInput = input.cloneNode(false);
    if (probeInput.value = value, !probeInput.value) return false
  }
  if (input.focus(), isUnavailable()) return false;
  let prototype = Object.getPrototypeOf(input);
  if (!Object.getOwnPropertyDescriptor(prototype, "value")) return;
  let valueSetter = Object.getOwnPropertyDescriptor(prototype, "value").set;
  return valueSetter.call(input, value),
    input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    !isUnavailable()
      && (input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
        !isUnavailable()
          && (input.dispatchEvent(new Event("blur")),
            !isUnavailable()
              && (input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, keyCode: 13 })),
                !isUnavailable()
                  && (input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, cancelable: true, keyCode: 13 })),
                    !isUnavailable()
                      && (input.blur(),
                        !isUnavailable()
                          && (input.dispatchEvent(new FocusEvent("focus", { bubbles: true, cancelable: true })),
                            !isUnavailable()
                              && (input.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
                                !isUnavailable()
                                  && (input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
                                    !isUnavailable()
                                      && (input.dispatchEvent(new FocusEvent("blur", { bubbles: true, cancelable: true })),
                                        !isUnavailable() && undefined)))))))))
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillDefaultInputField", () => fillDefaultInputField)
