import { sendToBackground } from "../../platform/messaging";
import { FIELD_TYPE } from "../../constants/core-enums";
import { normalizeFieldLabel } from "../../utils/field-label";
import { readNativeCheckboxStroke } from "./checkbox-state";
import { repeatsOracleBasePostalCode, hasCommittedOracleEmailValue } from "./text-input";
import { getOracleDailyAvailabilityLabel, getOracleRepeatedPhoneLabel } from "./question-label";
function isOracleElementVisible(element) {
  if (!element.isConnected || element.closest('.input-row--invisible, [hidden], [aria-hidden="true"], [inert]') || element.checkVisibility?.({
    checkOpacity: true,
    checkVisibilityCSS: true
  }) === false) return false;
  const rect = element.getBoundingClientRect();
  const computedStyle = element.ownerDocument.defaultView?.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && !!computedStyle && computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && computedStyle.opacity !== "0";
}
export function readOraclePillSelection(pillsContainer) {
  if (!pillsContainer?.classList?.contains("cx-select-pills-container") || !["list", "radiogroup"].includes(pillsContainer.getAttribute("role") || "") || !isOracleElementVisible(pillsContainer)) return null;
  const inputRow = pillsContainer.closest(".input-row");
  if (!inputRow || !isOracleElementVisible(inputRow) || inputRow.classList.contains("input-row--invalid") || pillsContainer.closest('[aria-invalid="true"]')) return null;
  const rowContainers = Array.from(inputRow.querySelectorAll(".cx-select-pills-container")).filter(container => container.closest(".input-row") === inputRow);
  if (rowContainers.length !== 1 || rowContainers[0] !== pillsContainer) return null;
  const pillButtons = Array.from(pillsContainer.querySelectorAll("button.cx-select-pill-section")).filter(button => button.closest(".cx-select-pills-container") === pillsContainer);
  if (!pillButtons.length) return null;
  const selectedValues = [];
  for (const pillButton of pillButtons) {
    const isSelected = pillButton.classList.contains("cx-select-pill-section--selected");
    for (const ariaAttribute of ["aria-checked", "aria-pressed", "aria-selected"]) {
      const ariaValue = pillButton.getAttribute(ariaAttribute);
      if (ariaValue !== null && ariaValue !== String(isSelected)) return null;
    }
    if (!isSelected) continue;
    const pillNames = Array.from(pillButton.querySelectorAll(".cx-select-pill-name")).filter(nameElement => nameElement.closest("button") === pillButton);
    const pillName = pillNames[0]?.textContent?.replace(/\s+/g, " ").trim();
    if (pillNames.length !== 1 || !pillName || !isOracleElementVisible(pillButton) || pillButton.getAttribute("aria-invalid") === "true") return null;
    selectedValues.push(pillName);
  }
  return new Set(selectedValues).size !== selectedValues.length || pillsContainer.getAttribute("role") === "radiogroup" && selectedValues.length > 1 ? null : {
    selectedValues,
    committed: selectedValues.length > 0
  };
}
function readOracleChoiceGroup(inputRow, inputType) {
  if (!inputRow.matches(".input-row.input-row--radiogroup")) return null;
  const inputs = Array.from(inputRow.querySelectorAll('input[type="checkbox"], input[type="radio"]')).filter(candidate => candidate.closest(".input-row") === inputRow);
  if (!inputs.length || inputs.some(candidate => candidate.type !== inputType) || inputs.length === 1 && inputType !== "radio" || inputType === "radio" && (inputRow.getAttribute("role") !== "radiogroup" || !inputs[0].name || inputs.some(candidate => candidate.name !== inputs[0].name))) return null;
  const labels = [];
  const buttons = [];
  const options = [];
  for (const input of inputs) {
    const inputLabels = Array.from(input.labels || []);
    const label = inputLabels[0];
    if (!input.id || input.ownerDocument.getElementById(input.id) !== input || inputLabels.length !== 1 || !label.classList.contains(`apply-flow-input-${inputType}`) || label.htmlFor !== input.id || label.control !== input || label.closest(".input-row") !== inputRow || input.parentElement !== label.parentElement || input.nextElementSibling !== label) return null;
    const labelButtons = Array.from(label.querySelectorAll(`.apply-flow-input-${inputType}__button`));
    const optionText = normalizeFieldLabel(label.textContent);
    if (labelButtons.length !== 1 || !optionText || inputType === "radio" && labelButtons[0].parentElement !== label) return null;
    labels.push(label);
    buttons.push(labelButtons[0]);
    options.push(optionText);
  }
  return new Set(inputs.map(choiceInput => choiceInput.id)).size !== inputs.length || new Set(options).size !== options.length ? null : {
    inputs,
    labels,
    buttons,
    options,
    identity: JSON.stringify(inputs.map((choiceInput, index) => [choiceInput.id, choiceInput.name, choiceInput.value, options[index]]))
  };
}
function readOracleCheckboxGroup(inputRow) {
  return readOracleChoiceGroup(inputRow, "checkbox");
}
function isRadioGroupCommitted(inputRow) {
  const radioGroup = readOracleChoiceGroup(inputRow, "radio");
  return !(!radioGroup || !isOracleElementVisible(inputRow) || inputRow.classList.contains("input-row--invalid") || inputRow.closest('[aria-invalid="true"]')) && radioGroup.inputs.filter(input => input.checked).length === 1 && radioGroup.inputs.every((input, index) => {
    const label = radioGroup.labels[index];
    const button = radioGroup.buttons[index];
    if (!isOracleElementVisible(label) || !input.validity.valid || !/\bchecked\s*:/.test(input.getAttribute("data-bind") || "") || !/\bcheckedValue\s*:/.test(input.getAttribute("data-bind") || "") || button.matches("[hidden], [inert], .input-row--invisible") || button.checkVisibility?.({
      checkOpacity: true,
      checkVisibilityCSS: true
    }) === false) return false;
    const rect = button.getBoundingClientRect();
    const computedStyle = button.ownerDocument.defaultView?.getComputedStyle(button);
    if (!computedStyle || rect.width <= 0 || rect.height <= 0 || computedStyle.display === "none" || computedStyle.visibility !== "visible" || computedStyle.opacity === "0") return false;
    const dataBind = button.getAttribute("data-bind") || "";
    const hasCheckedClass = button.classList.contains("apply-flow-input-radio__button--checked");
    const hasUncheckedClass = button.classList.contains("apply-flow-input-radio__button--unchecked");
    return !!(/\bcss\s*:/.test(dataBind) && dataBind.includes("apply-flow-input-radio__button--checked") && dataBind.includes("apply-flow-input-radio__button--unchecked")) && hasCheckedClass !== hasUncheckedClass && hasCheckedClass === input.checked && [input, label, button].every(element => element.getAttribute("aria-invalid") !== "true" && ["aria-checked", "aria-pressed", "aria-selected"].every(ariaAttribute => {
      const ariaValue = element.getAttribute(ariaAttribute);
      return ariaValue === null || ariaValue === String(input.checked);
    }));
  });
}
function isCheckboxGroupCommitted(inputRow) {
  const checkboxGroup = readOracleCheckboxGroup(inputRow);
  if (!checkboxGroup || !isOracleElementVisible(inputRow) || inputRow.classList.contains("input-row--invalid") || inputRow.closest('[aria-invalid="true"]')) return false;
  let hasChecked = false;
  for (let i = 0; i < checkboxGroup.inputs.length; i++) {
    let isButtonChecked;
    const input = checkboxGroup.inputs[i];
    const label = checkboxGroup.labels[i];
    const button = checkboxGroup.buttons[i];
    if (!isOracleElementVisible(label) || !isOracleElementVisible(button) || !input.validity.valid || input.getAttribute("aria-invalid") === "true" || label.getAttribute("aria-invalid") === "true" || button.getAttribute("aria-invalid") === "true" || !/\bchecked\s*:/.test(input.getAttribute("data-bind") || "")) return false;
    const dataBind = button.getAttribute("data-bind") || "";
    if (dataBind) {
      if (!/\bcss\s*:/.test(dataBind) || !dataBind.includes("apply-flow-input-checkbox__button--checked")) return false;
      isButtonChecked = button.classList.contains("apply-flow-input-checkbox__button--checked");
    } else {
      const beforeStroke = readNativeCheckboxStroke(button, "::before");
      const afterStroke = readNativeCheckboxStroke(button, "::after");
      isButtonChecked = beforeStroke !== null && beforeStroke === afterStroke ? beforeStroke : null;
    }
    if (isButtonChecked !== input.checked) return false;
    for (const element of [input, label, button]) for (const ariaAttribute of ["aria-checked", "aria-pressed", "aria-selected"]) {
      const ariaValue = element.getAttribute(ariaAttribute);
      if (ariaValue !== null && ariaValue !== String(input.checked)) return false;
    }
    hasChecked ||= input.checked;
  }
  return hasChecked;
}
function getRuleCheckboxGroup(rule) {
  if (rule.type !== FIELD_TYPE.CHECKBOX) return null;
  const checkboxRule = rule;
  if (!checkboxRule.$input || typeof checkboxRule.$input.matches !== "function" || !checkboxRule.$checkboxs || checkboxRule.$checkboxs.length < 2) return null;
  const checkboxGroup = readOracleCheckboxGroup(checkboxRule.$input);
  return checkboxGroup && checkboxGroup.inputs.length === checkboxRule.$checkboxs.length && checkboxGroup.inputs.every((input, index) => input === checkboxRule.$checkboxs[index]) && checkboxGroup.options.length === checkboxRule.options?.length && checkboxGroup.options.every((option, index) => option === normalizeFieldLabel(checkboxRule.options[index])) ? checkboxGroup : null;
}
function getRuleRadioGroup(rule) {
  if (rule.type !== FIELD_TYPE.RADIOGROUP || typeof rule.$input?.matches !== "function") return null;
  const radioGroup = readOracleChoiceGroup(rule.$input, "radio");
  return radioGroup && radioGroup.options.length === rule.options?.length && radioGroup.options.every((option, index) => option === normalizeFieldLabel(rule.options[index])) ? radioGroup : null;
}
export function hasCommittedOracleCheckboxGroup(rule) {
  return !!getRuleCheckboxGroup(rule) && isCheckboxGroupCommitted(rule.$input);
}
function isPlainTextControl(element) {
  return (element?.tagName === "TEXTAREA" || element?.tagName === "INPUT" && /^(text|tel|url)$/.test(element.type)) && !element.matches('.cx-select-input, .oj-searchselect-input, [role="combobox"], [aria-autocomplete], [aria-controls]') && !element.closest(".cx-select-container, timeline-form-builder, .timeline-form-dialog");
}
function hasCommittedTextValue(input) {
  if (!isPlainTextControl(input) || !isOracleElementVisible(input) || !input.value.trim() || input.closest('[aria-invalid="true"]') || input.closest(".input-row")?.classList.contains("input-row--invalid") || !input.validity.valid || repeatsOracleBasePostalCode(input, input.value)) return false;
  const validationClone = input.cloneNode(false);
  validationClone.disabled = false;
  validationClone.readOnly = false;
  validationClone.value = input.value;
  return (input.minLength < 0 || input.value.length >= input.minLength) && (input.maxLength < 0 || input.value.length <= input.maxLength) && validationClone.checkValidity();
}
const retainedRulesByTracker = new WeakMap();
const progressScopeByInput = new WeakMap();
function labelMatches(labelElement, label) {
  const labelText = labelElement.textContent || "";
  const normalizedLabel = normalizeFieldLabel(label);
  return normalizeFieldLabel(labelText) === normalizedLabel || normalizeFieldLabel(getOracleDailyAvailabilityLabel(labelElement) || "") === normalizedLabel || normalizeFieldLabel(labelText.replace(/[\n\r]/g, "")) === normalizedLabel || normalizedLabel === normalizeFieldLabel("Phone Number (Additional Information)") && getOracleRepeatedPhoneLabel(labelElement) === "Phone Number (Additional Information)";
}
function hasMatchingRowLabel(input, label) {
  const inputRow = input.closest(".input-row");
  return !!inputRow && Array.from(inputRow.querySelectorAll(".input-row__label")).some(rowLabel => rowLabel.closest(".input-row") === inputRow && isOracleElementVisible(rowLabel) && labelMatches(rowLabel, label));
}
function findProgressRoot(element) {
  return element.closest("apply-flow-block, quick-apply-flow-block") || element.closest(".apply-flow-block") || element.closest(".input-row");
}
function getConditionalQuestion(rule, input, root) {
  if (root.tagName !== "APPLY-FLOW-BLOCK" || !hasMatchingRowLabel(input, rule.label)) return;
  const blockIds = Array.from(root.classList).filter(className => /^\d{6,20}$/.test(className));
  return blockIds.length !== 1 ? undefined : input.tagName === "TEXTAREA" && rule.type === FIELD_TYPE.TEXT && /^\d{6,20}$/.test(input.name) ? {
    blockId: blockIds[0],
    label: rule.label,
    options: [],
    textFieldName: input.name
  } : !Array.isArray(rule.options) || rule.options.length < 2 || rule.options.length > 100 || rule.options.some(option => typeof option !== "string" || !option.trim() || option.length > 500) ? undefined : {
    blockId: blockIds[0],
    label: rule.label,
    options: [...rule.options]
  };
}
function mergeRetainedConditionalRules(rules, progressTracker) {
  let retained = retainedRulesByTracker.get(progressTracker);
  if (!(retained && retained.pageUrl === document.location.href && retained.status === progressTracker.fieldStatus)) {
    retained = {
      pageUrl: document.location.href,
      status: progressTracker.fieldStatus,
      rules: new Map()
    };
    retainedRulesByTracker.set(progressTracker, retained);
  }
  const labelCounts = new Map();
  for (const rule of rules) {
    const key = normalizeFieldLabel(rule.label);
    labelCounts.set(key, (labelCounts.get(key) || 0) + 1);
  }
  for (const rule of rules) {
    const key = normalizeFieldLabel(rule.label);
    const input = rule.$input;
    retained.rules.delete(key);
    if (labelCounts.get(key) !== 1 || !["pills", "text"].includes(getProgressKind(rule) || "")) continue;
    const scope = progressScopeByInput.get(input);
    const root = scope?.root || findProgressRoot(input);
    if ((!scope || scope.pageUrl === document.location.href) && root?.isConnected && (scope?.conditionalQuestion || getConditionalQuestion(rule, input, root))) retained.rules.set(key, rule);
  }
  const retainedRules = [];
  for (const [key, rule] of retained.rules) {
    if (labelCounts.has(key)) continue;
    const scope = progressScopeByInput.get(rule.$input);
    if (!scope?.conditionalQuestion || scope.pageUrl !== document.location.href || !scope.root.isConnected) {
      retained.rules.delete(key);
      continue;
    }
    retainedRules.push(rule);
  }
  return [...rules, ...retainedRules];
}
export function captureOracleTextProgressScopes(rules) {
  if (typeof document !== "undefined") for (const rule of rules) {
    const input = rule.$input;
    const kind = getProgressKind(rule);
    if (!kind || !input?.isConnected) continue;
    const root = findProgressRoot(input);
    if (root?.isConnected) progressScopeByInput.set(input, {
      root,
      pageUrl: document.location.href,
      choiceIdentity: kind === "checkboxes" ? getRuleCheckboxGroup(rule)?.identity : kind === "radios" ? getRuleRadioGroup(rule)?.identity : undefined,
      trackSelectPresence: kind === "select" && hasMatchingRowLabel(input, rule.label),
      conditionalQuestion: kind === "pills" || kind === "text" ? getConditionalQuestion(rule, input, root) : undefined
    });
  }
}
function getProgressKind(rule) {
  const input = rule.$input;
  return rule.type === FIELD_TYPE.DATE && input?.matches(".input-row.datepicker-row, .input-row.quick-apply-flow-datepicker-row") ? "date" : rule.type === FIELD_TYPE.TEXT && input?.tagName === "INPUT" && input.type === "email" ? "email" : rule.type === FIELD_TYPE.TEXT && isPlainTextControl(input) ? "text" : rule.type === FIELD_TYPE.SELECT && isStaticSelectControl(input) ? "select" : rule.type === FIELD_TYPE.LISTBOX && input?.classList?.contains("cx-select-pills-container") ? "pills" : rule.type === FIELD_TYPE.RADIOGROUP && typeof input?.matches === "function" && input.matches('.input-row.input-row--radiogroup[role="radiogroup"]') ? "radios" : rule.type === FIELD_TYPE.CHECKBOX && rule.$checkboxs?.length > 1 && input?.matches(".input-row.input-row--radiogroup") ? "checkboxes" : undefined;
}
export function isStaticSelectControl(input) {
  if (typeof input?.matches !== "function" || !input.matches('input.cx-select-input[role="combobox"]') || input.matches(".oj-searchselect-input")) return false;
  const dataBind = input.closest("[data-bind]")?.getAttribute("data-bind") || "";
  const fieldName = input.name;
  return !!(/^(addressLine1|postalCode|city|region1|region2)$/.test(fieldName) && /component:\s*['"]cx-select['"]/.test(dataBind) && /valueObserver:\s*element\.value/.test(dataBind) && /getOptions:\s*getOptions/.test(dataBind) && (fieldName === "addressLine1" ? /callback:\s*addressPopulateCallback\.bind/.test(dataBind) : /selectedOptionModel:\s*element\.selectedOption\(\)/.test(dataBind))) || !input.matches(".cx-select-input--auto-suggest") && /component:\s*['"]cx-select['"]/.test(dataBind) && /\boptions:\s*element\.options\(\)/.test(dataBind) && !/\b(?:searchCriteria|isAutoSuggest|getOptions)\b/.test(dataBind);
}
function isRadioGroupLabel(labelElement) {
  const radioRow = labelElement.closest(".input-row.input-row--radiogroup[role='radiogroup']");
  if (!radioRow || !isOracleElementVisible(radioRow) || !labelElement.id || radioRow.getAttribute("aria-labelledby")?.trim() !== labelElement.id || labelElement.ownerDocument.getElementById(labelElement.id) !== labelElement) return false;
  const radioGroup = readOracleChoiceGroup(radioRow, "radio");
  return !!radioGroup && labelElement.id === `${radioGroup.inputs[0].name}-label` && Array.from(radioRow.querySelectorAll(".input-row__label")).filter(rowLabel => rowLabel.closest(".input-row") === radioRow).length === 1;
}
function resolveCurrentControl(rule, kind, root, choiceIdentity, textIdentity) {
  const ruleInput = rule.$input;
  if (!root.isConnected) return null;
  if (kind === "pills" && ruleInput.isConnected) return root.contains(ruleInput) && isOracleElementVisible(ruleInput) ? ruleInput : null;
  const matchingLabels = Array.from(root.querySelectorAll(".input-row__label")).filter(labelElement => labelMatches(labelElement, rule.label) && (isOracleElementVisible(labelElement) || kind === "radios" && isRadioGroupLabel(labelElement)));
  if (matchingLabels.length !== 1) return null;
  const inputRow = matchingLabels[0].closest(".input-row");
  if (kind === "date") return inputRow === ruleInput && root.contains(ruleInput) && isOracleElementVisible(ruleInput) ? ruleInput : null;
  if (kind === "text" || kind === "email" || kind === "select") {
    if (!inputRow || !textIdentity || !root.contains(inputRow)) return null;
    const matchedLabel = matchingLabels[0];
    const candidates = Array.from(inputRow.querySelectorAll("input, textarea")).filter(control => kind === "text" ? isPlainTextControl(control) : kind === "email" ? control.matches('input[type="email"]') : isStaticSelectControl(control)).map(control => control).filter(control => control.closest(".input-row") === inputRow && control.tagName === textIdentity.tagName && control.type === textIdentity.type && control.name === textIdentity.name && (control.id === textIdentity.id || !!textIdentity.name && !!control.id && matchedLabel.control === control));
    const candidate = candidates.length === 1 ? candidates[0] : null;
    return candidate && (!ruleInput.isConnected || candidate === ruleInput) && isOracleElementVisible(candidate) ? candidate : null;
  }
  if (kind === "checkboxes" || kind === "radios") {
    if (!inputRow || !choiceIdentity || !root.contains(inputRow) || ruleInput.isConnected && inputRow !== ruleInput || Array.from(inputRow.querySelectorAll(".input-row__label")).filter(rowLabel => rowLabel.closest(".input-row") === inputRow).length !== 1) return null;
    const choiceGroup = readOracleChoiceGroup(inputRow, kind === "radios" ? "radio" : "checkbox");
    return choiceGroup && choiceGroup.identity === choiceIdentity ? (kind === "checkboxes" && (rule.$checkboxs = choiceGroup.inputs), inputRow) : null;
  }
  const pillContainers = Array.from(inputRow?.querySelectorAll(".cx-select-pills-container") || []).filter(container => container.closest(".input-row") === inputRow && isOracleElementVisible(container));
  return pillContainers.length === 1 ? pillContainers[0] : null;
}
function createInactiveProgressBinding(isCurrent = () => true) {
  let isDisposed = false;
  return Object.assign(() => {
    isDisposed = true;
  }, {
    isCurrent: () => !isDisposed && isCurrent(),
    flush: async () => ({
      verificationStatus: isDisposed || !isCurrent() ? "cancelled" : "settled",
      pendingVerificationCount: 0
    })
  });
}
export function bindOracleCommittedFieldProgress(rules, progressTracker, canCommitSelect: (...args: any[]) => any = () => true) {
  let pendingVerification;
  let resolveDisposed;
  let activeFlush;
  if (typeof document === "undefined" || typeof MutationObserver === "undefined") return createInactiveProgressBinding();
  rules = mergeRetainedConditionalRules(rules, progressTracker);
  const labelCounts = new Map();
  for (const rule of rules) {
    const key = normalizeFieldLabel(rule.label);
    labelCounts.set(key, (labelCounts.get(key) || 0) + 1);
  }
  const trackedFields = rules.flatMap(rule => {
    const kind = getProgressKind(rule);
    const key = normalizeFieldLabel(rule.label);
    const input = rule.$input;
    const scope = progressScopeByInput.get(input);
    if (scope && scope.pageUrl !== document.location.href) return [];
    const root = scope ? scope.root : input ? findProgressRoot(input) : null;
    const choiceIdentity = scope?.choiceIdentity || (kind === "checkboxes" ? getRuleCheckboxGroup(rule)?.identity : kind === "radios" ? getRuleRadioGroup(rule)?.identity : undefined);
    const trackSelectPresence = kind === "select" && (scope?.trackSelectPresence ?? hasMatchingRowLabel(input, rule.label));
    const textIdentity = kind === "text" || kind === "email" || kind === "select" ? {
      tagName: input.tagName,
      type: input.type,
      name: input.name,
      id: input.id
    } : undefined;
    const conditionalQuestion = scope?.conditionalQuestion || ((kind === "pills" || kind === "text") && root ? getConditionalQuestion(rule, input, root) : undefined);
    return kind && key && labelCounts.get(key) === 1 && root ? [{
      rule,
      kind,
      key,
      root,
      choiceIdentity,
      textIdentity,
      trackSelectPresence,
      conditionalQuestion
    }] : [];
  });
  const pageUrl = document.location.href;
  const initialFieldStatus = progressTracker.fieldStatus;
  const isCurrent = () => document.location.href === pageUrl && progressTracker.fieldStatus === initialFieldStatus;
  if (!trackedFields.length) return createInactiveProgressBinding(isCurrent);
  let isDisposed = false;
  let isScheduled = false;
  let evaluationRun = 0;
  let settledRun = 0;
  let isVerifying = false;
  let allowReschedule = true;
  let pendingKeys = new Set();
  const unconfirmedKeys = new Set();
  const disposedPromise = new Promise(resolve => {
    resolveDisposed = resolve;
  });
  const removedKeys = new Set();
  const reportFieldProgress = (rule, key, isFilled) => {
    const isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => normalizeFieldLabel(filledLabel) === key);
    const isMarkedMissing = progressTracker.fieldStatus.missingFields.some(missingLabel => normalizeFieldLabel(missingLabel) === key);
    return (isFilled ? !isMarkedFilled || !!isMarkedMissing : !!isMarkedFilled || !isMarkedMissing) && (isFilled ? progressTracker.updateFilledProgress(rule.label) : progressTracker.updateMissedProgress(rule.label), true);
  };
  const evaluateFields = () => {
    if (isDisposed) return;
    if (!isCurrent()) {
      dispose();
      return;
    }
    allowReschedule = true;
    const runId = ++evaluationRun;
    let progressChanged = false;
    const verifications = [];
    const verifyingKeys = new Set();
    for (const {
      rule,
      kind,
      key,
      root,
      choiceIdentity,
      textIdentity,
      trackSelectPresence,
      conditionalQuestion
    } of (isVerifying || (unconfirmedKeys.clear(), pendingKeys = new Set()), trackedFields)) {
      const currentControl = resolveCurrentControl(rule, kind, root, choiceIdentity, textIdentity);
      const ruleInput = rule.$input;
      if ((kind === "pills" || kind === "text") && conditionalQuestion && !currentControl && isOracleElementVisible(root) && !Array.from(root.querySelectorAll(".input-row__label")).some(rowLabel => isOracleElementVisible(rowLabel) && labelMatches(rowLabel, rule.label))) {
        if (removedKeys.has(key)) continue;
        const isRequiredTracked = progressTracker.fieldStatus.fieldRequiredStatus.some(requiredStatus => normalizeFieldLabel(requiredStatus.label) === key);
        if (isRequiredTracked) progressChanged = reportFieldProgress(rule, key, false) || progressChanged;
        if (!isVerifying) {
          verifyingKeys.add(key);
          verifications.push(readConditionalQuestionHidden(conditionalQuestion).then(isHidden => {
            if (!(isDisposed || evaluationRun !== runId || !isCurrent() || !isOracleElementVisible(root) || resolveCurrentControl(rule, kind, root, choiceIdentity, textIdentity) || !root.classList.contains(conditionalQuestion.blockId) || Array.from(root.querySelectorAll(".input-row__label")).some(rowLabel => isOracleElementVisible(rowLabel) && labelMatches(rowLabel, rule.label)))) {
              pendingKeys.delete(key);
              if (isHidden === undefined) unconfirmedKeys.add(key);
              if (!isHidden) {
                if (!isRequiredTracked) progressTracker.updateFieldRequiredStatus(rule);
                if (reportFieldProgress(rule, key, false)) progressTracker.syncProgress();
                return;
              }
              removedKeys.add(key);
              progressTracker.removeFieldStatus(rule.label);
            }
          }));
        }
        continue;
      }
      if (trackSelectPresence && !currentControl && isOracleElementVisible(root) && (!ruleInput.isConnected || root.contains(ruleInput) && !isOracleElementVisible(ruleInput)) && !Array.from(root.querySelectorAll(".input-row__label")).some(rowLabel => isOracleElementVisible(rowLabel) && labelMatches(rowLabel, rule.label))) {
        removedKeys.add(key);
        progressTracker.removeFieldStatus(rule.label);
        continue;
      }
      if (currentControl && currentControl !== rule.$input) {
        rule.$input = currentControl;
        if (conditionalQuestion) progressScopeByInput.set(currentControl, {
          root,
          pageUrl,
          choiceIdentity,
          trackSelectPresence,
          conditionalQuestion
        });
      }
      if (!progressTracker.fieldStatus.fieldRequiredStatus.some(requiredStatus => normalizeFieldLabel(requiredStatus.label) === key)) {
        if (!currentControl || !removedKeys.has(key) && !conditionalQuestion) continue;
        progressTracker.updateFieldRequiredStatus(rule);
        removedKeys.delete(key);
      }
      if (kind === "date") {
        const dateInputs = currentControl ? Array.from(currentControl.querySelectorAll("input")) : [];
        const monthInput = dateInputs.find(dateInput => dateInput.id.startsWith("month-"));
        const isDateComplete = !!monthInput && dateInputs.length === 3 && dateInputs.every(dateInput => isOracleElementVisible(dateInput) && !!dateInput.value.trim() && dateInput.validity.valid && dateInput.getAttribute("aria-expanded") !== "true" && !dateInput.closest('[aria-invalid="true"], .input-row--invalid'));
        if (isDateComplete) {
          if (!isVerifying) {
            verifyingKeys.add(key);
            const dateSnapshot = JSON.stringify(dateInputs.map(dateInput => [dateInput.id, dateInput.name, dateInput.value]));
            verifications.push(readOracleSelectCommit(monthInput, "readOracleCommittedDate").then(committed => {
              if (!isDisposed && evaluationRun === runId && isCurrent() && resolveCurrentControl(rule, kind, root, choiceIdentity, textIdentity) === currentControl && dateSnapshot === JSON.stringify(Array.from(currentControl.querySelectorAll("input")).map(dateInput => [dateInput.id, dateInput.name, dateInput.value]))) {
                pendingKeys.delete(key);
                if (committed === undefined) unconfirmedKeys.add(key);
                if (reportFieldProgress(rule, key, committed === true)) progressTracker.syncProgress();
              }
            }));
          }
        } else progressChanged = reportFieldProgress(rule, key, false) || progressChanged;
        continue;
      }
      if (kind === "select") {
        const selectInput = currentControl;
        const hasSelectValue = !!selectInput && isOracleElementVisible(selectInput) && !!selectInput.value.trim() && selectInput.validity.valid && selectInput.getAttribute("aria-expanded") !== "true" && !selectInput.closest('[aria-invalid="true"]') && !selectInput.closest(".input-row")?.classList.contains("input-row--invalid");
        if (hasSelectValue && canCommitSelect(selectInput)) {
          if (!isVerifying) {
            verifyingKeys.add(key);
            const selectedValue = selectInput.value;
            const selectId = selectInput.id;
            const selectName = selectInput.name;
            verifications.push(readOracleSelectCommit(selectInput).then(committed => {
              if (!isDisposed && evaluationRun === runId && isCurrent() && resolveCurrentControl(rule, kind, root, choiceIdentity, textIdentity) === selectInput && selectInput.value === selectedValue && selectInput.id === selectId && selectInput.name === selectName) {
                pendingKeys.delete(key);
                if (committed === undefined) unconfirmedKeys.add(key);
                if (reportFieldProgress(rule, key, committed === true && canCommitSelect(selectInput))) progressTracker.syncProgress();
              }
            }));
          }
        } else progressChanged = reportFieldProgress(rule, key, false) || progressChanged;
        continue;
      }
      const isCommitted = !!currentControl && (kind === "email" ? hasCommittedOracleEmailValue(currentControl) : kind === "text" ? hasCommittedTextValue(currentControl) : kind === "checkboxes" ? isCheckboxGroupCommitted(currentControl) : kind === "radios" ? isRadioGroupCommitted(currentControl) : readOraclePillSelection(currentControl)?.committed === true);
      progressChanged = reportFieldProgress(rule, key, isCommitted) || progressChanged;
    }
    if (progressChanged) progressTracker.syncProgress();
    if (verifications.length) {
      isVerifying = true;
      pendingKeys = verifyingKeys;
      pendingVerification = Promise.all(verifications).then(() => {
        isVerifying = false;
        pendingVerification = undefined;
        if (evaluationRun !== runId || pendingKeys.size) {
          if (!isDisposed && allowReschedule) scheduleEvaluation();
        } else settledRun = runId;
      });
    } else if (!isVerifying) settledRun = runId;
  };
  const scheduleEvaluation = () => {
    if (!(isScheduled || isDisposed)) {
      isScheduled = true;
      queueMicrotask(() => {
        isScheduled = false;
        evaluateFields();
      });
    }
  };
  const roots = new Set(trackedFields.map(field => field.root));
  const handleDocumentEvent = event => {
    if (event.target instanceof Node && [...roots].some(root => root.contains(event.target))) scheduleEvaluation();
  };
  const observer = new MutationObserver(scheduleEvaluation);
  const TRACKED_EVENTS = ["input", "change", "click", "transitionend", "animationend"];
  const dispose = () => {
    for (const eventType of (isDisposed = true, resolveDisposed(), observer.disconnect(), TRACKED_EVENTS)) document.removeEventListener(eventType, handleDocumentEvent, true);
  };
  for (const root of roots) observer.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["class", "style", "aria-checked", "aria-pressed", "aria-selected", "aria-invalid", "aria-hidden", "aria-labelledby", "aria-expanded", "disabled", "readonly", "hidden", "inert", "value", "checked", "required", "data-bind", "id", "for", "name", "type", "role", "aria-autocomplete", "aria-controls", "pattern", "minlength", "maxlength"]
  });
  for (const parentElement of new Set([...roots].map(root => root.parentElement).filter(Boolean))) if (!roots.has(parentElement)) observer.observe(parentElement, {
    childList: true,
    attributes: true,
    attributeFilter: ["class", "style", "hidden", "aria-hidden", "inert"]
  });
  for (const eventType of TRACKED_EVENTS) document.addEventListener(eventType, handleDocumentEvent, true);
  const flush = (options: Record<string, any> = {}) => {
    let timeoutId;
    if (activeFlush) return activeFlush;
    const timeoutMs = Math.max(0, Math.min(options.timeoutMs ?? 1500, 1500));
    const deadline = Date.now() + timeoutMs;
    let isTimedOut = false;
    const timeoutPromise = new Promise(resolve => {
      timeoutId = setTimeout(() => {
        isTimedOut = true;
        resolve();
      }, timeoutMs);
    });
    return activeFlush = (async () => {
      evaluateFields();
      for (;;) {
        if (isDisposed || !isCurrent()) {
          dispose();
          return {
            verificationStatus: "cancelled",
            pendingVerificationCount: pendingKeys.size
          };
        }
        if (isTimedOut || Date.now() >= deadline) {
          const unresolvedKeys = new Set([...pendingKeys, ...unconfirmedKeys]);
          ++evaluationRun;
          allowReschedule = false;
          let progressChanged = false;
          for (const {
            rule,
            key
          } of trackedFields) if (unresolvedKeys.has(key)) progressChanged = reportFieldProgress(rule, key, false) || progressChanged;
          if (progressChanged) progressTracker.syncProgress();
          return {
            verificationStatus: "timed_out",
            pendingVerificationCount: unresolvedKeys.size
          };
        }
        if (!pendingVerification && !isScheduled && settledRun === evaluationRun) return {
          verificationStatus: unconfirmedKeys.size ? "unconfirmed" : "settled",
          pendingVerificationCount: unconfirmedKeys.size
        };
        await Promise.race([pendingVerification ?? Promise.resolve(), timeoutPromise, disposedPromise]);
        await Promise.resolve();
      }
    })().finally(() => {
      clearTimeout(timeoutId);
      activeFlush = undefined;
    });
  };
  evaluateFields();
  return Object.assign(dispose, {
    flush,
    isCurrent: () => !isDisposed && isCurrent()
  });
}
async function readConditionalQuestionHidden(conditionalQuestion) {
  let timeoutId;
  if (typeof chrome !== "undefined" && chrome.runtime?.id) try {
    const response = await Promise.race([Promise.resolve().then(() => sendToBackground({
      name: "readOracleConditionalQuestion",
      body: conditionalQuestion
    })), new Promise(resolve => {
      timeoutId = setTimeout(() => resolve(undefined), 1000);
    })]);
    return typeof response?.hidden === "boolean" ? response.hidden : undefined;
  } catch {
    return;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}
export async function readOracleSelectCommit(input, messageName = "readOracleStaticSelectOptions") {
  let timeoutId;
  if (input.id && input.name && typeof chrome !== "undefined" && chrome.runtime?.id) try {
    const response = await Promise.race([Promise.resolve().then(() => sendToBackground({
      name: messageName,
      body: {
        id: input.id,
        name: input.name,
        ...(messageName === "readOracleStaticSelectOptions" ? {
          readSelection: true
        } : {})
      }
    })), new Promise(resolve => {
      timeoutId = setTimeout(() => resolve(undefined), 1000);
    })]);
    return typeof response?.committed === "boolean" ? response.committed : undefined;
  } catch {
    return;
  } finally {
    clearTimeout(timeoutId);
  }
}
