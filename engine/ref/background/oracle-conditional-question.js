var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readOracleConditionalQuestionInMainWorld(question) {
  let createNotHiddenResult = () => ({ hidden: false }),
    unwrapObservable = observable => "function" == typeof observable ? observable.peek?.() : observable,
    normalizeText = text => text
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .replace(/\s*\/\s*/g, " / ")
      .replace(
        /\s*\*\s*/g,
        ""
      )
      .trim()
      .toLowerCase(),
    getLabelVariants = rawLabel => [normalizeText(rawLabel), normalizeText(rawLabel.replace(/[\r\n]/g, ""))],
    isVisible = element => element.isConnected
      && !element.closest('[hidden], [aria-hidden="true"], [inert]')
      && element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
      && element.getClientRects().length > 0;
  try {
    if (!question
      || "string" != typeof question.blockId
      || !/^\d{6,20}$/.test(question.blockId)
      || "string" != typeof question.label
      || !question.label.trim()
      || question.label.length > 8e3
      || !Array.isArray(question.options)
      || (undefined !== question.textFieldName
        ? "string" != typeof question.textFieldName
          || !/^\d{6,20}$/.test(question.textFieldName)
          || 0 !== question.options.length
        : question.options.length < 2)
      || question.options.length > 100
      || question.options.some(option => "string" != typeof option || !option.trim() || option.length > 500))
      return createNotHiddenResult();
    let normalizedOptions = question.options.map(normalizeText);
    if (new Set(normalizedOptions).size !== normalizedOptions.length) return createNotHiddenResult();
    let matchingBlocks = Array.from(document.querySelectorAll("apply-flow-block"))
      .filter(block => block.classList.contains(question.blockId));
    if (1 !== matchingBlocks.length || !isVisible(matchingBlocks[0])) return createNotHiddenResult();
    let applyFlowBlock = matchingBlocks[0],
      normalizedLabel = normalizeText(question.label);
    if (Array.from(applyFlowBlock.querySelectorAll(".input-row__label"))
      .some(labelElement => isVisible(labelElement) && getLabelVariants(labelElement.textContent || "").includes(normalizedLabel)))
      return createNotHiddenResult();
    let conditionalForms = [],
      seenViewModels = new Set,
      formBuilders = Array.from(applyFlowBlock.querySelectorAll("form-builder"))
        .filter(formBuilder => formBuilder.closest("apply-flow-block") === applyFlowBlock && isVisible(formBuilder));
    if (1 !== formBuilders.length) return createNotHiddenResult();
    for (let formBuilderElement of formBuilders)
      for (let koKey of Object.keys(formBuilderElement).filter(key => key.startsWith("__ko__")))
        for (let descriptor of Object.values(Object.getOwnPropertyDescriptors(Object.getOwnPropertyDescriptor(formBuilderElement, koKey)?.value || {}))) {
          let bindingContext = descriptor.value?.context;
          for (let viewModel of [bindingContext?.$data, bindingContext?.$component]) {
            if (!viewModel
              || seenViewModels.has(viewModel)
              || (seenViewModels.add(viewModel),
                !Object.prototype.hasOwnProperty.call(viewModel, "conditioningQuestions")
                  || String(unwrapObservable(viewModel.blockId)) !== question.blockId))
              continue;
            let form = unwrapObservable(viewModel.form),
              formElements = unwrapObservable(form?.elements);
            if (!Array.isArray(formElements) || formElements.length > 200) return createNotHiddenResult();
            conditionalForms.push({ elements: formElements, valid: unwrapObservable(form?.isValid) })
          }
        }
    if (1 !== conditionalForms.length) return createNotHiddenResult();
    let matchingElements = conditionalForms[0].elements.filter(formElement => "string" == typeof unwrapObservable(formElement.label)
      && getLabelVariants(unwrapObservable(formElement.label)).includes(normalizedLabel));
    if (1 !== matchingElements.length) return createNotHiddenResult();
    let questionElement = matchingElements[0],
      elementOptions = unwrapObservable(questionElement.options),
      optionsKeys = unwrapObservable(questionElement.optionsKeys) || { label: "meaning", value: "lookupCode" };
    if (undefined !== question.textFieldName)
      return {
        hidden: String(unwrapObservable(questionElement.name)) === question.textFieldName
          && "textarea-form-element" === unwrapObservable(questionElement.component)
          && true === unwrapObservable(questionElement.isHidden)
          && undefined === elementOptions
          && (true === unwrapObservable(questionElement.isValid)
            || true === unwrapObservable(questionElement.isValidElement) && true === conditionalForms[0].valid)
      };
    if (!/^\d{6,20}$/.test(String(unwrapObservable(questionElement.name)))
      || true !== unwrapObservable(questionElement.isHidden)
      || true !== unwrapObservable(questionElement.isValid)
      || "string" != typeof optionsKeys.label
      || "string" != typeof optionsKeys.value
      || !Array.isArray(elementOptions)
      || elementOptions.length !== normalizedOptions.length)
      return createNotHiddenResult();
    let optionLabels = elementOptions.map(elementOption => unwrapObservable(elementOption?.[optionsKeys.label]));
    if (optionLabels.some(optionLabel => "string" != typeof optionLabel)) return createNotHiddenResult();
    let optionValues = elementOptions.map(optionItem => unwrapObservable(optionItem?.[optionsKeys.value]));
    if (optionValues.some(optionValue => !["string", "number"].includes(typeof optionValue) || "" === String(optionValue).trim())
      || new Set(optionValues.map(String)).size !== optionValues.length)
      return createNotHiddenResult();
    let normalizedOptionLabels = optionLabels.map(normalizeText);
    return {
      hidden: new Set(normalizedOptionLabels).size === normalizedOptionLabels.length
        && normalizedOptionLabels.every(normalizedOptionLabel => normalizedOptions.includes(normalizedOptionLabel))
    }
  } catch {
    return createNotHiddenResult()
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readOracleConditionalQuestionInMainWorld",
    () => readOracleConditionalQuestionInMainWorld
  )
