import { getOrderedNodes } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { TEXT_LIKE_INPUT_TYPES } from "../../constants/sites/icims";
import { MONTH_NUMBERS } from "../../constants/sites/shared";
export function normalizeIcimsWhitespace(text) {
  return (text ?? "").replace(/\s+/g, " ").trim();
}
export function getIcimsAddressRuleDiagnostics(rules) {
  let sectionCount = 0;
  let childCount = 0;
  let standaloneRuleCount = 0;
  for (const rule of rules) {
    if (/Address/i.test(String(rule.$input?.id ?? ""))) standaloneRuleCount += 1;
    if (/^addresses?\b/i.test(normalizeIcimsWhitespace(rule.label)) && Array.isArray(rule.children)) {
      sectionCount += 1;
      childCount += rule.children.length;
    }
  }
  return {
    sectionCount,
    childCount,
    standaloneRuleCount
  };
}
export function isIcimsAddressTypeRule(rule) {
  return ["type", "address type"].includes(normalizeIcimsRuleLabel(rule.label).toLowerCase()) && [rule.$input?.id, rule.$input?.name].some(identifier => /(?:^|[._-])addresstype(?:$|[._-])/i.test(String(identifier ?? "")));
}
export function normalizeIcimsAddressTypeLabel(label, input) {
  const normalizedLabel = normalizeIcimsRuleLabel(label).toLowerCase();
  const isAddressTypeField = [input.id, input.name].some(identifier => /(?:^|_)PersonProfileFields\.AddressType$/i.test(String(identifier ?? "")));
  return isAddressTypeField && ["type", "address type"].includes(normalizedLabel) ? "Address Type" : label;
}
export function getIcimsRegularRulesForFill(rules) {
  return rules.filter(rule => {
    if (!isIcimsAddressTypeRule(rule)) return true;
    if (normalizeIcimsRuleLabel(rule.label).toLowerCase() !== "address type") return false;
    const input = rule.$input;
    if (typeof input?.value !== "string") return false;
    const value = normalizeIcimsWhitespace(input.value);
    if (!value) return true;
    const selectedOption = input.selectedOptions?.[0] ?? input.options?.[input.selectedIndex];
    return selectedOption ? isIcimsPlaceholderSelectOptionText(selectedOption.text) : value === "0" || value === "-1";
  });
}
export function getIcimsPreservedAddressTypeRules(rules) {
  return rules.filter(rule => {
    if (normalizeIcimsRuleLabel(rule.label).toLowerCase() !== "address type" || !isIcimsAddressTypeRule(rule)) return false;
    const select = rule.$input;
    if (select?.tagName !== "SELECT" || select.isConnected !== true || select.disabled || select.matches?.(":disabled") === true || select.getAttribute?.("aria-disabled") === "true" || select.getAttribute?.("aria-invalid") === "true" || select.validity?.valid !== true || !isVisibleIcimsElement(select)) return false;
    const selectedOptions = Array.from(select.selectedOptions ?? []);
    if (selectedOptions.length !== 1) return false;
    const selectedOption = selectedOptions[0];
    return !!normalizeIcimsWhitespace(select.value) && selectedOption.value === select.value && Array.from(select.options ?? []).includes(selectedOption) && selectedOption.selected && !selectedOption.disabled && !selectedOption.parentElement?.matches?.("optgroup:disabled") && !isIcimsPlaceholderSelectOptionText(selectedOption.text);
  });
}
export function syncIcimsPreservedAddressTypeProgress(rules, progress) {
  for (const rule of rules.filter(isIcimsAddressTypeRule)) {
    const selectedOption = rule.$input?.selectedOptions?.[0];
    const isFilled = !!(selectedOption?.value && !isIcimsPlaceholderSelectOptionText(selectedOption.text));
    console.info(`[IcimsSelectDebug] ${JSON.stringify({
      stage: "preserved-address-type",
      hasSelectedOption: !!selectedOption,
      filled: isFilled
    })}`);
    if (isFilled) progress.updateFilledProgress(rule.label);else progress.updateMissedProgress(rule.label);
  }
}
function isStateProvinceSelect(select) {
  const descriptor = [select.getAttribute("data-label"), select.getAttribute("aria-label"), select.name, select.id].map(normalizeIcimsWhitespace).join(" ");
  return /(?:^|[.\s_\-/])(state(?:[.\s_\-/]*province)?|province)(?:$|[.\s_\-/])/i.test(descriptor);
}
function getStateProvinceSelects() {
  return Array.from(document.querySelectorAll("select")).filter(select => isStateProvinceSelect(select));
}
function hasStateProvinceOptions() {
  return getStateProvinceSelects().some(select => !select.disabled && Array.from(select.options).some(option => !isIcimsPlaceholderSelectOptionText(option.text) && normalizeIcimsWhitespace(option.text) !== "No Results"));
}
export function getIcimsStateProvinceOptionsSignature() {
  const selects = getStateProvinceSelects();
  return selects.length === 0 ? null : selects.map(select => {
    const optionEntries = Array.from(select.options).map(option => [normalizeIcimsWhitespace(option.text), option.value].join("="));
    return [select.id || select.name, select.disabled ? "disabled" : "enabled", ...optionEntries].join("|");
  }).join("||");
}
export async function waitForIcimsStateProvinceOptionsRefresh(previousSignature, {
  timeoutMs = 8000,
  intervalMs = 100,
  stableIterations = 3
} = {}) {
  if (previousSignature === null) return false;
  const deadline = Date.now() + timeoutMs;
  let lastSignature = previousSignature;
  let hasChanged = false;
  let stableCount = 0;
  while (Date.now() < deadline) {
    const currentSignature = getIcimsStateProvinceOptionsSignature();
    if (currentSignature !== null && currentSignature !== previousSignature) hasChanged = true;
    if (hasChanged && currentSignature !== null && hasStateProvinceOptions() && (currentSignature === lastSignature ? stableCount += 1 : stableCount = 0, stableCount >= stableIterations)) return true;
    lastSignature = currentSignature ?? "";
    await delay(intervalMs);
  }
  return false;
}
export function normalizeIcimsRuleLabel(label) {
  return normalizeIcimsWhitespace((label ?? "").replace(/^\s*(?:error\s*[:\uff1a]\s*)+/i, "") // \uff1a = full-width :
  .replace(/\s*\*\s*/g, " ").replace(/[:\uff1a]\s*$/,
  // \uff1a = full-width :
  ""));
}
export function isIcimsTextLikeInputType(inputType) {
  return TEXT_LIKE_INPUT_TYPES.has((inputType ?? "text").trim().toLowerCase());
}
function toBoolean(value) {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "true" || normalized === "yes" || normalized === "y" || normalized === "1";
  }
  return false;
}
function isCurrentRecord(record) {
  return "isCurrent" in record && toBoolean(record.isCurrent);
}
function normalizeChoiceText(text) {
  return normalizeIcimsWhitespace(text).toLowerCase().replace(/[\u2019']/g, "'");
}
export function isExactIcimsChoiceMatch(choiceText, candidates) {
  const normalizedChoice = normalizeChoiceText(choiceText);
  return !!normalizedChoice && candidates.some(candidate => normalizeChoiceText(candidate) === normalizedChoice);
}
export function padDatePart(part) {
  return /^\d{1}$/.test(part) ? `0${part}` : part;
}
export function getMonthNumber(month) {
  const normalizedMonth = normalizeIcimsWhitespace(month);
  return /^\d{1,2}$/.test(normalizedMonth) ? normalizedMonth.padStart(2, "0") : MONTH_NUMBERS[normalizedMonth.slice(0, 3).toLowerCase()] ?? "";
}
export function isVisibleIcimsElement(element) {
  if (!element || element.classList.contains("iCIMS_NoDisplay")) return false;
  const htmlElement = element;
  return typeof htmlElement.checkVisibility === "function" ? htmlElement.checkVisibility() ?? false : element.offsetParent !== null;
}
export function getIcimsDateControls(container) {
  const visibleControls = Array.from(container.querySelectorAll('select, input:not([type="hidden"])')).filter(control => !control.closest('[hidden], [inert], [aria-hidden="true"], .iCIMS_NoDisplay') && isVisibleIcimsElement(control));
  const selects = visibleControls.filter(control => control.tagName === "SELECT");
  const textInputs = visibleControls.filter(control => control.tagName === "INPUT" && ["text", "number"].includes(control.type));
  return textInputs.length !== 1 || selects.length > 2 ? null : {
    monthSelect: selects[0] ?? null,
    daySelect: selects[1] ?? null,
    yearInput: textInputs[0]
  };
}
export function triggerEvents(element, eventNames) {
  eventNames.forEach(eventName => {
    let event;
    event = ["mousedown", "mouseup", "click"].includes(eventName) ? new MouseEvent(eventName, {
      bubbles: true,
      cancelable: true
    }) : ["keydown", "keyup", "keypress"].includes(eventName) ? new KeyboardEvent(eventName, {
      bubbles: true,
      cancelable: true,
      keyCode: 13
    }) : new Event(eventName, {
      bubbles: true,
      cancelable: true
    });
    element.dispatchEvent(event);
  });
}
export async function clickAddItemButton(container, xpath, count) {
  if (!(count <= 0)) {
    for (let i = 0; i < count; i++) {
      const buttons = getOrderedNodes(xpath, container);
      if (buttons.length > 0) {
        buttons[buttons.length - 1].click();
        await delay(500);
      }
    }
    await delay(500);
  }
}
export function buildIcimsRepeatableSectionOptions(rules) {
  return rules.map(rule => ({
    type: rule.type,
    label: rule.label,
    options: rule.options || []
  }));
}
export function extractIcimsSelectOptions(select, {
  fallbackOptions = [],
  includeBlank = false
} = {}) {
  const optionTexts = Array.from(select.options).map(option => normalizeIcimsWhitespace(option.text)).filter(optionText => !(!optionText || !includeBlank && isIcimsPlaceholderSelectOptionText(optionText)));
  return optionTexts.length > 0 ? optionTexts : fallbackOptions;
}
export function isIcimsPlaceholderSelectOptionText(text) {
  const normalized = normalizeIcimsWhitespace(text).replace(/^[\u2014-]+\s*|\s*[\u2014-]+$/g, "").toLowerCase();
  return !normalized || normalized === "select" || normalized === "select one" || normalized === "make a selection" || normalized.startsWith("make a selection ") || normalized === "please select" || normalized.startsWith("please select ");
}
export function buildIcimsSectionOptionSummary(rules, {
  includeDescription = false,
  forceOptionsArray = false
} = {}) {
  return rules.map(rule => {
    const ruleWithOptions = rule;
    const summary: Record<string, any> = {
      label: rule.label,
      type: rule.type
    };
    if (ruleWithOptions.options || forceOptionsArray) summary.options = ruleWithOptions.options || [];
    if (includeDescription && ruleWithOptions.description) summary.description = ruleWithOptions.description;
    return summary;
  });
}
export function filterIcimsOptionalEndDateRecord(rule, record, {
  legacyMatchLabels = [],
  recordKeys
}) {
  if (rule.required) return record;
  const ruleLabel = normalizeIcimsRuleLabel(rule.label).toLowerCase();
  const legacyLabels = new Set(legacyMatchLabels.map(label => normalizeIcimsRuleLabel(label).toLowerCase()));
  const recordKeyLabels = new Set(recordKeys.map(key => normalizeIcimsRuleLabel(key).toLowerCase()));
  if (!legacyLabels.has(ruleLabel) && !recordKeyLabels.has(ruleLabel) || !isCurrentRecord(record)) return record;
  const filteredRecord = {
    ...record
  };
  for (const key of recordKeys) delete filteredRecord[key];
  return filteredRecord;
}
