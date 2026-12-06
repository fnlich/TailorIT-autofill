var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getIcimsAuthNavigationTarget",
    () => getIcimsAuthNavigationTarget
  ),
  parcelHelpers.export(exports, "fillIcimsAuthCredentials", () => fillIcimsAuthCredentials),
  parcelHelpers.export(exports, "getIcimsAuthProgress", () => getIcimsAuthProgress);
var _icimsAuth = require("../../../core/icims-auth");
function isElementVisible(element) {
  return !element.closest('[hidden],[inert],[aria-hidden="true"]')
    && element.getClientRects().length > 0
    && element.ownerDocument.defaultView?.getComputedStyle(element).visibility !== "hidden"
}
async function setNativeInputValue(input, value) {
  let valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  if (!valueSetter) throw Error("credential-input-unavailable");
  valueSetter.call(input, value),
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true }))
}
function findIcimsAuthForm(root, url, isVisible, shouldLog = false) {
  let mode = (0, _icimsAuth.getIcimsAuthPageMode)(url);
  if (!mode) return null;
  let forms = Array.from(root.querySelectorAll('form[method="post" i]')).filter(isVisible),
    candidateForms = forms.filter(form => form.querySelectorAll('input[name="username"]').length > 0);
  if (shouldLog
    && console.info(`[IcimsAuth] ${JSON.stringify({
      reason: "auth-form-discovery",
      mode: mode,
      forms: forms.length,
      candidates: candidateForms.length
    })}`),
    1 !== candidateForms.length)
    return shouldLog
      && console.info(`[IcimsAuth] ${JSON.stringify({ reason: "auth-form-count-rejected", mode: mode, forms: forms.length })}`),
      null;
  let authForm = candidateForms[0];
  try {
    let actionUrl = new URL(authForm.getAttribute("action") || url, url);
    if (actionUrl.origin !== new URL(url).origin || (0, _icimsAuth.getIcimsAuthPageMode)(actionUrl.href) !== mode) return null
  } catch {
    return null
  }
  let emailInputs = authForm.querySelectorAll('input[name="username"]'),
    passwordInputs = authForm.querySelectorAll('input[name="password"]');
  return 1 !== emailInputs.length
    || !["text", "email"].includes(emailInputs[0].type)
    || "password" === mode && (1 !== passwordInputs.length || "password" !== passwordInputs[0].type)
    || "identifier" === mode && passwordInputs.length
    ? null
    : { form: authForm, emails: emailInputs, passwords: passwordInputs, mode: mode }
}
function getIcimsAuthNavigationTarget(root, url, isVisible = isElementVisible) {
  let authForm = findIcimsAuthForm(root, url, isVisible);
  if (!authForm) return null;
  let submitButtons = Array.from(authForm.form.querySelectorAll('button[type="submit"][name="action"][value="default"]'))
    .filter(isVisible);
  if (1 !== submitButtons.length) return null;
  let submitButton = submitButtons[0];
  return submitButton.hasAttribute("formaction")
    || submitButton.hasAttribute("formmethod")
    || submitButton.hasAttribute("formtarget")
    ? null
    : {
      element: submitButton,
      disabled: submitButton.disabled || "true" === submitButton.getAttribute("aria-disabled"),
      buttonText: "password" === authForm.mode ? "Sign In" : "Continue To The Next Page"
    }
}
async function fillIcimsAuthCredentials({
  root: root,
  url: url,
  email: email,
  password: password,
  overwriteEmail: overwriteEmail = false,
  isVisible: isVisible = isElementVisible,
  writeValue: writeValue = setNativeInputValue
}) {
  let result = { foundForm: false, filled: [], missed: [], preserved: [] },
    authForm = findIcimsAuthForm(root, url, isVisible, true);
  if (!authForm) return result;
  let{ emails: emails, passwords: passwords, mode: mode } = authForm;
  result.foundForm = true;
  let emailInput = emails[0],
    trimmedEmail = email.trim(),
    fillInput = async(input, value, label) => {
      let shouldOverwrite = "Email" === label && "identifier" === mode && overwriteEmail && !!value;
      if (input.value.trim() && !shouldOverwrite) {
        result.preserved.push(label);
        return
      }
      if (!value || input.disabled || input.readOnly || !isVisible(input)) {
        result.missed.push(label);
        return
      }
      try {
        await writeValue(input, value)
      } catch {}
      (input.value === value ? result.filled : result.missed).push(label)
    };
  return console.info(`[IcimsAuth] ${JSON.stringify({
    reason: "credential-fill-policy",
    mode: mode,
    overwriteEmail: overwriteEmail,
    emailMatches: emailInput.value.trim().toLowerCase() === trimmedEmail.toLowerCase(),
    hasSavedPassword: !!password
  })}`),
    await fillInput(emailInput, trimmedEmail, "Email"),
    "password" === mode
      && (trimmedEmail && emailInput.value.trim().toLowerCase() === trimmedEmail.toLowerCase()
        ? await fillInput(passwords[0], password, "Password")
        : result.missed.push("Password")),
    result
}
function getIcimsAuthProgress(root, url, hasSavedPassword, isVisible = isElementVisible) {
  let authForm = findIcimsAuthForm(root, url, isVisible);
  if (!authForm) return [];
  let fields = [
    { label: "Email", input: authForm.emails[0] },
    ..."password" === authForm.mode ? [{ label: "Password", input: authForm.passwords[0] }] : []
  ];
  return fields.map(({ label: label, input: input }) => ({
    label: label,
    required: true,
    type: "text",
    options: [],
    filled: !!input.value.trim(),
    metadata: {
      localCredential: {
        setupRequired: "Password" === label && !input.value.trim() && !hasSavedPassword
      }
    }
  }))
}
