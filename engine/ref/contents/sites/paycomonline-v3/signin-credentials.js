var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "hasPaycomSignInDialog", () => hasPaycomSignInDialog),
  parcelHelpers.export(exports, "findPaycomSignInFields", () => findPaycomSignInFields),
  parcelHelpers.export(exports, "isPaycomSignInCredential", () => isPaycomSignInCredential),
  parcelHelpers.export(
    exports,
    "fillPaycomSignInCredentials",
    () => fillPaycomSignInCredentials
  );
var _cancellation = require("~contents/methods/cancellation"),
  _contactDialog = require("./contact-dialog");
function isSignInDialog(dialog) {
  return Array.from(dialog.querySelectorAll("h1,h2,h3,h4,h5,h6"))
    .some(heading => heading.closest('[role="dialog"]') === dialog
      && heading.textContent?.replace(/\s+/g, " ").trim().toLowerCase() === "sign in")
}
function getDialogs(root) {
  return [
    ...root.matches?.('[role="dialog"]') ? [root] : [],
    ...Array.from(root.querySelectorAll('[role="dialog"]'))
  ]
}
function hasPaycomSignInDialog(root = document) {
  return getDialogs(root)
    .some(dialog => (0, _contactDialog.isRenderedPaycomElement)(dialog) && isSignInDialog(dialog))
}
function findPaycomSignInFields(root = document) {
  let renderedDialogs = getDialogs(root).filter(_contactDialog.isRenderedPaycomElement);
  if (1 !== renderedDialogs.length || !isSignInDialog(renderedDialogs[0])) return null;
  let dialog = renderedDialogs[0],
    inputs = Array.from(dialog.querySelectorAll("input")).filter(input => "hidden" !== input.type),
    emailInputs = inputs.filter(input => "email" === input.id && "email" === input.name && ["text", "email"].includes(input.type)),
    passwordInputs = inputs.filter(input => "password" === input.id && "password" === input.name && ["password", "text"].includes(input.type));
  return 2 !== inputs.length || 1 !== emailInputs.length || 1 !== passwordInputs.length
    ? null
    : { email: emailInputs[0], password: passwordInputs[0] }
}
function isPaycomSignInCredential(input) {
  let dialog = input.closest('[role="dialog"]');
  return !!(dialog && isSignInDialog(dialog))
}
function isEditableInput(input) {
  if (!input.isConnected
    || input.matches(":disabled")
    || input.readOnly
    || input.closest('[hidden], [inert], [aria-disabled="true"]')
    || !(0, _contactDialog.isRenderedPaycomElement)(input))
    return false;
  for (let node = input; node; node = node.parentElement) {
    let computedStyle = node.ownerDocument.defaultView?.getComputedStyle(node);
    if (computedStyle?.visibility === "collapse" || computedStyle?.opacity === "0") return false
  }
  return true
}
function hasValidValue(input) {
  return isEditableInput(input)
    && input.value.trim().length > 0
    && input.validity.valid
    && "true" !== input.getAttribute("aria-invalid")
}
async function writeInputValue(input, value) {
  let inputPrototype = input.ownerDocument.defaultView?.HTMLInputElement.prototype,
    valueSetter = inputPrototype && Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  valueSetter
    && (input.focus(),
      valueSetter.call(input, value),
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      input.blur())
}
async function fillPaycomSignInCredentials({ root: root = document, email: email, password: password, writeValue: writeValue = writeInputValue }) {
  (0, _cancellation.checkpoint)();
  let fields = findPaycomSignInFields(root),
    result = {
      foundForm: null !== fields,
      filledRoles: [],
      skippedExistingRoles: [],
      rejectedRoles: []
    };
  if (!fields) return result;
  email = email.trim();
  let attemptedRoles = new Set;
  for (let role of ["email", "password"]) {
    (0, _cancellation.checkpoint)();
    let input = fields[role],
      currentFields = findPaycomSignInFields(root);
    if (currentFields?.email !== fields.email || currentFields?.password !== fields.password || !isEditableInput(input)) continue;
    if (input.value.trim()) {
      hasValidValue(input) && result.skippedExistingRoles.push(role);
      continue
    }
    let credentialValue = "email" === role ? email : password;
    if (credentialValue
      && (!(input.maxLength >= 0) || !(credentialValue.length > input.maxLength))
      && ("password" !== role
        || email && hasValidValue(fields.email) && fields.email.value.trim().toLowerCase() === email.toLowerCase())) {
      attemptedRoles.add(role);
      try {
        await writeValue(input, credentialValue)
      } catch {
        (0, _cancellation.checkpoint)()
      }
      await (0, _cancellation.cancellableDelay)(50),
        (0, _cancellation.checkpoint)()
    }
  }
  let finalFields = findPaycomSignInFields(root);
  for (let role of ["email", "password"]) {
    let input = fields[role],
      isStillValid = finalFields?.[role] === input && hasValidValue(input);
    if (attemptedRoles.has(role)) {
      let valueMatches = input.value === ("email" === role ? email : password),
        emailConfirmed = "password" !== role || hasValidValue(fields.email) && fields.email.value.trim().toLowerCase() === email.toLowerCase();
      isStillValid && valueMatches && emailConfirmed ? result.filledRoles.push(role) : result.rejectedRoles.push(role)
    } else
      isStillValid
        || (result.skippedExistingRoles = result.skippedExistingRoles.filter(skippedRole => skippedRole !== role))
  }
  return result
}
