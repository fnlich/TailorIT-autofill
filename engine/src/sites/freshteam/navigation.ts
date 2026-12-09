export function getFreshteamSubmitButton(root = document) {
  const submitButtons = Array.from(root.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input#submit-button[type="submit"], input[type="submit"][value="Submit Application"], button[type="submit"]')).filter(button => {
    const buttonText = button instanceof HTMLInputElement ? button.value : button.textContent || "";
    return /^(submit application|submit)$/i.test(buttonText.trim()) && !button.disabled && !button.matches?.(":disabled") && !button.closest?.("[inert]") && button.checkVisibility();
  });
  const firstButton = submitButtons[0];
  return firstButton && (!(submitButtons.length > 1) || firstButton.form) && submitButtons.every(otherButton => otherButton.form === firstButton.form && otherButton.formAction === firstButton.formAction && otherButton.formMethod === firstButton.formMethod && otherButton.name === firstButton.name && otherButton.value === firstButton.value) ? firstButton : null;
}
