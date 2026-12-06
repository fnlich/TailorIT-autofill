var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isCareersPageConsentRule", () => isCareersPageConsentRule),
  parcelHelpers.export(
    exports,
    "hasCommittedCareersPageConsent",
    () => hasCommittedCareersPageConsent
  ),
  parcelHelpers.export(
    exports,
    "reconcileCareersPageConsentProgress",
    () => reconcileCareersPageConsentProgress
  );
var _enums = require("~core/enums"),
  _fieldLabel = require("~utils/fieldLabel");
function isCareersPageConsentRule(rule) {
  let lowerLabel = rule.label.toLowerCase();
  return rule.type === _enums.FIELD_TYPE.CHECKBOX && (lowerLabel.includes("terms") || lowerLabel.includes("privacy"))
}
function hasCommittedCareersPageConsent(rule, allRules) {
  if (!isCareersPageConsentRule(rule)) return;
  if (allRules) {
    let matchingRules = allRules.filter(candidateRule => isCareersPageConsentRule(candidateRule)
      && (0, _fieldLabel.normalizeFieldLabel)(candidateRule.label) === (0, _fieldLabel.normalizeFieldLabel)(rule.label));
    return matchingRules.length > 0 && matchingRules.every(matchingRule => true === hasCommittedCareersPageConsent(matchingRule))
  }
  let input = rule.$input;
  if (!(input instanceof HTMLInputElement)
    || "checkbox" !== input.type
    || !input.isConnected
    || !input.checked
    || input.matches(":disabled")
    || input.closest('[inert], [aria-disabled="true"]')
    || "true" === input.getAttribute("aria-invalid")
    || !input.validity.valid)
    return false;
  let customCheckboxes = input.parentElement?.querySelectorAll('button[role="checkbox"][data-testid="m-checkbox"]');
  if (customCheckboxes && customCheckboxes.length > 1) return false;
  let customCheckbox = customCheckboxes?.[0];
  return !customCheckbox
    || customCheckbox.isConnected
      && !customCheckbox.matches(":disabled")
      && !customCheckbox.closest('[inert], [aria-disabled="true"]')
      && "true" === customCheckbox.getAttribute("aria-checked")
}
function reconcileCareersPageConsentProgress(rules, progressTracker) {
  let consentRulesByLabel = new Map;
  for (let consentRule of rules.filter(isCareersPageConsentRule)) {
    let labelKey = (0, _fieldLabel.normalizeFieldLabel)(consentRule.label);
    consentRulesByLabel.set(labelKey, [...consentRulesByLabel.get(labelKey) ?? [], consentRule])
  }
  for (let[normalizedLabel, consentRules]of consentRulesByLabel) {
    let requiredStatus = progressTracker.fieldStatus.fieldRequiredStatus.find(status => (0, _fieldLabel.normalizeFieldLabel)(status.label) === normalizedLabel);
    if (!requiredStatus) continue;
    let isCommitted = consentRules.every(groupRule => true === hasCommittedCareersPageConsent(groupRule)),
      isFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) === normalizedLabel),
      isMissing = progressTracker.fieldStatus.missingFields.some(missingLabel => (0, _fieldLabel.normalizeFieldLabel)(missingLabel) === normalizedLabel);
    isCommitted && (!isFilled || isMissing) && progressTracker.updateFilledProgress(requiredStatus.label),
      isCommitted || isMissing && !isFilled || progressTracker.updateMissedProgress(requiredStatus.label)
  }
}
