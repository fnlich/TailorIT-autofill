import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import dayjs from "dayjs";
import { fillCheckbox } from "../../fill/crawler/utils/checkbox";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { findMatchOption } from "../../fill/crawler/utils/select";
import { createSectionResultReporter, fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { triggerEvents, uploadFiles } from "../../fill/methods/dom";
import { SEARCH_INPUT_TIMEOUT_MS, SEARCH_INPUT_POLL_INTERVAL_MS, INTERVAL_MS } from "../../constants/sites/paycomonline-v3";
import { WAIT_FOR_DOM_STABLE_MAX_ATTEMPTS } from "../../constants/sites/shared";
export { fillCheckBoxesField, fillSelectField } from "../../fill/methods/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { setSectionResultFocusRules } from "../../core/dom";
import { SkippedError, checkpoint } from "../../fill/methods/cancellation";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { isPaycomMainGeographicCountryButton, findPaycomGeographicCountryOption, isPaycomGeographicCountrySelectionMatch, formatPaycomGeographicCountrySearch } from "./geographic-country";
import { getPaycomPhoneCountryCodeSearchCandidates, getPaycomPhoneCountryDialCode, isPaycomPhoneCountrySelectionMatch, waitForPaycomPhoneCountryOption } from "./phone-country";
import { getPaycomFileUploadInput } from "./file-upload";
import { dismissPaycomResumeParserDialog } from "./start-application-dialog";
import { readPaycomAgreementState } from "./agreement";
export { getPaycomAgreementState, isPaycomAgreementCheckbox, readPaycomAgreementState } from "./agreement";
export function getPaycomCoverLetterStatus() {
  return getPaycomFileUploadInput("coverLetter") ? "optional" : "";
}
function isInputValueMatch(input, expectedValue) {
  if (input.value === expectedValue) return true;
  if (input.tagName !== "INPUT" || !input.closest(".uiLibIntPhone") || !input.getAttribute("data-testid")?.endsWith("internationalphonenumbers")) return false;
  const normalizePhone = text => text.replace(/[\s()+.\-]/g, "");
  const normalizedExpected = normalizePhone(expectedValue);
  return /^\d+$/.test(normalizedExpected) && normalizePhone(input.value) === normalizedExpected;
}
export async function fillInputTextField(element, value) {
  if (!element || typeof value !== "string" || !value.trim()) return false;
  if (element.tagName === "IFRAME") {
    try {
      const iframe = element;
      const iframeDocument = iframe.contentDocument || iframe.contentWindow?.document;
      const isEditorEditable = () => iframe.isConnected && !iframe.closest('[aria-disabled="true"], fieldset[disabled]') && !!iframeDocument?.body && !iframeDocument.body.closest('[aria-disabled="true"]') && (iframeDocument.designMode === "on" || iframeDocument.body.isContentEditable);
      if (!isEditorEditable()) return false;
      if (iframeDocument && iframeDocument.body) {
        await delay(50);
        if (!isEditorEditable()) return false;
        iframe.contentWindow?.focus();
        iframeDocument.body.focus();
        iframeDocument.body.innerHTML = "";
        if (iframeDocument.designMode === "on" || iframeDocument.body.contentEditable === "true") iframeDocument.execCommand("insertText", false, value);else iframeDocument.body.innerText = value;
        iframeDocument.body.dispatchEvent(new Event("input", {
          bubbles: true
        }));
        iframeDocument.body.dispatchEvent(new Event("change", {
          bubbles: true
        }));
        iframeDocument.body.dispatchEvent(new Event("blur", {
          bubbles: true
        }));
        await delay(50);
        return isEditorEditable() && iframeDocument.body.textContent === value;
      }
    } catch (error) {
      console.error("Failed to fill iframe editor:", error);
    }
    return false;
  }
  const input = element;
  const isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly && input.getAttribute("aria-disabled") !== "true";
  const isValueAcceptable = () => {
    const probeInput = input.cloneNode(false);
    probeInput.value = value;
    return probeInput.value === value && probeInput.checkValidity() && (input.maxLength < 0 || value.length <= input.maxLength);
  };
  return !!(isEditable() && isValueAcceptable()) && (await delay(50), !!(isEditable() && isValueAcceptable()) && (triggerEvents(element, ["focus", "click"]), await delay(50), !!(isEditable() && isValueAcceptable()) && (await fillDefaultInputField(element, value), element.dispatchEvent(new Event("input", {
    bubbles: true
  })), element.dispatchEvent(new Event("change", {
    bubbles: true
  })), element.dispatchEvent(new Event("blur", {
    bubbles: true
  })), await delay(50), isEditable() && isInputValueMatch(input, value) && input.checkValidity() && input.getAttribute("aria-invalid") !== "true")));
}
function isValidCalendarDate(dateString) {
  const trimmedDate = dateString.trim();
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:$|T)/.exec(trimmedDate);
  const usMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmedDate);
  if (!isoMatch && !usMatch) return true;
  const [year, month, day] = isoMatch ? isoMatch.slice(1).map(Number) : [Number(usMatch[3]), Number(usMatch[1]), Number(usMatch[2])];
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
export async function fillPaycomDateGroup(rule, value) {
  const container = rule.$input;
  if (!container || !value || !isValidCalendarDate(value)) return false;
  const date = dayjs(value);
  if (!date.isValid()) return;
  const dateInputs = getOrderedNodesSafe(".//input | .//select", container);
  let monthInput = null;
  let dayInput = null;
  let yearInput = null;
  const hasHint = (element, keyword) => {
    const hintText = (element.getAttribute("placeholder") || element.getAttribute("aria-label") || element.getAttribute("name") || "").toLowerCase();
    return hintText.includes(keyword);
  };
  for (const input of dateInputs) if (hasHint(input, "month")) monthInput = input;else if (hasHint(input, "day")) dayInput = input;else if (hasHint(input, "year")) yearInput = input;
  if (!(monthInput && dayInput && yearInput)) if (dateInputs.length === 3) {
    if (!monthInput) monthInput = dateInputs[0];
    if (!dayInput) dayInput = dateInputs[1];
    if (!yearInput) yearInput = dateInputs[2];
  } else if (dateInputs.length === 2) {
    if (!monthInput) monthInput = dateInputs[0];
    if (!yearInput) yearInput = dateInputs[1];
  } else if (!(dateInputs.length !== 1 || yearInput)) yearInput = dateInputs[0];
  const isEditable = element => element.isConnected && !element.matches(":disabled") && !element.closest('[aria-disabled="true"]') && !(element instanceof HTMLInputElement && element.readOnly);
  const partInputs = [monthInput, dayInput, yearInput].filter(Boolean);
  if (!yearInput || !partInputs.every(isEditable)) return false;
  if (monthInput) {
    if (!partInputs.every(isEditable)) return false;
    await fillDatePart(monthInput, date.format("MM"));
  }
  if (dayInput) {
    if (!partInputs.every(isEditable)) return false;
    await fillDatePart(dayInput, date.format("DD"));
  }
  if (yearInput) {
    if (!partInputs.every(isEditable)) return false;
    await fillDatePart(yearInput, date.format("YYYY"));
  }
  const isPartValueMatch = (element, expectedValue, allowMonthName = false) => {
    if (!element) return false;
    const currentValue = element.value?.trim() || "";
    const selectedText = element.tagName === "SELECT" && element.options[element.selectedIndex]?.text?.trim() || "";
    return currentValue === expectedValue || /^\d+$/.test(currentValue) && Number(currentValue) === Number(expectedValue) || allowMonthName && selectedText.toLowerCase() === date.format("MMMM").toLowerCase();
  };
  return partInputs.every(isEditable) && (!monthInput || isPartValueMatch(monthInput, date.format("MM"), true)) && isPartValueMatch(yearInput, date.format("YYYY")) && (!dayInput || isPartValueMatch(dayInput, date.format("DD")));
}
async function fillDatePart(element, value) {
  if (element.tagName === "SELECT") {
    const options = element.options;
    let isMatched = false;
    for (let i = 0; i < options.length; i++) {
      const option = options[i];
      if (option.value === value || isExactChoiceMatch(option.text, value) || value.startsWith("0") && option.value === value.replace(/^0/, "")) {
        element.value = option.value;
        isMatched = true;
        break;
      }
    }
    if (!isMatched) element.value = value;
    element.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  } else await fillDefaultInputField(element, value);
}
export async function fillPaycomListbox(rule, value) {
  const listboxButton = rule.$input;
  if (!listboxButton) return;
  triggerEvents(listboxButton, ["mousedown", "mouseup", "click"]);
  await delay(300);
  const listboxId = listboxButton.getAttribute("aria-controls");
  let listbox = null;
  for (let attempt = 0; attempt < 3 && (!(listbox = listboxId ? document.getElementById(listboxId) : getFirstOrderedNodeSafe("//ul[@role='listbox'] | //div[@role='listbox']")) || listbox.offsetParent === null); attempt++) await delay(200);
  if (listbox) {
    const options = getOrderedNodesSafe(".//li[@role='option'] | .//div[@role='option']", listbox);
    const matchedOption = findMatchOption(options, value);
    if (matchedOption) triggerEvents(matchedOption, ["mousedown", "mouseup", "click"]);
  }
  await delay(100);
}
export function isPaycomPhoneCountryCodeButton(element) {
  return element instanceof HTMLButtonElement && element.getAttribute("data-testid") === "international-phone-button";
}
function isElementVisible(element) {
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
}
function getVisibleCountryListItems() {
  return Array.from(document.querySelectorAll('li[data-testid^="country-list-item-"]')).filter(isElementVisible);
}
function findVisibleSearchInput() {
  return Array.from(document.querySelectorAll('input[data-testid="searchsearchinput"], input[placeholder="Search"]')).find(isElementVisible) || null;
}
async function waitForSearchInput() {
  const deadline = Date.now() + SEARCH_INPUT_TIMEOUT_MS;
  for (;;) {
    const searchInput = findVisibleSearchInput();
    if (searchInput) return searchInput;
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) return null;
    await delay(Math.min(SEARCH_INPUT_POLL_INTERVAL_MS, remainingMs));
  }
}
export async function fillPaycomPhoneCountryCode(rule, value, profileCountry) {
  const countryCodeButton = rule.$input;
  if (!isPaycomPhoneCountryCodeButton(countryCodeButton) || !value) return false;
  const searchCandidates = getPaycomPhoneCountryCodeSearchCandidates(value, profileCountry);
  if (searchCandidates.length === 0) return false;
  const dialCode = getPaycomPhoneCountryDialCode(value);
  if (isPaycomPhoneCountrySelectionMatch(countryCodeButton, value, profileCountry)) return true;
  triggerEvents(countryCodeButton, ["mousedown", "mouseup", "click"]);
  const initialSearchInput = await waitForSearchInput();
  for (const candidate of (console.info("[Paycom-v3][phone-country] opened selector", {
    candidateCount: searchCandidates.length,
    dialCode,
    searchReady: !!initialSearchInput
  }), searchCandidates)) {
    const searchInput = initialSearchInput ? await waitForSearchInput() : null;
    if (searchInput) await fillInputTextField(searchInput, candidate);
    const option = await waitForPaycomPhoneCountryOption({
      getOptions: getVisibleCountryListItems,
      value,
      profileCountry,
      timeoutMs: searchInput ? undefined : 0
    });
    if (option) {
      triggerEvents(option, ["mousedown", "mouseup", "click"]);
      await delay(300);
      const isSelected = !dialCode || isPaycomPhoneCountrySelectionMatch(countryCodeButton, value, profileCountry);
      console.info("[Paycom-v3][phone-country] selection result", {
        candidate,
        dialCode,
        selected: isSelected
      });
      return isSelected;
    }
    console.warn("[Paycom-v3][phone-country] exact option not ready", {
      candidate,
      dialCode,
      searchReady: !!searchInput
    });
  }
  return false;
}
export async function clickCheckboxOuterIDButton(button) {
  if (button) {
    triggerEvents(button, ["mousedown", "mouseup", "click"]);
    await delay(100);
  }
}
export async function fillPaycomRadioGroup(rule, value) {
  const radioParent = rule.$radioParent;
  if (!radioParent?.isConnected || typeof value !== "string" || !value.trim()) return false;
  const radios = getOrderedNodesSafe(".//input[@type='radio']", radioParent);
  if (!radios.length) return false;
  const isSelectable = radio => radio.isConnected && radioParent.contains(radio) && !radio.matches(":disabled") && radio.getAttribute("aria-disabled") !== "true";
  const matchedRadio = findExactChoice(radios.filter(isSelectable), value, radio => {
    const labels = Array.from(radio.labels || []).filter(label => radioParent.contains(label));
    return labels.map(labelElement => labelElement.textContent || "").join(" ") || radio.value;
  }, radio => radio.value);
  return !(!matchedRadio && rule.label.toLowerCase().includes("acknowledge")) && !!matchedRadio && (await delay(50), !!isSelectable(matchedRadio) && (matchedRadio.checked || matchedRadio.click(), matchedRadio.blur(), await delay(100), isSelectable(matchedRadio) && matchedRadio.checked && matchedRadio.checkValidity() && matchedRadio.getAttribute("aria-invalid") !== "true" && !radios.some(radio => radio !== matchedRadio && radio.checked)));
}
export async function fillPaycomSelect(rule, value) {
  const select = rule.$input;
  if (!select || typeof value !== "string" || !value.trim()) return false;
  const isSelectEnabled = () => select.isConnected && !select.matches(":disabled") && select.getAttribute("aria-disabled") !== "true";
  const isOptionSelectable = option => option.isConnected && option.parentElement?.closest("select") === select && !option.disabled && !(option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled);
  if (!isSelectEnabled() || (await delay(50), !isSelectEnabled()) || (triggerEvents(select, ["focus", "click"]), await delay(50), !isSelectEnabled())) return false;
  const options = Array.from(select.options);
  const matchedOptions = options.filter(option => isExactChoiceMatch(option.value, value) || isExactChoiceMatch(option.text, value));
  if (matchedOptions.length > 1) return false;
  let matchedOption = matchedOptions[0];
  if (!matchedOption && /^\d+$/.test(value.trim())) matchedOption = options[Number(value)];
  if (!matchedOption || !isOptionSelectable(matchedOption)) return false;
  const nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
  return !!nativeValueSetter && (nativeValueSetter.call(select, matchedOption.value), triggerEvents(select, ["change", "input", "blur"]), await delay(100), isSelectEnabled() && isOptionSelectable(matchedOption) && matchedOption.selected && select.value === matchedOption.value && select.checkValidity() && select.getAttribute("aria-invalid") !== "true");
}
function getMainGeographicCountryButton() {
  const buttons = Array.from(document.querySelectorAll('button[aria-label*="Country combo box"]')).filter(isPaycomMainGeographicCountryButton);
  return buttons.length === 1 ? buttons[0] : null;
}
function findGeographicCountrySearchInput() {
  return Array.from(document.querySelectorAll('input[data-testid="searchsearchinput"], input[placeholder="Search"]')).find(isElementVisible) ?? null;
}
function getGeographicCountryOptions() {
  return Array.from(document.querySelectorAll('li[data-testid^="country-list-item-"]')).filter(isElementVisible);
}
function closeGeographicCountryDropdown(button) {
  triggerEvents(button, ["mousedown", "mouseup", "click"]);
}
async function restoreGeographicCountry(button, previousCountry) {
  if (!previousCountry) return false;
  triggerEvents(button, ["mousedown", "mouseup", "click"]);
  await delay(300);
  const searchInput = findGeographicCountrySearchInput();
  if (!searchInput) return false;
  await fillInputTextField(searchInput, previousCountry);
  await delay(300);
  const option = findPaycomGeographicCountryOption(getGeographicCountryOptions(), previousCountry);
  if (!option) return false;
  triggerEvents(option, ["mousedown", "mouseup", "click"]);
  await delay(400);
  const countryButton = getMainGeographicCountryButton();
  return !!(countryButton && isPaycomGeographicCountrySelectionMatch(countryButton, previousCountry));
}
export async function fillPaycomGeographicCountry(country) {
  const searchText = formatPaycomGeographicCountrySearch(country);
  if (!searchText) {
    console.info("[Paycom-v3] Geographic Country prefill skipped", {
      reason: "country-empty"
    });
    return false;
  }
  const countryButton = getMainGeographicCountryButton();
  if (!countryButton) {
    console.warn("[Paycom-v3] Geographic Country prefill skipped", {
      reason: "control-missing-or-ambiguous"
    });
    return false;
  }
  if (isPaycomGeographicCountrySelectionMatch(countryButton, country)) return true;
  const previousCountryText = countryButton.textContent?.trim() || "";
  triggerEvents(countryButton, ["mousedown", "mouseup", "click"]);
  await delay(300);
  const searchInput = findGeographicCountrySearchInput();
  if (!searchInput) {
    closeGeographicCountryDropdown(countryButton);
    console.warn("[Paycom-v3] Geographic Country prefill failed", {
      reason: "search-unavailable"
    });
    return false;
  }
  await fillInputTextField(searchInput, searchText);
  await delay(300);
  const option = findPaycomGeographicCountryOption(getGeographicCountryOptions(), country);
  if (!option) {
    closeGeographicCountryDropdown(countryButton);
    console.warn("[Paycom-v3] Geographic Country prefill failed", {
      reason: "option-unmatched-or-ambiguous"
    });
    return false;
  }
  triggerEvents(option, ["mousedown", "mouseup", "click"]);
  await delay(400);
  const updatedButton = getMainGeographicCountryButton();
  const isSelected = !!(updatedButton && isPaycomGeographicCountrySelectionMatch(updatedButton, country));
  if (!isSelected) {
    const isRestored = await restoreGeographicCountry(updatedButton || countryButton, previousCountryText);
    console.warn("[Paycom-v3] Geographic Country prefill failed", {
      reason: isRestored ? "commit-readback-mismatch-restored" : "commit-readback-mismatch-rollback-failed"
    });
  }
  return isSelected;
}
export async function waitForDOMStable() {
  for (let attempt = 0; attempt < WAIT_FOR_DOM_STABLE_MAX_ATTEMPTS; attempt++) {
    await delay(INTERVAL_MS);
    const employmentCityInput = document.getElementById("employment-city-field-1") as HTMLInputElement;
    const isCityReady = employmentCityInput && employmentCityInput.tagName === "INPUT" && employmentCityInput.type === "text" && !employmentCityInput.disabled;
    let employmentStateSelect: any = document.getElementById("employment-state-field-1");
    if (employmentStateSelect && employmentStateSelect.tagName !== "SELECT") employmentStateSelect = employmentStateSelect.querySelector("select");
    const isStateReady = employmentStateSelect && employmentStateSelect.tagName === "SELECT" && employmentStateSelect.options && employmentStateSelect.options.length > 10 && !employmentStateSelect.disabled;
    if (isCityReady && isStateReady) return true;
    if ((!employmentCityInput || !employmentStateSelect) && attempt > 10) {
      const educationCityInput = document.getElementById("education-city-field-1") as HTMLInputElement;
      let educationStateSelect: any = document.getElementById("education-state-field-1");
      if (educationStateSelect && educationStateSelect.tagName !== "SELECT") educationStateSelect = educationStateSelect.querySelector("select");
      const isEducationCityReady = educationCityInput && educationCityInput.tagName === "INPUT" && !educationCityInput.disabled;
      const isEducationStateReady = educationStateSelect && educationStateSelect.tagName === "SELECT" && educationStateSelect.options && educationStateSelect.options.length > 10 && !educationStateSelect.disabled;
      if (isEducationCityReady && isEducationStateReady) return true;
    }
  }
  return false;
}
export async function expandForm(answer) {
  if (answer.education && answer.education.length > 0) {
    const existingEducationCount = countEducationEntries();
    const educationCount = answer.education.length;
    if (educationCount > existingEducationCount) for (let i = 0; i < educationCount - existingEducationCount; i++) {
      await addEducationEntry();
      await delay(300);
    }
  }
  if (answer.workExperience && answer.workExperience.length > 0) {
    const existingEmploymentCount = countEmploymentEntries();
    const employmentCount = answer.workExperience.length;
    if (employmentCount > existingEmploymentCount) for (let j = 0; j < employmentCount - existingEmploymentCount; j++) {
      await addEmploymentEntry();
      await delay(300);
    }
  }
  await delay(500);
}
function countEducationEntries() {
  const section = document.getElementById("education-section");
  if (!section) return 0;
  const headings = getOrderedNodesSafe(".//h3[contains(text(), 'Institution #')]", section);
  if (headings.length === 0) {
    const firstInput = getFirstOrderedNodeSafe(".//input", section);
    return firstInput ? 1 : 0;
  }
  return headings.length;
}
function countEmploymentEntries() {
  const section = document.getElementById("employment-section");
  if (!section) return 0;
  const headings = getOrderedNodesSafe(".//h3[contains(text(), 'Employer #')]", section);
  if (headings.length === 0) {
    const firstInput = getFirstOrderedNodeSafe(".//input", section);
    return firstInput ? 1 : 0;
  }
  return headings.length;
}
async function addEducationEntry() {
  const section = document.getElementById("education-section");
  if (!section) return;
  const addButton = getFirstOrderedNodeSafe(".//button[.//h4[contains(text(), 'Add Institution')]] | .//button[contains(., 'Add Institution')]", section);
  if (addButton) triggerEvents(addButton, ["mousedown", "mouseup", "click"]);
}
async function addEmploymentEntry() {
  const section = document.getElementById("employment-section");
  if (!section) return;
  const addButton = getFirstOrderedNodeSafe(".//button[.//h4[contains(text(), 'Add Employer')]] | .//button[contains(., 'Add Employer')]", section);
  if (addButton) triggerEvents(addButton, ["mousedown", "mouseup", "click"]);
}
export async function fillEducation(answer, callbacks) {
  if (!answer.education || answer.education.length === 0) return;
  const sectionReporter = callbacks ? createSectionResultReporter("education", callbacks) : undefined;
  sectionReporter?.setLabel("Education");
  const educationRules = [];
  for (let index = 0; index < answer.education.length; index++) {
    let institutionTypeResult;
    let degreeResult;
    const educationEntry = answer.education[index];
    const entryNumber = index + 1;
    const sectionRow = sectionReporter?.ensureRow(index, educationEntry);
    const childRules = [];
    educationRules[index] = {
      type: FIELD_TYPE.EDUCATION,
      label: "Education",
      children: childRules
    };
    if (sectionReporter) setSectionResultFocusRules("education", educationRules);
    const reportField = (label, element, expectedValue, fillResult?) => {
      if (!sectionReporter || !sectionRow) return;
      const existingRule = childRules.find(rule => rule.label === label);
      if (existingRule) existingRule.$input = element;else childRules.push({
        label,
        type: FIELD_TYPE.TEXT,
        $input: element
      });
      const expectedText = String(Array.isArray(expectedValue) ? expectedValue[0] ?? "" : expectedValue ?? "").trim();
      const inputElement = element;
      const selectedOption = element?.tagName === "SELECT" ? element.options[element.selectedIndex] : undefined;
      const actualValue = element?.getAttribute("type") === "radio" ? element.checked ? element.value : "" : String(selectedOption?.text || inputElement?.value || "").trim();
      const isValueMatched = actualValue.toLowerCase() === expectedText.toLowerCase() || selectedOption?.value === expectedText;
      sectionReporter.updateField(sectionRow, label, actualValue || (fillResult === true ? expectedText : undefined), element && expectedText && fillResult !== false && (fillResult === true || isValueMatched) ? "filled" : "missed");
      sectionReporter.emit();
    };
    sectionReporter?.emit();
    const runFieldFill = async (label, element, value, fill) => {
      try {
        return await fill();
      } catch (error) {
        reportField(label, element, value, false);
        if (sectionReporter && sectionRow && error instanceof SkippedError) {
          sectionReporter.updateField(sectionRow, label, sectionRow.fields.find(field => field.label === label)?.value, "skipped");
          sectionReporter.emit();
        }
        throw error;
      }
    };
    const institutionNameInput = document.getElementById(`education-institution-name-field-${entryNumber}`);
    if (institutionNameInput && educationEntry["Institution Name"]) await runFieldFill("Institution Name", institutionNameInput, educationEntry["Institution Name"], () => fillInputTextField(institutionNameInput, educationEntry["Institution Name"]));
    reportField("Institution Name", institutionNameInput, educationEntry["Institution Name"]);
    const institutionTypeSelect = document.getElementById(`education-institution-type-field-${entryNumber}`);
    const institutionType = educationEntry["Institution Information"] || educationEntry["Institution Type"];
    if (institutionTypeSelect && institutionType) institutionTypeResult = await runFieldFill("Institution Type", institutionTypeSelect, institutionType, () => fillPaycomSelect({
      $input: institutionTypeSelect
    }, Array.isArray(institutionType) ? institutionType[0] : institutionType));
    reportField("Institution Type", institutionTypeSelect, institutionType, institutionTypeResult);
    const degreeSelect = document.getElementById(`education-degree-field-${entryNumber}`);
    const degree = educationEntry.Degree;
    if (degreeSelect && degree) degreeResult = await runFieldFill("Degree", degreeSelect, degree, () => fillPaycomSelect({
      $input: degreeSelect
    }, Array.isArray(degree) ? degree[0] : degree));
    reportField("Degree", degreeSelect, degree, degreeResult);
    const majorInput = document.getElementById(`education-major-field-${entryNumber}`);
    const major = educationEntry.Major;
    await runFieldFill("Major", majorInput, major, () => fillInputTextField(majorInput, major));
    reportField("Major", majorInput, major);
    const graduated = educationEntry.Graduated;
    let graduatedInput = null;
    if (graduated) {
      const graduatedValue = Array.isArray(graduated) ? graduated[0] : graduated;
      const graduatedRadio = getFirstOrderedNodeSafe(`//input[@name='education-graduated-field-${entryNumber}' and @value='${graduatedValue}']`);
      graduatedInput = graduatedRadio;
      if (graduatedRadio) await runFieldFill("Graduated", graduatedRadio, graduated, () => fillCheckbox(graduatedRadio, true));
    }
    reportField("Graduated", graduatedInput, graduated);
    const dateGroups = getOrderedNodesSafe(`//div[contains(@id, 'education-') and contains(@id, '-field-${entryNumber}') and @data-floating-error-notice-type='date']`, document.body);
    for (const dateGroup of dateGroups) {
      let dateFillResult;
      const groupId = dateGroup.id?.toLowerCase() || "";
      const groupText = dateGroup.textContent?.toLowerCase() || "";
      let dateValue = null;
      if (groupId.includes("start") || groupText.includes("start")) dateValue = educationEntry["Start Date"];else if (groupId.includes("end") || groupText.includes("end") || groupText.includes("graduated")) dateValue = educationEntry["End Date"] || educationEntry["Graduation Date"];
      if (dateValue) dateFillResult = await runFieldFill(groupId.includes("start") || groupText.includes("start") ? "Start Date" : "End Date", dateGroup, dateValue, () => fillPaycomDateGroup({
        $input: dateGroup
      }, dateValue));
      reportField(groupId.includes("start") || groupText.includes("start") ? "Start Date" : "End Date", dateGroup, dateValue, dateFillResult);
    }
  }
}
export async function fillAgreementCheckbox(checkbox?) {
  const agreementState = readPaycomAgreementState(checkbox);
  if (!agreementState?.canActivate) return false;
  if (agreementState.checked) return true;
  triggerEvents(agreementState.button, ["mousedown", "mouseup"]);
  await delay(200);
  const updatedState = readPaycomAgreementState();
  return updatedState?.canActivate === true && updatedState.checked;
}
export async function fillStableAgreementCheckbox() {
  const agreementState = readPaycomAgreementState();
  if (!agreementState?.canActivate) return false;
  const abortController = new AbortController();
  let hasUserInteraction = false;
  let isProgrammaticFill = false;
  const handleUserInteraction = event => {
    if (event.isTrusted && !isProgrammaticFill) hasUserInteraction = true;
  };
  const documents = new Set([document]);
  for (const iframe of document.querySelectorAll("iframe")) try {
    if (iframe.contentDocument) documents.add(iframe.contentDocument);
  } catch {}
  for (const targetDocument of documents) for (const eventType of ["pointerdown", "keydown", "input", "change"]) targetDocument.addEventListener(eventType, handleUserInteraction, {
    capture: true,
    signal: abortController.signal
  });
  try {
    (agreementState.button as HTMLButtonElement).focus({
      preventScroll: true
    });
    const deadline = Date.now() + 8000;
    let checkedSince = null;
    let fillAttempts = 0;
    while (Date.now() < deadline) {
      checkpoint();
      if (hasUserInteraction) {
        const finalState = readPaycomAgreementState();
        return finalState?.canActivate === true && finalState.checked;
      }
      const currentState = readPaycomAgreementState();
      if (!currentState?.canActivate) break;
      if (currentState.checked) {
        checkedSince ??= Date.now();
        if (Date.now() - checkedSince >= 1000) return true;
      } else {
        let fillPromise;
        let isCheckedNow;
        checkedSince = null;
        if (++fillAttempts > 8) return false;
        isProgrammaticFill = true;
        try {
          fillPromise = fillAgreementCheckbox();
          isCheckedNow = readPaycomAgreementState()?.checked === true;
        } finally {
          isProgrammaticFill = false;
        }
        if (!(await fillPromise) && !isCheckedNow) break;
      }
      await delay(50);
    }
    return false;
  } finally {
    abortController.abort();
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const resumeInput = getPaycomFileUploadInput("resume") as HTMLInputElement;
  console.info("[PaycomFileUpload] resume slot resolved", {
    found: !!resumeInput,
    id: resumeInput?.id || "",
    name: resumeInput?.name || ""
  });
  if (resumeInput) {
    await uploadFiles(resumeInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
    const parserDialogResult = await dismissPaycomResumeParserDialog(document, {
      activateButton: button => triggerEvents(button, ["mousedown", "mouseup", "click"])
    });
    if (parserDialogResult === "button-missing" || parserDialogResult === "still-open" || parserDialogResult === "blocked") console.warn("[Paycom-v3][resume-parser-dialog] upload result", {
      result: parserDialogResult,
      action: "attach-only"
    });else console.info("[Paycom-v3][resume-parser-dialog] upload result", {
      result: parserDialogResult,
      action: "attach-only"
    });
  }
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const coverLetterInput = getPaycomFileUploadInput("coverLetter") as HTMLInputElement;
  console.info("[PaycomFileUpload] cover letter slot resolved", {
    found: !!coverLetterInput,
    id: coverLetterInput?.id || "",
    name: coverLetterInput?.name || ""
  });
  return !!coverLetterInput && (await uploadFiles(coverLetterInput, await fetchCoverLetterPdfAsBlob(coverLetter), updateFieldRequiredStatus, updateFilledProgress, "Cover Letter", false), true);
}
