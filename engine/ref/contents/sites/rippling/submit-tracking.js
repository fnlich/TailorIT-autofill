var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveRipplingSubmitButton",
    () => resolveRipplingSubmitButton
  ),
  parcelHelpers.export(exports, "getRipplingSubmitControl", () => getRipplingSubmitControl),
  parcelHelpers.export(exports, "getRipplingSubmitButton", () => getRipplingSubmitButton);
let SUBMIT_BUTTON_TEXTS = new Set(["apply", "submit application"]);
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function matchRipplingSubmitButton(target, requireEnabled) {
  let closestFn = target?.closest;
  if ("function" != typeof closestFn) return null;
  let button = closestFn.call(target, "button");
  if (!button
    || "button" !== button.tagName.toLowerCase()
    || "submit" !== normalizeText(button.getAttribute("type"))
    || false === button.isConnected
    || requireEnabled
      && (button.disabled
        || button.hasAttribute("disabled")
        || button.matches?.(":disabled")
        || button.closest('[aria-disabled="true"]')))
    return null;
  let testId = normalizeText(button.getAttribute("data-testid")),
    classNames = (button.getAttribute("class") || "").split(/\s+/),
    ariaLabel = normalizeText(button.getAttribute("aria-label")),
    buttonText = normalizeText(button.textContent);
  return "apply" === testId
    || classNames.includes("submit-app-button")
    || SUBMIT_BUTTON_TEXTS.has(ariaLabel)
    || SUBMIT_BUTTON_TEXTS.has(buttonText)
    ? button
    : null
}
function resolveRipplingSubmitButton(target) {
  return matchRipplingSubmitButton(target, true)
}
function getRipplingSubmitControl(root = document) {
  let submitButtons = Array.from(root.querySelectorAll('button[type="submit"]'))
    .filter(button => matchRipplingSubmitButton(button, false) === button
      && ("function" == typeof button.checkVisibility ? button.checkVisibility() : !!button.offsetParent));
  return submitButtons.find(button => resolveRipplingSubmitButton(button)) || submitButtons[0] || null
}
function getRipplingSubmitButton(root = document) {
  return Array.from(root.querySelectorAll('button[type="submit"]'))
      .find(button => resolveRipplingSubmitButton(button) === button)
    || null
}
