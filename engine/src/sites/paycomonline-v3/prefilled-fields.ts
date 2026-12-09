import { FIELD_TYPE } from "../../constants/core-enums";
import { normalizeFieldLabel } from "../../utils/field-label";
import { isRenderedPaycomElement } from "./contact-dialog";
export function hasValidPaycomLockedValue(rule) {
  if (rule.type !== FIELD_TYPE.TEXT) return false;
  const input = rule.$input;
  if (!input || !(input.tagName === "TEXTAREA" || input.tagName === "INPUT" && /^(text|email|tel|url|search)$/.test(input.type)) || input.matches('[role="combobox"], [aria-autocomplete], [aria-controls]') || !(input.matches(":disabled") || input.readOnly) || !input.isConnected || !input.value.trim() || !isRenderedPaycomElement(input) || input.checkVisibility?.({
    checkOpacity: true,
    checkVisibilityCSS: true
  }) === false || input.closest("[hidden], [inert], [aria-invalid='true']") || !input.validity.valid || input.id && input.ownerDocument.querySelectorAll(`#${CSS.escape(input.id)}`).length !== 1) return false;
  const lockedValue = input.value;
  const probeInput = input.cloneNode(false);
  probeInput.disabled = false;
  probeInput.readOnly = false;
  if (input.tagName === "INPUT" && (input.id === "personal-information-email-address-field" || input.autocomplete.split(/\s+/).includes("email"))) probeInput.type = "email";
  probeInput.value = lockedValue;
  return (input.minLength < 0 || lockedValue.length >= input.minLength) && (input.maxLength < 0 || lockedValue.length <= input.maxLength) && probeInput.value === lockedValue && probeInput.checkValidity() && input.isConnected && input.value === lockedValue;
}
export function partitionPaycomPrefilledRules(rules) {
  const labelCounts = new Map();
  for (const rule of rules) {
    const normalizedLabel = normalizeFieldLabel(rule.label);
    labelCounts.set(normalizedLabel, (labelCounts.get(normalizedLabel) || 0) + 1);
  }
  const prefilledRules = rules.filter(rule => labelCounts.get(normalizeFieldLabel(rule.label)) === 1 && hasValidPaycomLockedValue(rule));
  const prefilledRuleSet = new Set(prefilledRules);
  return {
    pendingRules: rules.filter(rule => !prefilledRuleSet.has(rule)),
    prefilledRules
  };
}
