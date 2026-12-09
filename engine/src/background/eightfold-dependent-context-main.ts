export function readEightfoldDependentContextInMainWorld(request) {
  const emptyResult = {
    contexts: []
  };
  if (!request || typeof request.pageUrl !== "string" || request.pageUrl !== location.href || !Array.isArray(request.fields) || request.fields.length > 8) return emptyResult;
  const pageUrl = new URL(location.href);
  if (pageUrl.protocol !== "https:" || pageUrl.username || pageUrl.password || !/^[a-z0-9-]+\.eightfold\.ai$/i.test(pageUrl.hostname) || !(pageUrl.pathname === "/careers/apply" && pageUrl.searchParams.getAll("pid").length === 1 && /^\d+$/.test(pageUrl.searchParams.get("pid") || "") || /^\/careers\/(?:apply\/[A-Za-z0-9_-]+|job\/[A-Za-z0-9_-]+\/apply)\/?$/.test(pageUrl.pathname))) return emptyResult;
  const normalizeText = text => typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
  const normalizeLabel = label => label.toLowerCase().replace(/[?*:]+$/g, "").trim();
  function findUniqueById(root, id) {
    const matches = Array.from(root.querySelectorAll("[id]")).filter(element => element.id === id);
    return matches.length === 1 ? matches[0] : undefined;
  }
  function isVisible(element) {
    if (!function (node) {
      if (!node || !node.isConnected) return false;
      for (let current = node; current; current = current.parentElement) {
        const style = getComputedStyle(current);
        if (current.hidden || current.getAttribute("aria-hidden") === "true" || style.display === "none" || ["hidden", "collapse"].includes(style.visibility)) return false;
      }
      return true;
    }(element) || !element.getClientRects().length) return false;
    for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) if (ancestor.hasAttribute("inert") || getComputedStyle(ancestor).opacity === "0") return false;
    return true;
  }
  function toOptionValue(value) {
    return typeof value === "string" && value.trim() || typeof value === "number" && Number.isFinite(value) ? String(value) : undefined;
  }
  function readOptions(rawOptions, textKey) {
    if (!Array.isArray(rawOptions) || !rawOptions.length) return;
    const options = [];
    for (const rawOption of rawOptions) {
      const value = toOptionValue(rawOption?.value);
      const text = normalizeText(rawOption?.[textKey]);
      if (!value || !text || rawOption.disabled === true) return;
      options.push({
        value,
        text
      });
    }
    if (new Set(options.map(option => option.value)).size === options.length && new Set(options.map(option => option.text)).size === options.length) return options;
  }
  function readSelectField(input) {
    let config;
    let selectProps;
    const ownerDocument = input.ownerDocument;
    const fieldContainer = input.closest("[data-test-id]");
    const fieldWrapper = input.closest('div[class*="field-"], .apply-item');
    const labelledBy = input.getAttribute("aria-labelledby") || "";
    const labelElement = labelledBy ? findUniqueById(ownerDocument, labelledBy) : undefined;
    const scope = fieldWrapper?.closest("fieldset, [data-form-section-id], form");
    if (!fieldContainer?.id || !fieldWrapper || !scope || !input.id || findUniqueById(ownerDocument, input.id) !== input || fieldContainer.dataset.testId !== fieldContainer.id || findUniqueById(ownerDocument, fieldContainer.id) !== fieldContainer || fieldContainer.querySelectorAll('input[role="combobox"]').length !== 1 || !isVisible(input) || !isVisible(fieldContainer) || !isVisible(fieldWrapper) || labelledBy !== `${fieldContainer.id}_label` || !labelElement || !fieldWrapper.contains(labelElement) || !isVisible(labelElement) || input.matches(":disabled") || input.readOnly || input.closest('[disabled], [readonly], [aria-disabled="true"], [aria-readonly="true"]') || !["true", "false"].includes(input.getAttribute("aria-expanded") || "")) return;
    const inputKeys = Object.keys(input);
    const reactPropsKeys = inputKeys.filter(key => key.startsWith("__reactProps$"));
    const reactFiberKeys = inputKeys.filter(key => key.startsWith("__reactFiber$"));
    if (reactPropsKeys.length !== 1 || reactFiberKeys.length !== 1) return;
    const reactProps = input[reactPropsKeys[0]];
    const reactFiber = input[reactFiberKeys[0]];
    if (!reactProps || reactProps.value !== input.value) return;
    const fiberPath = function (stateNode, props, fiber) {
      let match;
      if (!fiber || fiber.stateNode !== stateNode) return;
      const roots = new Set();
      for (const startFiber of [fiber, fiber.alternate].filter(Boolean)) {
        let topFiber = startFiber;
        for (let depth = 0; topFiber?.return && depth < 512; depth++) topFiber = topFiber.return;
        if (topFiber?.tag !== 3 || topFiber.stateNode?.current?.tag !== 3) return;
        roots.add(topFiber.stateNode.current);
      }
      if (roots.size !== 1) return;
      const hostRoot = [...roots][0];
      const stack = [{
        fiber: hostRoot
      }];
      const visited = new Set();
      let fiberCount = 1;
      while (stack.length) {
        const entry = stack.pop();
        if (visited.has(entry.fiber)) return;
        visited.add(entry.fiber);
        if (entry.fiber.stateNode === stateNode) {
          if (match || entry.fiber.memoizedProps !== props) return;
          match = entry;
        }
        for (let child = entry.fiber.child; child; child = child.sibling) {
          if (++fiberCount > 50000) return;
          stack.push(({
            fiber: child,
            parent: entry
          } as any));
        }
      }
      if (!match) return;
      const ancestors = [];
      for (let pathEntry = match; pathEntry; pathEntry = pathEntry.parent) ancestors.push(pathEntry.fiber);
      return {
        root: hostRoot,
        ancestors
      };
    }(input, reactProps, reactFiber);
    if (!fiberPath) return;
    let isInsideContainer = false;
    for (const ancestorFiber of fiberPath.ancestors.slice(0, 40)) {
      if (ancestorFiber.stateNode === fieldContainer) isInsideContainer = true;
      const fiberProps = ancestorFiber.memoizedProps;
      if (fiberProps && isInsideContainer) {
        if (fiberProps.id === fieldContainer.id && Array.isArray(fiberProps.options)) {
          if (selectProps && selectProps !== fiberProps) return;
          selectProps = fiberProps;
        }
        if (fiberProps.name === fieldContainer.id && typeof fiberProps.questionId === "string") {
          const questionConfig = function (questionProps, name) {
            if (questionProps.name !== name || questionProps.type !== "select" || typeof questionProps.questionId !== "string" || !questionProps.questionId || questionProps.questionIdGenerated !== false || !normalizeText(questionProps.label) || !Array.isArray(questionProps.rules) || questionProps.rules.length !== 0 || questionProps.dependencies !== undefined && (!Array.isArray(questionProps.dependencies) || questionProps.dependencies.some(dependency => typeof dependency !== "string"))) return;
            const choices = readOptions(questionProps.selectOptions?.choices, "label");
            if (!choices) return;
            const dependencies = questionProps.dependencies || [];
            const parentDependencies = questionProps.parentDependencies || [];
            if (!(!Array.isArray(parentDependencies) || parentDependencies.some(parentDependency => typeof parentDependency?.questionId !== "string" || !parentDependency.questionId || !Array.isArray(parentDependency.values) || parentDependency.values.length !== 1 || parentDependency.values.some(dependencyValue => toOptionValue(dependencyValue) === undefined)))) return {
              name,
              label: normalizeText(questionProps.label),
              questionId: questionProps.questionId,
              hasDependents: questionProps.hasDependents === true,
              dependencies,
              parentDependencies: parentDependencies.map(parentDependency => ({
                questionId: parentDependency.questionId,
                values: parentDependency.values.map(String)
              })),
              choices
            };
          }(fiberProps, fieldContainer.id);
          if (!questionConfig || config && JSON.stringify(config) !== JSON.stringify(questionConfig)) return;
          config = questionConfig;
        }
      }
    }
    if (!config || normalizeText(labelElement.textContent) !== config.label || !selectProps || selectProps.multiple !== false || selectProps.disabled === true || typeof selectProps.onOptionsChange !== "function") return;
    const options = readOptions(selectProps.options, "text");
    if (!options || JSON.stringify(options) !== JSON.stringify(config.choices) || selectProps.options.some(option => typeof option.selected !== "boolean")) return;
    const selectedOptions = selectProps.options.filter(option => option.selected);
    if (!(selectedOptions.length > 1 || selectedOptions.length === 0 && normalizeText(input.value)) && (selectedOptions.length !== 1 || normalizeText(selectedOptions[0].text) === normalizeText(input.value))) return {
      input,
      field: fieldWrapper,
      scope,
      root: fiberPath.root,
      config,
      selected: selectedOptions.length ? {
        value: String(selectedOptions[0].value),
        text: normalizeText(selectedOptions[0].text)
      } : undefined
    };
  }
  const allowedParentAnswers = ["Other", "Professional Association", "Job Board/Job Search Site", "Career Fair/Recruiting Event", "Company Website", "Digital/Online Advertisement", "Referral", "University/College", "Military Transition Programme", "Email Campaign/Newsletter", "Recruiter Outreach", "Social Media", "Agency", "Print Advertisement"];
  const contexts = [];
  const seenInputIds = new Set();
  for (const field of request.fields) {
    if (!field || field.label !== "Details" || !/^[A-Za-z0-9_.:-]{1,200}$/.test(field.inputId) || !/^[A-Za-z0-9_.:-]{1,200}$/.test(field.fieldId) || seenInputIds.has(field.inputId) || !Array.isArray(field.options) || !field.options.length || field.options.length > 100 || field.options.some(option => typeof option !== "string" || !option.trim() || option.length > 256)) return emptyResult;
    seenInputIds.add(field.inputId);
    const detailsInput = findUniqueById(document, field.inputId);
    if (!detailsInput || detailsInput.tagName !== "INPUT" || detailsInput.closest("[data-test-id]")?.id !== field.fieldId) continue;
    const parentSelect = function (rule) {
      if (rule.type !== "select" || normalizeLabel(rule.label) !== "details") return;
      const comboboxInput = rule.$input;
      if (!comboboxInput || comboboxInput.tagName !== "INPUT" || comboboxInput.getAttribute("role") !== "combobox") return;
      const detailsField = readSelectField(comboboxInput);
      if (!detailsField || normalizeLabel(detailsField.config.label) !== "details" || detailsField.config.parentDependencies.length !== 1 || detailsField.config.dependencies.length !== 1 || !Array.isArray(rule.options) || JSON.stringify(rule.options.map(normalizeText)) !== JSON.stringify(detailsField.config.choices.map(choice => choice.text))) return;
      const parentContainer = findUniqueById(comboboxInput.ownerDocument, detailsField.config.dependencies[0]);
      const parentInput = parentContainer?.querySelector('input[role="combobox"]');
      if (!parentInput) return;
      const parentField = readSelectField(parentInput);
      const parentDependency = detailsField.config.parentDependencies[0];
      if (parentField && parentField.root === detailsField.root && parentField.scope === detailsField.scope && parentField.field !== detailsField.field && parentField.input.getAttribute("aria-expanded") === "false" && parentField.input.getAttribute("aria-invalid") !== "true" && parentField.config.hasDependents && parentField.config.questionId === parentDependency.questionId && parentField.config.name === detailsField.config.dependencies[0] && normalizeLabel(parentField.config.label) === "how did you hear about this position" && parentField.selected && parentDependency.values.includes(parentField.selected.value)) return parentField;
    }({
      type: "select",
      label: "Details",
      options: field.options,
      $input: detailsInput
    });
    if (parentSelect?.selected && parentSelect.config.label === "How did you hear about this position?" && allowedParentAnswers.includes(parentSelect.selected.text)) contexts.push({
      fieldId: field.fieldId,
      inputId: field.inputId,
      parentFieldId: parentSelect.config.name,
      parentInputId: parentSelect.input.id,
      parentLabel: parentSelect.config.label,
      parentAnswer: parentSelect.selected.text,
      observedAt: Date.now()
    });
  }
  return contexts.length <= 8 ? {
    contexts
  } : emptyResult;
}
