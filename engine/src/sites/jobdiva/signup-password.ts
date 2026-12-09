import { writeJobdivaCredential } from "./signin-credentials";
function getFieldLabel(input) {
  return (input.closest?.(".jd-form-layout")?.querySelector("label.jd-label")?.textContent || "").replace(/[*\u2731]/g, "").replace(/\s+/g, " ").trim();
}
export function isJobdivaPasswordInput(input) {
  return !!input && (input.type === "password" || /^(new-password|current-password)$/.test(input.autocomplete || "") || !!input.closest?.(".jd-form-password") || /\bpassword\b/i.test(getFieldLabel(input)));
}
function isElementVisible(element) {
  if (element.closest("[hidden], [aria-hidden='true']")) return false;
  const style = window.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden" && element.getClientRects().length > 0;
}
export async function fillJobdivaSignupPasswords({
  root,
  password,
  route = window.location.hash,
  isVisible = isElementVisible,
  writeValue = writeJobdivaCredential
}) {
  if (!/^#\/signup(?:[/?]|$)/i.test(route)) return [];
  const inputs = Array.from(root.querySelectorAll("input"));
  const setPasswordInputs = inputs.filter(input => /^set a password$/i.test(getFieldLabel(input)) && isJobdivaPasswordInput(input));
  const confirmPasswordInputs = inputs.filter(input => /^confirm password$/i.test(getFieldLabel(input)) && isJobdivaPasswordInput(input));
  if (setPasswordInputs.length !== 1 || confirmPasswordInputs.length !== 1) return [];
  const passwordInputs = [setPasswordInputs[0], confirmPasswordInputs[0]];
  const fieldResults = passwordInputs.map(input => ({
    label: getFieldLabel(input),
    required: true,
    filled: false
  }));
  if (!password || passwordInputs.some(input => !isVisible(input) || input.disabled || input.readOnly || input.value && input.value !== password)) return fieldResults;
  for (let i = 0; i < passwordInputs.length; i++) {
    const input = passwordInputs[i];
    try {
      if (!input.value) await writeValue(input, password);
      fieldResults[i].filled = input.value === password;
    } catch {}
    if (!fieldResults[i].filled) break;
  }
  return fieldResults;
}
