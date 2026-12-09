export function getZohoNavigationButton(root = document) {
  const submitButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('#cw-submit-btn button[type="submit"]')).filter(candidate => !candidate.disabled && candidate.getAttribute("aria-disabled") !== "true" && !candidate.classList.contains("lyteDisabled") && !candidate.closest('[hidden], [aria-hidden="true"], #tailorit-helper-id') && candidate.checkVisibility());
  if (submitButtons.length !== 1) return null;
  const button = submitButtons[0];
  const buttonText = button.textContent?.replace(/\s+/g, " ").trim().toLowerCase();
  return buttonText === "next" || buttonText === "continue" ? {
    element: button,
    type: "continue"
  } : buttonText === "submit" || buttonText === "submit application" || buttonText === "apply" || buttonText === "send" ? {
    element: button,
    type: "submit"
  } : null;
}
