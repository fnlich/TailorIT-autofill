import { isCatsoneSalaryLabel } from "./salary";
import { isCatsoneCallTimeLabel, CATSONE_CALL_TIME_DESCRIPTION } from "./call-time";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe } from "../../core/xpath";
import { TEXT_INPUT_TYPES, TEXT_INPUT_SELECTOR, DEFAULT_DATE_FORMAT, SNAPSHOT_IGNORED_TYPES, CAPTCHA_RESPONSE_REGEX } from "../../constants/sites/catsone";
const cleanLabelText = text => {
  let cleaned = (text || "").replace(/\s*\*\s*/g, " ").trim();
  cleaned = (cleaned = (cleaned = (cleaned = cleaned.replace(/\s*\*\s*$/, "").trim()).replace(/\s*\(required\)\s*$/i, "").trim()).replace(/\s*\(mandatory\)\s*$/i, "").trim()).replace(/\s+/g, " ").trim();
  return /[\p{L}\p{N}]/u.test(cleaned) && cleaned || null;
};
function isCaptchaField(element) {
  return [element.id, element.name].some(identifier => CAPTCHA_RESPONSE_REGEX.test((identifier || "").toLowerCase()));
}
export const getFillingLabels = () => {
  const labels = [];
  const labelNodes = getOrderedNodesSafe('//label[not(contains(concat(" ", normalize-space(@class), " "), " form-check-label ")) and not(contains(concat(" ", normalize-space(@class), " "), " form-option "))] | //fieldset[contains(concat(" ", normalize-space(@class), " "), " form-group ")]/legend[contains(concat(" ", normalize-space(@class), " "), " form-label ")]');
  labels.push(...labelNodes);
  const formTextNodes = getOrderedNodesSafe('//p[contains(@class, "form-text") and not(contains(@class, "form-field-error")) and *]');
  labels.push(...formTextNodes);
  return labels;
};
export const extractRules = async () => {
  const labels = getFillingLabels();
  const rules = [];
  for (const label of labels) {
    const rule = extractRule(label);
    if (Array.isArray(rule)) rules.push(...rule);
    if (rule && !Array.isArray(rule)) rules.push(rule);
  }
  return rules;
};
const extractRule = label => {
  if (label.classList.contains("form-option")) return null;
  const radioRule = extractRadioRule(label);
  if (radioRule) return radioRule;
  const checkboxRule = extractCheckboxRule(label);
  if (checkboxRule) return checkboxRule;
  const selectRule = extractSelectRule(label);
  if (selectRule) return selectRule;
  const multiSelectRule = extractMultiSelectRule(label);
  if (multiSelectRule) return multiSelectRule;
  const dateRule = extractDateRule(label);
  if (dateRule) return dateRule;
  const textRule = extractTextRule(label);
  return textRule || null;
};
const extractTextRule = labelElement => {
  const labelText = getLabelText(labelElement);
  if (!labelText) return null;
  const required = isRequired(labelElement);
  const input = findTextInput(labelElement);
  return input && isDateField(labelText, input) ? null : labelText && input ? {
    type: isCatsoneSalaryLabel(labelText) ? FIELD_TYPE.NUMBER : FIELD_TYPE.TEXT,
    ...(isCatsoneSalaryLabel(labelText) ? {
      description: "Return one explicit non-negative salary amount, using digits and a decimal point only. Do not choose an endpoint or average from a range, and do not convert pay periods or currencies. Leave empty if no single amount is provided."
    } : {}),
    label: labelText,
    required,
    ...(isCatsoneCallTimeLabel(labelText) ? {
      description: CATSONE_CALL_TIME_DESCRIPTION
    } : {}),
    $input: input,
    $label: labelElement
  } : null;
};
const extractDateRule = labelElement => {
  const labelText = getLabelText(labelElement);
  if (!labelText) return null;
  const input = findTextInput(labelElement);
  return input && isDateField(labelText, input) ? {
    type: FIELD_TYPE.DATE,
    label: labelText,
    required: isRequired(labelElement),
    description: getDateFormat(labelElement, input),
    $input: input,
    $label: labelElement
  } : null;
};
const isDateField = (labelText, input) => {
  const lowerLabel = labelText.toLowerCase();
  const hasDateLabel = /\bdate\b/.test(lowerLabel);
  const isDateInput = input instanceof HTMLInputElement && input.type === "date";
  const inputHints = [input.id, input.getAttribute("name"), input.getAttribute("aria-label"), input.getAttribute("placeholder"), input.getAttribute("autocomplete"), String(input.className || "")].filter(Boolean).join(" ").toLowerCase();
  const hasDateHint = /\bdate\b|datepicker|date-picker/.test(inputHints);
  const isInDatepicker = input.closest(".react-datepicker-wrapper") !== null || input.closest(".react-datepicker__input-container") !== null;
  return isDateInput || isInDatepicker || hasDateHint || hasDateLabel;
};
const getDateFormat = (labelElement, input) => {
  const candidates = [input.value, input.getAttribute("placeholder"), input.getAttribute("aria-label"), input.getAttribute("title"), getDescribedByText(input), labelElement.parentElement?.textContent];
  for (const candidate of candidates) {
    const format = detectDateFormat(candidate || "");
    if (format) return format;
  }
  return DEFAULT_DATE_FORMAT;
};
const getDescribedByText = input => {
  const describedBy = input.getAttribute("aria-describedby");
  return describedBy ? describedBy.split(/\s+/).map(id => document.getElementById(id)?.textContent?.trim() || "").filter(Boolean).join(" ") : "";
};
const detectDateFormat = text => {
  const trimmed = text.trim();
  return trimmed ? /\bMM-DD-YYYY\b/i.test(trimmed) || /\bM-D-YYYY\b/i.test(trimmed) ? "MM-DD-YYYY" : /\bMM\/DD\/YYYY\b/i.test(trimmed) || /\bM\/D\/YYYY\b/i.test(trimmed) ? "MM/DD/YYYY" : /\bYYYY-MM-DD\b/i.test(trimmed) ? "YYYY-MM-DD" : /\bYYYY\/MM\/DD\b/i.test(trimmed) ? "YYYY/MM/DD" : /\b\d{1,2}-\d{1,2}-\d{4}\b/.test(trimmed) ? "MM-DD-YYYY" : /\b\d{1,2}\/\d{1,2}\/\d{4}\b/.test(trimmed) ? "MM/DD/YYYY" : /\b\d{4}-\d{1,2}-\d{1,2}\b/.test(trimmed) ? "YYYY-MM-DD" : /\b\d{4}\/\d{1,2}\/\d{1,2}\b/.test(trimmed) ? "YYYY/MM/DD" : null : null;
};
const extractRadioRule = labelElement => {
  const labelText = getLabelText(labelElement);
  if (!labelText) return null;
  const required = isRequired(labelElement);
  let radioParent = null;
  let options = [];
  radioParent = labelElement.nextElementSibling;
  const radios = Array.from(getOrderedNodesSafe(".//input[@type='radio']", radioParent));
  return radios.length === 0 ? null : (options = radios.map(radio => getOptionLabel(radio)).filter(option => !!option), radioParent && options.length > 0) ? {
    type: FIELD_TYPE.RADIO,
    label: labelText,
    required,
    options,
    $input: radios,
    $label: labelElement,
    $radioParent: radioParent
  } : null;
};
const extractCheckboxRule = labelElement => {
  let labelText = getLabelText(labelElement);
  const required = isRequired(labelElement);
  let checkboxParent = labelElement.nextElementSibling;
  let checkboxes = Array.from(getOrderedNodesSafe('.//input[@type="checkbox"]', checkboxParent));
  if (checkboxes.length === 0 && (checkboxes = Array.from(getOrderedNodesSafe('.//input[@type="checkbox"]', labelElement))).length > 0) checkboxParent = labelElement;
  if (checkboxes.length === 0) return null;
  let options = checkboxes.map(checkbox => getCheckboxLabel(checkbox)).filter(option => !!option);
  return (options.length === 0 && checkboxes.length === 1 && (options = ["yes", "no"]), labelText || (labelText = options.find(option => !!option) || null), labelText && checkboxParent) ? {
    type: FIELD_TYPE.CHECKBOX,
    label: labelText,
    required,
    options,
    $label: labelElement,
    $checkboxs: checkboxes
  } : null;
};
const getCheckboxLabel = checkbox => getOptionLabel(checkbox);
const getOptionLabel = input => {
  const siblingText = cleanLabelText(input.nextElementSibling?.textContent);
  if (siblingText) return siblingText;
  const parentLabel = input.closest("label");
  const parentLabelText = cleanLabelText(parentLabel?.textContent);
  if (parentLabelText) return parentLabelText;
  if (input instanceof HTMLInputElement && input.id) {
    const forLabel = document.querySelector(`label[for="${input.id}"]`);
    const forLabelText = cleanLabelText(forLabel?.textContent);
    if (forLabelText) return forLabelText;
  }
  return null;
};
const extractSelectRule = labelElement => {
  const labelText = getLabelText(labelElement);
  if (!labelText) return null;
  const required = isRequired(labelElement);
  let select = null;
  if (labelElement instanceof HTMLLabelElement && labelElement.htmlFor) {
    const target = document.getElementById(labelElement.htmlFor) as any;
    if (target && target.tagName === "SELECT" && !target.multiple) select = target;
  }
  if (!select) {
    const sibling = labelElement.nextElementSibling;
    if (sibling && sibling.tagName === "SELECT" && !sibling.multiple) select = sibling;
  }
  if (!select) {
    const parent = labelElement.parentElement;
    if (parent) select = parent.querySelector("select:not([multiple])");
  }
  if (select) {
    const options = Array.from(select.options).map(option => option.textContent?.trim() || "").filter(optionText => optionText !== "");
    return {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required,
      options,
      $input: select,
      $label: labelElement
    };
  }
  return null;
};
const extractMultiSelectRule = labelElement => {
  const labelText = getLabelText(labelElement);
  if (!labelText) return null;
  const required = isRequired(labelElement);
  let select = null;
  if (labelElement instanceof HTMLLabelElement && labelElement.htmlFor) {
    const target = document.getElementById(labelElement.htmlFor) as any;
    if (target && target.tagName === "SELECT" && target.multiple) select = target;
  }
  if (!select) {
    const sibling = labelElement.nextElementSibling;
    if (sibling && sibling.tagName === "SELECT" && sibling.multiple) select = sibling;
  }
  if (!select) {
    const parent = labelElement.parentElement;
    if (parent) select = parent.querySelector("select[multiple]");
  }
  if (select) {
    const options = Array.from(select.options).map(option => option.textContent?.trim() || "").filter(optionText => optionText !== "");
    return {
      type: FIELD_TYPE.MULTI_SELECT,
      label: labelText,
      required,
      options,
      $input: select,
      $label: labelElement
    };
  }
  return null;
};
const isRequired = labelElement => {
  const text = labelElement.textContent || "";
  if (text.includes("*") || labelElement.classList.contains("required") || labelElement.classList.contains("mandatory") || labelElement.classList.contains("must-fill")) return true;
  if (labelElement instanceof HTMLLabelElement && labelElement.htmlFor) {
    const target = document.getElementById(labelElement.htmlFor) as any;
    if (target && target.required) return true;
  }
  const requiredAncestor = labelElement.closest(".required, .mandatory, .must-fill");
  return !!requiredAncestor;
};
const getLabelText = labelElement => cleanLabelText(labelElement.textContent);
const findTextInput = labelElement => {
  let input = null;
  if (labelElement instanceof HTMLLabelElement && labelElement.htmlFor) {
    const target = document.getElementById(labelElement.htmlFor);
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
      const targetField = target as any;
      if (targetField.tagName === "TEXTAREA" || targetField.tagName === "INPUT" && TEXT_INPUT_TYPES.includes(targetField.type)) input = targetField;
    }
  }
  if (!input) input = labelElement.querySelector(TEXT_INPUT_SELECTOR);
  if (!input) {
    const sibling = labelElement.nextElementSibling;
    if (sibling && (sibling.tagName === "INPUT" || sibling.tagName === "TEXTAREA")) {
      const siblingField = sibling;
      if (siblingField.tagName === "TEXTAREA" || siblingField.tagName === "INPUT" && TEXT_INPUT_TYPES.includes(siblingField.type)) input = siblingField;
    }
  }
  if (!input) {
    const parent = labelElement.parentElement;
    if (parent) input = parent.querySelector(TEXT_INPUT_SELECTOR);
  }
  return input;
};
export async function getFormSnapshot() {
  const snapshot = {};
  const fields = document.querySelectorAll<any>("input, textarea, select");
  for (const field of fields) {
    const type = field.type?.toLowerCase() || "";
    if (SNAPSHOT_IGNORED_TYPES.has(type) || isCaptchaField(field)) continue;
    let labelText = "";
    let key = "";
    if (field.id) {
      const label = document.querySelector(`label[for="${field.id}"]`);
      if (label) key = labelText = cleanLabelText(label.textContent) || "";
    }
    if (!key && type === "radio" && field.name) key = cleanLabelText(field.name) || "";
    if (!(key || type !== "radio")) key = cleanLabelText(field.value) || "";
    if (key) {
      if (type === "checkbox") snapshot[key] = field.checked ? "Yes" : "No";else if (type === "radio") {
        if (field.checked) snapshot[key] = labelText || field.value || "";
      } else if (field.tagName === "SELECT") {
        const select = field as HTMLSelectElement;
        if (select.multiple) {
          const selectedTexts = Array.from(select.selectedOptions).map(option => option.textContent?.trim() || option.value).filter(Boolean);
          snapshot[key] = selectedTexts.join(", ");
        } else {
          const selectedOption = select.selectedOptions[0];
          snapshot[key] = selectedOption ? selectedOption.textContent?.trim() || selectedOption.value : "";
        }
      } else snapshot[key] = field.value;
    }
  }
  return snapshot;
}
