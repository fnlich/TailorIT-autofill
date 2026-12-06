var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "hasSuccessFactorsCountryReferenceCandidates",
    () => hasSuccessFactorsCountryReferenceCandidates
  ),
  parcelHelpers.export(
    exports,
    "applySuccessFactorsCountryCandidates",
    () => applySuccessFactorsCountryCandidates
  );
var _enums = require("~core/enums"),
  _countryLabels = require("./country-labels"),
  _countries = require("./countries");
let countryOptionRecords = new WeakMap,
  normalizeCountryText = text => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
function isCountryComboboxRule(rule) {
  let input = rule.$input;
  return rule.type === _enums.FIELD_TYPE.SELECT
    && (0, _countryLabels.isSuccessFactorsAddressCountryLabel)(rule.label || "")
    && !!input
    && "INPUT" === input.tagName
    && "text" === input.type
    && true === input.isConnected
    && !input.disabled
    && !input.readOnly
    && !input.matches?.(":disabled")
    && "combobox" === input.getAttribute("role")
    && !!(input.getAttribute("aria-owns") || input.getAttribute("aria-controls"))
    && "true" !== input.getAttribute("aria-disabled")
    && "true" !== input.getAttribute("aria-readonly")
}
function hasSuccessFactorsCountryReferenceCandidates(rule) {
  let record = countryOptionRecords.get(rule);
  return !!record && rule.options === record.advertised && record.advertised !== record.original && isCountryComboboxRule(rule)
}
function applySuccessFactorsCountryCandidates(rules) {
  let updatedRules = rules.map(rule => {
    let ruleData = rule;
    if (Array.isArray(ruleData.children)) {
      let updatedChildren = applySuccessFactorsCountryCandidates(ruleData.children);
      if (updatedChildren === ruleData.children) return rule;
      let updatedOptions = ruleData.options?.map(option => {
        if (!option || "object" != typeof option) return option;
        let optionRule = option,
          matchingChildren = updatedChildren.filter(child => child.type === optionRule.type && child.label === optionRule.label);
        return 1 === matchingChildren.length ? { ...optionRule, options: matchingChildren[0].options } : option
      });
      return {
        ...ruleData,
        children: updatedChildren,
        ...updatedOptions ? { options: updatedOptions } : {}
      }
    }
    let record = countryOptionRecords.get(rule),
      originalOptions = record && ruleData.options === record.advertised ? record.original : ruleData.options;
    if (!Array.isArray(originalOptions) || !originalOptions.every(option => "string" == typeof option)) return rule;
    let candidateOptions = originalOptions;
    if (isCountryComboboxRule(rule)) {
      let existingCountries = new Set(candidateOptions.map(normalizeCountryText)),
        missingCountries = (0, _countries.SUCCESSFACTORS_COUNTRY_LABELS).filter(country => !existingCountries.has(normalizeCountryText(country)));
      missingCountries.length && (candidateOptions = [...candidateOptions, ...missingCountries])
    }
    let advertisedOptions = record
        && candidateOptions.length === record.advertised.length
        && candidateOptions.every((option, index) => option === record.advertised[index])
        ? record.advertised
        : candidateOptions,
      nextRule = advertisedOptions === ruleData.options ? rule : { ...ruleData, options: advertisedOptions };
    return countryOptionRecords.set(nextRule, { original: originalOptions, advertised: advertisedOptions }),
      nextRule
  });
  return updatedRules.every((updatedRule, index) => updatedRule === rules[index]) ? rules : updatedRules
}
