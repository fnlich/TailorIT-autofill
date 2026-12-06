var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isJazzhrTrackingButton", () => isJazzhrTrackingButton),
  parcelHelpers.export(
    exports,
    "resolveJazzhrTrackingButton",
    () => resolveJazzhrTrackingButton
  ),
  parcelHelpers.export(exports, "getJazzhrSubmitButton", () => getJazzhrSubmitButton);
let TRACKING_BUTTON_SELECTOR = "button, input[type='submit'], input[type='button'], a, [role='button']";
function getButtonText(button) {
  return (button.textContent
      || button.getAttribute("value")
      || button.getAttribute("aria-label")
      || button.getAttribute("title")
      || "")
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
function isJazzhrTrackingButton(element) {
  if (!element || "function" != typeof element.getAttribute) return false;
  let isDisabled = element.disabled || null != element.getAttribute("disabled") || "true" === element.getAttribute("aria-disabled");
  if (isDisabled) return false;
  let buttonText = getButtonText(element),
    buttonType = element.getAttribute("type")?.toLowerCase(),
    buttonId = element.getAttribute("id")?.toLowerCase() || "",
    buttonClass = element.getAttribute("class")?.toLowerCase() || "";
  return "submit" === buttonType
    || "resumator-submit-resume" === buttonId
    || "resumator-mobile-apply-button" === buttonId
    || buttonId.includes("submit")
    || buttonClass.includes("submit")
    || "apply" === buttonText
    || "submit" === buttonText
    || "continue" === buttonText
    || "next" === buttonText
    || buttonText.includes("submit")
    || buttonText.includes("apply")
}
function resolveJazzhrTrackingButton(target) {
  let button = target.closest(TRACKING_BUTTON_SELECTOR);
  return isJazzhrTrackingButton(button) ? button : null
}
function getJazzhrSubmitButton(root = document) {
  let submitButton = root.querySelector("#resumator-submit-resume");
  if (isJazzhrTrackingButton(submitButton)) return submitButton;
  let candidates = Array.from(root.querySelectorAll(TRACKING_BUTTON_SELECTOR));
  return candidates.find(isJazzhrTrackingButton) || null
}
