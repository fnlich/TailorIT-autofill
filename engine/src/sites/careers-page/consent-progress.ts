import { FIELD_TYPE } from "../../constants/core-enums";
import { normalizeFieldLabel } from "../../utils/field-label";
export function isCareersPageConsentRule(rule) {
  const lowerLabel = rule.label.toLowerCase();
  return rule.type === FIELD_TYPE.CHECKBOX && (lowerLabel.includes("terms") || lowerLabel.includes("privacy"));
}
export function hasCommittedCareersPageConsent(rule, allRules?) {
  if (!isCareersPageConsentRule(rule)) return;
  if (allRules) {
    const matchingRules = allRules.filter(candidateRule => isCareersPageConsentRule(candidateRule) && normalizeFieldLabel(candidateRule.label) === normalizeFieldLabel(rule.label));
    return matchingRules.length > 0 && matchingRules.every(matchingRule => hasCommittedCareersPageConsent(matchingRule) === true);
  }
  const input = rule.$input;
  if (!(input instanceof HTMLInputElement) || input.type !== "checkbox" || !input.isConnected || !input.checked || input.matches(":disabled") || input.closest('[inert], [aria-disabled="true"]') || input.getAttribute("aria-invalid") === "true" || !input.validity.valid) return false;
  const customCheckboxes = input.parentElement?.querySelectorAll('button[role="checkbox"][data-testid="m-checkbox"]');
  if (customCheckboxes && customCheckboxes.length > 1) return false;
  const customCheckbox = customCheckboxes?.[0];
  return !customCheckbox || customCheckbox.isConnected && !customCheckbox.matches(":disabled") && !customCheckbox.closest('[inert], [aria-disabled="true"]') && customCheckbox.getAttribute("aria-checked") === "true";
}
export function reconcileCareersPageConsentProgress(rules, progressTracker) {
  const consentRulesByLabel = new Map();
  for (const consentRule of rules.filter(isCareersPageConsentRule)) {
    const labelKey = normalizeFieldLabel(consentRule.label);
    consentRulesByLabel.set(labelKey, [...(consentRulesByLabel.get(labelKey) ?? []), consentRule]);
  }
  for (const [normalizedLabel, consentRules] of consentRulesByLabel) {
    const requiredStatus = progressTracker.fieldStatus.fieldRequiredStatus.find(status => normalizeFieldLabel(status.label) === normalizedLabel);
    if (!requiredStatus) continue;
    const isCommitted = consentRules.every(groupRule => hasCommittedCareersPageConsent(groupRule) === true);
    const isFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => normalizeFieldLabel(filledLabel) === normalizedLabel);
    const isMissing = progressTracker.fieldStatus.missingFields.some(missingLabel => normalizeFieldLabel(missingLabel) === normalizedLabel);
    if (isCommitted && (!isFilled || isMissing)) progressTracker.updateFilledProgress(requiredStatus.label);
    if (!(isCommitted || isMissing && !isFilled)) progressTracker.updateMissedProgress(requiredStatus.label);
  }
}
