export function getRecruiteeSubmitButton(root = document) {
  const submitButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('form button[type="submit"]')).filter(button => !button.closest("#tailorit-helper-id") && !button.disabled && !button.matches?.(":disabled") && !button.closest?.("[inert]") && button.getAttribute("aria-disabled") !== "true" && button.checkVisibility());
  const firstButton = submitButtons[0];
  return firstButton && submitButtons.every(button => button.form === firstButton.form && button.formAction === firstButton.formAction && button.formMethod === firstButton.formMethod && button.name === firstButton.name && button.value === firstButton.value) ? firstButton : null;
}
