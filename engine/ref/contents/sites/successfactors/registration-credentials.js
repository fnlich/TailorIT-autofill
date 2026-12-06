var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "findSuccessFactorsRegistrationPasswordFields",
    () => findSuccessFactorsRegistrationPasswordFields
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsRegistrationPasswordInputs",
    () => getSuccessFactorsRegistrationPasswordInputs
  ),
  parcelHelpers.export(
    exports,
    "loadSuccessFactorsRegistrationPassword",
    () => loadSuccessFactorsRegistrationPassword
  ),
  parcelHelpers.export(
    exports,
    "fillSuccessFactorsRegistrationPasswords",
    () => fillSuccessFactorsRegistrationPasswords
  ),
  parcelHelpers.export(
    exports,
    "excludeSuccessFactorsRegistrationPasswordRules",
    () => excludeSuccessFactorsRegistrationPasswordRules
  ),
  parcelHelpers.export(
    exports,
    "findSuccessFactorsRegistrationEmailFields",
    () => findSuccessFactorsRegistrationEmailFields
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsRegistrationEmailInputs",
    () => getSuccessFactorsRegistrationEmailInputs
  ),
  parcelHelpers.export(
    exports,
    "fillSuccessFactorsRegistrationEmails",
    () => fillSuccessFactorsRegistrationEmails
  ),
  parcelHelpers.export(
    exports,
    "excludeSuccessFactorsRegistrationEmailRules",
    () => excludeSuccessFactorsRegistrationEmailRules
  );
var _enums = require("~core/enums"),
  _workdaySignupInfo = require("~store/workday-signup-info"),
  _signinCredentials = require("./signin-credentials");
let CAREER_FORM_SELECTOR = "form#careerform",
  LOGIN_FORM_CONTENT_SELECTOR = ".content.extLoginFormContent",
  FIELDS_CONTAINER_SELECTOR = "table#fieldsContainer",
  PASSWORD_FIELD_SPECS = {
    password: { id: "fbclc_pwd", type: "password" },
    confirmPassword: { id: "fbclc_pwdConf", type: "password" }
  },
  PASSWORD_ROLES = Object.keys(PASSWORD_FIELD_SPECS);
function isElementVisible(element) {
  if (element.hidden || "true" === element.getAttribute("aria-hidden") || element.classList.contains("displayNone"))
    return false;
  let style = window.getComputedStyle(element);
  return "none" !== style.display && "hidden" !== style.visibility
}
async function writeInputValue(input, value) {
  input.focus();
  let prototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (!valueSetter) throw Error("input value setter unavailable");
  valueSetter.call(input, value),
    input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true })),
    input.blur()
}
function findRegistrationSection(root) {
  let careerForms = Array.from(root.querySelectorAll(CAREER_FORM_SELECTOR));
  if (1 !== careerForms.length) return null;
  let careerForm = careerForms[0],
    loginNsInput = careerForm.querySelector("input#login_ns"),
    loginNs = loginNsInput?.value;
  if (loginNsInput && !loginNs)
    try {
      let loginNsParams = new URL(careerForm.ownerDocument.URL).searchParams.getAll("login_ns");
      1 === loginNsParams.length && (loginNs = loginNsParams[0])
    } catch {
      return null
    }
  if ("register" !== loginNs) return null;
  let section = careerForm.querySelector(LOGIN_FORM_CONTENT_SELECTOR),
    fieldsTable = section?.querySelector(FIELDS_CONTAINER_SELECTOR);
  return section && fieldsTable ? { section: section, fieldsTable: fieldsTable } : null
}
function findPasswordInput(fieldsTable, role) {
  let spec = PASSWORD_FIELD_SPECS[role],
    matches = Array.from(fieldsTable.querySelectorAll(`[id="${spec.id}"]`));
  if (1 !== matches.length) return null;
  let input = matches[0];
  return input.id === spec.id && input.name === spec.id && input.type.toLowerCase() === spec.type ? input : null
}
function findSuccessFactorsRegistrationPasswordFields(root = document, isVisible = isElementVisible) {
  let registration = findRegistrationSection(root);
  if (!registration || !isVisible(registration.section)) return { section: null, fields: {} };
  let fields = {};
  for (let role of PASSWORD_ROLES) {
    let input = findPasswordInput(registration.fieldsTable, role);
    if (!input) return { section: null, fields: {} };
    fields[role] = input
  }
  return { section: registration.section, fields: fields }
}
function getSuccessFactorsRegistrationPasswordInputs(root = document) {
  let registration = findRegistrationSection(root),
    signInInputs = (0, _signinCredentials.getSuccessFactorsSignInPasswordInputs)(root);
  if (!registration) return signInInputs;
  let registrationInputs = PASSWORD_ROLES.map(role => findPasswordInput(registration.fieldsTable, role))
    .filter(input => null !== input);
  return new Set([...registrationInputs, ...signInInputs])
}
async function loadSuccessFactorsRegistrationPassword(getSignupInformation = _workdaySignupInfo.getWorkdaySignupInformation) {
  let signupInfo = await getSignupInformation().catch(() => null);
  return signupInfo?.password ?? ""
}
async function fillSuccessFactorsRegistrationPasswords({
  root: root = document,
  password: password,
  isVisible: isVisible = isElementVisible,
  writeValue: writeValue = writeInputValue
}) {
  let{ section: section, fields: fields } = findSuccessFactorsRegistrationPasswordFields(root, isVisible),
    result = {
      foundSection: null !== section,
      foundRoles: [],
      filledRoles: [],
      skippedExistingRoles: [],
      rejectedRoles: []
    };
  if (!section) return result;
  for (let role of PASSWORD_ROLES) {
    let input = fields[role];
    if (input && (result.foundRoles.push(role),
      !input.disabled && isVisible(input))) {
      if (input.value.trim()) {
        result.skippedExistingRoles.push(role);
        continue
      }
      if (password) {
        try {
          await writeValue(input, password)
        } catch {
          result.rejectedRoles.push(role);
          continue
        }
        input.value === password ? result.filledRoles.push(role) : result.rejectedRoles.push(role)
      }
    }
  }
  return result
}
function excludeSuccessFactorsRegistrationPasswordRules(rules, root = document) {
  let passwordInputs = getSuccessFactorsRegistrationPasswordInputs(root);
  if (0 === passwordInputs.size) return rules;
  let excludeRules = ruleList => ruleList.flatMap(rule => {
    if (passwordInputs.has(rule.$input)) return [];
    if (rule.type !== _enums.FIELD_TYPE.SECTION || !Array.isArray(rule.children)) return [rule];
    let children = excludeRules(rule.children);
    return children.length > 0 ? [{ ...rule, children: children }] : []
  });
  return excludeRules(rules)
}
let EMAIL_FIELD_IDS = { email: "fbclc_userName", confirmEmail: "fbclc_emailConf" },
  EMAIL_ROLES = ["email", "confirmEmail"];
function findEmailInput(fieldsTable, role) {
  let fieldId = EMAIL_FIELD_IDS[role],
    matches = Array.from(fieldsTable.querySelectorAll(`[id="${fieldId}"]`));
  if (1 !== matches.length) return null;
  let input = matches[0];
  return input.id === fieldId && input.name === fieldId && ["text", "email"].includes(input.type.toLowerCase()) ? input : null
}
function findSuccessFactorsRegistrationEmailFields(root = document, isVisible = isElementVisible) {
  let registration = findRegistrationSection(root);
  if (!registration || !isVisible(registration.section)) return { section: null, fields: {} };
  let emailInput = findEmailInput(registration.fieldsTable, "email"),
    confirmEmailInput = findEmailInput(registration.fieldsTable, "confirmEmail");
  return emailInput && confirmEmailInput
    ? {
      section: registration.section,
      fields: { email: emailInput, confirmEmail: confirmEmailInput }
    }
    : { section: null, fields: {} }
}
function getSuccessFactorsRegistrationEmailInputs(root = document) {
  let registration = findRegistrationSection(root);
  return registration
    ? new Set(EMAIL_ROLES.map(role => findEmailInput(registration.fieldsTable, role)).filter(input => null !== input))
    : new Set
}
async function fillSuccessFactorsRegistrationEmails({
  root: root = document,
  email: email,
  isVisible: isVisible = isElementVisible,
  writeValue: writeValue = writeInputValue
}) {
  let{ section: section, fields: fields } = findSuccessFactorsRegistrationEmailFields(root, isVisible),
    result = {
      foundSection: null !== section,
      foundRoles: [],
      filledRoles: [],
      rejectedRoles: []
    };
  if (!section) return result;
  let trimmedEmail = email.trim();
  for (let role of EMAIL_ROLES) {
    let input = fields[role];
    if (input && (result.foundRoles.push(role),
      trimmedEmail && !input.disabled && !input.readOnly && isVisible(input)))
      try {
        input.value !== trimmedEmail && await writeValue(input, trimmedEmail),
          input.value === trimmedEmail ? result.filledRoles.push(role) : result.rejectedRoles.push(role)
      } catch {
        result.rejectedRoles.push(role)
      }
  }
  return result
}
function excludeSuccessFactorsRegistrationEmailRules(rules, root = document) {
  let emailInputs = getSuccessFactorsRegistrationEmailInputs(root);
  if (0 === emailInputs.size) return rules;
  let excludeRules = ruleList => ruleList.flatMap(rule => {
    if (emailInputs.has(rule.$input)) return [];
    if (rule.type !== _enums.FIELD_TYPE.SECTION || !Array.isArray(rule.children)) return [rule];
    let children = excludeRules(rule.children);
    return children.length ? [{ ...rule, children: children }] : []
  });
  return excludeRules(rules)
}
