import { isHrmdirectReferenceSection, markHrmdirectReferenceRule } from "./reference-fields";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe, getFirstOrderedNode } from "../../core/xpath";
export async function extractRules() {
  const rules = [];
  const sectionContainers = getOrderedNodesSafe("//div[@class='section-container' and not(ancestor::div[@class='section-container'])]");
  for (const sectionContainer of sectionContainers) {
    const addRowButton = getFirstOrderedNodeSafe('.//a[@class="btn btn-block-xs btn-default add-row-button" and normalize-space(text())="Add Additional Row" and not(ancestor::div[contains(@style, "display: none")])]', sectionContainer);
    if (addRowButton && !isHrmdirectReferenceSection(sectionContainer)) {
      let sectionType;
      const sectionText = sectionContainer.textContent?.toLowerCase() || "";
      if (sectionText.includes("school") || sectionText.includes("education") || sectionText.includes("major") || sectionText.includes("degree")) sectionType = FIELD_TYPE.EDUCATION;else if (sectionText.includes("company") || sectionText.includes("supervisor") || sectionText.includes("reason for leaving")) sectionType = FIELD_TYPE.EMPLOYMENT;
      if (sectionType) {
        const compositeRules = await extractEduOrEmpRules(sectionContainer, sectionType);
        rules.push(...compositeRules);
        continue;
      }
    }
    const formFields = getOrderedNodesSafe(".//div[contains(@class, 'form-field')]", sectionContainer);
    for (const formField of formFields) {
      const fieldRule = await extractFormFieldRule(formField);
      if (fieldRule) rules.push(fieldRule);
    }
  }
  if (rules.length === 0) {
    const form = getFirstOrderedNodeSafe("//form");
    const formControls = [];
    formControls.push(...getOrderedNodesSafe(".//input | .//textarea | .//select", form));
    const radioGroups = new Map();
    for (const control of formControls) if (control.tagName === "INPUT") {
      const input = control;
      if (input.type === "text" || input.type === "email" || input.type === "tel" || input.type === "number") {
        const textRule = await extractTextInputRule(input, form);
        if (textRule) rules.push(textRule);
      } else if (input.type === "radio") {
        const radioName = input.name;
        if (!radioGroups.has(radioName)) radioGroups.set(radioName, []);
        radioGroups.get(radioName)?.push(input);
      }
    } else if (control.tagName === "SELECT") {
      const selectRule = await extractSelectRule(control, form);
      if (selectRule) rules.push(selectRule);
    } else if (control.tagName === "TEXTAREA") {
      const textareaRule = await extractTextareaRule(control, form);
      if (textareaRule) rules.push(textareaRule);
    }
    for (const [_radioName, radios] of radioGroups) if (radios.length > 0) {
      const radioRule = await extractRadioGroupRule(radios, form);
      if (radioRule) rules.push(radioRule);
    }
  }
  return rules.map(markHrmdirectReferenceRule);
}
function isFieldRequired(input) {
  return input.required || input.getAttribute("aria-required") === "true" || input.getAttribute("tooltiptext") === "This field is required.";
}
async function extractTextInputRule(input, _form) {
  let label = findLabelElement(input)?.textContent?.trim() || "";
  if (label.endsWith("*")) label = label.slice(0, -1).trim();
  const required = isFieldRequired(input);
  return {
    label,
    type: FIELD_TYPE.TEXT,
    required,
    $input: input
  };
}
async function extractSelectRule(select, _form) {
  let labelElement = select.closest(".form-field")?.querySelector('[class="control-label field-title"]');
  if (!labelElement) {
    const selectParent = select.parentElement;
    if (selectParent) labelElement = selectParent.previousElementSibling;
  }
  if (!labelElement) return null;
  let label = labelElement.textContent?.trim() || "";
  if (label.endsWith("*")) label = label.slice(0, -1).trim();
  const required = isFieldRequired(select) || labelElement.textContent?.includes("*") || false;
  const options = await getSelectOptions(select);
  return {
    label,
    type: FIELD_TYPE.SELECT,
    required,
    options,
    $input: select
  };
}
async function extractTextareaRule(textarea, _form) {
  let label = "";
  const textareaParent = textarea.parentElement;
  if (textareaParent) {
    const labelElement = textareaParent.previousElementSibling;
    if (labelElement) label = labelElement.textContent?.trim() || "";
  }
  if (!label) return null;
  if (label.endsWith("*")) label = label.slice(0, -1).trim();
  const required = isFieldRequired(textarea);
  return {
    label,
    type: FIELD_TYPE.TEXT,
    required,
    $input: textarea
  };
}
async function extractRadioGroupRule(radios, _form) {
  if (radios.length === 0) return null;
  const firstRadio = radios[0];
  let label = "";
  const radioGroup = firstRadio.closest("div[class*='radio-group']");
  if (radioGroup) {
    const groupLabel = radioGroup.querySelector("label:not(.btn)");
    if (groupLabel) label = groupLabel.textContent?.trim() || "";
  }
  if (!label) return null;
  label = label.replace(/\*$/, "").trim();
  const required = radios.some(radioInput => radioInput.required);
  const options = [];
  for (const radio of radios) {
    const optionLabel = radio.closest("label");
    if (optionLabel) {
      const optionSpan = optionLabel.querySelector("span.l10n");
      const optionText = optionSpan?.textContent?.trim();
      if (optionText) options.push(optionText);
    }
  }
  return {
    label,
    type: FIELD_TYPE.RADIOGROUP,
    required,
    options: [...new Set(options)],
    $input: radios[0]
  };
}
export async function extractEduOrEmpRules(section, fieldType) {
  const rules = [];
  const repeatables = getOrderedNodesSafe(".//div[@class='section-repeatable']", section);
  for (const repeatable of repeatables) {
    const childRules = [];
    const formFields = getOrderedNodesSafe(".//div[contains(@class, 'form-field')]", repeatable);
    for (const formField of formFields) {
      const childRule = await extractFormFieldRule(formField);
      if (childRule) childRules.push(childRule);
    }
    if (childRules.length > 0) {
      const compositeRule = {
        label: getHrmdirectCompositeSectionLabel(fieldType),
        type: fieldType,
        required: true,
        options: childRules.map(child => {
          const option = {
            label: child.label,
            type: child.type
          };
          const childWithOptions = child;
          return childWithOptions.options && Array.isArray(childWithOptions.options) && childWithOptions.options.length > 0 ? {
            ...option,
            options: childWithOptions.options
          } : option;
        }),
        $input: repeatable,
        children: childRules
      };
      rules.push(compositeRule);
    }
  }
  if (rules.length > 0) console.info("[HRMDirect Rules] extracted structured section", {
    type: fieldType,
    progressLabel: getHrmdirectCompositeSectionLabel(fieldType),
    repeatableCount: rules.length
  });
  const allFormFields = getOrderedNodesSafe(".//div[contains(@class, 'form-field')]", section);
  const standaloneFormFields = allFormFields.filter(field => !repeatables.some(repeatableSection => repeatableSection.contains(field)));
  for (const standaloneField of standaloneFormFields) {
    const standaloneRule = await extractFormFieldRule(standaloneField);
    if (standaloneRule) rules.push(standaloneRule);
  }
  return rules;
}
export function getHrmdirectCompositeSectionLabel(fieldType) {
  return fieldType === FIELD_TYPE.EMPLOYMENT ? "Employment" : "Education";
}
export function resolveHrmdirectFieldType(formField, input, isDate = false) {
  const className = String(formField.className ?? "");
  return className.includes("resume-upload") ? null : className.includes("radio") ? FIELD_TYPE.RADIOGROUP : className.includes("checkbox") ? FIELD_TYPE.CHECKBOX : isDate ? FIELD_TYPE.DATE : className.includes("dropdown") && input.tagName === "SELECT" ? FIELD_TYPE.SELECT : FIELD_TYPE.TEXT;
}
async function extractFormFieldRule(formField) {
  const input = formField.querySelector("input, select, textarea");
  if (!input) return null;
  let labelElement = formField.querySelector(".control-label.field-title, label.control-label");
  if (!labelElement && input.id) {
    const form = formField.closest("form.section-form") || formField;
    labelElement = form.querySelector(`label[for="${input.id}"]`);
  }
  if (!labelElement) labelElement = findLabelElement(input);
  if (!labelElement) return null;
  let label = labelElement.textContent?.trim() || "";
  label = label.replace(/\*$/, "").trim();
  const required = labelElement.textContent?.includes("*") || false;
  const className = formField.className;
  const hasDateInput = !!getFirstOrderedNode('.//input[contains(@class, "date-input")]', formField);
  const fieldType = resolveHrmdirectFieldType(formField, input, hasDateInput);
  if (!fieldType) return null;
  if (className.includes("dropdown") && fieldType === FIELD_TYPE.TEXT) console.info("[HRMDirect Rules] dynamic dropdown resolved as text", {
    label,
    tagName: input.tagName,
    connected: input.isConnected
  });
  let options = [];
  if (fieldType === FIELD_TYPE.SELECT) {
    if (input.tagName === "SELECT") return {
      label,
      type: fieldType,
      required,
      options: options = await getSelectOptions(input),
      $input: input
    };
  } else if (fieldType === FIELD_TYPE.RADIOGROUP || fieldType === FIELD_TYPE.CHECKBOX) {
    const choiceInputs = getChoiceInputs(formField);
    return {
      label,
      type: fieldType,
      required,
      options: options = getChoiceOptionLabels(choiceInputs),
      $input: input
    };
  }
  return {
    label,
    type: fieldType,
    required,
    $input: input
  };
}
function getChoiceOptionLabels(choiceInputs) {
  const optionLabels = [];
  for (const choiceInput of choiceInputs) {
    const parentLabel = getParentLabel(choiceInput);
    const optionLabel = parentLabel?.textContent?.trim() || choiceInput.value || "";
    if (optionLabel) optionLabels.push(optionLabel);
  }
  return optionLabels;
}
function findLabelElement(input, scope = input.closest("form.section-form") || input) {
  const inputId = input.id;
  if (inputId) {
    const labelForInput = scope.querySelector(`label[for="${inputId}"]`);
    if (labelForInput) return labelForInput;
  }
  const container = input.closest("div, fieldset, form");
  if (container) {
    const containerLabel = container.querySelector("label");
    if (containerLabel) return containerLabel;
    const previousSibling = container.previousElementSibling;
    if (previousSibling.tagName === "LABEL") return previousSibling;
  }
  let sibling = input.previousElementSibling;
  while (sibling) {
    if (sibling.tagName === "LABEL") return sibling;
    sibling = sibling.previousElementSibling;
  }
  return null;
}
function getParentLabel(input) {
  const parent = input.parentElement;
  return parent.tagName === "LABEL" ? parent : null;
}
function getChoiceInputs(formField) {
  const choiceInputs = getOrderedNodesSafe('.//input[@type="radio"] | .//input[@type="checkbox"]', formField);
  return choiceInputs;
}
async function getSelectOptions(select) {
  const options = [];
  if (select.tagName === "SELECT") Array.from(select.options).forEach(option => {
    if (option.value && option.value !== "") options.push(option.textContent?.trim() || option.value);
  });
  return options;
}
function detectSectionFieldType(section) {
  const sectionText = section.textContent?.toLowerCase() || "";
  return sectionText.includes("school") || sectionText.includes("edu") || sectionText.includes("major") || sectionText.includes("degree") ? FIELD_TYPE.EDUCATION : sectionText.includes("company") || sectionText.includes("supervisor") || sectionText.includes("reason for leaving") ? FIELD_TYPE.EMPLOYMENT : FIELD_TYPE.EDUCATION;
}
export function mergeHrmdirectCurrentPageSnapshot(formSnapshot, additionalSnapshot) {
  return {
    ...formSnapshot,
    ...additionalSnapshot
  };
}
export function getHrmdirectCurrentPageForm(root = document) {
  return root.querySelector("form.section-form");
}
function getCurrentPageSections() {
  const form = getHrmdirectCurrentPageForm();
  return form ? getOrderedNodesSafe(".//div[@class='section-container' and not(ancestor::div[@class='section-container'])]", form) : [];
}
export function getAdditionalFormSnapshotData() {
  const snapshot = {};
  const sections = getCurrentPageSections();
  for (const section of sections) {
    const addRowButton = getFirstOrderedNodeSafe('.//a[@class="btn btn-block-xs btn-default add-row-button" and normalize-space(text())="Add Additional Row" and not(ancestor::div[contains(@style, "display: none")])]', section);
    if (!addRowButton) continue;
    const rows = getRepeatableSectionRows(section);
    const sectionKey = detectSectionFieldType(section) === FIELD_TYPE.EDUCATION ? "education" : "employment";
    if (!snapshot[sectionKey]) snapshot[sectionKey] = [];
    snapshot[sectionKey].push(...rows);
  }
  return snapshot;
}
export function getFormSnapshot() {
  const snapshot = {};
  const sections = getCurrentPageSections();
  if (sections.length === 0) {
    const personalInfoForm = document.querySelector("form#personal-info-form");
    if (personalInfoForm) return getPersonalInfoFormSnapshot(personalInfoForm);
  }
  for (const section of sections) {
    const addRowButton = getFirstOrderedNodeSafe('.//a[@class="btn btn-block-xs btn-default add-row-button" and normalize-space(text())="Add Additional Row" and not(ancestor::div[contains(@style, "display: none")])]', section);
    if (addRowButton) continue;
    const formFields = getOrderedNodesSafe(".//div[contains(@class, 'form-field')]", section);
    for (const formField of formFields) {
      const fieldSnapshot = getFormFieldSnapshot(formField);
      if (fieldSnapshot) snapshot[fieldSnapshot.label] = serializeHrmdirectNormalSnapshotValue(fieldSnapshot.value);
    }
  }
  return snapshot;
}
function getPersonalInfoFormSnapshot(form) {
  const snapshot = {};
  const formGroups = Array.from(form.querySelectorAll(".form-group"));
  for (const formGroup of formGroups) {
    const labelElement = formGroup.querySelector(".control-label") || formGroup.querySelector(".radio-label");
    const input = formGroup.querySelector("input, select, textarea");
    if (!labelElement || !input) continue;
    const label = (labelElement.textContent || "").trim().replace(/\s*\*\s*$/, "");
    if (!label) continue;
    let value = "";
    if (input.tagName === "INPUT" && input.type === "radio") {
      const checkedRadio = formGroup.querySelector('input[type="radio"]:checked');
      value = checkedRadio && (checkedRadio.closest("label")?.textContent?.trim() || checkedRadio.value) || "";
    } else if (input.tagName === "SELECT") {
      const select = input;
      value = select.options[select.selectedIndex]?.textContent?.trim() || "";
    } else value = input.value || "";
    snapshot[label] = value;
  }
  return snapshot;
}
export function serializeHrmdirectNormalSnapshotValue(value) {
  return Array.isArray(value) ? value.join(", ") : value;
}
export function getHrmdirectCurrentPageSnapshot() {
  return mergeHrmdirectCurrentPageSnapshot(getFormSnapshot(), getAdditionalFormSnapshotData());
}
function getRepeatableSectionRows(section) {
  const rows = [];
  const repeatables = getOrderedNodesSafe(".//div[@class='section-repeatable']", section);
  for (const repeatable of repeatables) {
    const row = {};
    const formFields = getOrderedNodesSafe(".//div[contains(@class, 'form-field')]", repeatable);
    for (const formField of formFields) {
      const fieldSnapshot = getFormFieldSnapshot(formField);
      if (fieldSnapshot) row[fieldSnapshot.label] = fieldSnapshot.value;
    }
    rows.push(row);
  }
  return rows;
}
function getFormFieldSnapshot(formField) {
  const control = formField.querySelector("input, select, textarea");
  if (!control) return null;
  const form = formField.closest("form.section-form") || formField;
  let labelElement = formField.querySelector('[class="control-label field-title"]');
  if (!labelElement) labelElement = findLabelElement(control, form);
  if (!labelElement) return null;
  let label = labelElement.textContent?.trim() || "";
  if (label.endsWith("*")) label = label.slice(0, -1).trim();
  let value: any = "";
  if (control.tagName === "INPUT") {
    const input = control;
    if (input.type === "checkbox") {
      const checkedLabels = [];
      const checkboxName = input.name;
      const checkboxes = checkboxName ? Array.from(form.querySelectorAll(`input[type="checkbox"][name="${checkboxName}"]`)) : [input];
      for (const checkbox of checkboxes) if (checkbox.checked) {
        let checkboxLabel = "";
        const checkboxLabelElement = form.querySelector(`label[for="${checkbox.id}"]`);
        if (checkboxLabel = checkboxLabelElement ? checkboxLabelElement.textContent?.trim() || "" : checkbox.parentElement?.tagName === "LABEL" ? checkbox.parentElement.textContent?.trim() || "" : checkbox.value || "") checkedLabels.push(checkboxLabel);
      }
      value = checkedLabels;
    } else if (input.type === "radio") {
      const checkedRadio = form.querySelector(`input[type="radio"][name="${input.name}"]:checked`);
      if (checkedRadio) {
        const radioLabel = getParentLabel(checkedRadio);
        value = radioLabel ? radioLabel.textContent?.trim() || "" : checkedRadio.value || "";
      } else value = "";
    } else value = input.value || "";
  } else if (control.tagName === "SELECT") {
    const select = control;
    value = select.options[select.selectedIndex]?.textContent?.trim() || "";
  } else if (control.tagName === "TEXTAREA") {
    const textarea = control;
    value = textarea.value || "";
  }
  return {
    label,
    value
  };
}
