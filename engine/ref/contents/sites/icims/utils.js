var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeIcimsWhitespace", () => normalizeIcimsWhitespace),
  parcelHelpers.export(
    exports,
    "getIcimsAddressRuleDiagnostics",
    () => getIcimsAddressRuleDiagnostics
  ),
  parcelHelpers.export(exports, "isIcimsAddressTypeRule", () => isIcimsAddressTypeRule),
  parcelHelpers.export(
    exports,
    "normalizeIcimsAddressTypeLabel",
    () => normalizeIcimsAddressTypeLabel
  ),
  parcelHelpers.export(
    exports,
    "getIcimsRegularRulesForFill",
    () => getIcimsRegularRulesForFill
  ),
  parcelHelpers.export(
    exports,
    "getIcimsPreservedAddressTypeRules",
    () => getIcimsPreservedAddressTypeRules
  ),
  parcelHelpers.export(
    exports,
    "syncIcimsPreservedAddressTypeProgress",
    () => syncIcimsPreservedAddressTypeProgress
  ),
  parcelHelpers.export(
    exports,
    "getIcimsStateProvinceOptionsSignature",
    () => getIcimsStateProvinceOptionsSignature
  ),
  parcelHelpers.export(
    exports,
    "waitForIcimsStateProvinceOptionsRefresh",
    () => waitForIcimsStateProvinceOptionsRefresh
  ),
  parcelHelpers.export(exports, "normalizeIcimsRuleLabel", () => normalizeIcimsRuleLabel),
  parcelHelpers.export(exports, "isIcimsTextLikeInputType", () => isIcimsTextLikeInputType),
  parcelHelpers.export(exports, "isExactIcimsChoiceMatch", () => isExactIcimsChoiceMatch),
  parcelHelpers.export(exports, "padDatePart", () => padDatePart),
  parcelHelpers.export(exports, "getMonthNumber", () => getMonthNumber),
  parcelHelpers.export(exports, "isVisibleIcimsElement", () => isVisibleIcimsElement),
  parcelHelpers.export(exports, "getIcimsDateControls", () => getIcimsDateControls),
  parcelHelpers.export(exports, "triggerEvents", () => triggerEvents),
  parcelHelpers.export(exports, "clickAddItemButton", () => clickAddItemButton),
  parcelHelpers.export(
    exports,
    "buildIcimsRepeatableSectionOptions",
    () => buildIcimsRepeatableSectionOptions
  ),
  parcelHelpers.export(exports, "extractIcimsSelectOptions", () => extractIcimsSelectOptions),
  parcelHelpers.export(
    exports,
    "isIcimsPlaceholderSelectOptionText",
    () => isIcimsPlaceholderSelectOptionText
  ),
  parcelHelpers.export(
    exports,
    "buildIcimsSectionOptionSummary",
    () => buildIcimsSectionOptionSummary
  ),
  parcelHelpers.export(
    exports,
    "filterIcimsOptionalEndDateRecord",
    () => filterIcimsOptionalEndDateRecord
  );
var _xpath = require("~core/xpath"),
  _delay = require("~utils/delay");
function normalizeIcimsWhitespace(text) {
  return (text ?? "").replace(/\s+/g, " ").trim()
}
function getIcimsAddressRuleDiagnostics(rules) {
  let sectionCount = 0, childCount = 0, standaloneRuleCount = 0;
  for (let rule of rules)
    /Address/i.test(String(rule.$input?.id ?? "")) && (standaloneRuleCount += 1),
      /^addresses?\b/i.test(normalizeIcimsWhitespace(rule.label))
        && Array.isArray(rule.children)
        && (sectionCount += 1, childCount += rule.children.length);
  return {
    sectionCount: sectionCount,
    childCount: childCount,
    standaloneRuleCount: standaloneRuleCount
  }
}
function isIcimsAddressTypeRule(rule) {
  return ["type", "address type"].includes(normalizeIcimsRuleLabel(rule.label).toLowerCase())
    && [rule.$input?.id, rule.$input?.name].some(identifier => /(?:^|[._-])addresstype(?:$|[._-])/i.test(String(identifier ?? "")))
}
function normalizeIcimsAddressTypeLabel(label, input) {
  let normalizedLabel = normalizeIcimsRuleLabel(label).toLowerCase(),
    isAddressTypeField = [input.id, input.name].some(identifier => /(?:^|_)PersonProfileFields\.AddressType$/i.test(String(identifier ?? "")));
  return isAddressTypeField && ["type", "address type"].includes(normalizedLabel) ? "Address Type" : label
}
function getIcimsRegularRulesForFill(rules) {
  return rules.filter(rule => {
    if (!isIcimsAddressTypeRule(rule)) return true;
    if ("address type" !== normalizeIcimsRuleLabel(rule.label).toLowerCase()) return false;
    let input = rule.$input;
    if ("string" != typeof input?.value) return false;
    let value = normalizeIcimsWhitespace(input.value);
    if (!value) return true;
    let selectedOption = input.selectedOptions?.[0] ?? input.options?.[input.selectedIndex];
    return selectedOption ? isIcimsPlaceholderSelectOptionText(selectedOption.text) : "0" === value || "-1" === value
  })
}
function getIcimsPreservedAddressTypeRules(rules) {
  return rules.filter(rule => {
    if ("address type" !== normalizeIcimsRuleLabel(rule.label).toLowerCase() || !isIcimsAddressTypeRule(rule)) return false;
    let select = rule.$input;
    if (select?.tagName !== "SELECT"
      || true !== select.isConnected
      || select.disabled
      || select.matches?.(":disabled") === true
      || select.getAttribute?.("aria-disabled") === "true"
      || select.getAttribute?.("aria-invalid") === "true"
      || select.validity?.valid !== true
      || !isVisibleIcimsElement(select))
      return false;
    let selectedOptions = Array.from(select.selectedOptions ?? []);
    if (1 !== selectedOptions.length) return false;
    let selectedOption = selectedOptions[0];
    return !!normalizeIcimsWhitespace(select.value)
      && selectedOption.value === select.value
      && Array.from(select.options ?? []).includes(selectedOption)
      && selectedOption.selected
      && !selectedOption.disabled
      && !selectedOption.parentElement?.matches?.("optgroup:disabled")
      && !isIcimsPlaceholderSelectOptionText(selectedOption.text)
  })
}
function syncIcimsPreservedAddressTypeProgress(rules, progress) {
  for (let rule of rules.filter(isIcimsAddressTypeRule)) {
    let selectedOption = rule.$input?.selectedOptions?.[0],
      isFilled = !!(selectedOption?.value && !isIcimsPlaceholderSelectOptionText(selectedOption.text));
    console.info(`[IcimsSelectDebug] ${JSON.stringify({
      stage: "preserved-address-type",
      hasSelectedOption: !!selectedOption,
      filled: isFilled
    })}`),
      isFilled ? progress.updateFilledProgress(rule.label) : progress.updateMissedProgress(rule.label)
  }
}
function isStateProvinceSelect(select) {
  let descriptor = [select.getAttribute("data-label"), select.getAttribute("aria-label"), select.name, select.id].map(normalizeIcimsWhitespace)
    .join(" ");
  return /(?:^|[.\s_\-/])(state(?:[.\s_\-/]*province)?|province)(?:$|[.\s_\-/])/i.test(descriptor)
}
function getStateProvinceSelects() {
  return Array.from(document.querySelectorAll("select")).filter(select => isStateProvinceSelect(select))
}
function hasStateProvinceOptions() {
  return getStateProvinceSelects()
    .some(select => !select.disabled
      && Array.from(select.options)
        .some(option => !isIcimsPlaceholderSelectOptionText(option.text) && "No Results" !== normalizeIcimsWhitespace(option.text)))
}
function getIcimsStateProvinceOptionsSignature() {
  let selects = getStateProvinceSelects();
  return 0 === selects.length
    ? null
    : selects.map(select => {
        let optionEntries = Array.from(select.options)
          .map(option => [normalizeIcimsWhitespace(option.text), option.value].join("="));
        return [select.id || select.name, select.disabled ? "disabled" : "enabled", ...optionEntries].join("|")
      })
      .join("||")
}
async function waitForIcimsStateProvinceOptionsRefresh(previousSignature, { timeoutMs: timeoutMs = 8e3, intervalMs: intervalMs = 100, stableIterations: stableIterations = 3 } = {}) {
  if (null === previousSignature) return false;
  let deadline = Date.now() + timeoutMs,
    lastSignature = previousSignature,
    hasChanged = false,
    stableCount = 0;
  for (; Date.now() < deadline;) {
    let currentSignature = getIcimsStateProvinceOptionsSignature();
    if (null !== currentSignature && currentSignature !== previousSignature && (hasChanged = true),
      hasChanged
        && null !== currentSignature
        && hasStateProvinceOptions()
        && (currentSignature === lastSignature ? stableCount += 1 : stableCount = 0,
          stableCount >= stableIterations)) return true;
    lastSignature = currentSignature ?? "",
      await (0, _delay.delay)(intervalMs)
  }
  return false
}
function normalizeIcimsRuleLabel(label) {
  return normalizeIcimsWhitespace((label ?? "")
    .replace(/^\s*(?:error\s*[:\uff1a]\s*)+/i, "")  // \uff1a = full-width :
    .replace(/\s*\*\s*/g, " ")
    .replace(
      /[:\uff1a]\s*$/,  // \uff1a = full-width :
      ""
    ))
}
let TEXT_LIKE_INPUT_TYPES = new Set(["text", "number", "email", "tel", "url"]);
function isIcimsTextLikeInputType(inputType) {
  return TEXT_LIKE_INPUT_TYPES.has((inputType ?? "text").trim().toLowerCase())
}
function toBoolean(value) {
  if ("boolean" == typeof value) return value;
  if ("number" == typeof value) return 1 === value;
  if ("string" == typeof value) {
    let normalized = value.trim().toLowerCase();
    return "true" === normalized || "yes" === normalized || "y" === normalized || "1" === normalized
  }
  return false
}
function isCurrentRecord(record) {
  return "isCurrent" in record && toBoolean(record.isCurrent)
}
function normalizeChoiceText(text) {
  return normalizeIcimsWhitespace(text).toLowerCase().replace(/[\u2019']/g, "'")
}
function isExactIcimsChoiceMatch(choiceText, candidates) {
  let normalizedChoice = normalizeChoiceText(choiceText);
  return !!normalizedChoice && candidates.some(candidate => normalizeChoiceText(candidate) === normalizedChoice)
}
let MONTH_NUMBERS = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12"
};
function padDatePart(part) {
  return /^\d{1}$/.test(part) ? `0${part}` : part
}
function getMonthNumber(month) {
  let normalizedMonth = normalizeIcimsWhitespace(month);
  return /^\d{1,2}$/.test(normalizedMonth)
    ? normalizedMonth.padStart(2, "0")
    : MONTH_NUMBERS[normalizedMonth.slice(0, 3).toLowerCase()] ?? ""
}
function isVisibleIcimsElement(element) {
  if (!element || element.classList.contains("iCIMS_NoDisplay")) return false;
  let htmlElement = element;
  return "function" == typeof htmlElement.checkVisibility
    ? htmlElement.checkVisibility() ?? false
    : null !== element.offsetParent
}
function getIcimsDateControls(container) {
  let visibleControls = Array.from(container.querySelectorAll('select, input:not([type="hidden"])'))
      .filter(control => !control.closest('[hidden], [inert], [aria-hidden="true"], .iCIMS_NoDisplay') && isVisibleIcimsElement(control)),
    selects = visibleControls.filter(control => "SELECT" === control.tagName),
    textInputs = visibleControls.filter(control => "INPUT" === control.tagName && ["text", "number"].includes(control.type));
  return 1 !== textInputs.length || selects.length > 2
    ? null
    : {
      monthSelect: selects[0] ?? null,
      daySelect: selects[1] ?? null,
      yearInput: textInputs[0]
    }
}
function triggerEvents(element, eventNames) {
  eventNames.forEach(eventName => {
    let event;
    event = ["mousedown", "mouseup", "click"].includes(eventName)
      ? new MouseEvent(eventName, { bubbles: true, cancelable: true })
      : ["keydown", "keyup", "keypress"].includes(eventName)
        ? new KeyboardEvent(eventName, { bubbles: true, cancelable: true, keyCode: 13 })
        : new Event(eventName, { bubbles: true, cancelable: true }),
      element.dispatchEvent(event)
  })
}
async function clickAddItemButton(container, xpath, count) {
  if (!(count <= 0)) {
    for (let i = 0; i < count; i++) {
      let buttons = (0, _xpath.getOrderedNodes)(xpath, container);
      buttons.length > 0 && (buttons[buttons.length - 1].click(),
        await (0, _delay.delay)(500))
    }
    await (0, _delay.delay)(500)
  }
}
function buildIcimsRepeatableSectionOptions(rules) {
  return rules.map(rule => ({ type: rule.type, label: rule.label, options: rule.options || [] }))
}
function extractIcimsSelectOptions(select, { fallbackOptions: fallbackOptions = [], includeBlank: includeBlank = false } = {}) {
  let optionTexts = Array
    .from(select.options)
    .map(option => normalizeIcimsWhitespace(option.text))
    .filter(optionText => !(!optionText || !includeBlank && isIcimsPlaceholderSelectOptionText(optionText)));
  return optionTexts.length > 0 ? optionTexts : fallbackOptions
}
function isIcimsPlaceholderSelectOptionText(text) {
  let normalized = normalizeIcimsWhitespace(text).replace(/^[\u2014-]+\s*|\s*[\u2014-]+$/g, "").toLowerCase();
  return !normalized
    || "select" === normalized
    || "select one" === normalized
    || "make a selection" === normalized
    || normalized.startsWith("make a selection ")
    || "please select" === normalized
    || normalized.startsWith("please select ")
}
function buildIcimsSectionOptionSummary(rules, { includeDescription: includeDescription = false, forceOptionsArray: forceOptionsArray = false } = {}) {
  return rules.map(rule => {
    let ruleWithOptions = rule,
      summary = { label: rule.label, type: rule.type };
    return (ruleWithOptions.options || forceOptionsArray) && (summary.options = ruleWithOptions.options || []),
      includeDescription && ruleWithOptions.description && (summary.description = ruleWithOptions.description),
      summary
  })
}
function filterIcimsOptionalEndDateRecord(rule, record, { legacyMatchLabels: legacyMatchLabels = [], recordKeys: recordKeys }) {
  if (rule.required) return record;
  let ruleLabel = normalizeIcimsRuleLabel(rule.label).toLowerCase(),
    legacyLabels = new Set(legacyMatchLabels.map(label => normalizeIcimsRuleLabel(label).toLowerCase())),
    recordKeyLabels = new Set(recordKeys.map(key => normalizeIcimsRuleLabel(key).toLowerCase()));
  if (!legacyLabels.has(ruleLabel) && !recordKeyLabels.has(ruleLabel) || !isCurrentRecord(record)) return record;
  let filteredRecord = { ...record };
  for (let key of recordKeys) delete filteredRecord[key];
  return filteredRecord
}
