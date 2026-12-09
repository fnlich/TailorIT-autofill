import { FIELD_TYPE } from "../../constants/core-enums";
import { waitForCondition } from "../../fill/methods/observer";
import { CONTINUE_BUTTON_SELECTOR, RESUME_FILE_INPUT_SELECTOR, RESUME_UPLOADED_LINK_SELECTOR, RESUME_DELETE_SELECTOR, SELECT_OPTIONS_LOAD_TIMEOUT, SELECT_OPTIONS_POLL_INTERVAL } from "../../constants/sites/cisco";
import { ARRAY_OF_OBJECT_FIELDSET_SELECTOR, FORM_SELECTOR, FIELD_CONTAINER_SELECTOR } from "../../constants/sites/shared";
export { FORM_SELECTOR };
export { FIELD_CONTAINER_SELECTOR };
export { CONTINUE_BUTTON_SELECTOR };
export { RESUME_FILE_INPUT_SELECTOR };
export { RESUME_UPLOADED_LINK_SELECTOR };
export { RESUME_DELETE_SELECTOR };
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}
function hasHiddenAncestor(element) {
  let current = element;
  while (current && current !== document.documentElement) {
    if (current.hidden || current.getAttribute("aria-hidden") === "true" || current.classList.contains("hidden") || current.classList.contains("hide") || current.classList.contains("collapse") && !current.classList.contains("show")) return true;
    const computedStyle = window.getComputedStyle(current);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden" || computedStyle.visibility === "collapse" || Number(computedStyle.opacity || "1") === 0) return true;
    current = current.parentElement;
  }
  return false;
}
export function isActuallyVisible(element) {
  if (!(element instanceof HTMLElement) || hasHiddenAncestor(element)) return false;
  if (typeof element.checkVisibility === "function") {
    const checkVisibility = element.checkVisibility.bind(element);
    const isVisible = checkVisibility({
      checkOpacity: true,
      checkVisibilityCSS: true,
      contentVisibilityAuto: true,
      opacityProperty: true,
      visibilityProperty: true
    });
    if (!isVisible) return false;
  }
  if (typeof element.getClientRects === "function") {
    const clientRects = element.getClientRects();
    if (clientRects.length === 0) return false;
  }
  return true;
}
function readStepFromUrl() {
  const url = new URL(window.location.href);
  const stepName = normalizeText(url.searchParams.get("stepname")).toLowerCase();
  const stepIndex = Number(url.searchParams.get("step") || "0");
  return {
    key: stepName || `step-${stepIndex || 0}`,
    index: Number.isFinite(stepIndex) ? stepIndex : 0,
    title: stepName || `step ${stepIndex || 0}`
  };
}
export function getCurrentCiscoStep() {
  return readStepFromUrl();
}
export function getStepInfo() {
  return readStepFromUrl();
}
export function getFormRoot() {
  return document.querySelector(FORM_SELECTOR);
}
export function getCiscoRegularFillRules(rules) {
  return rules.filter(rule => rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT);
}
function isPersonalInformationStep() {
  const {
    index: stepIndex,
    key: stepKey
  } = readStepFromUrl();
  return stepIndex <= 1 || stepKey === "personalinformation";
}
function isReviewStep(root: ParentNode = document) {
  const {
    key: stepKey
  } = readStepFromUrl();
  const normalizedStepKey = stepKey.trim().toLowerCase();
  return normalizedStepKey.includes("review") || normalizedStepKey.includes("submit") || !!root.querySelector(".summary-text, .summary-item, .summary-label, .summary-value");
}
function isLeafFieldContainer(container) {
  if (container.classList.contains("field-object")) return false;
  const hasDirectChildField = Array.from(container.children).some(child => child instanceof HTMLElement && child.matches(".form-group.field, fieldset, .col-md-6 .form-group.field, .col-md-12 .form-group.field"));
  if (hasDirectChildField) return false;
  const hasNestedColumnField = Array.from(container.querySelectorAll(":scope .col-md-6 .form-group.field, :scope .col-md-12 .form-group.field")).some(nestedField => nestedField !== container);
  return !hasNestedColumnField;
}
function getCleanLabelText(labelElement) {
  if (!labelElement) return "";
  const labelClone = labelElement.cloneNode(true);
  labelClone.querySelectorAll(".required,[aria-hidden='true']").forEach(node => {
    node.remove();
  });
  return normalizeText(labelClone.textContent);
}
function getCheckboxMarkdownLabel(container) {
  if (!container.querySelector(".checkbox")) return "";
  const column = container.closest(".col-md-6, .col-md-12");
  let sibling = column?.previousElementSibling ?? null;
  while (sibling) {
    if (!(sibling instanceof HTMLElement)) {
      sibling = sibling.previousElementSibling;
      continue;
    }
    const markdown = sibling.querySelector(".markdown p, .markdown");
    if (markdown) return normalizeText(markdown.textContent);
    const hasFormControl = !!sibling.querySelector("input, textarea, select, .checkbox, .radio");
    if (hasFormControl) break;
    sibling = sibling.previousElementSibling;
  }
  return "";
}
function isGenericOptionPrompt(label) {
  const normalizedLabel = normalizeText(label).toLowerCase();
  return normalizedLabel === "please select an option below:";
}
function getPrecedingQuestionText(container) {
  let sibling = container.closest(".col-md-6, .col-md-12")?.previousElementSibling ?? container.previousElementSibling;
  while (sibling) {
    if (!(sibling instanceof HTMLElement)) {
      sibling = sibling.previousElementSibling;
      continue;
    }
    const hasFormControl = !!sibling.querySelector("input, textarea, select, .checkbox, .radio");
    if (hasFormControl) break;
    const markdown = sibling.querySelector(".markdown p, .markdown");
    const questionText = normalizeText(markdown?.textContent || sibling.textContent);
    if (questionText) {
      const isQuestion = questionText.includes("?");
      if (isQuestion || questionText.length <= 220) return questionText;
    }
    sibling = sibling.previousElementSibling;
  }
  return "";
}
function isLanguageChangeField(container) {
  const control = container.querySelector("input, textarea, select");
  return control?.id === "languageChange";
}
function getOptionLabel(input) {
  const labelElement = input.id ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`) : null;
  const labelText = labelElement?.textContent || input.closest("label")?.textContent || input.parentElement?.textContent || "";
  return normalizeText(labelText.replace(/\*/g, " "));
}
function getFieldLabel(container) {
  const controlLabel = getCleanLabelText(container.querySelector("label.control-label, legend"));
  if (controlLabel) return controlLabel;
  const markdownLabel = getCheckboxMarkdownLabel(container);
  if (markdownLabel) return markdownLabel;
  const optionLabelElement = container.querySelector(".checkbox label, .radio label, label");
  if (!optionLabelElement) return "";
  const labelClone = optionLabelElement.cloneNode(true);
  labelClone.querySelectorAll("input, .check, .checkmark").forEach(node => {
    node.remove();
  });
  return normalizeText(labelClone.textContent);
}
function getDateFormat(label, input) {
  const normalizedLabel = normalizeText(label).toLowerCase();
  const isMonthYearDate = !!input.id.match(/\.fromTo\.(startDate|endDate)$/i) || !!input.closest("#educationData, #experienceData");
  return isMonthYearDate ? "MM/YYYY" : normalizedLabel === "what is the earliest date you could start?" || normalizedLabel.includes("earliest date you could start") ? "YYYY/MM/DD" : "MM/DD/YYYY";
}
function getDateDescription(label, input) {
  return `Please format the date as: ${getDateFormat(label, input)}`;
}
function isRequiredField(container) {
  const controlLabel = container.querySelector("label.control-label");
  if (controlLabel?.querySelector(".required")) return true;
  const control = container.querySelector("input, textarea, select");
  return control?.required === true || control?.getAttribute("aria-required") === "true";
}
function getOutermostArrayFieldset(element) {
  const arrayFieldset = element.closest(ARRAY_OF_OBJECT_FIELDSET_SELECTOR);
  if (!(arrayFieldset instanceof HTMLElement)) return null;
  const parentArrayFieldset = arrayFieldset.parentElement?.closest(ARRAY_OF_OBJECT_FIELDSET_SELECTOR);
  return parentArrayFieldset instanceof HTMLElement ? parentArrayFieldset : arrayFieldset;
}
function getVisibleFieldContainers(root) {
  return Array.from(root.querySelectorAll(FIELD_CONTAINER_SELECTOR)).filter(container => isActuallyVisible(container)).filter(container => !isLanguageChangeField(container)).filter(container => isLeafFieldContainer(container)).filter(container => {
    const visibleControls = Array.from(container.querySelectorAll("input, textarea, select")).filter(control => control.type !== "hidden" && control.type !== "file" && !control.disabled && isActuallyVisible(control));
    return visibleControls.length > 0;
  });
}
function getPrimaryControl(container) {
  const ownControls = Array.from(container.querySelectorAll("input, textarea, select")).filter(control => {
    if (control.type === "hidden" || control.type === "file" || control.disabled || !isActuallyVisible(control)) return false;
    const ownerContainer = control.closest(".form-group.field");
    return ownerContainer === container;
  });
  return ownControls[0] ?? null;
}
function getSelectOptions(select) {
  return Array.from(select.options).map(option => normalizeText(option.textContent)).filter(optionText => !isPlaceholderOption(optionText)).filter(Boolean);
}
function isPlaceholderOption(optionText) {
  const normalizedText = optionText.toLowerCase();
  return normalizedText === "please select" || normalizedText === "select";
}
function hasOnlyPlaceholderOptions(select) {
  const options = getSelectOptions(select);
  return options.length === 0 || options.every(isPlaceholderOption);
}
function getSelectOptionsSignature(select) {
  return getSelectOptions(select).join("\x01");
}
function createSyntheticEvent(eventType) {
  const eventInit = {
    bubbles: true,
    cancelable: true
  };
  return eventType.startsWith("key") && typeof KeyboardEvent === "function" ? new KeyboardEvent(eventType, {
    ...eventInit,
    code: "ArrowDown",
    key: "ArrowDown"
  }) : eventType.startsWith("pointer") && typeof PointerEvent === "function" ? new PointerEvent(eventType, {
    ...eventInit,
    pointerType: "mouse"
  }) : typeof MouseEvent === "function" ? new MouseEvent(eventType, eventInit) : new Event(eventType, eventInit);
}
function dispatchSyntheticEvent(element, eventType) {
  try {
    element.dispatchEvent(createSyntheticEvent(eventType));
  } catch {
    element.dispatchEvent(new Event(eventType, {
      bubbles: true,
      cancelable: true
    }));
  }
}
async function ensureSelectOptionsLoaded(select) {
  if (!hasOnlyPlaceholderOptions(select)) return;
  const initialSignature = getSelectOptionsSignature(select);
  try {
    select.focus({
      preventScroll: true
    });
  } catch {
    select.focus();
  }
  for (const eventType of ["pointerdown", "mousedown", "mouseup", "click", "keydown", "keyup"]) dispatchSyntheticEvent(select, eventType);
  await waitForCondition(() => !hasOnlyPlaceholderOptions(select) && getSelectOptionsSignature(select) !== initialSignature, {
    interval: SELECT_OPTIONS_POLL_INTERVAL,
    observeTarget: select,
    timeout: SELECT_OPTIONS_LOAD_TIMEOUT
  });
  select.blur();
}
async function loadLazySelectOptions(root) {
  const selects = Array.from(root.querySelectorAll("select"));
  for (const select of selects) if (!select.disabled && select.type !== "hidden" && isActuallyVisible(select)) await ensureSelectOptionsLoaded(select);
}
function buildRadioGroupRule(container) {
  const radios = Array.from(container.querySelectorAll('input[type="radio"]')).filter(radio => isActuallyVisible(radio) && radio.closest(".form-group.field") === container);
  if (radios.length === 0) return null;
  const label = getFieldLabel(container);
  if (!label) return null;
  const questionText = isGenericOptionPrompt(label) ? getPrecedingQuestionText(container) : "";
  const ruleLabel = questionText || label;
  return {
    label: ruleLabel,
    required: isRequiredField(container),
    type: FIELD_TYPE.RADIOGROUP,
    options: radios.map(radio => getOptionLabel(radio)).filter(Boolean),
    $label: container.querySelector("label.control-label, legend") || container,
    $input: radios[0],
    $radioParent: container
  };
}
function buildCheckboxRule(container) {
  const checkboxes = Array.from(container.querySelectorAll('input[type="checkbox"]')).filter(checkbox => isActuallyVisible(checkbox) && checkbox.closest(".form-group.field") === container);
  if (checkboxes.length === 0) return null;
  const label = getFieldLabel(container);
  return label ? {
    label,
    required: isRequiredField(container),
    type: FIELD_TYPE.CHECKBOX,
    options: checkboxes.length === 1 ? ["Yes", "No"] : checkboxes.map(checkbox => getOptionLabel(checkbox)).filter(Boolean),
    $label: container.querySelector("label.control-label, legend") || container,
    $input: container,
    $checkboxs: checkboxes
  } : null;
}
function buildCurrentlyWorkHereRule(itemFieldset) {
  const checkbox = itemFieldset.querySelector('.daterangepicker-checkbox input[type="checkbox"][id*="currentlyWorkHere"]');
  if (!checkbox || !isActuallyVisible(checkbox)) return null;
  const label = normalizeText(checkbox.closest(".daterangepicker-checkbox")?.textContent || checkbox.getAttribute("aria-label") || "I currently work here");
  return label ? {
    label,
    required: false,
    type: FIELD_TYPE.CHECKBOX,
    options: ["Yes", "No"],
    $label: checkbox.closest(".daterangepicker-checkbox") || checkbox,
    $input: checkbox,
    $checkboxs: [checkbox]
  } : null;
}
function buildSelectRule(container) {
  const control = getPrimaryControl(container);
  const select = control instanceof HTMLSelectElement ? control : null;
  if (!select || !isActuallyVisible(select)) return null;
  const label = getFieldLabel(container);
  return label ? {
    label,
    required: isRequiredField(container),
    type: FIELD_TYPE.SELECT,
    options: getSelectOptions(select),
    $label: container.querySelector("label.control-label, legend") || container,
    $input: select
  } : null;
}
function buildInputRule(container) {
  let description;
  const control = getPrimaryControl(container);
  const textarea = control instanceof HTMLTextAreaElement ? control : null;
  if (textarea && isActuallyVisible(textarea)) {
    const textareaLabel = getFieldLabel(container);
    return textareaLabel ? {
      label: textareaLabel,
      required: isRequiredField(container),
      type: FIELD_TYPE.TEXT,
      $label: container.querySelector("label.control-label, legend") || container,
      $input: textarea
    } : null;
  }
  const input = control instanceof HTMLInputElement && control.type !== "hidden" && control.type !== "radio" && control.type !== "checkbox" ? control : null;
  if (!input || !isActuallyVisible(input)) return null;
  const label = getFieldLabel(container);
  if (!label) return null;
  let fieldType = FIELD_TYPE.TEXT;
  const isTypeahead = input.getAttribute("role") === "combobox" || input.getAttribute("data-attribute") === "asyncTypeahead" || !!input.closest(".async-typeahead-v3");
  const isDateInput = input.type === "date" || !!input.closest(".react-datepicker-wrapper") || !!input.id.match(/\.fromTo\.(startDate|endDate)$/i);
  if (!input.id.match(/\.fromTo\.(startDate|endDate)$/i)) input.closest("#educationData, #experienceData");
  if (isDateInput) {
    fieldType = FIELD_TYPE.DATE;
    description = getDateDescription(label, input);
  } else if (isTypeahead || input.type === "search" || input.getAttribute("autocomplete") === "address-level2") fieldType = FIELD_TYPE.SEARCH;
  return {
    label,
    required: isRequiredField(container),
    type: fieldType,
    description,
    $label: container.querySelector("label.control-label, legend") || container,
    $input: input
  };
}
export function getArrayContainer(fieldType) {
  const containerId = fieldType === FIELD_TYPE.EDUCATION ? "educationData" : "experienceData";
  return getFormRoot()?.querySelector(`fieldset#${containerId}`) ?? null;
}
function getCompositeFieldType(fieldset) {
  return fieldset.id === "educationData" ? FIELD_TYPE.EDUCATION : fieldset.id === "experienceData" ? FIELD_TYPE.EMPLOYMENT : null;
}
export function getCompositeItemFieldsets(arrayContainer) {
  return Array.from(arrayContainer.querySelectorAll(":scope > .row.array-item-list fieldset[id]")).filter(fieldset => {
    const escapedContainerId = arrayContainer.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return RegExp(`^${escapedContainerId}\\[\\d+\\]$`).test(fieldset.id);
  });
}
function getFirstCompositeItemFieldset(arrayContainer) {
  return getCompositeItemFieldsets(arrayContainer)[0] ?? null;
}
function extractItemRules(itemFieldset) {
  const containers = getVisibleFieldContainers(itemFieldset);
  const rules = [];
  for (const container of containers) {
    const rule = buildRadioGroupRule(container) || buildCheckboxRule(container) || buildSelectRule(container) || buildInputRule(container);
    if (rule?.label) rules.push(rule);
  }
  const currentlyWorkHereRule = buildCurrentlyWorkHereRule(itemFieldset);
  if (currentlyWorkHereRule && !rules.some(existingRule => existingRule.type === FIELD_TYPE.CHECKBOX && existingRule.label === currentlyWorkHereRule.label)) rules.push(currentlyWorkHereRule);
  return rules;
}
function buildCompositeRule(arrayContainer, fieldType) {
  const firstItemFieldset = getFirstCompositeItemFieldset(arrayContainer);
  if (!firstItemFieldset) return null;
  const children = extractItemRules(firstItemFieldset);
  if (children.length === 0) return null;
  const addButton = arrayContainer.querySelector(".more-actions .array-button-add") ?? undefined;
  return {
    label: fieldType === FIELD_TYPE.EDUCATION ? "Education" : "Employment",
    required: true,
    type: fieldType,
    $input: addButton,
    children,
    options: children.map(child => ({
      label: child.label,
      type: child.type,
      ...(Array.isArray(child.options) && child.options.length > 0 ? {
        options: child.options
      } : {})
    }))
  };
}
export async function getCompositeRules(fieldType) {
  const arrayContainer = getArrayContainer(fieldType);
  if (!arrayContainer) return [];
  await loadLazySelectOptions(arrayContainer);
  const compositeRules = [];
  for (const itemFieldset of getCompositeItemFieldsets(arrayContainer)) {
    const children = extractItemRules(itemFieldset);
    if (children.length !== 0) compositeRules.push({
      label: fieldType === FIELD_TYPE.EDUCATION ? "Education" : "Employment",
      required: true,
      type: fieldType,
      $input: arrayContainer.querySelector(".more-actions .array-button-add") ?? undefined,
      children,
      options: children.map(child => ({
        label: child.label,
        type: child.type,
        ...(Array.isArray(child.options) && child.options.length > 0 ? {
          options: child.options
        } : {})
      }))
    });
  }
  return compositeRules;
}
export async function extractRules() {
  const formRoot = getFormRoot();
  if (!formRoot || isReviewStep(formRoot)) return [];
  await loadLazySelectOptions(formRoot);
  const rules = [];
  const seenRuleKeys = new Set();
  const topLevelArrayFieldsets = Array.from(formRoot.querySelectorAll(ARRAY_OF_OBJECT_FIELDSET_SELECTOR)).filter(fieldset => !fieldset.closest(`${ARRAY_OF_OBJECT_FIELDSET_SELECTOR} ${ARRAY_OF_OBJECT_FIELDSET_SELECTOR}`));
  for (const arrayFieldset of topLevelArrayFieldsets) {
    const compositeType = getCompositeFieldType(arrayFieldset);
    if (!compositeType) continue;
    const compositeRule = buildCompositeRule(arrayFieldset, compositeType);
    if (compositeRule) rules.push(compositeRule);
  }
  for (const container of getVisibleFieldContainers(formRoot)) {
    const outerArrayFieldset = getOutermostArrayFieldset(container);
    if (outerArrayFieldset) {
      const outerCompositeType = getCompositeFieldType(outerArrayFieldset);
      if (outerCompositeType) continue;
      const firstItemFieldset = getFirstCompositeItemFieldset(outerArrayFieldset);
      if (!firstItemFieldset || !firstItemFieldset.contains(container)) continue;
    }
    const rule = buildRadioGroupRule(container) || buildCheckboxRule(container) || buildSelectRule(container) || buildInputRule(container);
    if (!rule?.label) continue;
    const ruleKey = `${rule.type}:${rule.label}`;
    if (!seenRuleKeys.has(ruleKey)) {
      seenRuleKeys.add(ruleKey);
      rules.push(rule);
    }
  }
  return rules;
}
function getFieldSnapshot(container) {
  const label = getFieldLabel(container);
  if (!label) return null;
  const control = getPrimaryControl(container);
  const select = control instanceof HTMLSelectElement ? control : null;
  if (select && isActuallyVisible(select)) {
    const selectedText = select.selectedOptions?.[0]?.textContent?.trim() || "";
    return {
      label,
      type: FIELD_TYPE.SELECT,
      value: selectedText || select.value,
      text: selectedText
    };
  }
  const radios = Array.from(container.querySelectorAll('input[type="radio"]')).filter(radio => isActuallyVisible(radio) && radio.closest(".form-group.field") === container);
  if (radios.length > 0) {
    const questionText = isGenericOptionPrompt(label) ? getPrecedingQuestionText(container) : "";
    const radioLabel = questionText || label;
    const checkedRadio = radios.find(candidate => candidate.checked);
    return {
      label: radioLabel,
      type: FIELD_TYPE.RADIOGROUP,
      value: checkedRadio?.value || "",
      text: checkedRadio ? getOptionLabel(checkedRadio) : ""
    };
  }
  const checkboxes = Array.from(container.querySelectorAll('input[type="checkbox"]')).filter(checkbox => isActuallyVisible(checkbox) && checkbox.closest(".form-group.field") === container);
  if (checkboxes.length > 0) return {
    label,
    type: FIELD_TYPE.CHECKBOX,
    value: checkboxes.length === 1 ? checkboxes[0].checked ? "Yes" : "No" : checkboxes.filter(checkedCheckbox => checkedCheckbox.checked).map(checkedBox => getOptionLabel(checkedBox))
  };
  const textarea = control instanceof HTMLTextAreaElement ? control : null;
  if (textarea && isActuallyVisible(textarea)) return {
    label,
    type: FIELD_TYPE.TEXT,
    value: textarea.value
  };
  const input = control instanceof HTMLInputElement && control.type !== "hidden" && control.type !== "radio" && control.type !== "checkbox" ? control : null;
  return input && isActuallyVisible(input) ? {
    label,
    type: input.closest(".react-datepicker-wrapper") || input.id.match(/\.fromTo\.(startDate|endDate)$/i) ? FIELD_TYPE.DATE : input.getAttribute("role") === "combobox" || input.getAttribute("data-attribute") === "asyncTypeahead" || input.closest(".async-typeahead-v3") ? FIELD_TYPE.SEARCH : FIELD_TYPE.TEXT,
    value: input.value
  } : null;
}
function toLabelValueMap(fieldSnapshots) {
  const valuesByLabel = {};
  for (const fieldSnapshot of fieldSnapshots) if (fieldSnapshot?.label && fieldSnapshot.value !== undefined) valuesByLabel[fieldSnapshot.label] = fieldSnapshot.value;
  return valuesByLabel;
}
function getCompositeSnapshot(fieldType) {
  const arrayContainer = getArrayContainer(fieldType);
  return arrayContainer ? getCompositeItemFieldsets(arrayContainer).map(itemFieldset => {
    const fieldSnapshots = getVisibleFieldContainers(itemFieldset).map(container => getFieldSnapshot(container)).filter(Boolean);
    const currentlyWorkHereRule = buildCurrentlyWorkHereRule(itemFieldset);
    if (currentlyWorkHereRule) {
      const currentlyWorkHereCheckbox = currentlyWorkHereRule.$checkboxs?.[0];
      fieldSnapshots.push({
        label: currentlyWorkHereRule.label,
        type: FIELD_TYPE.CHECKBOX,
        value: currentlyWorkHereCheckbox?.checked ? "Yes" : "No"
      });
    }
    return toLabelValueMap(fieldSnapshots);
  }).filter(itemSnapshot => Object.keys(itemSnapshot).length > 0) : [];
}
export function getAdditionalFormSnapshotData() {
  return {
    education: getCompositeSnapshot(FIELD_TYPE.EDUCATION),
    employment: getCompositeSnapshot(FIELD_TYPE.EMPLOYMENT)
  };
}
export function getFormSnapshot() {
  const formRoot = getFormRoot();
  const snapshot: Record<string, any> = {};
  if (!formRoot) return snapshot;
  const regularContainers = getVisibleFieldContainers(formRoot).filter(container => {
    const outerArrayFieldset = getOutermostArrayFieldset(container);
    if (!outerArrayFieldset) return true;
    const compositeType = getCompositeFieldType(outerArrayFieldset);
    if (compositeType) return false;
    const firstItemFieldset = getFirstCompositeItemFieldset(outerArrayFieldset);
    return !!firstItemFieldset && firstItemFieldset.contains(container);
  });
  for (const fieldContainer of regularContainers) {
    const fieldSnapshot = getFieldSnapshot(fieldContainer);
    if (fieldSnapshot?.label) snapshot[fieldSnapshot.label] = fieldSnapshot.value;
  }
  if (isPersonalInformationStep()) {
    const uploadedResumeLink = document.querySelector(RESUME_UPLOADED_LINK_SELECTOR);
    if (uploadedResumeLink) snapshot["Resume/CV"] = normalizeText(uploadedResumeLink.textContent);
  }
  const continueButton = formRoot.querySelector(CONTINUE_BUTTON_SELECTOR);
  if (continueButton) snapshot.__buttonText = normalizeText(continueButton.textContent) || normalizeText(continueButton.getAttribute("value"));
  snapshot.__step = getStepInfo().index;
  snapshot.__stepname = getStepInfo().key;
  return snapshot;
}
