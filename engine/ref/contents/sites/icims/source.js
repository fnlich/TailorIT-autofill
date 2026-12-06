var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "qualifyIcimsSourceTextRules",
    () => qualifyIcimsSourceTextRules
  ),
  parcelHelpers.export(
    exports,
    "reconcileIcimsSourceProgress",
    () => reconcileIcimsSourceProgress
  ),
  parcelHelpers.export(
    exports,
    "applyIcimsSourceAnswerFallback",
    () => applyIcimsSourceAnswerFallback
  ),
  parcelHelpers.export(
    exports,
    "partitionIcimsSourceRefillRules",
    () => partitionIcimsSourceRefillRules
  ),
  parcelHelpers.export(
    exports,
    "fillIcimsSourceAwareNativeSelect",
    () => fillIcimsSourceAwareNativeSelect
  ),
  parcelHelpers.export(
    exports,
    "applyIcimsWebsiteSourceFallback",
    () => applyIcimsWebsiteSourceFallback
  );
var _constants = require("~constants"),
  _observer = require("~contents/methods/observer"),
  _fieldLabel = require("~utils/fieldLabel"),
  _utils = require("./utils");
let ICIMS_SOURCE_CANDIDATES = [
    "Tailorit",
    "tailorit.org",
    "Job Board - Other",
    "Job Board (Other)",
    "Internet - Other",
    "Internet (Other)",
    "Online Job Boards",
    "Job Boards",
    "Job Board",
    ..._constants.SOURCE_VALUES
  ],
  ICIMS_SOURCE_CATEGORY_CANDIDATES = ["Online Search/Job Posting", "Digital Marketing", "Social Media", "Programmatic", "Company Website"],
  ICIMS_NORMALIZED_SOURCE_CANDIDATES = new Set([...ICIMS_SOURCE_CANDIDATES, ...ICIMS_SOURCE_CATEGORY_CANDIDATES].map(normalizeSourceText));
function normalizeSourceText(text) {
  return (0, _utils.normalizeIcimsRuleLabel)(text).toLowerCase()
}
function getSelectLabel(select) {
  return (0, _utils.normalizeIcimsRuleLabel)(select.getAttribute("data-label") || select.getAttribute("aria-label") || select.labels?.[0]?.textContent)
}
function getSelectableOptions(select) {
  return Array.from(select.options)
    .filter(option => !option.disabled && !!option.value.trim() && !(0, _utils.isIcimsPlaceholderSelectOptionText)(option.text))
}
function hasAnswerValue(value) {
  return Array.isArray(value) ? value.some(hasAnswerValue) : null != value && "" !== String(value).trim()
}
function findAnswerKey(answers, label) {
  let matchingKeys = Object.keys(answers).filter(key => normalizeSourceText(key) === normalizeSourceText(label));
  return matchingKeys.length > 1 ? null : matchingKeys[0] ?? label
}
function getSelectedOption(select) {
  return getSelectableOptions(select).find(option => option.selected)
}
function isOtherSourceSelected(select) {
  return /^(?:(?:(?:job board|internet)\s*-\s*)?other(?:\s*\(please (?:specify|list below)\))?|(?:job board|internet)\s*\(\s*other\s*\))$/i.test(getSelectedOption(select)?.text.trim() ?? "")
}
function isSelectedOptionMatchingAnswer(select, answers, label = getSelectLabel(select)) {
  let selectedOption = getSelectedOption(select),
    answerKey = findAnswerKey(answers, label),
    answerValue = answerKey ? answers[answerKey] : undefined,
    answerValues = Array.isArray(answerValue) ? answerValue : [answerValue];
  return !!(selectedOption
    && answerValues.some(candidateValue => [selectedOption.text, selectedOption.value].some(optionText => normalizeSourceText(optionText) === normalizeSourceText(String(candidateValue ?? "")))))
}
function isSourceCategorySelect(select) {
  let normalizedLabel = normalizeSourceText(getSelectLabel(select));
  if (!/^(?:how|where) did you (?:hear|learn|find out) about [^?]+\??$/.test(normalizedLabel)
    || /\b(?:and|or)\s+(?:why|how|what|when|where|do|did|are|would|can)\b/.test(normalizedLabel)
    || !/\bSourceChange\s*\(/.test(select.getAttribute("onchange") ?? ""))
    return false;
  let container = select.form ?? select.closest(".iCIMS_Table");
  if (!container) return false;
  let sourceListSelects = Array.from(container.querySelectorAll('select[list="lists.sources"]')),
    sourceChangeSelects = Array.from(container.querySelectorAll("select"))
      .filter(candidateSelect => /\bSourceChange\s*\(/.test(candidateSelect.getAttribute("onchange") ?? ""));
  return 1 === sourceListSelects.length
    && sourceListSelects[0] !== select
    && 1 === sourceChangeSelects.length
    && sourceChangeSelects[0] === select
}
function findSourceSelects(root) {
  return Array.from(root.querySelectorAll("select"))
    .filter(select => !select.disabled
      && !select.multiple
      && (0, _utils.isVisibleIcimsElement)(select)
      && (isSourceCategorySelect(select)
        || /^how did you hear about (?:us|this job|this position|this opportunity|this role(?:\s*\/\s*us)?|this vacancy)\??$/.test(normalizeSourceText(getSelectLabel(select)))))
}
function getSourceListSelects(select, includeDisabled = false) {
  let container = select.form ?? select.closest(".iCIMS_Table");
  return Array.from(container?.querySelectorAll('select[list="lists.sources"]') ?? [])
    .filter(sourceListSelect => (includeDisabled || !sourceListSelect.disabled)
      && !sourceListSelect.multiple
      && (0, _utils.isVisibleIcimsElement)(sourceListSelect))
}
function getOtherSourceTextInput(select) {
  if (!isOtherSourceSelected(select)) return null;
  let container = select.form ?? select.closest(".iCIMS_Table"),
    sourceListSelects = Array.from(container?.querySelectorAll('select[list="lists.sources"]') ?? []);
  if (1 !== sourceListSelects.length) return null;
  let sourceListSelect = sourceListSelects[0],
    otherTextInput = Array.from(sourceListSelect.parentElement?.querySelectorAll('input[type="text"]') ?? [])
      .find(input => input.id === `${sourceListSelect.id}_Text`);
  return otherTextInput
    && !otherTextInput.disabled
    && !otherTextInput.readOnly
    && (0, _utils.isVisibleIcimsElement)(otherTextInput)
    ? otherTextInput
    : null
}
function buildOtherSourceLabel(select) {
  return`${getSelectLabel(select)} - Other source (please specify)`
}
function qualifyIcimsSourceTextRules(rules, doc = "undefined" == typeof document ? undefined : document) {
  if (!doc) return rules;
  let sourceSelects = findSourceSelects(doc);
  if (1 !== sourceSelects.length) return rules;
  let sourceSelect = sourceSelects[0],
    otherTextInput = getOtherSourceTextInput(sourceSelect);
  return otherTextInput
    ? rules.map(rule => rule.$input === otherTextInput
      ? { ...rule, label: buildOtherSourceLabel(sourceSelect) }
      : Array.isArray(rule.children) ? { ...rule, children: qualifyIcimsSourceTextRules(rule.children, doc) } : rule)
    : rules
}
function reconcileIcimsSourceProgress(previousRules, currentRules, progress, doc = "undefined" == typeof document ? undefined : document) {
  if (!doc) return;
  let sourceSelects = findSourceSelects(doc);
  if (1 !== sourceSelects.length) return;
  let sourceSelect = sourceSelects[0],
    container = sourceSelect.form ?? sourceSelect.closest(".iCIMS_Table"),
    sourceListSelects = Array.from(container?.querySelectorAll('select[list="lists.sources"]') ?? []);
  if (1 !== sourceListSelects.length) return;
  let sourceListSelect = sourceListSelects[0],
    otherTextInput = Array.from(sourceListSelect.parentElement?.querySelectorAll('input[type="text"]') ?? [])
      .find(input => input.id === `${sourceListSelect.id}_Text`),
    activeInput = getOtherSourceTextInput(sourceSelect)
      ?? (!sourceListSelect.disabled && (0, _utils.isVisibleIcimsElement)(sourceListSelect) ? sourceListSelect : null);
  if (!activeInput) return;
  let flattenRules = ruleList => ruleList.flatMap(rule => [rule, ...Array.isArray(rule.children) ? flattenRules(rule.children) : []]),
    flatCurrentRules = flattenRules(currentRules),
    activeRule = flatCurrentRules.find(rule => rule.$input === activeInput);
  if (!activeRule) return;
  let currentLabels = new Set(flatCurrentRules.map(rule => (0, _fieldLabel.normalizeFieldLabel)(rule.label)));
  for (let previousRule of flattenRules(previousRules))
    (previousRule.$input === sourceListSelect || otherTextInput && previousRule.$input === otherTextInput)
      && !currentLabels.has((0, _fieldLabel.normalizeFieldLabel)(previousRule.label))
      && progress.replaceFieldProgress(previousRule.label, activeRule)
}
function applySelectAnswerFallback(answers, select, candidates, label = getSelectLabel(select)) {
  let answerKey = label && findAnswerKey(answers, label);
  if (!answerKey || hasAnswerValue(answers[answerKey])) return;
  let options = getSelectableOptions(select),
    selectedOption = getSelectedOption(select),
    candidateOption = candidates.map(candidate => options.find(option => [option.text, option.value].some(optionText => normalizeSourceText(optionText) === normalizeSourceText(candidate))))
      .find(Boolean),
    fallbackOption = selectedOption ?? candidateOption;
  fallbackOption && (answers[answerKey] = fallbackOption.text.trim())
}
function applyIcimsSourceAnswerFallback(answer, doc = "undefined" == typeof document ? undefined : document) {
  if (!doc?.querySelectorAll) return answer;
  let sourceSelects = findSourceSelects(doc);
  if (1 !== sourceSelects.length) return answer;
  let sourceSelect = sourceSelects[0],
    regularAnswers = answer.regular ?? (answer.regular = {}),
    answerKey = findAnswerKey(regularAnswers, getSelectLabel(sourceSelect)),
    answerValue = answerKey ? regularAnswers[answerKey] : undefined,
    answerValues = Array.isArray(answerValue) ? answerValue : [answerValue],
    sourceListSelects = getSourceListSelects(sourceSelect, true),
    selectedOption = getSelectedOption(sourceSelect),
    sourceListSelect = 1 === sourceListSelects.length ? sourceListSelects[0] : null,
    sourceListAnswerKey = sourceListSelect ? findAnswerKey(regularAnswers, getSelectLabel(sourceListSelect)) : null,
    isUnresolvedOtherSelection = /^(?:other|other\s*\/\s*none)$/.test(normalizeSourceText(selectedOption?.text ?? ""))
      && !!sourceListSelect
      && !sourceListSelect.disabled
      && !getSelectedOption(sourceListSelect)
      && !(sourceListAnswerKey && hasAnswerValue(regularAnswers[sourceListAnswerKey]))
      && !getOtherSourceTextInput(sourceSelect),
    shouldReplaceOtherAnswer = isUnresolvedOtherSelection && !hasAnswerValue(answerValue)
      || 1 === answerValues.length
        && /^(?:other|other\s*\/\s*none)$/.test(normalizeSourceText(String(answerValues[0] ?? "")));
  if ((!selectedOption || isUnresolvedOtherSelection)
    && answerKey
    && shouldReplaceOtherAnswer
    && /\bSourceChange\s*\(/.test(sourceSelect.getAttribute("onchange") ?? "")
    && sourceListSelect) {
    let options = getSelectableOptions(sourceSelect),
      categoryOption = options.find(option => /^(?:online )?job boards?$/.test(normalizeSourceText(option.text)))
        ?? ICIMS_SOURCE_CATEGORY_CANDIDATES.map(candidate => options.find(option => normalizeSourceText(option.text) === normalizeSourceText(candidate)))
          .find(Boolean);
    categoryOption && (regularAnswers[answerKey] = categoryOption.text.trim())
  }
  let categoryCandidates = /\bSourceChange\s*\(/.test(sourceSelect.getAttribute("onchange") ?? "")
    && 1 === getSourceListSelects(sourceSelect, true).length
    ? ICIMS_SOURCE_CATEGORY_CANDIDATES
    : [];
  applySelectAnswerFallback(
    regularAnswers,
    sourceSelect,
    [...ICIMS_SOURCE_CANDIDATES, ...categoryCandidates]
  );
  let otherTextInput = getOtherSourceTextInput(sourceSelect);
  if (otherTextInput && isSelectedOptionMatchingAnswer(sourceSelect, regularAnswers)) {
    let otherSourceLabel = buildOtherSourceLabel(sourceSelect);
    hasAnswerValue(regularAnswers[otherSourceLabel])
      || (regularAnswers[otherSourceLabel] = otherTextInput.value.trim() || "Tailorit")
  }
  let currentSelectedOption = getSelectedOption(sourceSelect);
  if (!currentSelectedOption
    || !ICIMS_NORMALIZED_SOURCE_CANDIDATES.has(normalizeSourceText(currentSelectedOption.text))
    || !isSelectedOptionMatchingAnswer(sourceSelect, regularAnswers)) return answer;
  let enabledSourceListSelects = getSourceListSelects(sourceSelect);
  if (1 === enabledSourceListSelects.length) {
    let sourceListCandidates = /^(?:online )?job boards?$/.test(normalizeSourceText(currentSelectedOption.text))
      ? ["Tailorit", "tailorit.org", "Other Job Board", "Job Board - Other", ..._constants.SOURCE_VALUES]
      : _constants.SOURCE_VALUES;
    applySelectAnswerFallback(regularAnswers, enabledSourceListSelects[0], sourceListCandidates)
  }
  return answer
}
function partitionIcimsSourceRefillRules(rules, answers, doc = document) {
  let sourceSelects = findSourceSelects(doc),
    preservedSelects = new Set;
  if (1 === sourceSelects.length && isSelectedOptionMatchingAnswer(sourceSelects[0], answers)) {
    preservedSelects.add(sourceSelects[0]);
    let sourceListSelects = getSourceListSelects(sourceSelects[0]);
    1 === sourceListSelects.length
      && isSelectedOptionMatchingAnswer(sourceListSelects[0], answers)
      && preservedSelects.add(sourceListSelects[0])
  }
  return {
    fill: rules.filter(rule => !preservedSelects.has(rule.$input)),
    preserved: rules.filter(rule => preservedSelects.has(rule.$input))
  }
}
async function fillIcimsSourceAwareNativeSelect(select, value, fillNativeSelect) {
  if ("lists.sources" === select.getAttribute("list")) {
    let isOptionAvailable = await (0, _observer.waitForCondition)(
      () => select.isConnected
        && !select.disabled
        && getSelectableOptions(select)
          .some(option => [option.text, option.value].some(optionText => normalizeSourceText(optionText) === normalizeSourceText(value))),
      { timeout: 3e3, observeTarget: select }
    );
    if (!isOptionAvailable) return false
  }
  if (!fillNativeSelect(select, value)) return false;
  if (/\bSourceChange\s*\(/.test(select.getAttribute("onchange") ?? "")) {
    isOtherSourceSelected(select)
      && await (0, _observer.waitForCondition)(
        () => !!getOtherSourceTextInput(select),
        { timeout: 3e3, observeTarget: select.form ?? select.parentElement ?? select }
      );
    let sourceListSelects = getSourceListSelects(select, true);
    1 === sourceListSelects.length
      && ICIMS_NORMALIZED_SOURCE_CANDIDATES.has(normalizeSourceText(getSelectedOption(select)?.text ?? ""))
      && await (0, _observer.waitForCondition)(
        () => !sourceListSelects[0].disabled && getSelectableOptions(sourceListSelects[0]).length > 0,
        { timeout: 3e3, observeTarget: sourceListSelects[0] }
      )
  }
  return true
}
function applyIcimsWebsiteSourceFallback(answer, rules) {
  let flattenRules = ruleList => ruleList.flatMap(rule => [rule, ...Array.isArray(rule.children) ? flattenRules(rule.children) : []]),
    websiteRules = flattenRules(rules)
      .filter(rule => /^which website did you use to apply to (?:the|this) position\??$/.test(normalizeSourceText(rule.label || "")));
  if (1 !== websiteRules.length) return answer;
  let websiteRule = websiteRules[0],
    websiteSelect = websiteRule.$input;
  if (websiteSelect?.tagName !== "SELECT"
    || websiteSelect.multiple
    || websiteSelect.disabled
    || websiteSelect.matches(':disabled, [aria-disabled="true"]')
    || !(0, _utils.isVisibleIcimsElement)(websiteSelect))
    return answer;
  let regularAnswers = answer.regular ?? (answer.regular = {});
  applySelectAnswerFallback(
    regularAnswers,
    websiteSelect,
    ["Tailorit", "tailorit.org", "Other"],
    websiteRule.label
  );
  let otherWebsiteRules = flattenRules(rules)
    .filter(rule => /^please specify the website you used to apply \(if not listed above\)[:\uff1a]?$/.test(normalizeSourceText(rule.label || "")));  // \uff1a = full-width :
  if (1 === otherWebsiteRules.length
    && "other" === normalizeSourceText(getSelectedOption(websiteSelect)?.text ?? "")
    && isSelectedOptionMatchingAnswer(websiteSelect, regularAnswers, websiteRule.label)) {
    let otherWebsiteRule = otherWebsiteRules[0],
      otherWebsiteInput = otherWebsiteRule.$input;
    if (otherWebsiteInput?.tagName === "INPUT"
      && "text" === otherWebsiteInput.type
      && otherWebsiteInput.form === websiteSelect.form
      && "icims_f_OtherWebSource" === otherWebsiteInput.id
      && "icims_f_WebSource" === websiteSelect.id
      && !otherWebsiteInput.disabled
      && !otherWebsiteInput.readOnly
      && (0, _utils.isVisibleIcimsElement)(otherWebsiteInput)) {
      let answerKey = findAnswerKey(regularAnswers, otherWebsiteRule.label) || otherWebsiteRule.label;
      hasAnswerValue(regularAnswers[answerKey])
        || (regularAnswers[answerKey] = otherWebsiteInput.value.trim() || "Tailorit")
    }
  }
  return answer
}
