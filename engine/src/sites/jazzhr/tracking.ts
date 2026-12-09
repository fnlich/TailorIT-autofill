import { TRACKING_BUTTON_SELECTOR } from "../../constants/sites/jazzhr";
function getButtonText(button) {
  return (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || button.getAttribute("title") || "").replace(/\s+/g, " ").trim().toLowerCase();
}
export function isJazzhrTrackingButton(element) {
  if (!element || typeof element.getAttribute !== "function") return false;
  const isDisabled = element.disabled || element.getAttribute("disabled") != null || element.getAttribute("aria-disabled") === "true";
  if (isDisabled) return false;
  const buttonText = getButtonText(element);
  const buttonType = element.getAttribute("type")?.toLowerCase();
  const buttonId = element.getAttribute("id")?.toLowerCase() || "";
  const buttonClass = element.getAttribute("class")?.toLowerCase() || "";
  return buttonType === "submit" || buttonId === "resumator-submit-resume" || buttonId === "resumator-mobile-apply-button" || buttonId.includes("submit") || buttonClass.includes("submit") || buttonText === "apply" || buttonText === "submit" || buttonText === "continue" || buttonText === "next" || buttonText.includes("submit") || buttonText.includes("apply");
}
export function resolveJazzhrTrackingButton(target) {
  const button = target.closest(TRACKING_BUTTON_SELECTOR);
  return isJazzhrTrackingButton(button) ? button : null;
}
export function getJazzhrSubmitButton(root: ParentNode = document) {
  const submitButton = root.querySelector("#resumator-submit-resume");
  if (isJazzhrTrackingButton(submitButton)) return submitButton;
  const candidates = Array.from(root.querySelectorAll(TRACKING_BUTTON_SELECTOR));
  return candidates.find(isJazzhrTrackingButton) || null;
}
