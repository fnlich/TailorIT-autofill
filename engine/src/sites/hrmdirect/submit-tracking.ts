import { CONTINUE_LOCALIZED_KEY, SUBMIT_LOCALIZED_KEY } from "../../constants/sites/hrmdirect";
function hasClassName(element, className) {
  return (element.getAttribute("class") || "").split(/\s+/).includes(className);
}
export function resolveHrmdirectSubmitButton(target) {
  const closest = target?.closest;
  if (typeof closest !== "function") return null;
  const button = closest.call(target, "button");
  return !(!button || button.tagName.toLowerCase() !== "button" || button.getAttribute("type")?.toLowerCase() !== "submit" || !hasClassName(button, "submit-button") || button.disabled || button.hasAttribute("disabled")) && (button.closest("form.section-form") || button.closest("form#personal-info-form")) ? button : null;
}
export function getHrmdirectPageScope(root = document) {
  const activeStep = root.querySelector(".form-progress-holder li.active");
  const classNames = (activeStep?.getAttribute("class") || "").split(/\s+/);
  const pageClassName = classNames.find(className => /^page-\d+$/.test(className)) || null;
  return pageClassName || (root.querySelector("form#personal-info-form") ? "create-account" : null);
}
export function getHrmdirectSubmitAction(button, root = document) {
  const localizedKey = button.getAttribute("data-localized-key");
  if (localizedKey === CONTINUE_LOCALIZED_KEY) return "continue";
  if (localizedKey === SUBMIT_LOCALIZED_KEY) return "submit";
  const activeStep = root.querySelector(".form-progress-holder li.active");
  return activeStep && !activeStep.nextElementSibling ? "submit" : "continue";
}
export function getHrmdirectSubmitButton(root = document) {
  return Array.from(root.querySelectorAll('button[type="submit"]')).find(button => resolveHrmdirectSubmitButton(button) === button) || null;
}
