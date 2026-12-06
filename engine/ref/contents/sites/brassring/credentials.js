var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "findBrassringCredentialFields",
    () => findBrassringCredentialFields
  ),
  parcelHelpers.export(exports, "loadBrassringPassword", () => loadBrassringPassword),
  parcelHelpers.export(exports, "fillBrassringCredentials", () => fillBrassringCredentials);
var _workdaySignupInfo = require("~store/workday-signup-info");
function isVisible(element) {
  if (element.closest("[hidden], [aria-hidden='true']")) return false;
  let computedStyle = window.getComputedStyle(element);
  return "none" !== computedStyle.display && "hidden" !== computedStyle.visibility && !element.closest(".hidden, .ng-hide")
}
function getInputDescriptor(input) {
  let labelText = input.labels?.[0]?.textContent
    || (input.id ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`)?.textContent : "")
    || "";
  return`${labelText} ${input.getAttribute("aria-label") || ""} ${input.name} ${input.id}`.toLowerCase()
}
function findBrassringCredentialFields(root = document) {
  if (!root?.querySelectorAll) return null;
  let credentialForms = Array
    .from(root.querySelectorAll("form, [role='form']"))
    .filter(isVisible)
    .filter(form => "createAccountForm" === form.id
      || Array.from(form.querySelectorAll("button, input[type='submit']"))
        .some(submitControl => /^(sign in|log in|login|create account|register|sign up)$/i.test((submitControl.textContent || submitControl.value || "").trim())));
  if (1 !== credentialForms.length) return null;
  let editableInputs = Array.from(credentialForms[0].querySelectorAll("input"))
      .filter(input => isVisible(input) && !input.disabled && !input.readOnly),
    emailInputs = editableInputs.filter(input => "email" === input.type
      || ["text", ""].includes(input.type) && /email address|email|username/.test(getInputDescriptor(input))),
    passwordInputs = editableInputs.filter(input => "password" === input.type);
  if (1 !== emailInputs.length || passwordInputs.length < 1 || passwordInputs.length > 2) return null;
  let confirmPasswordInput = passwordInputs.find(input => /confirm|verify|re.?enter/.test(getInputDescriptor(input))),
    passwordInput = passwordInputs.find(input => input !== confirmPasswordInput);
  return passwordInput && (2 !== passwordInputs.length || confirmPasswordInput)
    ? {
      email: emailInputs[0],
      password: passwordInput,
      ...confirmPasswordInput ? { confirmPassword: confirmPasswordInput } : {}
    }
    : null
}
async function writeInputValue(input, value) {
  input.focus();
  let valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  valueSetter
    && (valueSetter.call(input, value),
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      input.blur())
}
async function loadBrassringPassword() {
  return (await _workdaySignupInfo.getWorkdaySignupInformation().catch(() => null))?.password ?? ""
}
async function fillBrassringCredentials({ fields: fields, email: email, password: password, writeValue: writeValue = writeInputValue }) {
  let filled = { email: false, password: false, confirmPassword: false },
    trimmedEmail = email.trim();
  if (trimmedEmail && !fields.email.value.trim()) try {
    await writeValue(fields.email, trimmedEmail)
  } catch {}
  if (filled.email = !!(trimmedEmail && fields.email.value.trim().toLowerCase() === trimmedEmail.toLowerCase()),
    !filled.email
      || !password
      || fields.password.value && fields.password.value !== password
      || fields.confirmPassword?.value && fields.confirmPassword.value !== password)
    return filled;
  for (let fieldName of ["password", "confirmPassword"]) {
    let field = fields[fieldName];
    if (field) {
      if (!field.value) try {
        await writeValue(field, password)
      } catch {}
      filled[fieldName] = field.value === password
    }
  }
  return filled
}
