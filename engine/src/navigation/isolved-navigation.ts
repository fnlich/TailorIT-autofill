export function getIsolvedQuickApplyButtonText(button) {
  if (button.id !== "apply" && button.id !== "apply_button") return;
  const buttonText = button.tagName === "INPUT" ? button.value : button.innerText || button.textContent;
  return buttonText?.replace(/\s+/g, " ").trim() || undefined;
}
