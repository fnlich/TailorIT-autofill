var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isUSCountry", () => isUSCountry),
  parcelHelpers.export(exports, "isAddressCountryLabel", () => isAddressCountryLabel),
  parcelHelpers.export(exports, "hasSelectedUSCountry", () => hasSelectedUSCountry),
  parcelHelpers.export(
    exports,
    "hasUSStateReferenceCandidates",
    () => hasUSStateReferenceCandidates
  ),
  parcelHelpers.export(exports, "applyUSStateCandidates", () => applyUSStateCandidates);
var _enums = require("~core/enums");
let stateCandidateMetadata = new WeakMap;
function normalizeLabel(label) {
  return label.replace(/[*:]/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isUSCountry(countryText) {
  return "string" == typeof countryText
    && ["us", "usa", "unitedstates", "unitedstatesofamerica"].includes(countryText.replace(/[.\s]/g, "").toLowerCase())
}
function isAddressCountryLabel(label) {
  return /^country(?:\s*\/\s*(?:region|territory))?(?:\s+of\s+residence)?$/.test(normalizeLabel(label))
}
function hasSelectedUSCountry(countryRule) {
  let countryInput = countryRule?.$input;
  if (!countryInput
    || false === countryInput.isConnected
    || countryInput.disabled
    || countryInput.matches?.(":disabled")
    || countryInput.getAttribute?.("aria-invalid") === "true")
    return false;
  if ("SELECT" === countryInput.tagName) {
    let selectedOptions = countryInput.selectedOptions;
    return selectedOptions?.length === 1 && !!selectedOptions[0].value && isUSCountry(selectedOptions[0].text)
  }
  let inputTitle = countryInput.getAttribute?.("title");
  return "INPUT" === countryInput.tagName && isUSCountry(countryInput.value) && (!inputTitle || isUSCountry(inputTitle))
}
function areInSameForm(stateRule, countryRule) {
  let stateInput = stateRule.$input,
    countryInput = countryRule?.$input,
    stateForm = stateInput?.closest?.("form");
  return !!stateForm
    && stateForm === countryInput?.closest?.("form")
    && stateInput?.ownerDocument === countryInput?.ownerDocument
}
function hasUSStateReferenceCandidates(rule) {
  let metadata = stateCandidateMetadata.get(rule);
  return !!metadata?.enabled && hasSelectedUSCountry(metadata.country) && areInSameForm(rule, metadata.country)
}
function applyUSStateCandidates(rules, referenceCandidates, isInputUsable) {
  let countryRules = rules.filter(rule => isAddressCountryLabel(rule.label ?? "")),
    countryRule = 1 === countryRules.length ? countryRules[0] : undefined;
  return rules.map(rule => {
    let field = rule;
    if (field.type === _enums.FIELD_TYPE.SECTION && Array.isArray(field.children)) {
      let updatedChildren = applyUSStateCandidates(field.children, referenceCandidates, isInputUsable);
      if (updatedChildren.every((updatedChild, index) => updatedChild === field.children[index])) return rule;
      let updatedOptions = field.options?.map(option => {
        if (!option || "object" != typeof option) return option;
        let optionObject = option,
          matchingChildren = updatedChildren.filter(child => child.label === optionObject.label && child.type === optionObject.type);
        return 1 === matchingChildren.length ? { ...optionObject, options: matchingChildren[0].options } : option
      });
      return {
        ...field,
        children: updatedChildren,
        ...updatedOptions ? { options: updatedOptions } : {}
      }
    }
    if (field.type !== _enums.FIELD_TYPE.SELECT
      || !/^state(?:\s*\/\s*(?:province|territory|region))*$/.test(normalizeLabel(field.label ?? "")))
      return rule;
    let cachedMetadata = stateCandidateMetadata.get(rule),
      originalOptions = cachedMetadata && field.options === cachedMetadata.advertised ? cachedMetadata.original : field.options;
    if (!Array.isArray(originalOptions) || !originalOptions.every(option => "string" == typeof option)) return rule;
    let stateInput = field.$input,
      shouldAppendCandidates = !!stateInput
        && false !== stateInput.isConnected
        && !stateInput.disabled
        && !stateInput.matches?.(":disabled")
        && stateInput.getAttribute?.("aria-disabled") !== "true"
        && !stateInput.readOnly
        && isInputUsable(stateInput)
        && hasSelectedUSCountry(countryRule)
        && areInSameForm(field, countryRule),
      advertisedOptions = originalOptions;
    if (shouldAppendCandidates) {
      let existingOptionKeys = new Set(originalOptions.map(option => normalizeLabel(option))),
        missingCandidateLabels = referenceCandidates.filter(candidate => !existingOptionKeys.has(normalizeLabel(candidate.label)))
          .map(candidate => candidate.label);
      missingCandidateLabels.length && (advertisedOptions = [...originalOptions, ...missingCandidateLabels])
    }
    let updatedRule = advertisedOptions === field.options ? rule : { ...field, options: advertisedOptions };
    return stateCandidateMetadata.set(updatedRule, {
      original: originalOptions,
      advertised: advertisedOptions,
      country: countryRule,
      enabled: shouldAppendCandidates
    }),
      updatedRule
  })
}
