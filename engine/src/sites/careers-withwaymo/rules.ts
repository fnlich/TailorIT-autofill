import { FIELD_TYPE } from "../../constants/core-enums";
import { getVisibleLabelText, getChoiceText } from "./answer";
export function getFormContainer() {
  return document.querySelector('form.form-template[data-dd="true"][data-call-to-action--form-target="form"][id^="new_form_submission_"][enctype="multipart/form-data"][action*="/call_to_actions/"][action*="/form_submissions"][method="post"]');
}
export function getCoverLetterInput() {
  const coverLetterInput = document.querySelector('.form-group.cover-letter input[type="file"]');
  if (coverLetterInput) return coverLetterInput;
  const fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
  for (const fileInput of fileInputs) {
    const label = fileInput.id ? document.querySelector(`label[for="${fileInput.id}"]`) : fileInput.closest("label");
    if (getVisibleLabelText(label).toLowerCase() === "cover letter") return fileInput;
  }
  return null;
}
export function isCoverLetterRequired(input) {
  const label = input.id ? document.querySelector(`label[for="${input.id}"]`) : input.closest("label");
  const labelText = label?.textContent || "";
  return input.required || input.getAttribute("aria-required") === "true" || /\*/.test(labelText) || /\(\s*required\s*\)/i.test(labelText) || label?.querySelector(".question-label-required") !== null;
}
function isHiddenElement(element) {
  const style = window.getComputedStyle(element);
  return style.display === "none" || style.visibility === "hidden" || element.getAttribute("type") === "hidden";
}
function isInEducationSection(element) {
  return !!element.closest(".greenhouse-education");
}
function isJobAlertField(element) {
  const fieldset = element.closest("fieldset");
  return fieldset instanceof HTMLFieldSetElement && fieldset.querySelector('input[type="hidden"][name*="[kind]"][value="job_alert"]') !== null;
}
function findLabelElement(field) {
  const formContainer = getFormContainer();
  if (!formContainer) return null;
  if ("id" in field && field.id) {
    const labelFor = formContainer.querySelector(`label[for="${field.id}"]`);
    if (labelFor instanceof HTMLElement) return labelFor;
  }
  const fieldset = field.closest("fieldset");
  const legend = fieldset?.querySelector("legend");
  if (legend instanceof HTMLElement) return legend;
  const wrappingLabel = field.closest("label");
  if (wrappingLabel instanceof HTMLElement) return wrappingLabel;
  const container = field.closest("div, li, td, section, form");
  const containerLabel = container?.querySelector("label");
  if (containerLabel instanceof HTMLElement) return containerLabel;
  let sibling = field.previousElementSibling;
  while (sibling) {
    if (sibling instanceof HTMLLabelElement) return sibling;
    sibling = sibling.previousElementSibling;
  }
  return null;
}
function isFieldRequired(field, label) {
  const labelText = label.textContent || "";
  return field.required || field.getAttribute("aria-required") === "true" || /\*/.test(labelText) || /\(\s*required\s*\)/i.test(labelText) || label.querySelector(".question-label-required") !== null;
}
function getCheckboxGroup(checkbox) {
  const formContainer = getFormContainer();
  return formContainer ? checkbox.name ? Array.from(formContainer.querySelectorAll(`input[type="checkbox"][name="${CSS.escape(checkbox.name)}"]`)) : [checkbox] : [];
}
function getRadioGroup(radio) {
  const formContainer = getFormContainer();
  return formContainer ? radio.name ? Array.from(formContainer.querySelectorAll(`input[type="radio"][name="${CSS.escape(radio.name)}"]`)) : [radio] : [];
}
function getSelectOptions(select) {
  return Array.from(select.options).map(option => (option.textContent || option.value || "").trim()).filter(optionText => optionText !== "");
}
function buildRule(field, seenRadioNames, seenCheckboxNames) {
  const formContainer = getFormContainer();
  if (isHiddenElement(field) || field.disabled || isJobAlertField(field) || field instanceof HTMLInputElement && ["hidden", "submit", "button", "reset", "file"].includes(field.type)) return null;
  const labelElement = findLabelElement(field);
  if (!labelElement) return null;
  const labelText = getVisibleLabelText(labelElement);
  if (!labelText) return null;
  if (field instanceof HTMLTextAreaElement) return {
    label: labelText,
    required: isFieldRequired(field, labelElement),
    type: FIELD_TYPE.TEXT,
    $label: labelElement,
    $input: field
  };
  if (field instanceof HTMLSelectElement) return {
    label: labelText,
    required: isFieldRequired(field, labelElement),
    type: FIELD_TYPE.SELECT,
    $label: labelElement,
    $input: field,
    options: getSelectOptions(field)
  };
  if (field.type === "checkbox") {
    const checkboxGroupKey = field.name || field.id;
    if (checkboxGroupKey && seenCheckboxNames.has(checkboxGroupKey)) return null;
    if (checkboxGroupKey) seenCheckboxNames.add(checkboxGroupKey);
    const checkboxes = getCheckboxGroup(field);
    return {
      label: labelText,
      required: isFieldRequired(field, labelElement),
      type: FIELD_TYPE.CHECKBOX,
      $label: labelElement,
      $checkboxs: checkboxes,
      options: checkboxes.map(checkbox => getChoiceText(checkbox, formContainer ?? document))
    };
  }
  if (field.type === "radio") {
    const radioGroupKey = field.name || field.id;
    if (radioGroupKey && seenRadioNames.has(radioGroupKey)) return null;
    if (radioGroupKey) seenRadioNames.add(radioGroupKey);
    const radios = getRadioGroup(field);
    const radioParent = field.closest("fieldset, div, section, li, form") ?? document.body;
    return {
      label: labelText,
      required: isFieldRequired(field, labelElement),
      type: FIELD_TYPE.RADIOGROUP,
      $label: labelElement,
      $input: field,
      $radioParent: radioParent,
      options: radios.map(radio => getChoiceText(radio, formContainer ?? document))
    };
  }
  return {
    label: labelText,
    required: isFieldRequired(field, labelElement),
    type: FIELD_TYPE.TEXT,
    $label: labelElement,
    $input: field
  };
}
function getRuleValue(rule) {
  if (rule.type === FIELD_TYPE.TEXT) return rule.$input?.value ?? "";
  if (rule.type === FIELD_TYPE.SELECT) {
    const select = rule.$input;
    return select instanceof HTMLSelectElement && (select.selectedOptions?.[0]?.textContent?.trim() || select.value) || "";
  }
  if (rule.type === FIELD_TYPE.CHECKBOX) return rule.$checkboxs.filter(checkbox => checkbox.checked).map(checkedCheckbox => getChoiceText(checkedCheckbox, getFormContainer() ?? document));
  if (rule.type === FIELD_TYPE.RADIOGROUP) {
    const checkedRadio = rule.$radioParent.querySelector('input[type="radio"]:checked');
    return checkedRadio ? getChoiceText(checkedRadio, getFormContainer() ?? document) : "";
  }
  return "";
}
function getSectionSnapshots(sectionRules) {
  return sectionRules.map(sectionRule => {
    const sectionSnapshot = {};
    const children = sectionRule.children || [];
    for (const childRule of children) sectionSnapshot[childRule.label] = getRuleValue(childRule);
    return sectionSnapshot;
  }).filter(entry => Object.keys(entry).length > 0);
}
function getChildOptions(childRules) {
  return childRules.map(childRule => ({
    label: childRule.label,
    type: childRule.type,
    options: "options" in childRule ? childRule.options : undefined
  }));
}
export async function getEducationRules() {
  const formContainer = getFormContainer();
  if (!formContainer) return [];
  const educationContainer = formContainer.querySelector(".greenhouse-education");
  if (!(educationContainer instanceof HTMLElement)) return [];
  const educationGroups = Array.from(educationContainer.querySelectorAll(".education-question-group"));
  const educationRules = [];
  for (const educationGroup of educationGroups) {
    const children = [];
    const schoolLabel = educationGroup.querySelector(".form-group.school label");
    const schoolSelect = educationGroup.querySelector<HTMLSelectElement>('.form-group.school select[name*="[school_name_id]"]');
    if (schoolLabel && schoolSelect) children.push({
      label: "School",
      required: schoolSelect.required || /required/i.test(schoolLabel.textContent || ""),
      type: FIELD_TYPE.SELECT,
      $label: schoolLabel,
      $input: schoolSelect,
      options: getSelectOptions(schoolSelect)
    });
    const endDateLabel = educationGroup.querySelector(".form-group.end-date label");
    const endMonthInput = educationGroup.querySelector<HTMLInputElement>('.form-group.end-date input[name*="[end_date][month]"]');
    const endYearInput = educationGroup.querySelector<HTMLInputElement>('.form-group.end-date input[name*="[end_date][year]"]');
    if (endDateLabel && endMonthInput) children.push({
      label: "End date month",
      required: endMonthInput.required || /required/i.test(endDateLabel.textContent || ""),
      type: FIELD_TYPE.TEXT,
      $label: endDateLabel,
      $input: endMonthInput
    });
    if (endDateLabel && endYearInput) children.push({
      label: "End date year",
      required: endYearInput.required || /required/i.test(endDateLabel.textContent || ""),
      type: FIELD_TYPE.TEXT,
      $label: endDateLabel,
      $input: endYearInput
    });
    if (children.length) educationRules.push({
      label: "Education",
      required: children.some(child => child.required),
      type: FIELD_TYPE.EDUCATION,
      children,
      options: getChildOptions(children)
    });
  }
  return educationRules;
}
export async function getExperienceRules() {
  return [];
}
export async function extractRules() {
  const rules = [];
  const formContainer = getFormContainer();
  if (!formContainer) return rules;
  const seenRadioNames = new Set();
  const seenCheckboxNames = new Set();
  const fields = formContainer.querySelectorAll("input, select, textarea");
  for (const field of Array.from(fields)) {
    if (isInEducationSection(field)) continue;
    const rule = buildRule(field, seenRadioNames, seenCheckboxNames);
    if (rule) rules.push(rule);
  }
  const educationRules = await getEducationRules();
  if (educationRules.length > 0) rules.push(educationRules[0]);
  const experienceRules = await getExperienceRules();
  rules.push(...experienceRules);
  return rules;
}
export async function getFormSnapshot() {
  const snapshot: Record<string, any> = {};
  const rules = await extractRules();
  for (const rule of rules) if (rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) snapshot[rule.label] = getRuleValue(rule);
  const educationRules = await getEducationRules();
  snapshot.education = getSectionSnapshots(educationRules);
  const experienceRules = await getExperienceRules();
  snapshot.employment = getSectionSnapshots(experienceRules);
  return snapshot;
}
