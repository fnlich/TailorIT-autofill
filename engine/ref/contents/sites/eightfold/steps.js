var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getCareerHubActiveStep", () => getCareerHubActiveStep),
  parcelHelpers.export(exports, "getCareerHubStepScopeKey", () => getCareerHubStepScopeKey),
  parcelHelpers.export(exports, "hasCareerHubProfileSurface", () => hasCareerHubProfileSurface);
let ACTIVE_STEP_SELECTOR = '#active-onboarding-step[aria-current="step"]',
  STEP_BY_ARIA_LABEL = {
    "Personal Info step 1 of 4": "personal-info",
    "Preferences step 2 of 4": "preferences",
    "Experience step 3 of 4": "experience",
    "Education step 4 of 4": "education"
  };
function isVisible(element) {
  return !element.hidden
    && "true" !== element.getAttribute("aria-hidden")
    && !!element.isConnected
    && element.getClientRects().length > 0
}
function getCareerHubActiveStep(root = document) {
  let activeStepElement = root.querySelector(ACTIVE_STEP_SELECTOR);
  return activeStepElement && "step" === activeStepElement.getAttribute("aria-current") && isVisible(activeStepElement)
    ? STEP_BY_ARIA_LABEL[activeStepElement.getAttribute("aria-label") ?? ""] ?? null
    : null
}
function getCareerHubStepScopeKey(root = document) {
  return getCareerHubActiveStep(root)
}
function hasCareerHubProfileSurface(root = document) {
  return null !== getCareerHubActiveStep(root)
}
