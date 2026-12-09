import { FIELD_TYPE } from "../../constants/core-enums";
import { isSuccessFactorsAddressCountryLabel } from "./country-labels";
import { SUCCESSFACTORS_COUNTRY_LABELS } from "../../constants/sites/successfactors-countries";
const countryOptionRecords = new WeakMap();
const normalizeCountryText = text => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
function isCountryComboboxRule(rule) {
  const input = rule.$input;
  return rule.type === FIELD_TYPE.SELECT && isSuccessFactorsAddressCountryLabel(rule.label || "") && !!input && input.tagName === "INPUT" && input.type === "text" && input.isConnected === true && !input.disabled && !input.readOnly && !input.matches?.(":disabled") && input.getAttribute("role") === "combobox" && !!(input.getAttribute("aria-owns") || input.getAttribute("aria-controls")) && input.getAttribute("aria-disabled") !== "true" && input.getAttribute("aria-readonly") !== "true";
}
export function hasSuccessFactorsCountryReferenceCandidates(rule) {
  const record = countryOptionRecords.get(rule);
  return !!record && rule.options === record.advertised && record.advertised !== record.original && isCountryComboboxRule(rule);
}
export function applySuccessFactorsCountryCandidates(rules) {
  const updatedRules = rules.map(rule => {
    const ruleData = rule;
    if (Array.isArray(ruleData.children)) {
      const updatedChildren = applySuccessFactorsCountryCandidates(ruleData.children);
      if (updatedChildren === ruleData.children) return rule;
      const updatedOptions = ruleData.options?.map(option => {
        if (!option || typeof option !== "object") return option;
        const optionRule = option;
        const matchingChildren = updatedChildren.filter(child => child.type === optionRule.type && child.label === optionRule.label);
        return matchingChildren.length === 1 ? {
          ...optionRule,
          options: matchingChildren[0].options
        } : option;
      });
      return {
        ...ruleData,
        children: updatedChildren,
        ...(updatedOptions ? {
          options: updatedOptions
        } : {})
      };
    }
    const record = countryOptionRecords.get(rule);
    const originalOptions = record && ruleData.options === record.advertised ? record.original : ruleData.options;
    if (!Array.isArray(originalOptions) || !originalOptions.every(option => typeof option === "string")) return rule;
    let candidateOptions = originalOptions;
    if (isCountryComboboxRule(rule)) {
      const existingCountries = new Set(candidateOptions.map(normalizeCountryText));
      const missingCountries = SUCCESSFACTORS_COUNTRY_LABELS.filter(country => !existingCountries.has(normalizeCountryText(country)));
      if (missingCountries.length) candidateOptions = [...candidateOptions, ...missingCountries];
    }
    const advertisedOptions = record && candidateOptions.length === record.advertised.length && candidateOptions.every((option, index) => option === record.advertised[index]) ? record.advertised : candidateOptions;
    const nextRule = advertisedOptions === ruleData.options ? rule : {
      ...ruleData,
      options: advertisedOptions
    };
    countryOptionRecords.set(nextRule, {
      original: originalOptions,
      advertised: advertisedOptions
    });
    return nextRule;
  });
  return updatedRules.every((updatedRule, index) => updatedRule === rules[index]) ? rules : updatedRules;
}
