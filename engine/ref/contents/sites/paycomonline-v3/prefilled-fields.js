var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "hasValidPaycomLockedValue", () => hasValidPaycomLockedValue),
  parcelHelpers.export(
    exports,
    "partitionPaycomPrefilledRules",
    () => partitionPaycomPrefilledRules
  );
var _enums = require("~core/enums"),
  _fieldLabel = require("~utils/fieldLabel"),
  _contactDialog = require("./contact-dialog");
function hasValidPaycomLockedValue(rule) {
  if (rule.type !== _enums.FIELD_TYPE.TEXT) return false;
  let input = rule.$input;
  if (!input
    || !("TEXTAREA" === input.tagName || "INPUT" === input.tagName && /^(text|email|tel|url|search)$/.test(input.type))
    || input.matches('[role="combobox"], [aria-autocomplete], [aria-controls]')
    || !(input.matches(":disabled") || input.readOnly)
    || !input.isConnected
    || !input.value.trim()
    || !(0, _contactDialog.isRenderedPaycomElement)(input)
    || input.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false
    || input.closest("[hidden], [inert], [aria-invalid='true']")
    || !input.validity.valid
    || input.id && 1 !== input.ownerDocument.querySelectorAll(`#${CSS.escape(input.id)}`).length)
    return false;
  let lockedValue = input.value,
    probeInput = input.cloneNode(false);
  return probeInput.disabled = false,
    probeInput.readOnly = false,
    "INPUT" === input.tagName
      && ("personal-information-email-address-field" === input.id || input.autocomplete.split(/\s+/).includes("email"))
      && (probeInput.type = "email"),
    probeInput.value = lockedValue,
    (input.minLength < 0 || lockedValue.length >= input.minLength)
      && (input.maxLength < 0 || lockedValue.length <= input.maxLength)
      && probeInput.value === lockedValue
      && probeInput.checkValidity()
      && input.isConnected
      && input.value === lockedValue
}
function partitionPaycomPrefilledRules(rules) {
  let labelCounts = new Map;
  for (let rule of rules) {
    let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(rule.label);
    labelCounts.set(normalizedLabel, (labelCounts.get(normalizedLabel) || 0) + 1)
  }
  let prefilledRules = rules.filter(rule => 1 === labelCounts.get((0, _fieldLabel.normalizeFieldLabel)(rule.label)) && hasValidPaycomLockedValue(rule)),
    prefilledRuleSet = new Set(prefilledRules);
  return {
    pendingRules: rules.filter(rule => !prefilledRuleSet.has(rule)),
    prefilledRules: prefilledRules
  }
}
