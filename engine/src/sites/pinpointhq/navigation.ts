import { PINPOINT_SUBMIT_BUTTON_XPATH } from "../../constants/sites/pinpointhq";
export { PINPOINT_SUBMIT_BUTTON_XPATH };
export function getPinpointSubmitButton(root = document) {
  return Array.from(root.querySelectorAll('form#application-form button[type="submit"], form#application-form input[type="submit"]')).find(button => button.isConnected && !button.matches(":disabled") && button.getAttribute("aria-disabled") !== "true" && !button.closest("#tailorit-helper-id") && button.checkVisibility()) || null;
}
