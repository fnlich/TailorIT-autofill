import { isVisiblePreAutofillElement } from "../../fill/pre-autofill-flow/dom";
import { CWS_V2_STEP_SELECTOR, CWS_V2_ACTIVE_STEP_SELECTOR, LOGIN_FORM_SELECTOR, LOGIN_EMAIL_SELECTOR, LOGIN_PASSWORD_SELECTOR, LOGIN_BUTTON_SELECTOR } from "../../constants/sites/taleo";
const knownCredentialInputs = new WeakSet();
function getCreateAccountInputs(step) {
  const emailInput = step.querySelector("input#email[name='email'][type='email']");
  const passwordInput = step.querySelector("input#cwsPassword[name='cwsPassword']");
  const confirmationInput = step.querySelector("input#cwsPassword_2[name='cwsPassword_2']");
  return emailInput && passwordInput && confirmationInput ? {
    email: emailInput,
    password: passwordInput,
    confirmation: confirmationInput
  } : null;
}
function isTaleoCareersPage(location, pageName) {
  const {
    protocol,
    hostname,
    pathname,
    port
  } = location;
  return protocol === "https:" && !port && (hostname.endsWith(".taleo.net") || hostname === "talentacquisition.3ds.com") && pathname.match(/^\/[^/]+\/ats\/careers\/v2\/([^/]+)\/?$/i)?.[1].toLowerCase() === pageName.toLowerCase();
}
export function isTaleoCandidateLoginPage(location) {
  return isTaleoCareersPage(location, "candidateLogin");
}
function isEditableFormInput(input, form) {
  return input.form === form && !input.readOnly && !input.matches(":disabled") && !input.closest('[aria-disabled="true"]') && isVisiblePreAutofillElement(input);
}
function isSameUrl(firstUrl, secondUrl) {
  if (firstUrl === secondUrl) return true;
  try {
    const firstParsedUrl = new URL(firstUrl);
    const secondParsedUrl = new URL(secondUrl);
    firstParsedUrl.searchParams.sort();
    secondParsedUrl.searchParams.sort();
    return firstParsedUrl.href === secondParsedUrl.href;
  } catch {
    return false;
  }
}
function findCreateAccountForm(doc, expectedHref) {
  if (!isTaleoCareersPage(doc.location, "applyRequisition") || !isSameUrl(doc.location.href, expectedHref)) return null;
  const form = doc.querySelector("form#TBE_theForm");
  const activeSteps = form?.querySelectorAll(CWS_V2_ACTIVE_STEP_SELECTOR);
  if (!form || activeSteps?.length !== 1) return null;
  const activeStep = activeSteps[0];
  const accountInputs = getCreateAccountInputs(activeStep);
  return accountInputs && accountInputs.password.type === "password" && accountInputs.confirmation.type === "password" && Object.values(accountInputs).every(input => isEditableFormInput(input, form)) ? {
    kind: "create_account",
    form,
    step: activeStep,
    ...accountInputs
  } : null;
}
function findSignInForm(doc, expectedHref) {
  const {
    location
  } = doc;
  if (!isTaleoCandidateLoginPage(location) || !isSameUrl(location.href, expectedHref)) return null;
  const loginForms = doc.querySelectorAll(LOGIN_FORM_SELECTOR);
  if (loginForms.length !== 1) return null;
  const [loginForm] = loginForms;
  const formAction = loginForm.action.split(/[?#]/, 1)[0].replace(/\/$/, "");
  const applicantViewPath = location.pathname.replace(/candidateLogin\/?$/i, "applicantView");
  if (loginForm.method !== "post" || formAction.toLowerCase() !== `${location.origin}${applicantViewPath}`.toLowerCase()) return null;
  const emailInputs = loginForm.querySelectorAll(LOGIN_EMAIL_SELECTOR);
  const passwordInputs = loginForm.querySelectorAll(LOGIN_PASSWORD_SELECTOR);
  if (emailInputs.length !== 1 || passwordInputs.length !== 1) return null;
  const [emailInput] = emailInputs;
  const [passwordInput] = passwordInputs;
  return emailInput.type === "email" && passwordInput.type === "password" && isEditableFormInput(emailInput, loginForm) && isEditableFormInput(passwordInput, loginForm) ? (knownCredentialInputs.add(emailInput), knownCredentialInputs.add(passwordInput), {
    kind: "sign_in",
    form: loginForm,
    email: emailInput,
    password: passwordInput
  }) : null;
}
export function getTaleoLoginButton(doc, expectedHref = doc.location.href) {
  const signInForm = findSignInForm(doc, expectedHref);
  if (!signInForm) return null;
  const loginButtons = Array.from(signInForm.form.querySelectorAll(LOGIN_BUTTON_SELECTOR)).filter(button => button.form === signInForm.form && !button.matches(":disabled, [formaction], [formmethod], [formtarget]") && !button.closest("[aria-disabled='true'], [inert]") && isVisiblePreAutofillElement(button));
  return loginButtons.length === 1 ? loginButtons[0] : null;
}
export function findTaleoAccountForm(doc, expectedHref) {
  return findCreateAccountForm(doc, expectedHref) ?? findSignInForm(doc, expectedHref);
}
export function isTaleoCredentialInput(element) {
  if (element.tagName !== "INPUT") return false;
  const input = element;
  if (knownCredentialInputs.has(input)) return true;
  if (input.form?.matches(LOGIN_FORM_SELECTOR) && isTaleoCandidateLoginPage(input.ownerDocument.location) && input.matches(`${LOGIN_EMAIL_SELECTOR}, ${LOGIN_PASSWORD_SELECTOR}`)) {
    knownCredentialInputs.add(input);
    return true;
  }
  if (input.type === "password") return true;
  if (input.form?.id !== "TBE_theForm") return false;
  if (input.id === "cwsPassword" || input.id === "cwsPassword_2") return true;
  if (input.id !== "email") return false;
  const step = input.closest(CWS_V2_STEP_SELECTOR);
  return !!(step && getCreateAccountInputs(step)?.email === input);
}
