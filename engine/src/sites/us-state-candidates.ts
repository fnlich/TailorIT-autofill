import { FIELD_TYPE } from "../constants/core-enums";
const stateCandidateMetadata = new WeakMap();
function normalizeLabel(label) {
  return label.replace(/[*:]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
export function isUSCountry(countryText) {
  return typeof countryText === "string" && ["us", "usa", "unitedstates", "unitedstatesofamerica"].includes(countryText.replace(/[.\s]/g, "").toLowerCase());
}
export function isAddressCountryLabel(label) {
  return /^country(?:\s*\/\s*(?:region|territory))?(?:\s+of\s+residence)?$/.test(normalizeLabel(label));
}
export function hasSelectedUSCountry(countryRule) {
  const countryInput = countryRule?.$input;
  if (!countryInput || countryInput.isConnected === false || countryInput.disabled || countryInput.matches?.(":disabled") || countryInput.getAttribute?.("aria-invalid") === "true") return false;
  if (countryInput.tagName === "SELECT") {
    const selectedOptions = countryInput.selectedOptions;
    return selectedOptions?.length === 1 && !!selectedOptions[0].value && isUSCountry(selectedOptions[0].text);
  }
  const inputTitle = countryInput.getAttribute?.("title");
  return countryInput.tagName === "INPUT" && isUSCountry(countryInput.value) && (!inputTitle || isUSCountry(inputTitle));
}
function areInSameForm(stateRule, countryRule) {
  const stateInput = stateRule.$input;
  const countryInput = countryRule?.$input;
  const stateForm = stateInput?.closest?.("form");
  return !!stateForm && stateForm === countryInput?.closest?.("form") && stateInput?.ownerDocument === countryInput?.ownerDocument;
}
export function hasUSStateReferenceCandidates(rule) {
  const metadata = stateCandidateMetadata.get(rule);
  return !!metadata?.enabled && hasSelectedUSCountry(metadata.country) && areInSameForm(rule, metadata.country);
}
export function applyUSStateCandidates(rules, referenceCandidates, isInputUsable) {
  const countryRules = rules.filter(rule => isAddressCountryLabel(rule.label ?? ""));
  const countryRule = countryRules.length === 1 ? countryRules[0] : undefined;
  return rules.map(rule => {
    const field = rule;
    if (field.type === FIELD_TYPE.SECTION && Array.isArray(field.children)) {
      const updatedChildren = applyUSStateCandidates(field.children, referenceCandidates, isInputUsable);
      if (updatedChildren.every((updatedChild, index) => updatedChild === field.children[index])) return rule;
      const updatedOptions = field.options?.map(option => {
        if (!option || typeof option !== "object") return option;
        const optionObject = option;
        const matchingChildren = updatedChildren.filter(child => child.label === optionObject.label && child.type === optionObject.type);
        return matchingChildren.length === 1 ? {
          ...optionObject,
          options: matchingChildren[0].options
        } : option;
      });
      return {
        ...field,
        children: updatedChildren,
        ...(updatedOptions ? {
          options: updatedOptions
        } : {})
      };
    }
    if (field.type !== FIELD_TYPE.SELECT || !/^state(?:\s*\/\s*(?:province|territory|region))*$/.test(normalizeLabel(field.label ?? ""))) return rule;
    const cachedMetadata = stateCandidateMetadata.get(rule);
    const originalOptions = cachedMetadata && field.options === cachedMetadata.advertised ? cachedMetadata.original : field.options;
    if (!Array.isArray(originalOptions) || !originalOptions.every(option => typeof option === "string")) return rule;
    const stateInput = field.$input;
    const shouldAppendCandidates = !!stateInput && stateInput.isConnected !== false && !stateInput.disabled && !stateInput.matches?.(":disabled") && stateInput.getAttribute?.("aria-disabled") !== "true" && !stateInput.readOnly && isInputUsable(stateInput) && hasSelectedUSCountry(countryRule) && areInSameForm(field, countryRule);
    let advertisedOptions = originalOptions;
    if (shouldAppendCandidates) {
      const existingOptionKeys = new Set(originalOptions.map(option => normalizeLabel(option)));
      const missingCandidateLabels = referenceCandidates.filter(candidate => !existingOptionKeys.has(normalizeLabel(candidate.label))).map(candidate => candidate.label);
      if (missingCandidateLabels.length) advertisedOptions = [...originalOptions, ...missingCandidateLabels];
    }
    const updatedRule = advertisedOptions === field.options ? rule : {
      ...field,
      options: advertisedOptions
    };
    stateCandidateMetadata.set(updatedRule, {
      original: originalOptions,
      advertised: advertisedOptions,
      country: countryRule,
      enabled: shouldAppendCandidates
    });
    return updatedRule;
  });
}
