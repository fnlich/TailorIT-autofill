import { STATE_MAP } from "../../constants/general";
import { isMatched, fetchCoverLetterPdfAsBlob, fetchPdfAsBlob } from "../../fill/methods/answer";
import { fillSelectField, triggerEvents, uploadFiles } from "../../fill/methods/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode, getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { normalizeFieldLabel } from "../../utils/field-label";
import { checkpoint } from "../../fill/methods/cancellation";
import { getRecruitingDocumentUploadSlot, getRecruitingCoverLetterStatus } from "./document-upload";
export { preclickAddButtons } from "../adp-shared/add-buttons";
import { STATE_LABEL_KEYS } from "../../constants/sites/adp-recruiting";
export async function preFillForm() {}
function getCurrentTextValue(rule) {
  if (rule.type !== FIELD_TYPE.TEXT) return "";
  const input = rule.$input;
  if (!input || typeof input.value !== "string" || input.disabled || input.readOnly) return "";
  const inputType = input.getAttribute?.("type")?.toLowerCase() || "";
  return ["hidden", "file", "button", "submit", "reset"].includes(inputType) ? "" : input.value.trim();
}
export function syncFilledTextProgressFromCurrentValues(rules, fieldStatus, updateFilledProgress) {
  const filledLabels = new Set((fieldStatus.filledFields || []).map(label => normalizeFieldLabel(label)));
  for (const rule of rules) {
    const normalizedLabel = normalizeFieldLabel(rule.label);
    if (!(!normalizedLabel || filledLabels.has(normalizedLabel)) && getCurrentTextValue(rule)) {
      updateFilledProgress(rule.label);
      filledLabels.add(normalizedLabel);
    }
  }
}
export async function fillCustomSelectField(selectElement, value, location) {
  const firstValue = Array.isArray(value) ? value[0] : value;
  const selectId = selectElement.getAttribute("id") || "";
  const fieldLabel = getSelectFieldLabel(selectElement);
  const ariaLabel = selectElement.getAttribute("aria-label") || "";
  if (isCountryField(fieldLabel, selectId, ariaLabel)) {
    const countryValue = normalizeRecruitingCountryValue(location.country);
    return !!countryValue && (selectElement?.tagName === "TABLE" ? fillDojoSelectField(selectElement, countryValue) : selectElement?.tagName === "SELECT" ? fillSelectField(selectElement, [countryValue]) : fillMdfSelectField(selectElement, countryValue));
  }
  if (isStateProvinceField(fieldLabel, selectId, ariaLabel)) {
    const stateValue = getRecruitingClientStateValue(location);
    return !!stateValue && (selectElement?.tagName === "TABLE" ? fillDojoSelectField(selectElement, stateValue, {
      retryNoMatch: true
    }) : selectElement?.tagName === "SELECT" ? fillSelectField(selectElement, [stateValue]) : fillMdfSelectField(selectElement, stateValue));
  }
  return selectElement?.tagName === "TABLE" ? fillDojoSelectField(selectElement, firstValue) : selectElement?.tagName === "SELECT" ? fillSelectField(selectElement, (Array.isArray(value) ? value : [value]).map(String)) : fillMdfSelectField(selectElement, firstValue);
}
function normalizeOptionText(text) {
  return text.replace(/[\u200B\u00a0]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
export function fillNativeMultiSelectField(select, values) {
  if (!select?.isConnected || !select.multiple || select.disabled) return false;
  const normalizedAnswers = values.map(value => normalizeOptionText(String(value ?? ""))).filter(Boolean);
  if (!normalizedAnswers.length) return false;
  const enabledOptions = Array.from(select.options).filter(option => option.value && !option.disabled);
  const matchedOptions = new Set();
  for (const answer of normalizedAnswers) {
    const exactMatch = enabledOptions.find(option => normalizeOptionText(option.text) === answer);
    const partialMatches = enabledOptions.filter(option => {
      const optionText = normalizeOptionText(option.text);
      return optionText.includes(answer) || answer.includes(optionText);
    });
    const matchedOption = exactMatch ?? (partialMatches.length === 1 ? partialMatches[0] : undefined);
    if (!matchedOption) {
      console.warn("[ADP Recruiting][MultiSelect] incomplete answer match", {
        optionCount: enabledOptions.length,
        answerCount: normalizedAnswers.length
      });
      return false;
    }
    matchedOptions.add(matchedOption);
  }
  for (const option of (select.focus(), Array.from(select.options))) option.selected = matchedOptions.has(option);
  select.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  select.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  select.blur();
  const selectedOptions = Array.from(select.selectedOptions);
  return select.isConnected && selectedOptions.length === matchedOptions.size && selectedOptions.every(selectedOption => matchedOptions.has(selectedOption));
}
export function normalizeRecruitingCountryValue(country) {
  const normalizedCountry = String(country ?? "").trim().toLowerCase();
  return normalizedCountry ? normalizedCountry === "canada" || normalizedCountry === "ca" ? "Canada" : normalizedCountry === "us" || normalizedCountry === "usa" || normalizedCountry === "united states" || normalizedCountry === "united states of america" ? "United States" : "" : "";
}
export function getRecruitingClientStateValue(location) {
  const state = String(location.state ?? "").trim();
  return state ? resolveStateName(state) || state : "";
}
function resolveStateName(state) {
  const trimmedState = state.trim();
  if (!trimmedState) return "";
  const stateCode = trimmedState.replace(/\./g, "").toUpperCase();
  if (STATE_MAP[stateCode]) return STATE_MAP[stateCode];
  const lowerState = trimmedState.toLowerCase();
  return Object.values(STATE_MAP).find(stateName => stateName.toLowerCase() === lowerState) || "";
}
function normalizeLabelKey(label) {
  return label.replace(/[^a-z]/gi, "").toLowerCase();
}
function isCountryField(fieldLabel, elementId, ariaLabel) {
  const labelKey = normalizeLabelKey(fieldLabel);
  return labelKey ? labelKey === "country" : [elementId, ariaLabel].some(candidate => normalizeLabelKey(candidate) === "country");
}
function isStateProvinceField(fieldLabel, elementId, ariaLabel) {
  const labelKey = normalizeLabelKey(fieldLabel);
  return labelKey ? STATE_LABEL_KEYS.includes(labelKey) : [elementId, ariaLabel].some(candidate => STATE_LABEL_KEYS.includes(normalizeLabelKey(candidate)));
}
function getSelectFieldLabel(element) {
  const validatedField = element.closest(".mdf-validated-field");
  const mdfLabelText = validatedField?.querySelector(".mdf-label")?.textContent?.trim() || "";
  if (mdfLabelText) return mdfLabelText;
  const elementWrapper = element.closest("div.element");
  const labelText = elementWrapper?.querySelector("label")?.textContent?.trim() || "";
  return labelText || "";
}
async function fillDojoSelectField(trigger, value, options: Record<string, any> = {}) {
  if (!trigger || !String(value || "").trim()) return false;
  const maxAttempts = options.retryNoMatch ? 3 : 1;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    trigger.focus();
    triggerEvents(trigger, ["mousedown", "mouseup", "click"]);
    await delay(attempt === 0 ? 250 : 350);
    let menuOptions = getDojoMenuOptions(trigger);
    if (menuOptions.length === 0) {
      triggerEvents(trigger, ["mousedown", "mouseup", "click"]);
      await delay(300);
      menuOptions = getDojoMenuOptions(trigger);
    }
    const selectResult = await selectDojoMenuOption(trigger, value, menuOptions);
    if (selectResult !== null) return selectResult;
    if (attempt < maxAttempts - 1) {
      await closeSelectDropdown(trigger);
      await delay(350);
    }
  }
  console.warn("[adp-recruiting][dojo-select] no-match", {
    triggerId: trigger.getAttribute("id") || "",
    value
  });
  return false;
}
async function selectDojoMenuOption(trigger, value, menuOptions) {
  for (const menuOption of menuOptions) {
    const optionText = menuOption.textContent?.trim();
    if (!isMatched(optionText, value)) continue;
    const clickTargets = getDojoMenuItemClickTargets(menuOption);
    for (const clickTarget of clickTargets) {
      triggerEvents(clickTarget, ["mousedown", "mouseup", "click"]);
      clickTarget.click();
      await delay(200);
      if (isDojoSelectValueApplied(trigger, value, optionText)) return true;
    }
    if (forceSetDojoStateValue(trigger, value, optionText)) return true;
    return false;
  }
  return null;
}
function getDojoMenuItemClickTargets(menuOption) {
  const candidates = [menuOption.closest("td.dijitMenuItemLabel"), menuOption.closest("tr"), menuOption].filter(Boolean);
  return candidates.filter((candidate, index) => candidates.indexOf(candidate) === index);
}
function isDojoSelectValueApplied(trigger, value, optionText = "") {
  const displayText = getDojoSelectDisplayText(trigger);
  return !(!displayText || /please\s+specify|select/i.test(displayText)) && (isMatched(displayText, optionText) || isMatched(displayText, value) || isMatched(optionText, displayText));
}
function getDojoSelectDisplayText(trigger) {
  const labelElement = Array.from(trigger.querySelectorAll(".dijitSelectLabel, .dijitButtonText, [role='option']")).find(node => node.textContent?.trim());
  return (labelElement?.textContent || trigger.textContent || "").trim();
}
function forceSetDojoStateValue(trigger, value, optionText = "") {
  const hiddenInput = trigger.querySelector('input[type="hidden"]');
  if (!hiddenInput) return false;
  const fieldLabel = getSelectFieldLabel(trigger);
  const inputName = hiddenInput.getAttribute("name") || "";
  const inputId = hiddenInput.getAttribute("id") || "";
  const triggerId = trigger.getAttribute("id") || "";
  const isStateField = [fieldLabel, inputName, inputId, triggerId].some(identifier => /state|province/i.test(identifier));
  if (!isStateField) return false;
  const stateName = resolveStateName(optionText || value);
  if (!stateName) return false;
  const stateCode = getStateCodeByName(stateName);
  if (!stateCode) return false;
  hiddenInput.value = stateCode;
  hiddenInput.setAttribute("value", stateCode);
  const innerLabel = trigger.querySelector(".dijitSelectLabel .label");
  if (innerLabel) innerLabel.textContent = stateName;
  const selectLabel = trigger.querySelector(".dijitSelectLabel");
  if (selectLabel) selectLabel.textContent = stateName;
  triggerEvents(hiddenInput, ["input", "change"]);
  triggerEvents(trigger, ["change", "blur"]);
  return isDojoSelectValueApplied(trigger, value, stateName);
}
function getStateCodeByName(stateName) {
  return Object.entries(STATE_MAP).find(([, name]) => name.toLowerCase() === stateName.trim().toLowerCase())?.[0] || "";
}
async function fillMdfSelectField(selectInput, value) {
  try {
    const sdfSelect = selectInput.closest("sdf-select-simple");
    if (sdfSelect) return await fillSdfSelectSimple(sdfSelect, value);
    const optionElements = await getSelectOptionsElement(selectInput, false);
    if (!optionElements) {
      console.error("No options found for select input:", selectInput, "options: ", optionElements);
      return false;
    }
    for (const optionElement of (optionElements as Iterable<HTMLElement>)) {
      const optionText = optionElement.textContent?.trim();
      if (isMatched(optionText, value)) {
        optionElement.dispatchEvent(new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          view: window
        }));
        optionElement.click();
        await delay(200);
        return true;
      }
    }
    return false;
  } finally {
    await closeSelectDropdown(selectInput);
  }
}
async function fillSdfSelectSimple(sdfSelect, value) {
  try {
    const input = sdfSelect.querySelector("input");
    if (!input) return false;
    input.focus();
    await delay(100);
    input.click();
    await delay(300);
    const menuId = input.getAttribute("aria-controls");
    let menu = null;
    if (menuId) menu = document.getElementById(menuId);
    if (!menu) {
      const menus = Array.from(document.querySelectorAll<HTMLElement>("menu[role='menu'], ul[role='menu']"));
      const visibleMenus = menus.filter(menuElement => menuElement.offsetParent !== null && menuElement.style.display !== "none");
      if (visibleMenus.length > 0) menu = visibleMenus[visibleMenus.length - 1];
    }
    if (!menu) return false;
    const menuItems = menu.querySelectorAll("li[role='menuitem'], li[role='option'], [role='menuitem'], [role='option']");
    for (const menuItem of menuItems) {
      const itemElement = menuItem;
      if (itemElement.offsetParent === null) continue;
      const itemText = itemElement.textContent?.trim() || "";
      if (isMatched(itemText, value)) {
        itemElement.focus();
        await delay(50);
        itemElement.click();
        await delay(200);
        return true;
      }
    }
    return false;
  } catch (error) {
    console.error("Error filling sdf-select-simple:", error);
    return false;
  }
}
function getResumeUploadContainer() {
  return getRecruitingDocumentUploadSlot("resume")?.container || null;
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const uploadSlot = getRecruitingDocumentUploadSlot("cover-letter");
  if (!uploadSlot) {
    console.info("[ADP Recruiting][Documents] cover letter input unavailable");
    throw Error("Could not find cover letter upload input");
  }
  const isRequired = getRecruitingCoverLetterStatus() === "required";
  console.info("[ADP Recruiting][Documents] uploading cover letter", {
    required: isRequired
  });
  const previousDocLink = uploadSlot.container.querySelector(".docLink a");
  const previousDocLinkHtml = previousDocLink?.outerHTML || "";
  const wasChecked = !!uploadSlot.container.querySelector(".docBoxChecked");
  const dataTransfer = await fetchCoverLetterPdfAsBlob(coverLetter);
  checkpoint();
  if (!dataTransfer.files.length) throw Error("Cover letter download returned no file");
  await uploadFiles(uploadSlot.input, dataTransfer, updateFieldRequiredStatus, () => {}, "Cover Letter", isRequired);
  for (let attempt = 0; attempt < 75; attempt++) {
    checkpoint();
    const currentSlot = getRecruitingDocumentUploadSlot("cover-letter");
    const currentDocLink = currentSlot?.container.querySelector(".docLink a");
    const isChecked = !!currentSlot?.container.querySelector(".docBoxChecked");
    const hasDocLinkChanged = !wasChecked || currentDocLink !== previousDocLink || (currentDocLink?.outerHTML || "") !== previousDocLinkHtml;
    if (isChecked && currentDocLink && hasDocLinkChanged) {
      updateFilledProgress("Cover Letter");
      console.info("[ADP Recruiting][Documents] cover letter upload confirmed");
      return;
    }
    await delay(200);
  }
  console.info("[ADP Recruiting][Documents] cover letter upload not confirmed", {
    inputHasFile: !!(uploadSlot.input as HTMLInputElement).files?.length
  });
  throw Error("Cover letter upload confirmation timed out");
}
export function hasResumeUploadInput() {
  return !!getResumeUploadContainer()?.querySelector('input[type="file"]');
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const container = getResumeUploadContainer();
  if (!container) throw Error("Could not find resume upload container");
  const fileInput = container.querySelector('input[type="file"]');
  if (!fileInput) throw Error("Could not find resume upload input");
  await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
}
export async function addSingleEmploymentSection() {
  const addButton = getFirstOrderedNode('.//div[@id="theAddRepeatButton"]') as HTMLElement;
  return addButton ? (addButton.focus(), await delay(100), addButton.click(), await delay(500), true) : (console.warn("Add Employer button not found"), false);
}
export function getVisibleEmploymentCount() {
  const repeatSections = getOrderedNodesSafe('.//div[starts-with(@id, "_eformrender_repeat_")]', document);
  const visibleSections = repeatSections.filter(section => {
    const computedStyle = window.getComputedStyle(section);
    return computedStyle.display !== "none";
  });
  return visibleSections.length;
}
export async function fillRadioGroupField(rule, values) {
  const answer = values?.[0];
  if (!answer) return false;
  const radioRule = rule;
  if (radioRule.$radios && radioRule.$radios.length > 0) {
    const radios = Array.from(radioRule.$radios);
    const exactMatches = radios.filter(radio => isRadioOptionMatched(radio.closest("label")?.textContent?.trim() || "", radio.value || "", answer, true));
    for (const radio of exactMatches.length ? exactMatches : radios) {
      const labelText = radio.closest("label")?.textContent?.trim() || "";
      const radioValue = radio.value || "";
      const isMatch = isRadioOptionMatched(labelText, radioValue, answer);
      if (!isMatch) continue;
      if (!isRadioVisible(radio)) return false;
      if (isRadioChecked(radio)) return true;
      try {
        radio.focus();
      } catch (error) {}
      await delay(50);
      radio.click();
      await delay(100);
      if (isRadioChecked(radio)) return true;
      const label = radio.closest("label");
      if (label && (label.click(), await delay(50), isRadioChecked(radio))) return true;
      return false;
    }
  }
  const radioParent = rule.$radioParent || document;
  const sdfRadioButtons = Array.from(radioParent.querySelectorAll("sdf-radio-button"));
  const exactSdfMatches = sdfRadioButtons.filter(sdfRadio => isRadioOptionMatched(sdfRadio.getAttribute("label") || "", sdfRadio.getAttribute("value") || "", answer, true));
  for (const sdfRadio of exactSdfMatches.length ? exactSdfMatches : sdfRadioButtons) {
    const sdfLabel = sdfRadio.getAttribute("label") || "";
    const sdfValue = sdfRadio.getAttribute("value") || "";
    const isSdfMatch = isRadioOptionMatched(sdfLabel, sdfValue, answer);
    if (isSdfMatch) {
      if (!isRadioVisible(sdfRadio)) return false;
      const isChecked = sdfRadio.getAttribute("aria-checked") === "true";
      if (isChecked) return true;
      sdfRadio.focus();
      await delay(50);
      sdfRadio.click();
      await delay(100);
      const innerRadio = sdfRadio.querySelector('input[type="radio"]');
      if (innerRadio && !innerRadio.checked) {
        innerRadio.click();
        await delay(50);
      }
      return sdfRadio.getAttribute("aria-checked") === "true" || !!innerRadio && isRadioChecked(innerRadio);
    }
  }
  return false;
}
function isRadioChecked(radio) {
  return radio.checked || radio.getAttribute("aria-checked") === "true";
}
function isRadioVisible(radio) {
  const label = radio.closest("label");
  const elements = [label, radio].filter(Boolean);
  const rects = elements.map(element => element.getBoundingClientRect?.()).filter(Boolean);
  if (rects.length > 0 && rects.every(rect => rect.width <= 0 || rect.height <= 0)) return false;
  const getStyle = globalThis.window?.getComputedStyle;
  return !getStyle || elements.every(element => {
    const computedStyle = getStyle(element);
    return computedStyle.display !== "none" && computedStyle.visibility !== "hidden";
  });
}
function isRadioOptionMatched(labelText, optionValue, answer, exactOnly = false) {
  const normalizedLabel = normalizeRadioText(labelText);
  const normalizedValue = normalizeRadioText(optionValue);
  const normalizedAnswer = normalizeRadioText(answer);
  return !!normalizedAnswer && (normalizedLabel === normalizedAnswer || normalizedValue === normalizedAnswer || isMatched(labelText, answer) || isMatched(optionValue, answer) || !exactOnly && containsAllTokens(normalizedLabel, normalizedAnswer));
}
function normalizeRadioText(text) {
  return String(text || "").replace(/[^a-zA-Z0-9\s]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function containsAllTokens(labelText, answerText) {
  const labelTokens = new Set(tokenize(labelText));
  const answerTokens = tokenize(answerText);
  return !(answerTokens.length < 2) && !(labelTokens.size < 2) && answerTokens.every(token => labelTokens.has(token));
}
function tokenize(text) {
  return text.split(/\s+/).map(token => token.trim()).filter(token => token.length > 1);
}
export async function getSelectOptionsElement(selectInput, shouldClose = true) {
  try {
    selectInput.focus?.();
    selectInput.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      view: window
    }));
    await delay(300);
    const ariaExpanded = selectInput.getAttribute("aria-expanded");
    if (ariaExpanded === "false") console.error("Dropdown is not open, unable to get options.", selectInput);
    const listboxId = selectInput?.getAttribute("aria-controls");
    let optionElements = listboxId ? Array.from(document.querySelectorAll(`#${listboxId} .MDFSelectBox__option, #${listboxId} .vdl-list__option`)).filter(optionElement => !!optionElement.textContent?.trim()) : [];
    if (optionElements.length === 0) optionElements = getDojoMenuOptions(selectInput);
    if (optionElements.length === 0) return null;
    return optionElements;
  } finally {
    if (shouldClose) await closeSelectDropdown(selectInput);
  }
}
function getDojoMenuOptions(trigger) {
  const triggerId = trigger.getAttribute("id") || "";
  const ownedMenuId = trigger.getAttribute("aria-owns") || "";
  if (!triggerId && !ownedMenuId) return [];
  const selectors = [ownedMenuId ? `#${ownedMenuId} td.dijitMenuItemLabel .label, #${ownedMenuId} td.dijitMenuItemLabel` : "", `table[aria-labelledby="${triggerId}"] td.dijitMenuItemLabel .label`, `table[aria-labelledby="${triggerId}"] td.dijitMenuItemLabel`, `#${triggerId}_menu td.dijitMenuItemLabel .label`, `#${triggerId}_menu td.dijitMenuItemLabel`, '.dijitPopup[style*="visibility: visible"] td.dijitMenuItemLabel .label', '.dijitPopup[style*="visibility: visible"] td.dijitMenuItemLabel'];
  for (const selector of selectors) {
    if (!selector) continue;
    const visibleOptions = Array.from(document.querySelectorAll(selector)).filter(optionElement => {
      if (!optionElement.textContent?.trim()) return false;
      const popup = optionElement.closest(".dijitPopup");
      if (!popup) return true;
      const popupStyle = window.getComputedStyle(popup);
      return popupStyle.display !== "none" && popupStyle.visibility !== "hidden";
    });
    if (visibleOptions.length > 0) return visibleOptions;
  }
  return [];
}
async function closeSelectDropdown(element) {
  const focusOutEvent = typeof FocusEvent === "function" ? new FocusEvent("focusout", {
    bubbles: true,
    cancelable: true,
    view: window
  }) : new Event("focusout", {
    bubbles: true,
    cancelable: true
  });
  element.dispatchEvent(focusOutEvent);
  await delay(100);
}
