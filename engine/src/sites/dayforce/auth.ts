import { FIELD_TYPE } from "../../constants/core-enums";
export function getDayforceAuthPageMode(url = window.location.href) {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" || parsedUrl.host !== "dfid.dayforcehcm.com" || parsedUrl.username || parsedUrl.password) return null;
    return parsedUrl.pathname.match(/^\/globalidentity\/account\/(register|login)\/?$/)?.[1] ?? null;
  } catch {
    return null;
  }
}
function isElementVisible(element) {
  return !element.closest('[hidden], [aria-hidden="true"]') && element.getClientRects().length > 0 && window.getComputedStyle(element).visibility !== "hidden";
}
function findAuthInput(container, inputId) {
  const inputs = Array.from(container.querySelectorAll(`input[id="${inputId}"]`));
  if (inputs.length !== 1) return null;
  const input = inputs[0];
  const allowedTypes = inputId.toLowerCase().includes("password") ? ["password", "text"] : ["text", "email"];
  return allowedTypes.includes(input.type.toLowerCase()) ? input : null;
}
function findDayforceAuthForm({
  root = document,
  url,
  isVisible = isElementVisible
}: Record<string, any>) {
  const mode = getDayforceAuthPageMode(url);
  if (!mode) return null;
  const mainElements = Array.from(root.querySelectorAll("main"));
  if (mainElements.length !== 1 || !isVisible(mainElements[0])) return null;
  const main = mainElements[0];
  const fieldIds = mode === "register" ? {
    email: "emailAddress",
    confirmEmail: "confirmEmailAddress",
    password: "password",
    confirmPassword: "confirmPassword"
  } : {
    email: "email",
    password: "password"
  };
  const fields = {};
  for (const [role, inputId] of Object.entries(fieldIds)) {
    const input = findAuthInput(main, inputId);
    if (!input) return null;
    fields[role] = input;
  }
  return {
    mode,
    main,
    fields
  };
}
export function getDayforceAuthNameRules(options: Record<string, any> = {}) {
  const authForm = findDayforceAuthForm(options);
  if (authForm?.mode !== "register") return [];
  const isVisible = options.isVisible ?? isElementVisible;
  return [["firstName", "First Name"], ["lastName", "Last Name"]].flatMap(([inputId, label]) => {
    const input = findAuthInput(authForm.main, inputId);
    return !input || !isVisible(input) || input.disabled || input.readOnly ? [] : [{
      type: FIELD_TYPE.TEXT,
      label,
      required: input.required,
      $input: input
    }];
  });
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
  input.blur();
}
export async function fillDayforceAuthCredentials({
  email,
  password,
  writeValue = writeInputValue,
  ...formOptions
}) {
  const authForm: Record<string, any> = findDayforceAuthForm(formOptions);
  const result = {
    mode: getDayforceAuthPageMode(formOptions.url),
    foundForm: authForm !== null,
    foundRoles: [],
    filledRoles: [],
    skippedExistingRoles: [],
    rejectedRoles: []
  };
  if (!authForm) return result;
  const isVisible = formOptions.isVisible ?? isElementVisible;
  const trimmedEmail = email.trim();
  const hasExpectedEmail = emailInput => !!trimmedEmail && emailInput?.value.trim().toLowerCase() === trimmedEmail.toLowerCase();
  for (const role of Object.keys(authForm.fields)) {
    const input = authForm.fields[role];
    result.foundRoles.push(role);
    if (input.disabled || input.readOnly || !isVisible(input)) continue;
    const isEmailRole = role === "email" || role === "confirmEmail";
    if (input.value.trim() && !(authForm.mode === "register" && isEmailRole)) {
      result.skippedExistingRoles.push(role);
      continue;
    }
    const targetValue = isEmailRole ? trimmedEmail : password;
    if (targetValue && (isEmailRole || hasExpectedEmail(authForm.fields.email) && (authForm.mode !== "register" || hasExpectedEmail(authForm.fields.confirmEmail))) && (role !== "confirmPassword" || authForm.fields.password?.value === password) && (!(role === "password" && authForm.fields.confirmPassword?.value) || authForm.fields.confirmPassword.value === password)) try {
      await writeValue(input, targetValue);
      if (input.value === targetValue) result.filledRoles.push(role);else result.rejectedRoles.push(role);
    } catch {
      result.rejectedRoles.push(role);
    }
  }
  return result;
}
