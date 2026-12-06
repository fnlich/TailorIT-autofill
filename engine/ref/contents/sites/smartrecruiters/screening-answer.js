var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "bindSmartRecruitersSameLabelAnswers",
    () => bindSmartRecruitersSameLabelAnswers
  );
var _enums = require("~core/enums");
let SUPPORTED_FIELD_TYPES = new Set([_enums.FIELD_TYPE.TEXT, _enums.FIELD_TYPE.SELECT, _enums.FIELD_TYPE.MULTI_SELECT]);
function getFillDataType(fillData) {
  let types = [fillData.type, fillData.field_type, fillData.fieldType].filter(type => "string" == typeof type && type.length > 0);
  return types.every(type => type === types[0]) ? types[0] : null
}
function isBindableAnswerValue(rule, value) {
  let values = Array.isArray(value) ? value : [value];
  return values.length > 0
    && (rule.type === _enums.FIELD_TYPE.MULTI_SELECT || 1 === values.length)
    && values.every(singleValue => "string" == typeof singleValue && singleValue.trim().length > 0
      || "boolean" == typeof singleValue
      || "number" == typeof singleValue && Number.isFinite(singleValue))
}
function bindSmartRecruitersSameLabelAnswers(sameLabelRules, allRules, answerResponse) {
  if (sameLabelRules.length < 2 || sameLabelRules.some(rule => !SUPPORTED_FIELD_TYPES.has(rule.type))) return null;
  let fillDataList = Array.isArray(answerResponse.fillDataList) ? answerResponse.fillDataList : [],
    matchingFillData = fillDataList.filter(fillData => sameLabelRules.some(rule => fillData?.name === rule.label));
  if (matchingFillData.length !== sameLabelRules.length) return null;
  let hasElementIndex = matchingFillData.some(fillData => "elementIndex" in fillData),
    ruleTypes = new Set(sameLabelRules.map(rule => rule.type));
  if (!hasElementIndex && ruleTypes.size !== sameLabelRules.length) return null;
  let answersByRule = new Map;
  for (let rule of sameLabelRules) {
    let elementIndex = allRules.indexOf(rule);
    if (elementIndex < 0) return null;
    let matches = matchingFillData.filter(fillData => {
      if (fillData.name !== rule.label) return false;
      let fillType = getFillDataType(fillData);
      return hasElementIndex
        ? fillData.elementIndex === elementIndex && (undefined === fillType || fillType === rule.type)
        : fillType === rule.type
    });
    if (1 !== matches.length
      || !isBindableAnswerValue(rule, matches[0].value)
      || hasElementIndex && 1 !== fillDataList.filter(fillData => fillData?.elementIndex === elementIndex).length)
      return null;
    answersByRule.set(rule, matches[0].value)
  }
  return answersByRule
}
