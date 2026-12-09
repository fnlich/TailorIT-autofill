// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { SOFTWARE_SALES_YEARS_QUESTION, SOFTWARE_SALES_YEARS_DESCRIPTION, NON_AMOUNT_INPUT_TYPES } from "../../constants/sites/careers-page";
async function getSelectOptions(selectElement) {
  const options = [];
  if (selectElement.tagName === "SELECT") {
    Array.from(selectElement.options).forEach(option => {
      if (option.value && option.value !== "") options.push(option.textContent?.trim() || option.value);
    });
    return options;
  }
  const dropdownContainer = selectElement.nextElementSibling;
  if (dropdownContainer && dropdownContainer.tagName === "DIV") {
    const optionButtons = dropdownContainer.querySelectorAll("button");
    optionButtons.forEach(optionButton => {
      const optionTextDiv = optionButton.querySelector("div");
      if (optionTextDiv) {
        const optionText = optionTextDiv.textContent?.trim();
        if (optionText) options.push(optionText);
      }
    });
  }
  return options;
}
function findRadioGroupContainer(radio) {
  const radioGroup = radio.closest("[role='radiogroup']");
  if (radioGroup) return radioGroup;
  const formGroup = radio.closest(".form-group");
  if (formGroup) {
    const groupRadios = Array.from(formGroup.querySelectorAll("input[type='radio']")).filter(groupRadio => groupRadio.name === radio.name);
    if (groupRadios.length > 0) return formGroup;
  }
  const rootNode = radio.getRootNode();
  const sameNameRadios = Array.from(rootNode.querySelectorAll("input[type='radio']")).filter(rootRadio => rootRadio.name === radio.name);
  if (sameNameRadios.length > 0) {
    const firstRadioFormGroup = sameNameRadios[0].closest(".form-group");
    return firstRadioFormGroup || sameNameRadios[0].parentElement || document.body;
  }
  return radio.parentElement || document.body;
}
function getRadioOptions(radioParent, referenceRadio) {
  const radios = radioParent.querySelectorAll("input[type='radio']");
  const options = [];
  radios.forEach(radio => {
    if (radio.name !== referenceRadio.name || radio.form !== referenceRadio.form) return;
    let optionText = "";
    const wrappingLabel = radio.closest("label");
    if (wrappingLabel?.textContent) optionText = cleanLabelText(wrappingLabel.textContent);
    if (!optionText) {
      const forLabel = findLabelByFor(radio);
      if (forLabel?.textContent) optionText = cleanLabelText(forLabel.textContent);
    }
    if (!optionText && radio.nextElementSibling) {
      const nextSibling = radio.nextElementSibling;
      if (nextSibling.tagName === "LABEL" && nextSibling.textContent) optionText = cleanLabelText(nextSibling.textContent);
    }
    if (!optionText) optionText = cleanLabelText(radio.value);
    if (optionText && !options.includes(optionText)) options.push(optionText);
  });
  return options;
}
export async function extractRules() {
  const rules = [];
  const formRoot = findFormRoot();
  if (!formRoot) return rules;
  await resetEduExpSections(formRoot);
  const fieldElements = formRoot.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea");
  const seenCheckboxNames = new Set();
  const seenRadioNames = new Set();
  for (const fieldElement of fieldElements) {
    if (isInsideEduExpItem(fieldElement)) continue;
    if (fieldElement.tagName === "INPUT" && fieldElement.type === "radio") {
      const radioName = fieldElement.name;
      if (radioName && seenRadioNames.has(radioName)) continue;
    }
    if (fieldElement.tagName === "INPUT" && fieldElement.type === "checkbox" && fieldElement.name) {
      const checkboxName = fieldElement.name;
      if (seenCheckboxNames.has(checkboxName)) continue;
      seenCheckboxNames.add(checkboxName);
      const groupCheckboxes = Array.from(formRoot.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="${CSS.escape(checkboxName)}"]`)).filter(checkbox => !isInsideEduExpItem(checkbox));
      if (groupCheckboxes.length > 1) {
        const formGroup = fieldElement.closest(".form-group");
        const groupLabel = formGroup?.querySelector(":scope > label") ?? null;
        const label = groupLabel ? cleanLabelText(groupLabel.textContent ?? "") : checkboxName;
        const isRequired = isFieldRequired(fieldElement, groupLabel);
        const options = groupCheckboxes.map(checkbox => {
          const wrappingLabel = checkbox.closest("label");
          return cleanLabelText(wrappingLabel?.textContent ?? checkbox.value ?? "");
        }).filter(Boolean);
        rules.push({
          label,
          type: FIELD_TYPE.CHECKBOX,
          required: isRequired,
          $input: groupCheckboxes[0],
          $checkboxs: groupCheckboxes,
          options
        });
        continue;
      }
    }
    const rule = await extractRuleFromElement(fieldElement);
    if (rule && (rules.push(rule), fieldElement.tagName === "INPUT" && fieldElement.type === "radio")) {
      const radioName = fieldElement.name;
      if (radioName) seenRadioNames.add(radioName);
    }
  }
  await ensureEduExpSections(formRoot);
  const educationRules = await getEducationRules();
  rules.push(...educationRules);
  const experienceRules = await getExperienceRules();
  rules.push(...experienceRules);
  return rules;
}
function findFormRoot() {
  const form = document.querySelector("form");
  if (form) {
    const formFields = form.querySelectorAll("input, select, textarea");
    if (formFields.length > 0) return form;
  }
  const shadowHosts = Array.from(document.querySelectorAll("*")).filter(element => element.shadowRoot);
  for (const shadowHost of shadowHosts) {
    const shadowRoot = shadowHost.shadowRoot;
    const shadowForm = shadowRoot.querySelector("form");
    if (shadowForm) return shadowForm;
    const shadowFields = shadowRoot.querySelectorAll("input, select, textarea, textarea");
    if (shadowFields.length > 0) return shadowRoot;
  }
  return null;
}
function cleanLabelText(text) {
  return (text || "").replace(/[*:\n]/g, "").replace(/\s+/g, " ").trim();
}
function isCoverLetterText(text) {
  return cleanLabelText(text).toLowerCase().includes("cover letter");
}
function findCoverLetterTextarea(formRoot = findFormRoot()) {
  if (!formRoot) return null;
  const textareas = formRoot.querySelectorAll("textarea");
  for (const textarea of textareas) {
    const labelElement = findLabelElement(textarea);
    if (isCoverLetterText(labelElement?.textContent) || isCoverLetterText(textarea.placeholder) || isCoverLetterText(textarea.getAttribute("aria-label")) || isCoverLetterText(textarea.name) || isCoverLetterText(textarea.id)) return textarea;
  }
  return null;
}
export function getCoverLetterStatus() {
  const coverLetterTextarea = findCoverLetterTextarea();
  if (!coverLetterTextarea) return "";
  const labelElement = findLabelElement(coverLetterTextarea);
  const isRequired = isFieldRequired(coverLetterTextarea, labelElement) || coverLetterTextarea.required || coverLetterTextarea.getAttribute("aria-required") === "true";
  return isRequired ? "required" : "optional";
}
function isSalaryLabel(normalizedLabel) {
  return normalizedLabel === "salary desired" || normalizedLabel === "salary expectations";
}
function getCompensationFieldPart(fieldElement) {
  const formGroup = fieldElement.closest(".form-group");
  if (!formGroup) return null;
  const currencySelect = formGroup.querySelector("select#current_currency, select#expected_currency");
  const frequencySelect = formGroup.querySelector("select#current_frequency, select#expected_frequency");
  const amountInput = formGroup.querySelector('input[type="number"]');
  return currencySelect && frequencySelect && amountInput ? fieldElement === currencySelect ? "Currency" : fieldElement === frequencySelect ? "Frequency" : fieldElement === amountInput ? "Amount" : null : null;
}
async function extractRuleFromElement(fieldElement) {
  let fieldType;
  let description;
  const labelElement = findLabelElement(fieldElement);
  const placeholder = fieldElement.placeholder || fieldElement.getAttribute("placeholder");
  const label = labelElement ? cleanLabelText(labelElement.textContent || "") : cleanLabelText(placeholder);
  if (!label) return null;
  const normalizedLabel = label.toLowerCase();
  if (normalizedLabel === "resume") return null;
  const isSalaryField = isSalaryLabel(normalizedLabel);
  const compensationPart = isSalaryField ? null : getCompensationFieldPart(fieldElement);
  if (isSalaryField && fieldElement.tagName === "SELECT") return null;
  const isRequired = isFieldRequired(fieldElement, labelElement);
  let input = null;
  if (fieldElement.tagName === "INPUT") {
    const inputElement = fieldElement;
    if (inputElement.type === "file") return null;
    fieldType = inputElement.type === "checkbox" ? FIELD_TYPE.CHECKBOX : inputElement.type === "radio" ? FIELD_TYPE.RADIOGROUP : inputElement.classList.contains("datetimefield") ? FIELD_TYPE.DATE : compensationPart === "Amount" ? FIELD_TYPE.NUMBER : FIELD_TYPE.TEXT;
    input = inputElement;
  } else if (fieldElement.tagName === "SELECT") {
    fieldType = FIELD_TYPE.SELECT;
    input = fieldElement;
  } else {
    if (fieldElement.tagName !== "TEXTAREA") return null;
    fieldType = FIELD_TYPE.TEXT;
    input = fieldElement;
  }
  let options = [];
  if (fieldType === FIELD_TYPE.SELECT) options = await getSelectOptions(input);
  let radioParent = null;
  if (fieldType === FIELD_TYPE.RADIOGROUP) {
    options = getRadioOptions(radioParent = findRadioGroupContainer(fieldElement), fieldElement);
    const radioCount = radioParent.querySelectorAll("input[type='radio']").length;
    const radioLogInfo = {
      name: fieldElement.name || "(missing)",
      groupTag: radioParent.tagName,
      radioCount,
      optionCount: options.length
    };
    if (options.length === 0) console.warn("[CareersPage][rules] Radio option extraction failed" /*zh*/, radioLogInfo);else console.debug("[CareersPage][rules] Radio option extraction completed" /*zh*/, radioLogInfo);
  }
  if (fieldType === FIELD_TYPE.DATE) description = "MM/DD/YYYY";
  if (normalizedLabel === cleanLabelText(SOFTWARE_SALES_YEARS_QUESTION).toLowerCase()) description = SOFTWARE_SALES_YEARS_DESCRIPTION;
  if (isSalaryField && fieldType === FIELD_TYPE.TEXT) description = "Return a numeric value only (digits, optional decimal). Currency is US Dollar and period is Monthly; do not include symbols or units.";
  if (compensationPart === "Amount") description = "Return one numeric amount only (digits, optional decimal); do not include currency, frequency, symbols, or a range. Currency and frequency are separate fields.";
  const rule: Record<string, any> = {
    label: compensationPart ? `${label} ${compensationPart}` : label,
    type: fieldType,
    required: isRequired,
    $input: input
  };
  if (fieldType !== FIELD_TYPE.TEXT && fieldType !== FIELD_TYPE.NUMBER && fieldType !== FIELD_TYPE.DATE) rule.options = options;
  if (description) rule.description = description;
  if (fieldType === FIELD_TYPE.RADIOGROUP && radioParent) {
    rule.$label = labelElement;
    rule.$radioParent = radioParent;
  }
  return rule;
}
function isInsideEduExpItem(fieldElement) {
  return !!fieldElement.closest(".education-experience-item");
}
export function detectEduExpType(formGroup) {
  const labelText = formGroup.querySelector(":scope > label")?.textContent?.toLowerCase() || "";
  const buttonTexts = Array.from(formGroup.querySelectorAll("button")).map(button => button.textContent?.trim().toLowerCase() || "");
  if (buttonTexts.some(buttonText => buttonText.includes("add") && buttonText.includes("education"))) return "education";
  if (buttonTexts.some(buttonText => buttonText.includes("add") && buttonText.includes("experience"))) return "experience";
  const firstItem = formGroup.querySelector(".education-experience-item");
  if (firstItem) {
    if (firstItem.querySelector('input[name="school"], .education_started_at, .education_ended_at')) return "education";
    if (firstItem.querySelector('input[name="title"], input[name="employer"], input[name="is_current_employer"], .experience_started_at, .experience_ended_at')) return "experience";
    const itemText = cleanLabelText(firstItem.textContent).toLowerCase();
    if (/\b(school|degree)\b/.test(itemText)) return "education";
    if (/\b(employer|position name)\b/.test(itemText)) return "experience";
  }
  return labelText.includes("education") ? "education" : labelText.includes("experience") ? "experience" : null;
}
function findDeleteButton(item) {
  const buttons = Array.from(item.querySelectorAll("button"));
  return buttons.find(button => {
    const buttonText = button.textContent?.trim().toLowerCase() || "";
    return !!(buttonText.includes("delete") || buttonText.includes("remove") || button.className.toLowerCase().includes("btn-danger")) || !!button.querySelector("i.fa-trash-alt, i.fas.fa-trash-alt");
  }) || null;
}
function findEditButton(item) {
  const buttons = Array.from(item.querySelectorAll("button"));
  return buttons.find(button => {
    const buttonText = button.textContent?.trim().toLowerCase() || "";
    return !!(buttonText === "edit" || buttonText.includes("edit")) || !!button.querySelector("i.fa-edit, i.far.fa-edit");
  }) || null;
}
function findAddButton(formGroup, sectionType) {
  return Array.from(formGroup.querySelectorAll("button")).find(button => {
    const buttonText = button.textContent?.trim().toLowerCase() || "";
    return buttonText.includes("add") && buttonText.includes(sectionType);
  }) || null;
}
function hasEditableFields(item) {
  return !!item.querySelector("input, select, textarea");
}
export async function clearEduExpSectionFields(section) {
  const fields = section.querySelectorAll("input, select, textarea");
  for (const field of fields) {
    if (field instanceof HTMLInputElement) {
      if (field.type === "checkbox" || field.type === "radio") {
        if (field.checked) {
          field.checked = false;
          field.dispatchEvent(new Event("change", {
            bubbles: true
          }));
        }
        continue;
      }
      if (field.type === "file") continue;
      field.value = "";
      field.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      field.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      continue;
    }
    if (field instanceof HTMLSelectElement) {
      field.selectedIndex = 0;
      field.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      continue;
    }
    field.value = "";
    field.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    field.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  }
}
async function resetEduExpSections(formRoot) {
  const formGroups = formRoot.querySelectorAll(".form-group");
  for (const formGroup of formGroups) {
    const sectionType = detectEduExpType(formGroup);
    if (!sectionType) continue;
    let items = Array.from(formGroup.querySelectorAll(".education-experience-item"));
    if (items.length === 0) continue;
    for (let i = items.length - 1; i >= 1; i--) {
      const deleteButton = findDeleteButton(items[i]);
      if (deleteButton) {
        deleteButton.click();
        await delay(250);
      }
    }
    let firstItem = (items = Array.from(formGroup.querySelectorAll(".education-experience-item")))[0];
    if (firstItem) {
      if (!hasEditableFields(firstItem)) {
        const editButton = findEditButton(firstItem);
        if (editButton) {
          editButton.click();
          await delay(400);
        }
      }
      if (firstItem = (items = Array.from(formGroup.querySelectorAll(".education-experience-item")))[0]) {
        if (!hasEditableFields(firstItem)) {
          const addButton = findAddButton(formGroup, sectionType);
          if (addButton) {
            addButton.click();
            await delay(500);
          }
          items = Array.from(formGroup.querySelectorAll(".education-experience-item"));
          const editableItem = items.find(item => hasEditableFields(item));
          if (editableItem) await clearEduExpSectionFields(editableItem);
          continue;
        }
        await clearEduExpSectionFields(firstItem);
      }
    }
  }
}
async function ensureEduExpItem(formGroup, sectionType) {
  if (formGroup.querySelector(".education-experience-item")) return;
  const addButton = Array.from(formGroup.querySelectorAll("button")).find(button => {
    const buttonText = button.textContent?.trim().toLowerCase() || "";
    return buttonText.includes("add") && buttonText.includes(sectionType);
  });
  if (addButton) {
    addButton.click();
    await delay(500);
  }
}
async function ensureEduExpSections(formRoot) {
  const formGroups = formRoot.querySelectorAll(".form-group");
  for (const formGroup of formGroups) if (detectEduExpType(formGroup) === "experience") await ensureEduExpItem(formGroup, "experience");
  for (const formGroup of formGroups) if (detectEduExpType(formGroup) === "education") await ensureEduExpItem(formGroup, "education");
}
async function extractSectionItemRules(item, extractOptions: Record<string, any> = {}) {
  const rules = [];
  const fieldElements = item.querySelectorAll("input, select, textarea");
  for (const fieldElement of fieldElements) {
    const frequencyLabel = extractOptions.enableExperienceFrequencyFallback ? getFrequencyPlaceholderLabel(fieldElement) : null;
    let rule = await extractRuleFromElement(fieldElement);
    if (!rule && extractOptions.enableExperienceFrequencyFallback) rule = await extractFrequencySelectRule(fieldElement);
    if (!rule) continue;
    const placeholder = fieldElement.placeholder || fieldElement.getAttribute("placeholder");
    const placeholderLabel = cleanLabelText(placeholder);
    if (placeholderLabel) rule.label = placeholderLabel;else if (frequencyLabel && rule.type === FIELD_TYPE.SELECT) rule.label = frequencyLabel;
    rules.push(rule);
  }
  return rules;
}
function getFrequencyPlaceholderLabel(element) {
  if (element.tagName !== "SELECT") return null;
  const select = element;
  const firstOption = select.options[0];
  if (!firstOption) return null;
  const firstOptionText = cleanLabelText(firstOption.textContent || "");
  return firstOptionText.toLowerCase() !== "select frequency" || firstOption.value !== "" ? null : firstOptionText;
}
async function extractFrequencySelectRule(element) {
  if (element.tagName !== "SELECT") return null;
  const select = element;
  const frequencyLabel = getFrequencyPlaceholderLabel(select);
  if (!frequencyLabel) return null;
  const label = frequencyLabel;
  const isRequired = isFieldRequired(select, findLabelElement(select));
  const options = await getSelectOptions(select);
  return {
    label,
    type: FIELD_TYPE.SELECT,
    required: isRequired,
    $input: select,
    options
  };
}
function getEduExpItems(sectionType) {
  const items = [];
  const formGroups = document.querySelectorAll(".form-group");
  for (const formGroup of formGroups) if (detectEduExpType(formGroup) === sectionType) {
    const groupItems = formGroup.querySelectorAll(".education-experience-item");
    groupItems.forEach(item => items.push(item));
  }
  return items;
}
export async function getEducationRules() {
  const rules = [];
  const educationItems = getEduExpItems("education");
  for (const item of educationItems) {
    const formGroup = item.closest(".form-group");
    const groupLabel = formGroup?.querySelector(":scope > label");
    const isRequired = isFieldRequired(item, groupLabel);
    const childRules = await extractSectionItemRules(item);
    const childOptions = childRules.map(childRule => ({
      label: childRule.label,
      type: childRule.type,
      ...(childRule.options ? {
        options: childRule.options
      } : {})
    }));
    rules.push({
      label: "Education",
      type: FIELD_TYPE.EDUCATION,
      required: isRequired,
      children: childRules,
      options: childOptions
    });
  }
  return rules;
}
export async function getExperienceRules() {
  const rules = [];
  const experienceItems = getEduExpItems("experience");
  for (const item of experienceItems) {
    const formGroup = item.closest(".form-group");
    const groupLabel = formGroup?.querySelector(":scope > label");
    const isRequired = isFieldRequired(item, groupLabel);
    const childRules = await extractSectionItemRules(item, {
      enableExperienceFrequencyFallback: true
    });
    const childOptions = childRules.map(childRule => ({
      label: childRule.label,
      type: childRule.type,
      ...(childRule.options ? {
        options: childRule.options
      } : {})
    }));
    rules.push({
      label: "Experience",
      type: FIELD_TYPE.EMPLOYMENT,
      required: isRequired,
      children: childRules,
      options: childOptions
    });
  }
  return rules;
}
function isFieldRequired(element, labelElement) {
  if (labelElement) {
    const spans = labelElement.querySelectorAll("span");
    for (const span of spans) if (/^(?:\*|required)$/i.test(span.textContent?.trim() || "")) return true;
  }
  return !!(element.hasAttribute("required") || element.getAttribute("aria-required") === "true" || /^required$|\(\s*required\s*\)\s*[:*]*$/i.test(labelElement?.textContent?.trim() || ""));
}
function findLabelByFor(element) {
  const elementId = element.id;
  if (!elementId) return null;
  const rootNode = element.getRootNode();
  if ("querySelector" in rootNode) {
    const rootLabel = rootNode.querySelector(`label[for="${elementId}"]`);
    if (rootLabel) return rootLabel;
  }
  const documentLabel = document.querySelector(`label[for="${elementId}"]`);
  return documentLabel || null;
}
function findLabelElement(element) {
  const forLabel = findLabelByFor(element);
  if (forLabel) return forLabel;
  let previousSibling = element.previousElementSibling;
  while (previousSibling) {
    if (previousSibling.tagName === "LABEL") return previousSibling;
    previousSibling = previousSibling.previousElementSibling;
  }
  if (element.tagName === "INPUT" && element.type === "checkbox") {
    let nextSibling = element.nextElementSibling;
    while (nextSibling) {
      if ((nextSibling.tagName === "SPAN" || nextSibling.tagName === "LABEL") && nextSibling.textContent?.trim()) return nextSibling;
      nextSibling = nextSibling.nextElementSibling;
    }
    const parent = element.parentElement;
    if (parent && parent.textContent?.trim()) return parent;
  }
  const formGroup = element.closest(".form-group");
  if (formGroup) {
    const column = element.closest("[class*='col-']");
    if (column) {
      const columnLabel = column.querySelector("label");
      if (columnLabel) return columnLabel;
    }
    const groupLabel = formGroup.querySelector("label");
    if (groupLabel) return groupLabel;
  }
  let ancestor = element.parentElement;
  while (ancestor) {
    let ancestorSibling = ancestor.previousElementSibling;
    while (ancestorSibling) {
      const siblingLabel = ancestorSibling.querySelector("label");
      if (siblingLabel?.textContent?.trim()) return siblingLabel;
      ancestorSibling = ancestorSibling.previousElementSibling;
    }
    ancestor = ancestor.parentElement;
  }
  return null;
}
export async function getFormSnapshot() {
  const snapshot = {};
  const formRoot = findFormRoot() ?? document;
  const fieldElements = formRoot.querySelectorAll<any>("input, select, textarea");
  for (const fieldElement of fieldElements) {
    const labelElement = findLabelElement(fieldElement);
    const placeholder = fieldElement.placeholder || fieldElement.getAttribute("placeholder");
    const label = labelElement ? cleanLabelText(labelElement.textContent || "") : cleanLabelText(placeholder);
    if (!label) continue;
    const normalizedLabel = label.toLowerCase();
    const compensationPart = isSalaryLabel(normalizedLabel) ? null : getCompensationFieldPart(fieldElement);
    let value = "";
    if (fieldElement.tagName === "INPUT") {
      const input = fieldElement as HTMLInputElement;
      if (input.type === "checkbox") value = input.checked ? "Yes" : "No";else if (input.type === "radio") {
        const checkedRadio = document.querySelector<HTMLInputElement>(`input[type="radio"][name="${input.name}"]:checked`);
        value = checkedRadio?.value || "";
      } else value = input.value || "";
    } else if (fieldElement.tagName === "SELECT") {
      const select = fieldElement as HTMLSelectElement;
      value = select.options[select.selectedIndex]?.textContent?.trim() || "";
    } else if (fieldElement.tagName === "TEXTAREA") {
      const textarea = fieldElement as HTMLTextAreaElement;
      value = textarea.value || "";
    }
    if (isSalaryLabel(normalizedLabel)) {
      const elementId = fieldElement.id || "";
      const salaryLabel = label;
      if (elementId === "expected_currency") snapshot[`${salaryLabel} Currency`] = value;else if (elementId === "expected_frequency") snapshot[`${salaryLabel} Frequency`] = value;else if (fieldElement.tagName === "INPUT") {
        const salaryInput = fieldElement as HTMLInputElement;
        if (NON_AMOUNT_INPUT_TYPES.has(salaryInput.type)) snapshot[label] = value;else snapshot[`${salaryLabel} Amount`] = value;
      } else snapshot[label] = value;
      continue;
    }
    snapshot[compensationPart ? `${label} ${compensationPart}` : label] = value;
  }
  return snapshot;
}
function cleanSummaryKey(text) {
  return cleanLabelText((text || "").replace(/:\s*$/, ""));
}
function getSummaryItemSnapshot(item) {
  const snapshot = {};
  const rows = item.querySelectorAll(".row");
  for (const row of rows) {
    const columns = row.querySelectorAll(":scope > div");
    if (columns.length < 2) continue;
    const keyHeading = columns[0].querySelector("h6");
    const valueHeading = columns[1].querySelector("h6");
    if (!keyHeading || !valueHeading) continue;
    const keyText = keyHeading.textContent || "";
    if (!keyText.includes(":")) continue;
    const key = cleanSummaryKey(keyText);
    const value = (valueHeading.textContent || "").trim();
    if (!(!key || !value || Object.prototype.hasOwnProperty.call(snapshot, key))) snapshot[key] = value;
  }
  return snapshot;
}
function getEditableItemSnapshot(item) {
  const snapshot = {};
  const fields = item.querySelectorAll("input, select, textarea");
  for (const field of fields) {
    let label = "";
    const placeholder = field.placeholder || field.getAttribute("placeholder");
    const fieldName = field.getAttribute("name");
    if (placeholder) label = cleanLabelText(placeholder);else if (fieldName) label = cleanLabelText(fieldName.replace(/_/g, " "));
    if (!label) continue;
    let value = "";
    if (field instanceof HTMLInputElement) {
      if (field.type === "checkbox") value = field.checked ? "Yes" : "No";else if (field.type === "radio") {
        if (!field.checked) continue;
        value = field.value || "Yes";
      } else value = field.value || "";
    } else value = field instanceof HTMLSelectElement ? field.options[field.selectedIndex]?.textContent?.trim() || "" : field.value || "";
    snapshot[label] = value;
  }
  return snapshot;
}
function getSectionItems(sectionType) {
  const formGroups = document.querySelectorAll(".form-group");
  const items = [];
  for (const formGroup of formGroups) if (detectEduExpType(formGroup) === sectionType) formGroup.querySelectorAll(".education-experience-item").forEach(item => {
    items.push(item);
  });
  return items;
}
function getSectionSnapshot(sectionType) {
  const items = getSectionItems(sectionType);
  const snapshots = [];
  for (const item of items) {
    const itemSnapshot = hasEditableFields(item) ? getEditableItemSnapshot(item) : getSummaryItemSnapshot(item);
    if (Object.keys(itemSnapshot).length > 0) snapshots.push(itemSnapshot);
  }
  return snapshots;
}
export function getEducationSnapshot() {
  return getSectionSnapshot("education");
}
export function getEmploymentSnapshot() {
  return getSectionSnapshot("experience");
}
export function getEduAndEmploymentSnapshot() {
  const educationSnapshot = getEducationSnapshot();
  const employmentSnapshot = getEmploymentSnapshot();
  return educationSnapshot.length === 0 && employmentSnapshot.length === 0 ? null : {
    education: educationSnapshot,
    employment: employmentSnapshot
  };
}
