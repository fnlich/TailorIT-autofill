import { FIELD_TYPE } from "../../constants/core-enums";
import { getWorkdaySignupInformation } from "../../store/workday-signup-info";
import { getSuccessFactorsSignInPasswordInputs } from "./signin-credentials";
import { CAREER_FORM_SELECTOR, LOGIN_FORM_CONTENT_SELECTOR, FIELDS_CONTAINER_SELECTOR, PASSWORD_FIELD_SPECS, PASSWORD_ROLES, EMAIL_FIELD_IDS, EMAIL_ROLES } from "../../constants/sites/successfactors";
function isElementVisible(element) {
  if (element.hidden || element.getAttribute("aria-hidden") === "true" || element.classList.contains("displayNone")) return false;
  const style = window.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden";
}
async function writeInputValue(input, value) {
  input.focus();
  const prototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (!valueSetter) throw Error("input value setter unavailable");
  valueSetter.call(input, value);
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true
  }));
  input.blur();
}
function findRegistrationSection(root) {
  const careerForms = Array.from(root.querySelectorAll(CAREER_FORM_SELECTOR));
  if (careerForms.length !== 1) return null;
  const careerForm = careerForms[0];
  const loginNsInput = careerForm.querySelector("input#login_ns");
  let loginNs = loginNsInput?.value;
  if (loginNsInput && !loginNs) try {
    const loginNsParams = new URL(careerForm.ownerDocument.URL).searchParams.getAll("login_ns");
    if (loginNsParams.length === 1) loginNs = loginNsParams[0];
  } catch {
    return null;
  }
  if (loginNs !== "register") return null;
  const section = careerForm.querySelector(LOGIN_FORM_CONTENT_SELECTOR);
  const fieldsTable = section?.querySelector(FIELDS_CONTAINER_SELECTOR);
  return section && fieldsTable ? {
    section,
    fieldsTable
  } : null;
}
function findPasswordInput(fieldsTable, role) {
  const spec = PASSWORD_FIELD_SPECS[role];
  const matches = Array.from(fieldsTable.querySelectorAll(`[id="${spec.id}"]`));
  if (matches.length !== 1) return null;
  const input = matches[0];
  return input.id === spec.id && input.name === spec.id && input.type.toLowerCase() === spec.type ? input : null;
}
export function findSuccessFactorsRegistrationPasswordFields(root = document, isVisible = isElementVisible) {
  const registration = findRegistrationSection(root);
  if (!registration || !isVisible(registration.section)) return {
    section: null,
    fields: {}
  };
  const fields = {};
  for (const role of PASSWORD_ROLES) {
    const input = findPasswordInput(registration.fieldsTable, role);
    if (!input) return {
      section: null,
      fields: {}
    };
    fields[role] = input;
  }
  return {
    section: registration.section,
    fields
  };
}
export function getSuccessFactorsRegistrationPasswordInputs(root = document) {
  const registration = findRegistrationSection(root);
  const signInInputs = getSuccessFactorsSignInPasswordInputs(root);
  if (!registration) return signInInputs;
  const registrationInputs = PASSWORD_ROLES.map(role => findPasswordInput(registration.fieldsTable, role)).filter(input => input !== null);
  return new Set([...registrationInputs, ...signInInputs]);
}
export async function loadSuccessFactorsRegistrationPassword(getSignupInformation = getWorkdaySignupInformation) {
  const signupInfo = await getSignupInformation().catch(() => null);
  return signupInfo?.password ?? "";
}
export async function fillSuccessFactorsRegistrationPasswords({
  root = document,
  password,
  isVisible = isElementVisible,
  writeValue = writeInputValue
}) {
  const {
    section,
    fields
  } = findSuccessFactorsRegistrationPasswordFields(root, isVisible);
  const result = {
    foundSection: section !== null,
    foundRoles: [],
    filledRoles: [],
    skippedExistingRoles: [],
    rejectedRoles: []
  };
  if (!section) return result;
  for (const role of PASSWORD_ROLES) {
    const input = fields[role];
    if (input && (result.foundRoles.push(role), !input.disabled && isVisible(input))) {
      if (input.value.trim()) {
        result.skippedExistingRoles.push(role);
        continue;
      }
      if (password) {
        try {
          await writeValue(input, password);
        } catch {
          result.rejectedRoles.push(role);
          continue;
        }
        if (input.value === password) result.filledRoles.push(role);else result.rejectedRoles.push(role);
      }
    }
  }
  return result;
}
export function excludeSuccessFactorsRegistrationPasswordRules(rules, root = document) {
  const passwordInputs = getSuccessFactorsRegistrationPasswordInputs(root);
  if (passwordInputs.size === 0) return rules;
  const excludeRules = ruleList => ruleList.flatMap(rule => {
    if (passwordInputs.has(rule.$input)) return [];
    if (rule.type !== FIELD_TYPE.SECTION || !Array.isArray(rule.children)) return [rule];
    const children = excludeRules(rule.children);
    return children.length > 0 ? [{
      ...rule,
      children
    }] : [];
  });
  return excludeRules(rules);
}
function findEmailInput(fieldsTable, role) {
  const fieldId = EMAIL_FIELD_IDS[role];
  const matches = Array.from(fieldsTable.querySelectorAll(`[id="${fieldId}"]`));
  if (matches.length !== 1) return null;
  const input = matches[0];
  return input.id === fieldId && input.name === fieldId && ["text", "email"].includes(input.type.toLowerCase()) ? input : null;
}
export function findSuccessFactorsRegistrationEmailFields(root = document, isVisible = isElementVisible) {
  const registration = findRegistrationSection(root);
  if (!registration || !isVisible(registration.section)) return {
    section: null,
    fields: {}
  };
  const emailInput = findEmailInput(registration.fieldsTable, "email");
  const confirmEmailInput = findEmailInput(registration.fieldsTable, "confirmEmail");
  return emailInput && confirmEmailInput ? {
    section: registration.section,
    fields: {
      email: emailInput,
      confirmEmail: confirmEmailInput
    }
  } : {
    section: null,
    fields: {}
  };
}
export function getSuccessFactorsRegistrationEmailInputs(root = document) {
  const registration = findRegistrationSection(root);
  return registration ? new Set(EMAIL_ROLES.map(role => findEmailInput(registration.fieldsTable, role)).filter(input => input !== null)) : new Set();
}
export async function fillSuccessFactorsRegistrationEmails({
  root = document,
  email,
  isVisible = isElementVisible,
  writeValue = writeInputValue
}) {
  const {
    section,
    fields
  } = findSuccessFactorsRegistrationEmailFields(root, isVisible);
  const result = {
    foundSection: section !== null,
    foundRoles: [],
    filledRoles: [],
    rejectedRoles: []
  };
  if (!section) return result;
  const trimmedEmail = email.trim();
  for (const role of EMAIL_ROLES) {
    const input = fields[role];
    if (input && (result.foundRoles.push(role), trimmedEmail && !input.disabled && !input.readOnly && isVisible(input))) try {
      if (input.value !== trimmedEmail) await writeValue(input, trimmedEmail);
      if (input.value === trimmedEmail) result.filledRoles.push(role);else result.rejectedRoles.push(role);
    } catch {
      result.rejectedRoles.push(role);
    }
  }
  return result;
}
export function excludeSuccessFactorsRegistrationEmailRules(rules, root = document) {
  const emailInputs = getSuccessFactorsRegistrationEmailInputs(root);
  if (emailInputs.size === 0) return rules;
  const excludeRules = ruleList => ruleList.flatMap(rule => {
    if (emailInputs.has(rule.$input)) return [];
    if (rule.type !== FIELD_TYPE.SECTION || !Array.isArray(rule.children)) return [rule];
    const children = excludeRules(rule.children);
    return children.length ? [{
      ...rule,
      children
    }] : [];
  });
  return excludeRules(rules);
}
