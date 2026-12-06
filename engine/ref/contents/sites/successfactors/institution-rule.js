var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsLiteralSchoolNameRule",
    () => isSuccessFactorsLiteralSchoolNameRule
  ),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsInstitutionRule",
    () => isSuccessFactorsInstitutionRule
  ),
  parcelHelpers.export(
    exports,
    "prepareSuccessFactorsInstitutionRule",
    () => prepareSuccessFactorsInstitutionRule
  ),
  parcelHelpers.export(
    exports,
    "findSuccessFactorsInstitutionOtherNameRule",
    () => findSuccessFactorsInstitutionOtherNameRule
  );
var _enums = require("~core/enums"),
  _controlOwner = require("./control-owner");
function isSuccessFactorsLiteralSchoolNameRule(rule) {
  return /^(?:school|college\s*\/\s*university)$/i.test(rule.label.trim())
}
function isSuccessFactorsInstitutionRule(rule) {
  if (/^institution$/i.test(rule.label.trim())
    || isSuccessFactorsLiteralSchoolNameRule(rule)
      && rule.$input?.tagName === "INPUT"
      && ("combobox" === rule.$input.getAttribute("role") || rule.$input.closest(".sfCascadingPicklist")))
    return true;
  if (!/^post\s+secondary\s+education$/i.test(rule.label.trim()) || rule.$input?.tagName !== "INPUT")
    return false;
  if (rule.successFactorsInstitutionCatalog) return true;
  let selectableOptions = (rule.options || []).filter(option => "string" == typeof option && !/^(?:no selection|please select|select|other)$/i.test(option.trim())),
    genericInstitutionPattern = /^(?:(?:high|trade|technical|vocational|community|graduate|postgraduate|secondary|post\s+secondary)\s+)?(?:school|college|university|institute)$/i,
    institutionOptionCount = selectableOptions.filter(option => /\b(?:university|college|school|institute)\b/i.test(option) && !genericInstitutionPattern.test(option.trim())).length;
  return selectableOptions.length >= 20 && institutionOptionCount >= 3 && institutionOptionCount / selectableOptions.length >= .6
}
function prepareSuccessFactorsInstitutionRule(rule) {
  return { ...rule, options: [], successFactorsInstitutionCatalog: true }
}
function findSuccessFactorsInstitutionOtherNameRule(rules, rule) {
  let input = rule.$input;
  if (!input || true !== input.isConnected) return null;
  let educationRules = rules.filter(candidateRule => candidateRule.type === _enums.FIELD_TYPE.EDUCATION && candidateRule.children?.some(child => child.$input === input));
  if (1 !== educationRules.length) return null;
  let otherNameRules = educationRules[0].children.filter(child => child.type === _enums.FIELD_TYPE.TEXT
    && /^(?:enter\s+other\s+institution\s+name|if\s+other\s+school)$/i.test(child.label.replace(/[*:]/g, "").trim()));
  if (1 !== otherNameRules.length) return null;
  let otherNameInput = otherNameRules[0].$input,
    form = (0, _controlOwner.getSuccessFactorsControlForm)(input),
    doc = input.ownerDocument;
  return otherNameInput
    && otherNameInput !== input
    && true === otherNameInput.isConnected
    && otherNameInput.ownerDocument === doc
    && form
    && (0, _controlOwner.getSuccessFactorsControlForm)(otherNameInput) === form
    && (0, _controlOwner.getSuccessFactorsControlOwner)(otherNameInput) === (0, _controlOwner.getSuccessFactorsControlOwner)(input)
    && "INPUT" === otherNameInput.tagName
    && "text" === otherNameInput.type
    && otherNameInput.id
    && doc.getElementById(otherNameInput.id) === otherNameInput
    && 1 === Array.from(doc.querySelectorAll("[id]")).filter(element => element.id === otherNameInput.id).length
    ? otherNameRules[0]
    : null
}
