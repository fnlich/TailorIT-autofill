import { FIELD_TYPE } from "../../constants/core-enums";
import { LOCAL_PHONE_DESCRIPTION } from "../../core/phone-country-code/index";
import { delay } from "../../utils/delay";
import { PHONE_COUNTRY_CODE_LABEL } from "../../constants/core";
import { EXPERIENCE_WRAPPER_SELECTOR, EDUCATION_WRAPPER_SELECTOR, REPEATABLE_SECTION_SELECTOR } from "../../constants/sites/recruiterflow";
import { TIMEOUT_MS } from "../../constants/sites/shared";
export { PHONE_COUNTRY_CODE_LABEL as RECRUITERFLOW_PHONE_COUNTRY_CODE_LABEL };
export const RECRUITERFLOW_PHONE_WITH_COUNTRY_CODE_DESCRIPTION = LOCAL_PHONE_DESCRIPTION;
export async function getRules(isRetry = false) {
  const rules = [];
  await waitForFormContainer();
  await expandCollapsedSections();
  const formContainer = document.querySelector(".apply-to-job-form-inputs-container");
  if (formContainer) {
    const excludedSelectors = [".experience-inputs-container", ".education-inputs-container"];
    rules.push(...(await extractFieldRules(formContainer, excludedSelectors)));
  }
  return rules.length !== 0 || isRetry ? rules : (await delay(1500), await getRules(true));
}
async function extractFieldRules(container, excludeSelectors = []) {
  const rules = [];
  const processedElements = new Set();
  const isExcluded = element => excludeSelectors.some(selector => element.closest(selector));
  const reactSelectInputs = container.querySelectorAll('input[id*="react-select"][role="combobox"]');
  for (const selectInputNode of Array.from(reactSelectInputs)) {
    const selectInput = selectInputNode;
    if (processedElements.has(selectInput) || isExcluded(selectInput)) continue;
    const fieldLabel = getFieldLabel(selectInput);
    if (!fieldLabel) continue;
    const multiSelectWrapper = selectInput.closest(".multi-select-input-wrapper");
    const singleSelectWrapper = selectInput.closest(".single-select-input-wrapper");
    const selectWrapper = multiSelectWrapper || singleSelectWrapper;
    if (selectWrapper) {
      const labelElement = selectWrapper.querySelector(".form-label");
      const selectLabel = labelElement ? cleanLabelText(labelElement.textContent || "") : fieldLabel;
      const selectType = multiSelectWrapper ? FIELD_TYPE.MULTI_SELECT : FIELD_TYPE.SELECT;
      const wrapperInput = selectWrapper.querySelector("input");
      wrapperInput.dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true
      }));
      await delay(300);
      const listbox = document.querySelector('div[role="listbox"][id*="-listbox"]');
      let options = [];
      if (listbox) {
        const optionElements = listbox.querySelectorAll('div[role="option"]');
        options = Array.from(optionElements).map(optionElement => {
          const optionText = optionElement.querySelector(".custom-single-select-option, .custom-multi-select-option")?.textContent;
          return (optionText || optionElement.textContent || "").trim();
        }).filter(option => option !== "");
        wrapperInput.dispatchEvent(new MouseEvent("click", {
          bubbles: true
        }));
        await delay(100);
      }
      rules.push({
        type: selectType,
        label: selectLabel,
        $input: selectInput,
        $label: labelElement || selectInput,
        required: isFieldRequired(selectInput),
        options
      });
    } else rules.push({
      type: FIELD_TYPE.TEXT,
      label: fieldLabel,
      $input: selectInput,
      $label: selectInput.closest(".common-input-wrapper") || selectInput,
      required: isFieldRequired(selectInput)
    });
    processedElements.add(selectInput);
  }
  const textInputs = container.querySelectorAll('input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"])');
  textInputs.forEach(inputNode => {
    const input = inputNode;
    if (processedElements.has(input) || isExcluded(input) || input.id.includes("react-select")) return;
    const inputLabel = getFieldLabel(input);
    if (!inputLabel) return;
    const fieldType = getFieldType(input);
    const rule = {
      type: fieldType,
      label: inputLabel,
      $input: input,
      $label: input.closest(".common-input-wrapper") || input,
      required: isFieldRequired(input),
      ...(fieldType === FIELD_TYPE.DATE ? {
        description: "MM/DD/YYYY"
      } : {})
    };
    rules.push(...getRecruiterflowPhoneRules(rule));
    processedElements.add(input);
  });
  const textareas = container.querySelectorAll("textarea");
  textareas.forEach(textareaNode => {
    const textarea = textareaNode;
    if (processedElements.has(textarea) || isExcluded(textarea)) return;
    const textareaLabel = getFieldLabel(textarea);
    if (textareaLabel) {
      rules.push({
        type: FIELD_TYPE.TEXT,
        label: textareaLabel,
        $input: textarea,
        $label: textarea.closest(".common-input-wrapper") || textarea,
        required: isFieldRequired(textarea)
      });
      processedElements.add(textarea);
    }
  });
  const checkboxes = container.querySelectorAll('input[type="checkbox"]');
  checkboxes.forEach(checkboxNode => {
    const checkbox = checkboxNode;
    if (processedElements.has(checkbox) || isExcluded(checkbox) || checkbox.closest(".multi-select-input-wrapper")) return;
    const checkboxLabel = getFieldLabel(checkbox);
    if (checkboxLabel) {
      rules.push({
        type: FIELD_TYPE.CHECKBOX,
        label: checkboxLabel,
        $checkboxs: [checkbox],
        $label: checkbox.parentElement,
        required: isFieldRequired(checkbox),
        options: [checkboxLabel]
      });
      processedElements.add(checkbox);
    }
  });
  const yesNoGroups = container.querySelectorAll(".yes-no-inputs");
  yesNoGroups.forEach(groupNode => {
    const yesNoGroup = groupNode;
    if (isExcluded(yesNoGroup)) return;
    const buttons = yesNoGroup.querySelectorAll("button");
    if (buttons.length === 0 || processedElements.has(buttons[0])) return;
    const yesNoWrapper = yesNoGroup.closest(".yes-no-input-wrapper");
    if (!yesNoWrapper) return;
    const labelElement = yesNoWrapper.querySelector(".form-label");
    const questionLabel = labelElement ? cleanLabelText(labelElement.textContent || "") : "";
    if (!questionLabel) return;
    const yesButton = yesNoGroup.querySelector(".yes-input");
    const noButton = yesNoGroup.querySelector(".no-input");
    if (yesButton && noButton) {
      rules.push({
        type: FIELD_TYPE.CHECKBOX,
        label: questionLabel,
        $checkboxs: [yesButton, noButton],
        $label: labelElement,
        required: isFieldRequired(yesNoWrapper),
        options: ["Yes", "No"]
      });
      buttons.forEach(button => processedElements.add(button));
    }
  });
  return rules;
}
export function getRecruiterflowPhoneRules(rule) {
  if (rule.type !== FIELD_TYPE.TEXT) return [rule];
  const phoneInput = rule.$input;
  const isPhoneField = rule.label.toLowerCase().includes("phone") || phoneInput?.type === "tel" || phoneInput?.name?.toLowerCase().includes("phone");
  if (!phoneInput || !isPhoneField) return [rule];
  const itiContainer = phoneInput.closest(".iti");
  const selectedCountryButton = itiContainer?.querySelector("button.iti__selected-country");
  if (!itiContainer || !selectedCountryButton) return [rule];
  const countryOptions = Array.from(itiContainer.querySelectorAll("li.iti__country[data-country-code]")).map(countryItem => {
    const countryName = countryItem.querySelector(".iti__country-name")?.textContent?.trim() || "";
    const dialCode = (countryItem.getAttribute("data-dial-code") || countryItem.querySelector(".iti__dial-code")?.textContent || "").replace(/\D/g, "");
    return [countryName, dialCode ? `+${dialCode}` : ""].filter(Boolean).join(" ");
  }).filter(Boolean).filter((countryOption, index, allOptions) => allOptions.indexOf(countryOption) === index);
  return countryOptions.length === 0 ? [rule] : [{
    ...rule,
    description: RECRUITERFLOW_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
  }, {
    type: FIELD_TYPE.SELECT,
    label: PHONE_COUNTRY_CODE_LABEL,
    required: rule.required,
    options: countryOptions,
    $input: phoneInput,
    $label: rule.$label
  }];
}
export function getFieldLabel(element) {
  if (element.closest(".additional-info-inputs-container")) {
    const additionalInfoWrapper = element.closest(".text-area-input-wrapper, .text-input-wrapper, .multi-select-input-wrapper");
    if (additionalInfoWrapper) {
      if (additionalInfoWrapper.classList.contains("currency-range-select-number-input-wrapper") && element.tagName.toLowerCase() === "input") {
        const rangePlaceholder = element.getAttribute("placeholder");
        if (rangePlaceholder && (rangePlaceholder.toLowerCase() === "min" || rangePlaceholder.toLowerCase() === "max")) return `${rangePlaceholder} Compensation`;
      }
      const additionalInfoLabel = additionalInfoWrapper.querySelector(".form-label");
      if (additionalInfoLabel) return cleanLabelText(additionalInfoLabel.textContent || "");
    }
  }
  if (element.tagName.toLowerCase() === "textarea") {
    const textareaWrapper = element.closest(".text-area-input-wrapper");
    if (textareaWrapper) {
      const textareaLabel = textareaWrapper.querySelector(".form-label");
      if (textareaLabel) return cleanLabelText(textareaLabel.textContent || "");
    }
  }
  const reactSelectLabel = getReactSelectPlaceholderLabel(element);
  if (reactSelectLabel) return reactSelectLabel;
  const placeholder = element.getAttribute("placeholder");
  if (placeholder && !placeholder.toLowerCase().includes("select") && !placeholder.toLowerCase().includes("enter") && !placeholder.toLowerCase().includes("click")) return cleanLabelText(placeholder);
  const selectWrapper = element.closest(".single-select-input-wrapper, .multi-select-input-wrapper, .currency-range-select-number-input-wrapper");
  if (selectWrapper) {
    if (selectWrapper.classList.contains("currency-range-select-number-input-wrapper") && element.tagName.toLowerCase() === "input") {
      const rangeInputPlaceholder = element.getAttribute("placeholder");
      if (rangeInputPlaceholder && (rangeInputPlaceholder.toLowerCase() === "min" || rangeInputPlaceholder.toLowerCase() === "max")) return `${rangeInputPlaceholder} Compensation`;
    }
    const selectLabel = selectWrapper.querySelector(".form-label");
    if (selectLabel) return cleanLabelText(selectLabel.textContent || "");
  }
  const inputWrapper = element.closest(".common-input-wrapper, .full-name-input-wrapper, .email-input-wrapper, .phone-number-input-wrapper, .location-input-wrapper, .text-input-wrapper, .text-area-input-wrapper, .yes-no-input-wrapper");
  if (inputWrapper) {
    let wrapperLabel = inputWrapper.querySelector(".form-label");
    if (!wrapperLabel && inputWrapper.parentElement) {
      const outerWrapper = inputWrapper.parentElement.closest(".full-name-input-wrapper, .email-input-wrapper, .phone-number-input-wrapper, .location-input-wrapper, .yes-no-input-wrapper");
      if (outerWrapper) wrapperLabel = outerWrapper.querySelector(".form-label");
    }
    if (wrapperLabel) return cleanLabelText(wrapperLabel.textContent || "");
  }
  if (element.type === "checkbox") {
    const checkboxLabel = element.parentElement?.querySelector("label");
    if (checkboxLabel) return cleanLabelText(checkboxLabel.textContent || "");
  }
  const nameAttribute = element.getAttribute("name");
  if (nameAttribute) {
    const nameParts = nameAttribute.split(".");
    const lastNamePart = nameParts[nameParts.length - 1];
    return lastNamePart.replace(/_/g, " ").replace(/-/g, " ").replace(/\b\w/g, letter => letter.toUpperCase());
  }
  return "";
}
function getReactSelectPlaceholderLabel(input) {
  if (input.tagName.toLowerCase() !== "input" || !input.id?.includes("react-select")) return "";
  const describedBy = input.getAttribute("aria-describedby") || "";
  const placeholderId = describedBy.split(/\s+/).find(describedById => describedById.includes("placeholder"));
  if (!placeholderId) return "";
  const placeholderElement = input.ownerDocument?.getElementById(placeholderId);
  const placeholderText = cleanLabelText(placeholderElement?.textContent || "");
  return !placeholderText || placeholderText.toLowerCase().includes("select") || placeholderText.toLowerCase().includes("enter") || placeholderText.toLowerCase().includes("click") ? "" : placeholderText;
}
function getFieldType(element) {
  const tagName = element.tagName.toLowerCase();
  const inputType = element.type;
  const classList = element.classList;
  return classList.contains("react-datepicker-ignore-onclickoutside") || element.closest(".react-datepicker-wrapper") || placeholderIncludes(element, "Date") ? FIELD_TYPE.DATE : tagName === "textarea" ? FIELD_TYPE.TEXT : inputType === "checkbox" ? FIELD_TYPE.CHECKBOX : FIELD_TYPE.TEXT;
}
export function isFieldRequired(element) {
  if (element.hasAttribute("required") || element.getAttribute("aria-required") === "true") return true;
  const fieldWrapper = element.closest(".full-name-input-wrapper, .email-input-wrapper, .phone-number-input-wrapper, .location-input-wrapper, .text-input-wrapper, .text-area-input-wrapper, .single-select-input-wrapper, .multi-select-input-wrapper, .yes-no-input-wrapper, .currency-range-input-wrapper, .currency-range-select-number-input-wrapper");
  const formLabel = fieldWrapper?.querySelector(".form-label");
  if (formLabel) return !!formLabel.querySelector(".required");
  let ancestor = element.parentElement;
  while (ancestor && !ancestor.matches(".additional-info-inputs-container, .basic-info-inputs-container, .apply-to-job-form-inputs-container")) {
    const siblingLabel = Array.from(ancestor.children).find(child => child.matches(".form-label"));
    if (siblingLabel) return !!siblingLabel.querySelector(".required");
    ancestor = ancestor.parentElement;
  }
  return false;
}
export async function getExpRules() {
  const expRules = [];
  const experienceWrappers = document.querySelectorAll(".experience-input-wrapper");
  for (const wrapperNode of Array.from(experienceWrappers)) {
    const experienceWrapper = wrapperNode;
    const childRules = await extractFieldRules(experienceWrapper);
    if (childRules.length > 0) expRules.push({
      type: FIELD_TYPE.EMPLOYMENT,
      label: "Employment",
      required: true,
      children: childRules,
      options: childRules.map(childRule => ({
        type: childRule.type,
        label: childRule.label,
        ...(childRule.options ? {
          options: childRule.options
        } : {})
      }))
    });
  }
  return expRules;
}
export async function getEduRules() {
  const eduRules = [];
  const educationWrappers = document.querySelectorAll(".education-input-wrapper");
  for (const wrapperNode of Array.from(educationWrappers)) {
    const educationWrapper = wrapperNode;
    const childRules = await extractFieldRules(educationWrapper);
    if (childRules.length > 0) eduRules.push({
      type: FIELD_TYPE.EDUCATION,
      label: "Education",
      required: true,
      children: childRules,
      options: childRules.map(childRule => ({
        type: childRule.type,
        label: childRule.label,
        ...(childRule.options ? {
          options: childRule.options
        } : {})
      }))
    });
  }
  return eduRules;
}
function cleanLabelText(text) {
  return text.replace(/\*/g, "").replace(/\(optional\)/gi, "").replace(/\(required\)/gi, "").trim();
}
function placeholderIncludes(element, searchText) {
  const placeholder = element.getAttribute("placeholder");
  return !!placeholder && placeholder.includes(searchText);
}
async function waitForFormContainer() {
  const startTime = Date.now();
  while (Date.now() - startTime < TIMEOUT_MS) {
    if (document.querySelector(".apply-to-job-form-inputs-container")) {
      await delay(500);
      return;
    }
    await delay(100);
  }
}
async function expandCollapsedSections() {
  const sectionHeaders = document.querySelectorAll<HTMLElement>(".input-section-container");
  for (const sectionHeader of Array.from(sectionHeaders)) {
    const sectionContent = sectionHeader.nextElementSibling as HTMLElement;
    if (sectionContent && sectionContent.style.display === "none") {
      sectionHeader.click();
      await delay(200);
    }
  }
}
export function getSubmitButtonText() {
  const submitButton = document.querySelector("button#submit-application-button, button.submit-application-button");
  return submitButton && submitButton.textContent?.trim() || "";
}
function getFieldValue(field) {
  if (field.tagName.toLowerCase() === "select") return Array.from(field.selectedOptions).map(option => option.textContent?.trim() || option.value).join(", ");
  const inputType = (field.type || "text").toLowerCase();
  return inputType === "checkbox" || inputType === "radio" ? field.checked ? "Yes" : "No" : field.value || "";
}
function getSectionSnapshots(selector) {
  return Array.from(document.querySelectorAll(selector)).map(section => {
    const sectionSnapshot = {};
    section.querySelectorAll("input, textarea, select").forEach(fieldNode => {
      const field = fieldNode;
      const inputType = (field.type || "text").toLowerCase();
      if (inputType === "hidden" || inputType === "file") return;
      const fieldLabel = getFieldLabel(field);
      if (!fieldLabel) return;
      const fieldValue = getFieldValue(field);
      if (fieldValue) sectionSnapshot[fieldLabel] = fieldValue;
    });
    return sectionSnapshot;
  }).filter(snapshot => Object.keys(snapshot).length > 0);
}
export function getAdditionalFormSnapshotData() {
  return {
    education: getSectionSnapshots(EDUCATION_WRAPPER_SELECTOR),
    employment: getSectionSnapshots(EXPERIENCE_WRAPPER_SELECTOR)
  };
}
function getUniqueSnapshotKey(snapshot, label, element) {
  if (snapshot[label] === undefined) return label;
  const identifier = element.name || element.id;
  return identifier ? `${label} (${identifier})` : label;
}
export function getFormSnapshot() {
  const snapshot: Record<string, any> = {};
  const fields = document.querySelectorAll("input, textarea, select");
  fields.forEach(fieldNode => {
    const field = fieldNode as any;
    if (field.closest?.(REPEATABLE_SECTION_SELECTOR)) return;
    const fieldValue = getFieldValue(field);
    if (!field.name || !fieldValue) return;
    const fieldLabel = getFieldLabel(field) || field.name;
    snapshot[getUniqueSnapshotKey(snapshot, fieldLabel, field)] = fieldValue;
  });
  const phoneInput = document.querySelector<HTMLInputElement>('input#user-phone, input[name="personal_info.phone"]');
  if (phoneInput?.value) snapshot.Phone = phoneInput.value;
  const phoneCountryCode = phoneInput ? readRecruiterflowPhoneCountryCode(phoneInput) : "";
  if (phoneCountryCode) snapshot[PHONE_COUNTRY_CODE_LABEL] = phoneCountryCode;
  return snapshot;
}
export function readRecruiterflowPhoneCountryCode(phoneInput) {
  const itiContainer = phoneInput.closest(".iti");
  if (!itiContainer) return "";
  const activeCountry = itiContainer.querySelector("li.iti__country.iti__active[data-country-code]") || itiContainer.querySelector('li.iti__country[aria-selected="true"][data-country-code]');
  if (activeCountry) {
    const activeCountryName = activeCountry.querySelector(".iti__country-name")?.textContent?.trim() || "";
    const activeDialCode = (activeCountry.getAttribute("data-dial-code") || activeCountry.querySelector(".iti__dial-code")?.textContent || "").replace(/\D/g, "");
    return [activeCountryName, activeDialCode ? `+${activeDialCode}` : ""].filter(Boolean).join(" ");
  }
  const selectedCountryButton = itiContainer.querySelector("button.iti__selected-country");
  const buttonTitle = selectedCountryButton?.getAttribute("title")?.trim() || "";
  const titleDialDigits = buttonTitle.match(/\+\s*(\d{1,4})/)?.[1] || "";
  const countryName = buttonTitle.replace(/\s*:?\s*\+\s*\d{1,4}\s*$/, "").trim();
  const selectedDialCode = selectedCountryButton?.querySelector(".iti__selected-dial-code")?.textContent?.trim() || "";
  const dialCode = selectedDialCode || (titleDialDigits ? `+${titleDialDigits}` : "");
  return [countryName, dialCode].filter(Boolean).join(" ");
}
