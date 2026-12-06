var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "readOraclePillSelection", () => readOraclePillSelection),
  parcelHelpers.export(
    exports,
    "hasCommittedOracleCheckboxGroup",
    () => hasCommittedOracleCheckboxGroup
  ),
  parcelHelpers.export(
    exports,
    "captureOracleTextProgressScopes",
    () => captureOracleTextProgressScopes
  ),
  parcelHelpers.export(exports, "isStaticSelectControl", () => isStaticSelectControl),
  parcelHelpers.export(
    exports,
    "bindOracleCommittedFieldProgress",
    () => bindOracleCommittedFieldProgress
  ),
  parcelHelpers.export(exports, "readOracleSelectCommit", () => readOracleSelectCommit);
var _messaging = require("@plasmohq/messaging"),
  _enums = require("~core/enums"),
  _fieldLabel = require("~utils/fieldLabel"),
  _checkboxState = require("./checkbox-state"),
  _textInput = require("./text-input"),
  _questionLabel = require("./question-label");
function isOracleElementVisible(element) {
  if (!element.isConnected
    || element.closest('.input-row--invisible, [hidden], [aria-hidden="true"], [inert]')
    || element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false)
    return false;
  let rect = element.getBoundingClientRect(),
    computedStyle = element.ownerDocument.defaultView?.getComputedStyle(element);
  return rect.width > 0
    && rect.height > 0
    && !!computedStyle
    && "none" !== computedStyle.display
    && "hidden" !== computedStyle.visibility
    && "0" !== computedStyle.opacity
}
function readOraclePillSelection(pillsContainer) {
  if (!pillsContainer?.classList?.contains("cx-select-pills-container")
    || !["list", "radiogroup"].includes(pillsContainer.getAttribute("role") || "")
    || !isOracleElementVisible(pillsContainer))
    return null;
  let inputRow = pillsContainer.closest(".input-row");
  if (!inputRow
    || !isOracleElementVisible(inputRow)
    || inputRow.classList.contains("input-row--invalid")
    || pillsContainer.closest('[aria-invalid="true"]'))
    return null;
  let rowContainers = Array.from(inputRow.querySelectorAll(".cx-select-pills-container"))
    .filter(container => container.closest(".input-row") === inputRow);
  if (1 !== rowContainers.length || rowContainers[0] !== pillsContainer) return null;
  let pillButtons = Array.from(pillsContainer.querySelectorAll("button.cx-select-pill-section"))
    .filter(button => button.closest(".cx-select-pills-container") === pillsContainer);
  if (!pillButtons.length) return null;
  let selectedValues = [];
  for (let pillButton of pillButtons) {
    let isSelected = pillButton.classList.contains("cx-select-pill-section--selected");
    for (let ariaAttribute of ["aria-checked", "aria-pressed", "aria-selected"]) {
      let ariaValue = pillButton.getAttribute(ariaAttribute);
      if (null !== ariaValue && ariaValue !== String(isSelected)) return null
    }
    if (!isSelected) continue;
    let pillNames = Array.from(pillButton.querySelectorAll(".cx-select-pill-name"))
        .filter(nameElement => nameElement.closest("button") === pillButton),
      pillName = pillNames[0]?.textContent?.replace(/\s+/g, " ").trim();
    if (1 !== pillNames.length
      || !pillName
      || !isOracleElementVisible(pillButton)
      || "true" === pillButton.getAttribute("aria-invalid")) return null;
    selectedValues.push(pillName)
  }
  return new Set(selectedValues).size !== selectedValues.length
    || "radiogroup" === pillsContainer.getAttribute("role") && selectedValues.length > 1
    ? null
    : { selectedValues: selectedValues, committed: selectedValues.length > 0 }
}
function readOracleChoiceGroup(inputRow, inputType) {
  if (!inputRow.matches(".input-row.input-row--radiogroup")) return null;
  let inputs = Array.from(inputRow.querySelectorAll('input[type="checkbox"], input[type="radio"]'))
    .filter(candidate => candidate.closest(".input-row") === inputRow);
  if (!inputs.length
    || inputs.some(candidate => candidate.type !== inputType)
    || 1 === inputs.length && "radio" !== inputType
    || "radio" === inputType
      && ("radiogroup" !== inputRow.getAttribute("role")
        || !inputs[0].name
        || inputs.some(candidate => candidate.name !== inputs[0].name)))
    return null;
  let labels = [], buttons = [], options = [];
  for (let input of inputs) {
    let inputLabels = Array.from(input.labels || []),
      label = inputLabels[0];
    if (!input.id
      || input.ownerDocument.getElementById(input.id) !== input
      || 1 !== inputLabels.length
      || !label.classList.contains(`apply-flow-input-${inputType}`)
      || label.htmlFor !== input.id
      || label.control !== input
      || label.closest(".input-row") !== inputRow
      || input.parentElement !== label.parentElement
      || input.nextElementSibling !== label)
      return null;
    let labelButtons = Array.from(label.querySelectorAll(`.apply-flow-input-${inputType}__button`)),
      optionText = (0, _fieldLabel.normalizeFieldLabel)(label.textContent);
    if (1 !== labelButtons.length || !optionText || "radio" === inputType && labelButtons[0].parentElement !== label) return null;
    labels.push(label),
      buttons.push(labelButtons[0]),
      options.push(optionText)
  }
  return new Set(inputs.map(choiceInput => choiceInput.id)).size !== inputs.length || new Set(options).size !== options.length
    ? null
    : {
      inputs: inputs,
      labels: labels,
      buttons: buttons,
      options: options,
      identity: JSON.stringify(inputs.map((choiceInput, index) => [choiceInput.id, choiceInput.name, choiceInput.value, options[index]]))
    }
}
function readOracleCheckboxGroup(inputRow) {
  return readOracleChoiceGroup(inputRow, "checkbox")
}
function isRadioGroupCommitted(inputRow) {
  let radioGroup = readOracleChoiceGroup(inputRow, "radio");
  return !(!radioGroup
      || !isOracleElementVisible(inputRow)
      || inputRow.classList.contains("input-row--invalid")
      || inputRow.closest('[aria-invalid="true"]'))
    && 1 === radioGroup.inputs.filter(input => input.checked).length
    && radioGroup.inputs.every((input, index) => {
      let label = radioGroup.labels[index],
        button = radioGroup.buttons[index];
      if (!isOracleElementVisible(label)
        || !input.validity.valid
        || !/\bchecked\s*:/.test(input.getAttribute("data-bind") || "")
        || !/\bcheckedValue\s*:/.test(input.getAttribute("data-bind") || "")
        || button.matches("[hidden], [inert], .input-row--invisible")
        || button.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false)
        return false;
      let rect = button.getBoundingClientRect(),
        computedStyle = button.ownerDocument.defaultView?.getComputedStyle(button);
      if (!computedStyle
        || rect.width <= 0
        || rect.height <= 0
        || "none" === computedStyle.display
        || "visible" !== computedStyle.visibility
        || "0" === computedStyle.opacity)
        return false;
      let dataBind = button.getAttribute("data-bind") || "",
        hasCheckedClass = button.classList.contains("apply-flow-input-radio__button--checked"),
        hasUncheckedClass = button.classList.contains("apply-flow-input-radio__button--unchecked");
      return !!(/\bcss\s*:/.test(dataBind)
          && dataBind.includes("apply-flow-input-radio__button--checked")
          && dataBind.includes("apply-flow-input-radio__button--unchecked"))
        && hasCheckedClass !== hasUncheckedClass
        && hasCheckedClass === input.checked
        && [input, label, button].every(element => "true" !== element.getAttribute("aria-invalid")
          && ["aria-checked", "aria-pressed", "aria-selected"].every(ariaAttribute => {
            let ariaValue = element.getAttribute(ariaAttribute);
            return null === ariaValue || ariaValue === String(input.checked)
          }))
    })
}
function isCheckboxGroupCommitted(inputRow) {
  let checkboxGroup = readOracleCheckboxGroup(inputRow);
  if (!checkboxGroup
    || !isOracleElementVisible(inputRow)
    || inputRow.classList.contains("input-row--invalid")
    || inputRow.closest('[aria-invalid="true"]'))
    return false;
  let hasChecked = false;
  for (let i = 0; i < checkboxGroup.inputs.length; i++) {
    let isButtonChecked;
    let input = checkboxGroup.inputs[i],
      label = checkboxGroup.labels[i],
      button = checkboxGroup.buttons[i];
    if (!isOracleElementVisible(label)
      || !isOracleElementVisible(button)
      || !input.validity.valid
      || "true" === input.getAttribute("aria-invalid")
      || "true" === label.getAttribute("aria-invalid")
      || "true" === button.getAttribute("aria-invalid")
      || !/\bchecked\s*:/.test(input.getAttribute("data-bind") || ""))
      return false;
    let dataBind = button.getAttribute("data-bind") || "";
    if (dataBind) {
      if (!/\bcss\s*:/.test(dataBind) || !dataBind.includes("apply-flow-input-checkbox__button--checked"))
        return false;
      isButtonChecked = button.classList.contains("apply-flow-input-checkbox__button--checked")
    } else {
      let beforeStroke = (0, _checkboxState.readNativeCheckboxStroke)(button, "::before"),
        afterStroke = (0, _checkboxState.readNativeCheckboxStroke)(button, "::after");
      isButtonChecked = null !== beforeStroke && beforeStroke === afterStroke ? beforeStroke : null
    }
    if (isButtonChecked !== input.checked) return false;
    for (let element of [input, label, button])
      for (let ariaAttribute of ["aria-checked", "aria-pressed", "aria-selected"]) {
        let ariaValue = element.getAttribute(ariaAttribute);
        if (null !== ariaValue && ariaValue !== String(input.checked)) return false
      }
    hasChecked ||= input.checked
  }
  return hasChecked
}
function getRuleCheckboxGroup(rule) {
  if (rule.type !== _enums.FIELD_TYPE.CHECKBOX) return null;
  let checkboxRule = rule;
  if (!checkboxRule.$input
    || "function" != typeof checkboxRule.$input.matches
    || !checkboxRule.$checkboxs
    || checkboxRule.$checkboxs.length < 2)
    return null;
  let checkboxGroup = readOracleCheckboxGroup(checkboxRule.$input);
  return checkboxGroup
    && checkboxGroup.inputs.length === checkboxRule.$checkboxs.length
    && checkboxGroup.inputs.every((input, index) => input === checkboxRule.$checkboxs[index])
    && checkboxGroup.options.length === checkboxRule.options?.length
    && checkboxGroup.options.every((option, index) => option === (0, _fieldLabel.normalizeFieldLabel)(checkboxRule.options[index]))
    ? checkboxGroup
    : null
}
function getRuleRadioGroup(rule) {
  if (rule.type !== _enums.FIELD_TYPE.RADIOGROUP || "function" != typeof rule.$input?.matches) return null;
  let radioGroup = readOracleChoiceGroup(rule.$input, "radio");
  return radioGroup
    && radioGroup.options.length === rule.options?.length
    && radioGroup.options.every((option, index) => option === (0, _fieldLabel.normalizeFieldLabel)(rule.options[index]))
    ? radioGroup
    : null
}
function hasCommittedOracleCheckboxGroup(rule) {
  return !!getRuleCheckboxGroup(rule) && isCheckboxGroupCommitted(rule.$input)
}
function isPlainTextControl(element) {
  return (element?.tagName === "TEXTAREA" || element?.tagName === "INPUT" && /^(text|tel|url)$/.test(element.type))
    && !element.matches('.cx-select-input, .oj-searchselect-input, [role="combobox"], [aria-autocomplete], [aria-controls]')
    && !element.closest(".cx-select-container, timeline-form-builder, .timeline-form-dialog")
}
function hasCommittedTextValue(input) {
  if (!isPlainTextControl(input)
    || !isOracleElementVisible(input)
    || !input.value.trim()
    || input.closest('[aria-invalid="true"]')
    || input.closest(".input-row")?.classList.contains("input-row--invalid")
    || !input.validity.valid
    || (0, _textInput.repeatsOracleBasePostalCode)(input, input.value))
    return false;
  let validationClone = input.cloneNode(false);
  return validationClone.disabled = false,
    validationClone.readOnly = false,
    validationClone.value = input.value,
    (input.minLength < 0 || input.value.length >= input.minLength)
      && (input.maxLength < 0 || input.value.length <= input.maxLength)
      && validationClone.checkValidity()
}
let retainedRulesByTracker = new WeakMap,
  progressScopeByInput = new WeakMap;
function labelMatches(labelElement, label) {
  let labelText = labelElement.textContent || "",
    normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label);
  return (0, _fieldLabel.normalizeFieldLabel)(labelText) === normalizedLabel
    || (0, _fieldLabel.normalizeFieldLabel)((0, _questionLabel.getOracleDailyAvailabilityLabel)(labelElement) || "") === normalizedLabel
    || (0, _fieldLabel.normalizeFieldLabel)(labelText.replace(/[\n\r]/g, "")) === normalizedLabel
    || normalizedLabel === (0, _fieldLabel.normalizeFieldLabel)("Phone Number (Additional Information)")
      && "Phone Number (Additional Information)" === (0, _questionLabel.getOracleRepeatedPhoneLabel)(labelElement)
}
function hasMatchingRowLabel(input, label) {
  let inputRow = input.closest(".input-row");
  return !!inputRow
    && Array.from(inputRow.querySelectorAll(".input-row__label"))
      .some(rowLabel => rowLabel.closest(".input-row") === inputRow && isOracleElementVisible(rowLabel) && labelMatches(rowLabel, label))
}
function findProgressRoot(element) {
  return element.closest("apply-flow-block, quick-apply-flow-block")
    || element.closest(".apply-flow-block")
    || element.closest(".input-row")
}
function getConditionalQuestion(rule, input, root) {
  if ("APPLY-FLOW-BLOCK" !== root.tagName || !hasMatchingRowLabel(input, rule.label)) return;
  let blockIds = Array.from(root.classList).filter(className => /^\d{6,20}$/.test(className));
  return 1 !== blockIds.length
    ? undefined
    : "TEXTAREA" === input.tagName && rule.type === _enums.FIELD_TYPE.TEXT && /^\d{6,20}$/.test(input.name)
      ? {
        blockId: blockIds[0],
        label: rule.label,
        options: [],
        textFieldName: input.name
      }
      : !Array.isArray(rule.options)
        || rule.options.length < 2
        || rule.options.length > 100
        || rule.options.some(option => "string" != typeof option || !option.trim() || option.length > 500)
        ? undefined
        : { blockId: blockIds[0], label: rule.label, options: [...rule.options] }
}
function mergeRetainedConditionalRules(rules, progressTracker) {
  let retained = retainedRulesByTracker.get(progressTracker);
  retained && retained.pageUrl === document.location.href && retained.status === progressTracker.fieldStatus
    || (retained = {
      pageUrl: document.location.href,
      status: progressTracker.fieldStatus,
      rules: new Map
    },
      retainedRulesByTracker.set(progressTracker, retained));
  let labelCounts = new Map;
  for (let rule of rules) {
    let key = (0, _fieldLabel.normalizeFieldLabel)(rule.label);
    labelCounts.set(key, (labelCounts.get(key) || 0) + 1)
  }
  for (let rule of rules) {
    let key = (0, _fieldLabel.normalizeFieldLabel)(rule.label),
      input = rule.$input;
    if (retained.rules.delete(key),
      1 !== labelCounts.get(key) || !["pills", "text"].includes(getProgressKind(rule) || "")) continue;
    let scope = progressScopeByInput.get(input),
      root = scope?.root || findProgressRoot(input);
    (!scope || scope.pageUrl === document.location.href)
      && root?.isConnected
      && (scope?.conditionalQuestion || getConditionalQuestion(rule, input, root))
      && retained.rules.set(key, rule)
  }
  let retainedRules = [];
  for (let[key, rule]of retained.rules) {
    if (labelCounts.has(key)) continue;
    let scope = progressScopeByInput.get(rule.$input);
    if (!scope?.conditionalQuestion || scope.pageUrl !== document.location.href || !scope.root.isConnected) {
      retained.rules.delete(key);
      continue
    }
    retainedRules.push(rule)
  }
  return [...rules, ...retainedRules]
}
function captureOracleTextProgressScopes(rules) {
  if ("undefined" != typeof document)
    for (let rule of rules) {
      let input = rule.$input, kind = getProgressKind(rule);
      if (!kind || !input?.isConnected) continue;
      let root = findProgressRoot(input);
      root?.isConnected
        && progressScopeByInput.set(input, {
          root: root,
          pageUrl: document.location.href,
          choiceIdentity: "checkboxes" === kind
            ? getRuleCheckboxGroup(rule)?.identity
            : "radios" === kind ? getRuleRadioGroup(rule)?.identity : undefined,
          trackSelectPresence: "select" === kind && hasMatchingRowLabel(input, rule.label),
          conditionalQuestion: "pills" === kind || "text" === kind ? getConditionalQuestion(rule, input, root) : undefined
        })
    }
}
function getProgressKind(rule) {
  let input = rule.$input;
  return rule.type === _enums.FIELD_TYPE.DATE
    && input?.matches(".input-row.datepicker-row, .input-row.quick-apply-flow-datepicker-row")
    ? "date"
    : rule.type === _enums.FIELD_TYPE.TEXT && input?.tagName === "INPUT" && "email" === input.type
      ? "email"
      : rule.type === _enums.FIELD_TYPE.TEXT && isPlainTextControl(input)
        ? "text"
        : rule.type === _enums.FIELD_TYPE.SELECT && isStaticSelectControl(input)
          ? "select"
          : rule.type === _enums.FIELD_TYPE.LISTBOX && input?.classList?.contains("cx-select-pills-container")
            ? "pills"
            : rule.type === _enums.FIELD_TYPE.RADIOGROUP
              && "function" == typeof input?.matches
              && input.matches('.input-row.input-row--radiogroup[role="radiogroup"]')
              ? "radios"
              : rule.type === _enums.FIELD_TYPE.CHECKBOX
                && rule.$checkboxs?.length > 1
                && input?.matches(".input-row.input-row--radiogroup")
                ? "checkboxes"
                : undefined
}
function isStaticSelectControl(input) {
  if ("function" != typeof input?.matches
    || !input.matches('input.cx-select-input[role="combobox"]')
    || input.matches(".oj-searchselect-input"))
    return false;
  let dataBind = input.closest("[data-bind]")?.getAttribute("data-bind") || "",
    fieldName = input.name;
  return !!(/^(addressLine1|postalCode|city|region1|region2)$/.test(fieldName)
      && /component:\s*['"]cx-select['"]/.test(dataBind)
      && /valueObserver:\s*element\.value/.test(dataBind)
      && /getOptions:\s*getOptions/.test(dataBind)
      && ("addressLine1" === fieldName
        ? /callback:\s*addressPopulateCallback\.bind/.test(dataBind)
        : /selectedOptionModel:\s*element\.selectedOption\(\)/.test(dataBind)))
    || !input.matches(".cx-select-input--auto-suggest")
      && /component:\s*['"]cx-select['"]/.test(dataBind)
      && /\boptions:\s*element\.options\(\)/.test(dataBind)
      && !/\b(?:searchCriteria|isAutoSuggest|getOptions)\b/.test(dataBind)
}
function isRadioGroupLabel(labelElement) {
  let radioRow = labelElement.closest(".input-row.input-row--radiogroup[role='radiogroup']");
  if (!radioRow
    || !isOracleElementVisible(radioRow)
    || !labelElement.id
    || radioRow.getAttribute("aria-labelledby")?.trim() !== labelElement.id
    || labelElement.ownerDocument.getElementById(labelElement.id) !== labelElement)
    return false;
  let radioGroup = readOracleChoiceGroup(radioRow, "radio");
  return !!radioGroup
    && labelElement.id === `${radioGroup.inputs[0].name}-label`
    && 1 === Array.from(radioRow.querySelectorAll(".input-row__label")).filter(rowLabel => rowLabel.closest(".input-row") === radioRow).length
}
function resolveCurrentControl(rule, kind, root, choiceIdentity, textIdentity) {
  let ruleInput = rule.$input;
  if (!root.isConnected) return null;
  if ("pills" === kind && ruleInput.isConnected) return root.contains(ruleInput) && isOracleElementVisible(ruleInput) ? ruleInput : null;
  let matchingLabels = Array.from(root.querySelectorAll(".input-row__label"))
    .filter(labelElement => labelMatches(labelElement, rule.label)
      && (isOracleElementVisible(labelElement) || "radios" === kind && isRadioGroupLabel(labelElement)));
  if (1 !== matchingLabels.length) return null;
  let inputRow = matchingLabels[0].closest(".input-row");
  if ("date" === kind) return inputRow === ruleInput && root.contains(ruleInput) && isOracleElementVisible(ruleInput) ? ruleInput : null;
  if ("text" === kind || "email" === kind || "select" === kind) {
    if (!inputRow || !textIdentity || !root.contains(inputRow)) return null;
    let matchedLabel = matchingLabels[0],
      candidates = Array
        .from(inputRow.querySelectorAll("input, textarea"))
        .filter(control => "text" === kind
          ? isPlainTextControl(control)
          : "email" === kind ? control.matches('input[type="email"]') : isStaticSelectControl(control))
        .map(control => control)
        .filter(control => control.closest(".input-row") === inputRow
          && control.tagName === textIdentity.tagName
          && control.type === textIdentity.type
          && control.name === textIdentity.name
          && (control.id === textIdentity.id || !!textIdentity.name && !!control.id && matchedLabel.control === control)),
      candidate = 1 === candidates.length ? candidates[0] : null;
    return candidate && (!ruleInput.isConnected || candidate === ruleInput) && isOracleElementVisible(candidate) ? candidate : null
  }
  if ("checkboxes" === kind || "radios" === kind) {
    if (!inputRow
      || !choiceIdentity
      || !root.contains(inputRow)
      || ruleInput.isConnected && inputRow !== ruleInput
      || 1 !== Array.from(inputRow.querySelectorAll(".input-row__label")).filter(rowLabel => rowLabel.closest(".input-row") === inputRow).length)
      return null;
    let choiceGroup = readOracleChoiceGroup(inputRow, "radios" === kind ? "radio" : "checkbox");
    return choiceGroup && choiceGroup.identity === choiceIdentity
      ? ("checkboxes" === kind && (rule.$checkboxs = choiceGroup.inputs),
        inputRow)
      : null
  }
  let pillContainers = Array.from(inputRow?.querySelectorAll(".cx-select-pills-container") || [])
    .filter(container => container.closest(".input-row") === inputRow && isOracleElementVisible(container));
  return 1 === pillContainers.length ? pillContainers[0] : null
}
function createInactiveProgressBinding(isCurrent = () => true) {
  let isDisposed = false;
  return Object.assign(() => {
    isDisposed = true
  }, {
    isCurrent: () => !isDisposed && isCurrent(),
    flush: async() => ({
      verificationStatus: isDisposed || !isCurrent() ? "cancelled" : "settled",
      pendingVerificationCount: 0
    })
  })
}
function bindOracleCommittedFieldProgress(rules, progressTracker, canCommitSelect = () => true) {
  let pendingVerification, resolveDisposed, activeFlush;
  if ("undefined" == typeof document || "undefined" == typeof MutationObserver) return createInactiveProgressBinding();
  rules = mergeRetainedConditionalRules(rules, progressTracker);
  let labelCounts = new Map;
  for (let rule of rules) {
    let key = (0, _fieldLabel.normalizeFieldLabel)(rule.label);
    labelCounts.set(key, (labelCounts.get(key) || 0) + 1)
  }
  let trackedFields = rules.flatMap(rule => {
      let kind = getProgressKind(rule),
        key = (0, _fieldLabel.normalizeFieldLabel)(rule.label),
        input = rule.$input,
        scope = progressScopeByInput.get(input);
      if (scope && scope.pageUrl !== document.location.href) return [];
      let root = scope ? scope.root : input ? findProgressRoot(input) : null,
        choiceIdentity = scope?.choiceIdentity
          || ("checkboxes" === kind
            ? getRuleCheckboxGroup(rule)?.identity
            : "radios" === kind ? getRuleRadioGroup(rule)?.identity : undefined),
        trackSelectPresence = "select" === kind && (scope?.trackSelectPresence ?? hasMatchingRowLabel(input, rule.label)),
        textIdentity = "text" === kind || "email" === kind || "select" === kind
          ? { tagName: input.tagName, type: input.type, name: input.name, id: input.id }
          : undefined,
        conditionalQuestion = scope?.conditionalQuestion
          || (("pills" === kind || "text" === kind) && root ? getConditionalQuestion(rule, input, root) : undefined);
      return kind && key && 1 === labelCounts.get(key) && root
        ? [
          {
            rule: rule,
            kind: kind,
            key: key,
            root: root,
            choiceIdentity: choiceIdentity,
            textIdentity: textIdentity,
            trackSelectPresence: trackSelectPresence,
            conditionalQuestion: conditionalQuestion
          }
        ]
        : []
    }),
    pageUrl = document.location.href,
    initialFieldStatus = progressTracker.fieldStatus,
    isCurrent = () => document.location.href === pageUrl && progressTracker.fieldStatus === initialFieldStatus;
  if (!trackedFields.length) return createInactiveProgressBinding(isCurrent);
  let isDisposed = false,
    isScheduled = false,
    evaluationRun = 0,
    settledRun = 0,
    isVerifying = false,
    allowReschedule = true,
    pendingKeys = new Set,
    unconfirmedKeys = new Set,
    disposedPromise = new Promise(resolve => {
      resolveDisposed = resolve
    }),
    removedKeys = new Set,
    reportFieldProgress = (rule, key, isFilled) => {
      let isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) === key),
        isMarkedMissing = progressTracker.fieldStatus.missingFields.some(missingLabel => (0, _fieldLabel.normalizeFieldLabel)(missingLabel) === key);
      return (isFilled ? !isMarkedFilled || !!isMarkedMissing : !!isMarkedFilled || !isMarkedMissing)
        && (isFilled ? progressTracker.updateFilledProgress(rule.label) : progressTracker.updateMissedProgress(rule.label),
          true)
    },
    evaluateFields = () => {
      if (isDisposed) return;
      if (!isCurrent()) {
        dispose();
        return
      }
      allowReschedule = true;
      let runId = ++evaluationRun,
        progressChanged = false,
        verifications = [],
        verifyingKeys = new Set;
      for (let{
        rule: rule,
        kind: kind,
        key: key,
        root: root,
        choiceIdentity: choiceIdentity,
        textIdentity: textIdentity,
        trackSelectPresence: trackSelectPresence,
        conditionalQuestion: conditionalQuestion
      }of (isVerifying || (unconfirmedKeys.clear(), pendingKeys = new Set),
        trackedFields)) {
        let currentControl = resolveCurrentControl(rule, kind, root, choiceIdentity, textIdentity),
          ruleInput = rule.$input;
        if (("pills" === kind || "text" === kind)
          && conditionalQuestion
          && !currentControl
          && isOracleElementVisible(root)
          && !Array.from(root.querySelectorAll(".input-row__label"))
            .some(rowLabel => isOracleElementVisible(rowLabel) && labelMatches(rowLabel, rule.label))) {
          if (removedKeys.has(key)) continue;
          let isRequiredTracked = progressTracker.fieldStatus.fieldRequiredStatus.some(requiredStatus => (0, _fieldLabel.normalizeFieldLabel)(requiredStatus.label) === key);
          isRequiredTracked && (progressChanged = reportFieldProgress(rule, key, false) || progressChanged),
            isVerifying
              || (verifyingKeys.add(key),
                verifications.push(readConditionalQuestionHidden(conditionalQuestion)
                  .then(isHidden => {
                    if (!(isDisposed
                      || evaluationRun !== runId
                      || !isCurrent()
                      || !isOracleElementVisible(root)
                      || resolveCurrentControl(rule, kind, root, choiceIdentity, textIdentity)
                      || !root.classList.contains(conditionalQuestion.blockId)
                      || Array.from(root.querySelectorAll(".input-row__label"))
                        .some(rowLabel => isOracleElementVisible(rowLabel) && labelMatches(rowLabel, rule.label)))) {
                      if (pendingKeys.delete(key),
                        undefined === isHidden && unconfirmedKeys.add(key),
                        !isHidden) {
                        isRequiredTracked || progressTracker.updateFieldRequiredStatus(rule),
                          reportFieldProgress(rule, key, false) && progressTracker.syncProgress();
                        return
                      }
                      removedKeys.add(key),
                        progressTracker.removeFieldStatus(rule.label)
                    }
                  })));
          continue
        }
        if (trackSelectPresence
          && !currentControl
          && isOracleElementVisible(root)
          && (!ruleInput.isConnected || root.contains(ruleInput) && !isOracleElementVisible(ruleInput))
          && !Array.from(root.querySelectorAll(".input-row__label"))
            .some(rowLabel => isOracleElementVisible(rowLabel) && labelMatches(rowLabel, rule.label))) {
          removedKeys.add(key),
            progressTracker.removeFieldStatus(rule.label);
          continue
        }
        if (currentControl
          && currentControl !== rule.$input
          && (rule.$input = currentControl,
            conditionalQuestion
              && progressScopeByInput.set(currentControl, {
                root: root,
                pageUrl: pageUrl,
                choiceIdentity: choiceIdentity,
                trackSelectPresence: trackSelectPresence,
                conditionalQuestion: conditionalQuestion
              })),
          !progressTracker.fieldStatus.fieldRequiredStatus.some(requiredStatus => (0, _fieldLabel.normalizeFieldLabel)(requiredStatus.label) === key)) {
          if (!currentControl || !removedKeys.has(key) && !conditionalQuestion) continue;
          progressTracker.updateFieldRequiredStatus(rule),
            removedKeys.delete(key)
        }
        if ("date" === kind) {
          let dateInputs = currentControl ? Array.from(currentControl.querySelectorAll("input")) : [],
            monthInput = dateInputs.find(dateInput => dateInput.id.startsWith("month-")),
            isDateComplete = !!monthInput
              && 3 === dateInputs.length
              && dateInputs.every(dateInput => isOracleElementVisible(dateInput)
                && !!dateInput.value.trim()
                && dateInput.validity.valid
                && "true" !== dateInput.getAttribute("aria-expanded")
                && !dateInput.closest('[aria-invalid="true"], .input-row--invalid'));
          if (isDateComplete) {
            if (!isVerifying) {
              verifyingKeys.add(key);
              let dateSnapshot = JSON.stringify(dateInputs.map(dateInput => [dateInput.id, dateInput.name, dateInput.value]));
              verifications.push(readOracleSelectCommit(monthInput, "readOracleCommittedDate")
                .then(committed => {
                  !isDisposed
                    && evaluationRun === runId
                    && isCurrent()
                    && resolveCurrentControl(rule, kind, root, choiceIdentity, textIdentity) === currentControl
                    && dateSnapshot === JSON.stringify(Array.from(currentControl.querySelectorAll("input"))
                      .map(dateInput => [dateInput.id, dateInput.name, dateInput.value]))
                    && (pendingKeys.delete(key),
                      undefined === committed && unconfirmedKeys.add(key),
                      reportFieldProgress(rule, key, true === committed) && progressTracker.syncProgress())
                }))
            }
          } else progressChanged = reportFieldProgress(rule, key, false) || progressChanged;
          continue
        }
        if ("select" === kind) {
          let selectInput = currentControl,
            hasSelectValue = !!selectInput
              && isOracleElementVisible(selectInput)
              && !!selectInput.value.trim()
              && selectInput.validity.valid
              && "true" !== selectInput.getAttribute("aria-expanded")
              && !selectInput.closest('[aria-invalid="true"]')
              && !selectInput.closest(".input-row")?.classList.contains("input-row--invalid");
          if (hasSelectValue && canCommitSelect(selectInput)) {
            if (!isVerifying) {
              verifyingKeys.add(key);
              let selectedValue = selectInput.value,
                selectId = selectInput.id,
                selectName = selectInput.name;
              verifications.push(readOracleSelectCommit(selectInput)
                .then(committed => {
                  !isDisposed
                    && evaluationRun === runId
                    && isCurrent()
                    && resolveCurrentControl(rule, kind, root, choiceIdentity, textIdentity) === selectInput
                    && selectInput.value === selectedValue
                    && selectInput.id === selectId
                    && selectInput.name === selectName
                    && (pendingKeys.delete(key),
                      undefined === committed && unconfirmedKeys.add(key),
                      reportFieldProgress(rule, key, true === committed && canCommitSelect(selectInput)) && progressTracker.syncProgress())
                }))
            }
          } else progressChanged = reportFieldProgress(rule, key, false) || progressChanged;
          continue
        }
        let isCommitted = !!currentControl
          && ("email" === kind
            ? (0, _textInput.hasCommittedOracleEmailValue)(currentControl)
            : "text" === kind
              ? hasCommittedTextValue(currentControl)
              : "checkboxes" === kind
                ? isCheckboxGroupCommitted(currentControl)
                : "radios" === kind
                  ? isRadioGroupCommitted(currentControl)
                  : readOraclePillSelection(currentControl)?.committed === true);
        progressChanged = reportFieldProgress(rule, key, isCommitted) || progressChanged
      }
      progressChanged && progressTracker.syncProgress(),
        verifications.length
          ? (isVerifying = true,
            pendingKeys = verifyingKeys,
            pendingVerification = Promise.all(verifications)
              .then(() => {
                isVerifying = false,
                  pendingVerification = undefined,
                  evaluationRun !== runId || pendingKeys.size ? !isDisposed && allowReschedule && scheduleEvaluation() : settledRun = runId
              }))
          : isVerifying || (settledRun = runId)
    },
    scheduleEvaluation = () => {
      isScheduled || isDisposed || (isScheduled = true,
        queueMicrotask(() => {
          isScheduled = false, evaluateFields()
        }))
    },
    roots = new Set(trackedFields.map(field => field.root)),
    handleDocumentEvent = event => {
      event.target instanceof Node && [...roots].some(root => root.contains(event.target)) && scheduleEvaluation()
    },
    observer = new MutationObserver(scheduleEvaluation),
    TRACKED_EVENTS = ["input", "change", "click", "transitionend", "animationend"],
    dispose = () => {
      for (let eventType of (isDisposed = true,
        resolveDisposed(),
        observer.disconnect(),
        TRACKED_EVENTS))
        document.removeEventListener(eventType, handleDocumentEvent, true)
    };
  for (let root of roots)
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [
        "class", "style", "aria-checked", "aria-pressed", "aria-selected", "aria-invalid", "aria-hidden",
        "aria-labelledby", "aria-expanded", "disabled", "readonly", "hidden", "inert", "value", "checked",
        "required", "data-bind", "id", "for", "name", "type", "role", "aria-autocomplete", "aria-controls",
        "pattern", "minlength", "maxlength"
      ]
    });
  for (let parentElement of new Set([...roots].map(root => root.parentElement).filter(Boolean)))
    roots.has(parentElement)
      || observer.observe(parentElement, {
        childList: true,
        attributes: true,
        attributeFilter: ["class", "style", "hidden", "aria-hidden", "inert"]
      });
  for (let eventType of TRACKED_EVENTS)
    document.addEventListener(eventType, handleDocumentEvent, true);
  let flush = (options = {}) => {
    let timeoutId;
    if (activeFlush) return activeFlush;
    let timeoutMs = Math.max(0, Math.min(options.timeoutMs ?? 1500, 1500)),
      deadline = Date.now() + timeoutMs,
      isTimedOut = false,
      timeoutPromise = new Promise(resolve => {
        timeoutId = setTimeout(() => {
          isTimedOut = true, resolve()
        }, timeoutMs)
      });
    return activeFlush = (async() => {
        for (evaluateFields();;) {
          if (isDisposed || !isCurrent()) return dispose(),
            {
              verificationStatus: "cancelled",
              pendingVerificationCount: pendingKeys.size
            };
          if (isTimedOut || Date.now() >= deadline) {
            let unresolvedKeys = new Set([...pendingKeys, ...unconfirmedKeys]);
            ++evaluationRun, allowReschedule = false;
            let progressChanged = false;
            for (let{ rule: rule, key: key }of trackedFields)
              unresolvedKeys.has(key) && (progressChanged = reportFieldProgress(rule, key, false) || progressChanged);
            return progressChanged && progressTracker.syncProgress(),
              {
                verificationStatus: "timed_out",
                pendingVerificationCount: unresolvedKeys.size
              }
          }
          if (!pendingVerification && !isScheduled && settledRun === evaluationRun)
            return {
              verificationStatus: unconfirmedKeys.size ? "unconfirmed" : "settled",
              pendingVerificationCount: unconfirmedKeys.size
            };
          await Promise.race([pendingVerification ?? Promise.resolve(), timeoutPromise, disposedPromise]),
            await Promise.resolve()
        }
      })()
      .finally(() => {
        clearTimeout(timeoutId), activeFlush = undefined
      })
  };
  return evaluateFields(),
    Object.assign(dispose, { flush: flush, isCurrent: () => !isDisposed && isCurrent() })
}
async function readConditionalQuestionHidden(conditionalQuestion) {
  let timeoutId;
  if ("undefined" != typeof chrome && chrome.runtime?.id)
    try {
      let response = await Promise.race([
        Promise.resolve()
          .then(() => (0, _messaging.sendToBackground)({ name: "readOracleConditionalQuestion", body: conditionalQuestion })),
        new Promise(resolve => {
          timeoutId = setTimeout(() => resolve(undefined), 1e3)
        })
      ]);
      return "boolean" == typeof response?.hidden ? response.hidden : undefined
    } catch {
      return
    } finally {
      timeoutId && clearTimeout(timeoutId)
    }
}
async function readOracleSelectCommit(input, messageName = "readOracleStaticSelectOptions") {
  let timeoutId;
  if (input.id && input.name && "undefined" != typeof chrome && chrome.runtime?.id)
    try {
      let response = await Promise.race([
        Promise.resolve()
          .then(() => (0, _messaging.sendToBackground)({
            name: messageName,
            body: {
              id: input.id,
              name: input.name,
              ..."readOracleStaticSelectOptions" === messageName ? { readSelection: true } : {}
            }
          })),
        new Promise(resolve => {
          timeoutId = setTimeout(() => resolve(undefined), 1e3)
        })
      ]);
      return "boolean" == typeof response?.committed ? response.committed : undefined
    } catch {
      return
    } finally {
      clearTimeout(timeoutId)
    }
}
