var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getWalmartAdvanceButtonType",
    () => getWalmartAdvanceButtonType
  ),
  parcelHelpers.export(
    exports,
    "shouldTreatWalmartPageAsSubmitStep",
    () => shouldTreatWalmartPageAsSubmitStep
  ),
  parcelHelpers.export(
    exports,
    "hasVisibleWalmartCompositeDialog",
    () => hasVisibleWalmartCompositeDialog
  ),
  parcelHelpers.export(
    exports,
    "isWalmartAdvanceButtonCandidate",
    () => isWalmartAdvanceButtonCandidate
  ),
  parcelHelpers.export(exports, "getCurrentAdvanceButton", () => getCurrentAdvanceButton),
  parcelHelpers.export(exports, "clickAdvanceButton", () => clickAdvanceButton);
var _composite = require("./composite");
let ADVANCE_BUTTON_SELECTOR = 'button, input[type="submit"], input[type="button"], [role="button"]';
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function getButtonText(button) {
  let inputElement = button;
  return normalizeText(inputElement.innerText
    || button.textContent
    || inputElement.value
    || button.getAttribute("aria-label")
    || button.getAttribute("title"))
}
function isVisible(element) {
  let hasCheckVisibility = "function" == typeof element.checkVisibility;
  if (hasCheckVisibility) return element.checkVisibility() ?? false;
  if (element.hidden || "true" === element.getAttribute("aria-hidden")) return false;
  if ("undefined" != typeof window && window.getComputedStyle) {
    let style = window.getComputedStyle(element);
    if ("none" === style.display || "hidden" === style.visibility) return false
  }
  let rect = element.getBoundingClientRect?.();
  return !rect || 0 !== rect.width || 0 !== rect.height
}
function isDisabled(element) {
  let isNativeDisabled = "undefined" != typeof HTMLButtonElement && element instanceof HTMLButtonElement && element.disabled
    || "undefined" != typeof HTMLInputElement && element instanceof HTMLInputElement && element.disabled;
  return isNativeDisabled || "true" === element.getAttribute("aria-disabled")
}
function isInsideTailoritPlugin(element) {
  return !!element.closest?.("#tailorit-helper-id, #tailorit-helper-plugin, [id='tailorit-helper-id'], [id='tailorit-helper-plugin']")
}
function isExcludedButtonText(text) {
  return "back" === text
    || "search" === text
    || text.includes("search by")
    || text.includes("feedback")
    || text.includes("get unlimited")
    || text.includes("add this job")
    || text.includes("cancel")
    || "save" === text
    || text.includes("save for later")
}
function getWalmartAdvanceButtonType(button, options = {}) {
  let buttonText = getButtonText(button),
    ariaLabel = normalizeText(button.getAttribute("aria-label")),
    combinedText = `${buttonText} ${ariaLabel}`.trim();
  return !combinedText || isExcludedButtonText(combinedText)
    ? null
    : "continue" === combinedText
      || "next" === combinedText
      || "agree" === combinedText
      || /\bcontinue\b/.test(combinedText)
      || /\bnext\b/.test(combinedText)
      || /\bagree\b/.test(combinedText)
      || combinedText.includes("continue")
      || combinedText.includes("next page")
      || combinedText.includes("next step")
      ? options.isSubmitStep ? "submit" : "continue"
      : "submit" === combinedText
        || "apply" === combinedText
        || /\bsubmit\b/.test(combinedText)
        || /\bapply\b/.test(combinedText)
        || combinedText.includes("submit")
        || combinedText.includes("apply")
        ? "submit"
        : null
}
function getVisibleTexts(root, selector) {
  return Array
    .from(root.querySelectorAll(selector))
    .filter(isVisible)
    .map(element => normalizeText(element.textContent))
    .filter(Boolean)
}
function shouldTreatWalmartPageAsSubmitStep(root = document) {
  let headingText = [
      ...getVisibleTexts(root, "h1, h2, h3"),
      ...getVisibleTexts(
        root,
        '[aria-current="step"], [role="progressbar"], [class*="progress" i], [data-testid*="progress" i], [class*="stepper" i], [data-testid*="stepper" i]'
      )
    ].join(" ")
    .toLowerCase();
  return /\breview\b|\bsubmit\b/.test(headingText)
}
function hasVisibleWalmartCompositeDialog() {
  return !!(0, _composite.getVisibleWalmartCompositeDialog)()
}
function isWalmartAdvanceButtonCandidate(button) {
  return !isInsideTailoritPlugin(button)
    && !(0, _composite.isInWalmartCompositeDialog)(button)
    && !isDisabled(button)
    && !!getWalmartAdvanceButtonType(button)
}
function getCurrentAdvanceButton() {
  let isSubmitStep = shouldTreatWalmartPageAsSubmitStep(),
    candidateButtons = Array.from(document.querySelectorAll(ADVANCE_BUTTON_SELECTOR))
      .filter(button => isVisible(button) && isWalmartAdvanceButtonCandidate(button)),
    typedButtons = candidateButtons.map(button => ({
        element: button,
        type: getWalmartAdvanceButtonType(button, { isSubmitStep: isSubmitStep })
      }))
      .filter(candidate => !!candidate.type),
    continueButton = isSubmitStep ? null : typedButtons.find(candidate => "continue" === candidate.type);
  return continueButton ?? typedButtons[0] ?? null
}
function clickAdvanceButton(button) {
  if (!button?.isConnected) return;
  button.scrollIntoView?.({ block: "center", inline: "nearest" }),
    button.focus?.();
  let rect = button.getBoundingClientRect(),
    eventInit = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2
    };
  button.dispatchEvent(new MouseEvent("pointerdown", eventInit)),
    button.dispatchEvent(new MouseEvent("mousedown", eventInit)),
    button.dispatchEvent(new MouseEvent("pointerup", eventInit)),
    button.dispatchEvent(new MouseEvent("mouseup", eventInit)),
    button.click()
}
