export function readOracleConditionalQuestionInMainWorld(question) {
  const createNotHiddenResult = () => ({
    hidden: false
  });
  const unwrapObservable = observable => typeof observable === "function" ? observable.peek?.() : observable;
  const normalizeText = text => text.replace(/\u00a0/g, " ").replace(/\s+/g, " ").replace(/\s*\/\s*/g, " / ").replace(/\s*\*\s*/g, "").trim().toLowerCase();
  const getLabelVariants = rawLabel => [normalizeText(rawLabel), normalizeText(rawLabel.replace(/[\r\n]/g, ""))];
  const isVisible = element => element.isConnected && !element.closest('[hidden], [aria-hidden="true"], [inert]') && element.checkVisibility({
    checkOpacity: true,
    checkVisibilityCSS: true
  }) && element.getClientRects().length > 0;
  try {
    if (!question || typeof question.blockId !== "string" || !/^\d{6,20}$/.test(question.blockId) || typeof question.label !== "string" || !question.label.trim() || question.label.length > 8000 || !Array.isArray(question.options) || (question.textFieldName !== undefined ? typeof question.textFieldName !== "string" || !/^\d{6,20}$/.test(question.textFieldName) || question.options.length !== 0 : question.options.length < 2) || question.options.length > 100 || question.options.some(option => typeof option !== "string" || !option.trim() || option.length > 500)) return createNotHiddenResult();
    const normalizedOptions = question.options.map(normalizeText);
    if (new Set(normalizedOptions).size !== normalizedOptions.length) return createNotHiddenResult();
    const matchingBlocks = Array.from(document.querySelectorAll("apply-flow-block")).filter(block => block.classList.contains(question.blockId));
    if (matchingBlocks.length !== 1 || !isVisible(matchingBlocks[0])) return createNotHiddenResult();
    const applyFlowBlock = matchingBlocks[0];
    const normalizedLabel = normalizeText(question.label);
    if (Array.from(applyFlowBlock.querySelectorAll(".input-row__label")).some(labelElement => isVisible(labelElement) && getLabelVariants(labelElement.textContent || "").includes(normalizedLabel))) return createNotHiddenResult();
    const conditionalForms = [];
    const seenViewModels = new Set();
    const formBuilders = Array.from(applyFlowBlock.querySelectorAll("form-builder")).filter(formBuilder => formBuilder.closest("apply-flow-block") === applyFlowBlock && isVisible(formBuilder));
    if (formBuilders.length !== 1) return createNotHiddenResult();
    for (const formBuilderElement of formBuilders) for (const koKey of Object.keys(formBuilderElement).filter(key => key.startsWith("__ko__"))) for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(Object.getOwnPropertyDescriptor(formBuilderElement, koKey)?.value || {}))) {
      const bindingContext = descriptor.value?.context;
      for (const viewModel of [bindingContext?.$data, bindingContext?.$component]) {
        if (!viewModel || seenViewModels.has(viewModel) || (seenViewModels.add(viewModel), !Object.prototype.hasOwnProperty.call(viewModel, "conditioningQuestions") || String(unwrapObservable(viewModel.blockId)) !== question.blockId)) continue;
        const form = unwrapObservable(viewModel.form);
        const formElements = unwrapObservable(form?.elements);
        if (!Array.isArray(formElements) || formElements.length > 200) return createNotHiddenResult();
        conditionalForms.push({
          elements: formElements,
          valid: unwrapObservable(form?.isValid)
        });
      }
    }
    if (conditionalForms.length !== 1) return createNotHiddenResult();
    const matchingElements = conditionalForms[0].elements.filter(formElement => typeof unwrapObservable(formElement.label) === "string" && getLabelVariants(unwrapObservable(formElement.label)).includes(normalizedLabel));
    if (matchingElements.length !== 1) return createNotHiddenResult();
    const questionElement = matchingElements[0];
    const elementOptions = unwrapObservable(questionElement.options);
    const optionsKeys = unwrapObservable(questionElement.optionsKeys) || {
      label: "meaning",
      value: "lookupCode"
    };
    if (question.textFieldName !== undefined) return {
      hidden: String(unwrapObservable(questionElement.name)) === question.textFieldName && unwrapObservable(questionElement.component) === "textarea-form-element" && unwrapObservable(questionElement.isHidden) === true && elementOptions === undefined && (unwrapObservable(questionElement.isValid) === true || unwrapObservable(questionElement.isValidElement) === true && conditionalForms[0].valid === true)
    };
    if (!/^\d{6,20}$/.test(String(unwrapObservable(questionElement.name))) || unwrapObservable(questionElement.isHidden) !== true || unwrapObservable(questionElement.isValid) !== true || typeof optionsKeys.label !== "string" || typeof optionsKeys.value !== "string" || !Array.isArray(elementOptions) || elementOptions.length !== normalizedOptions.length) return createNotHiddenResult();
    const optionLabels = elementOptions.map(elementOption => unwrapObservable(elementOption?.[optionsKeys.label]));
    if (optionLabels.some(optionLabel => typeof optionLabel !== "string")) return createNotHiddenResult();
    const optionValues = elementOptions.map(optionItem => unwrapObservable(optionItem?.[optionsKeys.value]));
    if (optionValues.some(optionValue => !["string", "number"].includes(typeof optionValue) || String(optionValue).trim() === "") || new Set(optionValues.map(String)).size !== optionValues.length) return createNotHiddenResult();
    const normalizedOptionLabels = optionLabels.map(normalizeText);
    return {
      hidden: new Set(normalizedOptionLabels).size === normalizedOptionLabels.length && normalizedOptionLabels.every(normalizedOptionLabel => normalizedOptions.includes(normalizedOptionLabel))
    };
  } catch {
    return createNotHiddenResult();
  }
}
