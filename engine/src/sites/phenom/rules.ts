import { FIELD_TYPE } from "../../constants/core-enums";
import { removeEndStrings } from "../../core/utils";
import { isPhenomEmploymentDescriptionLabel } from "./answer";
import { CONTINUE_BUTTON_SELECTOR } from "../../constants/sites/phenom";
import { ARRAY_OF_OBJECT_FIELDSET_SELECTOR, FORM_SELECTOR, FIELD_CONTAINER_SELECTOR } from "../../constants/sites/shared";
export { FORM_SELECTOR };
export { FIELD_CONTAINER_SELECTOR };
export { CONTINUE_BUTTON_SELECTOR };
export function getPhenomFillRequestUrl(href = window.location.href) {
  const cleanedUrl = removeEndStrings(href);
  try {
    const url = new URL(cleanedUrl);
    if (!url.searchParams.has("step") && !url.searchParams.has("stepname")) return cleanedUrl;
    url.searchParams.delete("step");
    url.searchParams.delete("stepname");
    return url.toString();
  } catch {
    return cleanedUrl;
  }
}
export function isActuallyVisible(element) {
  if (!(element instanceof HTMLElement) || element.closest(".hidden,[hidden],[aria-hidden='true']")) return false;
  const computedStyle = window.getComputedStyle(element);
  return computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && Number(computedStyle.opacity || "1") !== 0 && (typeof element.checkVisibility === "function" ? element.checkVisibility() : !!element.offsetParent || computedStyle.position === "fixed");
}
function getCleanLabelText(labelElement) {
  if (!labelElement) return "";
  const clone = labelElement.cloneNode(true);
  clone.querySelectorAll("input, .check, .checkmark, .required, [aria-hidden='true']").forEach(node => {
    node.remove();
  });
  return clone.textContent?.replace(/\s+/g, " ").replace(/\s*[:\uff1a]\s*$/, "").trim() || ""; // \uff1a = full-width :
}
export function getPreferredFieldLabel({
  directLabel,
  parentObjectLabel,
  parentObjectClasses
}) {
  const isSkillsObject = parentObjectClasses?.includes("skills") === true;
  return isSkillsObject && parentObjectLabel ? parentObjectLabel.replace(/\s*[:\uff1a]\s*$/, "").trim() // \uff1a = full-width :
  : directLabel.replace(/\s*[:\uff1a]\s*$/, "").trim(); // \uff1a = full-width :
}
function getFieldLabel(fieldContainer) {
  const labelElement = fieldContainer.querySelector("label.control-label") || fieldContainer.querySelector("legend");
  const directLabel = getCleanLabelText(labelElement);
  if (directLabel) {
    const parentObject = fieldContainer.closest(".form-group.field.field-object");
    const parentObjectLabel = parentObject && parentObject !== fieldContainer ? getCleanLabelText(parentObject.querySelector("legend")) : "";
    return getPreferredFieldLabel({
      directLabel,
      parentObjectLabel,
      parentObjectClasses: parentObject ? Array.from(parentObject.classList) : []
    });
  }
  const fallbackLabel = fieldContainer.querySelector(".checkbox label, .radio label, label");
  return getCleanLabelText(fallbackLabel);
}
function isFieldRequired(fieldContainer) {
  const labelElement = fieldContainer.querySelector("label.control-label, label");
  if (labelElement?.querySelector(".required")) return true;
  const input = fieldContainer.querySelector("input, textarea, select");
  return input?.required === true || input?.getAttribute("aria-required") === "true";
}
function isRequiredSelect(select, fieldContainer) {
  return select instanceof HTMLSelectElement && !select.disabled && (select.required || select.getAttribute("aria-required") === "true" || !!fieldContainer.querySelector(".required") || !!fieldContainer.querySelector(".error-detail, [role='alert'], .text-danger"));
}
function hasRequiredSelect(fieldContainer) {
  const select = Array.from(fieldContainer.querySelectorAll("select")).find(candidate => candidate.closest(".form-group.field") === fieldContainer);
  return !!select && isRequiredSelect(select, fieldContainer);
}
function isHiddenApplicantSourceField(fieldContainer) {
  if (isActuallyVisible(fieldContainer)) return false;
  const select = Array.from(fieldContainer.querySelectorAll("select")).find(candidate => candidate.closest(".form-group.field") === fieldContainer);
  if (!select) return false;
  const selectIdentity = `${select.id || ""} ${select.name || ""}`.toLowerCase();
  const label = getFieldLabel(fieldContainer).replace(/\*/g, "").toLowerCase();
  return selectIdentity.includes("applicantsource") || label === "how did you hear about us?" || label === "how did you hear about us";
}
function getFieldContainers(root, options = {}) {
  const {
    includeDisabled = false
  } = (options as any);
  return Array.from(root.querySelectorAll(FIELD_CONTAINER_SELECTOR)).filter(container => !isHiddenApplicantSourceField(container)).filter(container => isActuallyVisible(container) || hasRequiredSelect(container)).filter(container => isLeafField(container)).filter(container => {
    const inputs = Array.from(container.querySelectorAll("input, textarea, select")).filter(input => input.type !== "hidden" && (includeDisabled || !input.disabled) && (isActuallyVisible(input) || input instanceof HTMLSelectElement && isRequiredSelect(input, container)));
    return inputs.length > 0;
  });
}
function isLeafField(fieldContainer) {
  if (fieldContainer.classList.contains("field-object")) return false;
  const hasNestedChildField = Array.from(fieldContainer.children).some(child => child instanceof HTMLElement && child.matches(".form-group.field, fieldset.field.field-array.field-array-of-object"));
  if (hasNestedChildField) return false;
  const hasNestedField = Array.from(fieldContainer.querySelectorAll(":scope .form-group.field")).some(nestedField => nestedField !== fieldContainer);
  return !hasNestedField;
}
function getOuterArrayFieldset(element) {
  const arrayFieldset = element.closest(ARRAY_OF_OBJECT_FIELDSET_SELECTOR);
  if (!(arrayFieldset instanceof HTMLElement)) return null;
  const parentArrayFieldset = arrayFieldset.parentElement?.closest(ARRAY_OF_OBJECT_FIELDSET_SELECTOR);
  return parentArrayFieldset instanceof HTMLElement ? parentArrayFieldset : arrayFieldset;
}
function getPrimaryInput(fieldContainer, options = {}) {
  const {
    includeDisabled = false
  } = (options as any);
  const inputs = Array.from(fieldContainer.querySelectorAll("input, textarea, select")).filter(input => {
    if (input.type === "hidden" || !includeDisabled && input.disabled || !isActuallyVisible(input) && !(input instanceof HTMLSelectElement && isRequiredSelect(input, fieldContainer))) return false;
    const ownerContainer = input.closest(".form-group.field");
    return ownerContainer === fieldContainer;
  });
  return inputs[0] ?? null;
}
function getSelectOptionTexts(select) {
  return Array.from(select.options).map(option => option.textContent?.replace(/\s+/g, " ").trim() || "").filter(Boolean);
}
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
async function waitForDatepickerPopper(input) {
  const calendarWidget = input.closest(".calendar-widget");
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const popper = calendarWidget?.querySelector(".react-datepicker-popper") || document.querySelector(".react-datepicker-popper");
    if (popper && isActuallyVisible(popper)) return popper;
    await sleep(50);
  }
  return null;
}
function closeDatepicker(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key: "Escape"
  }));
  input.blur();
  document.body.click();
}
function isPhenomFromToDateInput(input) {
  const identity = `${input.id || ""} ${input.name || ""}`;
  return /(?:educationData|experienceData)\[\d+\]\.fromTo\.(?:startDate|endDate)/i.test(identity);
}
export function extractPhenomDateFormatFromText(text) {
  const normalizedText = String(text ?? "");
  if (normalizedText.trim()) {
    if (/\b(?:yyyy|yy)\s*-\s*(?:mm|m)\s*-\s*(?:dd|d)\b/i.test(normalizedText)) return "YYYY-MM-DD";
    if (/\b(?:yyyy|yy)\s*\/\s*(?:mm|m)\s*\/\s*(?:dd|d)\b/i.test(normalizedText)) return "YYYY/MM/DD";
    if (/\b(?:mm|m)\s*\/\s*(?:dd|d)\s*\/\s*(?:yyyy|yy)\b/i.test(normalizedText)) return "MM/DD/YYYY";
    if (/\b(?:mm|m)\s*\/\s*(?:yyyy|yy)\b/i.test(normalizedText) || /\b(?:month|mm)\s*[-/ ]+\s*(?:year|yyyy)\b/i.test(normalizedText)) return "MM/YYYY";
    if (/\b(?:yyyy|year)\b/i.test(normalizedText) && !/\b(?:mm|month|dd|day)\b/i.test(normalizedText)) return "YYYY";
  }
}
function collectDateHintTexts(input) {
  const hints = [input.placeholder, input.getAttribute("aria-label"), input.getAttribute("title"), input.getAttribute("data-date-format"), input.getAttribute("data-format"), input.getAttribute("format")];
  const labelElement = input.id ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`) : null;
  hints.push(labelElement?.textContent);
  const container = input.closest(".form-group.field, .calendar-widget");
  if (container) hints.push(container.querySelector(".help-block, .description, .hint, .form-text, .text-muted, .control-label")?.textContent, container.textContent);
  const fieldset = input.closest("fieldset[id]");
  if (fieldset) {
    const legend = fieldset.querySelector("legend");
    hints.push(legend?.textContent);
  }
  return hints.filter(hint => !!hint && !!hint.trim());
}
export function getPhenomDateDescriptionFromDom(input) {
  for (const hintText of collectDateHintTexts(input)) {
    const dateFormat = extractPhenomDateFormatFromText(hintText);
    if (dateFormat) return dateFormat;
  }
}
export function inferDateFormatFromDatepicker(input, popper) {
  const domDateFormat = getPhenomDateDescriptionFromDom(input);
  if (popper) {
    const hasMonthPicker = !!popper.querySelector(".react-datepicker__monthPicker") || !!popper.querySelector(".react-datepicker__month-text");
    const hasYearSelect = !!popper.querySelector(".range-select") || !!popper.querySelector(".react-datepicker__year-select");
    const hasYearPicker = !!popper.querySelector(".react-datepicker__year") || !!popper.querySelector(".react-datepicker__year-text");
    const hasDayPicker = !!popper.querySelector(".react-datepicker__day");
    return hasMonthPicker && hasYearSelect && !hasDayPicker || hasMonthPicker && !hasDayPicker ? "MM/YYYY" : hasDayPicker ? "MM/DD/YYYY" : (hasYearPicker || hasYearSelect) && !hasMonthPicker ? "YYYY" : domDateFormat || "YYYY-MM-DD";
  }
  if (domDateFormat) return domDateFormat;
  const placeholder = input.placeholder.trim().toLowerCase();
  return input.type === "date" || placeholder === "yyyy-mm-dd" ? "YYYY-MM-DD" : isPhenomFromToDateInput(input) ? "MM/DD/YYYY" : "YYYY-MM-DD";
}
async function detectDateFormat(input) {
  input.focus();
  input.click();
  const popper = await waitForDatepickerPopper(input);
  const dateFormat = inferDateFormatFromDatepicker(input, popper);
  closeDatepicker(input);
  await sleep(50);
  return dateFormat;
}
function isDateInput(input) {
  return input.type === "date" || input.placeholder === "yyyy-MM-dd" || !!input.closest(".calendar-widget") || isPhenomFromToDateInput(input);
}
function isSearchInput(input) {
  return input.getAttribute("role") === "combobox" || input.getAttribute("aria-autocomplete") === "list" || input.getAttribute("data-attribute") === "asyncTypeahead" || input.type === "search" || !!input.closest(".async-typeahead-v3, .rbt");
}
export function shouldTreatCiscoEducationSchoolAsSearch(hostname, label, fieldsetId) {
  const normalizedLabel = label.replace(/\s+/g, " ").trim().toLowerCase();
  return hostname.trim().toLowerCase() === "careers.cisco.com" && fieldsetId === "educationData" && ["school", "school name", "school or university"].includes(normalizedLabel);
}
function getOptionLabel(input) {
  const labelElement = input.id ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`) : null;
  return getCleanLabelText(labelElement || input.closest("label") || input.parentElement);
}
function isCheckboxChecked(checkbox) {
  const isCheckedAttr = checkbox.getAttribute("ischecked");
  if (isCheckedAttr === "true") return true;
  if (isCheckedAttr === "false") return false;
  const ariaChecked = checkbox.getAttribute("aria-checked");
  return ariaChecked === "true" || ariaChecked !== "false" && checkbox.checked;
}
function buildRadioRule(fieldContainer) {
  const radios = Array.from(fieldContainer.querySelectorAll('input[type="radio"]')).filter(radio => isActuallyVisible(radio) && radio.closest(".form-group.field") === fieldContainer);
  if (radios.length === 0) return null;
  const label = getFieldLabel(fieldContainer);
  return {
    label,
    required: isFieldRequired(fieldContainer),
    type: FIELD_TYPE.RADIOGROUP,
    options: radios.map(radioInput => getOptionLabel(radioInput)).filter(Boolean),
    $label: fieldContainer.querySelector("label.control-label, legend") || fieldContainer,
    $input: radios[0],
    $radioParent: fieldContainer
  };
}
function buildCheckboxRule(fieldContainer) {
  const checkboxes = Array.from(fieldContainer.querySelectorAll('input[type="checkbox"]')).filter(checkbox => isActuallyVisible(checkbox) && checkbox.closest(".form-group.field") === fieldContainer);
  if (checkboxes.length === 0) return null;
  const options = checkboxes.length === 1 ? ["Yes", "No"] : checkboxes.map(checkboxInput => getOptionLabel(checkboxInput)).filter(Boolean);
  return {
    label: getFieldLabel(fieldContainer),
    required: isFieldRequired(fieldContainer),
    type: FIELD_TYPE.CHECKBOX,
    options,
    $label: fieldContainer.querySelector("label.control-label, legend") || fieldContainer,
    $input: fieldContainer.querySelector(".checkbox label, label") || fieldContainer,
    $checkboxs: checkboxes
  };
}
function buildCurrentlyWorkHereRule(itemFieldset) {
  const checkbox = itemFieldset.querySelector('.daterangepicker-checkbox input[type="checkbox"][id*="currentlyWorkHere"]');
  if (!checkbox) return null;
  const checkboxWrapper = checkbox.closest(".daterangepicker-checkbox");
  if (!isActuallyVisible(checkboxWrapper || checkbox)) return null;
  const label = (checkboxWrapper?.querySelector(".checkboxText")?.textContent || checkboxWrapper?.textContent || checkbox.getAttribute("aria-label") || "I currently work here").replace(/\*/g, " ").replace(/\s+/g, " ").trim();
  return label ? {
    label,
    required: false,
    type: FIELD_TYPE.CHECKBOX,
    options: ["Yes", "No"],
    $label: checkboxWrapper || checkbox,
    $input: checkboxWrapper || checkbox,
    $checkboxs: [checkbox]
  } : null;
}
function isCurrentlyWorkHereChecked(checkbox) {
  if (!checkbox) return false;
  const isCheckedAttr = checkbox.getAttribute("ischecked");
  return isCheckedAttr === "true" || isCheckedAttr !== "false" && checkbox.checked;
}
function buildSelectRule(fieldContainer) {
  const primaryInput = getPrimaryInput(fieldContainer);
  const select = primaryInput instanceof HTMLSelectElement ? primaryInput : null;
  return select && (isActuallyVisible(select) || isRequiredSelect(select, fieldContainer)) ? {
    label: getFieldLabel(fieldContainer),
    required: isFieldRequired(fieldContainer),
    type: FIELD_TYPE.SELECT,
    options: getSelectOptionTexts(select),
    $label: fieldContainer.querySelector("label.control-label, legend") || fieldContainer,
    $input: select
  } : null;
}
async function buildInputRule(fieldContainer, dateFormatsByKey) {
  let dateFormat;
  const primaryInput = getPrimaryInput(fieldContainer);
  const textarea = primaryInput instanceof HTMLTextAreaElement ? primaryInput : null;
  if (textarea && isActuallyVisible(textarea)) return {
    label: getFieldLabel(fieldContainer),
    required: isFieldRequired(fieldContainer),
    type: FIELD_TYPE.TEXT,
    $label: fieldContainer.querySelector("label.control-label, legend") || fieldContainer,
    $input: textarea
  };
  const input = primaryInput instanceof HTMLInputElement && primaryInput.type !== "hidden" && primaryInput.type !== "radio" && primaryInput.type !== "checkbox" ? primaryInput : null;
  if (!input || !isActuallyVisible(input)) return null;
  const label = getFieldLabel(fieldContainer);
  let fieldType = FIELD_TYPE.TEXT;
  const isSearch = isSearchInput(input);
  const isDate = isDateInput(input);
  const isCiscoSchoolSearch = shouldTreatCiscoEducationSchoolAsSearch(window.location.hostname, label, fieldContainer.closest("fieldset#educationData")?.id);
  if (isDate) {
    fieldType = FIELD_TYPE.DATE;
    dateFormat = dateFormatsByKey ? dateFormatsByKey.get(getDateInputKey(input)) ?? inferDateFormatFromDatepicker(input, null) : await detectDateFormat(input);
  } else if (isSearch || isCiscoSchoolSearch) fieldType = FIELD_TYPE.SEARCH;
  return {
    label,
    required: isFieldRequired(fieldContainer),
    type: fieldType,
    description: dateFormat,
    $label: fieldContainer.querySelector("label.control-label, legend") || fieldContainer,
    $input: input
  };
}
async function buildFieldRule(fieldContainer, dateFormatsByKey?) {
  return buildRadioRule(fieldContainer) || buildCheckboxRule(fieldContainer) || buildSelectRule(fieldContainer) || (await buildInputRule(fieldContainer, dateFormatsByKey));
}
export function getFormRoot() {
  return document.querySelector(FORM_SELECTOR);
}
export function getArrayContainer(fieldType) {
  const fieldsetId = fieldType === FIELD_TYPE.EDUCATION ? "educationData" : "experienceData";
  return getFormRoot()?.querySelector(`fieldset#${fieldsetId}`) ?? null;
}
function getCompositeFieldType(fieldset) {
  return fieldset.id === "educationData" ? FIELD_TYPE.EDUCATION : fieldset.id === "experienceData" ? FIELD_TYPE.EMPLOYMENT : null;
}
export function getCompositeItemFieldsets(arrayContainer) {
  return Array.from(arrayContainer.querySelectorAll(":scope > .row.array-item-list fieldset[id]")).filter(fieldset => {
    const escapedId = arrayContainer.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return RegExp(`^${escapedId}\\[\\d+\\]$`).test(fieldset.id);
  });
}
export function isPhenomEmploymentDescriptionRule(rule) {
  if (rule.type !== FIELD_TYPE.TEXT) return false;
  const {
    $input: input
  } = rule;
  return !!(input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement && input.type === "text") && (isPhenomEmploymentDescriptionLabel(rule.label) || [input?.id, input?.name].some(identifier => identifier?.startsWith("experienceData[") && isPhenomEmploymentDescriptionLabel(identifier.split(".").pop() || "")));
}
export function getPhenomEmploymentDescriptionRule(root) {
  const descriptionRules = getFieldContainers(root, {
    includeDisabled: true
  }).flatMap(fieldContainer => {
    const input = getPrimaryInput(fieldContainer, {
      includeDisabled: true
    });
    if (!(input instanceof HTMLTextAreaElement) && !(input instanceof HTMLInputElement && input.type === "text")) return [];
    const rule = {
      type: FIELD_TYPE.TEXT,
      label: getFieldLabel(fieldContainer),
      required: isFieldRequired(fieldContainer),
      $label: fieldContainer.querySelector("label, legend") || fieldContainer,
      $input: input
    };
    return rule.label && isPhenomEmploymentDescriptionRule(rule) ? [rule] : [];
  });
  return descriptionRules.length === 1 ? descriptionRules[0] : undefined;
}
function getFirstItemFieldset(arrayContainer) {
  return getCompositeItemFieldsets(arrayContainer)[0] ?? null;
}
function getFirstChildInput(children) {
  for (const child of children) {
    const input = child.$input;
    if (input instanceof HTMLElement) return input;
  }
}
function normalizeStepText(text) {
  return text?.replace(/\s+/g, " ").trim().toLowerCase() || "";
}
function getStepInfoFromUrl() {
  const url = new URL(window.location.href);
  const step = Number(url.searchParams.get("step") || "0");
  return {
    step: Number.isFinite(step) ? step : 0,
    stepName: normalizeStepText(url.searchParams.get("stepname") || ""),
    totalLength: 0
  };
}
function getStepInfoFromProgress(root = document) {
  const slickList = root.querySelector(".slick-list, .slick-track");
  if (!slickList) return null;
  const stepItems = Array.from(slickList.querySelectorAll('li[role="button"]'));
  if (stepItems.length === 0) return null;
  const currentStep = stepItems.find(stepItem => stepItem.getAttribute("aria-current") === "step" || stepItem.classList.contains("progress-current") || stepItem.classList.contains("slick-current") || stepItem.classList.contains("active")) ?? null;
  if (!currentStep) return null;
  const currentIndex = stepItems.indexOf(currentStep);
  if (currentIndex < 0) return null;
  const stepName = normalizeStepText(currentStep.querySelector(".title")?.textContent || currentStep.getAttribute("atm-value") || currentStep.getAttribute("atm-id") || "");
  return {
    step: currentIndex + 1,
    stepName,
    totalLength: stepItems.length
  };
}
export function getStepInfo() {
  const progressInfo = getStepInfoFromProgress();
  const urlInfo = getStepInfoFromUrl();
  return {
    step: progressInfo?.step && progressInfo.step > 0 ? progressInfo.step : urlInfo.step,
    stepName: progressInfo?.stepName || urlInfo.stepName,
    totalLength: progressInfo?.totalLength ?? urlInfo.totalLength
  };
}
export function isInitialApplicationStep(stepInfo = getStepInfo()) {
  const stepName = normalizeStepText(stepInfo.stepName);
  return stepInfo.step <= 1 || stepName === "personalinformation" || stepName.includes("personal") || stepName.includes("resume") || stepName.includes("user information") || stepName.includes("user info");
}
function isTerminalStep(root: ParentNode = document) {
  const stepInfo = getStepInfo();
  const stepName = normalizeStepText(stepInfo.stepName);
  return stepName.includes("review") || stepName.includes("submit") || !!root.querySelector(".summary-text, .summary-item, .summary-label, .summary-value");
}
export async function extractRules() {
  const formRoot = getFormRoot();
  if (!formRoot || isTerminalStep(formRoot)) return [];
  const rules = [];
  const arrayFieldsets = Array.from(formRoot.querySelectorAll(ARRAY_OF_OBJECT_FIELDSET_SELECTOR)).filter(fieldset => !fieldset.closest(`${ARRAY_OF_OBJECT_FIELDSET_SELECTOR} ${ARRAY_OF_OBJECT_FIELDSET_SELECTOR}`));
  for (const arrayFieldset of arrayFieldsets) {
    const compositeType = getCompositeFieldType(arrayFieldset);
    if (!compositeType) continue;
    const compositeRule = await buildCompositeRule(arrayFieldset, compositeType);
    if (compositeRule) rules.push(compositeRule);
  }
  const fieldContainers = getFieldContainers(formRoot);
  for (const fieldContainer of fieldContainers) {
    const outerArrayFieldset = getOuterArrayFieldset(fieldContainer);
    if (outerArrayFieldset) {
      const outerCompositeType = getCompositeFieldType(outerArrayFieldset);
      if (outerCompositeType) continue;
      const firstItemFieldset = getFirstItemFieldset(outerArrayFieldset);
      if (!firstItemFieldset || !firstItemFieldset.contains(fieldContainer)) continue;
    }
    const rule = await buildFieldRule(fieldContainer);
    if (rule?.label) rules.push(rule);
  }
  return rules;
}
async function getItemFieldRules(itemFieldset, dateFormatsByKey) {
  const fieldContainers = getFieldContainers(itemFieldset);
  const rules = [];
  for (const fieldContainer of fieldContainers) {
    const rule = await buildFieldRule(fieldContainer, dateFormatsByKey);
    if (rule?.label) rules.push(rule);
  }
  const currentlyWorkHereRule = buildCurrentlyWorkHereRule(itemFieldset);
  if (currentlyWorkHereRule && !rules.some(existingRule => existingRule.type === FIELD_TYPE.CHECKBOX && existingRule.label === currentlyWorkHereRule.label)) rules.push(currentlyWorkHereRule);
  return rules;
}
function getDateInputKey(input) {
  return (input.id || input.name).replace(/^experienceData\[\d+\]\./i, "");
}
function getEmploymentDateInputs() {
  const employmentContainer = getArrayContainer(FIELD_TYPE.EMPLOYMENT);
  return Array.from(employmentContainer?.querySelectorAll("input") ?? []).filter(input => !input.disabled && isDateInput(input) && isActuallyVisible(input));
}
async function detectEmploymentDateFormats() {
  const dateFormatsByKey = new Map();
  const dateKeys = new Set(getEmploymentDateInputs().map(getDateInputKey));
  for (const dateKey of (dateKeys.delete(""), dateKeys)) {
    const dateInput = getEmploymentDateInputs().find(input => getDateInputKey(input) === dateKey);
    if (dateInput) dateFormatsByKey.set(dateKey, await detectDateFormat(dateInput));
  }
  return dateFormatsByKey;
}
async function buildCompositeRule(arrayFieldset, fieldType) {
  const dateFormatsByKey = fieldType === FIELD_TYPE.EMPLOYMENT ? await detectEmploymentDateFormats() : undefined;
  const container = dateFormatsByKey ? getArrayContainer(fieldType) : arrayFieldset;
  const firstItemFieldset = container && getFirstItemFieldset(container);
  if (!firstItemFieldset) return null;
  const children = await getItemFieldRules(firstItemFieldset, dateFormatsByKey);
  if (children.length === 0) return null;
  const firstInput = getFirstChildInput(children);
  return {
    label: fieldType === FIELD_TYPE.EDUCATION ? "Education" : "Employment",
    required: true,
    type: fieldType,
    ...(firstInput ? {
      $input: firstInput
    } : {}),
    children,
    options: children.map(child => ({
      label: child.label,
      type: child.type,
      ...(Array.isArray(child.options) && child.options.length > 0 ? {
        options: child.options
      } : {}),
      ...(child.description ? {
        description: child.description
      } : {})
    }))
  };
}
export async function getCompositeRules(fieldType, collectedFieldsets?) {
  const dateFormatsByKey = fieldType === FIELD_TYPE.EMPLOYMENT ? await detectEmploymentDateFormats() : undefined;
  const arrayContainer = getArrayContainer(fieldType);
  if (!arrayContainer) return [];
  const compositeRules = [];
  const itemFieldsets = getCompositeItemFieldsets(arrayContainer);
  for (const itemFieldset of (fieldType === FIELD_TYPE.EMPLOYMENT && collectedFieldsets?.push(...itemFieldsets), itemFieldsets)) {
    const children = await getItemFieldRules(itemFieldset, dateFormatsByKey);
    if (children.length === 0 && fieldType !== FIELD_TYPE.EMPLOYMENT) continue;
    const firstInput = getFirstChildInput(children);
    compositeRules.push({
      label: fieldType === FIELD_TYPE.EDUCATION ? "Education" : "Employment",
      required: true,
      type: fieldType,
      ...(firstInput ? {
        $input: firstInput
      } : {}),
      children,
      options: children.map(child => ({
        label: child.label,
        type: child.type,
        ...(Array.isArray(child.options) && child.options.length > 0 ? {
          options: child.options
        } : {}),
        ...(child.description ? {
          description: child.description
        } : {})
      }))
    });
  }
  return compositeRules;
}
function getFieldSnapshot(fieldContainer) {
  const label = getFieldLabel(fieldContainer);
  if (!label) return null;
  const primaryInput = getPrimaryInput(fieldContainer, {
    includeDisabled: true
  });
  const select = primaryInput instanceof HTMLSelectElement ? primaryInput : null;
  if (select && (isActuallyVisible(select) || isRequiredSelect(select, fieldContainer))) return {
    label,
    type: FIELD_TYPE.SELECT,
    value: select.value,
    text: select.selectedOptions?.[0]?.textContent?.trim() || ""
  };
  const radios = Array.from(fieldContainer.querySelectorAll('input[type="radio"]')).filter(radio => isActuallyVisible(radio) && radio.closest(".form-group.field") === fieldContainer);
  if (radios.length > 0) {
    const checkedRadio = radios.find(radioInput => radioInput.checked);
    return {
      label,
      type: FIELD_TYPE.RADIOGROUP,
      value: checkedRadio?.value || "",
      text: checkedRadio ? getOptionLabel(checkedRadio) : ""
    };
  }
  const checkboxes = Array.from(fieldContainer.querySelectorAll('input[type="checkbox"]')).filter(checkbox => isActuallyVisible(checkbox) && checkbox.closest(".form-group.field") === fieldContainer);
  if (checkboxes.length > 0) return checkboxes.length === 1 ? {
    label,
    type: FIELD_TYPE.CHECKBOX,
    value: isCheckboxChecked(checkboxes[0]) ? "Yes" : "No"
  } : {
    label,
    type: FIELD_TYPE.CHECKBOX,
    value: checkboxes.filter(checkboxInput => isCheckboxChecked(checkboxInput)).map(checkedCheckbox => getOptionLabel(checkedCheckbox))
  };
  const textarea = primaryInput instanceof HTMLTextAreaElement ? primaryInput : null;
  if (textarea && isActuallyVisible(textarea)) return {
    label,
    type: FIELD_TYPE.TEXT,
    value: textarea.value
  };
  const input = primaryInput instanceof HTMLInputElement && primaryInput.type !== "hidden" && primaryInput.type !== "radio" && primaryInput.type !== "checkbox" ? primaryInput : null;
  return input && isActuallyVisible(input) ? {
    label,
    type: isDateInput(input) ? FIELD_TYPE.DATE : isSearchInput(input) ? FIELD_TYPE.SEARCH : FIELD_TYPE.TEXT,
    value: input.value
  } : null;
}
export function getFormSnapshot() {
  const formRoot = getFormRoot();
  const isTerminalPage = !!formRoot && isTerminalStep(formRoot);
  const fields = formRoot ? getFieldContainers(formRoot, {
    includeDisabled: true
  }).filter(fieldContainer => {
    const outerArrayFieldset = getOuterArrayFieldset(fieldContainer);
    if (!outerArrayFieldset) return true;
    const compositeType = getCompositeFieldType(outerArrayFieldset);
    if (compositeType) return false;
    const firstItemFieldset = getFirstItemFieldset(outerArrayFieldset);
    return !!firstItemFieldset && firstItemFieldset.contains(fieldContainer);
  }).map(container => getFieldSnapshot(container)).filter(Boolean) : [];
  const continueButton = formRoot?.querySelector(CONTINUE_BUTTON_SELECTOR);
  const stepInfo = getStepInfo();
  const education = getCompositeSnapshot(FIELD_TYPE.EDUCATION);
  const employment = getCompositeSnapshot(FIELD_TYPE.EMPLOYMENT);
  return {
    url: window.location.href,
    title: document.title,
    step: stepInfo.step,
    stepName: stepInfo.stepName,
    isTerminalPage,
    continueButtonText: continueButton?.textContent?.trim() || continueButton?.getAttribute("value") || "",
    fields,
    education,
    employment
  };
}
function getTrackingValue(fieldSnapshot) {
  if (fieldSnapshot.type === FIELD_TYPE.SELECT && !String(fieldSnapshot.value ?? "").trim()) return "";
  const text = typeof fieldSnapshot.text === "string" ? fieldSnapshot.text.trim() : "";
  if (text) return text;
  const value = fieldSnapshot.value;
  return Array.isArray(value) ? value.map(item => String(item ?? "").trim()).filter(Boolean).join(", ") : typeof value === "string" ? value : value == null ? "" : String(value);
}
export function getTrackingFieldsSnapshot(fields) {
  const snapshot = {};
  for (const field of fields) {
    const label = typeof field?.label === "string" ? field.label.trim() : "";
    if (label) snapshot[label] = getTrackingValue(field);
  }
  return snapshot;
}
function getTopLevelFieldContainers(formRoot) {
  return getFieldContainers(formRoot, {
    includeDisabled: true
  }).filter(fieldContainer => {
    const outerArrayFieldset = getOuterArrayFieldset(fieldContainer);
    if (!outerArrayFieldset) return true;
    const compositeType = getCompositeFieldType(outerArrayFieldset);
    if (compositeType) return false;
    const firstItemFieldset = getFirstItemFieldset(outerArrayFieldset);
    return !!firstItemFieldset && firstItemFieldset.contains(fieldContainer);
  });
}
function getTrackingCompositeSnapshot(fieldType) {
  const arrayContainer = getArrayContainer(fieldType);
  return arrayContainer ? getCompositeItemFieldsets(arrayContainer).map(itemFieldset => {
    const fieldSnapshots: any[] = getFieldContainers(itemFieldset, {
      includeDisabled: true
    }).map(fieldContainer => getFieldSnapshot(fieldContainer));
    const currentlyWorkHereRule = buildCurrentlyWorkHereRule(itemFieldset);
    if (currentlyWorkHereRule) {
      const checkbox = currentlyWorkHereRule.$checkboxs?.[0];
      fieldSnapshots.push({
        label: currentlyWorkHereRule.label,
        value: isCurrentlyWorkHereChecked(checkbox) ? "Yes" : "No"
      });
    }
    return getTrackingFieldsSnapshot(fieldSnapshots);
  }).filter(itemSnapshot => Object.keys(itemSnapshot).length > 0) : [];
}
export function getTrackingFormSnapshot() {
  const formRoot = getFormRoot();
  if (!formRoot) return {};
  const snapshot: Record<string, any> = {
    ...getTrackingFieldsSnapshot(getTopLevelFieldContainers(formRoot).map(fieldContainer => getFieldSnapshot(fieldContainer)))
  };
  const education = getTrackingCompositeSnapshot(FIELD_TYPE.EDUCATION);
  if (education.length > 0) snapshot.education = education;
  const employment = getTrackingCompositeSnapshot(FIELD_TYPE.EMPLOYMENT);
  if (employment.length > 0) snapshot.employment = employment;
  return snapshot;
}
function getCompositeSnapshot(fieldType) {
  const arrayContainer = getArrayContainer(fieldType);
  return arrayContainer ? getCompositeItemFieldsets(arrayContainer).map(itemFieldset => {
    const fieldSnapshots = getFieldContainers(itemFieldset, {
      includeDisabled: true
    }).map(fieldContainer => getFieldSnapshot(fieldContainer)).filter(Boolean);
    const currentlyWorkHereRule = buildCurrentlyWorkHereRule(itemFieldset);
    if (currentlyWorkHereRule) {
      const checkbox = currentlyWorkHereRule.$checkboxs?.[0];
      fieldSnapshots.push({
        label: currentlyWorkHereRule.label,
        type: FIELD_TYPE.CHECKBOX,
        value: isCurrentlyWorkHereChecked(checkbox) ? "Yes" : "No"
      });
    }
    return fieldSnapshots;
  }).filter(itemFields => itemFields.length > 0) : [];
}
