import { FIELD_TYPE } from "../../constants/core-enums";
import { getSuccessFactorsControlForm, getSuccessFactorsControlOwner } from "./control-owner";
import { GENERIC_INSTITUTION_PATTERN } from "../../constants/sites/successfactors";
export function isSuccessFactorsLiteralSchoolNameRule(rule) {
  return /^(?:school|college\s*\/\s*university)$/i.test(rule.label.trim());
}
export function isSuccessFactorsInstitutionRule(rule) {
  if (/^institution$/i.test(rule.label.trim()) || isSuccessFactorsLiteralSchoolNameRule(rule) && rule.$input?.tagName === "INPUT" && (rule.$input.getAttribute("role") === "combobox" || rule.$input.closest(".sfCascadingPicklist"))) return true;
  if (!/^post\s+secondary\s+education$/i.test(rule.label.trim()) || rule.$input?.tagName !== "INPUT") return false;
  if (rule.successFactorsInstitutionCatalog) return true;
  const selectableOptions = (rule.options || []).filter(option => typeof option === "string" && !/^(?:no selection|please select|select|other)$/i.test(option.trim()));
  const institutionOptionCount = selectableOptions.filter(option => /\b(?:university|college|school|institute)\b/i.test(option) && !GENERIC_INSTITUTION_PATTERN.test(option.trim())).length;
  return selectableOptions.length >= 20 && institutionOptionCount >= 3 && institutionOptionCount / selectableOptions.length >= 0.6;
}
export function prepareSuccessFactorsInstitutionRule(rule) {
  return {
    ...rule,
    options: [],
    successFactorsInstitutionCatalog: true
  };
}
export function findSuccessFactorsInstitutionOtherNameRule(rules, rule) {
  const input = rule.$input;
  if (!input || input.isConnected !== true) return null;
  const educationRules = rules.filter(candidateRule => candidateRule.type === FIELD_TYPE.EDUCATION && candidateRule.children?.some(child => child.$input === input));
  if (educationRules.length !== 1) return null;
  const otherNameRules = educationRules[0].children.filter(child => child.type === FIELD_TYPE.TEXT && /^(?:enter\s+other\s+institution\s+name|if\s+other\s+school)$/i.test(child.label.replace(/[*:]/g, "").trim()));
  if (otherNameRules.length !== 1) return null;
  const otherNameInput = otherNameRules[0].$input;
  const form = getSuccessFactorsControlForm(input);
  const doc = input.ownerDocument;
  return otherNameInput && otherNameInput !== input && otherNameInput.isConnected === true && otherNameInput.ownerDocument === doc && form && getSuccessFactorsControlForm(otherNameInput) === form && getSuccessFactorsControlOwner(otherNameInput) === getSuccessFactorsControlOwner(input) && otherNameInput.tagName === "INPUT" && otherNameInput.type === "text" && otherNameInput.id && doc.getElementById(otherNameInput.id) === otherNameInput && Array.from(doc.querySelectorAll("[id]")).filter(element => element.id === otherNameInput.id).length === 1 ? otherNameRules[0] : null;
}
