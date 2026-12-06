var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isJobdivaPasswordInput", () => isJobdivaPasswordInput),
  parcelHelpers.export(exports, "fillJobdivaSignupPasswords", () => fillJobdivaSignupPasswords);
var _signinCredentials = require("./signin-credentials");
function getFieldLabel(input) {
  return (input.closest?.(".jd-form-layout")?.querySelector("label.jd-label")?.textContent || "")
    .replace(
      /[*\u2731]/g,
      ""
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function isJobdivaPasswordInput(input) {
  return !!input
    && ("password" === input.type
      || /^(new-password|current-password)$/.test(input.autocomplete || "")
      || !!input.closest?.(".jd-form-password")
      || /\bpassword\b/i.test(getFieldLabel(input)))
}
function isElementVisible(element) {
  if (element.closest("[hidden], [aria-hidden='true']")) return false;
  let style = window.getComputedStyle(element);
  return "none" !== style.display && "hidden" !== style.visibility && element.getClientRects().length > 0
}
async function fillJobdivaSignupPasswords({
  root: root,
  password: password,
  route: route = window.location.hash,
  isVisible: isVisible = isElementVisible,
  writeValue: writeValue = _signinCredentials.writeJobdivaCredential
}) {
  if (!/^#\/signup(?:[/?]|$)/i.test(route)) return [];
  let inputs = Array.from(root.querySelectorAll("input")),
    setPasswordInputs = inputs.filter(input => /^set a password$/i.test(getFieldLabel(input)) && isJobdivaPasswordInput(input)),
    confirmPasswordInputs = inputs.filter(input => /^confirm password$/i.test(getFieldLabel(input)) && isJobdivaPasswordInput(input));
  if (1 !== setPasswordInputs.length || 1 !== confirmPasswordInputs.length) return [];
  let passwordInputs = [setPasswordInputs[0], confirmPasswordInputs[0]],
    fieldResults = passwordInputs.map(input => ({ label: getFieldLabel(input), required: true, filled: false }));
  if (!password
    || passwordInputs.some(input => !isVisible(input) || input.disabled || input.readOnly || input.value && input.value !== password)) return fieldResults;
  for (let i = 0; i < passwordInputs.length; i++) {
    let input = passwordInputs[i];
    try {
      input.value || await writeValue(input, password),
        fieldResults[i].filled = input.value === password
    } catch {}
    if (!fieldResults[i].filled) break
  }
  return fieldResults
}
