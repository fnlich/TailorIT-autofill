import { FIELD_TYPE } from "../../constants/core-enums";
import { isSkippableInput } from "./answer";
import { log } from "../../platform/console";
import { PHONE_COUNTRY_CODE_LABEL } from "../../constants/core";
import { FORM_SELECTOR, FIELD_SELECTOR, QUESTION_UUID_INPUT_SELECTOR } from "../../constants/sites/gusto";
import { PHONE_NUMBER_DESCRIPTION } from "../../constants/sites/shared";
export function getFormContainer() {
  return document.querySelector(FORM_SELECTOR);
}
function cleanLabelText(text) {
  return text.replace(/[*\uff0a]\s*$/g, "").replace(/\s+/g, " ").trim(); // \uff0a = full-width *
}
function normalizeText(text) {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}
function createLabelElement(text) {
  const span = document.createElement("span");
  span.textContent = text;
  return span;
}
function getFallbackLabelText(field) {
  return cleanLabelText(field.getAttribute("aria-label") || field.placeholder || field.getAttribute("name") || "");
}
function isCustomQuestionField(field) {
  return (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) && normalizeText(field.name || "").includes("[custom_form_response_attributes][answers_attributes]");
}
function getQuestionContainer(field) {
  const formContainer = getFormContainer();
  let ancestor = field.parentElement;
  while (ancestor && ancestor !== formContainer) {
    if (ancestor.querySelector(QUESTION_UUID_INPUT_SELECTOR)) return ancestor;
    ancestor = ancestor.parentElement;
  }
  return null;
}
function getQuestionType(questionContainer) {
  const questionTypeInput = questionContainer.querySelector('input[type="hidden"][name$="[question_type]"]');
  return normalizeText(questionTypeInput?.value || "");
}
function isChoiceOtherTextField(field) {
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) || !isCustomQuestionField(field) || !field.name.endsWith("[text]")) return false;
  const questionContainer = getQuestionContainer(field);
  if (!questionContainer) return false;
  const questionType = getQuestionType(questionContainer);
  return ["single_choice", "multiple_choice", "multi_choice"].includes(questionType);
}
function isMultiChoiceQuestion(questionContainer) {
  const questionType = getQuestionType(questionContainer);
  return questionType === "multi_choice" || questionType === "multiple_choice";
}
function getCheckboxOptionLabel(checkbox) {
  const wrappingLabel = checkbox.closest("label");
  if (wrappingLabel instanceof HTMLElement) {
    const wrappingLabelText = cleanLabelText(wrappingLabel.textContent || "");
    if (wrappingLabelText) return wrappingLabelText;
  }
  if (checkbox.id) {
    const forLabel = document.querySelector(`label[for="${CSS.escape(checkbox.id)}"]`);
    if (forLabel instanceof HTMLElement) {
      const forLabelText = cleanLabelText(forLabel.textContent || "");
      if (forLabelText) return forLabelText;
    }
  }
  return cleanLabelText(checkbox.value || "");
}
function getCheckboxGroup(checkbox, questionContainer) {
  const groupName = checkbox.name;
  return groupName ? Array.from(questionContainer.querySelectorAll(`input[type="checkbox"][name="${CSS.escape(groupName)}"]`)).filter(groupCheckbox => !groupCheckbox.disabled) : [checkbox];
}
function getQuestionLabelElement(questionContainer) {
  const childLabels = Array.from(questionContainer.children).filter(child => child instanceof HTMLElement && child.tagName === "LABEL");
  const questionLabel = childLabels.find(childLabel => !childLabel.querySelector("input, select, textarea"));
  return questionLabel || Array.from(questionContainer.querySelectorAll("label")).find(descendantLabel => !descendantLabel.querySelector("input, select, textarea")) || null;
}
function getCustomQuestionLabel(field) {
  if (!isCustomQuestionField(field)) return null;
  const questionContainer = getQuestionContainer(field);
  if (!questionContainer) return null;
  const questionLabel = getQuestionLabelElement(questionContainer);
  const questionText = cleanLabelText(questionLabel?.textContent || "");
  const questionType = getQuestionType(questionContainer);
  if ((questionType === "single_choice" || questionType === "multiple_choice") && (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && field.name.endsWith("[text]")) {
    const placeholderText = cleanLabelText(field.getAttribute("placeholder") || "");
    if (questionText && placeholderText) return createLabelElement(`${questionText} - ${placeholderText}`);
    if (placeholderText) return createLabelElement(placeholderText);
  }
  return questionText ? questionLabel : null;
}
function getFieldLabelElement(field) {
  const formContainer = getFormContainer();
  if (!formContainer) return null;
  const customQuestionLabel = getCustomQuestionLabel(field);
  if (customQuestionLabel) return customQuestionLabel;
  const labelableField = field;
  const fieldLabels = labelableField.labels;
  if (fieldLabels && fieldLabels.length > 0) {
    const firstLabelText = cleanLabelText(fieldLabels[0].textContent || "");
    if (firstLabelText) return fieldLabels[0];
  }
  const fieldId = field.id;
  if (fieldId) {
    const forLabel = formContainer.querySelector(`label[for="${CSS.escape(fieldId)}"]`);
    if (forLabel instanceof HTMLElement) {
      const forLabelText = cleanLabelText(forLabel.textContent || "");
      if (forLabelText) return forLabel;
    }
  }
  const wrappingLabel = field.closest("label");
  if (wrappingLabel instanceof HTMLElement) {
    const wrappingLabelText = cleanLabelText(wrappingLabel.textContent || "");
    if (wrappingLabelText) return wrappingLabel;
  }
  const candidateContainers = [field.previousElementSibling, field.parentElement, field.closest("div, section, fieldset, li, form")];
  for (const candidate of candidateContainers) {
    if (!candidate) continue;
    const headingElement = candidate.querySelector("label, legend, [role='heading']");
    if (headingElement instanceof HTMLElement) {
      const headingText = cleanLabelText(headingElement.textContent || "");
      if (headingText) return headingElement;
    }
    const textElements = Array.from(candidate.querySelectorAll("div, span, p")).filter(textElement => {
      if (textElement.contains(field) || textElement.querySelector("input, select, textarea, button")) return false;
      const elementText = cleanLabelText(textElement.textContent || "");
      return !!elementText && elementText.length <= 120;
    });
    if (textElements[0]) return textElements[0];
  }
  const fallbackLabelText = getFallbackLabelText(field);
  return fallbackLabelText ? createLabelElement(fallbackLabelText) : null;
}
function isFieldRequired(field, labelElement) {
  const labelText = labelElement?.textContent || "";
  return labelText.includes("*") || field instanceof HTMLInputElement && field.required || field instanceof HTMLSelectElement && field.required || field instanceof HTMLTextAreaElement && field.required || false;
}
function isDateField(label, field) {
  const normalizedLabel = normalizeText(label);
  return !!(normalizedLabel.includes("start date") || normalizedLabel.includes("end date") || field instanceof HTMLInputElement && (field.type === "date" || field.type === "month"));
}
function getSelectOptions(select) {
  return Array.from(select.options).map(option => cleanLabelText(option.textContent || option.value || "")).filter(optionText => optionText && !["select", "please select", "choose..."].includes(normalizeText(optionText)));
}
function getRadioGroup(radio, formContainer) {
  const groupName = (radio.name || "").trim();
  return groupName ? Array.from(formContainer.querySelectorAll(`input[type="radio"][name="${CSS.escape(groupName)}"]`)).filter(groupRadio => !groupRadio.disabled) : [];
}
function getRadioOptions(radios) {
  return radios.map(radio => getRadioOptionLabel(radio)).filter(Boolean);
}
function getRadioOptionLabel(radio) {
  const formContainer = getFormContainer();
  const forLabel = radio.id ? formContainer?.querySelector(`label[for="${CSS.escape(radio.id)}"]`) : null;
  const wrappingLabel = radio.closest("label");
  return cleanLabelText(forLabel?.textContent || wrappingLabel?.textContent || radio.value || "");
}
function buildRuleFromField(field, formContainer) {
  if (isChoiceOtherTextField(field)) return null;
  const labelElement = getFieldLabelElement(field);
  const label = cleanLabelText(labelElement?.textContent || "");
  if (!label) return null;
  if (field instanceof HTMLInputElement) {
    if (isSkippableInput(field)) return null;
    if (field.type === "checkbox") {
      const questionContainer = getQuestionContainer(field);
      if (questionContainer && isMultiChoiceQuestion(questionContainer)) {
        const checkboxes = getCheckboxGroup(field, questionContainer);
        const checkboxOptions = checkboxes.map(checkbox => getCheckboxOptionLabel(checkbox)).filter(Boolean);
        return {
          type: FIELD_TYPE.CHECKBOX,
          label,
          required: isFieldRequired(field, labelElement),
          options: checkboxOptions,
          isMultiCheckboxQuestion: true,
          $checkboxs: checkboxes,
          $input: field,
          $label: labelElement || createLabelElement(label)
        };
      }
      const optionLabel = cleanLabelText(labelElement?.textContent || field.value || "");
      return {
        type: FIELD_TYPE.CHECKBOX,
        label,
        required: isFieldRequired(field, labelElement),
        options: optionLabel ? [optionLabel] : [],
        $checkboxs: [field],
        $input: field,
        $label: labelElement || createLabelElement(label)
      };
    }
    if (field.type === "radio") {
      const radios = getRadioGroup(field, formContainer);
      return radios.length === 0 ? null : {
        type: FIELD_TYPE.RADIOGROUP,
        label,
        required: isFieldRequired(field, labelElement),
        options: getRadioOptions(radios),
        $radioParent: field.closest("fieldset, div") || formContainer,
        $input: radios[0],
        $label: labelElement || createLabelElement(label)
      };
    }
    return isDateField(label, field) ? {
      type: FIELD_TYPE.DATE,
      label,
      required: isFieldRequired(field, labelElement),
      $input: field,
      $label: labelElement || createLabelElement(label)
    } : {
      type: FIELD_TYPE.TEXT,
      label,
      required: isFieldRequired(field, labelElement),
      $input: field,
      $label: labelElement || createLabelElement(label)
    };
  }
  if (field instanceof HTMLSelectElement) return {
    type: FIELD_TYPE.SELECT,
    label,
    required: isFieldRequired(field, labelElement),
    options: getSelectOptions(field),
    $input: field,
    $label: labelElement || createLabelElement(label)
  };
  if (field instanceof HTMLTextAreaElement) {
    const fieldType = isDateField(label, field) ? FIELD_TYPE.DATE : FIELD_TYPE.TEXT;
    const rule: Record<string, any> = {
      type: fieldType,
      label,
      required: isFieldRequired(field, labelElement),
      $input: field,
      $label: labelElement || createLabelElement(label)
    };
    if (fieldType === FIELD_TYPE.TEXT && normalizeText(label) === "additional information (optional)") rule.description = "Summarize your relevant experience";
    return rule;
  }
  return null;
}
export function disambiguateGustoDuplicateQuestionLabels(rules) {
  const labelCounts = new Map();
  for (const rule of rules) {
    const normalizedLabel = normalizeText(rule.label);
    labelCounts.set(normalizedLabel, (labelCounts.get(normalizedLabel) || 0) + 1);
  }
  const usedLabels = new Set(rules.map(rule => normalizeText(rule.label)));
  const labelIndexes = new Map();
  return rules.map(rule => {
    let uniqueLabel;
    const normalizedLabel = normalizeText(rule.label);
    if ((labelCounts.get(normalizedLabel) || 0) < 2) return rule;
    let questionIndex = labelIndexes.get(normalizedLabel) || 0;
    do {
      questionIndex += 1;
      uniqueLabel = `${rule.label} [Question ${questionIndex}]`;
    } while (usedLabels.has(normalizeText(uniqueLabel)));
    labelIndexes.set(normalizedLabel, questionIndex);
    usedLabels.add(normalizeText(uniqueLabel));
    return {
      ...rule,
      label: uniqueLabel
    };
  });
}
function extractRulesFromForm(formContainer) {
  const fields = Array.from(formContainer.querySelectorAll(FIELD_SELECTOR));
  const rules = [];
  const seenRadioNames = new Set();
  const seenCheckboxNames = new Set();
  for (const field of fields) {
    if (field instanceof HTMLInputElement && field.type === "radio" && field.name && seenRadioNames.has(field.name)) continue;
    const questionContainer = field instanceof HTMLInputElement && field.type === "checkbox" && field.name ? getQuestionContainer(field) : null;
    const isMultiCheckbox = !!(questionContainer && isMultiChoiceQuestion(questionContainer));
    if (isMultiCheckbox && seenCheckboxNames.has(field.name)) continue;
    const rule = buildRuleFromField(field, formContainer);
    if (rule) {
      if (field instanceof HTMLInputElement && field.type === "radio" && field.name) seenRadioNames.add(field.name);
      if (isMultiCheckbox) seenCheckboxNames.add(field.name);
      rules.push(rule);
    }
  }
  return disambiguateGustoDuplicateQuestionLabels(rules);
}
function isPhoneNumberRule(rule) {
  if (rule.type !== FIELD_TYPE.TEXT) return false;
  const input = rule.$input;
  return !!input && input.id === "job_applicant_phone" && input.name === "job_applicant[phone]" && input.getAttribute?.("data-phone-number-target") === "phone";
}
export function buildGustoRequestRules(rules) {
  if (rules.some(rule => normalizeText(rule.label) === normalizeText(PHONE_COUNTRY_CODE_LABEL))) return rules;
  const phoneRuleIndex = rules.findIndex(isPhoneNumberRule);
  if (phoneRuleIndex < 0) return rules;
  const phoneRule = rules[phoneRuleIndex];
  const phoneCountryCodeRule = {
    type: FIELD_TYPE.TEXT,
    label: PHONE_COUNTRY_CODE_LABEL,
    required: false
  };
  const phoneRuleWithDescription = {
    ...phoneRule,
    description: PHONE_NUMBER_DESCRIPTION
  };
  return [...rules.slice(0, phoneRuleIndex), phoneCountryCodeRule, phoneRuleWithDescription, ...rules.slice(phoneRuleIndex + 1)];
}
export async function extractRules() {
  const formContainer = getFormContainer();
  if (!formContainer) return [];
  const rules = extractRulesFromForm(formContainer);
  log("Extracted rules:", rules);
  return rules;
}
function getFieldValue(field) {
  if (field instanceof HTMLInputElement) {
    if (field.type === "checkbox") return field.checked ? "Yes" : "No";
    if (field.type === "radio") {
      if (!field.name) return field.checked ? field.value : "";
      const checkedRadio = getFormContainer()?.querySelector(`input[type="radio"][name="${CSS.escape(field.name)}"]:checked`);
      return checkedRadio ? getRadioOptionLabel(checkedRadio) : "";
    }
    return field.value || "";
  }
  if (field instanceof HTMLSelectElement) {
    const selectedOption = field.options[field.selectedIndex];
    return cleanLabelText(selectedOption?.textContent || field.value || "");
  }
  return field.value || "";
}
export function getGustoSnapshotFromRules(rules, getValue = getFieldValue, getCheckboxLabel = getCheckboxOptionLabel) {
  const snapshot = {};
  for (const rule of rules) {
    const input = rule.$input;
    if (input) {
      if (rule.type === FIELD_TYPE.CHECKBOX && rule.isMultiCheckboxQuestion) {
        const checkboxes = rule.$checkboxs;
        snapshot[rule.label] = (checkboxes || []).filter(checkbox => checkbox.checked).map(getCheckboxLabel).filter(Boolean).join(", ");
        continue;
      }
      snapshot[rule.label] = getValue(input);
    }
  }
  return snapshot;
}
export async function getFormSnapshot() {
  const formContainer = getFormContainer();
  return formContainer ? getGustoSnapshotFromRules(extractRulesFromForm(formContainer)) : {};
}
