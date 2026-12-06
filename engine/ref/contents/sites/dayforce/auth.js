var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getDayforceAuthPageMode", () => getDayforceAuthPageMode),
  parcelHelpers.export(exports, "getDayforceAuthNameRules", () => getDayforceAuthNameRules),
  parcelHelpers.export(
    exports,
    "fillDayforceAuthCredentials",
    () => fillDayforceAuthCredentials
  );
var _enums = require("~core/enums");
function getDayforceAuthPageMode(url = window.location.href) {
  try {
    let parsedUrl = new URL(url);
    if ("https:" !== parsedUrl.protocol || "dfid.dayforcehcm.com" !== parsedUrl.host || parsedUrl.username || parsedUrl.password)
      return null;
    return parsedUrl.pathname.match(/^\/globalidentity\/account\/(register|login)\/?$/)?.[1] ?? null
  } catch {
    return null
  }
}
function isElementVisible(element) {
  return !element.closest('[hidden], [aria-hidden="true"]')
    && element.getClientRects().length > 0
    && "hidden" !== window.getComputedStyle(element).visibility
}
function findAuthInput(container, inputId) {
  let inputs = Array.from(container.querySelectorAll(`input[id="${inputId}"]`));
  if (1 !== inputs.length) return null;
  let input = inputs[0],
    allowedTypes = inputId.toLowerCase().includes("password") ? ["password", "text"] : ["text", "email"];
  return allowedTypes.includes(input.type.toLowerCase()) ? input : null
}
function findDayforceAuthForm({ root: root = document, url: url, isVisible: isVisible = isElementVisible }) {
  let mode = getDayforceAuthPageMode(url);
  if (!mode) return null;
  let mainElements = Array.from(root.querySelectorAll("main"));
  if (1 !== mainElements.length || !isVisible(mainElements[0])) return null;
  let main = mainElements[0],
    fieldIds = "register" === mode
      ? {
        email: "emailAddress",
        confirmEmail: "confirmEmailAddress",
        password: "password",
        confirmPassword: "confirmPassword"
      }
      : { email: "email", password: "password" },
    fields = {};
  for (let[role, inputId]of Object.entries(fieldIds)) {
    let input = findAuthInput(main, inputId);
    if (!input) return null;
    fields[role] = input
  }
  return { mode: mode, main: main, fields: fields }
}
function getDayforceAuthNameRules(options = {}) {
  let authForm = findDayforceAuthForm(options);
  if (authForm?.mode !== "register") return [];
  let isVisible = options.isVisible ?? isElementVisible;
  return [["firstName", "First Name"], ["lastName", "Last Name"]].flatMap(([inputId, label]) => {
    let input = findAuthInput(authForm.main, inputId);
    return !input || !isVisible(input) || input.disabled || input.readOnly
      ? []
      : [{
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: input.required,
        $input: input
      }]
  })
}
async function writeInputValue(input, value) {
  input.focus();
  let valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  if (!valueSetter) throw Error("input value setter unavailable");
  valueSetter.call(input, value),
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.blur()
}
async function fillDayforceAuthCredentials({ email: email, password: password, writeValue: writeValue = writeInputValue, ...formOptions }) {
  let authForm = findDayforceAuthForm(formOptions),
    result = {
      mode: getDayforceAuthPageMode(formOptions.url),
      foundForm: null !== authForm,
      foundRoles: [],
      filledRoles: [],
      skippedExistingRoles: [],
      rejectedRoles: []
    };
  if (!authForm) return result;
  let isVisible = formOptions.isVisible ?? isElementVisible,
    trimmedEmail = email.trim(),
    hasExpectedEmail = emailInput => !!trimmedEmail && emailInput?.value.trim().toLowerCase() === trimmedEmail.toLowerCase();
  for (let role of Object.keys(authForm.fields)) {
    let input = authForm.fields[role];
    if (result.foundRoles.push(role),
      input.disabled || input.readOnly || !isVisible(input)) continue;
    let isEmailRole = "email" === role || "confirmEmail" === role;
    if (input.value.trim() && !("register" === authForm.mode && isEmailRole)) {
      result.skippedExistingRoles.push(role);
      continue
    }
    let targetValue = isEmailRole ? trimmedEmail : password;
    if (targetValue
      && (isEmailRole
        || hasExpectedEmail(authForm.fields.email)
          && ("register" !== authForm.mode || hasExpectedEmail(authForm.fields.confirmEmail)))
      && ("confirmPassword" !== role || authForm.fields.password?.value === password)
      && (!("password" === role && authForm.fields.confirmPassword?.value) || authForm.fields.confirmPassword.value === password))
      try {
        await writeValue(input, targetValue),
          input.value === targetValue ? result.filledRoles.push(role) : result.rejectedRoles.push(role)
      } catch {
        result.rejectedRoles.push(role)
      }
  }
  return result
}
