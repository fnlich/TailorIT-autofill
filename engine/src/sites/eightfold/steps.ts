import { ACTIVE_STEP_SELECTOR, STEP_BY_ARIA_LABEL } from "../../constants/sites/eightfold";
function isVisible(element) {
  return !element.hidden && element.getAttribute("aria-hidden") !== "true" && !!element.isConnected && element.getClientRects().length > 0;
}
export function getCareerHubActiveStep(root = document) {
  const activeStepElement = root.querySelector(ACTIVE_STEP_SELECTOR);
  return activeStepElement && activeStepElement.getAttribute("aria-current") === "step" && isVisible(activeStepElement) ? STEP_BY_ARIA_LABEL[activeStepElement.getAttribute("aria-label") ?? ""] ?? null : null;
}
export function getCareerHubStepScopeKey(root = document) {
  return getCareerHubActiveStep(root);
}
export function hasCareerHubProfileSurface(root = document) {
  return getCareerHubActiveStep(root) !== null;
}
