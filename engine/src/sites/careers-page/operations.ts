import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { delay } from "../../utils/delay";
import { MONTH_NAMES } from "./answer";
import { detectEduExpType } from "./rules";
export function querySelectorAllInDocumentAndShadows(selector) {
  const results = [];
  const seenElements = new Set();
  const collectFromRoot = root => {
    root.querySelectorAll(selector).forEach(matchedElement => {
      if (!seenElements.has(matchedElement)) {
        seenElements.add(matchedElement);
        results.push(matchedElement);
      }
    });
    root.querySelectorAll("*").forEach(node => {
      const shadowRoot = node.shadowRoot;
      if (shadowRoot) collectFromRoot(shadowRoot);
    });
  };
  collectFromRoot(document);
  return results;
}
export function querySelectorInDocumentAndShadows(selector) {
  const elements = querySelectorAllInDocumentAndShadows(selector);
  return elements.length > 0 ? elements[0] : null;
}
function isElementEditable(element) {
  return element.isConnected && !element.matches(":disabled") && !("readOnly" in element && element.readOnly) && element.getAttribute("aria-disabled") !== "true";
}
function isElementValid(element) {
  return isElementEditable(element) && element.validity.valid && element.getAttribute("aria-invalid") !== "true";
}
export async function fillInputTextField(input, value) {
  if (!input || typeof value !== "string" || !value.trim() || !isElementEditable(input)) return false;
  const clonedInput = input.cloneNode(false);
  clonedInput.value = value;
  if (clonedInput.value !== value || !clonedInput.validity.valid || clonedInput.maxLength >= 0 && value.length > clonedInput.maxLength || (input.focus(), !isElementEditable(input))) return false;
  const inputPrototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const nativeValueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  return !!nativeValueSetter && (nativeValueSetter.call(input, value), input.dispatchEvent(new Event("input", {
    bubbles: true
  })), input.dispatchEvent(new Event("change", {
    bubbles: true
  })), input.blur(), await delay(100), isElementValid(input) && input.value === value);
}
export async function fillNumberField(rule, answer) {
  if (Array.isArray(answer) && answer.length !== 1) return false;
  const rawValue = Array.isArray(answer) ? answer[0] : answer;
  if (typeof rawValue !== "string" && typeof rawValue !== "number") return false;
  const numberText = String(rawValue).trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(numberText)) return false;
  const input = rule.$input;
  if (!input?.isConnected || input.disabled || input.readOnly) return false;
  const clonedInput = input.cloneNode(false);
  clonedInput.value = numberText;
  if (clonedInput.value !== numberText || !clonedInput.validity.valid) return false;
  const isFilled = await fillInputTextField(input, numberText);
  return isFilled && isElementValid(input) && input.value === numberText;
}
export async function fillSelectField(rule, answer) {
  const select = rule.$input;
  if (!(select instanceof HTMLSelectElement) || select.multiple || !isElementEditable(select) || Array.isArray(answer) && answer.length !== 1) return false;
  const answerText = Array.isArray(answer) ? answer[0] : answer;
  if (typeof answerText !== "string" || !answerText.trim()) return false;
  const options = Array.from(select.options);
  const matchedOptions = options.filter(option => (option.textContent?.trim() || option.value) === answerText || option.value === answerText);
  if (matchedOptions.length !== 1) return false;
  const targetOption = matchedOptions[0];
  const targetValue = targetOption.value;
  const targetText = targetOption.textContent?.trim() || targetOption.value;
  const isTargetOptionSelectable = () => targetOption.isConnected && select.contains(targetOption) && targetOption.value === targetValue && (targetOption.textContent?.trim() || targetOption.value) === targetText && !targetOption.disabled && !(targetOption.parentElement instanceof HTMLOptGroupElement && targetOption.parentElement.disabled);
  if (!isTargetOptionSelectable() || options.filter(option => option.value === targetOption.value).length !== 1) return false;
  select.focus();
  const currentOptions = Array.from(select.options);
  return !!(isElementEditable(select) && isTargetOptionSelectable()) && currentOptions.filter(option => option.value === targetOption.value).length === 1 && (select.selectedIndex = currentOptions.indexOf(targetOption), select.dispatchEvent(new Event("input", {
    bubbles: true
  })), select.dispatchEvent(new Event("change", {
    bubbles: true
  })), select.blur(), await delay(100), isElementValid(select) && isTargetOptionSelectable() && targetOption.selected && select.value === targetValue);
}
export async function fillCheckboxField(rule, answer) {
  const groupCheckboxes = rule.$checkboxs;
  const checkboxes = groupCheckboxes?.length ? groupCheckboxes : [rule.$input];
  if (checkboxes.length === 0 || checkboxes.some(checkbox => !(checkbox instanceof HTMLInputElement) || !isElementEditable(checkbox))) return false;
  const answers = Array.isArray(answer) ? answer : [answer];
  if (answers.some(answerItem => typeof answerItem !== "string" && typeof answerItem !== "boolean")) return false;
  const normalizedAnswers = answers.map(answerItem => String(answerItem).toLowerCase().trim()).filter(Boolean);
  const checkboxesToCheck = new Set();
  const getCheckboxLabel = checkbox => (checkbox.closest("label")?.textContent || checkbox.getAttribute("aria-label") || checkbox.value || "").toLowerCase().trim();
  if (checkboxes.length === 1) {
    if (normalizedAnswers.length !== 1) return false;
    if (["yes", "true", "1"].includes(normalizedAnswers[0]) || isExactChoiceMatch(getCheckboxLabel(checkboxes[0]), normalizedAnswers[0])) checkboxesToCheck.add(checkboxes[0]);else if (!["no", "false", "0"].includes(normalizedAnswers[0])) return false;
  } else for (const answerText of normalizedAnswers) {
    const matchedCheckboxes = checkboxes.filter(checkbox => isExactChoiceMatch(getCheckboxLabel(checkbox), answerText));
    if (matchedCheckboxes.length !== 1) return false;
    checkboxesToCheck.add(matchedCheckboxes[0]);
  }
  const customCheckboxButtons = checkboxes.map(checkbox => {
    const siblingButtons = checkbox.parentElement?.querySelectorAll('button[role="checkbox"][data-testid="m-checkbox"]');
    return siblingButtons?.length === 1 ? siblingButtons[0] : null;
  });
  const isCustomButtonEnabled = customButton => !customButton || customButton.isConnected && !customButton.matches(":disabled") && customButton.getAttribute("aria-disabled") !== "true";
  if (customCheckboxButtons.some(customButton => !isCustomButtonEnabled(customButton))) return false;
  for (let i = 0; i < checkboxes.length; i++) {
    const checkbox = checkboxes[i];
    const customButton = customCheckboxButtons[i];
    if (!isElementEditable(checkbox) || !isCustomButtonEnabled(customButton)) return false;
    const isChecked = customButton ? customButton.getAttribute("aria-checked") === "true" : checkbox.checked;
    if (isChecked !== checkboxesToCheck.has(checkbox)) {
      (customButton || checkbox).click();
      await delay(100);
    }
  }
  await delay(100);
  return checkboxes.every((checkbox, index) => isElementValid(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox) && isCustomButtonEnabled(customCheckboxButtons[index]) && (!customCheckboxButtons[index] || customCheckboxButtons[index].getAttribute("aria-checked") === "true" === checkboxesToCheck.has(checkbox)));
}
export async function fillRadioGroupFiled(rule, answer) {
  const answerText = Array.isArray(answer) ? answer[0] : answer;
  if (typeof answerText !== "string" || !answerText.trim()) return false;
  const radioParent = rule.$radioParent;
  const radios = radioParent ? Array.from(radioParent.querySelectorAll('input[type="radio"]')) : [];
  const ruleInput = rule.$input;
  const matchedRadios = radios.filter(radio => {
    if (ruleInput && (radio.name !== ruleInput.name || radio.form !== ruleInput.form) || !radio.isConnected || radio.disabled || radio.matches(":disabled")) return false;
    const radioValue = radio.value || radio.getAttribute("value");
    const labelTexts = Array.from(radio.labels || []).map(label => label.textContent?.trim() || "");
    const wrappingLabelText = radio.closest("label")?.textContent?.trim();
    const siblingLabelText = radio.nextElementSibling?.tagName === "LABEL" ? radio.nextElementSibling.textContent?.trim() : "";
    return [radioValue, radio.id, ...labelTexts, wrappingLabelText, siblingLabelText].some(candidateText => candidateText && isExactChoiceMatch(candidateText, answerText));
  });
  if (matchedRadios.length !== 1) return false;
  const targetRadio = matchedRadios[0];
  if (!targetRadio.checked) targetRadio.click();
  await delay(100);
  return targetRadio.isConnected && !targetRadio.disabled && !targetRadio.matches(":disabled") && targetRadio.checked;
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const fileInputs = querySelectorAllInDocumentAndShadows('input[type="file"]');
  const resumeInput = fileInputs[0];
  if (!resumeInput) {
    console.warn("No resume input found");
    return;
  }
  const resumeDataTransfer = await fetchPdfAsBlob(resumeInfo);
  console.debug("[careers-page][resume] blob ready", {
    fileCount: resumeDataTransfer.files.length
  });
  console.debug("[careers-page][resume] DOM upload started");
  await uploadFiles(resumeInput, resumeDataTransfer, updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
  console.debug("[careers-page][resume] DOM upload completed", {
    selectedFileCount: resumeInput.files?.length || 0
  });
  if (!resumeInput.files?.length) console.warn("[careers-page][resume] file input has no selected file");
}
export async function removeResume() {
  const deleteButtons = querySelectorAllInDocumentAndShadows('button[aria-label="Delete"], button[class*="delete"]');
  const deleteButton = deleteButtons[0];
  if (deleteButton) {
    deleteButton.click();
    await delay(500);
  }
}
export async function fillDateField(rule, dateString) {
  const normalizedDate = dateString.trim().replace(/-/g, "/");
  if (!/^(?:\d{4}(?:\/\d{1,2}(?:\/\d{1,2})?)?|\d{1,2}\/\d{1,2}\/\d{4}|\d{1,2}\/\d{4})$/.test(normalizedDate)) return false;
  const dateParts = normalizedDate.split("/");
  let year = 0;
  let monthIndex = 0;
  let day = 1;
  if (dateParts.length === 3) {
    if (/^\d{4}$/.test(dateParts[0])) {
      year = parseInt(dateParts[0], 10);
      monthIndex = parseInt(dateParts[1], 10) - 1;
      day = parseInt(dateParts[2], 10);
    } else {
      if (!/^\d{4}$/.test(dateParts[2])) {
        console.warn("Invalid date format, expected MM/DD/YYYY, YYYY-MM-DD, YYYY/MM/DD, YYYY-MM, YYYY/MM or YYYY:", dateString);
        return false;
      }
      monthIndex = parseInt(dateParts[0], 10) - 1;
      day = parseInt(dateParts[1], 10);
      year = parseInt(dateParts[2], 10);
    }
  } else if (dateParts.length === 2) {
    if (/^\d{4}$/.test(dateParts[0])) {
      year = parseInt(dateParts[0], 10);
      monthIndex = parseInt(dateParts[1], 10) - 1;
    } else {
      if (!/^\d{4}$/.test(dateParts[1])) {
        console.warn("Invalid date format, expected MM/DD/YYYY, YYYY-MM-DD, YYYY/MM/DD, YYYY-MM, YYYY/MM or YYYY:", dateString);
        return false;
      }
      monthIndex = parseInt(dateParts[0], 10) - 1;
      year = parseInt(dateParts[1], 10);
    }
  } else {
    if (!(dateParts.length === 1 && /^\d{4}$/.test(dateParts[0]))) {
      console.warn("Invalid date format, expected MM/DD/YYYY, YYYY-MM-DD, YYYY/MM/DD, YYYY-MM, YYYY/MM or YYYY:", dateString);
      return false;
    }
    year = parseInt(dateParts[0], 10);
    monthIndex = 0;
    day = 1;
  }
  if (!Number.isFinite(day) || day < 1 || day > 31) {
    console.warn("Invalid day in date:", dateString);
    return false;
  }
  const monthName = MONTH_NAMES[monthIndex];
  if (!monthName) {
    console.warn("Invalid month in date:", dateString);
    return false;
  }
  const input = rule.$input;
  if (!input?.isConnected || input.matches(":disabled") || input.closest('[aria-disabled="true"]')) return false;
  const targetDate = new Date(year, monthIndex, day);
  if (targetDate.getFullYear() !== year || targetDate.getMonth() !== monthIndex || targetDate.getDate() !== day) return false;
  const isDateApplied = () => {
    if (!input.isConnected || input.matches(":disabled") || input.closest('[aria-disabled="true"]') || !input.checkValidity() || input.getAttribute("aria-invalid") === "true") return false;
    const valueParts = input.value.trim().replace(/-/g, "/").split("/");
    return valueParts.length === 3 && (/^\d{4}$/.test(valueParts[0]) ? Number(valueParts[0]) === year && Number(valueParts[1]) === monthIndex + 1 && Number(valueParts[2]) === day : Number(valueParts[2]) === year && Number(valueParts[0]) === monthIndex + 1 && Number(valueParts[1]) === day);
  };
  const inputInfo = {
    label: rule.label,
    name: input.name,
    placeholder: input.placeholder,
    className: input.className,
    readOnly: input.readOnly
  };
  const findOpenCalendar = () => {
    const openCalendars = Array.from(document.querySelectorAll(".flatpickr-calendar.open"));
    if (openCalendars.length > 0) return openCalendars[openCalendars.length - 1];
    const visibleCalendars = Array.from(document.querySelectorAll<HTMLElement>(".flatpickr-calendar")).filter(calendarElement => calendarElement.offsetParent !== null);
    return visibleCalendars.length > 0 ? visibleCalendars[visibleCalendars.length - 1] : null;
  };
  let calendar = null;
  let openedAtClickAttempt = -1;
  let openedAtPollAttempt = -1;
  for (let clickAttempt = 0; clickAttempt < 4; clickAttempt++) {
    input.focus();
    input.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true
    }));
    input.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true
    }));
    input.click();
    for (let pollAttempt = 0; pollAttempt < 6; pollAttempt++) {
      if (calendar = findOpenCalendar()) {
        openedAtClickAttempt = clickAttempt;
        openedAtPollAttempt = pollAttempt;
        break;
      }
      await delay(100);
    }
    if (calendar) break;
  }
  if (!calendar) {
    console.warn("flatpickr calendar not found after click retries, falling back to direct input", {
      input: inputInfo,
      target: {
        year,
        month: monthIndex,
        day
      }
    });
    return (await fillInputTextField(input, dateString)) && isDateApplied();
  }
  const yearInput = calendar.querySelector("input.numInput.cur-year");
  if (yearInput) {
    yearInput.value = String(year);
    yearInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    yearInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(200);
  }
  const monthSelect = calendar.querySelector("select.flatpickr-monthDropdown-months");
  const availableMonths = monthSelect ? Array.from(monthSelect.options).map(option => option.value) : [];
  if (monthSelect && !availableMonths.includes(String(monthIndex))) console.warn("[careers-page][date] target month not available", {
    input: inputInfo,
    targetMonth: monthIndex,
    availableMonths
  });
  if (monthSelect) {
    monthSelect.value = String(monthIndex);
    monthSelect.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(200);
  }
  const dayAriaLabel = `${monthName} ${day}, ${year}`;
  const dayCell = calendar.querySelector(`.flatpickr-day:not(.nextMonthDay):not(.prevMonthDay)[aria-label="${dayAriaLabel}"]`);
  if (dayCell) {
    if (dayCell.classList.contains("flatpickr-disabled")) {
      console.warn("[careers-page][date] target day is disabled", {
        input: inputInfo,
        ariaLabel: dayAriaLabel,
        className: dayCell.className
      });
      return false;
    }
    if (!dayCell.isConnected || dayCell.getAttribute("aria-disabled") === "true" || input.matches(":disabled")) return false;
    dayCell.click();
    await delay(200);
  } else {
    const exactDayCell = calendar.querySelector(`.flatpickr-day[aria-label="${dayAriaLabel}"]`);
    const sampleAriaLabels = Array.from(calendar.querySelectorAll(".flatpickr-day[aria-label]")).slice(0, 14).map(dayElement => dayElement.getAttribute("aria-label"));
    console.warn("[careers-page][date] Day cell not found for aria-label", {
      input: inputInfo,
      ariaLabel: dayAriaLabel,
      exactMatchedButOutOfMonthOrDisabled: !!exactDayCell,
      exactClassName: exactDayCell?.className || "",
      sampleAriaLabels
    });
    return (await fillInputTextField(input, dateString)) && isDateApplied();
  }
  return isDateApplied();
}
export async function fillPhoneField(rule, phoneNumber) {
  const input = rule.$input;
  const phoneInputContainer = input.closest(".PhoneInput");
  if (!phoneInputContainer) return await fillInputTextField(input, phoneNumber);
  {
    const countryButton = phoneInputContainer.querySelector('button[type="button"]');
    if (countryButton) {
      const usFlagIcon = countryButton.querySelector('svg[title="US"]');
      if (!usFlagIcon) {
        countryButton.click();
        await delay(300);
        const usOption = document.querySelector<HTMLLIElement>('[role="option"][data-country="US"], [role="option"][data-value="US"], li:has(svg[title="US"])');
        if (usOption) {
          usOption.click();
          await delay(200);
        } else console.warn("US/Canada option not found in country selector");
      }
    }
    return await fillInputTextField(input, phoneNumber);
  }
}
export async function clickExpandButton(selector) {
  const expandButton = document.querySelector(selector);
  return expandButton ? (expandButton.click(), await delay(500), true) : (console.warn(`Element not found for selector: "${selector}"`), false);
}
export async function addEducationSection(count) {
  if (!(count <= 0)) for (let i = 0; i < count; i++) {
    const educationGroup = Array.from(document.querySelectorAll(".form-group")).find(formGroup => detectEduExpType(formGroup) === "education");
    const buttons = (educationGroup || document).querySelectorAll("button");
    let addButton = null;
    for (const button of buttons) {
      const buttonText = button.textContent?.trim().toLowerCase() || "";
      if (buttonText.includes("add") && buttonText.includes("education")) {
        addButton = button;
        break;
      }
    }
    if (addButton) {
      addButton.click();
      await delay(500);
    } else {
      console.warn("Add Education button not found");
      break;
    }
  }
}
export async function addEmploymentSection(count) {
  if (!(count <= 0)) for (let i = 0; i < count; i++) {
    const experienceGroup = Array.from(document.querySelectorAll(".form-group")).find(formGroup => detectEduExpType(formGroup) === "experience");
    const buttons = (experienceGroup || document).querySelectorAll("button");
    let addButton = null;
    for (const button of buttons) {
      const buttonText = button.textContent?.trim().toLowerCase() || "";
      if (buttonText.includes("add") && buttonText.includes("experience")) {
        addButton = button;
        break;
      }
    }
    if (addButton) {
      addButton.click();
      await delay(500);
    } else {
      console.warn("Add Experience button not found");
      break;
    }
  }
}
export async function clickSaveButton(sectionItem) {
  const sectionItems = document.querySelectorAll(".education-experience-item");
  const targetItem = sectionItem || sectionItems[sectionItems.length - 1];
  if (!targetItem) return false;
  const itemElement = targetItem;
  const saveButton = Array.from(itemElement.querySelectorAll("button")).find(button => {
    const buttonText = button.textContent?.trim().toLowerCase() || "";
    return buttonText === "save";
  });
  return saveButton ? (saveButton.click(), await delay(500), true) : (console.warn("Save button not found in education-experience-item"), false);
}
export async function preFillForm() {
  await delay(500);
  try {
    const formGroups = querySelectorAllInDocumentAndShadows(".form-group");
    const salaryGroup = formGroups.find(formGroup => {
      const labelText = formGroup.querySelector(":scope > label")?.textContent?.toLowerCase() || "";
      return labelText.includes("salary desired") || labelText.includes("salary expectations");
    });
    if (salaryGroup) {
      const currencySelect = salaryGroup.querySelector("#expected_currency");
      const frequencySelect = salaryGroup.querySelector("#expected_frequency");
      if (currencySelect) {
        currencySelect.value = "1";
        currencySelect.dispatchEvent(new Event("change", {
          bubbles: true
        }));
      }
      if (frequencySelect) {
        frequencySelect.value = "month";
        frequencySelect.dispatchEvent(new Event("change", {
          bubbles: true
        }));
      }
    }
  } catch {}
}
