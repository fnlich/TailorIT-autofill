var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isElementVisible(element) {
  return !element.closest('[hidden], [aria-hidden="true"], .displayNone')
    && element.getClientRects().length > 0
    && "hidden" !== window.getComputedStyle(element).visibility
}
function findUniqueCredentialInput(form, fieldId) {
  let matchingInputs = Array.from(form.querySelectorAll(`[id="${fieldId}"]`));
  if (1 !== matchingInputs.length) return null;
  let input = matchingInputs[0],
    allowedTypes = "password" === fieldId ? ["password", "text"] : ["text", "email"];
  return input.name === fieldId && allowedTypes.includes(input.type.toLowerCase()) ? input : null
}
function findSuccessFactorsSignInFields(root = document, isVisible = isElementVisible) {
  let careerForms = Array.from(root.querySelectorAll("form#careerform"));
  if (1 !== careerForms.length) return null;
  let form = careerForms[0],
    loginNamespace = form.querySelector("input#login_ns")?.value?.trim();
  if (loginNamespace && "login" !== loginNamespace) return null;
  let usernameInput = findUniqueCredentialInput(form, "username"),
    passwordInput = findUniqueCredentialInput(form, "password");
  return isVisible(form) && usernameInput && passwordInput ? { email: usernameInput, password: passwordInput } : null
}
function getSuccessFactorsSignInPasswordInputs(root = document) {
  let passwordInputs = new Set;
  for (let form of Array.from(root.querySelectorAll("form#careerform")))
    for (let input of Array.from(form.querySelectorAll('[id="password"]')))
      "password" === input.id
        && "password" === input.name
        && ["password", "text"].includes(input.type.toLowerCase())
        && passwordInputs.add(input);
  return passwordInputs
}
async function writeInputValue(input, value) {
  input.focus();
  let valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  if (!valueSetter) throw Error("input value setter unavailable");
  valueSetter.call(input, value),
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true })),
    input.blur()
}
async function fillSuccessFactorsSignInCredentials({
  root: root = document,
  email: email,
  password: password,
  isVisible: isVisible = isElementVisible,
  writeValue: writeValue = writeInputValue
}) {
  let fields = findSuccessFactorsSignInFields(root, isVisible),
    result = {
      foundForm: null !== fields,
      filledRoles: [],
      skippedExistingRoles: [],
      rejectedRoles: []
    };
  if (!fields) return result;
  for (let role of ["email", "password"]) {
    let input = fields[role];
    if (input.disabled || input.readOnly || !isVisible(input)) continue;
    if (input.value.trim()) {
      result.skippedExistingRoles.push(role);
      continue
    }
    let value = "email" === role ? email : password;
    if (value && ("password" !== role || email.trim() && fields.email.value.trim().toLowerCase() === email.trim().toLowerCase()))
      try {
        await writeValue(input, value),
          input.value === value ? result.filledRoles.push(role) : result.rejectedRoles.push(role)
      } catch {
        result.rejectedRoles.push(role)
      }
  }
  return result
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "findSuccessFactorsSignInFields",
    () => findSuccessFactorsSignInFields
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsSignInPasswordInputs",
    () => getSuccessFactorsSignInPasswordInputs
  ),
  parcelHelpers.export(
    exports,
    "fillSuccessFactorsSignInCredentials",
    () => fillSuccessFactorsSignInCredentials
  )
