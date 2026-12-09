export function getTeslaNextTrackingButton(root = document) {
  const nextButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('button[name="next"]')).filter(button => button.isConnected !== false && button.getClientRects().length > 0 && getComputedStyle(button).visibility !== "hidden" && getComputedStyle(button).display !== "none" && !button.disabled && !button.matches?.(":disabled") && !button.closest?.("[inert]") && button.getAttribute("aria-disabled") !== "true" && !button.closest('[aria-hidden="true"], [hidden], [inert]'));
  return nextButtons.length === 1 ? nextButtons[0] : null;
}
