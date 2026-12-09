import { AVATURE_TRACKING_BUTTON_XPATH, AVATURE_FINAL_SUBMIT_BUTTON_XPATH } from "../../constants/sites/avature";
export { AVATURE_TRACKING_BUTTON_XPATH };
export const AVATURE_SUBMIT_BUTTON_XPATH = AVATURE_TRACKING_BUTTON_XPATH;
export { AVATURE_FINAL_SUBMIT_BUTTON_XPATH };
function hasClassName(element, className) {
  return (element.getAttribute("class") || "").split(/\s+/).includes(className);
}
function getButtonText(element) {
  return (element.textContent || element.getAttribute("value") || element.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").toLowerCase();
}
function isBackOrDraftButton(button) {
  const buttonText = getButtonText(button);
  const buttonName = (button.getAttribute("name") || "").toLowerCase();
  const buttonId = (button.getAttribute("id") || "").toLowerCase();
  return buttonName === "back" || buttonId.includes("back") || buttonText.includes("previous") || buttonText.includes("back") || buttonText.includes("draft");
}
function isSaveButton(button) {
  const buttonId = button.getAttribute("id") || "";
  const buttonName = button.getAttribute("name") || "";
  return buttonName === "save" || buttonId === "saveButton" || buttonId.endsWith("-save") || hasClassName(button, "saveButton");
}
function hasSubmitLikeText(button) {
  const buttonText = getButtonText(button);
  const buttonValue = (button.getAttribute("value") || "").trim().toLowerCase();
  return /(^|\b)(next|continue|submit|apply|finish)(\b|$)/.test(buttonText) || buttonValue.includes("continue");
}
export function getAvatureSubmitButtonFromEventTarget(target) {
  if (!target || typeof target.closest !== "function") return null;
  const button = target.closest("button, input");
  if (!button) return null;
  const tagName = button.tagName.toLowerCase();
  if (tagName !== "button" && tagName !== "input") return null;
  const buttonType = (button.getAttribute("type") || "").toLowerCase();
  const className = button.getAttribute("class") || "";
  return isBackOrDraftButton(button) ? null : tagName === "button" ? isSaveButton(button) || className.includes("submit") || buttonType === "submit" && hasSubmitLikeText(button) ? button : null : (buttonType === "submit" || buttonType === "button") && (isSaveButton(button) || className.includes("submit")) ? button : null;
}
