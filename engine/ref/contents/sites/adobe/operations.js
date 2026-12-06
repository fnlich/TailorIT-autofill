var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "addEducation", () => addEducation),
  parcelHelpers.export(exports, "fillAgreementCheckbox", () => fillAgreementCheckbox),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume);
var _choiceMatch = require("~contents/methods/choice-match"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay");
async function fillDateField(input, value) {
  if (!input) return;
  let date = null;
  if (value.match(/^\d{4}-\d{2}-\d{2}$/)) date = new Date(value);
  else if (value.match(/^\d{4}-\d{2}$/)) date = new Date(value + "-01");
  else if (value.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
    let[monthPart, dayPart, yearPart] = value.split("/");
    date = new Date(parseInt(yearPart), parseInt(monthPart) - 1, parseInt(dayPart))
  } else date = new Date(value);
  if (!date || isNaN(date.getTime())) return;
  let year = date.getFullYear(),
    month = date.getMonth() + 1,
    day = date.getDate();
  String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
    input.focus(),
    input.click(),
    await (0, _delay.delay)(500);
  let datepickerPopper = null;
  for (let attempt = 0; attempt < 3 && !(datepickerPopper = document.querySelector(".react-datepicker-popper, .react-datepicker__portal")); attempt++)
    await (0, _delay.delay)(200);
  if (!datepickerPopper) return;
  let yearWrapper = datepickerPopper.querySelector(".react-datepicker__year-wrapper");
  if (yearWrapper) {
    let maxNavigations = 5, navigationCount = 0;
    for (; navigationCount < maxNavigations;) {
      datepickerPopper.querySelector(".react-datepicker-year-header");
      let yearElements = yearWrapper.querySelectorAll(".react-datepicker__year-text:not(.react-datepicker__year-text--disabled)"),
        visibleYears = Array.from(yearElements).map(yearElement => parseInt(yearElement.textContent?.trim() || "0")),
        minYear = Math.min(...visibleYears),
        maxYear = Math.max(...visibleYears);
      if (year >= minYear && year <= maxYear) break;
      if (year < minYear) {
        let previousYearButton = datepickerPopper.querySelector('button.react-datepicker__navigation--previous[aria-label="Previous Year"]');
        if (previousYearButton && !previousYearButton.disabled) previousYearButton.click(),
          await (0, _delay.delay)(300),
          navigationCount++;
        else break
      } else break
    }
    let yearOptions = yearWrapper.querySelectorAll(".react-datepicker__year-text:not(.react-datepicker__year-text--disabled)"),
      targetYearOption = Array.from(yearOptions).find(yearOption => yearOption.textContent?.trim() === year.toString());
    if (targetYearOption) {
      targetYearOption.click(), await (0, _delay.delay)(300);
      let selectedMonthView = datepickerPopper.querySelector(".react-datepicker__month-read-view--selected-month");
      if (selectedMonthView) {
        let monthNames = [
            "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
            "November", "December"
          ],
          targetMonthName = monthNames[month - 1],
          currentMonthName = selectedMonthView.textContent?.trim() || "";
        if (currentMonthName !== targetMonthName) {
          selectedMonthView.click(), await (0, _delay.delay)(200);
          let monthDropdown = datepickerPopper.querySelector(".react-datepicker__month-dropdown");
          if (monthDropdown) {
            let monthOptions = monthDropdown.querySelectorAll(".react-datepicker__month-option"),
              targetMonthOption = Array.from(monthOptions).find(monthOption => monthOption.textContent?.trim() === targetMonthName);
            targetMonthOption && (targetMonthOption.click(), await (0, _delay.delay)(200))
          }
        }
      }
      let dayClassName = `react-datepicker__day--${String(day).padStart(3, "0")}`,
        dayElement = datepickerPopper.querySelector(`.${dayClassName}:not(.react-datepicker__day--outside-month)`);
      if (!dayElement) {
        let dayElements = datepickerPopper.querySelectorAll(".react-datepicker__day:not(.react-datepicker__day--outside-month)");
        for (let dayCandidate of dayElements) {
          let ariaLabel = dayCandidate.getAttribute("aria-label") || "";
          if (ariaLabel.includes(`${month}/${day}/${year}`) || ariaLabel.includes(`${day}th, ${year}`)) {
            dayElement = dayCandidate;
            break
          }
        }
      }
      if (dayElement) {
        dayElement.click(),
          await (0, _delay.delay)(200),
          input.blur(),
          document.body.click(),
          await (0, _delay.delay)(100);
        return
      }
    }
  } else {
    let dayClassName = `react-datepicker__day--${String(day).padStart(3, "0")}`,
      dayElement = datepickerPopper.querySelector(`.${dayClassName}:not(.react-datepicker__day--outside-month)`);
    if (!dayElement) {
      let dayElements = datepickerPopper.querySelectorAll(".react-datepicker__day:not(.react-datepicker__day--outside-month)");
      for (let dayCandidate of dayElements) {
        let ariaLabel = dayCandidate.getAttribute("aria-label") || "";
        if (ariaLabel.includes(`${month}/${day}/${year}`) || ariaLabel.includes(`${day}th, ${year}`)) {
          dayElement = dayCandidate;
          break
        }
      }
    }
    if (dayElement) {
      dayElement.click(),
        await (0, _delay.delay)(200),
        input.blur(),
        document.body.click(),
        await (0, _delay.delay)(100);
      return
    }
  }
}
async function fillInputTextField(input, value) {
  if (!input || !value || "" === value.trim()) return;
  let inputId = input.id?.toLowerCase() || "",
    datepickerContainer = input.closest(".react-datepicker__input-container"),
    isDateInput = inputId.includes("date") || null != datepickerContainer;
  isDateInput && input instanceof HTMLInputElement
    ? await fillDateField(input, value)
    : await (0, _input.fillDefaultInputField)(input, value)
}
function findSelectOption(options, answer, label) {
  let answerText = String(answer ?? "").trim();
  if (!answerText) return;
  let validOptions = options.filter(option => "" !== option.value || option.textContent.trim().length > 0);
  answerText.toLowerCase();
  let exactOption = (0, _choiceMatch.findExactChoice)(
    validOptions,
    answerText,
    option => option.textContent,
    option => option.value
  );
  if (exactOption) return exactOption;
  let isPhoneCode = label.toLowerCase().includes("phone code");
  if (isPhoneCode) {
    let phoneCodeDigits = answerText.match(/\+\s*(\d{1,4})\b/)?.[1] ?? answerText.match(/\b(\d{1,4})\b/)?.[1];
    if (phoneCodeDigits) {
      let phoneCodeWithPlus = `+${phoneCodeDigits}`,
        phoneCodeOption = validOptions.find(option => {
          let optionText = option.textContent;
          return optionText.includes(phoneCodeWithPlus)
            || optionText.includes(`(${phoneCodeDigits})`)
            || optionText.includes(`+ ${phoneCodeDigits}`)
            || RegExp(`\\+?${phoneCodeDigits}\\b`).test(optionText)
        });
      if (phoneCodeOption) return phoneCodeOption
    }
  }
}
async function fillSelectField(rule, values) {
  if (!values || 0 === values.length) return;
  let value = values[0], select = rule.$input;
  if (!select) return;
  let options = Array.from(select.options),
    matchedOption = findSelectOption(options, value, rule.label);
  matchedOption
    && (select.value = matchedOption.value,
      select.dispatchEvent(new Event("change", { bubbles: true })),
      select.dispatchEvent(new Event("input", { bubbles: true })))
}
async function fillCheckboxField(rule, values) {
  rule.label;
  let checkboxes = rule.$checkboxs || [];
  if (rule.options, checkboxes.length)
    for (let value of values) {
      let isMatched = false;
      for (let checkbox of checkboxes) {
        let labelElement = checkbox.closest("label");
        if (labelElement) {
          let labelClone = labelElement.cloneNode(true),
            clonedCheckbox = labelClone.querySelector('input[type="checkbox"]');
          clonedCheckbox && clonedCheckbox.remove();
          let labelText = labelClone.textContent?.trim() || "";
          if ((0, _choiceMatch.isExactChoiceMatch)(labelText, value)) {
            checkbox.checked || checkbox.click(), isMatched = true;
            break
          }
        }
      }
    }
}
async function fillRadioGroupField(rule, values) {
  rule.label;
  let value = values?.[0];
  if (!value) return;
  let radioParent = rule.$radioParent;
  if (!radioParent) return;
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    targetRadio = null;
  for (let radio of radios) {
    if (radio.disabled) continue;
    let radioLabel = radio.closest("label"),
      radioTextSpan = radioLabel?.querySelector("span.radio-text"),
      radioText = radioTextSpan?.textContent?.trim() || "";
    if (radioText.toLowerCase().trim() === value.toLowerCase().trim()) {
      targetRadio = radio;
      break
    }
  }
  if (targetRadio) {
    let targetLabel = targetRadio.closest("label");
    targetLabel && (targetLabel.textContent || "").trim(),
      !targetRadio.checked
        && (targetRadio.checked = true,
          targetRadio.dispatchEvent(new Event("change", { bubbles: true })),
          targetRadio.dispatchEvent(new Event("click", { bubbles: true })),
          targetRadio.dispatchEvent(new Event("input", { bubbles: true })),
          targetLabel && targetLabel.click())
  }
}
async function addEducation() {
  let addButton = (0, _xpath.getFirstOrderedNodeSafe)(
    './/button[contains(@id, "array-button-add-educationData")]',
    document.body
  );
  addButton && (addButton.click(), await (0, _delay.delay)(500))
}
async function fillAgreementCheckbox() {
  let agreementIds = ["emailAgreement", "smsOptIn", "agreementCheck"];
  for (let agreementId of agreementIds) {
    let checkbox = document.querySelector(`input[aria-describedby="${agreementId}"][type="checkbox"]`);
    checkbox && !checkbox.checked && (checkbox.click(), await (0, _delay.delay)(200))
  }
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = document.querySelector('.resume-upload-wrapper input[type="file"]')
    || document.querySelector('input[type="file"]');
  fileInput
    && await (0, _dom.uploadFiles)(
      fileInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV"
    )
}
