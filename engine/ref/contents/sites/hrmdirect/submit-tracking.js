var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveHrmdirectSubmitButton",
    () => resolveHrmdirectSubmitButton
  ),
  parcelHelpers.export(exports, "getHrmdirectPageScope", () => getHrmdirectPageScope),
  parcelHelpers.export(exports, "getHrmdirectSubmitAction", () => getHrmdirectSubmitAction),
  parcelHelpers.export(exports, "getHrmdirectSubmitButton", () => getHrmdirectSubmitButton);
let CONTINUE_LOCALIZED_KEY = "forms.application.continue",
  SUBMIT_LOCALIZED_KEY = "forms.application.submit";
function hasClassName(element, className) {
  return (element.getAttribute("class") || "").split(/\s+/).includes(className)
}
function resolveHrmdirectSubmitButton(target) {
  let closest = target?.closest;
  if ("function" != typeof closest) return null;
  let button = closest.call(target, "button");
  return !(!button
      || "button" !== button.tagName.toLowerCase()
      || button.getAttribute("type")?.toLowerCase() !== "submit"
      || !hasClassName(button, "submit-button")
      || button.disabled
      || button.hasAttribute("disabled"))
    && (button.closest("form.section-form") || button.closest("form#personal-info-form"))
    ? button
    : null
}
function getHrmdirectPageScope(root = document) {
  let activeStep = root.querySelector(".form-progress-holder li.active"),
    classNames = (activeStep?.getAttribute("class") || "").split(/\s+/),
    pageClassName = classNames.find(className => /^page-\d+$/.test(className)) || null;
  return pageClassName || (root.querySelector("form#personal-info-form") ? "create-account" : null)
}
function getHrmdirectSubmitAction(button, root = document) {
  let localizedKey = button.getAttribute("data-localized-key");
  if (localizedKey === CONTINUE_LOCALIZED_KEY) return "continue";
  if (localizedKey === SUBMIT_LOCALIZED_KEY) return "submit";
  let activeStep = root.querySelector(".form-progress-holder li.active");
  return activeStep && !activeStep.nextElementSibling ? "submit" : "continue"
}
function getHrmdirectSubmitButton(root = document) {
  return Array.from(root.querySelectorAll('button[type="submit"]'))
      .find(button => resolveHrmdirectSubmitButton(button) === button)
    || null
}
