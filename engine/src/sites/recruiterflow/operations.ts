import { findExactChoice, isExactChoiceMatch } from "../../fill/methods/choice-match";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { triggerEvents, uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { resolveIso2FromCountryName, normalizePhoneCountryText, extractPhoneCountryName } from "../../core/phone-country-code/index";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { findRecruiterflowPhoneCountryOption } from "./phone-country-code";
import { MONTH_ABBREVIATIONS } from "../../constants/fill/methods";
import { EVENT_TYPES, PERSONAL_INFO_FIELDS } from "../../constants/sites/recruiterflow";
import { TIMEOUT } from "../../constants/sites/shared";
function normalizeLabelText(text) {
  return String(text ?? "").replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isCoverLetterLabel(label) {
  return normalizeLabelText(label) === "cover letter";
}
function getUploadContainerLabel(container) {
  const labelElement = container.querySelector("p.form-label") || container.querySelector(".form-label");
  return labelElement?.textContent || "";
}
export function getRecruiterflowCoverLetterUploadDom() {
  const uploadContainers = Array.from(document.querySelectorAll(".form-dnd-container"));
  const coverLetterContainer = uploadContainers.find(container => isCoverLetterLabel(getUploadContainerLabel(container))) ?? null;
  if (!coverLetterContainer) return {
    container: null,
    input: null,
    uploadedItem: null
  };
  const uploadedItem = coverLetterContainer.querySelector(".file-list-item") ?? null;
  return {
    container: coverLetterContainer,
    input: coverLetterContainer.querySelector('input[type="file"]'),
    uploadedItem
  };
}
function hasSameSelectedFile(fileInput, dataTransfer) {
  const inputFile = fileInput.files?.[0];
  const expectedFile = dataTransfer.files?.[0];
  return !!inputFile && !!expectedFile && (inputFile === expectedFile || inputFile.name === expectedFile.name && inputFile.size === expectedFile.size);
}
export function getRecruiterflowCoverLetterStatus() {
  return getUploadDomStatus(getRecruiterflowCoverLetterUploadDom());
}
function getUploadDomStatus({
  container,
  input
}) {
  return container && input ? input.required || input.getAttribute("aria-required") === "true" || /[*\uff0a]\s*$/.test(getUploadContainerLabel(container)) // \uff0a = full-width *
  ? "required" : "optional" : "";
}
function normalizeNumericText(text) {
  if (!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(text) || !Number.isFinite(Number(text.replace(/,/g, "")))) return null;
  const plainNumber = text.replace(/,/g, "");
  const isNegative = plainNumber.startsWith("-");
  const [integerPart, fractionPart = ""] = plainNumber.replace(/^-/, "").split(".");
  const normalizedInteger = integerPart.replace(/^0+(?=\d)/, "");
  const normalizedFraction = fractionPart.replace(/0+$/, "");
  return `${isNegative && (normalizedInteger !== "0" || normalizedFraction) ? "-" : ""}${normalizedInteger}${normalizedFraction ? `.${normalizedFraction}` : ""}`;
}
function isMoneyNumberInput(input) {
  return input instanceof HTMLInputElement && input.type === "text" && input.classList.contains("number-input") && /^money-(?:start|end)-input-/.test(input.name);
}
function isSectionMonthYearPicker(input) {
  return input.type === "text" && (input.classList.contains("start-date-picker") || input.classList.contains("end-date-picker")) && !!input.closest(".date-picker-container") && !!input.closest(".experience-input-wrapper, .education-input-wrapper");
}
export async function fillInputTextField(input, value) {
  if (Array.isArray(value)) {
    if (value.length !== 1 || typeof value[0] !== "string") return false;
    value = value[0];
  }
  if (!input || !input.isConnected || input.matches(":disabled") || input.readOnly || input.getAttribute("aria-disabled") === "true" || typeof value !== "string" || !value.trim()) return false;
  const probeInput = input.cloneNode(false);
  probeInput.value = value;
  if (input.maxLength >= 0 && value.length > input.maxLength || !probeInput.validity.valid || (input.focus(), await delay(50), !input.isConnected || input.matches(":disabled") || input.readOnly || input.getAttribute("aria-disabled") === "true")) return false;
  const elementPrototype = input instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const nativeValueSetter = Object.getOwnPropertyDescriptor(elementPrototype, "value")?.set;
  if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
  for (const eventType of EVENT_TYPES) input.dispatchEvent(new Event(eventType, {
    bubbles: true,
    cancelable: true
  }));
  await delay(50);
  return input.isConnected && !input.matches(":disabled") && !input.readOnly && input.getAttribute("aria-disabled") !== "true" && input.getAttribute("aria-invalid") !== "true" && (input.value === value || isMoneyNumberInput(input) && normalizeNumericText(value) !== null && normalizeNumericText(input.value) === normalizeNumericText(value)) && input.validity.valid;
}
export async function fillSelectField(select, values) {
  if (!select || select.disabled || select.matches?.(":disabled") || !select.isConnected || !values?.length) return false;
  const enabledOptions = Array.from(select.options).filter(option => !option.disabled && !(option.parentElement?.tagName === "OPTGROUP" && option.parentElement.disabled));
  const matchedOption = findExactChoice(enabledOptions, values[0], option => option.text, option => option.value);
  return !!matchedOption && (select.selectedIndex = Array.from(select.options).indexOf(matchedOption), triggerEvents(select, ["change", "input", "blur"]), await delay(100), select.isConnected && !select.disabled && !select.matches?.(":disabled") && matchedOption.isConnected && matchedOption.selected && !matchedOption.disabled && !matchedOption.parentElement?.matches("optgroup:disabled") && select.value === matchedOption.value && select.checkValidity());
}
export async function fillCustomSelect(rule, values) {
  if (!values?.length) return false;
  const input = rule.$input;
  const selectWrapper = input?.closest(".multi-select-input-wrapper, .single-select-input-wrapper");
  if (!selectWrapper) return false;
  const isInputEditable = () => input.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled") && !input.closest('[aria-disabled="true"]');
  if (!isInputEditable()) return false;
  const getSelectedValues = () => {
    const removeButtons = Array.from(selectWrapper.querySelectorAll('[role="button"][aria-label^="Remove "]'));
    if (removeButtons.length) return removeButtons.map(removeButton => removeButton.getAttribute("aria-label").slice(7));
    const control = input.closest('[class*="-control"]');
    if (!control || control.querySelector('[id$="-placeholder"]')) return [];
    const valueContainer = input.parentElement?.parentElement;
    return Array.from(valueContainer?.children || []).filter(child => !child.contains(input)).map(child => child.textContent?.trim() || "").filter(Boolean);
  };
  try {
    for (const targetValue of values) {
      if (!isInputEditable()) return false;
      if (getSelectedValues().some(selectedValue => isExactChoiceMatch(selectedValue, targetValue))) continue;
      if (input.getAttribute("aria-expanded") !== "true") {
        input.dispatchEvent(new MouseEvent("mousedown", {
          bubbles: true
        }));
        await delay(300);
      }
      const listboxId = input.getAttribute("aria-controls") || input.id.replace(/-input$/, "-listbox");
      const listbox = document.getElementById(listboxId);
      const matchedOption = findExactChoice(Array.from(listbox?.querySelectorAll('[role="option"]') || []), targetValue, option => option.textContent?.trim() || "");
      if (!matchedOption || !isInputEditable() || !matchedOption.isConnected || matchedOption.matches(":disabled") || matchedOption.closest('[aria-disabled="true"]') || /option--is-disabled/.test(matchedOption.className) || (matchedOption.click(), await delay(100), !getSelectedValues().some(selectedValue => isExactChoiceMatch(selectedValue, targetValue)))) return false;
    }
    return isInputEditable() && values.every(targetValue => getSelectedValues().some(selectedValue => isExactChoiceMatch(selectedValue, targetValue)));
  } finally {
    if (input.getAttribute("aria-expanded") === "true") input.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      bubbles: true
    }));
    input.blur();
  }
}
function getRuleInput(rule) {
  return rule?.$input ?? null;
}
function getReactSelectControl(rule) {
  const ruleInput = getRuleInput(rule);
  const control = ruleInput?.closest?.('div[class*="-control"], div[class*="control"]') ?? null;
  return control || getFirstOrderedNodeSafe('//div[contains(@class, "css-1wq9ix5-control")] | //div[contains(@class, "react-select")]//div[contains(@class, "control")]');
}
function getReactSelectInput(control, rule) {
  const ruleInput = getRuleInput(rule);
  return ruleInput?.tagName.toLowerCase() === "input" && ruleInput.id?.includes("react-select") ? ruleInput : control.querySelector('input[id*="react-select"]') || getFirstOrderedNodeSafe('//input[contains(@id, "react-select")]');
}
export async function fillReactSelect(value, rule) {
  if (typeof value !== "string" || !value.trim()) return false;
  const control = getReactSelectControl(rule);
  if (!control || rule && !control.contains(getRuleInput(rule))) return false;
  const input = getReactSelectInput(control, rule);
  const isSelectEditable = () => !!input?.isConnected && control.isConnected && !input.disabled && !input.matches(":disabled") && input.getAttribute("aria-disabled") !== "true" && control.getAttribute("aria-disabled") !== "true";
  const hasSelectedValue = () => {
    const singleValue = control.querySelector('[class*="-singleValue"], [class*="-single-value"]');
    return isSelectEditable() && input.getAttribute("aria-invalid") !== "true" && !!singleValue && isExactChoiceMatch(singleValue.textContent, value);
  };
  if (!isSelectEditable()) return false;
  if (hasSelectedValue()) return true;
  let isOptionClicked = false;
  try {
    control.click();
    await delay(300);
    if (!isSelectEditable()) return false;
    input.focus();
    const nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    if (!nativeValueSetter) return false;
    nativeValueSetter.call(input, value);
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(300);
    const matchedOption = await getTargetOrTimeout(() => {
      if (!isSelectEditable()) return null;
      const listboxId = input.getAttribute("aria-controls") || input.getAttribute("aria-owns");
      const listboxes = Array.from(control.parentElement?.querySelectorAll('[role="listbox"]') || []);
      const listbox = listboxId ? document.getElementById(listboxId) : listboxes.length === 1 ? listboxes[0] : null;
      if (!listbox?.isConnected) return null;
      const enabledOptions = Array.from(listbox.querySelectorAll('[role="option"]')).filter(option => option.getAttribute("aria-disabled") !== "true" && !option.classList.contains("option--is-disabled") && !/option--is-disabled/.test(option.className));
      return findExactChoice(enabledOptions, value, option => option.textContent) || null;
    }, () => !isSelectEditable(), 15);
    if (!matchedOption || !isSelectEditable()) return false;
    matchedOption.click();
    isOptionClicked = true;
    await delay(200);
  } catch {
    return false;
  } finally {
    if (input?.isConnected) {
      input.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Escape",
        code: "Escape",
        bubbles: true
      }));
      input.blur();
    }
  }
  await delay(100);
  return isOptionClicked && !!hasSelectedValue();
}
function normalizeDateToMDY(dateText) {
  if (typeof dateText !== "string") return null;
  const isoMatch = dateText.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const usMatch = dateText.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!isoMatch && !usMatch) return null;
  const year = Number(isoMatch ? isoMatch[1] : usMatch[3]);
  const month = Number(isoMatch ? isoMatch[2] : usMatch[1]);
  const day = Number(isoMatch ? isoMatch[3] : usMatch[2]);
  const date = new Date(0);
  return (date.setUTCFullYear(year, month - 1, day), year && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) ? `${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}/${String(year).padStart(4, "0")}` : null;
}
function formatMonthYearLabel(dateText) {
  let year;
  let month;
  if (typeof dateText !== "string") return null;
  const yearMonthMatch = dateText.trim().match(/^(\d{4})-(\d{2})$/);
  if (yearMonthMatch) {
    year = Number(yearMonthMatch[1]);
    month = Number(yearMonthMatch[2]);
  } else {
    const normalizedDate = normalizeDateToMDY(dateText);
    if (!normalizedDate) return null;
    const dateParts = normalizedDate.split("/");
    year = Number(dateParts[2]);
    month = Number(dateParts[0]);
  }
  return !year || month < 1 || month > 12 ? null : `${MONTH_ABBREVIATIONS[month - 1]} ${String(year).padStart(4, "0")}`;
}
export async function fillDatePicker(input, value) {
  if (!input) return false;
  if (isSectionMonthYearPicker(input)) {
    const monthYearText = formatMonthYearLabel(value);
    return !!monthYearText && fillInputTextField(input, monthYearText);
  }
  const normalizedDate = normalizeDateToMDY(value);
  if (!normalizedDate) return false;
  const [month, day, year] = normalizedDate.split("/");
  return fillInputTextField(input, input.type === "date" ? `${year}-${month}-${day}` : normalizedDate);
}
function getPhoneCountryItems() {
  return getOrderedNodesSafe('//li[contains(@class, "iti__country") and @data-country-code] | //li[@data-country-code]');
}
function findPhoneCountryItem(countrySource) {
  return findRecruiterflowPhoneCountryOption(getPhoneCountryItems(), countrySource);
}
function setPhoneInputValue(input, value) {
  input.focus();
  const nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
function getSelectedPhoneIso2() {
  if (typeof document === "undefined") return "";
  const activeCountry = document.querySelector("li.iti__country.iti__active[data-country-code]");
  return (activeCountry?.getAttribute("data-country-code") || "").toLowerCase();
}
export async function fillPhoneNumber(phoneNumber, countrySource = "United States") {
  if (!phoneNumber) return {
    phoneFilled: false,
    phoneCountryFilled: false
  };
  let phoneFilled = false;
  let phoneCountryFilled = !countrySource;
  try {
    const phoneInput = getFirstOrderedNodeSafe('//input[@id="user-phone"] | //input[@name="personal_info.phone"]') as HTMLInputElement;
    if (!phoneInput || !phoneInput.isConnected || phoneInput.disabled || phoneInput.readOnly || phoneInput.matches(":disabled") || phoneInput.closest('[aria-disabled="true"]')) {
      console.warn("Phone input not writable");
      return {
        phoneFilled: false,
        phoneCountryFilled: false
      };
    }
    const targetIso2 = resolveIso2FromCountryName(normalizePhoneCountryText(extractPhoneCountryName(countrySource) || countrySource));
    const phoneDigitLength = phoneNumber.replace(/\D/g, "").length;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let selectedIso2 = getSelectedPhoneIso2();
      let isCountrySelected = !countrySource;
      if (countrySource && (!targetIso2 || selectedIso2 !== targetIso2)) {
        const countryButton = getFirstOrderedNodeSafe('//button[contains(@class, "iti__selected-country")]') as HTMLButtonElement;
        if (countryButton) {
          countryButton.click();
          await delay(300);
          const countryItem = findPhoneCountryItem(countrySource);
          if (countryItem) {
            countryItem.click();
            await delay(250);
          }
          selectedIso2 = getSelectedPhoneIso2();
          isCountrySelected = !!countryItem && (!targetIso2 || !selectedIso2 || selectedIso2 === targetIso2);
        }
      } else if (countrySource) isCountrySelected = true;
      if (countrySource && targetIso2 && selectedIso2 && selectedIso2 !== targetIso2) {
        console.info("[RecruiterflowPhoneDebug] country-not-committed", {
          attempt: attempt + 1,
          targetIso2,
          selectedIso2,
          phoneDigitLength
        });
        continue;
      }
      if (!phoneInput.isConnected || phoneInput.disabled || phoneInput.readOnly || phoneInput.matches(":disabled") || phoneInput.closest('[aria-disabled="true"]')) break;
      setPhoneInputValue(phoneInput, phoneNumber);
      await delay(200);
      phoneFilled = phoneInput.isConnected && !phoneInput.disabled && !phoneInput.readOnly && !phoneInput.matches(":disabled") && !phoneInput.closest('[aria-disabled="true"]') && phoneInput.value.replace(/\D/g, "") === phoneNumber.replace(/\D/g, "") && phoneInput.checkValidity() && phoneInput.getAttribute("aria-invalid") !== "true";
      selectedIso2 = getSelectedPhoneIso2();
      if (countrySource && targetIso2 && selectedIso2 && selectedIso2 !== targetIso2) {
        console.info("[RecruiterflowPhoneDebug] country-reset-after-phone-write", {
          attempt: attempt + 1,
          targetIso2,
          selectedIso2,
          phoneDigitLength
        });
        continue;
      }
      phoneCountryFilled = isCountrySelected;
      console.info("[RecruiterflowPhoneDebug] fill-result", {
        attempt: attempt + 1,
        targetIso2,
        selectedIso2: selectedIso2 || "unknown",
        phoneDigitLength,
        phoneFilled,
        phoneCountryFilled
      });
      break;
    }
    phoneInput.dispatchEvent(new Event("blur", {
      bubbles: true
    }));
    await delay(100);
    return {
      phoneFilled: phoneFilled = phoneFilled && phoneInput.isConnected && !phoneInput.disabled && !phoneInput.readOnly && !phoneInput.matches(":disabled") && phoneInput.value.replace(/\D/g, "") === phoneNumber.replace(/\D/g, "") && phoneInput.checkValidity() && phoneInput.getAttribute("aria-invalid") !== "true",
      phoneCountryFilled
    };
  } catch (error) {
    console.error("Error filling phone number:", error);
    return {
      phoneFilled,
      phoneCountryFilled: false
    };
  }
}
export async function fillYesNoButtons(rule, values) {
  if (!rule.$checkboxs || !values || values.length === 0) return;
  const answer = values[0].toLowerCase();
  const yesButton = rule.$checkboxs[0];
  const noButton = rule.$checkboxs[1];
  if (isExactChoiceMatch(answer, "yes") && yesButton) {
    yesButton.click();
    await delay(200);
  } else if (isExactChoiceMatch(answer, "no") && noButton) {
    noButton.click();
    await delay(200);
  }
}
export async function fillCheckboxField(rule, values) {
  const checkboxes = rule.$checkboxs || [];
  if (checkboxes.length && checkboxes.every(checkbox => checkbox instanceof HTMLButtonElement)) {
    await fillYesNoButtons(rule, values);
    return;
  }
  if (!checkboxes.length || !Array.isArray(values) || !values.length || rule.options?.length !== checkboxes.length || checkboxes.some(checkbox => checkbox.type !== "checkbox" || !checkbox.isConnected || checkbox.matches(":disabled") || checkbox.getAttribute("aria-disabled") === "true")) return false;
  const targetCheckboxes = new Set();
  const booleanAnswer = checkboxes.length === 1 && values.length === 1 ? String(values[0]).trim().toLowerCase() : "";
  if (["true", "yes", "false", "no"].includes(booleanAnswer)) {
    if (["true", "yes"].includes(booleanAnswer)) targetCheckboxes.add(checkboxes[0]);
  } else for (const value of values) {
    const matchedCheckboxes = checkboxes.filter((_checkbox, index) => isExactChoiceMatch(rule.options[index], value));
    if (matchedCheckboxes.length !== 1) return false;
    targetCheckboxes.add(matchedCheckboxes[0]);
  }
  for (const checkbox of checkboxes) {
    if (!checkbox.isConnected || checkbox.matches(":disabled") || checkbox.getAttribute("aria-disabled") === "true") return false;
    if (checkbox.checked !== targetCheckboxes.has(checkbox)) checkbox.click();
  }
  await delay(100);
  return (!rule.required || targetCheckboxes.size > 0) && checkboxes.every(checkbox => checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.getAttribute("aria-disabled") !== "true" && checkbox.getAttribute("aria-invalid") !== "true" && checkbox.validity.valid && checkbox.checked === targetCheckboxes.has(checkbox));
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const fileInput = getFirstOrderedNodeSafe('//div[contains(@class, "form-dnd-container")][1]//input[@type="file"]');
  if (fileInput) await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const uploadDom = getRecruiterflowCoverLetterUploadDom();
  if (!uploadDom.container || !(uploadDom.input as HTMLInputElement)?.files) return false;
  uploadDom.input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  const dataTransfer = await fetchCoverLetterPdfAsBlob(coverLetter);
  (uploadDom.input as HTMLInputElement).files = dataTransfer.files;
  triggerEvents(uploadDom.input, ["change"]);
  const isUploaded = await waitForCondition(() => {
    if (!hasSameSelectedFile(uploadDom.input, dataTransfer)) return false;
    const uploadedText = getRecruiterflowCoverLetterUploadDom().uploadedItem?.textContent || "";
    return !!uploadedText.trim();
  }, {
    timeout: 10000,
    interval: 100,
    observeTarget: uploadDom.container
  });
  return !!isUploaded && (updateFieldRequiredStatus({
    label: "Cover Letter",
    required: getUploadDomStatus(uploadDom) === "required",
    type: "file"
  }), updateFilledProgress("Cover Letter"), true);
}
export async function expandForm(answer) {
  if (answer.education && answer.education.length > 0) {
    const currentEducationCount = await getEducationSectionCount();
    const educationCount = answer.education.length;
    for (let i = currentEducationCount; i < educationCount; i++) await addEducationSection();
  }
  if (answer.workExperience && answer.workExperience.length > 0) {
    const currentRowCount = await getEmploymentSectionCount();
    const answerRecordCount = answer.workExperience.length;
    console.info("[Recruiterflow][Experience] reconcile:start", {
      currentRowCount,
      answerRecordCount
    });
    for (let i = currentRowCount; i < answerRecordCount; i++) await addEmploymentSection();
    const removedEmptyRows = await removeEmptyTrailingExperienceRows(answerRecordCount);
    console.info("[Recruiterflow][Experience] reconcile:complete", {
      answerRecordCount,
      removedEmptyRows,
      finalRowCount: await getEmploymentSectionCount()
    });
  }
}
async function getEducationSectionCount() {
  const schoolInputs = getOrderedNodesSafe('//input[starts-with(@name, "candidate_profile.school.")]');
  return schoolInputs.length;
}
async function getEmploymentSectionCount() {
  const companyInputs = getOrderedNodesSafe('//input[starts-with(@name, "candidate_profile.company-name.")]');
  return companyInputs.length;
}
function isSectionRowEmpty(row) {
  const fields = Array.from(row.querySelectorAll("input, textarea, select")).filter(field => {
    const fieldType = (field.getAttribute("type") || "").toLowerCase();
    return fieldType !== "hidden" && fieldType !== "file" && fieldType !== "button" && fieldType !== "submit";
  });
  return fields.every(field => {
    const fieldType = (field.getAttribute("type") || "").toLowerCase();
    return fieldType === "checkbox" || fieldType === "radio" ? !field.checked : !String(field.value || "").trim();
  });
}
async function removeEmptyTrailingExperienceRows(answerRecordCount) {
  let experienceRows = Array.from(document.querySelectorAll(".experience-input-wrapper"));
  let removedCount = 0;
  while (experienceRows.length > answerRecordCount) {
    const lastRow = experienceRows[experienceRows.length - 1];
    if (!lastRow || !isSectionRowEmpty(lastRow)) {
      console.info("[Recruiterflow][Experience] reconcile:preserve-tail", {
        answerRecordCount,
        currentRowCount: experienceRows.length
      });
      break;
    }
    const removeButton = lastRow.querySelector<HTMLButtonElement>("button#remove-experience-button, button.remove-experience-button");
    if (!removeButton) {
      console.warn("[Recruiterflow][Experience] reconcile:missing-remove", {
        answerRecordCount,
        currentRowCount: experienceRows.length
      });
      break;
    }
    const previousRowCount = experienceRows.length;
    removeButton.click();
    const isRemoved = await waitForCondition(() => document.querySelectorAll(".experience-input-wrapper").length < previousRowCount, {
      timeout: 3000,
      interval: 100,
      observeTarget: document.body
    });
    experienceRows = Array.from(document.querySelectorAll(".experience-input-wrapper"));
    if (!isRemoved || experienceRows.length >= previousRowCount) {
      console.warn("[Recruiterflow][Experience] reconcile:remove-not-applied", {
        answerRecordCount,
        previousRowCount,
        currentRowCount: experienceRows.length
      });
      break;
    }
    removedCount += 1;
  }
  return removedCount;
}
export async function addEducationSection() {
  const addButton = getFirstOrderedNodeSafe('//button[@id="add-education-button"] | //button[contains(@class, "add-education-button")] | //button[contains(text(), "Add") and contains(., "Education")]') as HTMLButtonElement;
  if (addButton) {
    addButton.click();
    await delay(500);
  }
}
export async function addEmploymentSection() {
  const addButton = getFirstOrderedNodeSafe('//button[@id="add-experience-button"] | //button[contains(@class, "add-experience-button")] | //button[contains(text(), "Add") and contains(., "Experience")]') as HTMLButtonElement;
  if (addButton) {
    addButton.click();
    await delay(500);
  }
}
export async function removeEducationSection(index) {
  const removeButtons = getOrderedNodesSafe('//button[@id="remove-education-button"] | //button[contains(@class, "remove-education-button")]');
  if (removeButtons[index]) {
    removeButtons[index].click();
    await delay(300);
  }
}
export async function removeEmploymentSection(index) {
  const removeButtons = getOrderedNodesSafe('//button[@id="remove-experience-button"] | //button[contains(@class, "remove-experience-button")]');
  if (removeButtons[index]) {
    removeButtons[index].click();
    await delay(300);
  }
}
export async function blurPage() {
  const pageContainer = getFirstOrderedNodeSafe('//div[contains(@class, "apply-to-job-form-container-wrapper")] | //main | //body');
  if (pageContainer) {
    triggerEvents(pageContainer, ["mousedown", "click"]);
    await delay(100);
  }
}
export async function waitPageClean() {
  const startTime = Date.now();
  while (Date.now() - startTime < TIMEOUT) {
    const formContainer = getFirstOrderedNodeSafe('//div[contains(@class, "apply-to-job-form-container-wrapper")]');
    if (formContainer) {
      await delay(500);
      break;
    }
    await delay(100);
  }
  const loadingStartTime = Date.now();
  while (Date.now() - loadingStartTime < 2000) {
    const loadingElements = document.querySelectorAll('[class*="loading"], [class*="spinner"], [class*="Loading"]');
    if (loadingElements.length === 0) break;
    await delay(100);
  }
  await delay(300);
}
export async function expandAllSections() {
  const sectionHeaders = getOrderedNodesSafe('//div[contains(@class, "input-section-container")]');
  for (const sectionHeader of sectionHeaders) {
    const sectionContent = sectionHeader.nextElementSibling;
    if (sectionContent && sectionContent.style.display === "none") {
      sectionHeader.click();
      await delay(300);
    }
  }
}
export async function scrollToElement(element) {
  if (element) {
    element.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
    await delay(300);
  }
}
export function submitHandler(_event) {}
export async function clickSubmitButton() {
  const submitButton = getFirstOrderedNodeSafe('//button[@id="submit-application-button"] | //button[contains(@class, "submit-application-button")]') as HTMLButtonElement;
  if (submitButton) {
    await scrollToElement(submitButton);
    submitButton.click();
    await delay(500);
  }
}
export function validateRequiredFields() {
  const missingFields = [];
  const requiredFields = [{
    name: "personal_info.first_name",
    label: "First Name"
  }, {
    name: "personal_info.last_name",
    label: "Last Name"
  }, {
    name: "personal_info.email",
    label: "Email"
  }, {
    name: "personal_info.phone",
    label: "Phone"
  }, {
    name: "personal_info.location.city",
    label: "City"
  }, {
    name: "personal_info.location.state",
    label: "State"
  }, {
    name: "personal_info.location.postal_code",
    label: "Zip Code"
  }];
  for (const field of requiredFields) {
    const input = getFirstOrderedNodeSafe(`//input[@name="${field.name}"]`) as HTMLInputElement;
    if (!(input && input.value.trim())) missingFields.push(field.label);
  }
  const companyInput = getFirstOrderedNodeSafe('//input[@name="candidate_profile.company-name.0"]') as HTMLInputElement;
  if (!(companyInput && companyInput.value.trim())) missingFields.push("Experience");
  const schoolInput = getFirstOrderedNodeSafe('//input[@name="candidate_profile.school.0"]') as HTMLInputElement;
  if (!(schoolInput && schoolInput.value.trim())) missingFields.push("Education");
  return {
    valid: missingFields.length === 0,
    missingFields
  };
}
export function debugFormState() {
  const formState = {
    personalInfo: {},
    experience: [],
    education: [],
    additionalQuestions: []
  };
  for (const fieldName of PERSONAL_INFO_FIELDS) {
    const input = getFirstOrderedNodeSafe(`//input[@name="personal_info.${fieldName}"]`) as HTMLInputElement;
    if (input) formState.personalInfo[fieldName] = input.value;
  }
  let experienceIndex = 0;
  for (;;) {
    const companyInput = getFirstOrderedNodeSafe(`//input[@name="candidate_profile.company-name.${experienceIndex}"]`) as HTMLInputElement;
    if (!companyInput) break;
    formState.experience.push({
      company: companyInput.value,
      title: (getFirstOrderedNodeSafe(`//input[@name="candidate_profile.designation.${experienceIndex}"]`) as HTMLInputElement)?.value || ""
    });
    experienceIndex++;
  }
  let educationIndex = 0;
  for (;;) {
    const schoolInput = getFirstOrderedNodeSafe(`//input[@name="candidate_profile.school.${educationIndex}"]`) as HTMLInputElement;
    if (!schoolInput) break;
    formState.education.push({
      school: schoolInput.value,
      degree: (getFirstOrderedNodeSafe(`//input[@name="candidate_profile.degree.${educationIndex}"]`) as HTMLInputElement)?.value || ""
    });
    educationIndex++;
  }
  return formState;
}
