var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function querySelectorAllDeep(root, selector) {
  if (!root.querySelectorAll) return [];
  let matches = Array.from(root.querySelectorAll(selector));
  for (let element of Array.from(root.querySelectorAll("*")))
    element.shadowRoot && matches.push(...querySelectorAllDeep(element.shadowRoot, selector));
  return root.shadowRoot && matches.push(...querySelectorAllDeep(root.shadowRoot, selector)),
    Array.from(new Set(matches))
}
function isElementVisible(element) {
  let current = element;
  for (; current;) {
    let computedStyle = current.ownerDocument.defaultView?.getComputedStyle(current);
    if (current.hidden
      || "true" === current.getAttribute("aria-hidden")
      || computedStyle?.display === "none"
      || computedStyle?.visibility === "hidden")
      return false;
    let rootNode = current.getRootNode();
    current = current.parentElement || rootNode.host || null
  }
  return element.getClientRects().length > 0
}
function getInputDescriptor(input) {
  let host = input.getRootNode().host;
  return [
      input.id,
      input.name,
      input.autocomplete,
      input.getAttribute("aria-label"),
      host?.id,
      host?.getAttribute("name"),
      host?.getAttribute("label"),
      input.closest?.(".element")?.querySelector(":scope > label")?.textContent
    ].join(" ")
    .toLowerCase()
}
function findAdpSignInFields(root = document, isVisible = isElementVisible) {
  let candidates = [];
  for (let form of querySelectorAllDeep(
    root,
    'form, [role="form"], .login-form, .login-form-container, [data-dojo-attach-point="theLoginPanel"]'
  )) {
    if (!isVisible(form)) continue;
    let headingText = querySelectorAllDeep(form, "h1, h2, h3, h4, [role='heading']")
      .map(heading => heading.textContent || "")
      .join(" ");
    if (/\b(reset|forgot|change|create|register)\b/i.test(headingText)) continue;
    let buttons = querySelectorAllDeep(form, 'button, input[type="submit"], [role="button"], sdf-button'),
      hasSignInAction = buttons.some(button => /\b(log\s*in|sign\s*in)\b/i.test(button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || ""))
        || /\blogin\b/i.test(form.className)
        || form.matches?.('[data-dojo-attach-point="theLoginPanel"]'),
      buttonText = buttons.map(button => button.textContent || button.getAttribute("value") || "").join(" ");
    if (!hasSignInAction
      || /\b(reset\s+password|create\s+account|register)\b/i.test(buttonText)
        && !/\b(log\s*in|sign\s*in)\b/i.test(buttonText))
      continue;
    let inputs = querySelectorAllDeep(form, "input").filter(isVisible);
    if (inputs.some(input => /new-password|confirm|verify.*password|reset.*password/i.test(getInputDescriptor(input))))
      continue;
    let passwordInputs = inputs.filter(input => "password" === input.type),
      emailInputs = inputs.filter(input => "password" !== input.type
        && ["text", "email"].includes(input.type)
        && ("email" === input.type || /email|username|user name|login/i.test(getInputDescriptor(input)))),
      isEmailOnlyLoginStep = form.matches("form.login-form")
        && !!form.closest("cx-login-page")
        && 1 === emailInputs.length
        && /\buseremail\b/i.test(getInputDescriptor(emailInputs[0]));
    if (1 !== emailInputs.length || 1 !== passwordInputs.length && !(isEmailOnlyLoginStep && 0 === passwordInputs.length)) continue;
    let fields = {
      email: emailInputs[0],
      ...passwordInputs[0] ? { password: passwordInputs[0] } : {}
    };
    candidates.some(candidate => candidate.email === fields.email && candidate.password === fields.password)
      || candidates.push(fields)
  }
  return 1 === candidates.length ? candidates[0] : null
}
async function writeInputValue(input, value) {
  let view = input.ownerDocument.defaultView;
  if (!view) throw Error("input window unavailable");
  let valueSetter = Object.getOwnPropertyDescriptor(view.HTMLInputElement.prototype, "value")?.set;
  if (!valueSetter) throw Error("input setter unavailable");
  for (let eventType of (input.focus(),
    valueSetter.call(input, value),
    ["input", "change"]))
    input.dispatchEvent(new view.Event(eventType, { bubbles: true, composed: true }));
  input.dispatchEvent(new view.KeyboardEvent("keyup", { bubbles: true, composed: true })),
    input.blur();
  let host = input.getRootNode().host;
  if (host?.tagName?.toLowerCase() === "sdf-input") {
    for (let attempt = 0; attempt < 6; attempt++)
      if (await new Promise(resolve => setTimeout(resolve, 50)),
        input.value === value && host.value === value) return;
    throw Error("SDF credential value was not committed")
  }
}
async function fillAdpSignInCredentials({
  root: root = document,
  email: email,
  password: password,
  isVisible: isVisible = isElementVisible,
  writeValue: writeValue = writeInputValue,
  beforeWrite: beforeWrite = () => {}
}) {
  let fields = findAdpSignInFields(root, isVisible),
    result = {
      foundForm: !!fields,
      roles: [],
      filledRoles: [],
      skippedExistingRoles: [],
      rejectedRoles: []
    };
  if (!fields) return result;
  for (let role of (result.roles = fields.password ? ["email", "password"] : ["email"],
    result.roles)) {
    let input = fields[role], host = input.getRootNode().host;
    if (!input.isConnected
      || input.disabled
      || input.readOnly
      || host?.hasAttribute("disabled")
      || host?.hasAttribute("readonly")
      || !isVisible(input))
      continue;
    if (input.value.trim()) {
      result.skippedExistingRoles.push(role);
      continue
    }
    let value = "email" === role ? email.trim() : password;
    if (value && ("password" !== role || email.trim() && fields.email.value.trim().toLowerCase() === email.trim().toLowerCase())) {
      beforeWrite();
      try {
        await writeValue(input, value),
          input.value === value ? result.filledRoles.push(role) : result.rejectedRoles.push(role)
      } catch {
        result.rejectedRoles.push(role)
      }
    }
  }
  return result
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "findAdpSignInFields", () => findAdpSignInFields),
  parcelHelpers.export(exports, "fillAdpSignInCredentials", () => fillAdpSignInCredentials)
