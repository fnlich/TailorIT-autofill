import { FIELD_TYPE } from "../../constants/core-enums";
import { SUPPORTED_FIELD_TYPES } from "../../constants/sites/smartrecruiters";
function getFillDataType(fillData) {
  const types = [fillData.type, fillData.field_type, fillData.fieldType].filter(type => typeof type === "string" && type.length > 0);
  return types.every(type => type === types[0]) ? types[0] : null;
}
function isBindableAnswerValue(rule, value) {
  const values = Array.isArray(value) ? value : [value];
  return values.length > 0 && (rule.type === FIELD_TYPE.MULTI_SELECT || values.length === 1) && values.every(singleValue => typeof singleValue === "string" && singleValue.trim().length > 0 || typeof singleValue === "boolean" || typeof singleValue === "number" && Number.isFinite(singleValue));
}
export function bindSmartRecruitersSameLabelAnswers(sameLabelRules, allRules, answerResponse) {
  if (sameLabelRules.length < 2 || sameLabelRules.some(rule => !SUPPORTED_FIELD_TYPES.has(rule.type))) return null;
  const fillDataList = Array.isArray(answerResponse.fillDataList) ? answerResponse.fillDataList : [];
  const matchingFillData = fillDataList.filter(fillData => sameLabelRules.some(rule => fillData?.name === rule.label));
  if (matchingFillData.length !== sameLabelRules.length) return null;
  const hasElementIndex = matchingFillData.some(fillData => "elementIndex" in fillData);
  const ruleTypes = new Set(sameLabelRules.map(rule => rule.type));
  if (!hasElementIndex && ruleTypes.size !== sameLabelRules.length) return null;
  const answersByRule = new Map();
  for (const rule of sameLabelRules) {
    const elementIndex = allRules.indexOf(rule);
    if (elementIndex < 0) return null;
    const matches = matchingFillData.filter(fillData => {
      if (fillData.name !== rule.label) return false;
      const fillType = getFillDataType(fillData);
      return hasElementIndex ? fillData.elementIndex === elementIndex && (fillType === undefined || fillType === rule.type) : fillType === rule.type;
    });
    if (matches.length !== 1 || !isBindableAnswerValue(rule, matches[0].value) || hasElementIndex && fillDataList.filter(fillData => fillData?.elementIndex === elementIndex).length !== 1) return null;
    answersByRule.set(rule, matches[0].value);
  }
  return answersByRule;
}
