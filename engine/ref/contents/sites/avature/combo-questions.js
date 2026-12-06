var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getNewAvatureComboRules", () => getNewAvatureComboRules),
  parcelHelpers.export(exports, "mergeAvatureComboAnswer", () => mergeAvatureComboAnswer);
var _falconAnswerTracking = require("~contents/sites/falcon-answer-tracking"),
  _fieldLabel = require("~utils/fieldLabel");
function getRegularAnswers(answer) {
  return answer?.regular && "object" == typeof answer.regular && !Array.isArray(answer.regular) ? answer.regular : {}
}
function getRuleKey(rule) {
  return`${rule.type}:${(0, _fieldLabel.normalizeFieldLabel)(rule.label)}`
}
function getRuleChildren(rule) {
  let children = rule?.children;
  return Array.isArray(children) ? children : []
}
function getRuleOptions(rule) {
  let options = rule?.options;
  return Array.isArray(options) ? options.map(option => String(option ?? "").trim()).filter(Boolean) : []
}
let STATE_LABELS = new Set(["state", "province", "state / province", "home state / province"]),
  PLACEHOLDER_OPTIONS = new Set(["", "select an option", "select a state / province", "not required"]);
function isStateSelectRule(rule) {
  return "select" === rule.type && STATE_LABELS.has((0, _fieldLabel.normalizeFieldLabel)(rule.label))
}
function getMeaningfulOptionSet(rule) {
  return new Set(getRuleOptions(rule)
    .map(option => (0, _fieldLabel.normalizeFieldLabel)(option))
    .filter(normalizedOption => normalizedOption && !PLACEHOLDER_OPTIONS.has(normalizedOption)))
}
function areSetsEqual(setA, setB) {
  return setA.size === setB.size && [...setA].every(item => setB.has(item))
}
function mergeRecordLists(baseList, incomingList) {
  let baseItems = Array.isArray(baseList) ? baseList : [],
    incomingItems = Array.isArray(incomingList) ? incomingList : [],
    maxLength = Math.max(baseItems.length, incomingItems.length),
    merged = [];
  for (let i = 0; i < maxLength; i++) merged[i] = { ...baseItems[i] || {}, ...incomingItems[i] || {} };
  return merged
}
function getNewAvatureComboRules(existingRules, currentRules) {
  let ruleByKey = new Map(existingRules.map(existingRule => [getRuleKey(existingRule), existingRule])),
    newRules = [];
  for (let rule of currentRules) {
    let ruleKey = getRuleKey(rule),
      knownRule = ruleByKey.get(ruleKey);
    if (!knownRule) {
      newRules.push(rule), ruleByKey.set(ruleKey, rule);
      continue
    }
    if (isStateSelectRule(rule)) {
      let knownOptionSet = getMeaningfulOptionSet(knownRule),
        currentOptionSet = getMeaningfulOptionSet(rule);
      currentOptionSet.size > 0
        && !areSetsEqual(knownOptionSet, currentOptionSet)
        && (newRules.push(rule), ruleByKey.set(ruleKey, rule));
      continue
    }
    let knownOptions = getRuleOptions(knownRule),
      currentOptions = getRuleOptions(rule);
    if (0 === knownOptions.length && currentOptions.length > 0) {
      newRules.push(rule), ruleByKey.set(ruleKey, rule);
      continue
    }
    let knownChildren = getRuleChildren(knownRule),
      currentChildren = getRuleChildren(rule);
    if (0 === knownChildren.length || 0 === currentChildren.length) continue;
    let knownChildKeys = new Set(knownChildren.map(getRuleKey)),
      hasNewChild = currentChildren.some(child => {
        let childKey = getRuleKey(child);
        return !(!childKey || knownChildKeys.has(childKey)) && (knownChildKeys.add(childKey), true)
      });
    hasNewChild && newRules.push(rule)
  }
  return newRules
}
function mergeAvatureComboAnswer(baseAnswer, comboAnswer) {
  let baseFillDataList = Array.isArray(baseAnswer.fillDataList) ? baseAnswer.fillDataList : [],
    comboFillDataList = Array.isArray(comboAnswer.fillDataList) ? comboAnswer.fillDataList : [];
  return (0, _falconAnswerTracking.inheritFalconResponseAnswerMarker)(
    {
      ...baseAnswer,
      regular: { ...getRegularAnswers(baseAnswer), ...getRegularAnswers(comboAnswer) },
      education: mergeRecordLists(baseAnswer.education, comboAnswer.education),
      workExperience: mergeRecordLists(baseAnswer.workExperience, comboAnswer.workExperience),
      ...baseFillDataList.length || comboFillDataList.length ? { fillDataList: [...baseFillDataList, ...comboFillDataList] } : {}
    },
    baseAnswer,
    comboAnswer
  )
}
