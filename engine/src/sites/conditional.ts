export function isEightfoldElementAvailable(element) {
  if (!element || element.isConnected === false) return false;
  for (let node = element; node; node = node.parentElement) {
    if (node.hidden || node.hasAttribute?.("hidden") || node.getAttribute?.("aria-hidden") === "true") return false;
    const style = typeof window !== "undefined" && window.getComputedStyle ? window.getComputedStyle(node) : node.style;
    if (style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false;
  }
  return true;
}
function getRuleControl(rule) {
  const input = rule.$input;
  return Array.isArray(input) ? input[0] : input;
}
export function isEightfoldRuleAvailable(rule) {
  const control = getRuleControl(rule);
  if (!control || control.isConnected === false) return false;
  if (control.tagName === "INPUT" && ["radio", "checkbox"].includes(control.getAttribute?.("type") || "")) {
    const fieldContainer = rule.$radioParent || control.closest?.('div[class*="field-"], .apply-item') || control.parentElement;
    return isEightfoldElementAvailable(fieldContainer);
  }
  return isEightfoldElementAvailable(control);
}
function getFieldScope(field) {
  return field.closest?.("fieldset, [data-form-section-id], form") || field.ownerDocument?.body || field;
}
function isYesNoRule(rule) {
  const options = rule.options;
  if (!Array.isArray(options) || options.length !== 2) return false;
  const normalizedOptions = options.map(option => String(option).trim().toLowerCase());
  return normalizedOptions.includes("yes") && normalizedOptions.includes("no");
}
function getConditionalRelation(parent, child) {
  const parentControl = getRuleControl(parent.rule);
  if (parent.field === child.field || !parentControl || !isYesNoRule(parent.rule) || getFieldScope(parent.field) !== getFieldScope(child.field) || child.field.contains?.(parentControl)) return;
  if (parent.field.contains?.(child.field)) return "nested_field";
  const scope = getFieldScope(child.field);
  const controllers = [parentControl, ...Array.from(parent.field.querySelectorAll?.("[aria-controls]") || [])];
  for (const controller of controllers) {
    if (child.field.contains?.(controller)) continue;
    const controlledIds = controller.getAttribute?.("aria-controls")?.trim().split(/\s+/) || [];
    for (const controlledId of controlledIds) {
      const controlledElements = Array.from(scope.querySelectorAll?.("[id]") || []).filter(candidate => candidate.id === controlledId);
      if (controlledElements.length === 1 && (controlledElements[0] === child.field || controlledElements[0].contains(child.field))) return "aria_controls";
    }
  }
}
function isConditionalStillValid(conditional, childRule) {
  const childControl = getRuleControl(childRule);
  return conditional.parentControl.isConnected !== false && isEightfoldRuleAvailable(conditional.parentRule) && isEightfoldRuleAvailable(childRule) && isEightfoldElementAvailable(conditional.parentField) && isEightfoldElementAvailable(conditional.childField) && conditional.scope === getFieldScope(conditional.parentField) && conditional.scope === getFieldScope(conditional.childField) && conditional.parentField.contains?.(conditional.parentControl) === true && conditional.childField.contains?.(childControl) === true && getConditionalRelation({
    rule: conditional.parentRule,
    field: conditional.parentField
  }, {
    rule: childRule,
    field: conditional.childField
  }) === conditional.relation;
}
export function refreshEightfoldConditionalContext(rule) {
  const conditionalRule = rule;
  const context = conditionalRule.__eightfoldConditionalContext;
  if (!context) return;
  if (conditionalRule.__eightfoldConditional && !isConditionalStillValid(conditionalRule.__eightfoldConditional, rule)) delete conditionalRule.__eightfoldConditional;
  const conditional = conditionalRule.__eightfoldConditional;
  const contextDescription = conditional ? `Confirmed conditional follow-up. Parent question: ${conditional.parentLabel}. Only answer this field if the parent question answer is ${conditional.condition}.` : context.nearbyLabel ? `Conditional wording. Nearby preceding question: ${context.nearbyLabel}. The relationship is unconfirmed; do not assume this field depends on that question.` : "Conditional wording has no confirmed parent relationship.";
  conditionalRule.description = [context.originalDescription, contextDescription].filter(Boolean).join(" ");
}
export function getVerifiedEightfoldConditional(rule) {
  refreshEightfoldConditionalContext(rule);
  const conditional = rule.__eightfoldConditional;
  return conditional && isConditionalStillValid(conditional, rule) ? conditional : undefined;
}
export function addEightfoldConditionalContexts(entries) {
  return entries.map((entry, index) => {
    const conditionMatch = entry.rule.label.trim().match(/^if\s+(yes|no)\b/i);
    if (!conditionMatch) return entry.rule;
    const condition = conditionMatch[1].toLowerCase();
    const rule = entry.rule;
    rule.__eightfoldConditionalContext = {
      condition,
      nearbyLabel: entries[index - 1]?.rule.label,
      originalDescription: rule.description
    };
    const parentCandidates = entries.flatMap(candidate => {
      const relation = getConditionalRelation(candidate, entry);
      return relation ? [{
        parent: candidate,
        relation
      }] : [];
    });
    if (parentCandidates.length === 1) {
      const {
        parent,
        relation
      } = parentCandidates[0];
      rule.__eightfoldConditional = {
        condition,
        parentLabel: parent.rule.label,
        parentRule: parent.rule,
        parentField: parent.field,
        childField: entry.field,
        parentControl: getRuleControl(parent.rule),
        scope: getFieldScope(entry.field),
        relation,
        parentAnswerKeyUnique: entries.filter(({
          rule
        }) => rule.label.trim().toLowerCase() === parent.rule.label.trim().toLowerCase()).length === 1
      };
    }
    refreshEightfoldConditionalContext(rule);
    return rule;
  });
}
