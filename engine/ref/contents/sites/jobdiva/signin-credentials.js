var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isElementVisible(element) {
  if (element.closest?.("[hidden], [aria-hidden='true']")) return false;
  let style = window.getComputedStyle(element);
  return "none" !== style.display && "hidden" !== style.visibility && element.getClientRects().length > 0
}
function looksLikeSignInForm(form) {
  let formText = normalizeText(form.textContent),
    submitButtons = Array.from(form.querySelectorAll("button, input[type='submit']"));
  return !!submitButtons.some(button => /\b(sign in|sign into|log in|login)\b/.test(normalizeText(button.textContent)))
    || !/\b(create|register|forgot|reset)\b/.test(formText) && /\b(sign in|sign into|log in|login)\b/.test(formText)
}
function isEmailInput(input) {
  let attributeText = `${input.id} ${input.name} ${input.autocomplete}`.toLowerCase(),
    labelText = normalizeText(input.closest?.(".jd-form-layout")?.querySelector("label.jd-label")?.textContent)
      .replace(
        /\s*\*\s*$/,
        ""
      );
  return "email" === input.type.toLowerCase()
    || "text" === input.type.toLowerCase() && "email" === labelText
    || "username" === input.autocomplete
    || /\b(email|username|user name|login)\b/.test(attributeText)
}
function isPasswordInput(input) {
  let attributeText = `${input.id} ${input.name}`.toLowerCase();
  return "password" === input.type.toLowerCase() || "text" === input.type.toLowerCase() && /\bpassword\b/.test(attributeText)
}
function findSignInFormFields(root) {
  let signInForms = Array.from(root.querySelectorAll("form, [role='form'], .modal-body > .container-fluid"))
    .filter(candidate => !!looksLikeSignInForm(candidate)
      && (!candidate.matches?.(".modal-body > .container-fluid")
        || Array.from(candidate.querySelectorAll("h1,h2,h3,h4,h5,h6"))
          .some(heading => "sign in" === normalizeText(heading.textContent))));
  if (1 !== signInForms.length) return null;
  let inputs = Array.from(signInForms[0].querySelectorAll("input")),
    emailInputs = inputs.filter(isEmailInput),
    passwordInputs = inputs.filter(isPasswordInput);
  return 1 !== emailInputs.length || 1 !== passwordInputs.length
    ? null
    : {
      form: signInForms[0],
      fields: { email: emailInputs[0], password: passwordInputs[0] }
    }
}
function findJobdivaSignInFields(root = document, isVisible = isElementVisible) {
  let match = findSignInFormFields(root);
  if (!match) return null;
  let{ form: form, fields: fields } = match;
  return isVisible(form) && isVisible(fields.email) && isVisible(fields.password) ? fields : null
}
function getJobdivaSignInInputs(root = document) {
  let match = findSignInFormFields(root);
  return match ? new Set(Object.values(match.fields)) : new Set
}
async function writeJobdivaCredential(input, value) {
  input.focus();
  let valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  if (!valueSetter) throw Error("input value setter unavailable");
  valueSetter.call(input, value),
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true })),
    input.blur()
}
async function fillJobdivaSignInCredentials({
  root: root = document,
  email: email,
  password: password,
  isVisible: isVisible = isElementVisible,
  writeValue: writeValue = writeJobdivaCredential
}) {
  let fields = findJobdivaSignInFields(root, isVisible),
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
    let credentialValue = "email" === role ? email : password;
    if (credentialValue
      && ("password" !== role || email.trim() && fields.email.value.trim().toLowerCase() === email.trim().toLowerCase()))
      try {
        await writeValue(input, credentialValue),
          input.value === credentialValue ? result.filledRoles.push(role) : result.rejectedRoles.push(role)
      } catch {
        result.rejectedRoles.push(role)
      }
  }
  return result
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "findJobdivaSignInFields", () => findJobdivaSignInFields),
  parcelHelpers.export(exports, "getJobdivaSignInInputs", () => getJobdivaSignInInputs),
  parcelHelpers.export(exports, "writeJobdivaCredential", () => writeJobdivaCredential),
  parcelHelpers.export(
    exports,
    "fillJobdivaSignInCredentials",
    () => fillJobdivaSignInCredentials
  )
