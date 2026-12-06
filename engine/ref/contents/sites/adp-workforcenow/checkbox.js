var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getAdpPersonalCheckboxState",
    () => getAdpPersonalCheckboxState
  ),
  parcelHelpers.export(
    exports,
    "fillAdpWorkforceNowCheckbox",
    () => fillAdpWorkforceNowCheckbox
  );
var _choiceMatch = require("~contents/methods/choice-match"),
  _dom = require("~contents/methods/dom"),
  _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _checkboxSelectors = require("./checkbox-selectors");
let checkboxResolverByRule = new WeakMap;
function getPersonalCheckboxResolver(rule) {
  if (rule.type !== _enums.FIELD_TYPE.CHECKBOX) return;
  let cachedResolver = checkboxResolverByRule.get(rule);
  if (cachedResolver) return cachedResolver;
  let checkboxes = rule.$checkboxs,
    checkbox = checkboxes?.length === 1 ? checkboxes[0] : undefined;
  if (!(checkbox instanceof HTMLInputElement)) return;
  let preferredNameSelector = (0, _checkboxSelectors.PREFERRED_NAME_CHECKBOX_SELECTORS).find(selector => checkbox.matches(selector)),
    smsConsentSelector = (0, _checkboxSelectors.SMS_CONSENT_CHECKBOX_SELECTORS).find(selector => checkbox.matches(selector)),
    matchedSelector = preferredNameSelector || smsConsentSelector,
    isSmsConsentFallback = !matchedSelector && (0, _checkboxSelectors.isAdpSmsConsentFallback)(checkbox);
  if (!matchedSelector && !isSmsConsentFallback) return;
  let lookupSelector = checkbox.isConnected
      ? matchedSelector
      : (preferredNameSelector
        ? _checkboxSelectors.PREFERRED_NAME_CHECKBOX_SELECTORS
        : _checkboxSelectors.SMS_CONSENT_CHECKBOX_SELECTORS)[0],
    { name: checkboxName, value: checkboxValue, form: checkboxForm, ownerDocument: ownerDoc } = checkbox,
    options = rule.options;
  if (options?.length !== 1 || "string" != typeof options[0]) return () => undefined;
  let optionLabel = options[0],
    resolveCheckbox = () => {
      let currentCheckbox;
      if (isSmsConsentFallback) currentCheckbox = (0, _checkboxSelectors.findAdpSmsConsentFallback)(ownerDoc);
      else if (lookupSelector) {
        let matches = ownerDoc.querySelectorAll(lookupSelector);
        1 === matches.length && (currentCheckbox = matches[0])
      }
      if (!currentCheckbox?.isConnected
        || currentCheckbox.name !== checkboxName
        || currentCheckbox.value !== checkboxValue
        || currentCheckbox.form !== checkboxForm && (!checkboxForm?.id || currentCheckbox.form?.id !== checkboxForm.id))
        return;
      let checkboxWrapper = currentCheckbox.closest(".vdl-checkbox"),
        row = currentCheckbox.closest(".flex.flex-row, [class*='flex-row']"),
        caption = preferredNameSelector
          ? row?.querySelector("span")?.textContent?.trim()
            || currentCheckbox.getAttribute("aria-label")
            || checkboxWrapper?.getAttribute("aria-label")
          : (0, _checkboxSelectors.getAdpSmsConsentCaption)(currentCheckbox);
      return (0, _choiceMatch.isExactChoiceMatch)(caption, optionLabel) ? currentCheckbox : undefined
    };
  return checkboxResolverByRule.set(rule, resolveCheckbox),
    resolveCheckbox
}
function isCheckboxInteractive(checkbox) {
  for (let ancestor = checkbox; ancestor; ancestor = ancestor.parentElement)
    if (ancestor.hasAttribute("inert") || "true" === ancestor.getAttribute("aria-disabled")) return false;
  return checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled")
}
function isCheckboxValid(checkbox) {
  return isCheckboxInteractive(checkbox) && checkbox.validity.valid && "true" !== checkbox.getAttribute("aria-invalid")
}
function getAdpPersonalCheckboxState(rule) {
  let resolveCheckbox = getPersonalCheckboxResolver(rule);
  if (!resolveCheckbox) return;
  let checkbox = resolveCheckbox();
  return !!checkbox && isCheckboxValid(checkbox) && checkbox.checked
}
async function fillAdpWorkforceNowCheckbox(rule, answer) {
  let resolveCheckbox = getPersonalCheckboxResolver(rule);
  if (!resolveCheckbox) return (0, _dom.fillCheckBoxesField)(rule, answer);
  let checkbox = resolveCheckbox();
  if (!checkbox || !isCheckboxInteractive(checkbox)) return false;
  let answers = Array.isArray(answer) ? answer : [answer];
  if (!answers.length) return false;
  let desiredStates = new Set;
  for (let answerItem of answers) {
    let normalizedAnswer = (0, _choiceMatch.normalizeChoiceText)(answerItem);
    if ((0, _choiceMatch.isExactChoiceMatch)(rule.options[0], answerItem)
      || "true" === normalizedAnswer
      || "yes" === normalizedAnswer) desiredStates.add(true);
    else {
      if ("false" !== normalizedAnswer && "no" !== normalizedAnswer) return false;
      desiredStates.add(false)
    }
  }
  if (1 !== desiredStates.size) return false;
  let shouldCheck = desiredStates.has(true),
    isFilled = await (0, _dom.fillCheckBoxesField)({ ...rule, $checkboxs: [checkbox] }, String(shouldCheck));
  await (0, _delay.delay)(0);
  let refreshedCheckbox = resolveCheckbox();
  return (isFilled || !checkbox.isConnected)
    && !!refreshedCheckbox
    && isCheckboxValid(refreshedCheckbox)
    && refreshedCheckbox.checked === shouldCheck
}
