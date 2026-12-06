var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "hasInlineAuthUI", () => hasInlineAuthUI),
  parcelHelpers.export(
    exports,
    "getInlineAuthEmailContinueButton",
    () => getInlineAuthEmailContinueButton
  ),
  parcelHelpers.export(exports, "prepareInlineAuthEmail", () => prepareInlineAuthEmail),
  parcelHelpers.export(exports, "getInlineAuthRules", () => getInlineAuthRules),
  parcelHelpers.export(exports, "isInlineAuthEmailRule", () => isInlineAuthEmailRule),
  parcelHelpers.export(exports, "isInlineApplicantRule", () => isInlineApplicantRule),
  parcelHelpers.export(exports, "fillInlineApplicantText", () => fillInlineApplicantText),
  parcelHelpers.export(exports, "readInlineApplicantChoice", () => readInlineApplicantChoice),
  parcelHelpers.export(exports, "fillInlineApplicantChoice", () => fillInlineApplicantChoice),
  parcelHelpers.export(exports, "fillInlineAuthEmail", () => fillInlineAuthEmail);
var _cancellation = require("~contents/methods/cancellation"),
  _enums = require("~core/enums"),
  _delay = require("~utils/delay");
let inlineAuthEmailRuleStates = new WeakMap,
  inlineApplicantRuleScreens = new WeakMap,
  INLINE_APPLICANT_FIELD_REQUIRED = new Map([
    ["First name", true],
    ["Last name", true],
    ["Phone number", false],
    ["Street address line 1", true],
    ["Street address line 2", false],
    ["Country", true],
    ["State / Province", true],
    ["City", true],
    ["Zip / Postal code", true]
  ]);
function isElementVisible(element) {
  if (!element.isConnected) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    let style = window.getComputedStyle(ancestor);
    if (ancestor.hidden
      || "true" === ancestor.getAttribute("aria-hidden")
      || "none" === style.display
      || ["hidden", "collapse"].includes(style.visibility))
      return false
  }
  return true
}
function getInlineAuthRoot() {
  let inlineAuth = document.querySelector("#inline_auth"),
    authCard = inlineAuth?.querySelector(".inline-auth-card");
  return inlineAuth
    && authCard
    && isElementVisible(authCard)
    && !inlineAuth.closest("#job_piper_alerts_widget, #refer-widget, .refer-widget, #refer-widget-form")
    ? inlineAuth
    : null
}
function hasInlineAuthUI() {
  return null !== getInlineAuthRoot()
}
function hasVisibleOtpInput(root) {
  return Array.from(root.querySelectorAll('input[autocomplete="one-time-code"], input[name*="otp" i], input[name*="verification_code" i]'))
    .some(isElementVisible)
}
function getInlineAuthEmailInput(root) {
  if (root !== getInlineAuthRoot() || hasVisibleOtpInput(root)) return null;
  let emailScreen = root.querySelector(".screen-email-entry");
  if (!emailScreen || !isElementVisible(emailScreen)) return null;
  let emailInputs = Array.from(emailScreen.querySelectorAll('input[type="email"]'))
    .filter(input => isElementVisible(input)
      && !input.disabled
      && !input.readOnly
      && "true" !== input.getAttribute("aria-disabled")
      && "true" !== input.getAttribute("aria-readonly"));
  return 1 === emailInputs.length ? emailInputs[0] : null
}
function getInlineAuthEmailContinueButton() {
  let root = getInlineAuthRoot();
  if (!root) return null;
  let emailInput = getInlineAuthEmailInput(root);
  if (!emailInput?.value.trim() || !emailInput.validity.valid) return null;
  let continueButtons = Array.from(root.querySelectorAll('.inline-auth-card__cta-slot button.inline-auth-card__cta-btn[type="button"]'))
    .filter(button => isElementVisible(button)
      && !button.disabled
      && "true" !== button.getAttribute("aria-disabled")
      && "true" !== button.getAttribute("aria-busy")
      && !button.classList.contains("inline-auth-card__cta-btn--inactive")
      && button.textContent?.trim().toLowerCase() === "continue");
  return 1 === continueButtons.length ? continueButtons[0] : null
}
async function prepareInlineAuthEmail() {
  (0, _cancellation.checkpoint)();
  let root = getInlineAuthRoot();
  if (!root || hasVisibleOtpInput(root)) return;
  let identityChoice = root.querySelector(".identity-choice");
  if (!identityChoice
    || !isElementVisible(identityChoice)
    || Array.from(root.querySelectorAll(".screen-email-entry, .screen-phone-entry")).some(isElementVisible))
    return;
  let emailOptionButton = identityChoice.querySelector('button.identity-choice__option[type="button"][aria-label="Continue with email"]');
  if (emailOptionButton
    && !emailOptionButton.disabled
    && "true" !== emailOptionButton.getAttribute("aria-disabled")
    && isElementVisible(emailOptionButton)) {
    (0, _cancellation.checkpoint)(), emailOptionButton.click();
    for (let attempt = 0; attempt < 50; attempt++) {
      if ((0, _cancellation.checkpoint)(),
        root !== getInlineAuthRoot() || getInlineAuthEmailInput(root) || hasVisibleOtpInput(root)) return;
      let phoneScreen = root.querySelector(".screen-phone-entry");
      if (phoneScreen && isElementVisible(phoneScreen)) return;
      await (0, _delay.delay)(100)
    }
  }
}
function getVerifiedApplicantScreen(root) {
  if (hasVisibleOtpInput(root)) return null;
  let applicantScreen = root.querySelector(".inline-auth-card .screen-new-applicant"),
    verifiedStrip = applicantScreen?.querySelector(".screen-new-applicant__verified-strip");
  return applicantScreen
    && verifiedStrip
    && /^email verified\b/i.test(verifiedStrip.textContent?.trim() || "")
    && isElementVisible(verifiedStrip)
    ? applicantScreen
    : null
}
function buildInlineApplicantRules(applicantScreen) {
  let rules = [];
  for (let control of applicantScreen.querySelectorAll("input[aria-label], .w-select[aria-label]")) {
    let rule;
    let ariaLabel = control.getAttribute("aria-label") || "",
      isRequired = INLINE_APPLICANT_FIELD_REQUIRED.get(ariaLabel);
    if (undefined !== isRequired && isElementVisible(control)) {
      if (control instanceof HTMLInputElement) {
        if (control.disabled || control.readOnly || !["text", "tel"].includes(control.type)) continue;
        let isPhoneRequired = "Phone number" === ariaLabel
          && !!control.closest(".screen-new-applicant__phone-row")?.previousElementSibling?.querySelector(".screen-new-applicant__required-mark");
        rule = {
          type: _enums.FIELD_TYPE.TEXT,
          label: ariaLabel,
          required: isRequired || isPhoneRequired,
          $input: control,
          $label: control
        }
      } else {
        let trigger = control.querySelector('[aria-haspopup="listbox"][aria-owns]');
        if (!trigger || !["Country", "State / Province"].includes(ariaLabel)) continue;
        rule = {
          type: _enums.FIELD_TYPE.SEARCH,
          label: ariaLabel,
          required: isRequired,
          $input: trigger,
          $label: control
        }
      }
      inlineApplicantRuleScreens.set(rule, applicantScreen),
        rules.push(rule)
    }
  }
  return rules
}
function getInlineAuthRules() {
  let root = getInlineAuthRoot();
  if (!root) return null;
  let applicantScreen = getVerifiedApplicantScreen(root);
  if (applicantScreen) return buildInlineApplicantRules(applicantScreen);
  let emailInput = getInlineAuthEmailInput(root);
  if (!emailInput) return [];
  let fieldWrapper = emailInput.closest(".screen-email-entry__field"),
    fieldLabel = fieldWrapper?.querySelector(".screen-email-entry__field-label"),
    label = (emailInput.getAttribute("aria-label") || fieldLabel?.textContent || "")
      .trim()
      .replace(
        /[*:]+\s*$/,
        ""
      )
      .trim();
  if (!label) return [];
  let rule = {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: emailInput.required
      || "true" === emailInput.getAttribute("aria-required")
      || !!fieldLabel?.querySelector(".screen-email-entry__required-mark")
      || !!fieldLabel?.textContent?.includes("*"),
    $input: emailInput,
    $label: fieldLabel || emailInput
  };
  return inlineAuthEmailRuleStates.set(rule, { root: root, input: emailInput, value: emailInput.value }),
    [rule]
}
function isInlineAuthEmailRule(rule) {
  return inlineAuthEmailRuleStates.has(rule)
}
function isInlineApplicantRule(rule) {
  return inlineApplicantRuleScreens.has(rule)
}
function isInlineApplicantRuleCurrent(rule) {
  let root = getInlineAuthRoot();
  return !!root
    && inlineApplicantRuleScreens.get(rule) === getVerifiedApplicantScreen(root)
    && "$input" in rule
    && rule.$input instanceof HTMLElement
    && isElementVisible(rule.$input)
}
function fillInlineApplicantText(rule, text) {
  (0, _cancellation.checkpoint)();
  let input = rule.$input,
    isInputEditable = () => isInlineApplicantRuleCurrent(rule) && input instanceof HTMLInputElement && !input.disabled && !input.readOnly;
  return !!(text.trim() && isInputEditable() && input instanceof HTMLInputElement)
    && (input.focus(),
      !!isInputEditable()
        && (input.value = text,
          input.dispatchEvent(new Event("input", { bubbles: true })),
          input.dispatchEvent(new Event("change", { bubbles: true })),
          input.blur(),
          isInputEditable() && input.value === text && input.validity.valid))
}
function normalizeChoiceText(text) {
  return text.replace(/^[\u{1F1E6}-\u{1F1FF}]{2}\s*/u, "").trim().replace(/\s+/g, " ").toLowerCase()
}
function getSelectedChoiceText(select) {
  return select.querySelector('input[type="hidden"]')?.value
      && select.querySelector(".w-select__selection")?.textContent?.trim()
    || ""
}
function readInlineApplicantChoice(rule) {
  return isInlineApplicantRuleCurrent(rule) ? getSelectedChoiceText(rule.$label) : ""
}
async function fillInlineApplicantChoice(rule, answer, countryAnswer) {
  let toAnswerText = value => String((Array.isArray(value) ? value[0] : value) ?? ""),
    targetText = normalizeChoiceText(toAnswerText(answer)),
    select = rule.$label,
    trigger = rule.$input;
  if (!targetText || !isInlineApplicantRuleCurrent(rule)) return false;
  if ("State / Province" === rule.label) {
    let countrySelect = inlineApplicantRuleScreens.get(rule)?.querySelector('.w-select[aria-label="Country"]');
    if (!countrySelect
      || !toAnswerText(countryAnswer).trim()
      || normalizeChoiceText(getSelectedChoiceText(countrySelect)) !== normalizeChoiceText(toAnswerText(countryAnswer))) return false
  }
  if (normalizeChoiceText(getSelectedChoiceText(select)) === targetText) return true;
  for (let waitAttempt = 0; waitAttempt < 15; waitAttempt++) {
    if ((0, _cancellation.checkpoint)(),
      !isInlineApplicantRuleCurrent(rule)) return false;
    if (!select.matches(".w-select--disabled, .w-select--readonly")) break;
    await (0, _delay.delay)(100)
  }
  if (select.matches(".w-select--disabled, .w-select--readonly")) return false;
  let listboxId = trigger.getAttribute("aria-owns");
  if (!listboxId) return false;
  "true" !== trigger.getAttribute("aria-expanded") && trigger.click();
  try {
    for (let attempt = 0; attempt < 15 && ((0, _cancellation.checkpoint)(),
      isInlineApplicantRuleCurrent(rule)); attempt++) {
      let listbox = document.getElementById(listboxId)
          || document.getElementById(`${listboxId}_item-1`)?.closest('[role="listbox"]'),
        matchingOptions = Array.from(listbox?.querySelectorAll('[role="option"][tabindex]') || [])
          .filter(option => isElementVisible(option) && normalizeChoiceText(option.textContent || "") === targetText);
      if (matchingOptions.length > 1) break;
      if (1 === matchingOptions.length) return matchingOptions[0].click(),
        await (0, _delay.delay)(100),
        isInlineApplicantRuleCurrent(rule) && normalizeChoiceText(getSelectedChoiceText(select)) === targetText;
      await (0, _delay.delay)(100)
    }
    return false
  } finally {
    isInlineApplicantRuleCurrent(rule) && "true" === trigger.getAttribute("aria-expanded") && trigger.click()
  }
}
function fillInlineAuthEmail(rule, email) {
  (0, _cancellation.checkpoint)();
  let ruleState = inlineAuthEmailRuleStates.get(rule);
  if (!ruleState || !email?.trim()) return false;
  let{ root: root, input: input } = ruleState,
    isStateCurrent = () => root === getInlineAuthRoot() && getInlineAuthEmailInput(root) === input && input.value === ruleState.value;
  if (!isStateCurrent()) return false;
  if (input.value) return input.value === email;
  if (input.focus(), !isStateCurrent()) return false;
  let valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  return !!valueSetter
    && (valueSetter.call(input, email),
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      input.blur(),
      getInlineAuthEmailInput(root) === input && input.value === email)
}
