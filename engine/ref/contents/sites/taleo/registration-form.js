var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isTaleoCandidateLoginPage", () => isTaleoCandidateLoginPage),
  parcelHelpers.export(exports, "getTaleoLoginButton", () => getTaleoLoginButton),
  parcelHelpers.export(exports, "findTaleoAccountForm", () => findTaleoAccountForm),
  parcelHelpers.export(exports, "isTaleoCredentialInput", () => isTaleoCredentialInput);
var _dom = require("~contents/pre-autofill-flow/dom");
let CWS_V2_STEP_SELECTOR = ".oracletaleocwsv2-step[id^='step-']",
  CWS_V2_ACTIVE_STEP_SELECTOR = `${CWS_V2_STEP_SELECTOR}.oracletaleocwsv2-active`,
  LOGIN_FORM_SELECTOR = "form#loginForm[name='loginForm']",
  LOGIN_EMAIL_SELECTOR = "input#email[name='email']",
  LOGIN_PASSWORD_SELECTOR = "input#cwsPassword[name='cwsPassword']",
  LOGIN_BUTTON_SELECTOR = "button[name='login'][type='submit']",
  knownCredentialInputs = new WeakSet;
function getCreateAccountInputs(step) {
  let emailInput = step.querySelector("input#email[name='email'][type='email']"),
    passwordInput = step.querySelector("input#cwsPassword[name='cwsPassword']"),
    confirmationInput = step.querySelector("input#cwsPassword_2[name='cwsPassword_2']");
  return emailInput && passwordInput && confirmationInput
    ? { email: emailInput, password: passwordInput, confirmation: confirmationInput }
    : null
}
function isTaleoCareersPage(location, pageName) {
  let{ protocol: protocol, hostname: hostname, pathname: pathname, port: port } = location;
  return "https:" === protocol
    && !port
    && (hostname.endsWith(".taleo.net") || "talentacquisition.3ds.com" === hostname)
    && pathname.match(/^\/[^/]+\/ats\/careers\/v2\/([^/]+)\/?$/i)?.[1].toLowerCase() === pageName.toLowerCase()
}
function isTaleoCandidateLoginPage(location) {
  return isTaleoCareersPage(location, "candidateLogin")
}
function isEditableFormInput(input, form) {
  return input.form === form
    && !input.readOnly
    && !input.matches(":disabled")
    && !input.closest('[aria-disabled="true"]')
    && (0, _dom.isVisiblePreAutofillElement)(input)
}
function isSameUrl(firstUrl, secondUrl) {
  if (firstUrl === secondUrl) return true;
  try {
    let firstParsedUrl = new URL(firstUrl),
      secondParsedUrl = new URL(secondUrl);
    return firstParsedUrl.searchParams.sort(),
      secondParsedUrl.searchParams.sort(),
      firstParsedUrl.href === secondParsedUrl.href
  } catch {
    return false
  }
}
function findCreateAccountForm(doc, expectedHref) {
  if (!isTaleoCareersPage(doc.location, "applyRequisition") || !isSameUrl(doc.location.href, expectedHref)) return null;
  let form = doc.querySelector("form#TBE_theForm"),
    activeSteps = form?.querySelectorAll(CWS_V2_ACTIVE_STEP_SELECTOR);
  if (!form || activeSteps?.length !== 1) return null;
  let activeStep = activeSteps[0],
    accountInputs = getCreateAccountInputs(activeStep);
  return accountInputs
    && "password" === accountInputs.password.type
    && "password" === accountInputs.confirmation.type
    && Object.values(accountInputs).every(input => isEditableFormInput(input, form))
    ? { kind: "create_account", form: form, step: activeStep, ...accountInputs }
    : null
}
function findSignInForm(doc, expectedHref) {
  let{ location: location } = doc;
  if (!isTaleoCandidateLoginPage(location) || !isSameUrl(location.href, expectedHref)) return null;
  let loginForms = doc.querySelectorAll(LOGIN_FORM_SELECTOR);
  if (1 !== loginForms.length) return null;
  let[loginForm] = loginForms,
    formAction = loginForm.action.split(/[?#]/, 1)[0].replace(/\/$/, ""),
    applicantViewPath = location.pathname.replace(/candidateLogin\/?$/i, "applicantView");
  if ("post" !== loginForm.method || formAction.toLowerCase() !== `${location.origin}${applicantViewPath}`.toLowerCase()) return null;
  let emailInputs = loginForm.querySelectorAll(LOGIN_EMAIL_SELECTOR),
    passwordInputs = loginForm.querySelectorAll(LOGIN_PASSWORD_SELECTOR);
  if (1 !== emailInputs.length || 1 !== passwordInputs.length) return null;
  let[emailInput] = emailInputs, [passwordInput] = passwordInputs;
  return "email" === emailInput.type
    && "password" === passwordInput.type
    && isEditableFormInput(emailInput, loginForm)
    && isEditableFormInput(passwordInput, loginForm)
    ? (knownCredentialInputs.add(emailInput),
      knownCredentialInputs.add(passwordInput),
      { kind: "sign_in", form: loginForm, email: emailInput, password: passwordInput })
    : null
}
function getTaleoLoginButton(doc, expectedHref = doc.location.href) {
  let signInForm = findSignInForm(doc, expectedHref);
  if (!signInForm) return null;
  let loginButtons = Array.from(signInForm.form.querySelectorAll(LOGIN_BUTTON_SELECTOR))
    .filter(button => button.form === signInForm.form
      && !button.matches(":disabled, [formaction], [formmethod], [formtarget]")
      && !button.closest("[aria-disabled='true'], [inert]")
      && (0, _dom.isVisiblePreAutofillElement)(button));
  return 1 === loginButtons.length ? loginButtons[0] : null
}
function findTaleoAccountForm(doc, expectedHref) {
  return findCreateAccountForm(doc, expectedHref) ?? findSignInForm(doc, expectedHref)
}
function isTaleoCredentialInput(element) {
  if ("INPUT" !== element.tagName) return false;
  let input = element;
  if (knownCredentialInputs.has(input)) return true;
  if (input.form?.matches(LOGIN_FORM_SELECTOR)
    && isTaleoCandidateLoginPage(input.ownerDocument.location)
    && input.matches(`${LOGIN_EMAIL_SELECTOR}, ${LOGIN_PASSWORD_SELECTOR}`))
    return knownCredentialInputs.add(input), true;
  if ("password" === input.type) return true;
  if (input.form?.id !== "TBE_theForm") return false;
  if ("cwsPassword" === input.id || "cwsPassword_2" === input.id) return true;
  if ("email" !== input.id) return false;
  let step = input.closest(CWS_V2_STEP_SELECTOR);
  return !!(step && getCreateAccountInputs(step)?.email === input)
}
