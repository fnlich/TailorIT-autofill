import { findExactChoice, isExactChoiceMatch } from "../../fill/methods/choice-match";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { MAX_NAVIGATIONS, AGREEMENT_IDS } from "../../constants/sites/adobe";
import { MONTH_NAMES } from "../../constants/sites/shared";
export async function fillDateField(input, value) {
  if (!input) return;
  let date = null;
  if (value.match(/^\d{4}-\d{2}-\d{2}$/)) date = new Date(value);else if (value.match(/^\d{4}-\d{2}$/)) date = new Date(value + "-01");else if (value.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
    const [monthPart, dayPart, yearPart] = value.split("/");
    date = new Date(parseInt(yearPart), parseInt(monthPart) - 1, parseInt(dayPart));
  } else date = new Date(value);
  if (!date || isNaN(date.getTime())) return;
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  String(month).padStart(2, "0");
  String(day).padStart(2, "0");
  input.focus();
  input.click();
  await delay(500);
  let datepickerPopper = null;
  for (let attempt = 0; attempt < 3 && !(datepickerPopper = document.querySelector(".react-datepicker-popper, .react-datepicker__portal")); attempt++) await delay(200);
  if (!datepickerPopper) return;
  const yearWrapper = datepickerPopper.querySelector(".react-datepicker__year-wrapper");
  if (yearWrapper) {
    let navigationCount = 0;
    while (navigationCount < MAX_NAVIGATIONS) {
      datepickerPopper.querySelector(".react-datepicker-year-header");
      const yearElements = yearWrapper.querySelectorAll(".react-datepicker__year-text:not(.react-datepicker__year-text--disabled)");
      const visibleYears = Array.from(yearElements).map(yearElement => parseInt(yearElement.textContent?.trim() || "0"));
      const minYear = Math.min(...visibleYears);
      const maxYear = Math.max(...visibleYears);
      if (year >= minYear && year <= maxYear) break;
      if (year < minYear) {
        const previousYearButton = datepickerPopper.querySelector('button.react-datepicker__navigation--previous[aria-label="Previous Year"]');
        if (previousYearButton && !previousYearButton.disabled) {
          previousYearButton.click();
          await delay(300);
          navigationCount++;
        } else break;
      } else break;
    }
    const yearOptions = yearWrapper.querySelectorAll(".react-datepicker__year-text:not(.react-datepicker__year-text--disabled)");
    const targetYearOption = Array.from(yearOptions).find(yearOption => yearOption.textContent?.trim() === year.toString());
    if (targetYearOption) {
      targetYearOption.click();
      await delay(300);
      const selectedMonthView = datepickerPopper.querySelector(".react-datepicker__month-read-view--selected-month");
      if (selectedMonthView) {
        const targetMonthName = MONTH_NAMES[month - 1];
        const currentMonthName = selectedMonthView.textContent?.trim() || "";
        if (currentMonthName !== targetMonthName) {
          selectedMonthView.click();
          await delay(200);
          const monthDropdown = datepickerPopper.querySelector(".react-datepicker__month-dropdown");
          if (monthDropdown) {
            const monthOptions = monthDropdown.querySelectorAll(".react-datepicker__month-option");
            const targetMonthOption = Array.from(monthOptions).find(monthOption => monthOption.textContent?.trim() === targetMonthName);
            if (targetMonthOption) {
              targetMonthOption.click();
              await delay(200);
            }
          }
        }
      }
      const dayClassName = `react-datepicker__day--${String(day).padStart(3, "0")}`;
      let dayElement = datepickerPopper.querySelector(`.${dayClassName}:not(.react-datepicker__day--outside-month)`);
      if (!dayElement) {
        const dayElements = datepickerPopper.querySelectorAll(".react-datepicker__day:not(.react-datepicker__day--outside-month)");
        for (const dayCandidate of dayElements) {
          const ariaLabel = dayCandidate.getAttribute("aria-label") || "";
          if (ariaLabel.includes(`${month}/${day}/${year}`) || ariaLabel.includes(`${day}th, ${year}`)) {
            dayElement = dayCandidate;
            break;
          }
        }
      }
      if (dayElement) {
        dayElement.click();
        await delay(200);
        input.blur();
        document.body.click();
        await delay(100);
        return;
      }
    }
  } else {
    const dayClassName = `react-datepicker__day--${String(day).padStart(3, "0")}`;
    let dayElement = datepickerPopper.querySelector(`.${dayClassName}:not(.react-datepicker__day--outside-month)`);
    if (!dayElement) {
      const dayElements = datepickerPopper.querySelectorAll(".react-datepicker__day:not(.react-datepicker__day--outside-month)");
      for (const dayCandidate of dayElements) {
        const ariaLabel = dayCandidate.getAttribute("aria-label") || "";
        if (ariaLabel.includes(`${month}/${day}/${year}`) || ariaLabel.includes(`${day}th, ${year}`)) {
          dayElement = dayCandidate;
          break;
        }
      }
    }
    if (dayElement) {
      dayElement.click();
      await delay(200);
      input.blur();
      document.body.click();
      await delay(100);
      return;
    }
  }
}
export async function fillInputTextField(input, value) {
  if (!input || !value || value.trim() === "") return;
  const inputId = input.id?.toLowerCase() || "";
  const datepickerContainer = input.closest(".react-datepicker__input-container");
  const isDateInput = inputId.includes("date") || datepickerContainer != null;
  if (isDateInput && input instanceof HTMLInputElement) await fillDateField(input, value);else await fillDefaultInputField(input, value);
}
function findSelectOption(options, answer, label) {
  const answerText = String(answer ?? "").trim();
  if (!answerText) return;
  const validOptions = options.filter(option => option.value !== "" || option.textContent.trim().length > 0);
  answerText.toLowerCase();
  const exactOption = findExactChoice(validOptions, answerText, option => option.textContent, option => option.value);
  if (exactOption) return exactOption;
  const isPhoneCode = label.toLowerCase().includes("phone code");
  if (isPhoneCode) {
    const phoneCodeDigits = answerText.match(/\+\s*(\d{1,4})\b/)?.[1] ?? answerText.match(/\b(\d{1,4})\b/)?.[1];
    if (phoneCodeDigits) {
      const phoneCodeWithPlus = `+${phoneCodeDigits}`;
      const phoneCodeOption = validOptions.find(option => {
        const optionText = option.textContent;
        return optionText.includes(phoneCodeWithPlus) || optionText.includes(`(${phoneCodeDigits})`) || optionText.includes(`+ ${phoneCodeDigits}`) || RegExp(`\\+?${phoneCodeDigits}\\b`).test(optionText);
      });
      if (phoneCodeOption) return phoneCodeOption;
    }
  }
}
export async function fillSelectField(rule, values) {
  if (!values || values.length === 0) return;
  const value = values[0];
  const select = rule.$input;
  if (!select) return;
  const options = Array.from(select.options);
  const matchedOption = findSelectOption(options, value, rule.label);
  if (matchedOption) {
    select.value = matchedOption.value;
    select.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    select.dispatchEvent(new Event("input", {
      bubbles: true
    }));
  }
}
export async function fillCheckboxField(rule, values) {
  rule.label;
  const checkboxes = rule.$checkboxs || [];
  rule.options;
  if (checkboxes.length) for (const value of values) {
    let isMatched = false;
    for (const checkbox of checkboxes) {
      const labelElement = checkbox.closest("label");
      if (labelElement) {
        const labelClone = labelElement.cloneNode(true);
        const clonedCheckbox = labelClone.querySelector('input[type="checkbox"]');
        if (clonedCheckbox) clonedCheckbox.remove();
        const labelText = labelClone.textContent?.trim() || "";
        if (isExactChoiceMatch(labelText, value)) {
          if (!checkbox.checked) checkbox.click();
          isMatched = true;
          break;
        }
      }
    }
  }
}
export async function fillRadioGroupField(rule, values) {
  rule.label;
  const value = values?.[0];
  if (!value) return;
  const radioParent = rule.$radioParent;
  if (!radioParent) return;
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  let targetRadio = null;
  for (const radio of radios) {
    if (radio.disabled) continue;
    const radioLabel = radio.closest("label");
    const radioTextSpan = radioLabel?.querySelector("span.radio-text");
    const radioText = radioTextSpan?.textContent?.trim() || "";
    if (radioText.toLowerCase().trim() === value.toLowerCase().trim()) {
      targetRadio = radio;
      break;
    }
  }
  if (targetRadio) {
    const targetLabel = targetRadio.closest("label");
    if (targetLabel) (targetLabel.textContent || "").trim();
    if (!targetRadio.checked) {
      targetRadio.checked = true;
      targetRadio.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      targetRadio.dispatchEvent(new Event("click", {
        bubbles: true
      }));
      targetRadio.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      if (targetLabel) targetLabel.click();
    }
  }
}
export async function addEducation() {
  const addButton = getFirstOrderedNodeSafe('.//button[contains(@id, "array-button-add-educationData")]', document.body) as HTMLButtonElement;
  if (addButton) {
    addButton.click();
    await delay(500);
  }
}
export async function fillAgreementCheckbox() {
  for (const agreementId of AGREEMENT_IDS) {
    const checkbox = document.querySelector<HTMLInputElement>(`input[aria-describedby="${agreementId}"][type="checkbox"]`);
    if (checkbox && !checkbox.checked) {
      checkbox.click();
      await delay(200);
    }
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const fileInput = document.querySelector('.resume-upload-wrapper input[type="file"]') || document.querySelector('input[type="file"]');
  if (fileInput) await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
}
