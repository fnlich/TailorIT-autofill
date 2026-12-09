import { findExactChoice, isExactChoiceMatch } from "../../fill/methods/choice-match";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { waitForCondition } from "../../fill/methods/observer";
import { delay } from "../../utils/delay";
import { KULA_PHONE_COUNTRY_CODE_LABEL, fillKulaPhoneCountryCode } from "./phone-country-code";
import { isEquivalentKulaExperienceLocation } from "./experience-location-match";
import { MONTH_ABBREVIATIONS } from "../../constants/fill/methods";
import { MONTH_INDEX_BY_NAME, MAX_ATTEMPTS } from "../../constants/sites/kula";
export function getKulaSectionAddButton(sectionLabel) {
  const xpath = `//button[normalize-space(text())='Add' and ancestor::div[contains(@class, 'chakra-form-control')]//p[normalize-space(text())='${sectionLabel}']]`;
  return document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
}
export async function preFillForm() {
  const applicationFormButton = Array.from(document.querySelectorAll<HTMLButtonElement | HTMLAnchorElement>("button, a, [role='button']")).find(button => /application form/i.test(button.textContent || ""));
  if (applicationFormButton) {
    applicationFormButton.click();
    await delay(300);
  }
  const applyButton = Array.from(document.querySelectorAll<HTMLButtonElement | HTMLAnchorElement>("button, a, [role='button']")).find(button => /apply for this position/i.test(button.textContent || ""));
  if (applyButton) {
    applyButton.click();
    await delay(500);
  }
  const educationSections = document.querySelectorAll('div[data-test-id="education"]');
  if (educationSections.length === 0) {
    const addEducationButton = getKulaSectionAddButton("Education") as HTMLElement;
    if (addEducationButton) {
      addEducationButton.click();
      await delay(500);
    }
  }
  const experienceSections = document.querySelectorAll('div[data-test-id="experience"]');
  if (experienceSections.length === 0) {
    const addExperienceButton = getKulaSectionAddButton("Experience") as HTMLElement;
    if (addExperienceButton) {
      addExperienceButton.click();
      await delay(500);
    }
  }
}
function getFileInput(inputId) {
  return document.querySelector(`input[type="file"]#${inputId}`);
}
function getFileFormControl(inputId) {
  return getFileInput(inputId)?.closest(".chakra-form-control, [class*='form-control']");
}
function getUploadedContainer(inputId) {
  const formControl = getFileFormControl(inputId);
  if (!formControl) return null;
  const uploadedLabel = Array.from(formControl.querySelectorAll("div, p, span")).find(node => /^uploaded$/i.test(node.textContent?.trim() || ""));
  if (!uploadedLabel) return null;
  let currentElement = uploadedLabel.parentElement;
  while (currentElement && currentElement !== formControl) {
    if (currentElement.querySelector("button")) return currentElement;
    currentElement = currentElement.parentElement;
  }
  return uploadedLabel.parentElement;
}
function getDeleteTrigger(inputId) {
  const uploadedContainer = getUploadedContainer(inputId);
  if (!uploadedContainer) return null;
  const deleteButton = uploadedContainer.querySelector('[aria-label*="delete" i], [aria-label*="remove" i], button[title*="delete" i], button[title*="remove" i]');
  if (deleteButton) return deleteButton;
  const lastChild = uploadedContainer.lastElementChild;
  return lastChild && lastChild !== uploadedContainer && (lastChild.querySelector("svg") || lastChild.childElementCount > 0) ? lastChild : null;
}
function isFileInputRequired(inputId) {
  const fileInput = getFileInput(inputId) as HTMLInputElement;
  if (!fileInput) return false;
  if (fileInput.required || fileInput.getAttribute("aria-required") === "true") return true;
  const fieldLabel = document.querySelector(`label[for="${inputId}"]`);
  return /[*\uff0a]/.test(fieldLabel?.textContent || ""); // \uff0a = full-width *
}
function isUploadRequired(inputId) {
  return inputId === "cover_letter" || isFileInputRequired(inputId);
}
export function getKulaCoverLetterStatus() {
  const coverLetterInput = getFileInput("cover_letter");
  return coverLetterInput ? "required" : "";
}
async function removeUploadedFile(inputId) {
  if (!getUploadedContainer(inputId)) return true;
  const deleteTrigger = getDeleteTrigger(inputId) as HTMLElement;
  if (!deleteTrigger) {
    console.warn(`[kula] Failed to find delete trigger for ${inputId}`);
    return false;
  }
  deleteTrigger.click();
  const isRemoved = await waitForCondition(() => !getUploadedContainer(inputId), {
    timeout: 4000,
    interval: 100,
    observeTarget: document.body
  });
  if (isRemoved) await delay(150);
  return isRemoved;
}
async function uploadFileToInput(inputId, fileData, onStart, onSuccess, onFailure, fieldLabel) {
  onStart({
    label: fieldLabel,
    required: isUploadRequired(inputId),
    ...(fieldLabel === "Cover Letter" ? {
      type: "file"
    } : {})
  });
  const isRemoved = await removeUploadedFile(inputId);
  if (!isRemoved) {
    onFailure(fieldLabel);
    return false;
  }
  const hasFileInput = await waitForCondition(() => !!getFileInput(inputId), {
    timeout: 4000,
    interval: 100,
    observeTarget: document.body
  });
  if (!hasFileInput) {
    onFailure(fieldLabel);
    return false;
  }
  const fileInput = getFileInput(inputId) as HTMLInputElement;
  if (!fileInput?.files) {
    onFailure(fieldLabel);
    return false;
  }
  fileInput.files = fileData.files;
  fileInput.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: false
  }));
  const isUploaded = await waitForCondition(() => !!getUploadedContainer(inputId), {
    timeout: 4000,
    interval: 100,
    observeTarget: document.body
  });
  return isUploaded ? (onSuccess(fieldLabel), true) : (onFailure(fieldLabel), false);
}
function parseMonthYear(text) {
  const dateMatch = text.trim().match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (!dateMatch) return null;
  const monthIndex = MONTH_INDEX_BY_NAME[dateMatch[1].toLowerCase()];
  const year = Number(dateMatch[2]);
  return monthIndex != null && Number.isFinite(year) ? {
    displayValue: `${MONTH_ABBREVIATIONS[monthIndex]} ${year}`,
    monthIndex,
    year
  } : null;
}
function isKulaDateInput(input) {
  return input.tagName.toLowerCase() === "input" && (input.classList.contains("kula-date-field-input-trigger") || input.closest(".kula-date-field-shell") !== null || input.closest(".react-datepicker-wrapper") !== null);
}
function getDatepickerPopper(input) {
  const dateFieldShell = input.closest(".kula-date-field-shell");
  return dateFieldShell?.querySelector(".react-datepicker-popper") || document.querySelector(".react-datepicker-popper");
}
function getDisplayedYear(popper) {
  const headerText = popper.querySelector(".react-datepicker-year-header")?.textContent || "";
  const yearMatch = headerText.match(/\b(\d{4})\b/);
  return yearMatch ? Number(yearMatch[1]) : null;
}
async function navigateToYear(popper, targetYear) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const currentYear = getDisplayedYear(popper);
    if (!currentYear) return false;
    if (currentYear === targetYear) return true;
    const direction = targetYear < currentYear ? "previous" : "next";
    const navigationButton = popper.querySelector(`.react-datepicker__navigation--${direction}`);
    if (!navigationButton) return false;
    navigationButton.click();
    await delay(120);
  }
  return getDisplayedYear(popper) === targetYear;
}
function findMonthOption(popper, parsedDate) {
  const monthOptions = Array.from(popper.querySelectorAll(".react-datepicker__month-text"));
  return monthOptions.find(option => {
    const className = String(option.className);
    const ariaLabel = option.getAttribute("aria-label") || "";
    const isDisabled = option.getAttribute("aria-disabled") === "true" || className.includes("react-datepicker__month-text--disabled");
    return !isDisabled && className.includes(`react-datepicker__month-${parsedDate.monthIndex}`) && (!ariaLabel || ariaLabel.includes(String(parsedDate.year)));
  }) || null;
}
async function fillMonthYearDate(input, value) {
  const parsedDate = parseMonthYear(value);
  if (!parsedDate) return false;
  input.focus();
  input.click();
  const isPopperOpen = await waitForCondition(() => !!getDatepickerPopper(input), {
    timeout: 3000,
    interval: 100,
    observeTarget: document.body
  });
  if (!isPopperOpen) return false;
  const popper = getDatepickerPopper(input);
  if (!popper) return false;
  const isYearReached = await navigateToYear(popper, parsedDate.year);
  if (!isYearReached) return false;
  const monthOption = findMonthOption(popper, parsedDate);
  return !!monthOption && (monthOption.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  })), monthOption.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  })), monthOption.click(), await waitForCondition(() => input.value.trim() === parsedDate.displayValue, {
    timeout: 1500,
    interval: 100,
    observeTarget: document.body
  }));
}
export async function fillInputTextField(input, value) {
  if (!input?.isConnected || input.disabled || input.matches(":disabled") || !value?.trim()) return false;
  if (isKulaDateInput(input) && (await fillMonthYearDate(input, value))) return input.isConnected && !input.disabled && !!input.value;
  if (input.readOnly) return false;
  input.focus();
  const valuePrototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const valueSetter = Object.getOwnPropertyDescriptor(valuePrototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value || "");else input.value = value || "";
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  await delay(80);
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    keyCode: 27,
    code: "Escape",
    bubbles: true,
    cancelable: true
  }));
  await delay(50);
  document.body.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  document.body.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  document.body.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }));
  await delay(50);
  return input.isConnected && !input.disabled && !input.readOnly && input.value === value && input.checkValidity();
}
export async function fillPhoneField(rule, value) {
  const input = rule.$input;
  if (!input || !value) return false;
  const digits = value.replace(/\D/g, "") || value;
  return await fillInputTextField(input, digits);
}
export async function fillSelectField(rule, values) {
  const targetValue = values?.[0];
  if (!targetValue) return false;
  const input = rule.$input;
  if (!input) return false;
  if (rule.label === KULA_PHONE_COUNTRY_CODE_LABEL && input.tagName.toLowerCase() === "button") return await fillKulaPhoneCountryCode(input, targetValue);
  if (input.tagName.toLowerCase() === "select") {
    const selectElement = input;
    if (!selectElement.isConnected || selectElement.disabled || selectElement.matches(":disabled")) return false;
    const isOptionEnabled = option => !option.disabled && !option.closest("optgroup[disabled]");
    const matchedSelectOption = findExactChoice(Array.from(selectElement.options).filter(isOptionEnabled), targetValue, option => option.textContent, option => option.value);
    return !!matchedSelectOption && (selectElement.value = matchedSelectOption.value, selectElement.dispatchEvent(new Event("change", {
      bubbles: true
    })), selectElement.dispatchEvent(new Event("input", {
      bubbles: true
    })), await delay(80), selectElement.isConnected && !selectElement.matches(":disabled") && isOptionEnabled(matchedSelectOption) && matchedSelectOption.isConnected && selectElement.selectedOptions[0] === matchedSelectOption && selectElement.checkValidity());
  }
  const comboboxInput = input;
  const isInputEnabled = () => comboboxInput.isConnected && !comboboxInput.disabled && !comboboxInput.matches(":disabled") && comboboxInput.getAttribute("aria-disabled") !== "true";
  if (!isInputEnabled()) return false;
  const selectContainer = comboboxInput.closest('[class*="-container"]');
  if (!selectContainer) return false;
  const isReadOnly = comboboxInput.getAttribute("aria-readonly") === "true" || comboboxInput.inputMode === "none";
  comboboxInput.focus();
  comboboxInput.dispatchEvent(new KeyboardEvent("keydown", {
    key: "ArrowDown",
    keyCode: 40,
    bubbles: true
  }));
  await delay(350);
  if (!isInputEnabled()) return false;
  if (!isReadOnly) {
    const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (valueSetter) valueSetter.call(comboboxInput, targetValue);else comboboxInput.value = targetValue;
    comboboxInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    comboboxInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(400);
  }
  const controlledIds = (comboboxInput.getAttribute("aria-controls") || comboboxInput.getAttribute("aria-owns") || "").split(/\s+/).filter(Boolean);
  const menus = controlledIds.length ? controlledIds.map(menuId => document.getElementById(menuId)).filter(menu => !!menu) : Array.from(selectContainer.querySelectorAll('[class*="-menu"], [role="listbox"]'));
  const outermostMenus = menus.filter(menu => !menus.some(otherMenu => otherMenu !== menu && otherMenu.contains(menu)));
  if (outermostMenus.length !== 1) return false;
  const menuOptions = Array.from(outermostMenus[0].querySelectorAll('[class*="-option"], [role="option"]'));
  const matchedOption = findExactChoice(menuOptions, targetValue, menuOption => menuOption.textContent);
  const isOptionSelectable = () => matchedOption?.isConnected && matchedOption.getAttribute("aria-disabled") !== "true" && !matchedOption.matches(":disabled") && !matchedOption.closest('[aria-disabled="true"], [inert]');
  if (!isInputEnabled() || !isOptionSelectable()) return false;
  matchedOption.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  matchedOption.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  matchedOption.click();
  await delay(100);
  const selectedLabels = Array.from(selectContainer.querySelectorAll('[class*="-singleValue"], [class*="-multiValueLabel"]')).map(valueElement => valueElement.textContent?.trim() || "");
  return isInputEnabled() && comboboxInput.checkValidity() && comboboxInput.getAttribute("aria-invalid") !== "true" && selectedLabels.length === 1 && isExactChoiceMatch(selectedLabels[0], targetValue);
}
async function fillExperiencePopoverSearch(input, value) {
  const fieldContainer = input.closest('[data-test-id="industry"], [data-test-id="location"]');
  if (!fieldContainer || !input.isConnected || input.disabled || input.readOnly) return false;
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (!valueSetter) return false;
  let committedValue = value;
  const setInputValue = nextValue => {
    valueSetter.call(input, nextValue);
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  };
  const getVisiblePopover = () => {
    const visiblePopovers = Array.from(fieldContainer.querySelectorAll('section.chakra-popover__content[role="dialog"]')).filter(popover => {
      const style = getComputedStyle(popover);
      return popover.isConnected && style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity || 1) > 0.1;
    });
    return visiblePopovers.length === 1 ? visiblePopovers[0] : null;
  };
  const clearAndFail = () => {
    if (input.isConnected && input.value === committedValue) {
      setInputValue("");
      input.blur();
    }
    return false;
  };
  input.focus();
  setInputValue(value);
  try {
    for (let attempt = 0; attempt < 20; attempt++) {
      await delay(150);
      if (!input.isConnected || input.value !== value) return false;
      const activePopover = getVisiblePopover();
      if (!activePopover || input.getAttribute("aria-busy") === "true") continue;
      const candidateOptions = Array.from(activePopover.children).filter(child => child instanceof HTMLElement && child.tagName === "DIV" && child.getAttribute("aria-disabled") !== "true" && !child.matches(":disabled") && !/^Add and select\b/i.test(child.textContent?.trim() || ""));
      const exactMatches = candidateOptions.filter(option => isExactChoiceMatch(option.textContent, value));
      const matchedOptions = exactMatches.length ? exactMatches : /\.location$/.test(input.name || input.id) ? candidateOptions.filter(option => isEquivalentKulaExperienceLocation(value, option.textContent?.trim() || "")) : [];
      if (matchedOptions.length !== 1) continue;
      const selectedOption = matchedOptions[0];
      const selectedText = selectedOption.textContent?.trim() || "";
      if (getVisiblePopover() !== activePopover || !selectedOption.isConnected || (selectedOption.dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true
      })), selectedOption.dispatchEvent(new MouseEvent("mouseup", {
        bubbles: true,
        cancelable: true
      })), selectedOption.click(), committedValue = selectedText, await delay(200), getVisiblePopover() || !isExactChoiceMatch(input.value, selectedText)) || (input.blur(), await delay(100), !input.isConnected || !isExactChoiceMatch(input.value, selectedText) || input.getAttribute("aria-invalid") === "true" || fieldContainer.hasAttribute("data-invalid") || fieldContainer.querySelector(".chakra-form__error-message"))) break;
      return true;
    }
    return clearAndFail();
  } catch (error) {
    clearAndFail();
    throw error;
  }
}
export async function fillSearchField(rule, values) {
  const searchValue = values?.[0];
  if (!searchValue) return;
  const input = rule.$input;
  if (!input) return;
  if (input.closest('[data-test-id="experience"]') && /^profile\.experience\[\d+\]\.(industry|location)$/.test(input.name || input.id)) return fillExperiencePopoverSearch(input, searchValue);
  const companyContainer = input.closest('[data-test-id="company"]');
  const isCompanyField = !!companyContainer;
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  const findDropdown = () => {
    const popovers = Array.from((companyContainer || document).querySelectorAll('.chakra-popover__content, [class*="popover__content"], section[role="dialog"]'));
    for (const popover of popovers) {
      const style = getComputedStyle(popover);
      if (style.visibility !== "hidden" && style.display !== "none" && parseFloat(style.opacity || "1") > 0.1) return popover;
    }
    if (isCompanyField) return null;
    const selectContainer = input.closest('[class*="-container"]');
    return selectContainer?.querySelector('[class*="-menu"]') || selectContainer?.querySelector('[role="listbox"]') || document.querySelector('[class*="-menu"]:not([style*="display: none"])') || document.querySelector('[role="listbox"]:not([style*="display: none"])');
  };
  const getDropdownOptions = dropdown => {
    if (isCompanyField) return Array.from(dropdown.children).filter(child => {
      const childText = child.textContent?.trim() || "";
      return child.tagName.toLowerCase() === "div" && !!child.querySelector("p") && !!childText && !/^Add and select\b/i.test(childText) && child.getAttribute("aria-disabled") !== "true";
    });
    const candidates = Array.from(dropdown.querySelectorAll('div[class*="css-"], p, span, [class*="-option"], [role="option"], li, button'));
    return candidates.filter(candidate => {
      const candidateText = (candidate.textContent || "").trim();
      if (candidateText.length === 0) return false;
      const nestedContainer = candidate.querySelector('div[class*="css-"], section, article');
      return !nestedContainer;
    });
  };
  const clickOption = async option => {
    option.scrollIntoView({
      block: "nearest",
      behavior: "auto"
    });
    await delay(50);
    option.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    await delay(30);
    option.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    option.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true
    }));
    await delay(200);
  };
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    input.focus();
    await delay(150);
    if (valueSetter) valueSetter.call(input, searchValue);else input.value = searchValue;
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    let activeDropdown = null;
    for (let pollIndex = 0; pollIndex < 15 && (await delay(200), !(activeDropdown = findDropdown())); pollIndex++);
    if (!activeDropdown) continue;
    let dropdownOptions = [];
    for (let optionPollIndex = 0; optionPollIndex < 10; optionPollIndex++) {
      await delay(200);
      const currentDropdown = findDropdown();
      if (!currentDropdown) {
        activeDropdown = null;
        break;
      }
      if ((dropdownOptions = getDropdownOptions(activeDropdown = currentDropdown)).length > 0) break;
    }
    if (!activeDropdown || dropdownOptions.length === 0) continue;
    const matchedOption = findExactChoice(dropdownOptions, searchValue, option => option.textContent);
    if (matchedOption && findDropdown()) {
      await clickOption(matchedOption);
      if (!findDropdown()) {
        if (isCompanyField && (!isExactChoiceMatch(input.value, matchedOption.textContent) || input.getAttribute("aria-invalid") === "true")) break;
        input.blur();
        await delay(100);
        if (isCompanyField) {
          if (!isExactChoiceMatch(input.value, matchedOption.textContent) || input.getAttribute("aria-invalid") === "true" || companyContainer?.querySelector(".chakra-form__error-message")) break;
          return true;
        }
        return;
      }
      if (!isCompanyField && (input.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Enter",
        keyCode: 13,
        bubbles: true
      })), await delay(150), !findDropdown())) {
        input.blur();
        await delay(100);
        return;
      }
    }
  }
  if (isCompanyField) {
    if (valueSetter) valueSetter.call(input, "");else input.value = "";
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    input.blur();
    return false;
  }
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Enter",
    keyCode: 13,
    bubbles: true
  }));
  await delay(150);
  input.blur();
  await delay(100);
}
export async function fillCheckboxField(rule, values) {
  const checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !values?.length || values.some(value => !value?.trim()) || checkboxes.some(checkbox => !checkbox.isConnected || checkbox.matches(":disabled"))) return false;
  const matchedCheckboxes = values.map(value => findExactChoice(checkboxes, value, checkbox => checkbox.labels?.[0]?.textContent || checkbox.closest("label")?.textContent || checkbox.getAttribute("aria-label"), checkbox => checkbox.value));
  if (matchedCheckboxes.some(matchedCheckbox => !matchedCheckbox)) return false;
  const checkboxesToCheck = new Set(matchedCheckboxes);
  for (const checkbox of checkboxes) if (checkboxesToCheck.has(checkbox) !== checkbox.checked) {
    checkbox.click();
    checkbox.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(60);
  }
  await delay(80);
  return checkboxes.every(checkbox => checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.checked === checkboxesToCheck.has(checkbox));
}
export async function fillRadioGroupField(rule, values) {
  const targetValue = values?.[0]?.toLowerCase().trim();
  if (!targetValue) return false;
  const radios = Array.from((rule.$radioParent || document).querySelectorAll('input[type="radio"]'));
  const matchedRadio = findExactChoice(radios.filter(radio => radio.isConnected && !radio.matches(":disabled")), targetValue, radio => radio.labels?.[0]?.textContent || radio.closest("label")?.textContent || radio.getAttribute("aria-label"), radio => radio.value);
  return !!matchedRadio && (matchedRadio.click(), matchedRadio.dispatchEvent(new Event("change", {
    bubbles: true
  })), await delay(60), matchedRadio.isConnected && !matchedRadio.matches(":disabled") && matchedRadio.checked);
}
export async function uploadResume(resume, onStart, onSuccess, onFailure) {
  await uploadFileToInput("resume", await fetchPdfAsBlob(resume), onStart, onSuccess, onFailure, "Resume/CV");
}
export async function uploadCoverLetter(coverLetter, onStart, onSuccess, onFailure) {
  await uploadFileToInput("cover_letter", await fetchCoverLetterPdfAsBlob(coverLetter), onStart, onSuccess, onFailure, "Cover Letter");
}
