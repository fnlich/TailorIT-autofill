import { FIELD_TYPE } from "../../constants/core-enums";
import { FILE_INPUT_SELECTOR } from "../../constants/sites/shared";
import { FORM_SELECTOR, FIELD_GROUP_SELECTOR, FIELD_INPUT_SELECTOR } from "../../constants/sites/trakstar";
const normalizeText = text => text?.replace(/\s+/g, " ").replace(/\s+\*/g, "*").trim() || "";
const cleanLabel = text => normalizeText(text).replace(/\s*\*$/, "").trim();
const escapeAttributeValue = value => value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
const getFormRoot = (root = document) => "querySelector" in root && root.querySelector(FORM_SELECTOR) || root;
const getInputIdentifier = input => input.getAttribute("id") || input.getAttribute("name") || "";
const findLabelElement = (group, input) => {
  const inputKey = getInputIdentifier(input);
  if (inputKey) {
    const label = group.querySelector(`label[for="${escapeAttributeValue(inputKey)}"]`);
    if (label) return label;
  }
  return input.closest("label") || group.querySelector("label, legend, .control-label");
};
const getFieldLabel = (group, input) => {
  const labelElement = findLabelElement(group, input);
  const labelText = cleanLabel(labelElement?.textContent);
  if (labelText) return labelText;
  const placeholder = input.getAttribute("placeholder");
  return placeholder ? cleanLabel(placeholder) : cleanLabel(input.getAttribute("aria-label") || input.getAttribute("name"));
};
const isFieldRequired = (group, input) => input.required || input.getAttribute("aria-required") === "true" || /\*/.test(findLabelElement(group, input)?.textContent || "") || !!group.querySelector(".required, .asterisk, .text-danger");
const getChoiceLabel = choiceInput => {
  const label = choiceInput.labels?.[0] || choiceInput.closest("label");
  return normalizeText(label?.textContent || choiceInput.value);
};
const getSelectOptions = select => Array.from(select.options).map(option => normalizeText(option.textContent || option.value)).filter(optionText => optionText && !/^[-\s]*select[-\s]*$/i.test(optionText));
const getFileNames = fileInput => Array.from(fileInput.files || []).map(file => file.name).filter(Boolean);
const buildGroupRule = group => {
  if (group.querySelector('input[type="file"]')) return null;
  const checkboxes = Array.from(group.querySelectorAll('input[type="checkbox"]'));
  const radios = Array.from(group.querySelectorAll('input[type="radio"]'));
  const input = group.querySelector(FIELD_INPUT_SELECTOR);
  if (!input) return null;
  const label = getFieldLabel(group, input);
  if (!label) return null;
  const isRequired = isFieldRequired(group, input);
  const labelElement = findLabelElement(group, input) || group;
  return checkboxes.length ? {
    type: FIELD_TYPE.CHECKBOX,
    label,
    required: isRequired,
    options: checkboxes.map(getChoiceLabel).filter(Boolean),
    $checkboxs: checkboxes,
    $input: checkboxes[0],
    $label: labelElement
  } : radios.length ? {
    type: FIELD_TYPE.RADIO,
    label,
    required: isRequired,
    options: radios.map(getChoiceLabel).filter(Boolean),
    $input: radios,
    $radioParent: group,
    $label: labelElement
  } : input instanceof HTMLSelectElement ? {
    type: FIELD_TYPE.SELECT,
    label,
    required: isRequired,
    options: getSelectOptions(input),
    $input: input,
    $label: labelElement
  } : {
    type: FIELD_TYPE.TEXT,
    label,
    required: isRequired,
    $input: input,
    $label: labelElement
  };
};
export function extractRules(root = document) {
  const formRoot = getFormRoot(root);
  const groups = Array.from(formRoot.querySelectorAll(FIELD_GROUP_SELECTOR));
  const seenInputs = new Set();
  const rules = [];
  for (const group of groups) {
    const input = group.querySelector(FIELD_INPUT_SELECTOR);
    if (!input || seenInputs.has(input)) continue;
    const rule = buildGroupRule(group);
    if (rule) {
      seenInputs.add(input);
      rules.push(rule);
    }
  }
  return rules;
}
export function getFormSnapshot(root = document) {
  const snapshot = {};
  const formRoot = getFormRoot(root);
  const groups = Array.from(formRoot.querySelectorAll(FIELD_GROUP_SELECTOR));
  for (const group of groups) {
    const fileInput = group.querySelector<HTMLInputElement>(FILE_INPUT_SELECTOR);
    if (fileInput) {
      const fileLabel = getFieldLabel(group, fileInput);
      if (!fileLabel) continue;
      const fileNames = getFileNames(fileInput);
      snapshot[fileLabel] = fileInput.multiple ? fileNames : fileNames[0] || "";
      continue;
    }
    const input = group.querySelector<HTMLInputElement>(FIELD_INPUT_SELECTOR);
    if (!input) continue;
    const label = getFieldLabel(group, input);
    if (!label) continue;
    const choiceInputs = Array.from(group.querySelectorAll('input[type="checkbox"], input[type="radio"]'));
    const checkedInputs = Array.from(group.querySelectorAll('input[type="checkbox"]:checked, input[type="radio"]:checked'));
    if (choiceInputs.length) {
      snapshot[label] = checkedInputs.map(getChoiceLabel).filter(Boolean);
      continue;
    }
    if (input instanceof HTMLSelectElement) {
      snapshot[label] = normalizeText(input.selectedOptions?.[0]?.textContent || input.value);
      continue;
    }
    snapshot[label] = input.value || "";
  }
  const resumeInput = formRoot.querySelector<HTMLInputElement>('input[type="file"][name="resume"], input#id_resume[type="file"]');
  if (resumeInput) snapshot["Resume/CV"] = resumeInput.files?.[0]?.name || "";
  return snapshot;
}
