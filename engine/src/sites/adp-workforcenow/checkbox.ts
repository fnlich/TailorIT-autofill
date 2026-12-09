import { isExactChoiceMatch, normalizeChoiceText } from "../../fill/methods/choice-match";
import { fillCheckBoxesField } from "../../fill/methods/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { PREFERRED_NAME_CHECKBOX_SELECTORS, SMS_CONSENT_CHECKBOX_SELECTORS, isAdpSmsConsentFallback, findAdpSmsConsentFallback, getAdpSmsConsentCaption } from "./checkbox-selectors";
const checkboxResolverByRule = new WeakMap();
function getPersonalCheckboxResolver(rule) {
  if (rule.type !== FIELD_TYPE.CHECKBOX) return;
  const cachedResolver = checkboxResolverByRule.get(rule);
  if (cachedResolver) return cachedResolver;
  const checkboxes = rule.$checkboxs;
  const checkbox = checkboxes?.length === 1 ? checkboxes[0] : undefined;
  if (!(checkbox instanceof HTMLInputElement)) return;
  const preferredNameSelector = PREFERRED_NAME_CHECKBOX_SELECTORS.find(selector => checkbox.matches(selector));
  const smsConsentSelector = SMS_CONSENT_CHECKBOX_SELECTORS.find(selector => checkbox.matches(selector));
  const matchedSelector = preferredNameSelector || smsConsentSelector;
  const isSmsConsentFallback = !matchedSelector && isAdpSmsConsentFallback(checkbox);
  if (!matchedSelector && !isSmsConsentFallback) return;
  const lookupSelector = checkbox.isConnected ? matchedSelector : (preferredNameSelector ? PREFERRED_NAME_CHECKBOX_SELECTORS : SMS_CONSENT_CHECKBOX_SELECTORS)[0];
  const {
    name: checkboxName,
    value: checkboxValue,
    form: checkboxForm,
    ownerDocument: ownerDoc
  } = checkbox;
  const options = rule.options;
  if (options?.length !== 1 || typeof options[0] !== "string") return () => undefined;
  const optionLabel = options[0];
  const resolveCheckbox = () => {
    let currentCheckbox;
    if (isSmsConsentFallback) currentCheckbox = findAdpSmsConsentFallback(ownerDoc);else if (lookupSelector) {
      const matches = ownerDoc.querySelectorAll(lookupSelector);
      if (matches.length === 1) currentCheckbox = matches[0];
    }
    if (!currentCheckbox?.isConnected || currentCheckbox.name !== checkboxName || currentCheckbox.value !== checkboxValue || currentCheckbox.form !== checkboxForm && (!checkboxForm?.id || currentCheckbox.form?.id !== checkboxForm.id)) return;
    const checkboxWrapper = currentCheckbox.closest(".vdl-checkbox");
    const row = currentCheckbox.closest(".flex.flex-row, [class*='flex-row']");
    const caption = preferredNameSelector ? row?.querySelector("span")?.textContent?.trim() || currentCheckbox.getAttribute("aria-label") || checkboxWrapper?.getAttribute("aria-label") : getAdpSmsConsentCaption(currentCheckbox);
    return isExactChoiceMatch(caption, optionLabel) ? currentCheckbox : undefined;
  };
  checkboxResolverByRule.set(rule, resolveCheckbox);
  return resolveCheckbox;
}
function isCheckboxInteractive(checkbox) {
  for (let ancestor = checkbox; ancestor; ancestor = ancestor.parentElement) if (ancestor.hasAttribute("inert") || ancestor.getAttribute("aria-disabled") === "true") return false;
  return checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled");
}
function isCheckboxValid(checkbox) {
  return isCheckboxInteractive(checkbox) && checkbox.validity.valid && checkbox.getAttribute("aria-invalid") !== "true";
}
export function getAdpPersonalCheckboxState(rule) {
  const resolveCheckbox = getPersonalCheckboxResolver(rule);
  if (!resolveCheckbox) return;
  const checkbox = resolveCheckbox();
  return !!checkbox && isCheckboxValid(checkbox) && checkbox.checked;
}
export async function fillAdpWorkforceNowCheckbox(rule, answer) {
  const resolveCheckbox = getPersonalCheckboxResolver(rule);
  if (!resolveCheckbox) return fillCheckBoxesField(rule, answer);
  const checkbox = resolveCheckbox();
  if (!checkbox || !isCheckboxInteractive(checkbox)) return false;
  const answers = Array.isArray(answer) ? answer : [answer];
  if (!answers.length) return false;
  const desiredStates = new Set();
  for (const answerItem of answers) {
    const normalizedAnswer = normalizeChoiceText(answerItem);
    if (isExactChoiceMatch(rule.options[0], answerItem) || normalizedAnswer === "true" || normalizedAnswer === "yes") desiredStates.add(true);else {
      if (normalizedAnswer !== "false" && normalizedAnswer !== "no") return false;
      desiredStates.add(false);
    }
  }
  if (desiredStates.size !== 1) return false;
  const shouldCheck = desiredStates.has(true);
  const isFilled = await fillCheckBoxesField({
    ...rule,
    $checkboxs: [checkbox]
  }, String(shouldCheck));
  await delay(0);
  const refreshedCheckbox = resolveCheckbox();
  return (isFilled || !checkbox.isConnected) && !!refreshedCheckbox && isCheckboxValid(refreshedCheckbox) && refreshedCheckbox.checked === shouldCheck;
}
