export function getAvatureContinueButton(root = document) {
  const continueButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('button.nextButton[name="next"]')).filter(button => button.getClientRects().length > 0 && getComputedStyle(button).visibility !== "hidden" && !button.disabled && !button.matches?.(":disabled") && !button.closest?.("[inert]") && button.getAttribute("aria-disabled") !== "true" && /^(next|continue)$/i.test((button.textContent || "").trim()));
  return continueButtons.length === 1 ? continueButtons[0] : null;
}
