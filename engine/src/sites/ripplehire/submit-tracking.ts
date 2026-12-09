import { SUBMIT_APPLICATION_TEXT } from "../../constants/sites/ripplehire";
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
export function resolveRipplehireSubmitButton(target) {
  const closestFn = target?.closest;
  if (typeof closestFn !== "function") return null;
  const button = closestFn.call(target, "button");
  if (!button || button.tagName.toLowerCase() !== "button" || normalizeText(button.getAttribute("type")) !== "submit" || button.disabled || button.hasAttribute("disabled")) return null;
  const buttonId = normalizeText(button.getAttribute("id"));
  const ariaLabel = normalizeText(button.getAttribute("aria-label"));
  const buttonText = normalizeText(button.textContent);
  return buttonId === "btn-submit-app" || ariaLabel === SUBMIT_APPLICATION_TEXT || buttonText === SUBMIT_APPLICATION_TEXT ? button : null;
}
export function getRipplehireSubmitButton(root = document) {
  return Array.from(root.querySelectorAll('button[type="submit"]')).find(button => resolveRipplehireSubmitButton(button) === button) || null;
}
