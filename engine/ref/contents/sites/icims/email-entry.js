var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ICIMS_EMAIL_ENTRY_SELECTOR", () => ICIMS_EMAIL_ENTRY_SELECTOR),
  parcelHelpers.export(exports, "isIcimsEmailEntryRule", () => isIcimsEmailEntryRule),
  parcelHelpers.export(exports, "fillIcimsEmailEntry", () => fillIcimsEmailEntry),
  parcelHelpers.export(
    exports,
    "isIcimsProfileContactEmailRule",
    () => isIcimsProfileContactEmailRule
  ),
  parcelHelpers.export(
    exports,
    "fillIcimsProfileContactEmail",
    () => fillIcimsProfileContactEmail
  );
var _autofillSignupInformation = require("../../../api/autofill-signup-information");
let ICIMS_EMAIL_ENTRY_SELECTOR = 'form#enterEmailForm input[type="email"]';
function isIcimsEmailEntryRule(rule) {
  let input = rule.$input;
  return input?.matches?.(ICIMS_EMAIL_ENTRY_SELECTOR) === true
}
async function fillIcimsEmailEntry({
  root: root = document,
  info: info,
  isVisible: isVisible = element => element.getClientRects().length > 0 && !element.closest("[hidden],.iCIMS_NoDisplay"),
  writeValue: writeValue
}) {
  let visibleInputs = Array.from(root.querySelectorAll(ICIMS_EMAIL_ENTRY_SELECTOR)).filter(isVisible);
  if (1 !== visibleInputs.length) return null;
  let emailInput = visibleInputs[0],
    registrationEmail = (0, _autofillSignupInformation.resolveSignupRegistrationEmail)(info).trim();
  emailInput.disabled || emailInput.readOnly || await writeValue(emailInput, registrationEmail);
  let filled = !!registrationEmail && emailInput.value === registrationEmail;
  return console.info(`[IcimsAuth] ${JSON.stringify({
    reason: "email-entry-registration-email",
    hasRegistrationEmail: !!registrationEmail,
    filled: filled
  })}`),
    { label: "Email", required: true, type: "text", options: [], filled: filled }
}
function isIcimsProfileContactEmailRule(rule) {
  let input = rule.$input;
  return !!(input?.closest?.("form#profileForm")
    && "PersonProfileFields.Login" !== input.id
    && /^(email|email address)\s*\*?$/i.test(rule.label?.trim() ?? "")
    && ["email", "text"].includes(input.type))
}
async function fillIcimsProfileContactEmail({ rule: rule, info: info, writeValue: writeValue }) {
  if (!isIcimsProfileContactEmailRule(rule)) return null;
  let input = rule.$input,
    contactEmail = info?.personalInfo?.email?.trim() ?? "";
  input.disabled || input.readOnly || await writeValue(input, contactEmail);
  let filled = !!contactEmail && input.value === contactEmail;
  return console.info(`[IcimsEmail] ${JSON.stringify({
    reason: "profile-contact-email",
    hasContactEmail: !!contactEmail,
    filled: filled
  })}`),
    { label: rule.label, filled: filled }
}
