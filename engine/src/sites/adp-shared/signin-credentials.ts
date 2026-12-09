function querySelectorAllDeep(root, selector) {
  if (!root.querySelectorAll) return [];
  const matches = Array.from(root.querySelectorAll(selector));
  for (const element of Array.from(root.querySelectorAll("*"))) if (element.shadowRoot) matches.push(...querySelectorAllDeep(element.shadowRoot, selector));
  if (root.shadowRoot) matches.push(...querySelectorAllDeep(root.shadowRoot, selector));
  return Array.from(new Set(matches));
}
function isElementVisible(element) {
  let current = element;
  while (current) {
    const computedStyle = current.ownerDocument.defaultView?.getComputedStyle(current);
    if (current.hidden || current.getAttribute("aria-hidden") === "true" || computedStyle?.display === "none" || computedStyle?.visibility === "hidden") return false;
    const rootNode = current.getRootNode();
    current = current.parentElement || rootNode.host || null;
  }
  return element.getClientRects().length > 0;
}
function getInputDescriptor(input) {
  const host = input.getRootNode().host;
  return [input.id, input.name, input.autocomplete, input.getAttribute("aria-label"), host?.id, host?.getAttribute("name"), host?.getAttribute("label"), input.closest?.(".element")?.querySelector(":scope > label")?.textContent].join(" ").toLowerCase();
}
export function findAdpSignInFields(root = document, isVisible = isElementVisible) {
  const candidates = [];
  for (const form of querySelectorAllDeep(root, 'form, [role="form"], .login-form, .login-form-container, [data-dojo-attach-point="theLoginPanel"]')) {
    if (!isVisible(form)) continue;
    const headingText = querySelectorAllDeep(form, "h1, h2, h3, h4, [role='heading']").map(heading => heading.textContent || "").join(" ");
    if (/\b(reset|forgot|change|create|register)\b/i.test(headingText)) continue;
    const buttons = querySelectorAllDeep(form, 'button, input[type="submit"], [role="button"], sdf-button');
    const hasSignInAction = buttons.some(button => /\b(log\s*in|sign\s*in)\b/i.test(button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "")) || /\blogin\b/i.test(form.className) || form.matches?.('[data-dojo-attach-point="theLoginPanel"]');
    const buttonText = buttons.map(button => button.textContent || button.getAttribute("value") || "").join(" ");
    if (!hasSignInAction || /\b(reset\s+password|create\s+account|register)\b/i.test(buttonText) && !/\b(log\s*in|sign\s*in)\b/i.test(buttonText)) continue;
    const inputs = querySelectorAllDeep(form, "input").filter(isVisible);
    if (inputs.some(input => /new-password|confirm|verify.*password|reset.*password/i.test(getInputDescriptor(input)))) continue;
    const passwordInputs = inputs.filter(input => input.type === "password");
    const emailInputs = inputs.filter(input => input.type !== "password" && ["text", "email"].includes(input.type) && (input.type === "email" || /email|username|user name|login/i.test(getInputDescriptor(input))));
    const isEmailOnlyLoginStep = form.matches("form.login-form") && !!form.closest("cx-login-page") && emailInputs.length === 1 && /\buseremail\b/i.test(getInputDescriptor(emailInputs[0]));
    if (emailInputs.length !== 1 || passwordInputs.length !== 1 && !(isEmailOnlyLoginStep && passwordInputs.length === 0)) continue;
    const fields = {
      email: emailInputs[0],
      ...(passwordInputs[0] ? {
        password: passwordInputs[0]
      } : {})
    };
    if (!candidates.some(candidate => candidate.email === fields.email && candidate.password === fields.password)) candidates.push(fields);
  }
  return candidates.length === 1 ? candidates[0] : null;
}
async function writeInputValue(input, value) {
  const view = input.ownerDocument.defaultView;
  if (!view) throw Error("input window unavailable");
  const valueSetter = Object.getOwnPropertyDescriptor(view.HTMLInputElement.prototype, "value")?.set;
  if (!valueSetter) throw Error("input setter unavailable");
  for (const eventType of (input.focus(), valueSetter.call(input, value), ["input", "change"])) input.dispatchEvent(new view.Event(eventType, {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new view.KeyboardEvent("keyup", {
    bubbles: true,
    composed: true
  }));
  input.blur();
  const host = input.getRootNode().host;
  if (host?.tagName?.toLowerCase() === "sdf-input") {
    for (let attempt = 0; attempt < 6; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 50));
      if (input.value === value && host.value === value) return;
    }
    throw Error("SDF credential value was not committed");
  }
}
export async function fillAdpSignInCredentials({
  root = document,
  email,
  password,
  isVisible = isElementVisible,
  writeValue = writeInputValue,
  beforeWrite = () => {}
}) {
  const fields = findAdpSignInFields(root, isVisible);
  const result = {
    foundForm: !!fields,
    roles: [],
    filledRoles: [],
    skippedExistingRoles: [],
    rejectedRoles: []
  };
  if (!fields) return result;
  for (const role of (result.roles = fields.password ? ["email", "password"] : ["email"], result.roles)) {
    const input = fields[role];
    const host = input.getRootNode().host;
    if (!input.isConnected || input.disabled || input.readOnly || host?.hasAttribute("disabled") || host?.hasAttribute("readonly") || !isVisible(input)) continue;
    if (input.value.trim()) {
      result.skippedExistingRoles.push(role);
      continue;
    }
    const value = role === "email" ? email.trim() : password;
    if (value && (role !== "password" || email.trim() && fields.email.value.trim().toLowerCase() === email.trim().toLowerCase())) {
      beforeWrite();
      try {
        await writeValue(input, value);
        if (input.value === value) result.filledRoles.push(role);else result.rejectedRoles.push(role);
      } catch {
        result.rejectedRoles.push(role);
      }
    }
  }
  return result;
}
