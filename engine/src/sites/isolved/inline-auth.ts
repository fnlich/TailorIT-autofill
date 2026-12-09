import { checkpoint } from "../../fill/methods/cancellation";
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { INLINE_APPLICANT_FIELD_REQUIRED } from "../../constants/sites/isolved";
const inlineAuthEmailRuleStates = new WeakMap();
const inlineApplicantRuleScreens = new WeakMap();
function isElementVisible(element) {
  if (!element.isConnected) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    const style = window.getComputedStyle(ancestor);
    if (ancestor.hidden || ancestor.getAttribute("aria-hidden") === "true" || style.display === "none" || ["hidden", "collapse"].includes(style.visibility)) return false;
  }
  return true;
}
function getInlineAuthRoot() {
  const inlineAuth = document.querySelector("#inline_auth");
  const authCard = inlineAuth?.querySelector(".inline-auth-card");
  return inlineAuth && authCard && isElementVisible(authCard) && !inlineAuth.closest("#job_piper_alerts_widget, #refer-widget, .refer-widget, #refer-widget-form") ? inlineAuth : null;
}
export function hasInlineAuthUI() {
  return getInlineAuthRoot() !== null;
}
function hasVisibleOtpInput(root) {
  return Array.from(root.querySelectorAll('input[autocomplete="one-time-code"], input[name*="otp" i], input[name*="verification_code" i]')).some(isElementVisible);
}
function getInlineAuthEmailInput(root) {
  if (root !== getInlineAuthRoot() || hasVisibleOtpInput(root)) return null;
  const emailScreen = root.querySelector(".screen-email-entry");
  if (!emailScreen || !isElementVisible(emailScreen)) return null;
  const emailInputs = Array.from(emailScreen.querySelectorAll('input[type="email"]')).filter(input => isElementVisible(input) && !input.disabled && !input.readOnly && input.getAttribute("aria-disabled") !== "true" && input.getAttribute("aria-readonly") !== "true");
  return emailInputs.length === 1 ? emailInputs[0] : null;
}
export function getInlineAuthEmailContinueButton() {
  const root = getInlineAuthRoot();
  if (!root) return null;
  const emailInput = getInlineAuthEmailInput(root);
  if (!emailInput?.value.trim() || !emailInput.validity.valid) return null;
  const continueButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('.inline-auth-card__cta-slot button.inline-auth-card__cta-btn[type="button"]')).filter(button => isElementVisible(button) && !button.disabled && button.getAttribute("aria-disabled") !== "true" && button.getAttribute("aria-busy") !== "true" && !button.classList.contains("inline-auth-card__cta-btn--inactive") && button.textContent?.trim().toLowerCase() === "continue");
  return continueButtons.length === 1 ? continueButtons[0] : null;
}
export async function prepareInlineAuthEmail() {
  checkpoint();
  const root = getInlineAuthRoot();
  if (!root || hasVisibleOtpInput(root)) return;
  const identityChoice = root.querySelector(".identity-choice");
  if (!identityChoice || !isElementVisible(identityChoice) || Array.from(root.querySelectorAll(".screen-email-entry, .screen-phone-entry")).some(isElementVisible)) return;
  const emailOptionButton = identityChoice.querySelector<HTMLButtonElement>('button.identity-choice__option[type="button"][aria-label="Continue with email"]');
  if (emailOptionButton && !emailOptionButton.disabled && emailOptionButton.getAttribute("aria-disabled") !== "true" && isElementVisible(emailOptionButton)) {
    checkpoint();
    emailOptionButton.click();
    for (let attempt = 0; attempt < 50; attempt++) {
      checkpoint();
      if (root !== getInlineAuthRoot() || getInlineAuthEmailInput(root) || hasVisibleOtpInput(root)) return;
      const phoneScreen = root.querySelector(".screen-phone-entry");
      if (phoneScreen && isElementVisible(phoneScreen)) return;
      await delay(100);
    }
  }
}
function getVerifiedApplicantScreen(root) {
  if (hasVisibleOtpInput(root)) return null;
  const applicantScreen = root.querySelector(".inline-auth-card .screen-new-applicant");
  const verifiedStrip = applicantScreen?.querySelector(".screen-new-applicant__verified-strip");
  return applicantScreen && verifiedStrip && /^email verified\b/i.test(verifiedStrip.textContent?.trim() || "") && isElementVisible(verifiedStrip) ? applicantScreen : null;
}
function buildInlineApplicantRules(applicantScreen) {
  const rules = [];
  for (const control of applicantScreen.querySelectorAll("input[aria-label], .w-select[aria-label]")) {
    let rule;
    const ariaLabel = control.getAttribute("aria-label") || "";
    const isRequired = INLINE_APPLICANT_FIELD_REQUIRED.get(ariaLabel);
    if (isRequired !== undefined && isElementVisible(control)) {
      if (control instanceof HTMLInputElement) {
        if (control.disabled || control.readOnly || !["text", "tel"].includes(control.type)) continue;
        const isPhoneRequired = ariaLabel === "Phone number" && !!control.closest(".screen-new-applicant__phone-row")?.previousElementSibling?.querySelector(".screen-new-applicant__required-mark");
        rule = {
          type: FIELD_TYPE.TEXT,
          label: ariaLabel,
          required: isRequired || isPhoneRequired,
          $input: control,
          $label: control
        };
      } else {
        const trigger = control.querySelector('[aria-haspopup="listbox"][aria-owns]');
        if (!trigger || !["Country", "State / Province"].includes(ariaLabel)) continue;
        rule = {
          type: FIELD_TYPE.SEARCH,
          label: ariaLabel,
          required: isRequired,
          $input: trigger,
          $label: control
        };
      }
      inlineApplicantRuleScreens.set(rule, applicantScreen);
      rules.push(rule);
    }
  }
  return rules;
}
export function getInlineAuthRules() {
  const root = getInlineAuthRoot();
  if (!root) return null;
  const applicantScreen = getVerifiedApplicantScreen(root);
  if (applicantScreen) return buildInlineApplicantRules(applicantScreen);
  const emailInput = getInlineAuthEmailInput(root);
  if (!emailInput) return [];
  const fieldWrapper = emailInput.closest(".screen-email-entry__field");
  const fieldLabel = fieldWrapper?.querySelector(".screen-email-entry__field-label");
  const label = (emailInput.getAttribute("aria-label") || fieldLabel?.textContent || "").trim().replace(/[*:]+\s*$/, "").trim();
  if (!label) return [];
  const rule = {
    type: FIELD_TYPE.TEXT,
    label,
    required: emailInput.required || emailInput.getAttribute("aria-required") === "true" || !!fieldLabel?.querySelector(".screen-email-entry__required-mark") || !!fieldLabel?.textContent?.includes("*"),
    $input: emailInput,
    $label: fieldLabel || emailInput
  };
  inlineAuthEmailRuleStates.set(rule, {
    root,
    input: emailInput,
    value: emailInput.value
  });
  return [rule];
}
export function isInlineAuthEmailRule(rule) {
  return inlineAuthEmailRuleStates.has(rule);
}
export function isInlineApplicantRule(rule) {
  return inlineApplicantRuleScreens.has(rule);
}
function isInlineApplicantRuleCurrent(rule) {
  const root = getInlineAuthRoot();
  return !!root && inlineApplicantRuleScreens.get(rule) === getVerifiedApplicantScreen(root) && "$input" in rule && rule.$input instanceof HTMLElement && isElementVisible(rule.$input);
}
export function fillInlineApplicantText(rule, text) {
  checkpoint();
  const input = rule.$input;
  const isInputEditable = () => isInlineApplicantRuleCurrent(rule) && input instanceof HTMLInputElement && !input.disabled && !input.readOnly;
  return !!(text.trim() && isInputEditable() && input instanceof HTMLInputElement) && (input.focus(), !!isInputEditable() && (input.value = text, input.dispatchEvent(new Event("input", {
    bubbles: true
  })), input.dispatchEvent(new Event("change", {
    bubbles: true
  })), input.blur(), isInputEditable() && input.value === text && input.validity.valid));
}
function normalizeChoiceText(text) {
  return text.replace(/^[\u{1F1E6}-\u{1F1FF}]{2}\s*/u, "").trim().replace(/\s+/g, " ").toLowerCase();
}
function getSelectedChoiceText(select) {
  return select.querySelector('input[type="hidden"]')?.value && select.querySelector(".w-select__selection")?.textContent?.trim() || "";
}
export function readInlineApplicantChoice(rule) {
  return isInlineApplicantRuleCurrent(rule) ? getSelectedChoiceText(rule.$label) : "";
}
export async function fillInlineApplicantChoice(rule, answer, countryAnswer) {
  const toAnswerText = value => String((Array.isArray(value) ? value[0] : value) ?? "");
  const targetText = normalizeChoiceText(toAnswerText(answer));
  const select = rule.$label;
  const trigger = rule.$input;
  if (!targetText || !isInlineApplicantRuleCurrent(rule)) return false;
  if (rule.label === "State / Province") {
    const countrySelect = inlineApplicantRuleScreens.get(rule)?.querySelector('.w-select[aria-label="Country"]');
    if (!countrySelect || !toAnswerText(countryAnswer).trim() || normalizeChoiceText(getSelectedChoiceText(countrySelect)) !== normalizeChoiceText(toAnswerText(countryAnswer))) return false;
  }
  if (normalizeChoiceText(getSelectedChoiceText(select)) === targetText) return true;
  for (let waitAttempt = 0; waitAttempt < 15; waitAttempt++) {
    checkpoint();
    if (!isInlineApplicantRuleCurrent(rule)) return false;
    if (!select.matches(".w-select--disabled, .w-select--readonly")) break;
    await delay(100);
  }
  if (select.matches(".w-select--disabled, .w-select--readonly")) return false;
  const listboxId = trigger.getAttribute("aria-owns");
  if (!listboxId) return false;
  if (trigger.getAttribute("aria-expanded") !== "true") trigger.click();
  try {
    for (let attempt = 0; attempt < 15 && (checkpoint(), isInlineApplicantRuleCurrent(rule)); attempt++) {
      const listbox = document.getElementById(listboxId) || document.getElementById(`${listboxId}_item-1`)?.closest('[role="listbox"]');
      const matchingOptions = Array.from(listbox?.querySelectorAll('[role="option"][tabindex]') || []).filter(option => isElementVisible(option) && normalizeChoiceText(option.textContent || "") === targetText);
      if (matchingOptions.length > 1) break;
      if (matchingOptions.length === 1) {
        (matchingOptions[0] as HTMLElement).click();
        await delay(100);
        return isInlineApplicantRuleCurrent(rule) && normalizeChoiceText(getSelectedChoiceText(select)) === targetText;
      }
      await delay(100);
    }
    return false;
  } finally {
    if (isInlineApplicantRuleCurrent(rule) && trigger.getAttribute("aria-expanded") === "true") trigger.click();
  }
}
export function fillInlineAuthEmail(rule, email) {
  checkpoint();
  const ruleState = inlineAuthEmailRuleStates.get(rule);
  if (!ruleState || !email?.trim()) return false;
  const {
    root,
    input
  } = ruleState;
  const isStateCurrent = () => root === getInlineAuthRoot() && getInlineAuthEmailInput(root) === input && input.value === ruleState.value;
  if (!isStateCurrent()) return false;
  if (input.value) return input.value === email;
  input.focus();
  if (!isStateCurrent()) return false;
  const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  return !!valueSetter && (valueSetter.call(input, email), input.dispatchEvent(new Event("input", {
    bubbles: true
  })), input.dispatchEvent(new Event("change", {
    bubbles: true
  })), input.blur(), getInlineAuthEmailInput(root) === input && input.value === email);
}
