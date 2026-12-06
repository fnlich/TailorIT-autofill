var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveRipplehireSubmitButton",
    () => resolveRipplehireSubmitButton
  ),
  parcelHelpers.export(exports, "getRipplehireSubmitButton", () => getRipplehireSubmitButton);
let SUBMIT_APPLICATION_TEXT = "submit application";
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function resolveRipplehireSubmitButton(target) {
  let closestFn = target?.closest;
  if ("function" != typeof closestFn) return null;
  let button = closestFn.call(target, "button");
  if (!button
    || "button" !== button.tagName.toLowerCase()
    || "submit" !== normalizeText(button.getAttribute("type"))
    || button.disabled
    || button.hasAttribute("disabled"))
    return null;
  let buttonId = normalizeText(button.getAttribute("id")),
    ariaLabel = normalizeText(button.getAttribute("aria-label")),
    buttonText = normalizeText(button.textContent);
  return "btn-submit-app" === buttonId || ariaLabel === SUBMIT_APPLICATION_TEXT || buttonText === SUBMIT_APPLICATION_TEXT
    ? button
    : null
}
function getRipplehireSubmitButton(root = document) {
  return Array.from(root.querySelectorAll('button[type="submit"]'))
      .find(button => resolveRipplehireSubmitButton(button) === button)
    || null
}
