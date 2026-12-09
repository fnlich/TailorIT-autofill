import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { FillError } from "../../fill/shared/filler";
import { delay } from "../../utils/delay";
export async function fillInputField(rule, value) {
  const input = rule.$input;
  if (input && value) {
    input.focus();
    input.value = value;
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(50);
    input.blur();
  }
}
export async function fillSelectField(rule, values) {
  const select = rule.$input;
  if (!Array.isArray(values) || !values.length || values.some(value => typeof value !== "string" || !value.trim())) return false;
  const uniqueValues = [...new Set(values.map(value => value.trim()))];
  const isSelectEnabled = () => select?.isConnected && !select.disabled && !select.matches(":disabled");
  if (!isSelectEnabled() || !uniqueValues.length || !select.multiple && uniqueValues.length !== 1) return false;
  const targetOptions = new Set();
  for (const targetValue of uniqueValues) {
    const lowerValue = targetValue.toLowerCase();
    const matchedOptions = Array.from(select.options).filter(option => option.textContent?.replace(/\s+/g, " ").trim().toLowerCase() === lowerValue || option.value.toLowerCase() === lowerValue);
    if (matchedOptions.length !== 1) return false;
    targetOptions.add(matchedOptions[0]);
  }
  const isOptionSelectable = option => option.isConnected !== false && !option.disabled && !option.closest("optgroup")?.disabled;
  if ([...targetOptions].some(option => !isOptionSelectable(option)) || select.multiple && Array.from(select.options).some(option => option.selected !== targetOptions.has(option) && !isOptionSelectable(option)) || (select.focus(), !isSelectEnabled() || [...targetOptions].some(option => !isOptionSelectable(option)))) return false;
  if (select.multiple) for (const option of Array.from(select.options)) option.selected = targetOptions.has(option);else select.value = [...targetOptions][0].value;
  select.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  select.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  select.blur();
  await delay(100);
  const selectedOptions = Array.from(select.selectedOptions);
  return !!(isSelectEnabled() && [...targetOptions].every(isOptionSelectable) && selectedOptions.length === targetOptions.size && selectedOptions.every(option => targetOptions.has(option)) && select.checkValidity());
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = null;
  for (let attempt = 0; attempt < 50 && !(fileInput = document.querySelector('input#attach[type="file"]') || document.querySelector('input[type="file"][name*="resume" i], input[type="file"][name*="cv" i]') || document.querySelector('input[type="file"]')); attempt++) await delay(100);
  if (!fileInput) throw new FillError("(GoHire) Resume file input not found");
  await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV", true);
}
