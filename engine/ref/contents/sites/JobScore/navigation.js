var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getJobScoreContinueButton(root = document) {
  if (!root.querySelector("form#newApplication")) return null;
  let continueButtons = Array.from(root.querySelectorAll('button#apply-button[type="submit"]'))
    .filter(button => button.getClientRects().length > 0
      && "hidden" !== getComputedStyle(button).visibility
      && !button.disabled
      && !button.matches?.(":disabled")
      && !button.closest?.("[inert]")
      && "true" !== button.getAttribute("aria-disabled")
      && /^continue$/i.test((button.textContent || "").trim()));
  return 1 === continueButtons.length ? continueButtons[0] : null
}
function getJobScoreSubmitButton(root = document) {
  let submitButtons = Array.from(root.querySelectorAll('form#eeoOfccpForm:is([action="/apply_flow/applications"], [action="https://careers.jobscore.com/apply_flow/applications"])[method="post"] button[type="submit"][data-context="submit-button"], .js-page-standard_applications-apply:has(form#newApplication:is([action="/apply_flow/applications"], [action="https://careers.jobscore.com/apply_flow/applications"])[method="post"]) #navButtons button#apply-button[type="submit"].js-btn-apply'))
    .filter(button => button.getClientRects().length > 0
      && "hidden" !== getComputedStyle(button).visibility
      && !button.disabled
      && !button.matches?.(":disabled")
      && !button.closest?.("[inert]")
      && "true" !== button.getAttribute("aria-disabled")
      && /^submit(?:\s+application)?$/i.test((button.textContent || "").trim()));
  return 1 === submitButtons.length ? submitButtons[0] : null
}
function getJobScoreNavigationButton(root = document) {
  let continueButton = getJobScoreContinueButton(root),
    submitButton = getJobScoreSubmitButton(root);
  return continueButton && submitButton
    ? null
    : continueButton ? { element: continueButton, type: "continue" } : submitButton ? { element: submitButton, type: "submit" } : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getJobScoreContinueButton", () => getJobScoreContinueButton),
  parcelHelpers.export(exports, "getJobScoreSubmitButton", () => getJobScoreSubmitButton),
  parcelHelpers.export(
    exports,
    "getJobScoreNavigationButton",
    () => getJobScoreNavigationButton
  )
