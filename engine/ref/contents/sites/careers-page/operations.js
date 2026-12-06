var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "querySelectorAllInDocumentAndShadows",
    () => querySelectorAllInDocumentAndShadows
  ),
  parcelHelpers.export(
    exports,
    "querySelectorInDocumentAndShadows",
    () => querySelectorInDocumentAndShadows
  ),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillNumberField", () => fillNumberField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(exports, "fillPhoneField", () => fillPhoneField),
  parcelHelpers.export(exports, "clickExpandButton", () => clickExpandButton),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "addEmploymentSection", () => addEmploymentSection),
  parcelHelpers.export(exports, "clickSaveButton", () => clickSaveButton),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm);
var _choiceMatch = require("~contents/methods/choice-match"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _delay = require("~utils/delay"),
  _answer2 = require("./answer"),
  _rules = require("./rules");
function querySelectorAllInDocumentAndShadows(selector) {
  let results = [],
    seenElements = new Set,
    collectFromRoot = root => {
      root.querySelectorAll(selector)
        .forEach(matchedElement => {
          seenElements.has(matchedElement) || (seenElements.add(matchedElement),
            results.push(matchedElement))
        }),
        root.querySelectorAll("*")
          .forEach(node => {
            let shadowRoot = node.shadowRoot;
            shadowRoot && collectFromRoot(shadowRoot)
          })
    };
  return collectFromRoot(document), results
}
function querySelectorInDocumentAndShadows(selector) {
  let elements = querySelectorAllInDocumentAndShadows(selector);
  return elements.length > 0 ? elements[0] : null
}
function isElementEditable(element) {
  return element.isConnected
    && !element.matches(":disabled")
    && !("readOnly" in element && element.readOnly)
    && "true" !== element.getAttribute("aria-disabled")
}
function isElementValid(element) {
  return isElementEditable(element) && element.validity.valid && "true" !== element.getAttribute("aria-invalid")
}
async function fillInputTextField(input, value) {
  if (!input || "string" != typeof value || !value.trim() || !isElementEditable(input)) return false;
  let clonedInput = input.cloneNode(false);
  if (clonedInput.value = value,
    clonedInput.value !== value
      || !clonedInput.validity.valid
      || clonedInput.maxLength >= 0 && value.length > clonedInput.maxLength
      || (input.focus(), !isElementEditable(input)))
    return false;
  let inputPrototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
    nativeValueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  return !!nativeValueSetter
    && (nativeValueSetter.call(input, value),
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      input.blur(),
      await (0, _delay.delay)(100),
      isElementValid(input) && input.value === value)
}
async function fillNumberField(rule, answer) {
  if (Array.isArray(answer) && 1 !== answer.length) return false;
  let rawValue = Array.isArray(answer) ? answer[0] : answer;
  if ("string" != typeof rawValue && "number" != typeof rawValue) return false;
  let numberText = String(rawValue).trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(numberText)) return false;
  let input = rule.$input;
  if (!input?.isConnected || input.disabled || input.readOnly) return false;
  let clonedInput = input.cloneNode(false);
  if (clonedInput.value = numberText,
    clonedInput.value !== numberText || !clonedInput.validity.valid) return false;
  let isFilled = await fillInputTextField(input, numberText);
  return isFilled && isElementValid(input) && input.value === numberText
}
async function fillSelectField(rule, answer) {
  let select = rule.$input;
  if (!(select instanceof HTMLSelectElement)
    || select.multiple
    || !isElementEditable(select)
    || Array.isArray(answer) && 1 !== answer.length)
    return false;
  let answerText = Array.isArray(answer) ? answer[0] : answer;
  if ("string" != typeof answerText || !answerText.trim()) return false;
  let options = Array.from(select.options),
    matchedOptions = options.filter(option => (option.textContent?.trim() || option.value) === answerText || option.value === answerText);
  if (1 !== matchedOptions.length) return false;
  let targetOption = matchedOptions[0],
    targetValue = targetOption.value,
    targetText = targetOption.textContent?.trim() || targetOption.value,
    isTargetOptionSelectable = () => targetOption.isConnected
      && select.contains(targetOption)
      && targetOption.value === targetValue
      && (targetOption.textContent?.trim() || targetOption.value) === targetText
      && !targetOption.disabled
      && !(targetOption.parentElement instanceof HTMLOptGroupElement && targetOption.parentElement.disabled);
  if (!isTargetOptionSelectable() || 1 !== options.filter(option => option.value === targetOption.value).length) return false;
  select.focus();
  let currentOptions = Array.from(select.options);
  return !!(isElementEditable(select) && isTargetOptionSelectable())
    && 1 === currentOptions.filter(option => option.value === targetOption.value).length
    && (select.selectedIndex = currentOptions.indexOf(targetOption),
      select.dispatchEvent(new Event("input", { bubbles: true })),
      select.dispatchEvent(new Event("change", { bubbles: true })),
      select.blur(),
      await (0, _delay.delay)(100),
      isElementValid(select) && isTargetOptionSelectable() && targetOption.selected && select.value === targetValue)
}
async function fillCheckboxField(rule, answer) {
  let groupCheckboxes = rule.$checkboxs,
    checkboxes = groupCheckboxes?.length ? groupCheckboxes : [rule.$input];
  if (0 === checkboxes.length
    || checkboxes.some(checkbox => !(checkbox instanceof HTMLInputElement) || !isElementEditable(checkbox))) return false;
  let answers = Array.isArray(answer) ? answer : [answer];
  if (answers.some(answerItem => "string" != typeof answerItem && "boolean" != typeof answerItem)) return false;
  let normalizedAnswers = answers.map(answerItem => String(answerItem).toLowerCase().trim()).filter(Boolean),
    checkboxesToCheck = new Set,
    getCheckboxLabel = checkbox => (checkbox.closest("label")?.textContent || checkbox.getAttribute("aria-label") || checkbox.value || "").toLowerCase()
      .trim();
  if (1 === checkboxes.length) {
    if (1 !== normalizedAnswers.length) return false;
    if (["yes", "true", "1"].includes(normalizedAnswers[0])
      || (0, _choiceMatch.isExactChoiceMatch)(getCheckboxLabel(checkboxes[0]), normalizedAnswers[0])) checkboxesToCheck.add(checkboxes[0]);
    else if (!["no", "false", "0"].includes(normalizedAnswers[0])) return false
  } else
    for (let answerText of normalizedAnswers) {
      let matchedCheckboxes = checkboxes.filter(checkbox => (0, _choiceMatch.isExactChoiceMatch)(getCheckboxLabel(checkbox), answerText));
      if (1 !== matchedCheckboxes.length) return false;
      checkboxesToCheck.add(matchedCheckboxes[0])
    }
  let customCheckboxButtons = checkboxes.map(checkbox => {
      let siblingButtons = checkbox.parentElement?.querySelectorAll('button[role="checkbox"][data-testid="m-checkbox"]');
      return siblingButtons?.length === 1 ? siblingButtons[0] : null
    }),
    isCustomButtonEnabled = customButton => !customButton
      || customButton.isConnected
        && !customButton.matches(":disabled")
        && "true" !== customButton.getAttribute("aria-disabled");
  if (customCheckboxButtons.some(customButton => !isCustomButtonEnabled(customButton))) return false;
  for (let i = 0; i < checkboxes.length; i++) {
    let checkbox = checkboxes[i],
      customButton = customCheckboxButtons[i];
    if (!isElementEditable(checkbox) || !isCustomButtonEnabled(customButton)) return false;
    let isChecked = customButton ? "true" === customButton.getAttribute("aria-checked") : checkbox.checked;
    isChecked !== checkboxesToCheck.has(checkbox) && ((customButton || checkbox).click(), await (0, _delay.delay)(100))
  }
  return await (0, _delay.delay)(100),
    checkboxes.every((checkbox, index) => isElementValid(checkbox)
      && checkbox.checked === checkboxesToCheck.has(checkbox)
      && isCustomButtonEnabled(customCheckboxButtons[index])
      && (!customCheckboxButtons[index]
        || "true" === customCheckboxButtons[index].getAttribute("aria-checked") === checkboxesToCheck.has(checkbox)))
}
async function fillRadioGroupFiled(rule, answer) {
  let answerText = Array.isArray(answer) ? answer[0] : answer;
  if ("string" != typeof answerText || !answerText.trim()) return false;
  let radioParent = rule.$radioParent,
    radios = radioParent ? Array.from(radioParent.querySelectorAll('input[type="radio"]')) : [],
    ruleInput = rule.$input,
    matchedRadios = radios.filter(radio => {
      if (ruleInput && (radio.name !== ruleInput.name || radio.form !== ruleInput.form)
        || !radio.isConnected
        || radio.disabled
        || radio.matches(":disabled"))
        return false;
      let radioValue = radio.value || radio.getAttribute("value"),
        labelTexts = Array.from(radio.labels || []).map(label => label.textContent?.trim() || ""),
        wrappingLabelText = radio.closest("label")?.textContent?.trim(),
        siblingLabelText = radio.nextElementSibling?.tagName === "LABEL" ? radio.nextElementSibling.textContent?.trim() : "";
      return [radioValue, radio.id, ...labelTexts, wrappingLabelText, siblingLabelText].some(candidateText => candidateText && (0, _choiceMatch.isExactChoiceMatch)(candidateText, answerText))
    });
  if (1 !== matchedRadios.length) return false;
  let targetRadio = matchedRadios[0];
  return targetRadio.checked || targetRadio.click(),
    await (0, _delay.delay)(100),
    targetRadio.isConnected && !targetRadio.disabled && !targetRadio.matches(":disabled") && targetRadio.checked
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInputs = querySelectorAllInDocumentAndShadows('input[type="file"]'),
    resumeInput = fileInputs[0];
  if (!resumeInput) {
    console.warn("No resume input found");
    return
  }
  let resumeDataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
  console.debug(
    "[careers-page][resume] blob ready",
    { fileCount: resumeDataTransfer.files.length }
  ),
    console.debug("[careers-page][resume] DOM upload started"),
    await (0, _dom.uploadFiles)(
      resumeInput,
      resumeDataTransfer,
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV"
    ),
    console.debug(
      "[careers-page][resume] DOM upload completed",
      { selectedFileCount: resumeInput.files?.length || 0 }
    ),
    resumeInput.files?.length || console.warn("[careers-page][resume] file input has no selected file")
}
async function removeResume() {
  let deleteButtons = querySelectorAllInDocumentAndShadows('button[aria-label="Delete"], button[class*="delete"]'),
    deleteButton = deleteButtons[0];
  deleteButton && (deleteButton.click(), await (0, _delay.delay)(500))
}
async function fillDateField(rule, dateString) {
  let normalizedDate = dateString.trim().replace(/-/g, "/");
  if (!/^(?:\d{4}(?:\/\d{1,2}(?:\/\d{1,2})?)?|\d{1,2}\/\d{1,2}\/\d{4}|\d{1,2}\/\d{4})$/.test(normalizedDate))
    return false;
  let dateParts = normalizedDate.split("/"),
    year = 0,
    monthIndex = 0,
    day = 1;
  if (3 === dateParts.length) {
    if (/^\d{4}$/.test(dateParts[0])) year = parseInt(dateParts[0], 10),
      monthIndex = parseInt(dateParts[1], 10) - 1,
      day = parseInt(dateParts[2], 10);
    else {
      if (!/^\d{4}$/.test(dateParts[2]))
        return console.warn(
          "Invalid date format, expected MM/DD/YYYY, YYYY-MM-DD, YYYY/MM/DD, YYYY-MM, YYYY/MM or YYYY:",
          dateString
        ),
          false;
      monthIndex = parseInt(dateParts[0], 10) - 1,
        day = parseInt(dateParts[1], 10),
        year = parseInt(dateParts[2], 10)
    }
  } else if (2 === dateParts.length) {
    if (/^\d{4}$/.test(dateParts[0])) year = parseInt(dateParts[0], 10),
      monthIndex = parseInt(dateParts[1], 10) - 1;
    else {
      if (!/^\d{4}$/.test(dateParts[1]))
        return console.warn(
          "Invalid date format, expected MM/DD/YYYY, YYYY-MM-DD, YYYY/MM/DD, YYYY-MM, YYYY/MM or YYYY:",
          dateString
        ),
          false;
      monthIndex = parseInt(dateParts[0], 10) - 1,
        year = parseInt(dateParts[1], 10)
    }
  } else {
    if (!(1 === dateParts.length && /^\d{4}$/.test(dateParts[0])))
      return console.warn(
        "Invalid date format, expected MM/DD/YYYY, YYYY-MM-DD, YYYY/MM/DD, YYYY-MM, YYYY/MM or YYYY:",
        dateString
      ),
        false;
    year = parseInt(dateParts[0], 10), monthIndex = 0, day = 1
  }
  if (!Number.isFinite(day) || day < 1 || day > 31) return console.warn("Invalid day in date:", dateString), false;
  let monthName = _answer2.MONTH_NAMES[monthIndex];
  if (!monthName) return console.warn("Invalid month in date:", dateString), false;
  let input = rule.$input;
  if (!input?.isConnected || input.matches(":disabled") || input.closest('[aria-disabled="true"]')) return false;
  let targetDate = new Date(year, monthIndex, day);
  if (targetDate.getFullYear() !== year || targetDate.getMonth() !== monthIndex || targetDate.getDate() !== day) return false;
  let isDateApplied = () => {
      if (!input.isConnected
        || input.matches(":disabled")
        || input.closest('[aria-disabled="true"]')
        || !input.checkValidity()
        || "true" === input.getAttribute("aria-invalid"))
        return false;
      let valueParts = input.value.trim().replace(/-/g, "/").split("/");
      return 3 === valueParts.length
        && (/^\d{4}$/.test(valueParts[0])
          ? Number(valueParts[0]) === year && Number(valueParts[1]) === monthIndex + 1 && Number(valueParts[2]) === day
          : Number(valueParts[2]) === year && Number(valueParts[0]) === monthIndex + 1 && Number(valueParts[1]) === day)
    },
    inputInfo = {
      label: rule.label,
      name: input.name,
      placeholder: input.placeholder,
      className: input.className,
      readOnly: input.readOnly
    },
    findOpenCalendar = () => {
      let openCalendars = Array.from(document.querySelectorAll(".flatpickr-calendar.open"));
      if (openCalendars.length > 0) return openCalendars[openCalendars.length - 1];
      let visibleCalendars = Array.from(document.querySelectorAll(".flatpickr-calendar"))
        .filter(calendarElement => null !== calendarElement.offsetParent);
      return visibleCalendars.length > 0 ? visibleCalendars[visibleCalendars.length - 1] : null
    },
    calendar = null,
    openedAtClickAttempt = -1,
    openedAtPollAttempt = -1;
  for (let clickAttempt = 0; clickAttempt < 4; clickAttempt++) {
    input.focus(),
      input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
      input.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
      input.click();
    for (let pollAttempt = 0; pollAttempt < 6; pollAttempt++) {
      if (calendar = findOpenCalendar()) {
        openedAtClickAttempt = clickAttempt,
          openedAtPollAttempt = pollAttempt;
        break
      }
      await (0, _delay.delay)(100)
    }
    if (calendar) break
  }
  if (!calendar)
    return console.warn(
      "flatpickr calendar not found after click retries, falling back to direct input",
      { input: inputInfo, target: { year: year, month: monthIndex, day: day } }
    ),
      await fillInputTextField(input, dateString) && isDateApplied();
  let yearInput = calendar.querySelector("input.numInput.cur-year");
  yearInput
    && (yearInput.value = String(year),
      yearInput.dispatchEvent(new Event("input", { bubbles: true })),
      yearInput.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(200));
  let monthSelect = calendar.querySelector("select.flatpickr-monthDropdown-months"),
    availableMonths = monthSelect ? Array.from(monthSelect.options).map(option => option.value) : [];
  monthSelect
    && !availableMonths.includes(String(monthIndex))
    && console.warn(
      "[careers-page][date] target month not available",
      { input: inputInfo, targetMonth: monthIndex, availableMonths: availableMonths }
    ),
    monthSelect
      && (monthSelect.value = String(monthIndex),
        monthSelect.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(200));
  let dayAriaLabel = `${monthName} ${day}, ${year}`,
    dayCell = calendar.querySelector(`.flatpickr-day:not(.nextMonthDay):not(.prevMonthDay)[aria-label="${dayAriaLabel}"]`);
  if (dayCell) {
    if (dayCell.classList.contains("flatpickr-disabled"))
      return console.warn(
        "[careers-page][date] target day is disabled",
        { input: inputInfo, ariaLabel: dayAriaLabel, className: dayCell.className }
      ),
        false;
    if (!dayCell.isConnected || "true" === dayCell.getAttribute("aria-disabled") || input.matches(":disabled"))
      return false;
    dayCell.click(), await (0, _delay.delay)(200)
  } else {
    let exactDayCell = calendar.querySelector(`.flatpickr-day[aria-label="${dayAriaLabel}"]`),
      sampleAriaLabels = Array
        .from(calendar.querySelectorAll(".flatpickr-day[aria-label]"))
        .slice(0, 14)
        .map(dayElement => dayElement.getAttribute("aria-label"));
    return console.warn("[careers-page][date] Day cell not found for aria-label", {
      input: inputInfo,
      ariaLabel: dayAriaLabel,
      exactMatchedButOutOfMonthOrDisabled: !!exactDayCell,
      exactClassName: exactDayCell?.className || "",
      sampleAriaLabels: sampleAriaLabels
    }),
      await fillInputTextField(input, dateString) && isDateApplied()
  }
  return isDateApplied()
}
async function fillPhoneField(rule, phoneNumber) {
  let input = rule.$input,
    phoneInputContainer = input.closest(".PhoneInput");
  if (!phoneInputContainer) return await fillInputTextField(input, phoneNumber);
  {
    let countryButton = phoneInputContainer.querySelector('button[type="button"]');
    if (countryButton) {
      let usFlagIcon = countryButton.querySelector('svg[title="US"]');
      if (!usFlagIcon) {
        countryButton.click(), await (0, _delay.delay)(300);
        let usOption = document.querySelector('[role="option"][data-country="US"], [role="option"][data-value="US"], li:has(svg[title="US"])');
        usOption
          ? (usOption.click(), await (0, _delay.delay)(200))
          : console.warn("US/Canada option not found in country selector")
      }
    }
    return await fillInputTextField(input, phoneNumber)
  }
}
async function clickExpandButton(selector) {
  let expandButton = document.querySelector(selector);
  return expandButton
    ? (expandButton.click(), await (0, _delay.delay)(500), true)
    : (console.warn(`Element not found for selector: "${selector}"`),
      false)
}
async function addEducationSection(count) {
  if (!(count <= 0))
    for (let i = 0; i < count; i++) {
      let educationGroup = Array.from(document.querySelectorAll(".form-group"))
          .find(formGroup => "education" === (0, _rules.detectEduExpType)(formGroup)),
        buttons = (educationGroup || document).querySelectorAll("button"),
        addButton = null;
      for (let button of buttons) {
        let buttonText = button.textContent?.trim().toLowerCase() || "";
        if (buttonText.includes("add") && buttonText.includes("education")) {
          addButton = button;
          break
        }
      }
      if (addButton) addButton.click(), await (0, _delay.delay)(500);
      else {
        console.warn("Add Education button not found");
        break
      }
    }
}
async function addEmploymentSection(count) {
  if (!(count <= 0))
    for (let i = 0; i < count; i++) {
      let experienceGroup = Array.from(document.querySelectorAll(".form-group"))
          .find(formGroup => "experience" === (0, _rules.detectEduExpType)(formGroup)),
        buttons = (experienceGroup || document).querySelectorAll("button"),
        addButton = null;
      for (let button of buttons) {
        let buttonText = button.textContent?.trim().toLowerCase() || "";
        if (buttonText.includes("add") && buttonText.includes("experience")) {
          addButton = button;
          break
        }
      }
      if (addButton) addButton.click(), await (0, _delay.delay)(500);
      else {
        console.warn("Add Experience button not found");
        break
      }
    }
}
async function clickSaveButton(sectionItem) {
  let sectionItems = document.querySelectorAll(".education-experience-item"),
    targetItem = sectionItem || sectionItems[sectionItems.length - 1];
  if (!targetItem) return false;
  let itemElement = targetItem,
    saveButton = Array.from(itemElement.querySelectorAll("button"))
      .find(button => {
        let buttonText = button.textContent?.trim().toLowerCase() || "";
        return "save" === buttonText
      });
  return saveButton
    ? (saveButton.click(), await (0, _delay.delay)(500), true)
    : (console.warn("Save button not found in education-experience-item"),
      false)
}
async function preFillForm() {
  await (0, _delay.delay)(500);
  try {
    let formGroups = querySelectorAllInDocumentAndShadows(".form-group"),
      salaryGroup = formGroups.find(formGroup => {
        let labelText = formGroup.querySelector(":scope > label")?.textContent?.toLowerCase() || "";
        return labelText.includes("salary desired") || labelText.includes("salary expectations")
      });
    if (salaryGroup) {
      let currencySelect = salaryGroup.querySelector("#expected_currency"),
        frequencySelect = salaryGroup.querySelector("#expected_frequency");
      currencySelect && (currencySelect.value = "1",
        currencySelect.dispatchEvent(new Event("change", { bubbles: true }))),
        frequencySelect
          && (frequencySelect.value = "month",
            frequencySelect.dispatchEvent(new Event("change", { bubbles: true })))
    }
  } catch {}
}
