import { FIELD_TYPE } from "../../constants/core-enums";
import { FIELD_SELECTOR } from "../../constants/sites/hubspot";
const normalizeText = text => text?.replace(/\s+/g, " ").replace(/\s+\*/g, "*").trim() || "";
const stripRequiredMark = text => normalizeText(text).replace(/\s*\*$/, "").trim();
const getLabelElement = field => field.querySelector("label, legend, span");
export const getHubspotLabelText = field => {
  const labeledInput = field.querySelector("input[label], textarea[label], select[label]");
  const labelAttribute = labeledInput?.getAttribute("label");
  if (labelAttribute) return stripRequiredMark(labelAttribute);
  const labelElement = getLabelElement(field);
  return stripRequiredMark(labelElement?.textContent || "");
};
export const isHubspotFieldRequired = field => !!field.querySelector(".hs-form-required") || !!field.querySelector("[required]") || /\*$/.test(normalizeText(getLabelElement(field)?.textContent || ""));
const getSelectOptions = select => Array.from(select.options).map(option => normalizeText(option.textContent)).filter(optionText => optionText && !/^[-\s]*select[-\s]*$/i.test(optionText));
const getChoiceLabel = input => {
  const parentLabel = input.closest("label");
  return normalizeText(parentLabel?.textContent || input.value);
};
const buildTextRule = (field, label, required) => {
  const input = field.querySelector('textarea, input:not([type="hidden"]):not([type="file"]):not([type="radio"]):not([type="checkbox"]):not([type="button"]):not([type="submit"])');
  return input ? {
    type: FIELD_TYPE.TEXT,
    label,
    required,
    $input: input,
    $label: getLabelElement(field) || field
  } : null;
};
const buildSearchRule = (field, label, required) => {
  const locationInput = field.querySelector('input#gh-apply-location[name="location"], input.autocomplete.pac-target-input');
  return locationInput ? {
    type: FIELD_TYPE.SEARCH,
    label,
    required,
    $input: locationInput,
    $label: getLabelElement(field) || field,
    description: "City, State/Province, Country"
  } : null;
};
const buildSelectRule = (field, label, required) => {
  const select = field.querySelector("select");
  return select ? {
    type: FIELD_TYPE.SELECT,
    label,
    required,
    options: getSelectOptions(select),
    $input: select,
    $label: getLabelElement(field) || field
  } : null;
};
const buildCheckboxRule = (field, label, required) => {
  const checkboxes = Array.from(field.querySelectorAll('input[type="checkbox"]'));
  return checkboxes.length ? {
    type: FIELD_TYPE.CHECKBOX,
    label,
    required,
    options: checkboxes.map(getChoiceLabel).filter(Boolean),
    $checkboxs: checkboxes,
    $input: checkboxes[0],
    $label: getLabelElement(field) || field
  } : null;
};
const buildRadioRule = (field, label, required) => {
  const radios = Array.from(field.querySelectorAll('input[type="radio"]'));
  return radios.length ? {
    type: FIELD_TYPE.RADIO,
    label,
    required,
    options: radios.map(getChoiceLabel).filter(Boolean),
    $input: radios,
    $radioParent: field,
    $label: getLabelElement(field) || field
  } : null;
};
export function extractRules(root = document) {
  const fields = Array.from(root.querySelectorAll(FIELD_SELECTOR));
  const rules = [];
  for (const field of fields) {
    if (field.querySelector('input[type="file"]')) continue;
    const label = getHubspotLabelText(field);
    if (!label) continue;
    const required = isHubspotFieldRequired(field);
    const rule = buildCheckboxRule(field, label, required) || buildRadioRule(field, label, required) || buildSelectRule(field, label, required) || buildSearchRule(field, label, required) || buildTextRule(field, label, required);
    if (rule) rules.push(rule);
  }
  return rules;
}
export function getFormSnapshot(root = document) {
  const snapshot = {};
  const fields = Array.from(root.querySelectorAll(FIELD_SELECTOR));
  for (const field of fields) {
    const label = getHubspotLabelText(field);
    if (!label) continue;
    const fileInput = field.querySelector('input[type="file"]');
    if (fileInput) {
      const fieldText = normalizeText(field.textContent);
      snapshot[label] = fieldText;
      continue;
    }
    const select = field.querySelector("select");
    if (select) {
      const selectedOption = select.selectedOptions?.[0];
      snapshot[label] = normalizeText(selectedOption?.textContent || select.value);
      continue;
    }
    const checkedInputs = Array.from(field.querySelectorAll('input[type="checkbox"]:checked, input[type="radio"]:checked'));
    if (field.querySelector('input[type="checkbox"], input[type="radio"]')) {
      snapshot[label] = checkedInputs.map(getChoiceLabel).filter(Boolean);
      continue;
    }
    const textInput = field.querySelector<HTMLTextAreaElement | HTMLInputElement>('textarea, input:not([type="hidden"]):not([type="file"]):not([type="radio"]):not([type="checkbox"]):not([type="button"]):not([type="submit"])');
    if (textInput) snapshot[label] = textInput.value || "";
  }
  return snapshot;
}
