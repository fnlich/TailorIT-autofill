import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { SKIPPED_TYPES } from "../../constants/sites/apple";
export async function getRules(isRetry = false) {
  const rules = [];
  const eduRules = await getEduRules();
  rules.push(...eduRules);
  const expRules = await getExpRules();
  rules.push(...expRules);
  let formContainer = document.getElementById("apply-profileInformation-form");
  return (formContainer || (formContainer = document.querySelector("main") || document.body), formContainer && rules.push(...collectFieldRules(formContainer)), rules.length !== 0 || isRetry) ? rules : (await delay(1500), await getRules(true));
}
export async function getDisabilityModalRules() {
  const disabilityModal = document.getElementById("selfdisclosure-disabilitymodal-modal");
  if (!disabilityModal) return [];
  const rules = [];
  const disabilityForm = disabilityModal.querySelector("#disabilityform");
  if (!disabilityForm) return rules;
  const nameInput = disabilityForm.querySelector('input[name="disabilityAckName"]:not([disabled])');
  if (nameInput) {
    const nameLabel = disabilityForm.querySelector('label[for="disabilityAckName"]');
    rules.push({
      type: FIELD_TYPE.TEXT,
      label: "Name",
      required: true,
      $input: nameInput,
      $label: nameLabel || nameInput
    });
  }
  const optionsContainer = disabilityForm.querySelector("#disability_options");
  if (optionsContainer) {
    const radios = Array.from(optionsContainer.querySelectorAll('input[type="radio"][name="disabilityStatusCd"]'));
    const optionLabels = radios.map(radio => {
      const radioLabel = optionsContainer.querySelector(`label[for="${radio.id}"]`);
      return radioLabel?.textContent?.trim() || "";
    }).filter(Boolean);
    if (radios.length > 0) rules.push({
      type: FIELD_TYPE.CHECKBOX,
      label: "Disability Status",
      required: true,
      $checkboxs: radios,
      $label: optionsContainer,
      options: optionLabels
    });
  }
  return rules;
}
function collectFieldRules(container, processedElements = new Set()) {
  const rules = [];
  const educationSection = document.getElementById("parsedmodal-review-education-title");
  const employmentSection = document.getElementById("parsedmodal-review-employments-title");
  const isInOtherSection = element => !!(educationSection && educationSection.contains(element) && !educationSection.contains(container) && educationSection !== container || employmentSection && employmentSection.contains(element) && !employmentSection.contains(container) && employmentSection !== container);
  const selects = container.querySelectorAll("select");
  selects.forEach(select => {
    if (processedElements.has(select) || isInOtherSection(select)) return;
    const selectLabel = getFieldLabel(select);
    if (selectLabel) {
      rules.push({
        type: FIELD_TYPE.SELECT,
        label: selectLabel,
        $input: select,
        $label: select.parentElement,
        required: isFieldRequired(select),
        options: Array.from(select.options).map(option => option.text).filter(optionText => optionText && !optionText.includes("Month") && !optionText.includes("Year") && !optionText.includes("Country/Region"))
      });
      processedElements.add(select);
    }
  });
  const dropdowns = container.querySelectorAll(".form-dropdown");
  dropdowns.forEach(dropdown => {
    if (processedElements.has(dropdown) || isInOtherSection(dropdown) || dropdown.querySelector("select")) return;
    const dropdownLabel = dropdown.querySelector(".form-dropdown-label");
    if (!dropdownLabel) return;
    const optionInputs = dropdown.querySelectorAll("ul li input");
    if (optionInputs.length !== 0) {
      rules.push({
        type: FIELD_TYPE.SELECT,
        label: cleanLabelText(dropdownLabel.textContent || ""),
        $input: dropdown,
        $label: dropdownLabel,
        required: isFieldRequired(dropdown),
        options: Array.from(optionInputs).map(optionInput => optionInput.value)
      });
      processedElements.add(dropdown);
    }
  });
  const textInputs = container.querySelectorAll('input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]):not([type="file"]), textarea');
  textInputs.forEach(input => {
    if (processedElements.has(input) || isInOtherSection(input)) return;
    let inputLabel = getFieldLabel(input);
    if (input.id === "apply-skills-typeahead-suggestion-textbox") inputLabel = "Skills";
    if (!inputLabel) return;
    const isListbox = input.getAttribute("aria-haspopup") === "listbox";
    rules.push({
      type: isListbox ? FIELD_TYPE.LISTBOX : FIELD_TYPE.TEXT,
      label: inputLabel,
      $input: input,
      $label: input.parentElement,
      required: isFieldRequired(input)
    });
    processedElements.add(input);
  });
  const fieldsets = container.querySelectorAll("fieldset");
  fieldsets.forEach(fieldset => {
    if (isInOtherSection(fieldset)) return;
    const radios = fieldset.querySelectorAll('input[type="radio"]');
    if (radios.length === 0) return;
    const legend = fieldset.querySelector("legend");
    const legendText = legend ? legend.textContent?.trim() : "";
    if (legendText) {
      rules.push({
        type: FIELD_TYPE.CHECKBOX,
        label: legendText,
        $checkboxs: Array.from(radios),
        $label: legend,
        required: isFieldRequired(radios[0]),
        options: Array.from(radios).map(radio => {
          const radioId = radio.id;
          const radioLabel = fieldset.querySelector(`label[for="${radioId}"]`);
          return radioLabel && radioLabel.textContent?.trim() || "";
        }).filter(Boolean)
      });
      radios.forEach(radioInput => processedElements.add(radioInput));
    }
  });
  return rules;
}
function getFieldLabel(element) {
  const labelledBy = element.getAttribute("aria-labelledby");
  if (labelledBy) {
    const labelledByElement = document.getElementById(labelledBy);
    if (labelledByElement) return cleanLabelText(labelledByElement.textContent || "");
  }
  if (element.parentElement?.classList.contains("form-textbox") || element.parentElement?.classList.contains("form-dropdown")) {
    const wrapperLabel = element.parentElement.querySelector(".form-textbox-label, .form-dropdown-label");
    if (wrapperLabel) return cleanLabelText(wrapperLabel.textContent || "");
  }
  const typeaheadContainer = element.closest(".typeahead-container");
  if (typeaheadContainer) {
    const typeaheadLabel = typeaheadContainer.querySelector(".form-textbox-label");
    if (typeaheadLabel) return cleanLabelText(typeaheadLabel.textContent || "");
  }
  const placeholder = element.getAttribute("placeholder");
  if (placeholder) return cleanLabelText(placeholder);
  if (element.id) {
    const escapedId = escapeAttributeValue(element.id);
    const forLabel = document.querySelector(`label[for="${escapedId}"]`);
    if (forLabel) return cleanLabelText(forLabel.textContent || "");
  }
  return "";
}
function escapeAttributeValue(value) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
function cleanLabelText(text) {
  return text.replace(/\(optional\)/gi, "").replace(/\*/g, "").trim();
}
function isFieldRequired(element) {
  return !!element.hasAttribute("required") || element.getAttribute("aria-required") === "true";
}
export async function getEduRules() {
  const rules = [];
  const educationSection = document.getElementById("parsedmodal-review-education-title");
  if (!educationSection) return rules;
  const eduForms = educationSection.querySelectorAll('[id^="parsedmodal-edu-form-"]');
  eduForms.forEach(eduForm => {
    const children = collectFieldRules(eduForm);
    if (children.length > 0) rules.push({
      type: FIELD_TYPE.EDUCATION,
      label: "Education",
      required: true,
      children,
      options: children.map(child => ({
        type: child.type,
        label: child.label,
        options: child.options
      }))
    });
  });
  return rules;
}
export async function getExpRules() {
  const rules = [];
  const employmentSection = document.getElementById("parsedmodal-review-employments-title");
  if (!employmentSection) return rules;
  const employmentGroup = employmentSection.querySelector('[role="group"][aria-label="Edit Employment Summary"]');
  if (employmentGroup) {
    const fieldsets = employmentGroup.querySelectorAll("fieldset");
    fieldsets.forEach(fieldset => {
      const legend = fieldset.querySelector("legend");
      if (legend && legend.textContent?.includes("Edit Employment")) {
        const fieldRules = collectFieldRules(fieldset);
        const children = mergeDateRules(fieldRules, fieldset);
        if (children.length > 0) rules.push({
          type: FIELD_TYPE.EMPLOYMENT,
          label: "Employment",
          required: true,
          children,
          options: children.map(child => ({
            type: child.type,
            label: child.label,
            options: child.options
          }))
        });
      }
    });
  }
  return rules;
}
function mergeDateRules(rules, container) {
  const mergedRules = [];
  const consumedIndexes = new Set();
  const indexedRules = rules.map((rule, index) => ({
    rule,
    index,
    element: rule.$input
  }));
  const getEntriesInFieldset = legendText => {
    const fieldsets = Array.from(container.querySelectorAll("fieldset"));
    const matchedFieldset = fieldsets.find(fieldset => fieldset.querySelector("legend")?.textContent?.trim() === legendText);
    return matchedFieldset ? indexedRules.filter(entry => matchedFieldset.contains(entry.element)) : [];
  };
  const startDateEntries = getEntriesInFieldset("Start Date");
  const endDateEntries = getEntriesInFieldset("End Date");
  if (startDateEntries.length >= 2) {
    const startMonth = startDateEntries.find(entry => entry.rule.label === "Month");
    const startYear = startDateEntries.find(entry => entry.rule.label === "Year");
    if (startMonth && startYear) {
      mergedRules.push({
        type: FIELD_TYPE.DATE,
        label: "Start Date",
        required: startMonth.rule.required,
        $input: startMonth.element,
        description: "MM/YYYY"
      });
      consumedIndexes.add(startMonth.index);
      consumedIndexes.add(startYear.index);
    }
  }
  if (endDateEntries.length >= 2) {
    const endMonth = endDateEntries.find(entry => entry.rule.label === "Month");
    const endYear = endDateEntries.find(entry => entry.rule.label === "Year");
    if (endMonth && endYear) {
      mergedRules.push({
        type: FIELD_TYPE.DATE,
        label: "End Date",
        required: endMonth.rule.required,
        $input: endMonth.element,
        description: "MM/YYYY"
      });
      consumedIndexes.add(endMonth.index);
      consumedIndexes.add(endYear.index);
    }
  }
  rules.forEach((rule, index) => {
    if (!consumedIndexes.has(index)) mergedRules.push(rule);
  });
  return mergedRules;
}
export function getSubmitButtonText() {
  const continueButton = document.getElementById("apply-step-continue-button");
  return continueButton && continueButton.textContent?.trim() || "";
}
function normalizeSnapshotLabel(text) {
  return cleanLabelText(text).replace(/:\s*$/, "");
}
function getApplicationRegion() {
  return document.querySelector("main");
}
function getChoiceLabel(input) {
  const labelledBy = input.getAttribute("aria-labelledby");
  if (labelledBy) {
    const labelledByElement = document.getElementById(labelledBy);
    const labelledByText = cleanLabelText(labelledByElement?.textContent || "");
    if (labelledByText) return labelledByText;
  }
  if (input.id) {
    const escapedId = escapeAttributeValue(input.id);
    const forLabel = document.querySelector(`label[for="${escapedId}"]`);
    const forLabelText = cleanLabelText(forLabel?.textContent || "");
    if (forLabelText) return forLabelText;
  }
  const ariaLabel = cleanLabelText(input.getAttribute("aria-label") || "");
  return ariaLabel || input.value || "";
}
function getChoiceGroup(input) {
  const fieldset = input.closest("fieldset");
  return fieldset || input.closest('[role="group"]');
}
function getGroupLabel(group) {
  const legend = group.querySelector("legend");
  const legendText = normalizeSnapshotLabel(legend?.textContent || "");
  if (legendText) return legendText;
  const labelledBy = group.getAttribute("aria-labelledby");
  if (labelledBy) {
    const labelledByElement = document.getElementById(labelledBy);
    const labelledByText = normalizeSnapshotLabel(labelledByElement?.textContent || "");
    if (labelledByText) return labelledByText;
  }
  return normalizeSnapshotLabel(group.getAttribute("aria-label") || "");
}
function collectDropdownSnapshot(snapshot, container) {
  const dropdowns = container.querySelectorAll(".form-dropdown");
  dropdowns.forEach(dropdown => {
    const dropdownLabel = dropdown.querySelector(".form-dropdown-label");
    const dropdownTitle = dropdown.querySelector(".form-dropdown-title");
    const label = normalizeSnapshotLabel(dropdownLabel?.textContent || "");
    const selectedText = cleanLabelText(dropdownTitle?.textContent || "");
    if (label && dropdownTitle) snapshot[label] = selectedText;
  });
}
function collectDisabilitySnapshot(snapshot, container) {
  const headings = Array.from(container.querySelectorAll("h1, h2, h3, h4"));
  const disabilityHeading = headings.find(heading => normalizeSnapshotLabel(heading.textContent || "") === "Disability Status");
  if (!disabilityHeading?.parentElement) return;
  const paragraphs = Array.from(disabilityHeading.parentElement.querySelectorAll("p"));
  const statusParagraph = paragraphs.find(paragraph => {
    const paragraphText = cleanLabelText(paragraph.textContent || "");
    return !!paragraphText && !paragraphText.toLowerCase().startsWith("completed:");
  });
  const statusText = cleanLabelText(statusParagraph?.textContent || "");
  if (statusText) snapshot["Disability Status"] = statusText;
}
export function getFormSnapshot() {
  const snapshot = {};
  const applicationRegion = getApplicationRegion();
  if (!applicationRegion) {
    console.warn("[Apple][Snapshot] skipped: application region is missing");
    return snapshot;
  }
  collectDropdownSnapshot(snapshot, applicationRegion);
  collectDisabilitySnapshot(snapshot, applicationRegion);
  const seenGroups = new Set();
  const controls = applicationRegion.querySelectorAll("input, select, textarea");
  controls.forEach(control => {
    const input = control as HTMLInputElement;
    if (SKIPPED_TYPES.includes(input.type)) return;
    const dropdown = input.closest(".form-dropdown");
    if (dropdown && dropdown.querySelector(".form-dropdown-title")) return;
    if (input.type === "checkbox" || input.type === "radio") {
      const choiceInput = input as HTMLInputElement;
      const choiceGroup = getChoiceGroup(choiceInput);
      if (choiceGroup) {
        if (seenGroups.has(choiceGroup)) return;
        seenGroups.add(choiceGroup);
        const groupLabel = getGroupLabel(choiceGroup);
        if (!groupLabel) return;
        const groupInputs = Array.from(choiceGroup.querySelectorAll('input[type="radio"], input[type="checkbox"]'));
        const checkedLabels = groupInputs.filter(groupInput => groupInput.checked).map(getChoiceLabel).filter(Boolean);
        snapshot[groupLabel] = checkedLabels.join(", ");
        return;
      }
      if (!choiceInput.checked) return;
      const choiceLabel = getFieldLabel(choiceInput);
      if (!choiceLabel) return;
      snapshot[normalizeSnapshotLabel(choiceLabel)] = getChoiceLabel(choiceInput);
      return;
    }
    const label = normalizeSnapshotLabel(getFieldLabel(input));
    if (label) snapshot[label] = input.value || "";
  });
  return snapshot;
}
