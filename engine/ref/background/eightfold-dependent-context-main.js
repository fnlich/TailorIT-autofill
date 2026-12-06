var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readEightfoldDependentContextInMainWorld(request) {
  let emptyResult = { contexts: [] };
  if (!request
    || "string" != typeof request.pageUrl
    || request.pageUrl !== location.href
    || !Array.isArray(request.fields)
    || request.fields.length > 8)
    return emptyResult;
  let pageUrl = new URL(location.href);
  if ("https:" !== pageUrl.protocol
    || pageUrl.username
    || pageUrl.password
    || !/^[a-z0-9-]+\.eightfold\.ai$/i.test(pageUrl.hostname)
    || !("/careers/apply" === pageUrl.pathname
        && 1 === pageUrl.searchParams.getAll("pid").length
        && /^\d+$/.test(pageUrl.searchParams.get("pid") || "")
      || /^\/careers\/(?:apply\/[A-Za-z0-9_-]+|job\/[A-Za-z0-9_-]+\/apply)\/?$/.test(pageUrl.pathname)))
    return emptyResult;
  let normalizeText = text => "string" == typeof text ? text.replace(/\s+/g, " ").trim() : "",
    normalizeLabel = label => label.toLowerCase().replace(/[?*:]+$/g, "").trim();
  function findUniqueById(root, id) {
    let matches = Array.from(root.querySelectorAll("[id]")).filter(element => element.id === id);
    return 1 === matches.length ? matches[0] : undefined
  }
  function isVisible(element) {
    if (!function (node) {
        if (!node || !node.isConnected) return false;
        for (let current = node; current; current = current.parentElement) {
          let style = getComputedStyle(current);
          if (current.hidden
            || "true" === current.getAttribute("aria-hidden")
            || "none" === style.display
            || ["hidden", "collapse"].includes(style.visibility))
            return false
        }
        return true
      }(element)
      || !element.getClientRects().length)
      return false;
    for (let ancestor = element; ancestor; ancestor = ancestor.parentElement)
      if (ancestor.hasAttribute("inert") || "0" === getComputedStyle(ancestor).opacity) return false;
    return true
  }
  function toOptionValue(value) {
    return "string" == typeof value && value.trim() || "number" == typeof value && Number.isFinite(value) ? String(value) : undefined
  }
  function readOptions(rawOptions, textKey) {
    if (!Array.isArray(rawOptions) || !rawOptions.length) return;
    let options = [];
    for (let rawOption of rawOptions) {
      let value = toOptionValue(rawOption?.value),
        text = normalizeText(rawOption?.[textKey]);
      if (!value || !text || true === rawOption.disabled) return;
      options.push({ value: value, text: text })
    }
    if (new Set(options.map(option => option.value)).size === options.length
      && new Set(options.map(option => option.text)).size === options.length)
      return options
  }
  function readSelectField(input) {
    let config, selectProps;
    let ownerDocument = input.ownerDocument,
      fieldContainer = input.closest("[data-test-id]"),
      fieldWrapper = input.closest('div[class*="field-"], .apply-item'),
      labelledBy = input.getAttribute("aria-labelledby") || "",
      labelElement = labelledBy ? findUniqueById(ownerDocument, labelledBy) : undefined,
      scope = fieldWrapper?.closest("fieldset, [data-form-section-id], form");
    if (!fieldContainer?.id
      || !fieldWrapper
      || !scope
      || !input.id
      || findUniqueById(ownerDocument, input.id) !== input
      || fieldContainer.dataset.testId !== fieldContainer.id
      || findUniqueById(ownerDocument, fieldContainer.id) !== fieldContainer
      || 1 !== fieldContainer.querySelectorAll('input[role="combobox"]').length
      || !isVisible(input)
      || !isVisible(fieldContainer)
      || !isVisible(fieldWrapper)
      || labelledBy !== `${fieldContainer.id}_label`
      || !labelElement
      || !fieldWrapper.contains(labelElement)
      || !isVisible(labelElement)
      || input.matches(":disabled")
      || input.readOnly
      || input.closest('[disabled], [readonly], [aria-disabled="true"], [aria-readonly="true"]')
      || !["true", "false"].includes(input.getAttribute("aria-expanded") || ""))
      return;
    let inputKeys = Object.keys(input),
      reactPropsKeys = inputKeys.filter(key => key.startsWith("__reactProps$")),
      reactFiberKeys = inputKeys.filter(key => key.startsWith("__reactFiber$"));
    if (1 !== reactPropsKeys.length || 1 !== reactFiberKeys.length) return;
    let reactProps = input[reactPropsKeys[0]],
      reactFiber = input[reactFiberKeys[0]];
    if (!reactProps || reactProps.value !== input.value) return;
    let fiberPath = function (stateNode, props, fiber) {
      let match;
      if (!fiber || fiber.stateNode !== stateNode) return;
      let roots = new Set;
      for (let startFiber of [fiber, fiber.alternate].filter(Boolean)) {
        let topFiber = startFiber;
        for (let depth = 0; topFiber?.return && depth < 512; depth++) topFiber = topFiber.return;
        if (topFiber?.tag !== 3 || topFiber.stateNode?.current?.tag !== 3) return;
        roots.add(topFiber.stateNode.current)
      }
      if (1 !== roots.size) return;
      let hostRoot = [...roots][0],
        stack = [{ fiber: hostRoot }],
        visited = new Set,
        fiberCount = 1;
      for (; stack.length;) {
        let entry = stack.pop();
        if (visited.has(entry.fiber)) return;
        if (visited.add(entry.fiber), entry.fiber.stateNode === stateNode) {
          if (match || entry.fiber.memoizedProps !== props) return;
          match = entry
        }
        for (let child = entry.fiber.child; child; child = child.sibling) {
          if (++fiberCount > 5e4) return;
          stack.push({ fiber: child, parent: entry })
        }
      }
      if (!match) return;
      let ancestors = [];
      for (let pathEntry = match; pathEntry; pathEntry = pathEntry.parent)
        ancestors.push(pathEntry.fiber);
      return { root: hostRoot, ancestors: ancestors }
    }(
      input,
      reactProps,
      reactFiber
    );
    if (!fiberPath) return;
    let isInsideContainer = false;
    for (let ancestorFiber of fiberPath.ancestors.slice(0, 40)) {
      ancestorFiber.stateNode === fieldContainer && (isInsideContainer = true);
      let fiberProps = ancestorFiber.memoizedProps;
      if (fiberProps && isInsideContainer) {
        if (fiberProps.id === fieldContainer.id && Array.isArray(fiberProps.options)) {
          if (selectProps && selectProps !== fiberProps) return;
          selectProps = fiberProps
        }
        if (fiberProps.name === fieldContainer.id && "string" == typeof fiberProps.questionId) {
          let questionConfig = function (questionProps, name) {
            if (questionProps.name !== name
              || "select" !== questionProps.type
              || "string" != typeof questionProps.questionId
              || !questionProps.questionId
              || false !== questionProps.questionIdGenerated
              || !normalizeText(questionProps.label)
              || !Array.isArray(questionProps.rules)
              || 0 !== questionProps.rules.length
              || undefined !== questionProps.dependencies
                && (!Array.isArray(questionProps.dependencies)
                  || questionProps.dependencies.some(dependency => "string" != typeof dependency)))
              return;
            let choices = readOptions(questionProps.selectOptions?.choices, "label");
            if (!choices) return;
            let dependencies = questionProps.dependencies || [],
              parentDependencies = questionProps.parentDependencies || [];
            if (!(!Array.isArray(parentDependencies)
              || parentDependencies.some(parentDependency => "string" != typeof parentDependency?.questionId
                || !parentDependency.questionId
                || !Array.isArray(parentDependency.values)
                || 1 !== parentDependency.values.length
                || parentDependency.values.some(dependencyValue => undefined === toOptionValue(dependencyValue)))))
              return {
                name: name,
                label: normalizeText(questionProps.label),
                questionId: questionProps.questionId,
                hasDependents: true === questionProps.hasDependents,
                dependencies: dependencies,
                parentDependencies: parentDependencies.map(parentDependency => ({
                  questionId: parentDependency.questionId,
                  values: parentDependency.values.map(String)
                })),
                choices: choices
              }
          }(
            fiberProps,
            fieldContainer.id
          );
          if (!questionConfig || config && JSON.stringify(config) !== JSON.stringify(questionConfig)) return;
          config = questionConfig
        }
      }
    }
    if (!config
      || normalizeText(labelElement.textContent) !== config.label
      || !selectProps
      || false !== selectProps.multiple
      || true === selectProps.disabled
      || "function" != typeof selectProps.onOptionsChange)
      return;
    let options = readOptions(selectProps.options, "text");
    if (!options
      || JSON.stringify(options) !== JSON.stringify(config.choices)
      || selectProps.options.some(option => "boolean" != typeof option.selected))
      return;
    let selectedOptions = selectProps.options.filter(option => option.selected);
    if (!(selectedOptions.length > 1 || 0 === selectedOptions.length && normalizeText(input.value))
      && (1 !== selectedOptions.length || normalizeText(selectedOptions[0].text) === normalizeText(input.value)))
      return {
        input: input,
        field: fieldWrapper,
        scope: scope,
        root: fiberPath.root,
        config: config,
        selected: selectedOptions.length
          ? {
            value: String(selectedOptions[0].value),
            text: normalizeText(selectedOptions[0].text)
          }
          : undefined
      }
  }
  let allowedParentAnswers = [
      "Other", "Professional Association", "Job Board/Job Search Site", "Career Fair/Recruiting Event",
      "Company Website", "Digital/Online Advertisement", "Referral", "University/College",
      "Military Transition Programme", "Email Campaign/Newsletter", "Recruiter Outreach", "Social Media",
      "Agency", "Print Advertisement"
    ],
    contexts = [],
    seenInputIds = new Set;
  for (let field of request.fields) {
    if (!field
      || "Details" !== field.label
      || !/^[A-Za-z0-9_.:-]{1,200}$/.test(field.inputId)
      || !/^[A-Za-z0-9_.:-]{1,200}$/.test(field.fieldId)
      || seenInputIds.has(field.inputId)
      || !Array.isArray(field.options)
      || !field.options.length
      || field.options.length > 100
      || field.options.some(option => "string" != typeof option || !option.trim() || option.length > 256))
      return emptyResult;
    seenInputIds.add(field.inputId);
    let detailsInput = findUniqueById(document, field.inputId);
    if (!detailsInput || "INPUT" !== detailsInput.tagName || detailsInput.closest("[data-test-id]")?.id !== field.fieldId) continue;
    let parentSelect = function (rule) {
      if ("select" !== rule.type || "details" !== normalizeLabel(rule.label)) return;
      let comboboxInput = rule.$input;
      if (!comboboxInput || "INPUT" !== comboboxInput.tagName || "combobox" !== comboboxInput.getAttribute("role")) return;
      let detailsField = readSelectField(comboboxInput);
      if (!detailsField
        || "details" !== normalizeLabel(detailsField.config.label)
        || 1 !== detailsField.config.parentDependencies.length
        || 1 !== detailsField.config.dependencies.length
        || !Array.isArray(rule.options)
        || JSON.stringify(rule.options.map(normalizeText)) !== JSON.stringify(detailsField.config.choices.map(choice => choice.text)))
        return;
      let parentContainer = findUniqueById(comboboxInput.ownerDocument, detailsField.config.dependencies[0]),
        parentInput = parentContainer?.querySelector('input[role="combobox"]');
      if (!parentInput) return;
      let parentField = readSelectField(parentInput),
        parentDependency = detailsField.config.parentDependencies[0];
      if (parentField
        && parentField.root === detailsField.root
        && parentField.scope === detailsField.scope
        && parentField.field !== detailsField.field
        && "false" === parentField.input.getAttribute("aria-expanded")
        && "true" !== parentField.input.getAttribute("aria-invalid")
        && parentField.config.hasDependents
        && parentField.config.questionId === parentDependency.questionId
        && parentField.config.name === detailsField.config.dependencies[0]
        && "how did you hear about this position" === normalizeLabel(parentField.config.label)
        && parentField.selected
        && parentDependency.values.includes(parentField.selected.value))
        return parentField
    }({
      type: "select",
      label: "Details",
      options: field.options,
      $input: detailsInput
    });
    parentSelect?.selected
      && "How did you hear about this position?" === parentSelect.config.label
      && allowedParentAnswers.includes(parentSelect.selected.text)
      && contexts.push({
        fieldId: field.fieldId,
        inputId: field.inputId,
        parentFieldId: parentSelect.config.name,
        parentInputId: parentSelect.input.id,
        parentLabel: parentSelect.config.label,
        parentAnswer: parentSelect.selected.text,
        observedAt: Date.now()
      })
  }
  return contexts.length <= 8 ? { contexts: contexts } : emptyResult
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readEightfoldDependentContextInMainWorld",
    () => readEightfoldDependentContextInMainWorld
  )
