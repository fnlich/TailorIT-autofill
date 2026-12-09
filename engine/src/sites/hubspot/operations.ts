import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { FillError } from "../../fill/shared/filler";
import { delay } from "../../utils/delay";
import { UPLOAD_SLOTS } from "../../constants/sites/hubspot";
const normalizeText = text => text?.replace(/\s+/g, " ").trim() || "";
const dispatchInputAndChange = element => {
  element.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  element.dispatchEvent(new Event("change", {
    bubbles: true
  }));
};
const setNativeInputValue = (input, value) => {
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (valueSetter) {
    valueSetter.call(input, value);
    return;
  }
  input.value = value;
};
const findVisiblePacItem = () => Array.from(document.querySelectorAll(".pac-container .pac-item")).find(pacItem => {
  if (!pacItem.isConnected || !pacItem.getClientRects().length) return false;
  for (let ancestor: any = pacItem; ancestor; ancestor = ancestor.parentElement) {
    if (ancestor.hidden || ancestor.getAttribute("aria-hidden") === "true" || ancestor.inert) return false;
    const computedStyle = window.getComputedStyle(ancestor);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden" || computedStyle.visibility === "collapse") return false;
  }
  return true;
});
const waitForPacItem = async (timeout = 1500) => {
  const startTime = Date.now();
  while (Date.now() - startTime < timeout) {
    const pacItem = findVisiblePacItem();
    if (pacItem) return pacItem;
    await delay(100);
  }
};
const simulateMouseClick = async element => {
  const rect = element.getBoundingClientRect();
  const mouseEventInit = {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2
  };
  element.dispatchEvent(new MouseEvent("mouseover", mouseEventInit));
  element.dispatchEvent(new MouseEvent("mousemove", mouseEventInit));
  element.dispatchEvent(new MouseEvent("mousedown", mouseEventInit));
  element.dispatchEvent(new MouseEvent("mouseup", mouseEventInit));
  element.dispatchEvent(new MouseEvent("click", mouseEventInit));
  await delay(100);
};
const dispatchKeyEvents = (element, key, keyCode) => {
  const keyboardEventInit = {
    key,
    code: key,
    keyCode,
    which: keyCode,
    bubbles: true,
    cancelable: true,
    composed: true
  };
  for (const eventType of ["keydown", "keypress", "keyup"]) {
    const keyboardEvent = new KeyboardEvent(eventType, keyboardEventInit);
    Object.defineProperty(keyboardEvent, "keyCode", {
      get: () => keyCode
    });
    Object.defineProperty(keyboardEvent, "which", {
      get: () => keyCode
    });
    element.dispatchEvent(keyboardEvent);
  }
};
const selectFirstSuggestionByKeyboard = async input => {
  input.focus();
  dispatchKeyEvents(input, "ArrowDown", 40);
  await delay(100);
  dispatchKeyEvents(input, "Enter", 13);
  await delay(300);
};
const dismissSuggestions = async input => {
  input.dispatchEvent(new FocusEvent("focusout", {
    bubbles: true
  }));
  input.blur();
  dispatchKeyEvents(input, "Escape", 27);
  await delay(100);
};
const isEditable = element => element.isConnected && !element.matches(":disabled") && !("readOnly" in element && element.readOnly) && element.getAttribute("aria-disabled") !== "true";
export async function fillInputTextField(input, value) {
  if (!input || typeof value !== "string" || !value || !isEditable(input)) return false;
  const probeInput = input.cloneNode();
  probeInput.value = value;
  if (probeInput.value !== value || !probeInput.validity.valid || probeInput.maxLength >= 0 && value.length > probeInput.maxLength || (input.focus(), !isEditable(input))) return false;
  const prototype = input.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
  dispatchInputAndChange(input);
  await delay(50);
  input.blur();
  await delay(30);
  return isEditable(input) && input.value === value && input.validity.valid && input.getAttribute("aria-invalid") !== "true";
}
export async function fillSearchField(rule, value) {
  const location = Array.isArray(value) ? value[0] : value;
  if (!rule.$input || !location) return;
  rule.$input.focus();
  setNativeInputValue(rule.$input, "");
  rule.$input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  await delay(30);
  setNativeInputValue(rule.$input, location);
  rule.$input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  rule.$input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  const pacItem = await waitForPacItem();
  if (!pacItem) throw new FillError("(Search) Could not find Location option");
  await selectFirstSuggestionByKeyboard(rule.$input);
  if (findVisiblePacItem()) {
    await simulateMouseClick(pacItem);
    await delay(300);
  }
  if (!rule.$input.value.trim()) throw new FillError("(Search) Failed to fill Location");
  if (findVisiblePacItem()) await dismissSuggestions(rule.$input);
  if (findVisiblePacItem()) throw new FillError("(Search) Location option did not commit");
}
export async function fillSelectField(rule, values) {
  const select = rule.$input;
  const value = values?.[0];
  if (!select || select.multiple || typeof value !== "string" || values.length !== 1 || !value || !isEditable(select)) return false;
  const normalizedValue = normalizeText(value).toLowerCase();
  const matchedOptions = Array.from(select.options).filter(option => {
    const optionText = normalizeText(option.textContent).toLowerCase();
    return !option.disabled && !(option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled) && (optionText === normalizedValue || option.value.toLowerCase() === normalizedValue);
  });
  if (matchedOptions.length !== 1) return false;
  const matchedOption = matchedOptions[0];
  return Array.from(select.options).filter(candidateOption => candidateOption.value === matchedOption.value).length === 1 && (select.focus(), !!isEditable(select) && (select.value = matchedOption.value, dispatchInputAndChange(select), await delay(50), select.blur(), await delay(30), isEditable(select) && matchedOption.isConnected && !matchedOption.disabled && !(matchedOption.parentElement instanceof HTMLOptGroupElement && matchedOption.parentElement.disabled) && matchedOption.selected && select.value === matchedOption.value && select.validity.valid && select.getAttribute("aria-invalid") !== "true"));
}
const getChoiceLabel = input => normalizeText(input.labels?.[0]?.textContent || input.closest("label")?.textContent || input.value).toLowerCase();
const isChoiceEnabled = input => input.isConnected && !input.matches(":disabled") && !input.closest('[aria-disabled="true"], [inert]');
export async function fillCheckboxField(rule, values) {
  const targetLabels = [...new Set((values || []).map(value => normalizeText(value).toLowerCase()).filter(Boolean))];
  const checkboxes = Array.from(rule.$checkboxs || []);
  if (!targetLabels.length || !checkboxes.length) return false;
  const targetCheckboxes = new Set();
  for (const targetLabel of targetLabels) {
    const matchedCheckboxes = checkboxes.filter(candidate => getChoiceLabel(candidate) === targetLabel);
    if (matchedCheckboxes.length !== 1) return false;
    targetCheckboxes.add(matchedCheckboxes[0]);
  }
  if (checkboxes.some(input => !input.isConnected || (targetCheckboxes.has(input) || input.checked !== targetCheckboxes.has(input)) && !isChoiceEnabled(input))) return false;
  for (const checkbox of checkboxes) if (checkbox.checked !== targetCheckboxes.has(checkbox)) {
    if (!isChoiceEnabled(checkbox)) return false;
    checkbox.click();
    checkbox.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(30);
  }
  await delay(100);
  return checkboxes.every(checkboxInput => checkboxInput.isConnected && checkboxInput.checked === targetCheckboxes.has(checkboxInput) && (!targetCheckboxes.has(checkboxInput) || isChoiceEnabled(checkboxInput)) && checkboxInput.checkValidity());
}
export async function fillRadioField(rule, values) {
  const targetLabels = [...new Set((values || []).map(value => normalizeText(value).toLowerCase()).filter(Boolean))];
  const radios = rule.$input;
  if (targetLabels.length !== 1 || !radios?.length) return false;
  const targetLabel = targetLabels[0];
  const matchedRadios = radios.filter(radio => getChoiceLabel(radio) === targetLabel || normalizeText(radio.value).toLowerCase() === targetLabel);
  if (matchedRadios.length !== 1) return false;
  const targetRadio = matchedRadios[0];
  return !!isChoiceEnabled(targetRadio) && (targetRadio.checked || (targetRadio.click(), targetRadio.dispatchEvent(new Event("change", {
    bubbles: true
  }))), await delay(100), isChoiceEnabled(targetRadio) && targetRadio.checked && targetRadio.checkValidity() && radios.every(radioInput => radioInput === targetRadio || !radioInput.checked));
}
export function getUploadSlotDom(slotName) {
  const slotConfig = UPLOAD_SLOTS[slotName];
  const slot = document.querySelector(slotConfig.slotSelector);
  const input = slot?.querySelector(slotConfig.inputSelector) ?? null;
  const uploadedValue = slot?.querySelector('[class*="sc-fAjcbJ"]') ?? null;
  const deleteButton = slot?.querySelector('[class*="sc-caSCKo"], [class*="sc-iRbamj"], svg') ?? null;
  return {
    slot,
    input,
    uploadedValue,
    deleteButton
  };
}
export function hasCoverLetterSlot() {
  return !!getUploadSlotDom("coverLetter").input;
}
export async function removeUploadedFile(slotName) {
  const {
    uploadedValue,
    deleteButton
  } = getUploadSlotDom(slotName);
  if (uploadedValue && normalizeText(uploadedValue.textContent)) {
    deleteButton?.click();
    await delay(100);
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const slotConfig = UPLOAD_SLOTS.resume;
  await removeUploadedFile("resume");
  const {
    input
  } = getUploadSlotDom("resume");
  if (input) await uploadFiles(input, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, slotConfig.fieldLabel, slotConfig.required);
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const slotConfig = UPLOAD_SLOTS.coverLetter;
  await removeUploadedFile("coverLetter");
  const {
    input
  } = getUploadSlotDom("coverLetter");
  if (input) await uploadFiles(input, await fetchCoverLetterPdfAsBlob(coverLetter), updateFieldRequiredStatus, updateFilledProgress, slotConfig.fieldLabel, slotConfig.required);
}
