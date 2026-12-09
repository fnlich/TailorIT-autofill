import { findSuccessFactorsSignInFields } from "./signin-credentials";
export function isSuccessFactorsControlVisible(element) {
  return !element.closest('[hidden], [aria-hidden="true"], .displayNone') && element.getClientRects().length > 0 && window.getComputedStyle(element).visibility !== "hidden";
}
export function getSuccessFactorsSignInButton(root = document, isVisible = isSuccessFactorsControlVisible) {
  const signInFields = findSuccessFactorsSignInFields(root, isVisible);
  const careerForm = signInFields?.email.closest("form#careerform");
  if (!careerForm) return null;
  const signInButtons = Array.from(careerForm.querySelectorAll('button[type="submit"], button:not([type]), input[type="submit"]')).filter(button => {
    const buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
    return /^sign\s*in$/i.test(buttonText) && isVisible(button) && !button.disabled && button.getAttribute("aria-disabled") !== "true";
  });
  return signInButtons.length === 1 ? signInButtons[0] : null;
}
