function isElementVisible(element) {
  return !element.closest('[hidden], [aria-hidden="true"], .displayNone') && element.getClientRects().length > 0 && window.getComputedStyle(element).visibility !== "hidden";
}
function findUniqueCredentialInput(form, fieldId) {
  const matchingInputs = Array.from(form.querySelectorAll(`[id="${fieldId}"]`));
  if (matchingInputs.length !== 1) return null;
  const input = matchingInputs[0];
  const allowedTypes = fieldId === "password" ? ["password", "text"] : ["text", "email"];
  return input.name === fieldId && allowedTypes.includes(input.type.toLowerCase()) ? input : null;
}
export function findSuccessFactorsSignInFields(root = document, isVisible = isElementVisible) {
  const careerForms = Array.from(root.querySelectorAll("form#careerform"));
  if (careerForms.length !== 1) return null;
  const form = careerForms[0];
  const loginNamespace = form.querySelector<HTMLInputElement>("input#login_ns")?.value?.trim();
  if (loginNamespace && loginNamespace !== "login") return null;
  const usernameInput = findUniqueCredentialInput(form, "username");
  const passwordInput = findUniqueCredentialInput(form, "password");
  return isVisible(form) && usernameInput && passwordInput ? {
    email: usernameInput,
    password: passwordInput
  } : null;
}
export function getSuccessFactorsSignInPasswordInputs(root = document) {
  const passwordInputs = new Set();
  for (const form of Array.from(root.querySelectorAll("form#careerform"))) for (const input of Array.from(form.querySelectorAll<HTMLInputElement>('[id="password"]'))) if (input.id === "password" && input.name === "password" && ["password", "text"].includes(input.type.toLowerCase())) passwordInputs.add(input);
  return passwordInputs;
}
async function writeInputValue(input, value) {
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
export async function fillSuccessFactorsSignInCredentials({
  root = document,
  email,
  password,
  isVisible = isElementVisible,
  writeValue = writeInputValue
}) {
  const fields = findSuccessFactorsSignInFields(root, isVisible);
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
    const value = role === "email" ? email : password;
    if (value && (role !== "password" || email.trim() && fields.email.value.trim().toLowerCase() === email.trim().toLowerCase())) try {
      await writeValue(input, value);
      if (input.value === value) result.filledRoles.push(role);else result.rejectedRoles.push(role);
    } catch {
      result.rejectedRoles.push(role);
    }
  }
  return result;
}
