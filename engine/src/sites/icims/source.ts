import { SOURCE_VALUES } from "../../constants/general";
import { waitForCondition } from "../../fill/methods/observer";
import { normalizeFieldLabel } from "../../utils/field-label";
import { normalizeIcimsRuleLabel, isIcimsPlaceholderSelectOptionText, isVisibleIcimsElement } from "./utils";
import { ICIMS_SOURCE_CANDIDATES, ICIMS_SOURCE_CATEGORY_CANDIDATES } from "../../constants/sites/icims";
const ICIMS_NORMALIZED_SOURCE_CANDIDATES = new Set([...ICIMS_SOURCE_CANDIDATES, ...ICIMS_SOURCE_CATEGORY_CANDIDATES].map(normalizeSourceText));
function normalizeSourceText(text) {
  return normalizeIcimsRuleLabel(text).toLowerCase();
}
function getSelectLabel(select) {
  return normalizeIcimsRuleLabel(select.getAttribute("data-label") || select.getAttribute("aria-label") || select.labels?.[0]?.textContent);
}
function getSelectableOptions(select) {
  return Array.from(select.options).filter(option => !option.disabled && !!option.value.trim() && !isIcimsPlaceholderSelectOptionText(option.text));
}
function hasAnswerValue(value) {
  return Array.isArray(value) ? value.some(hasAnswerValue) : value != null && String(value).trim() !== "";
}
function findAnswerKey(answers, label) {
  const matchingKeys = Object.keys(answers).filter(key => normalizeSourceText(key) === normalizeSourceText(label));
  return matchingKeys.length > 1 ? null : matchingKeys[0] ?? label;
}
function getSelectedOption(select) {
  return getSelectableOptions(select).find(option => option.selected);
}
function isOtherSourceSelected(select) {
  return /^(?:(?:(?:job board|internet)\s*-\s*)?other(?:\s*\(please (?:specify|list below)\))?|(?:job board|internet)\s*\(\s*other\s*\))$/i.test(getSelectedOption(select)?.text.trim() ?? "");
}
function isSelectedOptionMatchingAnswer(select, answers, label = getSelectLabel(select)) {
  const selectedOption = getSelectedOption(select);
  const answerKey = findAnswerKey(answers, label);
  const answerValue = answerKey ? answers[answerKey] : undefined;
  const answerValues = Array.isArray(answerValue) ? answerValue : [answerValue];
  return !!(selectedOption && answerValues.some(candidateValue => [selectedOption.text, selectedOption.value].some(optionText => normalizeSourceText(optionText) === normalizeSourceText(String(candidateValue ?? "")))));
}
function isSourceCategorySelect(select) {
  const normalizedLabel = normalizeSourceText(getSelectLabel(select));
  if (!/^(?:how|where) did you (?:hear|learn|find out) about [^?]+\??$/.test(normalizedLabel) || /\b(?:and|or)\s+(?:why|how|what|when|where|do|did|are|would|can)\b/.test(normalizedLabel) || !/\bSourceChange\s*\(/.test(select.getAttribute("onchange") ?? "")) return false;
  const container = select.form ?? select.closest(".iCIMS_Table");
  if (!container) return false;
  const sourceListSelects = Array.from(container.querySelectorAll('select[list="lists.sources"]'));
  const sourceChangeSelects = Array.from(container.querySelectorAll("select")).filter(candidateSelect => /\bSourceChange\s*\(/.test(candidateSelect.getAttribute("onchange") ?? ""));
  return sourceListSelects.length === 1 && sourceListSelects[0] !== select && sourceChangeSelects.length === 1 && sourceChangeSelects[0] === select;
}
function findSourceSelects(root) {
  return Array.from(root.querySelectorAll("select")).filter(select => !select.disabled && !select.multiple && isVisibleIcimsElement(select) && (isSourceCategorySelect(select) || /^how did you hear about (?:us|this job|this position|this opportunity|this role(?:\s*\/\s*us)?|this vacancy)\??$/.test(normalizeSourceText(getSelectLabel(select)))));
}
function getSourceListSelects(select, includeDisabled = false) {
  const container = select.form ?? select.closest(".iCIMS_Table");
  return Array.from(container?.querySelectorAll('select[list="lists.sources"]') ?? []).filter(sourceListSelect => (includeDisabled || !sourceListSelect.disabled) && !sourceListSelect.multiple && isVisibleIcimsElement(sourceListSelect));
}
function getOtherSourceTextInput(select) {
  if (!isOtherSourceSelected(select)) return null;
  const container = select.form ?? select.closest(".iCIMS_Table");
  const sourceListSelects = Array.from(container?.querySelectorAll('select[list="lists.sources"]') ?? []);
  if (sourceListSelects.length !== 1) return null;
  const sourceListSelect = sourceListSelects[0];
  const otherTextInput = Array.from(sourceListSelect.parentElement?.querySelectorAll('input[type="text"]') ?? []).find(input => input.id === `${sourceListSelect.id}_Text`);
  return otherTextInput && !otherTextInput.disabled && !otherTextInput.readOnly && isVisibleIcimsElement(otherTextInput) ? otherTextInput : null;
}
function buildOtherSourceLabel(select) {
  return `${getSelectLabel(select)} - Other source (please specify)`;
}
export function qualifyIcimsSourceTextRules(rules, doc = typeof document === "undefined" ? undefined : document) {
  if (!doc) return rules;
  const sourceSelects = findSourceSelects(doc);
  if (sourceSelects.length !== 1) return rules;
  const sourceSelect = sourceSelects[0];
  const otherTextInput = getOtherSourceTextInput(sourceSelect);
  return otherTextInput ? rules.map(rule => rule.$input === otherTextInput ? {
    ...rule,
    label: buildOtherSourceLabel(sourceSelect)
  } : Array.isArray(rule.children) ? {
    ...rule,
    children: qualifyIcimsSourceTextRules(rule.children, doc)
  } : rule) : rules;
}
export function reconcileIcimsSourceProgress(previousRules, currentRules, progress, doc = typeof document === "undefined" ? undefined : document) {
  if (!doc) return;
  const sourceSelects = findSourceSelects(doc);
  if (sourceSelects.length !== 1) return;
  const sourceSelect = sourceSelects[0];
  const container = sourceSelect.form ?? sourceSelect.closest(".iCIMS_Table");
  const sourceListSelects = Array.from(container?.querySelectorAll('select[list="lists.sources"]') ?? []);
  if (sourceListSelects.length !== 1) return;
  const sourceListSelect = sourceListSelects[0];
  const otherTextInput = Array.from(sourceListSelect.parentElement?.querySelectorAll('input[type="text"]') ?? []).find(input => input.id === `${sourceListSelect.id}_Text`);
  const activeInput = getOtherSourceTextInput(sourceSelect) ?? (!sourceListSelect.disabled && isVisibleIcimsElement(sourceListSelect) ? sourceListSelect : null);
  if (!activeInput) return;
  const flattenRules = ruleList => ruleList.flatMap(rule => [rule, ...(Array.isArray(rule.children) ? flattenRules(rule.children) : [])]);
  const flatCurrentRules = flattenRules(currentRules);
  const activeRule = flatCurrentRules.find(rule => rule.$input === activeInput);
  if (!activeRule) return;
  const currentLabels = new Set(flatCurrentRules.map(rule => normalizeFieldLabel(rule.label)));
  for (const previousRule of flattenRules(previousRules)) if ((previousRule.$input === sourceListSelect || otherTextInput && previousRule.$input === otherTextInput) && !currentLabels.has(normalizeFieldLabel(previousRule.label))) progress.replaceFieldProgress(previousRule.label, activeRule);
}
function applySelectAnswerFallback(answers, select, candidates, label = getSelectLabel(select)) {
  const answerKey = label && findAnswerKey(answers, label);
  if (!answerKey || hasAnswerValue(answers[answerKey])) return;
  const options = getSelectableOptions(select);
  const selectedOption = getSelectedOption(select);
  const candidateOption = candidates.map(candidate => options.find(option => [option.text, option.value].some(optionText => normalizeSourceText(optionText) === normalizeSourceText(candidate)))).find(Boolean);
  const fallbackOption = selectedOption ?? candidateOption;
  if (fallbackOption) answers[answerKey] = fallbackOption.text.trim();
}
export function applyIcimsSourceAnswerFallback(answer, doc = typeof document === "undefined" ? undefined : document) {
  if (!doc?.querySelectorAll) return answer;
  const sourceSelects = findSourceSelects(doc);
  if (sourceSelects.length !== 1) return answer;
  const sourceSelect = sourceSelects[0];
  const regularAnswers = answer.regular ?? (answer.regular = {});
  const answerKey = findAnswerKey(regularAnswers, getSelectLabel(sourceSelect));
  const answerValue = answerKey ? regularAnswers[answerKey] : undefined;
  const answerValues = Array.isArray(answerValue) ? answerValue : [answerValue];
  const sourceListSelects = getSourceListSelects(sourceSelect, true);
  const selectedOption = getSelectedOption(sourceSelect);
  const sourceListSelect = sourceListSelects.length === 1 ? sourceListSelects[0] : null;
  const sourceListAnswerKey = sourceListSelect ? findAnswerKey(regularAnswers, getSelectLabel(sourceListSelect)) : null;
  const isUnresolvedOtherSelection = /^(?:other|other\s*\/\s*none)$/.test(normalizeSourceText(selectedOption?.text ?? "")) && !!sourceListSelect && !sourceListSelect.disabled && !getSelectedOption(sourceListSelect) && !(sourceListAnswerKey && hasAnswerValue(regularAnswers[sourceListAnswerKey])) && !getOtherSourceTextInput(sourceSelect);
  const shouldReplaceOtherAnswer = isUnresolvedOtherSelection && !hasAnswerValue(answerValue) || answerValues.length === 1 && /^(?:other|other\s*\/\s*none)$/.test(normalizeSourceText(String(answerValues[0] ?? "")));
  if ((!selectedOption || isUnresolvedOtherSelection) && answerKey && shouldReplaceOtherAnswer && /\bSourceChange\s*\(/.test(sourceSelect.getAttribute("onchange") ?? "") && sourceListSelect) {
    const options = getSelectableOptions(sourceSelect);
    const categoryOption = options.find(option => /^(?:online )?job boards?$/.test(normalizeSourceText(option.text))) ?? ICIMS_SOURCE_CATEGORY_CANDIDATES.map(candidate => options.find(option => normalizeSourceText(option.text) === normalizeSourceText(candidate))).find(Boolean);
    if (categoryOption) regularAnswers[answerKey] = categoryOption.text.trim();
  }
  const categoryCandidates = /\bSourceChange\s*\(/.test(sourceSelect.getAttribute("onchange") ?? "") && getSourceListSelects(sourceSelect, true).length === 1 ? ICIMS_SOURCE_CATEGORY_CANDIDATES : [];
  applySelectAnswerFallback(regularAnswers, sourceSelect, [...ICIMS_SOURCE_CANDIDATES, ...categoryCandidates]);
  const otherTextInput = getOtherSourceTextInput(sourceSelect);
  if (otherTextInput && isSelectedOptionMatchingAnswer(sourceSelect, regularAnswers)) {
    const otherSourceLabel = buildOtherSourceLabel(sourceSelect);
    if (!hasAnswerValue(regularAnswers[otherSourceLabel])) regularAnswers[otherSourceLabel] = otherTextInput.value.trim() || "Tailorit";
  }
  const currentSelectedOption = getSelectedOption(sourceSelect);
  if (!currentSelectedOption || !ICIMS_NORMALIZED_SOURCE_CANDIDATES.has(normalizeSourceText(currentSelectedOption.text)) || !isSelectedOptionMatchingAnswer(sourceSelect, regularAnswers)) return answer;
  const enabledSourceListSelects = getSourceListSelects(sourceSelect);
  if (enabledSourceListSelects.length === 1) {
    const sourceListCandidates = /^(?:online )?job boards?$/.test(normalizeSourceText(currentSelectedOption.text)) ? ["Tailorit", "tailorit.org", "Other Job Board", "Job Board - Other", ...SOURCE_VALUES] : SOURCE_VALUES;
    applySelectAnswerFallback(regularAnswers, enabledSourceListSelects[0], sourceListCandidates);
  }
  return answer;
}
export function partitionIcimsSourceRefillRules(rules, answers, doc = document) {
  const sourceSelects = findSourceSelects(doc);
  const preservedSelects = new Set();
  if (sourceSelects.length === 1 && isSelectedOptionMatchingAnswer(sourceSelects[0], answers)) {
    preservedSelects.add(sourceSelects[0]);
    const sourceListSelects = getSourceListSelects(sourceSelects[0]);
    if (sourceListSelects.length === 1 && isSelectedOptionMatchingAnswer(sourceListSelects[0], answers)) preservedSelects.add(sourceListSelects[0]);
  }
  return {
    fill: rules.filter(rule => !preservedSelects.has(rule.$input)),
    preserved: rules.filter(rule => preservedSelects.has(rule.$input))
  };
}
export async function fillIcimsSourceAwareNativeSelect(select, value, fillNativeSelect) {
  if (select.getAttribute("list") === "lists.sources") {
    const isOptionAvailable = await waitForCondition(() => select.isConnected && !select.disabled && getSelectableOptions(select).some(option => [option.text, option.value].some(optionText => normalizeSourceText(optionText) === normalizeSourceText(value))), {
      timeout: 3000,
      observeTarget: select
    });
    if (!isOptionAvailable) return false;
  }
  if (!fillNativeSelect(select, value)) return false;
  if (/\bSourceChange\s*\(/.test(select.getAttribute("onchange") ?? "")) {
    if (isOtherSourceSelected(select)) await waitForCondition(() => !!getOtherSourceTextInput(select), {
      timeout: 3000,
      observeTarget: select.form ?? select.parentElement ?? select
    });
    const sourceListSelects = getSourceListSelects(select, true);
    if (sourceListSelects.length === 1 && ICIMS_NORMALIZED_SOURCE_CANDIDATES.has(normalizeSourceText(getSelectedOption(select)?.text ?? ""))) await waitForCondition(() => !sourceListSelects[0].disabled && getSelectableOptions(sourceListSelects[0]).length > 0, {
      timeout: 3000,
      observeTarget: sourceListSelects[0]
    });
  }
  return true;
}
export function applyIcimsWebsiteSourceFallback(answer, rules) {
  const flattenRules = ruleList => ruleList.flatMap(rule => [rule, ...(Array.isArray(rule.children) ? flattenRules(rule.children) : [])]);
  const websiteRules = flattenRules(rules).filter(rule => /^which website did you use to apply to (?:the|this) position\??$/.test(normalizeSourceText(rule.label || "")));
  if (websiteRules.length !== 1) return answer;
  const websiteRule = websiteRules[0];
  const websiteSelect = websiteRule.$input;
  if (websiteSelect?.tagName !== "SELECT" || websiteSelect.multiple || websiteSelect.disabled || websiteSelect.matches(':disabled, [aria-disabled="true"]') || !isVisibleIcimsElement(websiteSelect)) return answer;
  const regularAnswers = answer.regular ?? (answer.regular = {});
  applySelectAnswerFallback(regularAnswers, websiteSelect, ["Tailorit", "tailorit.org", "Other"], websiteRule.label);
  const otherWebsiteRules = flattenRules(rules).filter(rule => /^please specify the website you used to apply \(if not listed above\)[:\uff1a]?$/.test(normalizeSourceText(rule.label || ""))); // \uff1a = full-width :
  if (otherWebsiteRules.length === 1 && normalizeSourceText(getSelectedOption(websiteSelect)?.text ?? "") === "other" && isSelectedOptionMatchingAnswer(websiteSelect, regularAnswers, websiteRule.label)) {
    const otherWebsiteRule = otherWebsiteRules[0];
    const otherWebsiteInput = otherWebsiteRule.$input;
    if (otherWebsiteInput?.tagName === "INPUT" && otherWebsiteInput.type === "text" && otherWebsiteInput.form === websiteSelect.form && otherWebsiteInput.id === "icims_f_OtherWebSource" && websiteSelect.id === "icims_f_WebSource" && !otherWebsiteInput.disabled && !otherWebsiteInput.readOnly && isVisibleIcimsElement(otherWebsiteInput)) {
      const answerKey = findAnswerKey(regularAnswers, otherWebsiteRule.label) || otherWebsiteRule.label;
      if (!hasAnswerValue(regularAnswers[answerKey])) regularAnswers[answerKey] = otherWebsiteInput.value.trim() || "Tailorit";
    }
  }
  return answer;
}
