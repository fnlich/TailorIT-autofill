import { getWorkdaySignupInformation } from "../../store/workday-signup-info";
function isVisible(element) {
  if (element.closest("[hidden], [aria-hidden='true']")) return false;
  const computedStyle = window.getComputedStyle(element);
  return computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && !element.closest(".hidden, .ng-hide");
}
function getInputDescriptor(input) {
  const labelText = input.labels?.[0]?.textContent || (input.id ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`)?.textContent : "") || "";
  return `${labelText} ${input.getAttribute("aria-label") || ""} ${input.name} ${input.id}`.toLowerCase();
}
export function findBrassringCredentialFields(root = document) {
  if (!root?.querySelectorAll) return null;
  const credentialForms = Array.from(root.querySelectorAll("form, [role='form']")).filter(isVisible).filter(form => form.id === "createAccountForm" || Array.from(form.querySelectorAll<HTMLButtonElement | HTMLInputElement>("button, input[type='submit']")).some(submitControl => /^(sign in|log in|login|create account|register|sign up)$/i.test((submitControl.textContent || submitControl.value || "").trim())));
  if (credentialForms.length !== 1) return null;
  const editableInputs = Array.from(credentialForms[0].querySelectorAll("input")).filter(input => isVisible(input) && !input.disabled && !input.readOnly);
  const emailInputs = editableInputs.filter(input => input.type === "email" || ["text", ""].includes(input.type) && /email address|email|username/.test(getInputDescriptor(input)));
  const passwordInputs = editableInputs.filter(input => input.type === "password");
  if (emailInputs.length !== 1 || passwordInputs.length < 1 || passwordInputs.length > 2) return null;
  const confirmPasswordInput = passwordInputs.find(input => /confirm|verify|re.?enter/.test(getInputDescriptor(input)));
  const passwordInput = passwordInputs.find(input => input !== confirmPasswordInput);
  return passwordInput && (passwordInputs.length !== 2 || confirmPasswordInput) ? {
    email: emailInputs[0],
    password: passwordInput,
    ...(confirmPasswordInput ? {
      confirmPassword: confirmPasswordInput
    } : {})
  } : null;
}
async function writeInputValue(input, value) {
  input.focus();
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (valueSetter) {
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
export async function loadBrassringPassword() {
  return (await getWorkdaySignupInformation().catch(() => null))?.password ?? "";
}
export async function fillBrassringCredentials({
  fields,
  email,
  password,
  writeValue = writeInputValue
}) {
  const filled = {
    email: false,
    password: false,
    confirmPassword: false
  };
  const trimmedEmail = email.trim();
  if (trimmedEmail && !fields.email.value.trim()) try {
    await writeValue(fields.email, trimmedEmail);
  } catch {}
  filled.email = !!(trimmedEmail && fields.email.value.trim().toLowerCase() === trimmedEmail.toLowerCase());
  if (!filled.email || !password || fields.password.value && fields.password.value !== password || fields.confirmPassword?.value && fields.confirmPassword.value !== password) return filled;
  for (const fieldName of ["password", "confirmPassword"]) {
    const field = fields[fieldName];
    if (field) {
      if (!field.value) try {
        await writeValue(field, password);
      } catch {}
      filled[fieldName] = field.value === password;
    }
  }
  return filled;
}
