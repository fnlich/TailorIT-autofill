import { getIcimsAuthPageMode } from "../../core/icims-auth";
function isElementVisible(element) {
  return !element.closest('[hidden],[inert],[aria-hidden="true"]') && element.getClientRects().length > 0 && element.ownerDocument.defaultView?.getComputedStyle(element).visibility !== "hidden";
}
async function setNativeInputValue(input, value) {
  const valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  if (!valueSetter) throw Error("credential-input-unavailable");
  valueSetter.call(input, value);
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
function findIcimsAuthForm(root, url, isVisible, shouldLog = false) {
  const mode = getIcimsAuthPageMode(url);
  if (!mode) return null;
  const forms = Array.from(root.querySelectorAll('form[method="post" i]')).filter(isVisible);
  const candidateForms = forms.filter(form => form.querySelectorAll('input[name="username"]').length > 0);
  if (shouldLog) console.info(`[IcimsAuth] ${JSON.stringify({
    reason: "auth-form-discovery",
    mode,
    forms: forms.length,
    candidates: candidateForms.length
  })}`);
  if (candidateForms.length !== 1) {
    if (shouldLog) console.info(`[IcimsAuth] ${JSON.stringify({
      reason: "auth-form-count-rejected",
      mode,
      forms: forms.length
    })}`);
    return null;
  }
  const authForm = candidateForms[0];
  try {
    const actionUrl = new URL(authForm.getAttribute("action") || url, url);
    if (actionUrl.origin !== new URL(url).origin || getIcimsAuthPageMode(actionUrl.href) !== mode) return null;
  } catch {
    return null;
  }
  const emailInputs = authForm.querySelectorAll('input[name="username"]');
  const passwordInputs = authForm.querySelectorAll('input[name="password"]');
  return emailInputs.length !== 1 || !["text", "email"].includes(emailInputs[0].type) || mode === "password" && (passwordInputs.length !== 1 || passwordInputs[0].type !== "password") || mode === "identifier" && passwordInputs.length ? null : {
    form: authForm,
    emails: emailInputs,
    passwords: passwordInputs,
    mode
  };
}
export function getIcimsAuthNavigationTarget(root, url, isVisible = isElementVisible) {
  const authForm = findIcimsAuthForm(root, url, isVisible);
  if (!authForm) return null;
  const submitButtons = Array.from(authForm.form.querySelectorAll('button[type="submit"][name="action"][value="default"]')).filter(isVisible);
  if (submitButtons.length !== 1) return null;
  const submitButton = submitButtons[0];
  return submitButton.hasAttribute("formaction") || submitButton.hasAttribute("formmethod") || submitButton.hasAttribute("formtarget") ? null : {
    element: submitButton,
    disabled: submitButton.disabled || submitButton.getAttribute("aria-disabled") === "true",
    buttonText: authForm.mode === "password" ? "Sign In" : "Continue To The Next Page"
  };
}
export async function fillIcimsAuthCredentials({
  root,
  url,
  email,
  password,
  overwriteEmail = false,
  isVisible = isElementVisible,
  writeValue = setNativeInputValue
}) {
  const result = {
    foundForm: false,
    filled: [],
    missed: [],
    preserved: []
  };
  const authForm = findIcimsAuthForm(root, url, isVisible, true);
  if (!authForm) return result;
  const {
    emails,
    passwords,
    mode
  } = authForm;
  result.foundForm = true;
  const emailInput = emails[0];
  const trimmedEmail = email.trim();
  const fillInput = async (input, value, label) => {
    const shouldOverwrite = label === "Email" && mode === "identifier" && overwriteEmail && !!value;
    if (input.value.trim() && !shouldOverwrite) {
      result.preserved.push(label);
      return;
    }
    if (!value || input.disabled || input.readOnly || !isVisible(input)) {
      result.missed.push(label);
      return;
    }
    try {
      await writeValue(input, value);
    } catch {}
    (input.value === value ? result.filled : result.missed).push(label);
  };
  console.info(`[IcimsAuth] ${JSON.stringify({
    reason: "credential-fill-policy",
    mode,
    overwriteEmail,
    emailMatches: emailInput.value.trim().toLowerCase() === trimmedEmail.toLowerCase(),
    hasSavedPassword: !!password
  })}`);
  await fillInput(emailInput, trimmedEmail, "Email");
  if (mode === "password") if (trimmedEmail && emailInput.value.trim().toLowerCase() === trimmedEmail.toLowerCase()) await fillInput(passwords[0], password, "Password");else result.missed.push("Password");
  return result;
}
export function getIcimsAuthProgress(root, url, hasSavedPassword, isVisible = isElementVisible) {
  const authForm = findIcimsAuthForm(root, url, isVisible);
  if (!authForm) return [];
  const fields = [{
    label: "Email",
    input: authForm.emails[0]
  }, ...(authForm.mode === "password" ? [{
    label: "Password",
    input: authForm.passwords[0]
  }] : [])];
  return fields.map(({
    label,
    input
  }) => ({
    label,
    required: true,
    type: "text",
    options: [],
    filled: !!input.value.trim(),
    metadata: {
      localCredential: {
        setupRequired: label === "Password" && !input.value.trim() && !hasSavedPassword
      }
    }
  }));
}
