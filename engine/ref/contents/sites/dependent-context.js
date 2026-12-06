var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "hydrateEightfoldDependentContexts",
    () => hydrateEightfoldDependentContexts
  ),
  parcelHelpers.export(
    exports,
    "prepareEightfoldDependentContext",
    () => prepareEightfoldDependentContext
  );
var _messaging = require("@plasmohq/messaging"),
  _eightfoldDependentContext = require("~core/eightfold-dependent-context"),
  _enums = require("~core/enums"),
  _conditional = require("./conditional");
let dependentContextByRule = new WeakMap,
  originalDescriptionByRule = new WeakMap,
  CONTEXT_READ_TIMEOUT_MS = 800,
  CONTEXT_MAX_AGE_MS = 1500,
  normalizeText = text => "string" == typeof text ? text.replace(/\s+/g, " ").trim() : "";
function getUniqueElementById(id) {
  let matches = Array.from(document.querySelectorAll("[id]")).filter(element => element.id === id);
  return 1 === matches.length ? matches[0] : undefined
}
function isElementVisible(element) {
  if (!(0, _conditional.isEightfoldElementAvailable)(element) || !element.getClientRects().length) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement)
    if (ancestor.hasAttribute("inert") || "0" === getComputedStyle(ancestor).opacity) return false;
  return true
}
function describeComboboxField(element) {
  if (!element || "INPUT" !== element.tagName || "combobox" !== element.getAttribute("role")) return;
  let input = element,
    wrapper = input.closest("[data-test-id]"),
    field = input.closest('div[class*="field-"], .apply-item'),
    scope = field?.closest("fieldset, [data-form-section-id], form"),
    labelId = input.getAttribute("aria-labelledby") || "",
    label = labelId ? getUniqueElementById(labelId) : undefined;
  if (!(!wrapper?.id
    || !field
    || !scope
    || !input.id
    || getUniqueElementById(input.id) !== input
    || getUniqueElementById(wrapper.id) !== wrapper
    || wrapper.dataset.testId !== wrapper.id
    || 1 !== wrapper.querySelectorAll('input[role="combobox"]').length
    || labelId !== `${wrapper.id}_label`
    || !label
    || !field.contains(label)
    || ![input, wrapper, field, label].every(isElementVisible)
    || input.matches(":disabled")
    || input.readOnly
    || input.closest('[disabled], [readonly], [aria-disabled="true"], [aria-readonly="true"]')))
    return {
      input: input,
      wrapper: wrapper,
      field: field,
      scope: scope,
      label: label,
      labelText: normalizeText(label.textContent),
      value: input.value
    }
}
function isSameFieldDescriptor(descriptor, currentDescriptor) {
  return !!currentDescriptor
    && ["input", "wrapper", "field", "scope", "label", "labelText", "value"].every(key => descriptor[key] === currentDescriptor[key])
}
function getDependentChildField(rule) {
  if (rule.type !== _enums.FIELD_TYPE.SELECT || "Details" !== normalizeText(rule.label)) return;
  let child = describeComboboxField(rule.$input);
  if (!child || "Details" !== child.labelText) return;
  let parsedFields = (0, _eightfoldDependentContext.parseEightfoldDependentFields)([{
    fieldId: child.wrapper.id,
    inputId: child.input.id,
    label: "Details",
    options: rule.options
  }]);
  return parsedFields ? { field: parsedFields[0], child: child } : undefined
}
async function hydrateEightfoldDependentContexts(rules) {
  let timeoutId;
  if (!Array.isArray(rules)) return;
  for (let rule of rules) dependentContextByRule.delete(rule);
  let detailRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.SELECT && "Details" === normalizeText(rule.label));
  if (detailRules.length && "undefined" != typeof location && "undefined" != typeof document)
    try {
      if (!(0,
        _eightfoldDependentContext.isEightfoldDependentApplicationUrl)(location.href)) return;
      let candidates = detailRules.flatMap(detailRule => {
          let dependentField = getDependentChildField(detailRule);
          return dependentField ? [{ rule: detailRule, ...dependentField }] : []
        }),
        fields = (0, _eightfoldDependentContext.parseEightfoldDependentFields)(candidates.map(candidate => candidate.field));
      if (!fields) return;
      let parentsByInputId = new Map;
      for (let labelElement of Array.from(document.querySelectorAll('label[id$="_label"]'))) {
        if ("How did you hear about this position?" !== normalizeText(labelElement.textContent)) continue;
        let parentInput = labelElement.closest('div[class*="field-"], .apply-item')?.querySelector('input[role="combobox"]'),
          parentDescriptor = describeComboboxField(parentInput ?? undefined);
        parentDescriptor && parentsByInputId.set(parentDescriptor.input.id, parentDescriptor)
      }
      if (!parentsByInputId.size) return;
      let initialDocument = document,
        initialUrl = location.href,
        requestedAt = Date.now(),
        response = await Promise.race([
          (0, _messaging.sendToBackground)({ name: "readEightfoldDependentContext", body: { fields: fields } })
            .catch(() => undefined),
          new Promise(resolve => {
            timeoutId = setTimeout(() => resolve(undefined), CONTEXT_READ_TIMEOUT_MS)
          })
        ]),
        respondedAt = Date.now();
      if (!response
        || document !== initialDocument
        || location.href !== initialUrl
        || respondedAt - requestedAt > CONTEXT_READ_TIMEOUT_MS
        || "string" != typeof response.documentId
        || !/^[A-Za-z0-9_-]{1,128}$/.test(response.documentId)
        || !Number.isInteger(response.frameId))
        return;
      let contexts = (0, _eightfoldDependentContext.parseEightfoldDependentContexts)(response.contexts);
      if (!contexts) return;
      for (let context of contexts) {
        let candidate = candidates.find(entry => entry.field.fieldId === context.fieldId && entry.field.inputId === context.inputId),
          parent = parentsByInputId.get(context.parentInputId);
        candidate
          && parent
          && !(context.observedAt < requestedAt - 50)
          && !(context.observedAt > respondedAt + 50)
          && !(respondedAt - context.observedAt > CONTEXT_MAX_AGE_MS)
          && parent.wrapper.id === context.parentFieldId
          && parent.labelText === context.parentLabel
          && normalizeText(parent.value) === context.parentAnswer
          && parent.scope === candidate.child.scope
          && parent.field !== candidate.child.field
          && isSameFieldDescriptor(candidate.child, describeComboboxField(candidate.child.input))
          && isSameFieldDescriptor(parent, describeComboboxField(parent.input))
          && JSON.stringify(candidate.rule.options) === JSON.stringify(candidate.field.options)
          && dependentContextByRule.set(candidate.rule, {
            context: context,
            child: candidate.child,
            parent: parent,
            field: candidate.field,
            document: initialDocument,
            url: initialUrl
          })
      }
    } catch {} finally {
      timeoutId && clearTimeout(timeoutId)
    }
}
function prepareEightfoldDependentContext(rule) {
  let typedRule = rule,
    hasOriginalDescription = originalDescriptionByRule.has(rule),
    originalDescription = hasOriginalDescription ? originalDescriptionByRule.get(rule) : typedRule.description,
    baseRule = typedRule;
  if (hasOriginalDescription) {
    let{ description: _description, ...restRule } = typedRule;
    baseRule = {
      ...restRule,
      ...undefined === originalDescription ? {} : { description: originalDescription }
    }
  }
  let dependentContext = dependentContextByRule.get(rule);
  if (!dependentContext
    || dependentContext.document !== document
    || dependentContext.url !== location.href
    || Date.now() - dependentContext.context.observedAt < -50
    || Date.now() - dependentContext.context.observedAt > CONTEXT_MAX_AGE_MS
    || !isSameFieldDescriptor(
      dependentContext.child,
      describeComboboxField(dependentContext.child.input)
    )
    || !isSameFieldDescriptor(
      dependentContext.parent,
      describeComboboxField(dependentContext.parent.input)
    )
    || dependentContext.parent.scope !== dependentContext.child.scope
    || "false" !== dependentContext.parent.input.getAttribute("aria-expanded")
    || normalizeText(dependentContext.parent.value) !== dependentContext.context.parentAnswer
    || JSON.stringify(typedRule.options) !== JSON.stringify(dependentContext.field.options))
    return baseRule;
  let contextNote = `Confirmed dependent source detail. Current form state: the parent question ${JSON.stringify(dependentContext.context.parentLabel)} has selected answer ${JSON.stringify(dependentContext.context.parentAnswer)}. This form state is not evidence of how the applicant discovered this employer or vacancy. Use relevant applicant facts for this application and the listed choices. Do not reuse another employer's discovery event or select an option only because it is the sole available choice.`,
    preparedRule = {
      ...baseRule,
      description: [originalDescription, contextNote].filter(Boolean).join(" ")
    };
  return originalDescriptionByRule.set(preparedRule, originalDescription),
    dependentContextByRule.set(preparedRule, dependentContext),
    preparedRule
}
