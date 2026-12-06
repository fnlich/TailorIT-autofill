var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizeTeamtailorDateInputValue",
    () => normalizeTeamtailorDateInputValue
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled);
var _choiceMatch = require("../../methods/choice-match"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _xpath = require("~core/xpath"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _delay = require("~utils/delay"),
  _resumeUpload = require("./resume-upload"),
  _location = require("./location"),
  _phoneCountryCode2 = require("./phone-country-code");
function isValidCalendarDate(year, month, day) {
  let date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}
function formatIsoDate(year, month, day) {
  return isValidCalendarDate(year, month, day)
    ? `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
    : ""
}
function normalizeTeamtailorDateInputValue(value, now = new Date) {
  let trimmedValue = value.trim();
  if (!trimmedValue) return "";
  if (/^immediately[.!]?$/i.test(trimmedValue)) return formatIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
  let isoMatch = trimmedValue.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if (isoMatch) return formatIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  let numericMatch = trimmedValue.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if (numericMatch) return formatIsoDate(Number(numericMatch[3]), Number(numericMatch[1]), Number(numericMatch[2]));
  let longDateMatch = trimmedValue.match(/^(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i);
  if (longDateMatch) {
    let monthNumber = [
        "january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
        "november", "december"
      ].indexOf(longDateMatch[1].toLowerCase())
      + 1;
    return formatIsoDate(Number(longDateMatch[3]), monthNumber, Number(longDateMatch[2]))
  }
  return ""
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let uploadFields = document.querySelectorAll('#upload_resume_field[data-controller~="forms--inputs--upload"]');
  if (1 !== uploadFields.length) return;
  let uploadField = uploadFields[0];
  if (uploadField.querySelector('[data-controller~="forms--inputs--upload-preview"]')) return;
  let fileInput = uploadField.querySelector('input[type="file"][id="candidate_resume_remote_url"]');
  if (!fileInput) return;
  await (0, _dom.uploadFiles)(
    fileInput,
    await (0, _answer.fetchPdfAsBlob)(resumeInfo),
    () => {},
    () => {},
    "Resume/CV"
  );
  let isCommitted = await (0, _getTargetOrTimeoutDefault.default)(
    () => !!(0, _resumeUpload.isTeamtailorResumeUploadCommitted)(uploadField) || null,
    () => false,
    200
  );
  isCommitted
    && (updateFieldRequiredStatus({
      label: "Resume/CV",
      required: "true" === uploadField.getAttribute("data-forms--inputs--upload-required-value")
    }),
      updateFilledProgress("Resume/CV"))
}
async function removeResume() {
  let uploadFields = document.querySelectorAll('#upload_resume_field[data-controller~="forms--inputs--upload"]');
  if (1 !== uploadFields.length) return;
  let uploadField = uploadFields[0],
    removeButtons = uploadField.querySelectorAll('[data-controller~="forms--inputs--upload-preview"][data-forms--inputs--upload-preview-name-value="resume_remote_url"] button[data-dz-remove]');
  1 !== removeButtons.length
    || removeButtons[0].disabled
    || (removeButtons[0].click(),
      await (0, _getTargetOrTimeoutDefault.default)(
        () => !uploadField.querySelector('[data-controller~="forms--inputs--upload-preview"]') || null,
        () => false,
        10
      ))
}
function isEditable(element) {
  return !!element?.isConnected && !element.disabled && !element.readOnly && !element.matches(":disabled")
}
function fillRangeInput(rangeInput, value) {
  let numberProbe = rangeInput.ownerDocument.createElement("input");
  if (numberProbe.type = "number",
    numberProbe.min = rangeInput.min || "0",
    numberProbe.max = rangeInput.max || "100",
    numberProbe.step = rangeInput.step || "1",
    numberProbe.value = value.trim(),
    !numberProbe.value || !numberProbe.validity.valid)
    return false;
  let rangeController = rangeInput.closest('[data-controller~="forms--inputs--range"]');
  if (rangeInput.value = numberProbe.value,
    rangeInput.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    rangeInput.dispatchEvent(new Event("change", { bubbles: true })),
    !isEditable(rangeInput) || rangeInput.valueAsNumber !== numberProbe.valueAsNumber)
    return false;
  if (rangeController?.hasAttribute("data-forms--inputs--range-changed-value")) {
    let valueLabel = rangeController.querySelector('[data-forms--inputs--range-target="value"]'),
      numberInput = rangeController.querySelector('[data-forms--inputs--range-target="nrInput"]');
    valueLabel && (valueLabel.textContent = rangeInput.value),
      numberInput && (numberInput.value = rangeInput.value),
      rangeController.setAttribute("data-forms--inputs--range-changed-value", "true")
  }
  return true
}
function isPhoneValueMatch(actualValue, expectedValue, phoneCountryCode) {
  let normalizedActual = actualValue.replace(/[\s().-]/g, ""),
    normalizedExpected = expectedValue.replace(/[\s().-]/g, "");
  if (normalizedActual === normalizedExpected) return true;
  let countryIso2 = (0, _phoneCountryCode.resolvePhoneCountryIso2)({ answer: phoneCountryCode }),
    country = countryIso2 ? (0, _phoneCountryCode.getCountryByIso2)(countryIso2) : undefined,
    dialCodeDigits = (0, _phoneCountryCode.getDialCodeDigits)(phoneCountryCode);
  return !!country
    && (!dialCodeDigits || dialCodeDigits === country.dialCode)
    && /^\d+$/.test(normalizedExpected)
    && normalizedActual === `+${country.dialCode}${normalizedExpected}`
}
async function fillInputTextField(input, value, phoneCountryCode) {
  if (!isEditable(input)) return false;
  if (input instanceof HTMLInputElement && "range" === input.type) return fillRangeInput(input, value);
  if (input instanceof HTMLInputElement && (0, _location.isTeamtailorLocationInput)(input))
    return (0, _location.fillTeamtailorLocation)(input, value);
  let isDateInput = input instanceof HTMLInputElement && "date" === input.type;
  if (isDateInput) {
    let normalizedDate = normalizeTeamtailorDateInputValue(value);
    if (!normalizedDate) return false;
    value = normalizedDate
  }
  let isPhoneInput = input instanceof HTMLInputElement && "tel" === input.type;
  isPhoneInput && (value = (0, _phoneCountryCode.toNationalPhoneValue)(value, phoneCountryCode)),
    input.focus(),
    input.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
    await (0, _getTargetOrTimeoutDefault.default)(
      () => document.activeElement === input || null,
      () => false,
      1
    );
  let nativeValueSetter = Object.getOwnPropertyDescriptor(
    input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype,
    "value"
  )?.set;
  if (nativeValueSetter ? nativeValueSetter.call(input, "") : input.value = "",
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    await (0, _getTargetOrTimeoutDefault.default)(() => "" === input.value || null, () => false, 1),
    !isEditable(input))
    return false;
  nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keypress", { bubbles: true })),
    await (0, _getTargetOrTimeoutDefault.default)(() => input.value === value || null, () => false, 1),
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
    await (0, _getTargetOrTimeoutDefault.default)(() => true, () => false, 1),
    input.blur(),
    await (0, _getTargetOrTimeoutDefault.default)(
      () => document.activeElement !== input || null,
      () => false,
      1
    );
  let currentValue = input.value;
  if (currentValue !== value) {
    if (!isEditable(input)) return false;
    console.warn("[fillInputTextField] Value mismatch! Retrying..."),
      nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value,
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _getTargetOrTimeoutDefault.default)(() => input.value === value || null, () => false, 1)
  }
  await (0, _delay.delay)(100);
  let isValueMatched = isPhoneInput ? isPhoneValueMatch(input.value, value, phoneCountryCode) : input.value === value;
  return isEditable(input) && isValueMatched && input.checkValidity()
}
function isPhoneCountrySelected(trigger, countryLabel) {
  let selectedLabel = trigger.getAttribute("aria-label")?.match(/selected\s+(.+)$/i)?.[1];
  if (selectedLabel) return (0, _choiceMatch.isExactChoiceMatch)(
    selectedLabel.replace(/\s*\((\+\d+)\)$/, " $1"),
    countryLabel
  );
  let flagIso2 = trigger.querySelector(".iti__flag")?.className.match(/(?:^|\s)iti__([a-z]{2})(?:\s|$)/)?.[1];
  if (flagIso2) return (0, _phoneCountryCode.resolvePhoneCountryIso2)({ answer: countryLabel }) === flagIso2;
  let titleText = trigger.getAttribute("title")?.trim();
  return titleText
    ? (0, _choiceMatch.isExactChoiceMatch)(titleText, countryLabel.replace(/\s*\+\d+\s*$/, ""))
    : (0, _choiceMatch.isExactChoiceMatch)(
      (0, _phoneCountryCode2.getSelectedTeamtailorPhoneCountryLabel)(trigger),
      countryLabel
    )
}
async function fillSelectField(rule, values) {
  if (!values || 0 === values.length) return false;
  let targetValue = Array.isArray(values) ? values?.[0] || "" : values,
    input = rule.$input;
  if (!input) return false;
  if (input instanceof HTMLButtonElement) {
    if ("Phone Country Code" !== rule.label
      && (!input.isConnected || input.disabled || input.matches(":disabled") || "true" === input.getAttribute("aria-disabled")))
      return false;
    input.focus(),
      await (0, _getTargetOrTimeoutDefault.default)(
        () => document.activeElement === input || null,
        () => false,
        1
      ),
      input.click(),
      await (0, _getTargetOrTimeoutDefault.default)(
        () => {
          let dropdownCandidate = input.nextElementSibling;
          return dropdownCandidate && "DIV" === dropdownCandidate.tagName ? dropdownCandidate : null
        },
        () => false,
        3
      );
    let dropdown = input.nextElementSibling;
    if (!dropdown || "DIV" !== dropdown.tagName) return false;
    if ("Phone Country Code" === rule.label) {
      let closeDropdown = () => {
          input.click()
        },
        countryOption = (0, _phoneCountryCode2.findTeamtailorPhoneCountryOption)(dropdown, targetValue);
      if (!countryOption)
        return console.warn(`[fillSelectField] No unambiguous phone country option for: "${targetValue}"`),
          closeDropdown(),
          false;
      let isTriggerEnabled = () => input.isConnected && !input.matches(":disabled") && "true" !== input.getAttribute("aria-disabled"),
        optionLabel = (0, _phoneCountryCode2.getTeamtailorPhoneCountryOptionLabel)(countryOption),
        canSelectOption = () => isTriggerEnabled()
          && countryOption.isConnected
          && !countryOption.matches(":disabled")
          && "true" !== countryOption.getAttribute("aria-disabled"),
        isCountrySelected = () => isPhoneCountrySelected(input, optionLabel);
      if (!canSelectOption()) return closeDropdown(), false;
      let isAlreadySelected = "true" === countryOption.getAttribute("aria-selected") || countryOption.classList?.contains("iti__active");
      return isAlreadySelected
        ? closeDropdown()
        : (countryOption.scrollIntoView?.({ block: "nearest" }),
          countryOption.click(),
          await (0, _getTargetOrTimeoutDefault.default)(
            () => "none" === dropdown.style.display || 0 === dropdown.offsetHeight || null,
            () => false,
            2
          )),
        await (0, _delay.delay)(100),
        isTriggerEnabled() && isCountrySelected()
    }
    if (!input.isConnected || input.disabled || input.matches(":disabled")) return false;
    let optionButtons = dropdown.querySelectorAll("button");
    if (0 === optionButtons.length) return false;
    let matchedButton = (0, _choiceMatch.findExactChoice)(
      Array.from(optionButtons),
      targetValue,
      button => button.querySelector("div")?.textContent,
      () => ""
    );
    return !(!matchedButton || matchedButton.disabled || matchedButton.matches(":disabled"))
      && "true" !== matchedButton.getAttribute("aria-disabled")
      && (matchedButton
        && (matchedButton.click(),
          await (0, _getTargetOrTimeoutDefault.default)(
            () => {
              let dropdownAfterClick = input.nextElementSibling;
              return !dropdownAfterClick || "none" === dropdownAfterClick.style.display || null
            },
            () => false,
            2
          )),
        await (0, _delay.delay)(100),
        input.isConnected
          && !input.disabled
          && !input.matches(":disabled")
          && "true" !== input.getAttribute("aria-disabled")
          && ((0, _choiceMatch.isExactChoiceMatch)(input.textContent, targetValue)
            || matchedButton.isConnected
              && !matchedButton.disabled
              && !matchedButton.matches(":disabled")
              && "true" !== matchedButton.getAttribute("aria-disabled")
              && "true" === matchedButton.getAttribute("aria-selected")))
  }
  if (input instanceof HTMLSelectElement) {
    if (!input.isConnected
      || input.disabled
      || input.multiple
      || "true" === input.getAttribute("aria-disabled")
      || input.matches(":disabled"))
      return false;
    input.focus(),
      await (0, _getTargetOrTimeoutDefault.default)(
        () => document.activeElement === input || null,
        () => false,
        1
      );
    let options = (0, _xpath.getOrderedNodesSafe)(".//option", input),
      matchingOptions = options.filter(option => (0, _choiceMatch.isExactChoiceMatch)(option.textContent, targetValue)
        || (0, _choiceMatch.isExactChoiceMatch)(option.value, targetValue));
    if (1 !== matchingOptions.length) return false;
    let matchedOption = matchingOptions[0];
    return 1 === options.filter(option => option.value === matchedOption.value).length
      && !(!matchedOption || matchedOption.disabled || matchedOption.closest("optgroup")?.disabled)
      && (input.value = matchedOption.value,
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _getTargetOrTimeoutDefault.default)(
          () => input.value === matchedOption.value || null,
          () => false,
          1
        ),
        input.blur(),
        await (0, _getTargetOrTimeoutDefault.default)(
          () => document.activeElement !== input || null,
          () => false,
          1
        ),
        await (0, _delay.delay)(100),
        input.isConnected
          && !input.disabled
          && !input.matches(":disabled")
          && input.checkValidity()
          && input.selectedOptions[0] === matchedOption)
  }
  return false
}
async function fillCheckboxField(rule, values) {
  if (!values?.length || !rule.$radioParent) return false;
  let checkboxes = (0, _xpath.getOrderedNodesSafe)(".//input[@type='checkbox']", rule.$radioParent),
    targetCheckboxes = values.map(value => (0, _choiceMatch.findExactChoice)(
      checkboxes,
      value,
      checkbox => (checkbox.labels?.[0] || checkbox.closest("label"))?.textContent || checkbox.nextElementSibling?.textContent,
      checkbox => checkbox.value
    ));
  if (targetCheckboxes.some(checkbox => !checkbox || !isEditable(checkbox))) return false;
  let targetCheckboxSet = new Set(targetCheckboxes),
    checkboxesToToggle = checkboxes.filter(checkbox => checkbox.checked !== targetCheckboxSet.has(checkbox));
  if (checkboxesToToggle.some(checkbox => !isEditable(checkbox))) return false;
  for (let checkbox of checkboxesToToggle) {
    if (!isEditable(checkbox)) return false;
    checkbox.click(), checkbox.blur()
  }
  return await (0, _delay.delay)(100),
    checkboxes.every(checkbox => checkbox.isConnected
      && checkbox.checked === targetCheckboxSet.has(checkbox)
      && (!targetCheckboxSet.has(checkbox) || isEditable(checkbox) && checkbox.checkValidity()))
}
async function fillRadioGroupFiled(rule, values) {
  let targetValue = values?.[0];
  if (!targetValue || !rule.$radioParent) return false;
  let radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', rule.$radioParent),
    matchedRadio = (0, _choiceMatch.findExactChoice)(
      radios,
      targetValue,
      radio => (radio.labels?.[0] || radio.closest("label"))?.textContent,
      radio => radio.value
    );
  return !!(matchedRadio && isEditable(matchedRadio))
    && (matchedRadio.checked || matchedRadio.click(),
      matchedRadio.blur(),
      await (0, _delay.delay)(100),
      isEditable(matchedRadio) && matchedRadio.checked && matchedRadio.checkValidity())
}
