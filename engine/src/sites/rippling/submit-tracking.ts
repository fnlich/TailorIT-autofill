import { SUBMIT_BUTTON_TEXTS } from "../../constants/sites/rippling";
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function matchRipplingSubmitButton(target, requireEnabled) {
  const closestFn = target?.closest;
  if (typeof closestFn !== "function") return null;
  const button = closestFn.call(target, "button");
  if (!button || button.tagName.toLowerCase() !== "button" || normalizeText(button.getAttribute("type")) !== "submit" || button.isConnected === false || requireEnabled && (button.disabled || button.hasAttribute("disabled") || button.matches?.(":disabled") || button.closest('[aria-disabled="true"]'))) return null;
  const testId = normalizeText(button.getAttribute("data-testid"));
  const classNames = (button.getAttribute("class") || "").split(/\s+/);
  const ariaLabel = normalizeText(button.getAttribute("aria-label"));
  const buttonText = normalizeText(button.textContent);
  return testId === "apply" || classNames.includes("submit-app-button") || SUBMIT_BUTTON_TEXTS.has(ariaLabel) || SUBMIT_BUTTON_TEXTS.has(buttonText) ? button : null;
}
export function resolveRipplingSubmitButton(target) {
  return matchRipplingSubmitButton(target, true);
}
export function getRipplingSubmitControl(root = document) {
  const submitButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('button[type="submit"]')).filter(button => matchRipplingSubmitButton(button, false) === button && (typeof button.checkVisibility === "function" ? button.checkVisibility() : !!button.offsetParent));
  return submitButtons.find(button => resolveRipplingSubmitButton(button)) || submitButtons[0] || null;
}
export function getRipplingSubmitButton(root = document) {
  return Array.from(root.querySelectorAll('button[type="submit"]')).find(button => resolveRipplingSubmitButton(button) === button) || null;
}
