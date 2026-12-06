var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isEightfoldElementAvailable(element) {
  if (!element || false === element.isConnected) return false;
  for (let node = element; node; node = node.parentElement) {
    if (node.hidden || node.hasAttribute?.("hidden") || node.getAttribute?.("aria-hidden") === "true")
      return false;
    let style = "undefined" != typeof window && window.getComputedStyle ? window.getComputedStyle(node) : node.style;
    if (style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false
  }
  return true
}
function getRuleControl(rule) {
  let input = rule.$input;
  return Array.isArray(input) ? input[0] : input
}
function isEightfoldRuleAvailable(rule) {
  let control = getRuleControl(rule);
  if (!control || false === control.isConnected) return false;
  if ("INPUT" === control.tagName && ["radio", "checkbox"].includes(control.getAttribute?.("type") || "")) {
    let fieldContainer = rule.$radioParent || control.closest?.('div[class*="field-"], .apply-item') || control.parentElement;
    return isEightfoldElementAvailable(fieldContainer)
  }
  return isEightfoldElementAvailable(control)
}
function getFieldScope(field) {
  return field.closest?.("fieldset, [data-form-section-id], form") || field.ownerDocument?.body || field
}
function isYesNoRule(rule) {
  let options = rule.options;
  if (!Array.isArray(options) || 2 !== options.length) return false;
  let normalizedOptions = options.map(option => String(option).trim().toLowerCase());
  return normalizedOptions.includes("yes") && normalizedOptions.includes("no")
}
function getConditionalRelation(parent, child) {
  let parentControl = getRuleControl(parent.rule);
  if (parent.field === child.field
    || !parentControl
    || !isYesNoRule(parent.rule)
    || getFieldScope(parent.field) !== getFieldScope(child.field)
    || child.field.contains?.(parentControl))
    return;
  if (parent.field.contains?.(child.field)) return "nested_field";
  let scope = getFieldScope(child.field),
    controllers = [parentControl, ...Array.from(parent.field.querySelectorAll?.("[aria-controls]") || [])];
  for (let controller of controllers) {
    if (child.field.contains?.(controller)) continue;
    let controlledIds = controller.getAttribute?.("aria-controls")?.trim().split(/\s+/) || [];
    for (let controlledId of controlledIds) {
      let controlledElements = Array.from(scope.querySelectorAll?.("[id]") || []).filter(candidate => candidate.id === controlledId);
      if (1 === controlledElements.length
        && (controlledElements[0] === child.field || controlledElements[0].contains(child.field))) return "aria_controls"
    }
  }
}
function isConditionalStillValid(conditional, childRule) {
  let childControl = getRuleControl(childRule);
  return false !== conditional.parentControl.isConnected
    && isEightfoldRuleAvailable(conditional.parentRule)
    && isEightfoldRuleAvailable(childRule)
    && isEightfoldElementAvailable(conditional.parentField)
    && isEightfoldElementAvailable(conditional.childField)
    && conditional.scope === getFieldScope(conditional.parentField)
    && conditional.scope === getFieldScope(conditional.childField)
    && conditional.parentField.contains?.(conditional.parentControl) === true
    && conditional.childField.contains?.(childControl) === true
    && getConditionalRelation(
      { rule: conditional.parentRule, field: conditional.parentField },
      { rule: childRule, field: conditional.childField }
    ) === conditional.relation
}
function refreshEightfoldConditionalContext(rule) {
  let conditionalRule = rule,
    context = conditionalRule.__eightfoldConditionalContext;
  if (!context) return;
  conditionalRule.__eightfoldConditional
    && !isConditionalStillValid(conditionalRule.__eightfoldConditional, rule)
    && delete conditionalRule.__eightfoldConditional;
  let conditional = conditionalRule.__eightfoldConditional,
    contextDescription = conditional
      ? `Confirmed conditional follow-up. Parent question: ${conditional.parentLabel}. Only answer this field if the parent question answer is ${conditional.condition}.`
      : context.nearbyLabel
        ? `Conditional wording. Nearby preceding question: ${context.nearbyLabel}. The relationship is unconfirmed; do not assume this field depends on that question.`
        : "Conditional wording has no confirmed parent relationship.";
  conditionalRule.description = [context.originalDescription, contextDescription].filter(Boolean).join(" ")
}
function getVerifiedEightfoldConditional(rule) {
  refreshEightfoldConditionalContext(rule);
  let conditional = rule.__eightfoldConditional;
  return conditional && isConditionalStillValid(conditional, rule) ? conditional : undefined
}
function addEightfoldConditionalContexts(entries) {
  return entries.map((entry, index) => {
    let conditionMatch = entry.rule.label.trim().match(/^if\s+(yes|no)\b/i);
    if (!conditionMatch) return entry.rule;
    let condition = conditionMatch[1].toLowerCase(),
      rule = entry.rule;
    rule.__eightfoldConditionalContext = {
      condition: condition,
      nearbyLabel: entries[index - 1]?.rule.label,
      originalDescription: rule.description
    };
    let parentCandidates = entries.flatMap(candidate => {
      let relation = getConditionalRelation(candidate, entry);
      return relation ? [{ parent: candidate, relation: relation }] : []
    });
    if (1 === parentCandidates.length) {
      let{ parent: parent, relation: relation } = parentCandidates[0];
      rule.__eightfoldConditional = {
        condition: condition,
        parentLabel: parent.rule.label,
        parentRule: parent.rule,
        parentField: parent.field,
        childField: entry.field,
        parentControl: getRuleControl(parent.rule),
        scope: getFieldScope(entry.field),
        relation: relation,
        parentAnswerKeyUnique: 1 === entries.filter(({ rule: rule }) => rule.label.trim().toLowerCase() === parent.rule.label.trim().toLowerCase()).length
      }
    }
    return refreshEightfoldConditionalContext(rule), rule
  })
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isEightfoldElementAvailable",
    () => isEightfoldElementAvailable
  ),
  parcelHelpers.export(exports, "isEightfoldRuleAvailable", () => isEightfoldRuleAvailable),
  parcelHelpers.export(
    exports,
    "refreshEightfoldConditionalContext",
    () => refreshEightfoldConditionalContext
  ),
  parcelHelpers.export(
    exports,
    "getVerifiedEightfoldConditional",
    () => getVerifiedEightfoldConditional
  ),
  parcelHelpers.export(
    exports,
    "addEightfoldConditionalContexts",
    () => addEightfoldConditionalContexts
  )
