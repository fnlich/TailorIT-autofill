import { inheritFalconResponseAnswerMarker } from "../falcon-answer-tracking";
import { normalizeFieldLabel } from "../../utils/field-label";
import { STATE_LABELS, PLACEHOLDER_OPTIONS } from "../../constants/sites/avature";
function getRegularAnswers(answer) {
  return answer?.regular && typeof answer.regular === "object" && !Array.isArray(answer.regular) ? answer.regular : {};
}
function getRuleKey(rule) {
  return `${rule.type}:${normalizeFieldLabel(rule.label)}`;
}
function getRuleChildren(rule) {
  const children = rule?.children;
  return Array.isArray(children) ? children : [];
}
function getRuleOptions(rule) {
  const options = rule?.options;
  return Array.isArray(options) ? options.map(option => String(option ?? "").trim()).filter(Boolean) : [];
}
function isStateSelectRule(rule) {
  return rule.type === "select" && STATE_LABELS.has(normalizeFieldLabel(rule.label));
}
function getMeaningfulOptionSet(rule) {
  return new Set(getRuleOptions(rule).map(option => normalizeFieldLabel(option)).filter(normalizedOption => normalizedOption && !PLACEHOLDER_OPTIONS.has(normalizedOption)));
}
function areSetsEqual(setA, setB) {
  return setA.size === setB.size && [...setA].every(item => setB.has(item));
}
function mergeRecordLists(baseList, incomingList) {
  const baseItems = Array.isArray(baseList) ? baseList : [];
  const incomingItems = Array.isArray(incomingList) ? incomingList : [];
  const maxLength = Math.max(baseItems.length, incomingItems.length);
  const merged = [];
  for (let i = 0; i < maxLength; i++) merged[i] = {
    ...(baseItems[i] || {}),
    ...(incomingItems[i] || {})
  };
  return merged;
}
export function getNewAvatureComboRules(existingRules, currentRules) {
  const ruleByKey = new Map(existingRules.map(existingRule => [getRuleKey(existingRule), existingRule]));
  const newRules = [];
  for (const rule of currentRules) {
    const ruleKey = getRuleKey(rule);
    const knownRule = ruleByKey.get(ruleKey);
    if (!knownRule) {
      newRules.push(rule);
      ruleByKey.set(ruleKey, rule);
      continue;
    }
    if (isStateSelectRule(rule)) {
      const knownOptionSet = getMeaningfulOptionSet(knownRule);
      const currentOptionSet = getMeaningfulOptionSet(rule);
      if (currentOptionSet.size > 0 && !areSetsEqual(knownOptionSet, currentOptionSet)) {
        newRules.push(rule);
        ruleByKey.set(ruleKey, rule);
      }
      continue;
    }
    const knownOptions = getRuleOptions(knownRule);
    const currentOptions = getRuleOptions(rule);
    if (knownOptions.length === 0 && currentOptions.length > 0) {
      newRules.push(rule);
      ruleByKey.set(ruleKey, rule);
      continue;
    }
    const knownChildren = getRuleChildren(knownRule);
    const currentChildren = getRuleChildren(rule);
    if (knownChildren.length === 0 || currentChildren.length === 0) continue;
    const knownChildKeys = new Set(knownChildren.map(getRuleKey));
    const hasNewChild = currentChildren.some(child => {
      const childKey = getRuleKey(child);
      return !(!childKey || knownChildKeys.has(childKey)) && (knownChildKeys.add(childKey), true);
    });
    if (hasNewChild) newRules.push(rule);
  }
  return newRules;
}
export function mergeAvatureComboAnswer(baseAnswer, comboAnswer) {
  const baseFillDataList = Array.isArray(baseAnswer.fillDataList) ? baseAnswer.fillDataList : [];
  const comboFillDataList = Array.isArray(comboAnswer.fillDataList) ? comboAnswer.fillDataList : [];
  return inheritFalconResponseAnswerMarker({
    ...baseAnswer,
    regular: {
      ...getRegularAnswers(baseAnswer),
      ...getRegularAnswers(comboAnswer)
    },
    education: mergeRecordLists(baseAnswer.education, comboAnswer.education),
    workExperience: mergeRecordLists(baseAnswer.workExperience, comboAnswer.workExperience),
    ...(baseFillDataList.length || comboFillDataList.length ? {
      fillDataList: [...baseFillDataList, ...comboFillDataList]
    } : {})
  }, baseAnswer, comboAnswer);
}
