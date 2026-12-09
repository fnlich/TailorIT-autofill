import { sendToBackground } from "../platform/messaging";
import { parseEightfoldDependentFields, isEightfoldDependentApplicationUrl, parseEightfoldDependentContexts } from "../core/eightfold-dependent-context";
import { FIELD_TYPE } from "../constants/core-enums";
import { isEightfoldElementAvailable } from "./conditional";
import { CONTEXT_READ_TIMEOUT_MS, CONTEXT_MAX_AGE_MS } from "../constants/sites/shared";
const dependentContextByRule = new WeakMap();
const originalDescriptionByRule = new WeakMap();
const normalizeText = text => typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
function getUniqueElementById(id) {
  const matches = Array.from(document.querySelectorAll("[id]")).filter(element => element.id === id);
  return matches.length === 1 ? matches[0] : undefined;
}
function isElementVisible(element) {
  if (!isEightfoldElementAvailable(element) || !element.getClientRects().length) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) if (ancestor.hasAttribute("inert") || getComputedStyle(ancestor).opacity === "0") return false;
  return true;
}
function describeComboboxField(element) {
  if (!element || element.tagName !== "INPUT" || element.getAttribute("role") !== "combobox") return;
  const input = element;
  const wrapper = input.closest("[data-test-id]");
  const field = input.closest('div[class*="field-"], .apply-item');
  const scope = field?.closest("fieldset, [data-form-section-id], form");
  const labelId = input.getAttribute("aria-labelledby") || "";
  const label = labelId ? getUniqueElementById(labelId) : undefined;
  if (!(!wrapper?.id || !field || !scope || !input.id || getUniqueElementById(input.id) !== input || getUniqueElementById(wrapper.id) !== wrapper || wrapper.dataset.testId !== wrapper.id || wrapper.querySelectorAll('input[role="combobox"]').length !== 1 || labelId !== `${wrapper.id}_label` || !label || !field.contains(label) || ![input, wrapper, field, label].every(isElementVisible) || input.matches(":disabled") || input.readOnly || input.closest('[disabled], [readonly], [aria-disabled="true"], [aria-readonly="true"]'))) return {
    input,
    wrapper,
    field,
    scope,
    label,
    labelText: normalizeText(label.textContent),
    value: input.value
  };
}
function isSameFieldDescriptor(descriptor, currentDescriptor) {
  return !!currentDescriptor && ["input", "wrapper", "field", "scope", "label", "labelText", "value"].every(key => descriptor[key] === currentDescriptor[key]);
}
function getDependentChildField(rule) {
  if (rule.type !== FIELD_TYPE.SELECT || normalizeText(rule.label) !== "Details") return;
  const child = describeComboboxField(rule.$input);
  if (!child || child.labelText !== "Details") return;
  const parsedFields = parseEightfoldDependentFields([{
    fieldId: child.wrapper.id,
    inputId: child.input.id,
    label: "Details",
    options: rule.options
  }]);
  return parsedFields ? {
    field: parsedFields[0],
    child
  } : undefined;
}
export async function hydrateEightfoldDependentContexts(rules) {
  let timeoutId;
  if (!Array.isArray(rules)) return;
  for (const rule of rules) dependentContextByRule.delete(rule);
  const detailRules = rules.filter(rule => rule.type === FIELD_TYPE.SELECT && normalizeText(rule.label) === "Details");
  if (detailRules.length && typeof location !== "undefined" && typeof document !== "undefined") try {
    if (!isEightfoldDependentApplicationUrl(location.href)) return;
    const candidates = detailRules.flatMap(detailRule => {
      const dependentField = getDependentChildField(detailRule);
      return dependentField ? [{
        rule: detailRule,
        ...dependentField
      }] : [];
    });
    const fields = parseEightfoldDependentFields(candidates.map(candidate => candidate.field));
    if (!fields) return;
    const parentsByInputId = new Map();
    for (const labelElement of Array.from(document.querySelectorAll('label[id$="_label"]'))) {
      if (normalizeText(labelElement.textContent) !== "How did you hear about this position?") continue;
      const parentInput = labelElement.closest('div[class*="field-"], .apply-item')?.querySelector('input[role="combobox"]');
      const parentDescriptor = describeComboboxField(parentInput ?? undefined);
      if (parentDescriptor) parentsByInputId.set(parentDescriptor.input.id, parentDescriptor);
    }
    if (!parentsByInputId.size) return;
    const initialDocument = document;
    const initialUrl = location.href;
    const requestedAt = Date.now();
    const response = await Promise.race([sendToBackground({
      name: "readEightfoldDependentContext",
      body: {
        fields
      }
    }).catch(() => undefined), new Promise(resolve => {
      timeoutId = setTimeout(() => resolve(undefined), CONTEXT_READ_TIMEOUT_MS);
    })]);
    const respondedAt = Date.now();
    if (!response || document !== initialDocument || location.href !== initialUrl || respondedAt - requestedAt > CONTEXT_READ_TIMEOUT_MS || typeof response.documentId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(response.documentId) || !Number.isInteger(response.frameId)) return;
    const contexts = parseEightfoldDependentContexts(response.contexts);
    if (!contexts) return;
    for (const context of contexts) {
      const candidate = candidates.find(entry => entry.field.fieldId === context.fieldId && entry.field.inputId === context.inputId);
      const parent = parentsByInputId.get(context.parentInputId);
      if (candidate && parent && !(context.observedAt < requestedAt - 50) && !(context.observedAt > respondedAt + 50) && !(respondedAt - context.observedAt > CONTEXT_MAX_AGE_MS) && parent.wrapper.id === context.parentFieldId && parent.labelText === context.parentLabel && normalizeText(parent.value) === context.parentAnswer && parent.scope === candidate.child.scope && parent.field !== candidate.child.field && isSameFieldDescriptor(candidate.child, describeComboboxField(candidate.child.input)) && isSameFieldDescriptor(parent, describeComboboxField(parent.input)) && JSON.stringify(candidate.rule.options) === JSON.stringify(candidate.field.options)) dependentContextByRule.set(candidate.rule, {
        context,
        child: candidate.child,
        parent,
        field: candidate.field,
        document: initialDocument,
        url: initialUrl
      });
    }
  } catch {} finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}
export function prepareEightfoldDependentContext(rule) {
  const typedRule = rule;
  const hasOriginalDescription = originalDescriptionByRule.has(rule);
  const originalDescription = hasOriginalDescription ? originalDescriptionByRule.get(rule) : typedRule.description;
  let baseRule = typedRule;
  if (hasOriginalDescription) {
    const {
      description: _description,
      ...restRule
    } = typedRule;
    baseRule = {
      ...restRule,
      ...(originalDescription === undefined ? {} : {
        description: originalDescription
      })
    };
  }
  const dependentContext = dependentContextByRule.get(rule);
  if (!dependentContext || dependentContext.document !== document || dependentContext.url !== location.href || Date.now() - dependentContext.context.observedAt < -50 || Date.now() - dependentContext.context.observedAt > CONTEXT_MAX_AGE_MS || !isSameFieldDescriptor(dependentContext.child, describeComboboxField(dependentContext.child.input)) || !isSameFieldDescriptor(dependentContext.parent, describeComboboxField(dependentContext.parent.input)) || dependentContext.parent.scope !== dependentContext.child.scope || dependentContext.parent.input.getAttribute("aria-expanded") !== "false" || normalizeText(dependentContext.parent.value) !== dependentContext.context.parentAnswer || JSON.stringify(typedRule.options) !== JSON.stringify(dependentContext.field.options)) return baseRule;
  const contextNote = `Confirmed dependent source detail. Current form state: the parent question ${JSON.stringify(dependentContext.context.parentLabel)} has selected answer ${JSON.stringify(dependentContext.context.parentAnswer)}. This form state is not evidence of how the applicant discovered this employer or vacancy. Use relevant applicant facts for this application and the listed choices. Do not reuse another employer's discovery event or select an option only because it is the sole available choice.`;
  const preparedRule = {
    ...baseRule,
    description: [originalDescription, contextNote].filter(Boolean).join(" ")
  };
  originalDescriptionByRule.set(preparedRule, originalDescription);
  dependentContextByRule.set(preparedRule, dependentContext);
  return preparedRule;
}
