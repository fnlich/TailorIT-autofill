import { isGreenhouseCustomFieldCurrent } from "../../core/greenhouse-custom";
import { delay } from "../../utils/delay";
const normalizeText = text => text.replace(/\s+/g, " ").trim().toLowerCase();
function toAnswerValues(answer) {
  const values = Array.isArray(answer) ? answer : [answer];
  return values.some(value => !["string", "number", "boolean"].includes(typeof value)) ? [] : [...new Set(values.map(String).map(text => text.trim()).filter(Boolean))];
}
function isFieldEditable(field) {
  return isGreenhouseCustomFieldCurrent(field) && field.inputs.every(input => !input.matches(":disabled, [readonly], [aria-disabled=true], [aria-readonly=true]") && !input.closest("[inert], [aria-disabled=true]"));
}
const isFieldValid = field => field.inputs.every(input => input.getAttribute("aria-invalid") !== "true" && input.checkValidity());
export async function fillGreenhouseCustomField(field, answer) {
  const values = toAnswerValues(answer);
  if (!values.length || !isFieldEditable(field)) return false;
  if (field.kind === "text" || field.kind === "textarea") {
    if (values.length !== 1) return false;
    const input = field.input;
    const probeInput = input.cloneNode(false);
    probeInput.value = values[0];
    if (probeInput.value !== values[0] || !probeInput.checkValidity() || (input.focus(), !isFieldEditable(field))) return false;
    const prototype = input.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
    return !!valueSetter && (valueSetter.call(input, values[0]), input.dispatchEvent(new Event("input", {
      bubbles: true
    })), !!isFieldEditable(field) && (input.dispatchEvent(new Event("change", {
      bubbles: true
    })), input.blur(), await delay(100), isFieldEditable(field) && input.value === values[0] && isFieldValid(field)));
  }
  if (field.kind === "file") return false;
  const selectedOptions = new Set();
  for (const value of values) {
    const matchingOptions = field.options.filter(option => normalizeText(option.label) === normalizeText(value) || option.value === value);
    if (matchingOptions.length !== 1) return false;
    selectedOptions.add(matchingOptions[0]);
  }
  if ((field.kind === "radio" || field.kind === "select" && !field.input.multiple) && selectedOptions.size !== 1 || (field.input.focus(), !isFieldEditable(field))) return false;
  if (field.kind === "select") {
    const select = field.input;
    for (const optionElement of Array.from(select.options)) optionElement.selected = field.options.some(fieldOption => selectedOptions.has(fieldOption) && fieldOption.value === optionElement.value);
    select.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    select.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  } else for (const choice of field.options) {
    const choiceInput = choice.input;
    if (choiceInput.checked !== selectedOptions.has(choice) && (choiceInput.click(), !isFieldEditable(field))) return false;
  }
  field.input.blur();
  await delay(100);
  if (!isFieldEditable(field) || !isFieldValid(field)) return false;
  if (field.kind === "select") {
    const selectedElements = Array.from(field.input.selectedOptions);
    return selectedElements.length === selectedOptions.size && selectedElements.every(selectedElement => field.options.some(selectedOption => selectedOptions.has(selectedOption) && selectedOption.value === selectedElement.value));
  }
  return field.options.every(checkableOption => checkableOption.input.checked === selectedOptions.has(checkableOption));
}
export function getGreenhouseCustomSnapshot(fields) {
  const snapshot = {};
  for (const field of fields) if (isGreenhouseCustomFieldCurrent(field)) if (field.kind === "file") snapshot[field.label] = Array.from(field.input.files || []).map(file => file.name);else if (field.kind === "select") snapshot[field.label] = Array.from(field.input.selectedOptions).filter(optionElement => optionElement.value).map(selectedElement => selectedElement.textContent?.trim() || "");else if (field.kind === "radio" || field.kind === "checkbox") snapshot[field.label] = field.options.filter(option => option.input.checked).map(checkedOption => checkedOption.label);else snapshot[field.label] = field.input.value;
  return snapshot;
}
