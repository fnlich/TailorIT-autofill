export function getJobScoreContinueButton(root = document) {
  if (!root.querySelector("form#newApplication")) return null;
  const continueButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('button#apply-button[type="submit"]')).filter(button => button.getClientRects().length > 0 && getComputedStyle(button).visibility !== "hidden" && !button.disabled && !button.matches?.(":disabled") && !button.closest?.("[inert]") && button.getAttribute("aria-disabled") !== "true" && /^continue$/i.test((button.textContent || "").trim()));
  return continueButtons.length === 1 ? continueButtons[0] : null;
}
export function getJobScoreSubmitButton(root = document) {
  const submitButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('form#eeoOfccpForm:is([action="/apply_flow/applications"], [action="https://careers.jobscore.com/apply_flow/applications"])[method="post"] button[type="submit"][data-context="submit-button"], .js-page-standard_applications-apply:has(form#newApplication:is([action="/apply_flow/applications"], [action="https://careers.jobscore.com/apply_flow/applications"])[method="post"]) #navButtons button#apply-button[type="submit"].js-btn-apply')).filter(button => button.getClientRects().length > 0 && getComputedStyle(button).visibility !== "hidden" && !button.disabled && !button.matches?.(":disabled") && !button.closest?.("[inert]") && button.getAttribute("aria-disabled") !== "true" && /^submit(?:\s+application)?$/i.test((button.textContent || "").trim()));
  return submitButtons.length === 1 ? submitButtons[0] : null;
}
export function getJobScoreNavigationButton(root = document) {
  const continueButton = getJobScoreContinueButton(root);
  const submitButton = getJobScoreSubmitButton(root);
  return continueButton && submitButton ? null : continueButton ? {
    element: continueButton,
    type: "continue"
  } : submitButton ? {
    element: submitButton,
    type: "submit"
  } : null;
}
