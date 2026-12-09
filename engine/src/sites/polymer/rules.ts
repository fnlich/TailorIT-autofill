import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { simulateUserClick } from "./operations";
import { TEXT_INPUT_SELECTOR } from "../../constants/sites/polymer";
export async function getRules(isRetry = false) {
  const rules = [];
  const processedInputs = new Set();
  const form = document.querySelector('div[id="apply"]');
  if (!form) return (console.warn("[Polymer getRules] Form not found"), isRetry) ? rules : (await delay(1500), await getRules(true));
  const formInputs = form.querySelectorAll('div[class*="FormInput"]');
  formInputs.forEach(formInput => {
    const labelElement = formInput.querySelector("label");
    const input = formInput.querySelector(TEXT_INPUT_SELECTOR);
    const requiredLabel = formInput.querySelector('[class*="RequiredLabel"]');
    if (labelElement && input && !input.matches(":disabled") && !processedInputs.has(input)) {
      processedInputs.add(input);
      const label = labelElement.textContent?.trim() || "";
      const isRequired = requiredLabel?.textContent?.includes("required") || false;
      rules.push({
        type: FIELD_TYPE.TEXT,
        label,
        $input: input,
        $label: labelElement.parentElement,
        required: isRequired
      });
    }
  });
  const selectDropdowns = form.querySelectorAll('[data-testid="form-select-dropdown"]');
  for (const dropdown of Array.from(selectDropdowns)) {
    const labelElement = dropdown.querySelector("label");
    const selectControl = dropdown.querySelector('[class*="form-select-ui__control"]');
    const requiredLabel = dropdown.querySelector('[class*="RequiredLabel"]');
    if (labelElement && selectControl && !selectControl.matches(":disabled") && selectControl.getAttribute("aria-disabled") !== "true" && !processedInputs.has(selectControl)) {
      processedInputs.add(selectControl);
      const label = labelElement.textContent?.trim() || "";
      const isRequired = requiredLabel?.textContent?.includes("required") || false;
      let options = [];
      try {
        await simulateUserClick(selectControl, true);
        await delay(500);
        const menu = document.querySelector(".form-select-ui__menu");
        if (menu) {
          const optionElements = menu.querySelectorAll(".form-select-ui__option");
          options = Array.from(optionElements).map(option => option.textContent?.trim() || "").filter(Boolean);
          await simulateUserClick(document.body);
          await delay(100);
        }
      } catch (error) {
        console.warn(`[Polymer getRules] Failed to get options for "${label}":`, error);
      }
      rules.push({
        type: FIELD_TYPE.SELECT,
        label,
        $input: selectControl,
        $label: labelElement.parentElement,
        required: isRequired,
        options
      });
    }
  }
  const textareaFields = form.querySelectorAll('[class*="FormTextarea"]');
  return (textareaFields.forEach(textareaField => {
    const labelElement = textareaField.querySelector("label");
    const textarea = textareaField.querySelector("textarea");
    const requiredLabel = textareaField.querySelector('[class*="RequiredLabel"]');
    if (labelElement && textarea && !textarea.matches(":disabled") && !processedInputs.has(textarea)) {
      processedInputs.add(textarea);
      const label = labelElement.textContent?.trim() || "";
      const isRequired = requiredLabel?.textContent?.includes("required") || false;
      rules.push({
        type: FIELD_TYPE.TEXT,
        label,
        $input: textarea,
        $label: labelElement.parentElement,
        required: isRequired
      });
    }
  }), form.querySelectorAll('[class*="FormUploader"]'), rules.length !== 0 || isRetry) ? rules : (await delay(1500), await getRules(true));
}
export function getSubmitButton() {
  const submitButton = document.querySelector('[class*="ApplicationForm_Button"]');
  return submitButton;
}
export function getFormSnapshot() {
  const snapshot = {};
  const form = document.querySelector('div[id="apply"]') || document.querySelector("form");
  if (!form) {
    console.warn("[Polymer getFormSnapshot] Form not found");
    return snapshot;
  }
  const textInputs = form.querySelectorAll(TEXT_INPUT_SELECTOR);
  textInputs.forEach(element => {
    const input = element as HTMLInputElement;
    const label = getFieldLabel(input);
    if (label && input.value) snapshot[label] = input.value;
  });
  const textareas = form.querySelectorAll("textarea");
  textareas.forEach(element => {
    const textarea = element;
    const label = getFieldLabel(textarea);
    if (label && textarea.value) snapshot[label] = textarea.value;
  });
  const selectDropdowns = form.querySelectorAll('[data-testid="form-select-dropdown"]');
  selectDropdowns.forEach(dropdown => {
    const label = dropdown.querySelector("label")?.textContent?.trim().replace(/\(required\)/i, "").trim();
    const hiddenInput = dropdown.querySelector<HTMLInputElement>('input[type="hidden"]');
    if (label && hiddenInput && hiddenInput.value) {
      const singleValue = dropdown.querySelector(".form-select-ui__single-value");
      const displayValue = singleValue?.textContent?.trim() || hiddenInput.value;
      snapshot[label] = displayValue;
    }
  });
  const fileInputs = form.querySelectorAll('input[type="file"]');
  fileInputs.forEach(element => {
    const fileInput = element as HTMLInputElement;
    const label = getFieldLabel(fileInput);
    if (label) {
      const hasFile = fileInput.files && fileInput.files.length > 0;
      snapshot[label] = hasFile ? fileInput.files[0].name : "";
    }
  });
  return snapshot;
}
function getFieldLabel(field) {
  if (field.id) {
    const forLabel = document.querySelector(`label[for="${CSS.escape(field.id)}"]`);
    if (forLabel) return forLabel.textContent?.trim().replace(/\(required\)/i, "").trim() || "";
  }
  const container = field.closest('[class*="FormInput"], [class*="FormTextarea"], [class*="FormUploader"]');
  if (container) {
    const containerLabel = container.querySelector("label");
    if (containerLabel) return containerLabel.textContent?.trim().replace(/\(required\)/i, "").trim() || "";
  }
  return field.placeholder || field.name || "";
}
