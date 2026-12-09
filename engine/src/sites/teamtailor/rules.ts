import { readTeamtailorLocationValue } from "./location";
import { FIELD_TYPE } from "../../constants/core-enums";
import { waitForCondition } from "../../fill/methods/observer";
import { getOrderedNodesSafe } from "../../core/xpath";
import { getSelectedTeamtailorPhoneCountryLabel, getTeamtailorPhoneCountryOptions } from "./phone-country-code";
import { TEAMTAILOR_APPLICATION_FORM_SELECTOR, TEAMTAILOR_COVER_LETTER_TEXTAREA_SELECTOR, CONSENT_CHECKBOX_SELECTOR } from "../../constants/sites/teamtailor";
export { TEAMTAILOR_APPLICATION_FORM_SELECTOR };
export { TEAMTAILOR_COVER_LETTER_TEXTAREA_SELECTOR };
export function getRequiredConsentRules() {
  const formRoot = getApplicationForm() || document;
  return Array.from(formRoot.querySelectorAll<HTMLInputElement>(CONSENT_CHECKBOX_SELECTOR)).flatMap(checkbox => {
    const checkboxLabel = checkbox.labels?.[0];
    return !checkboxLabel || checkbox.matches(":disabled") || !(checkbox.required || checkbox.getAttribute("aria-required") === "true" || isRequiredLabel(checkboxLabel)) ? [] : [{
      label: checkbox.name === "candidate[consent_given]" ? "Application consent" : "Future opportunities consent",
      type: FIELD_TYPE.CHECKBOX,
      required: true,
      options: [],
      $input: checkbox,
      $label: checkboxLabel,
      $checkboxs: [checkbox]
    }];
  });
}
function getApplicationForm() {
  return document.querySelector(TEAMTAILOR_APPLICATION_FORM_SELECTOR);
}
function isApplicationFormReady() {
  const applicationForm = getApplicationForm();
  return !applicationForm || !!applicationForm.querySelector(`[data-controller*="forms--inputs"], .z-phone-input-flag, ${TEAMTAILOR_COVER_LETTER_TEXTAREA_SELECTOR}`);
}
export async function waitForApplicationFormReady() {
  const applicationForm = getApplicationForm();
  if (!(!applicationForm || isApplicationFormReady())) {
    applicationForm.scrollIntoView({
      block: "center",
      inline: "nearest"
    });
    await waitForCondition(() => isApplicationFormReady(), {
      timeout: 8000,
      interval: 100,
      observeTarget: applicationForm
    });
  }
}
export async function extractRules() {
  await waitForApplicationFormReady();
  const rules = [];
  const fieldContainers = getOrderedNodesSafe('//div[contains(@class,"z-phone-input-flag") or contains(@data-controller,"forms--inputs") or (input[@data-controller="phone-input"] and not(ancestor::div[contains(@class,"z-phone-input-flag")]))]');
  for (const container of fieldContainers) {
    const rule = await extractFieldRule(container);
    if (rule) if (Array.isArray(rule)) rules.push(...rule);else rules.push(rule);
  }
  return rules;
}
export function getCoverLetterStatus() {
  const coverLetterTextarea = document.querySelector(TEAMTAILOR_COVER_LETTER_TEXTAREA_SELECTOR);
  if (!coverLetterTextarea) return "";
  const textInputWrapper = coverLetterTextarea.closest('[data-controller*="forms--inputs--text"]');
  if (!textInputWrapper) return "";
  const coverLetterLabel = findFieldLabel(textInputWrapper);
  return coverLetterLabel ? isRequiredLabel(coverLetterLabel) ? "required" : "optional" : "";
}
async function extractFieldRule(container) {
  const labelElement = findFieldLabel(container);
  if (!labelElement) return null;
  const labelText = labelElement.textContent?.trim().split("*")[0];
  if (!labelText) return null;
  const isPhoneField = container.classList.contains("z-phone-input-flag") || !!container.querySelector('input[data-controller="phone-input"]');
  if (isPhoneField) {
    const phoneInput = container.querySelector('input[data-controller="phone-input"]');
    if (!phoneInput) return null;
    const isPhoneRequired = isRequiredLabel(labelElement);
    const countryButton = findPhoneCountryButton(container, phoneInput);
    const phoneRule = {
      label: labelText || "Phone",
      type: FIELD_TYPE.TEXT,
      required: isPhoneRequired,
      $input: phoneInput,
      $label: labelElement
    };
    return countryButton ? [{
      label: "Phone Country Code",
      type: FIELD_TYPE.SELECT,
      required: isPhoneRequired,
      options: getPhoneCountryOptions(countryButton),
      $input: countryButton,
      $label: labelElement
    }, phoneRule] : phoneRule;
  }
  const controllerName = container.getAttribute("data-controller") || "";
  let inputKind = "";
  const inputKindMatch = controllerName.match(/forms--inputs--(\w+)/);
  if (inputKindMatch) inputKind = inputKindMatch[1];
  let fieldType = null;
  switch (inputKind) {
    case "range":
      {
        const rangeInput = container.querySelector('input[type="range"]');
        if (!rangeInput || rangeInput.disabled) return null;
        const stepHint = rangeInput.step === "any" ? "" : `, in increments of ${rangeInput.step || "1"}`;
        const unitHint = rangeInput.dataset.unit ? `. Unit: ${rangeInput.dataset.unit}` : "";
        return {
          label: labelText.trim(),
          type: FIELD_TYPE.TEXT,
          required: rangeInput.required || isRequiredLabel(labelElement),
          description: `Enter a number from ${rangeInput.min || "0"} to ${rangeInput.max || "100"}${stepHint}${unitHint}. Leave blank if the answer cannot be represented exactly.`,
          $input: rangeInput,
          $label: labelElement
        };
      }
    case "location":
      {
        const locationInput = container.querySelector('[data-forms--inputs--location-target="input"]');
        if (!locationInput) return null;
        return {
          label: labelText,
          type: FIELD_TYPE.TEXT,
          required: isRequiredLabel(labelElement),
          $input: locationInput,
          $label: labelElement
        };
      }
    case "text":
      fieldType = FIELD_TYPE.TEXT;
      break;
    case "boolean":
      fieldType = FIELD_TYPE.RADIOGROUP;
      break;
    case "choice":
      fieldType = container.querySelector("button") ? FIELD_TYPE.SELECT : container.querySelector('input[type="radio"]') ? FIELD_TYPE.RADIOGROUP : FIELD_TYPE.CHECKBOX;
      break;
    case "upload":
      return null;
  }
  if (!fieldType) return null;
  let input = null;
  if (fieldType === FIELD_TYPE.TEXT) input = container.querySelector('input[type="text"], input[type="email"], input[type="tel"], input[type="number"],input[type="date"],textarea');else if (fieldType === FIELD_TYPE.RADIOGROUP) input = container.querySelector('input[type="radio"]');else if (fieldType === FIELD_TYPE.CHECKBOX) input = container.querySelector('input[type="checkbox"]');else if (fieldType === FIELD_TYPE.SELECT) input = container.querySelector('button[role="button"]');
  if (!input || fieldType === FIELD_TYPE.CHECKBOX && input.matches(CONSENT_CHECKBOX_SELECTOR)) return null;
  const isRequired = isRequiredLabel(labelElement);
  let options = [];
  if (fieldType === FIELD_TYPE.SELECT) options = await getSelectOptions(input);else if (fieldType === FIELD_TYPE.RADIOGROUP) {
    const radios = getRadioInputs(container);
    options = getRadioOptionLabels(radios);
  } else if (fieldType === FIELD_TYPE.CHECKBOX) {
    const checkboxes = container.querySelectorAll('input[type="checkbox"]');
    if (checkboxes.length >= 1) options = Array.from(checkboxes).map(checkbox => {
      const checkboxLabel = findNextLabel(checkbox);
      return checkboxLabel?.textContent?.trim() || checkbox.value || "";
    }).filter(optionLabel => optionLabel);
  }
  return {
    label: labelText,
    type: fieldType,
    required: isRequired,
    options,
    $input: input,
    $radioParent: container
  };
}
function findPhoneCountryButton(container, phoneInput) {
  const phoneInputPrefix = phoneInput?.previousElementSibling;
  const prefixButton = phoneInputPrefix?.querySelector("button");
  return prefixButton || container.querySelector("button");
}
function getSelectedPhoneCountryLabel(countryButton) {
  return countryButton ? getSelectedTeamtailorPhoneCountryLabel(countryButton) : "";
}
function getPhoneCountryOptions(countryButton) {
  return getTeamtailorPhoneCountryOptions(countryButton.nextElementSibling);
}
export const getTeamtailorRuleForTests = extractFieldRule;
function getPhoneSnapshot(container, phoneLabel) {
  const phoneInput = container.querySelector('[data-controller="phone-input"]');
  const snapshot = {};
  const countryButton = findPhoneCountryButton(container, phoneInput);
  if (countryButton) snapshot["Phone Country Code"] = getSelectedPhoneCountryLabel(countryButton);
  if (phoneInput) snapshot[phoneLabel] = phoneInput.value || "";
  return Object.keys(snapshot).length > 0 ? snapshot : null;
}
export const getTeamtailorPhoneSnapshotForTests = getPhoneSnapshot;
function findFieldLabel(container) {
  const rangeLabel = container.querySelector(':scope[data-controller~="forms--inputs--range"] input[type="range"]')?.labels?.[0];
  if (rangeLabel) return rangeLabel;
  const previousSibling = container.previousElementSibling;
  if (previousSibling && (previousSibling.tagName === "LABEL" || previousSibling.tagName === "LEGEND")) return previousSibling;
  if (container) {
    const innerLabel = container.querySelector("label") || container.querySelector("legend");
    if (innerLabel) return innerLabel;
  }
  const containerId = container.id;
  if (containerId) {
    const linkedLabel = document.querySelector(`label[for="${containerId}"]`) || document.querySelector(`legend[for="${containerId}"]`);
    if (linkedLabel) return linkedLabel;
  }
  return null;
}
function findNextLabel(input) {
  let sibling = input.nextElementSibling;
  while (sibling) {
    if (sibling.tagName === "LABEL") return sibling;
    sibling = sibling.nextElementSibling;
  }
  return null;
}
function isRequiredLabel(label) {
  if (label) {
    const requiredSpan = label.querySelector("span");
    if (requiredSpan && requiredSpan.textContent?.trim().toLowerCase() === "required") return true;
  }
  return !!(label && label.textContent?.includes("*"));
}
function getRadioInputs(container) {
  const radios = getOrderedNodesSafe('.//input[@type="radio"]', container);
  return radios;
}
function getRadioOptionLabels(radios) {
  const optionLabels = [];
  for (const radio of radios) {
    const radioLabel = findNextLabel(radio);
    const labelText = radioLabel?.textContent?.trim() || radio.value || "";
    if (labelText) optionLabels.push(labelText);
  }
  return optionLabels;
}
async function getSelectOptions(selectTrigger) {
  const options = [];
  if (selectTrigger.tagName === "SELECT") {
    Array.from(selectTrigger.options).forEach(option => {
      if (option.value && option.value !== "") options.push(option.textContent?.trim() || option.value);
    });
    return options;
  }
  const dropdown = selectTrigger.nextElementSibling;
  if (dropdown && dropdown.tagName === "DIV") {
    const optionButtons = dropdown.querySelectorAll("button");
    optionButtons.forEach(button => {
      const textDiv = button.querySelector("div");
      if (textDiv) {
        const optionText = textDiv.textContent?.trim();
        if (optionText) options.push(optionText);
      }
    });
  }
  return options;
}
export function getFormSnapshot() {
  const snapshot = {};
  const fieldContainers = getOrderedNodesSafe('//div[contains(@class,"z-phone-input-flag") or contains(@data-controller,"forms--inputs") or (input[@data-controller="phone-input"] and not(ancestor::div[contains(@class,"z-phone-input-flag")]))]');
  for (const container of fieldContainers) {
    const labelElement = findFieldLabel(container);
    if (!labelElement) continue;
    const labelText = labelElement.textContent?.trim().split("*")[0]?.trim();
    if (!labelText) continue;
    let fieldValue = "";
    const isPhoneField = container.classList.contains("z-phone-input-flag") || !!container.querySelector('input[data-controller="phone-input"]');
    if (isPhoneField) {
      Object.assign(snapshot, getPhoneSnapshot(container, labelText) || {});
      continue;
    }
    {
      const controllerName = container.getAttribute("data-controller") || "";
      const inputKindMatch = controllerName.match(/forms--inputs--(\w+)/);
      const inputKind = inputKindMatch ? inputKindMatch[1] : "";
      switch (inputKind) {
        case "range":
          {
            const rangeInput = container.querySelector('input[type="range"]');
            if (container.getAttribute("data-forms--inputs--range-changed-value") !== "false") fieldValue = rangeInput?.value || "";
            break;
          }
        case "location":
          {
            const locationInput = container.querySelector('[data-forms--inputs--location-target="input"]');
            fieldValue = locationInput ? readTeamtailorLocationValue(locationInput) : "";
            break;
          }
        case "text":
          {
            const textInput = container.querySelector('input[type="text"], input[type="email"], input[type="tel"], input[type="number"], input[type="date"], textarea');
            if (textInput) fieldValue = textInput.value || "";
            break;
          }
        case "boolean":
          {
            const checkedBooleanRadio = container.querySelector('input[type="radio"]:checked');
            if (checkedBooleanRadio) {
              const booleanLabel = document.querySelector(`label[for="${checkedBooleanRadio.id}"]`);
              fieldValue = booleanLabel?.textContent?.trim() || checkedBooleanRadio.value || "";
            }
            break;
          }
        case "choice":
          if (container.querySelector("button")) {
            const selectButton = container.querySelector("button");
            const dropdown = selectButton.nextElementSibling;
            if (dropdown && dropdown.tagName === "DIV") {
              const selectedButton = dropdown.querySelector('button[aria-selected="true"], button.selected');
              if (selectedButton) {
                const selectedTextDiv = selectedButton.querySelector("div");
                fieldValue = selectedTextDiv?.textContent?.trim() || "";
              }
            }
          } else if (container.querySelector('input[type="radio"]')) {
            const checkedChoiceRadio = container.querySelector('input[type="radio"]:checked');
            if (checkedChoiceRadio) {
              const choiceLabel = document.querySelector(`label[for="${checkedChoiceRadio.id}"]`);
              fieldValue = choiceLabel?.textContent?.trim() || checkedChoiceRadio.value || "";
            }
          } else {
            const checkedCheckboxes = container.querySelectorAll('input[type="checkbox"]:checked');
            const checkedLabels = [];
            checkedCheckboxes.forEach(checkbox => {
              const checkboxLabel = findNextLabel(checkbox);
              const optionText = checkboxLabel?.textContent?.trim() || checkbox.value || "";
              if (optionText) checkedLabels.push(optionText);
            });
            fieldValue = checkedLabels.join(", ");
          }
          break;
        case "upload":
          continue;
        default:
          {
            const field = container.querySelector("input, select, textarea");
            if (field) {
              if (field.tagName === "INPUT") {
                const inputElement = field;
                if (inputElement.type === "checkbox") fieldValue = inputElement.checked ? "Yes" : "No";else if (inputElement.type === "radio") {
                  const checkedRadio = container.querySelector('input[type="radio"]:checked');
                  if (checkedRadio) {
                    const radioLabel = document.querySelector(`label[for="${checkedRadio.id}"]`);
                    fieldValue = radioLabel?.textContent?.trim() || checkedRadio.value || "";
                  }
                } else fieldValue = inputElement.value || "";
              } else if (field.tagName === "SELECT") {
                const selectElement = field;
                fieldValue = selectElement.options[selectElement.selectedIndex]?.textContent?.trim() || "";
              } else if (field.tagName === "TEXTAREA") {
                const textareaElement = field;
                fieldValue = textareaElement.value || "";
              }
            }
          }
      }
    }
    if (labelText) snapshot[labelText] = fieldValue;
  }
  return snapshot;
}
