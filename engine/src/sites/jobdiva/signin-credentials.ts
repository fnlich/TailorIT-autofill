function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isElementVisible(element) {
  if (element.closest?.("[hidden], [aria-hidden='true']")) return false;
  const style = window.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden" && element.getClientRects().length > 0;
}
function looksLikeSignInForm(form) {
  const formText = normalizeText(form.textContent);
  const submitButtons = Array.from(form.querySelectorAll("button, input[type='submit']"));
  return !!submitButtons.some(button => /\b(sign in|sign into|log in|login)\b/.test(normalizeText(button.textContent))) || !/\b(create|register|forgot|reset)\b/.test(formText) && /\b(sign in|sign into|log in|login)\b/.test(formText);
}
function isEmailInput(input) {
  const attributeText = `${input.id} ${input.name} ${input.autocomplete}`.toLowerCase();
  const labelText = normalizeText(input.closest?.(".jd-form-layout")?.querySelector("label.jd-label")?.textContent).replace(/\s*\*\s*$/, "");
  return input.type.toLowerCase() === "email" || input.type.toLowerCase() === "text" && labelText === "email" || input.autocomplete === "username" || /\b(email|username|user name|login)\b/.test(attributeText);
}
function isPasswordInput(input) {
  const attributeText = `${input.id} ${input.name}`.toLowerCase();
  return input.type.toLowerCase() === "password" || input.type.toLowerCase() === "text" && /\bpassword\b/.test(attributeText);
}
function findSignInFormFields(root) {
  const signInForms = Array.from(root.querySelectorAll("form, [role='form'], .modal-body > .container-fluid")).filter(candidate => !!looksLikeSignInForm(candidate) && (!candidate.matches?.(".modal-body > .container-fluid") || Array.from(candidate.querySelectorAll("h1,h2,h3,h4,h5,h6")).some(heading => normalizeText(heading.textContent) === "sign in")));
  if (signInForms.length !== 1) return null;
  const inputs = Array.from(signInForms[0].querySelectorAll("input"));
  const emailInputs = inputs.filter(isEmailInput);
  const passwordInputs = inputs.filter(isPasswordInput);
  return emailInputs.length !== 1 || passwordInputs.length !== 1 ? null : {
    form: signInForms[0],
    fields: {
      email: emailInputs[0],
      password: passwordInputs[0]
    }
  };
}
export function findJobdivaSignInFields(root = document, isVisible = isElementVisible) {
  const match = findSignInFormFields(root);
  if (!match) return null;
  const {
    form,
    fields
  } = match;
  return isVisible(form) && isVisible(fields.email) && isVisible(fields.password) ? fields : null;
}
export function getJobdivaSignInInputs(root = document) {
  const match = findSignInFormFields(root);
  return match ? new Set(Object.values(match.fields)) : new Set();
}
export async function writeJobdivaCredential(input, value) {
  input.focus();
  const valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  if (!valueSetter) throw Error("input value setter unavailable");
  valueSetter.call(input, value);
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true
  }));
  input.blur();
}
export async function fillJobdivaSignInCredentials({
  root = document,
  email,
  password,
  isVisible = isElementVisible,
  writeValue = writeJobdivaCredential
}) {
  const fields = findJobdivaSignInFields(root, isVisible);
  const result = {
    foundForm: fields !== null,
    filledRoles: [],
    skippedExistingRoles: [],
    rejectedRoles: []
  };
  if (!fields) return result;
  for (const role of ["email", "password"]) {
    const input = fields[role];
    if (input.disabled || input.readOnly || !isVisible(input)) continue;
    if (input.value.trim()) {
      result.skippedExistingRoles.push(role);
      continue;
    }
    const credentialValue = role === "email" ? email : password;
    if (credentialValue && (role !== "password" || email.trim() && fields.email.value.trim().toLowerCase() === email.trim().toLowerCase())) try {
      await writeValue(input, credentialValue);
      if (input.value === credentialValue) result.filledRoles.push(role);else result.rejectedRoles.push(role);
    } catch {
      result.rejectedRoles.push(role);
    }
  }
  return result;
}
