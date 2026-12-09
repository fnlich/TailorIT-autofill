import { COUNTRY_OPTIONS } from "../../constants/country";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getDayforcePhoneCountryCodeLabel, isDayforcePhoneCountryCodeLabel, normalizeDayforceDropdownOptionText } from "./answer";
import { DAYFORCE_SECTIONS, PHONE_INPUT_SELECTORS, DAYFORCE_SUBMIT_BUTTON_SELECTOR } from "../../constants/sites/dayforce";
export { DAYFORCE_SECTIONS };
function isBlankText(text) {
  return !text || text.trim() === "";
}
function isEmptyValue(value) {
  return value == null || (Array.isArray(value) ? value.every(isEmptyValue) : typeof value === "string" && value.trim() === "");
}
function getFormItem(element) {
  return element.closest(".ant-form-item");
}
function getFieldLabelElement(element) {
  return getFormItem(element)?.querySelector("label");
}
function getAriaLabel(element) {
  return (element.getAttribute("aria-label") || element.closest(".ant-select")?.getAttribute("aria-label") || "").trim();
}
function getFieldLabelText(element, labelElement) {
  const labelText = labelElement.textContent?.trim() || "";
  const questionIdPrefix = element.id?.match(/^([\w-]+_questionnaire_questions_\d+)_answerFollowup$/)?.[1];
  if (questionIdPrefix) {
    const parentQuestionText = element.ownerDocument?.querySelector(`label[for="${questionIdPrefix}_selectedOption"]`)?.textContent?.replace(/\s+/g, " ").trim();
    if (parentQuestionText) return `${parentQuestionText} — ${labelText}`;
  }
  if (!isCombobox(element)) return labelText;
  const ariaLabel = getAriaLabel(element);
  return ariaLabel === "Country dialing code" && labelText.includes("Phone Number") && getDayforcePhoneCountryCodeLabel(labelText) || labelText;
}
function getDateFormatDescription(dateInput) {
  const minDate = dateInput.getAttribute("min");
  const maxDate = dateInput.getAttribute("max");
  const constraints = [minDate && `min ${minDate}`, maxDate && `max ${maxDate}`].filter(Boolean).join(", ");
  return constraints ? `Please format the date as YYYY-MM-DD (${constraints})` : "Please format the date as YYYY-MM-DD";
}
function isInHiddenFields(element) {
  return !!element.closest(".HiddenFields");
}
function isCombobox(element) {
  return element.getAttribute("role") === "combobox";
}
function isReadOnlyInput(input) {
  return !isCombobox(input) && (input.readOnly || input.getAttribute("readonly") === "readonly" || input.hasAttribute?.("readonly"));
}
function getOptionLabelText(optionInput) {
  const optionWrapper = optionInput.closest("label.ant-checkbox-wrapper, label.ant-radio-wrapper");
  return optionWrapper?.textContent?.trim() || "";
}
function getInputsByName(inputName) {
  return inputName ? Array.from(document.querySelectorAll(`input[name="${CSS.escape(inputName)}"]`)) : [];
}
function getCheckboxGroupInputs(input) {
  const group = input.closest(".ant-checkbox-group, .ant-radio-group");
  const groupInputs = Array.from(group?.querySelectorAll('input[type="checkbox"], input[type="radio"]') || []);
  if (groupInputs.length > 0) return groupInputs;
  const namedInputs = getInputsByName(input.name);
  return namedInputs.length > 0 ? namedInputs : input.type === "checkbox" ? [input] : [];
}
function findPhoneInputByLabel(element, label) {
  if (element.tagName !== "INPUT") return null;
  const phoneSelector = PHONE_INPUT_SELECTORS[label];
  return phoneSelector ? document.querySelector(phoneSelector) : null;
}
export function getCurrentDayforceElement(element, label = "") {
  if (typeof document === "undefined") return element;
  const getFallbackElement = () => findPhoneInputByLabel(element, label) || element;
  if (!element.id || typeof document.getElementById !== "function") return getFallbackElement();
  const currentElement = document.getElementById(element.id);
  return currentElement && currentElement.tagName === element.tagName ? currentElement : getFallbackElement();
}
function getCountryLabelByCode(countryCode) {
  const normalizedCode = countryCode?.trim().toLowerCase();
  return normalizedCode && COUNTRY_OPTIONS.find(country => country.code.toLowerCase() === normalizedCode)?.label || "";
}
function getPhoneCountryCodeInput(element, label = "") {
  if (typeof document === "undefined") return null;
  const countryCodeInputId = label.startsWith("Home Phone") ? "jobPostingApplication_personalInfo_homePhoneCountryCode" : label.startsWith("Mobile") ? "jobPostingApplication_personalInfo_mobilePhoneCountryCode" : "";
  const countryCodeInput = (countryCodeInputId ? document.getElementById?.(countryCodeInputId) : null) as HTMLInputElement;
  return countryCodeInput?.value ? countryCodeInput : element.closest(".ant-col, [class*='ant-col']")?.querySelector('input[type="hidden"][id$="PhoneCountryCode"]');
}
export function getDayforceDropdownCurrentValue(input, label = "") {
  if (isDayforcePhoneCountryCodeLabel(label)) {
    const countryLabel = getCountryLabelByCode(getPhoneCountryCodeInput(input, label)?.value);
    if (countryLabel) return countryLabel;
  }
  const selectionItem = input.closest(".ant-select")?.querySelector(".ant-select-selection-item");
  const selectedText = selectionItem?.getAttribute("title") || selectionItem?.textContent || "";
  return normalizeDayforceDropdownOptionText(selectedText);
}
async function getDropdownOptions(input) {
  dispatchMouseDown(input);
  await sleep(500);
  const listbox = input.id ? document.querySelector(`#${CSS.escape(input.id)}_list`) : null;
  const options = Array.from(listbox?.children || []).map(optionElement => normalizeDayforceDropdownOptionText(optionElement.textContent)).filter(optionText => !isBlankText(optionText));
  const comboboxInput = input;
  comboboxInput.blur?.();
  await sleep(200);
  return options;
}
function dispatchMouseDown(element) {
  const mouseEvent = document.createEvent("MouseEvents");
  mouseEvent.initEvent("mousedown", true, true);
  element.dispatchEvent(mouseEvent);
}
function sleep(ms) {
  return new Promise(resolve => window.setTimeout(resolve, ms));
}
export async function getDayforceRuleFromElement(element) {
  const input = element;
  if (input.type === "hidden" || input.type === "file" || input.disabled || input.matches?.(":disabled") || isReadOnlyInput(input) || isInHiddenFields(element)) return null;
  if (input.id === "agreeCheckbox" && input.type === "checkbox") {
    const acknowledgementHeading = element.closest(".submit-information")?.querySelector("h3");
    const acknowledgementText = acknowledgementHeading?.textContent?.trim();
    return acknowledgementText ? {
      type: FIELD_TYPE.CHECKBOX,
      label: acknowledgementText,
      required: true,
      $label: acknowledgementHeading,
      options: ["I Agree to the Candidate Acknowledgement"],
      $checkboxs: [input]
    } : null;
  }
  const labelElement = getFieldLabelElement(element);
  if (!labelElement) return null;
  const label = getFieldLabelText(element, labelElement);
  if (isBlankText(label)) return null;
  const isRequired = input.required || input.getAttribute("aria-required") === "true" || String(labelElement.className || "").includes("required");
  if (element.tagName === "TEXTAREA") return {
    type: FIELD_TYPE.TEXT,
    label,
    required: !!isRequired,
    $label: labelElement,
    $input: element
  };
  if (element.tagName === "INPUT") {
    const inputType = input.type;
    if (inputType === "date") return {
      type: FIELD_TYPE.DATE,
      label,
      required: !!isRequired,
      $label: labelElement,
      $input: element,
      description: getDateFormatDescription(input)
    };
    if (inputType === "checkbox" || inputType === "radio") {
      const groupInputs = getCheckboxGroupInputs(input);
      const optionLabels = groupInputs.map(checkbox => getOptionLabelText(checkbox)).filter(optionLabel => !isBlankText(optionLabel));
      const isSingleCheckbox = inputType === "checkbox" && groupInputs.length === 1 && optionLabels.length === 0;
      return groupInputs.indexOf(input) >= 1 || !isSingleCheckbox && optionLabels.length === 0 ? null : {
        type: FIELD_TYPE.CHECKBOX,
        label,
        required: !!isRequired,
        $label: labelElement,
        options: isSingleCheckbox ? ["Yes", "No"] : optionLabels,
        $checkboxs: groupInputs
      };
    }
    return isCombobox(element) ? {
      type: FIELD_TYPE.DROPDOWN,
      label,
      required: !!isRequired,
      $input: element,
      $label: labelElement,
      options: await getDropdownOptions(element)
    } : {
      type: FIELD_TYPE.TEXT,
      label,
      required: !!isRequired,
      $label: labelElement,
      $input: element
    };
  }
  if (element.tagName === "SELECT") {
    const select = element;
    const options = Array.from(select.options).filter(option => !!option.value).map(option => option.textContent?.trim() || "").filter(optionText => !isBlankText(optionText));
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required: !!isRequired,
      $input: select,
      $label: labelElement,
      options
    };
  }
  return null;
}
export function dedupeDayforceFieldStatus(fields) {
  const dedupedFields = [];
  const seenLabels = new Set();
  for (const field of fields) {
    const label = field?.label?.trim();
    if (!(!label || seenLabels.has(label))) {
      seenLabels.add(label);
      dedupedFields.push(field);
    }
  }
  return dedupedFields;
}
function getDayforceFormRoots() {
  const availabilityRoots = Array.from(document.querySelectorAll('form[id="workHoursAvailability"]'));
  console.debug("[Dayforce extraction] availability roots", {
    count: availabilityRoots.length
  });
  return [...availabilityRoots, ...Array.from(document.querySelectorAll('form[id*="personalInfo"]')), ...Array.from(document.querySelectorAll('[test-id*="application-step-questionnaire"]'))];
}
async function getRulesFromRoot(root) {
  const rules = [];
  const rulesByLabel = new Map();
  const elements = Array.from(root.querySelectorAll(root.id === "workHoursAvailability" ? 'input[type="checkbox"]' : "input, textarea, select"));
  for (const element of elements) {
    const rule = await getDayforceRuleFromElement(element);
    if (!rule) continue;
    const existingRule = rulesByLabel.get(rule.label);
    if (existingRule && "$input" in existingRule) {
      const ariaLabel = existingRule.$input?.getAttribute?.("aria-label");
      if (ariaLabel) {
        existingRule.label = ariaLabel;
        rulesByLabel.set(ariaLabel, existingRule);
      }
    }
    if (!rulesByLabel.has(rule.label)) {
      rules.push(rule);
      rulesByLabel.set(rule.label, rule);
    }
  }
  return rules;
}
export function getDayforceSectionRows(section) {
  const formIdPrefix = section.label === "Education" ? "educationHistory" : "workHistory";
  const rowIdPattern = RegExp(`^${formIdPrefix}-(\\d+)$`, "i");
  return Array.from(document.querySelectorAll(section.rowSelector)).map((row, domIndex) => ({
    row,
    domIndex,
    formIndex: Number(String(row.id || "").match(rowIdPattern)?.[1])
  })).sort((rowA, rowB) => {
    const hasFormIndexA = Number.isFinite(rowA.formIndex);
    const hasFormIndexB = Number.isFinite(rowB.formIndex);
    return hasFormIndexA && hasFormIndexB ? rowA.formIndex - rowB.formIndex : rowA.domIndex - rowB.domIndex;
  }).map(({
    row
  }) => row);
}
export async function getDayforceCompositeRules(section) {
  const compositeRules = [];
  for (const row of getDayforceSectionRows(section)) {
    const childRules = [];
    const elements = Array.from(row.querySelectorAll("input:not([type='submit']), textarea, select"));
    for (const element of elements) {
      const rule = await getDayforceRuleFromElement(element);
      if (rule) childRules.push(rule);
    }
    if (childRules.length !== 0) compositeRules.push({
      type: section.type,
      label: section.label,
      required: true,
      options: childRules.map(childRule => ({
        type: childRule.type,
        label: childRule.label,
        description: childRule.description,
        options: childRule.options || []
      })),
      children: childRules
    });
  }
  return compositeRules;
}
export async function getRules() {
  const rules = [];
  for (const root of getDayforceFormRoots()) rules.push(...(await getRulesFromRoot(root)));
  rules.push(...(await getDayforceCompositeRules(DAYFORCE_SECTIONS.education)));
  rules.push(...(await getDayforceCompositeRules(DAYFORCE_SECTIONS.workExperience)));
  return dedupeDayforceFieldStatus(rules);
}
function getElementValue(element, label = "") {
  const currentElement = getCurrentDayforceElement(element, label);
  if (currentElement.tagName === "SELECT") {
    const select = currentElement;
    return select.options[select.selectedIndex]?.textContent?.trim() || "";
  }
  if (currentElement.tagName === "INPUT") {
    const input = currentElement;
    if (isCombobox(input)) return getDayforceDropdownCurrentValue(input, label);
    if (input.type === "checkbox") return input.checked ? "Yes" : "No";
    if (input.type === "radio") {
      const checkedRadio = document.querySelector<HTMLInputElement>(`input[type="radio"][name="${CSS.escape(input.name)}"]:checked`);
      return checkedRadio?.value || "";
    }
  }
  return currentElement.value || currentElement.getAttribute("value") || "";
}
function flattenRules(rules) {
  return rules.flatMap(rule => Array.isArray(rule.children) ? flattenRules(rule.children) : [rule]);
}
function isStructuredSectionRule(rule) {
  return Array.isArray(rule?.children) && (rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT || rule.label === DAYFORCE_SECTIONS.education.label || rule.label === DAYFORCE_SECTIONS.workExperience.label);
}
function isInStructuredSection(element) {
  return Object.values(DAYFORCE_SECTIONS).some(section => element.closest(section.rowSelector));
}
function getCheckboxGroupValue(field) {
  const checkboxes = field.$checkboxs;
  if (!checkboxes?.length) return;
  if (checkboxes.length === 1) return checkboxes[0].checked ? "Yes" : "No";
  const checkedLabels = checkboxes.filter(checkbox => checkbox.checked).map(checkbox => getOptionLabelText(checkbox) || checkbox.value || "").filter(checkedLabel => !isBlankText(checkedLabel));
  return checkedLabels.length === 0 ? "" : checkedLabels.length === 1 ? checkedLabels[0] : checkedLabels;
}
function getSnapshotFields(rules, options: Record<string, any> = {}) {
  return rules.length > 0 ? flattenRules(rules) : Array.from(document.querySelectorAll("input, textarea, select")).map(element => {
    if (options.excludeStructuredSections && isInStructuredSection(element)) return null;
    const labelElement = getFieldLabelElement(element);
    const label = labelElement ? getFieldLabelText(element, labelElement) : "";
    if (!label) return null;
    if (element.tagName === "INPUT") {
      const input = element as HTMLInputElement;
      if (input.type === "checkbox" || input.type === "radio") {
        const groupInputs = getCheckboxGroupInputs(input);
        return groupInputs.indexOf(input) >= 1 ? null : {
          label,
          $input: input,
          $checkboxs: groupInputs.length > 0 ? groupInputs : [input]
        };
      }
    }
    return {
      label,
      $input: element
    };
  }).filter(field => !!field?.label);
}
export function getFormSnapshot(rules = [], options = {}) {
  const snapshot = {};
  const fields = getSnapshotFields(rules, options);
  for (const field of fields) {
    const checkboxValue = getCheckboxGroupValue(field);
    if (checkboxValue !== undefined) {
      snapshot[field.label] = checkboxValue;
      continue;
    }
    const input = field.$input;
    if (!input || input.tagName === "INPUT" && input.type === "file") continue;
    const currentValue = getElementValue(input, field.label);
    if (!(Object.prototype.hasOwnProperty.call(snapshot, field.label) && !isEmptyValue(snapshot[field.label]) && isEmptyValue(currentValue)) && (!Object.prototype.hasOwnProperty.call(snapshot, field.label) || isEmptyValue(snapshot[field.label]) || isEmptyValue(currentValue))) snapshot[field.label] = currentValue;
  }
  return snapshot;
}
export function getDayforceNormalFormSnapshot(rules = []) {
  return getFormSnapshot(rules.filter(rule => !isStructuredSectionRule(rule)), {
    excludeStructuredSections: rules.length === 0
  });
}
function getSectionFieldLabel(fieldConfig, element) {
  const labelElement = getFieldLabelElement(element);
  return labelElement && getFieldLabelText(element, labelElement) || fieldConfig.key;
}
function isUncheckedCurrentFlag(key, value) {
  const normalizedKey = key.trim().toLowerCase();
  const normalizedValue = String(value ?? "").trim().toLowerCase();
  return normalizedValue === "no" && (normalizedKey === "iscurrent" || normalizedKey === "current job" || normalizedKey === "not completed");
}
function hasMeaningfulValue(record) {
  return Object.entries(record).some(([key, value]) => !isUncheckedCurrentFlag(key, value) && !isEmptyValue(value));
}
function pruneEmptyRecord(record) {
  return hasMeaningfulValue(record) ? Object.fromEntries(Object.entries(record).filter(([key, value]) => !!isUncheckedCurrentFlag(key, value) || !isEmptyValue(value))) : null;
}
function getSectionSnapshot(section) {
  return getDayforceSectionRows(section).map(row => {
    const record = {};
    for (const fieldConfig of section.fields) {
      const fieldElement = row.querySelector(fieldConfig.selector);
      if (!fieldElement) continue;
      const label = getSectionFieldLabel(fieldConfig, fieldElement);
      if (fieldConfig.isCheckbox) {
        record[label] = fieldElement.checked ? "Yes" : "No";
        continue;
      }
      record[label] = getElementValue(fieldElement, label);
    }
    return pruneEmptyRecord(record);
  }).filter(record => !!record);
}
export function getDayforceEducationEmploymentSnapshot() {
  return {
    education: getSectionSnapshot(DAYFORCE_SECTIONS.education),
    employment: getSectionSnapshot(DAYFORCE_SECTIONS.workExperience)
  };
}
export { DAYFORCE_SUBMIT_BUTTON_SELECTOR };
export function isVisibleDayforceSubmitButton(button) {
  if (button.disabled || button.hidden || button.getAttribute("aria-hidden") === "true") return false;
  let ancestor = button;
  while (ancestor) {
    if (ancestor.hidden || ancestor.getAttribute("aria-hidden") === "true") return false;
    const computedStyle = window.getComputedStyle?.(ancestor);
    if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden") return false;
    if (ancestor === document.body) break;
    ancestor = ancestor.parentElement;
  }
  return true;
}
export function resolveDayforceSubmitButtonFromTarget(target) {
  const button = target.closest(DAYFORCE_SUBMIT_BUTTON_SELECTOR);
  return button && isVisibleDayforceSubmitButton(button) ? button : null;
}
export function getSubmitButton() {
  return Array.from(document.querySelectorAll(DAYFORCE_SUBMIT_BUTTON_SELECTOR)).find(isVisibleDayforceSubmitButton);
}
