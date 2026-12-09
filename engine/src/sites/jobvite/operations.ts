import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { getFirstOrderedNode } from "../../core/xpath";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { waitForCondition } from "../../fill/methods/observer";
import { delay } from "../../utils/delay";
export const fillInputField = async (input, value, label) => {
  if (!input || !input.isConnected || input.disabled || input.readOnly || input.matches?.(":disabled") || typeof value !== "string" || !value.trim()) return false;
  if (input instanceof HTMLInputElement && input.type === "text" && /^(?:job\s+)?duties$/i.test(label?.trim() || "")) value = value.replace(/[\t ]*[\r\n]+[\t ]*/g, " ");
  if (input.type === "number") {
    const numberText = value.trim();
    if (!/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(numberText)) return false;
    value = numberText.replace(/,/g, "").replace(/^\+/, "");
  }
  if (input.maxLength >= 0 && value.length > input.maxLength) return false;
  const validationProbe = input.cloneNode(false);
  validationProbe.value = value;
  if (validationProbe.value !== value || !validationProbe.checkValidity()) return false;
  input.focus();
  const valuePrototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const valueSetter = Object.getOwnPropertyDescriptor(valuePrototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  input.blur();
  await delay(100);
  return input.isConnected && !input.disabled && !input.readOnly && !input.matches?.(":disabled") && input.value === value && input.checkValidity();
};
export const fillSelectField = async (select, values) => {
  if (!select || !select.isConnected || select.disabled || select.matches?.(":disabled") || !values?.length) return false;
  const uniqueValues = [...new Set(values.map(value => typeof value === "string" ? value.trim() : "").filter(Boolean))];
  if (uniqueValues.length !== 1) return false;
  const matchedOptions = Array.from(select.options).filter(option => !option.disabled && !option.parentElement?.matches("optgroup[disabled]") && isExactChoiceMatch(option.text, uniqueValues[0]));
  if (matchedOptions.length !== 1) return false;
  const matchedOption = matchedOptions[0];
  select.value = matchedOption.value;
  select.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  select.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  select.blur();
  await delay(100);
  return select.isConnected && !select.disabled && !select.matches?.(":disabled") && matchedOption.isConnected && !matchedOption.disabled && !matchedOption.parentElement?.matches("optgroup[disabled]") && select.value === matchedOption.value && matchedOption.selected && (typeof select.checkValidity !== "function" || select.checkValidity());
};
export const fillRadioField = async (radios, values) => {
  if (!radios?.length || values?.length !== 1 || typeof values[0] !== "string" || !values[0].trim()) return false;
  const matchedRadios = radios.filter(radio => isExactChoiceMatch((radio.labels?.[0] || radio.closest("label") || radio.nextElementSibling)?.textContent?.trim() || "", values[0]));
  if (matchedRadios.length !== 1) return false;
  const targetRadio = matchedRadios[0];
  const isRadioEnabled = () => targetRadio.isConnected && !targetRadio.disabled && !targetRadio.matches(":disabled");
  return !!isRadioEnabled() && targetRadio.type === "radio" && (targetRadio.checked || targetRadio.click(), targetRadio.blur(), await delay(100), isRadioEnabled() && targetRadio.checked && targetRadio.checkValidity() && radios.every(otherRadio => otherRadio.isConnected && (otherRadio === targetRadio || !otherRadio.checked)));
};
export const fillCheckboxField = async (checkboxes, values) => {
  if (!checkboxes?.length || !values?.length) return false;
  const getCheckboxLabel = checkbox => (checkbox.labels?.[0] || checkbox.closest("label") || checkbox.nextElementSibling)?.textContent?.trim() || "";
  const targetCheckboxes = values.map(value => {
    const matchedCheckboxes = checkboxes.filter(checkbox => isExactChoiceMatch(getCheckboxLabel(checkbox), value));
    return matchedCheckboxes.length === 1 ? matchedCheckboxes[0] : undefined;
  });
  if (targetCheckboxes.some(checkbox => !checkbox)) return false;
  const selectedCheckboxes = new Set(targetCheckboxes);
  const isCheckboxLocked = checkbox => !checkbox.isConnected || checkbox.disabled || checkbox.matches(":disabled");
  if (checkboxes.some(checkbox => !checkbox.isConnected || isCheckboxLocked(checkbox) && (selectedCheckboxes.has(checkbox) || checkbox.checked !== selectedCheckboxes.has(checkbox)))) return false;
  for (const checkbox of checkboxes) {
    if (!checkbox.isConnected || isCheckboxLocked(checkbox) && (selectedCheckboxes.has(checkbox) || checkbox.checked !== selectedCheckboxes.has(checkbox))) return false;
    if (checkbox.checked !== selectedCheckboxes.has(checkbox)) checkbox.click();
    checkbox.blur();
  }
  await delay(100);
  return checkboxes.every(checkbox => checkbox.isConnected && checkbox.checked === selectedCheckboxes.has(checkbox) && (!selectedCheckboxes.has(checkbox) || !isCheckboxLocked(checkbox)));
};
export const fillDateField = async (input, value) => {
  const isInputEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  if (!isInputEditable() || typeof value !== "string" || !value.trim()) return false;
  let normalizedDate = value.trim();
  if (/^\d{4}$/.test(normalizedDate)) normalizedDate += "-01-01";else if (/^\d{4}[-/]\d{2}$/.test(normalizedDate)) normalizedDate = normalizedDate.replace("/", "-") + "-01";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate)) return false;
  const parsedDate = new Date(normalizedDate + "T00:00:00Z");
  if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== normalizedDate) return false;
  input.focus();
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, normalizedDate);else input.value = normalizedDate;
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  input.blur();
  await delay(100);
  return isInputEditable() && input.value === normalizedDate && input.checkValidity();
};
export const blurPage = () => {
  const activeElement = document.activeElement as HTMLElement;
  if (activeElement) activeElement.blur();
};
export const uploadResume = async resumeInfo => {
  const fileInput = getFirstOrderedNode('//input[@id="file-input-0"]');
  if (fileInput) await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo));
};
const normalizeText = text => text?.replace(/\s+/g, " ").trim().toLowerCase() || "";
const isCoverLetterButton = button => {
  const buttonText = [button.getAttribute("attachment-label"), button.getAttribute("pasted-label"), button.getAttribute("aria-label"), button.textContent].map(normalizeText).filter(Boolean).join(" ");
  return buttonText.includes("cover letter");
};
const findCoverLetterButton = () => {
  const buttons = Array.from(document.querySelectorAll("button[jv-add-attachment], button[attachment-label], button[aria-label]"));
  return buttons.find(isCoverLetterButton) ?? null;
};
const getCoverLetterSection = (button = findCoverLetterButton()) => button?.closest(".jv-additional-files, .jv-apply-section") ?? null;
const getFileInputs = () => Array.from(document.querySelectorAll('input[type="file"]'));
const isResumeFileInput = input => input.id === "file-input-0";
const isCoverLetterFileInput = (input, section) => {
  if (isResumeFileInput(input)) return false;
  const inputText = [input.id, input.name, input.getAttribute("aria-label"), input.getAttribute("data-automation-id"), input.closest("[aria-label]")?.getAttribute("aria-label"), input.closest("label")?.textContent, input.closest(".jv-additional-files, .jv-apply-section")?.textContent].map(normalizeText).filter(Boolean).join(" ");
  return input.id === "file-input-1" || inputText.includes("cover letter") || !!section?.contains(input);
};
const findCoverLetterFileInput = (knownInputs = new Set(), button = findCoverLetterButton()) => {
  const section = getCoverLetterSection(button);
  const fileInputs = getFileInputs();
  const newInput = fileInputs.find(input => !knownInputs.has(input) && !isResumeFileInput(input));
  if (newInput) return newInput;
  const candidates = fileInputs.filter(input => isCoverLetterFileInput(input, section));
  return candidates.at(-1) ?? null;
};
export const getCoverLetterStatus = () => {
  const button = findCoverLetterButton();
  if (!button) return "";
  const section = getCoverLetterSection(button);
  const statusText = [section?.textContent, button.getAttribute("attachment-label"), button.getAttribute("pasted-label"), button.getAttribute("aria-label"), button.textContent].map(normalizeText).filter(Boolean).join(" ");
  return statusText.includes("optional") ? "optional" : "required";
};
export const hasCoverLetterSlot = () => getCoverLetterStatus() !== "";
export const waitForCoverLetterSlot = async () => await waitForCondition(() => hasCoverLetterSlot(), {
  timeout: 3000,
  interval: 100,
  observeTarget: document.body
});
const ensureCoverLetterFileInput = async () => {
  const button = findCoverLetterButton() as HTMLButtonElement;
  const existingInput = findCoverLetterFileInput(new Set(), button);
  if (existingInput) return existingInput;
  if (!button) return null;
  const knownInputs = new Set(getFileInputs());
  button.click();
  const hasAppeared = await waitForCondition(() => !!findCoverLetterFileInput(knownInputs, button), {
    timeout: 2000,
    interval: 50,
    observeTarget: getCoverLetterSection(button) ?? document.body
  });
  return hasAppeared ? findCoverLetterFileInput(knownInputs, button) : null;
};
export const uploadCoverLetter = async coverLetter => {
  const fileInput = await ensureCoverLetterFileInput();
  return !!fileInput && (await uploadFiles(fileInput, await fetchCoverLetterPdfAsBlob(coverLetter)));
};
export const uploadFiles = async (input, dataTransfer) => {
  try {
    if (input?.files) {
      input.files = dataTransfer.files;
      input.dispatchEvent(new Event("change", {
        bubbles: true,
        cancelable: false
      }));
      return true;
    }
  } catch (error) {
    console.error("Error uploading files:", error);
  }
  return false;
};
export const submitObserver = () => {};
export const hasUploadedResume = async () => {
  const resumeInput = getFirstOrderedNode('//input[@id="file-input-0"]');
  const resumeHeader = getFirstOrderedNode('//h3[@id="jv-resume-header"]');
  return !!(resumeInput && resumeHeader);
};
