import { checkpoint, cancellableDelay } from "../../fill/methods/cancellation";
import { isRenderedPaycomElement } from "./contact-dialog";
function isSignInDialog(dialog) {
  return Array.from(dialog.querySelectorAll("h1,h2,h3,h4,h5,h6")).some(heading => heading.closest('[role="dialog"]') === dialog && heading.textContent?.replace(/\s+/g, " ").trim().toLowerCase() === "sign in");
}
function getDialogs(root) {
  return [...(root.matches?.('[role="dialog"]') ? [root] : []), ...Array.from(root.querySelectorAll('[role="dialog"]'))];
}
export function hasPaycomSignInDialog(root = document) {
  return getDialogs(root).some(dialog => isRenderedPaycomElement(dialog) && isSignInDialog(dialog));
}
export function findPaycomSignInFields(root = document) {
  const renderedDialogs = getDialogs(root).filter(isRenderedPaycomElement);
  if (renderedDialogs.length !== 1 || !isSignInDialog(renderedDialogs[0])) return null;
  const dialog = renderedDialogs[0];
  const inputs = Array.from(dialog.querySelectorAll("input")).filter(input => input.type !== "hidden");
  const emailInputs = inputs.filter(input => input.id === "email" && input.name === "email" && ["text", "email"].includes(input.type));
  const passwordInputs = inputs.filter(input => input.id === "password" && input.name === "password" && ["password", "text"].includes(input.type));
  return inputs.length !== 2 || emailInputs.length !== 1 || passwordInputs.length !== 1 ? null : {
    email: emailInputs[0],
    password: passwordInputs[0]
  };
}
export function isPaycomSignInCredential(input) {
  const dialog = input.closest('[role="dialog"]');
  return !!(dialog && isSignInDialog(dialog));
}
function isEditableInput(input) {
  if (!input.isConnected || input.matches(":disabled") || input.readOnly || input.closest('[hidden], [inert], [aria-disabled="true"]') || !isRenderedPaycomElement(input)) return false;
  for (let node = input; node; node = node.parentElement) {
    const computedStyle = node.ownerDocument.defaultView?.getComputedStyle(node);
    if (computedStyle?.visibility === "collapse" || computedStyle?.opacity === "0") return false;
  }
  return true;
}
function hasValidValue(input) {
  return isEditableInput(input) && input.value.trim().length > 0 && input.validity.valid && input.getAttribute("aria-invalid") !== "true";
}
async function writeInputValue(input, value) {
  const inputPrototype = input.ownerDocument.defaultView?.HTMLInputElement.prototype;
  const valueSetter = inputPrototype && Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  if (valueSetter) {
    input.focus();
    valueSetter.call(input, value);
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    input.blur();
  }
}
export async function fillPaycomSignInCredentials({
  root = document,
  email,
  password,
  writeValue = writeInputValue
}) {
  checkpoint();
  const fields = findPaycomSignInFields(root);
  const result = {
    foundForm: fields !== null,
    filledRoles: [],
    skippedExistingRoles: [],
    rejectedRoles: []
  };
  if (!fields) return result;
  email = email.trim();
  const attemptedRoles = new Set();
  for (const role of ["email", "password"]) {
    checkpoint();
    const input = fields[role];
    const currentFields = findPaycomSignInFields(root);
    if (currentFields?.email !== fields.email || currentFields?.password !== fields.password || !isEditableInput(input)) continue;
    if (input.value.trim()) {
      if (hasValidValue(input)) result.skippedExistingRoles.push(role);
      continue;
    }
    const credentialValue = role === "email" ? email : password;
    if (credentialValue && (!(input.maxLength >= 0) || !(credentialValue.length > input.maxLength)) && (role !== "password" || email && hasValidValue(fields.email) && fields.email.value.trim().toLowerCase() === email.toLowerCase())) {
      attemptedRoles.add(role);
      try {
        await writeValue(input, credentialValue);
      } catch {
        checkpoint();
      }
      await cancellableDelay(50);
      checkpoint();
    }
  }
  const finalFields = findPaycomSignInFields(root);
  for (const role of ["email", "password"]) {
    const input = fields[role];
    const isStillValid = finalFields?.[role] === input && hasValidValue(input);
    if (attemptedRoles.has(role)) {
      const valueMatches = input.value === (role === "email" ? email : password);
      const emailConfirmed = role !== "password" || hasValidValue(fields.email) && fields.email.value.trim().toLowerCase() === email.toLowerCase();
      if (isStillValid && valueMatches && emailConfirmed) result.filledRoles.push(role);else result.rejectedRoles.push(role);
    } else if (!isStillValid) result.skippedExistingRoles = result.skippedExistingRoles.filter(skippedRole => skippedRole !== role);
  }
  return result;
}
