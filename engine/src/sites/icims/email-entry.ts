import { resolveSignupRegistrationEmail } from "../../api/autofill-signup-information";
import { ICIMS_EMAIL_ENTRY_SELECTOR } from "../../constants/sites/icims";
export { ICIMS_EMAIL_ENTRY_SELECTOR };
export function isIcimsEmailEntryRule(rule) {
  const input = rule.$input;
  return input?.matches?.(ICIMS_EMAIL_ENTRY_SELECTOR) === true;
}
export async function fillIcimsEmailEntry({
  root = document,
  info,
  isVisible = element => element.getClientRects().length > 0 && !element.closest("[hidden],.iCIMS_NoDisplay"),
  writeValue
}) {
  const visibleInputs = Array.from(root.querySelectorAll<HTMLInputElement>(ICIMS_EMAIL_ENTRY_SELECTOR)).filter(isVisible);
  if (visibleInputs.length !== 1) return null;
  const emailInput = visibleInputs[0];
  const registrationEmail = resolveSignupRegistrationEmail(info).trim();
  if (!(emailInput.disabled || emailInput.readOnly)) await writeValue(emailInput, registrationEmail);
  const filled = !!registrationEmail && emailInput.value === registrationEmail;
  console.info(`[IcimsAuth] ${JSON.stringify({
    reason: "email-entry-registration-email",
    hasRegistrationEmail: !!registrationEmail,
    filled
  })}`);
  return {
    label: "Email",
    required: true,
    type: "text",
    options: [],
    filled
  };
}
export function isIcimsProfileContactEmailRule(rule) {
  const input = rule.$input;
  return !!(input?.closest?.("form#profileForm") && input.id !== "PersonProfileFields.Login" && /^(email|email address)\s*\*?$/i.test(rule.label?.trim() ?? "") && ["email", "text"].includes(input.type));
}
export async function fillIcimsProfileContactEmail({
  rule,
  info,
  writeValue
}) {
  if (!isIcimsProfileContactEmailRule(rule)) return null;
  const input = rule.$input;
  const contactEmail = info?.personalInfo?.email?.trim() ?? "";
  if (!(input.disabled || input.readOnly)) await writeValue(input, contactEmail);
  const filled = !!contactEmail && input.value === contactEmail;
  console.info(`[IcimsEmail] ${JSON.stringify({
    reason: "profile-contact-email",
    hasContactEmail: !!contactEmail,
    filled
  })}`);
  return {
    label: rule.label,
    filled
  };
}
