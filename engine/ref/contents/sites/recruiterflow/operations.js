var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getRecruiterflowCoverLetterUploadDom",
    () => getRecruiterflowCoverLetterUploadDom
  ),
  parcelHelpers.export(
    exports,
    "getRecruiterflowCoverLetterStatus",
    () => getRecruiterflowCoverLetterStatus
  ),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCustomSelect", () => fillCustomSelect),
  parcelHelpers.export(exports, "fillReactSelect", () => fillReactSelect),
  parcelHelpers.export(exports, "fillDatePicker", () => fillDatePicker),
  parcelHelpers.export(exports, "fillPhoneNumber", () => fillPhoneNumber),
  parcelHelpers.export(exports, "fillYesNoButtons", () => fillYesNoButtons),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "expandForm", () => expandForm),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "addEmploymentSection", () => addEmploymentSection),
  parcelHelpers.export(exports, "removeEducationSection", () => removeEducationSection),
  parcelHelpers.export(exports, "removeEmploymentSection", () => removeEmploymentSection),
  parcelHelpers.export(exports, "blurPage", () => blurPage),
  parcelHelpers.export(exports, "waitPageClean", () => waitPageClean),
  parcelHelpers.export(exports, "expandAllSections", () => expandAllSections),
  parcelHelpers.export(exports, "scrollToElement", () => scrollToElement),
  parcelHelpers.export(exports, "submitHandler", () => submitHandler),
  parcelHelpers.export(exports, "clickSubmitButton", () => clickSubmitButton),
  parcelHelpers.export(exports, "validateRequiredFields", () => validateRequiredFields),
  parcelHelpers.export(exports, "debugFormState", () => debugFormState);
var _choiceMatch = require("../../methods/choice-match"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _phoneCountryCode2 = require("./phone-country-code");
function normalizeLabelText(text) {
  return String(text ?? "").replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isCoverLetterLabel(label) {
  return "cover letter" === normalizeLabelText(label)
}
function getUploadContainerLabel(container) {
  let labelElement = container.querySelector("p.form-label") || container.querySelector(".form-label");
  return labelElement?.textContent || ""
}
function getRecruiterflowCoverLetterUploadDom() {
  let uploadContainers = Array.from(document.querySelectorAll(".form-dnd-container")),
    coverLetterContainer = uploadContainers.find(container => isCoverLetterLabel(getUploadContainerLabel(container))) ?? null;
  if (!coverLetterContainer) return { container: null, input: null, uploadedItem: null };
  let uploadedItem = coverLetterContainer.querySelector(".file-list-item") ?? null;
  return {
    container: coverLetterContainer,
    input: coverLetterContainer.querySelector('input[type="file"]'),
    uploadedItem: uploadedItem
  }
}
function hasSameSelectedFile(fileInput, dataTransfer) {
  let inputFile = fileInput.files?.[0],
    expectedFile = dataTransfer.files?.[0];
  return !!inputFile
    && !!expectedFile
    && (inputFile === expectedFile || inputFile.name === expectedFile.name && inputFile.size === expectedFile.size)
}
function getRecruiterflowCoverLetterStatus() {
  return getUploadDomStatus(getRecruiterflowCoverLetterUploadDom())
}
function getUploadDomStatus({ container: container, input: input }) {
  return container && input
    ? input.required
      || "true" === input.getAttribute("aria-required")
      || /[*\uff0a]\s*$/.test(getUploadContainerLabel(container))  // \uff0a = full-width *
      ? "required"
      : "optional"
    : ""
}
function normalizeNumericText(text) {
  if (!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(text) || !Number.isFinite(Number(text.replace(/,/g, ""))))
    return null;
  let plainNumber = text.replace(/,/g, ""),
    isNegative = plainNumber.startsWith("-"),
    [integerPart, fractionPart = ""] = plainNumber.replace(/^-/, "").split("."),
    normalizedInteger = integerPart.replace(/^0+(?=\d)/, ""),
    normalizedFraction = fractionPart.replace(/0+$/, "");
  return`${isNegative && ("0" !== normalizedInteger || normalizedFraction) ? "-" : ""}${normalizedInteger}${normalizedFraction ? `.${normalizedFraction}` : ""}`
}
function isMoneyNumberInput(input) {
  return input instanceof HTMLInputElement
    && "text" === input.type
    && input.classList.contains("number-input")
    && /^money-(?:start|end)-input-/.test(input.name)
}
function isSectionMonthYearPicker(input) {
  return "text" === input.type
    && (input.classList.contains("start-date-picker") || input.classList.contains("end-date-picker"))
    && !!input.closest(".date-picker-container")
    && !!input.closest(".experience-input-wrapper, .education-input-wrapper")
}
async function fillInputTextField(input, value) {
  if (Array.isArray(value)) {
    if (1 !== value.length || "string" != typeof value[0]) return false;
    value = value[0]
  }
  if (!input
    || !input.isConnected
    || input.matches(":disabled")
    || input.readOnly
    || "true" === input.getAttribute("aria-disabled")
    || "string" != typeof value
    || !value.trim())
    return false;
  let probeInput = input.cloneNode(false);
  if (probeInput.value = value,
    input.maxLength >= 0 && value.length > input.maxLength
      || !probeInput.validity.valid
      || (input.focus(),
        await (0, _delay.delay)(50),
        !input.isConnected || input.matches(":disabled") || input.readOnly || "true" === input.getAttribute("aria-disabled")))
    return false;
  let elementPrototype = input instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype,
    nativeValueSetter = Object.getOwnPropertyDescriptor(elementPrototype, "value")?.set;
  nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value;
  let eventTypes = ["input", "change", "blur"];
  for (let eventType of eventTypes)
    input.dispatchEvent(new Event(eventType, { bubbles: true, cancelable: true }));
  return await (0, _delay.delay)(50),
    input.isConnected
      && !input.matches(":disabled")
      && !input.readOnly
      && "true" !== input.getAttribute("aria-disabled")
      && "true" !== input.getAttribute("aria-invalid")
      && (input.value === value
        || isMoneyNumberInput(input)
          && null !== normalizeNumericText(value)
          && normalizeNumericText(input.value) === normalizeNumericText(value))
      && input.validity.valid
}
async function fillSelectField(select, values) {
  if (!select || select.disabled || select.matches?.(":disabled") || !select.isConnected || !values?.length) return false;
  let enabledOptions = Array.from(select.options)
      .filter(option => !option.disabled && !(option.parentElement?.tagName === "OPTGROUP" && option.parentElement.disabled)),
    matchedOption = (0, _choiceMatch.findExactChoice)(
      enabledOptions,
      values[0],
      option => option.text,
      option => option.value
    );
  return !!matchedOption
    && (select.selectedIndex = Array.from(select.options).indexOf(matchedOption),
      (0, _dom.triggerEvents)(select, ["change", "input", "blur"]),
      await (0, _delay.delay)(100),
      select.isConnected
        && !select.disabled
        && !select.matches?.(":disabled")
        && matchedOption.isConnected
        && matchedOption.selected
        && !matchedOption.disabled
        && !matchedOption.parentElement?.matches("optgroup:disabled")
        && select.value === matchedOption.value
        && select.checkValidity())
}
async function fillCustomSelect(rule, values) {
  if (!values?.length) return false;
  let input = rule.$input,
    selectWrapper = input?.closest(".multi-select-input-wrapper, .single-select-input-wrapper");
  if (!selectWrapper) return false;
  let isInputEditable = () => input.isConnected
    && !input.disabled
    && !input.readOnly
    && !input.matches(":disabled")
    && !input.closest('[aria-disabled="true"]');
  if (!isInputEditable()) return false;
  let getSelectedValues = () => {
    let removeButtons = Array.from(selectWrapper.querySelectorAll('[role="button"][aria-label^="Remove "]'));
    if (removeButtons.length) return removeButtons.map(removeButton => removeButton.getAttribute("aria-label").slice(7));
    let control = input.closest('[class*="-control"]');
    if (!control || control.querySelector('[id$="-placeholder"]')) return [];
    let valueContainer = input.parentElement?.parentElement;
    return Array
      .from(valueContainer?.children || [])
      .filter(child => !child.contains(input))
      .map(child => child.textContent?.trim() || "")
      .filter(Boolean)
  };
  try {
    for (let targetValue of values) {
      if (!isInputEditable()) return false;
      if (getSelectedValues()
        .some(selectedValue => (0, _choiceMatch.isExactChoiceMatch)(selectedValue, targetValue))) continue;
      "true" !== input.getAttribute("aria-expanded")
        && (input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
          await (0, _delay.delay)(300));
      let listboxId = input.getAttribute("aria-controls") || input.id.replace(/-input$/, "-listbox"),
        listbox = document.getElementById(listboxId),
        matchedOption = (0, _choiceMatch.findExactChoice)(
          Array.from(listbox?.querySelectorAll('[role="option"]') || []),
          targetValue,
          option => option.textContent?.trim() || ""
        );
      if (!matchedOption
        || !isInputEditable()
        || !matchedOption.isConnected
        || matchedOption.matches(":disabled")
        || matchedOption.closest('[aria-disabled="true"]')
        || /option--is-disabled/.test(matchedOption.className)
        || (matchedOption.click(),
          await (0, _delay.delay)(100),
          !getSelectedValues()
            .some(selectedValue => (0, _choiceMatch.isExactChoiceMatch)(selectedValue, targetValue))))
        return false
    }
    return isInputEditable()
      && values.every(targetValue => getSelectedValues()
        .some(selectedValue => (0, _choiceMatch.isExactChoiceMatch)(selectedValue, targetValue)))
  } finally {
    "true" === input.getAttribute("aria-expanded")
      && input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true })),
      input.blur()
  }
}
function getRuleInput(rule) {
  return rule?.$input ?? null
}
function getReactSelectControl(rule) {
  let ruleInput = getRuleInput(rule),
    control = ruleInput?.closest?.('div[class*="-control"], div[class*="control"]') ?? null;
  return control
    || (0, _xpath.getFirstOrderedNodeSafe)('//div[contains(@class, "css-1wq9ix5-control")] | //div[contains(@class, "react-select")]//div[contains(@class, "control")]')
}
function getReactSelectInput(control, rule) {
  let ruleInput = getRuleInput(rule);
  return ruleInput?.tagName.toLowerCase() === "input" && ruleInput.id?.includes("react-select")
    ? ruleInput
    : control.querySelector('input[id*="react-select"]')
      || (0, _xpath.getFirstOrderedNodeSafe)('//input[contains(@id, "react-select")]')
}
async function fillReactSelect(value, rule) {
  if ("string" != typeof value || !value.trim()) return false;
  let control = getReactSelectControl(rule);
  if (!control || rule && !control.contains(getRuleInput(rule))) return false;
  let input = getReactSelectInput(control, rule),
    isSelectEditable = () => !!input?.isConnected
      && control.isConnected
      && !input.disabled
      && !input.matches(":disabled")
      && "true" !== input.getAttribute("aria-disabled")
      && "true" !== control.getAttribute("aria-disabled"),
    hasSelectedValue = () => {
      let singleValue = control.querySelector('[class*="-singleValue"], [class*="-single-value"]');
      return isSelectEditable()
        && "true" !== input.getAttribute("aria-invalid")
        && !!singleValue
        && (0, _choiceMatch.isExactChoiceMatch)(singleValue.textContent, value)
    };
  if (!isSelectEditable()) return false;
  if (hasSelectedValue()) return true;
  let isOptionClicked = false;
  try {
    if (control.click(),
      await (0, _delay.delay)(300),
      !isSelectEditable()) return false;
    input.focus();
    let nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    if (!nativeValueSetter) return false;
    nativeValueSetter.call(input, value),
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(300);
    let matchedOption = await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        if (!isSelectEditable()) return null;
        let listboxId = input.getAttribute("aria-controls") || input.getAttribute("aria-owns"),
          listboxes = Array.from(control.parentElement?.querySelectorAll('[role="listbox"]') || []),
          listbox = listboxId ? document.getElementById(listboxId) : 1 === listboxes.length ? listboxes[0] : null;
        if (!listbox?.isConnected) return null;
        let enabledOptions = Array.from(listbox.querySelectorAll('[role="option"]'))
          .filter(option => "true" !== option.getAttribute("aria-disabled")
            && !option.classList.contains("option--is-disabled")
            && !/option--is-disabled/.test(option.className));
        return (0, _choiceMatch.findExactChoice)(enabledOptions, value, option => option.textContent) || null
      },
      () => !isSelectEditable(),
      15
    );
    if (!matchedOption || !isSelectEditable()) return false;
    matchedOption.click(),
      isOptionClicked = true,
      await (0, _delay.delay)(200)
  } catch {
    return false
  } finally {
    input?.isConnected
      && (input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true })),
        input.blur())
  }
  return await (0, _delay.delay)(100),
    isOptionClicked && !!hasSelectedValue()
}
function normalizeDateToMDY(dateText) {
  if ("string" != typeof dateText) return null;
  let isoMatch = dateText.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/),
    usMatch = dateText.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!isoMatch && !usMatch) return null;
  let year = Number(isoMatch ? isoMatch[1] : usMatch[3]),
    month = Number(isoMatch ? isoMatch[2] : usMatch[1]),
    day = Number(isoMatch ? isoMatch[3] : usMatch[2]),
    date = new Date(0);
  return (date.setUTCFullYear(year, month - 1, day),
    year && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day)
    ? `${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}/${String(year).padStart(4, "0")}`
    : null
}
function formatMonthYearLabel(dateText) {
  let year, month;
  if ("string" != typeof dateText) return null;
  let MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    yearMonthMatch = dateText.trim().match(/^(\d{4})-(\d{2})$/);
  if (yearMonthMatch) year = Number(yearMonthMatch[1]),
    month = Number(yearMonthMatch[2]);
  else {
    let normalizedDate = normalizeDateToMDY(dateText);
    if (!normalizedDate) return null;
    let dateParts = normalizedDate.split("/");
    year = Number(dateParts[2]), month = Number(dateParts[0])
  }
  return !year || month < 1 || month > 12 ? null : `${MONTH_NAMES[month - 1]} ${String(year).padStart(4, "0")}`
}
async function fillDatePicker(input, value) {
  if (!input) return false;
  if (isSectionMonthYearPicker(input)) {
    let monthYearText = formatMonthYearLabel(value);
    return !!monthYearText && fillInputTextField(input, monthYearText)
  }
  let normalizedDate = normalizeDateToMDY(value);
  if (!normalizedDate) return false;
  let[month, day, year] = normalizedDate.split("/");
  return fillInputTextField(input, "date" === input.type ? `${year}-${month}-${day}` : normalizedDate)
}
function getPhoneCountryItems() {
  return (0, _xpath.getOrderedNodesSafe)('//li[contains(@class, "iti__country") and @data-country-code] | //li[@data-country-code]')
}
function findPhoneCountryItem(countrySource) {
  return (0, _phoneCountryCode2.findRecruiterflowPhoneCountryOption)(
    getPhoneCountryItems(),
    countrySource
  )
}
function setPhoneInputValue(input, value) {
  input.focus();
  let nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true }))
}
function getSelectedPhoneIso2() {
  if ("undefined" == typeof document) return "";
  let activeCountry = document.querySelector("li.iti__country.iti__active[data-country-code]");
  return (activeCountry?.getAttribute("data-country-code") || "").toLowerCase()
}
async function fillPhoneNumber(phoneNumber, countrySource = "United States") {
  if (!phoneNumber) return { phoneFilled: false, phoneCountryFilled: false };
  let phoneFilled = false, phoneCountryFilled = !countrySource;
  try {
    let phoneInput = (0, _xpath.getFirstOrderedNodeSafe)('//input[@id="user-phone"] | //input[@name="personal_info.phone"]');
    if (!phoneInput
      || !phoneInput.isConnected
      || phoneInput.disabled
      || phoneInput.readOnly
      || phoneInput.matches(":disabled")
      || phoneInput.closest('[aria-disabled="true"]'))
      return console.warn("Phone input not writable"),
        { phoneFilled: false, phoneCountryFilled: false };
    let targetIso2 = (0, _phoneCountryCode.resolveIso2FromCountryName)((0, _phoneCountryCode.normalizePhoneCountryText)((0, _phoneCountryCode.extractPhoneCountryName)(countrySource) || countrySource)),
      phoneDigitLength = phoneNumber.replace(/\D/g, "").length;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let selectedIso2 = getSelectedPhoneIso2(),
        isCountrySelected = !countrySource;
      if (countrySource && (!targetIso2 || selectedIso2 !== targetIso2)) {
        let countryButton = (0, _xpath.getFirstOrderedNodeSafe)('//button[contains(@class, "iti__selected-country")]');
        if (countryButton) {
          countryButton.click(), await (0, _delay.delay)(300);
          let countryItem = findPhoneCountryItem(countrySource);
          countryItem && (countryItem.click(), await (0, _delay.delay)(250)),
            selectedIso2 = getSelectedPhoneIso2(),
            isCountrySelected = !!countryItem && (!targetIso2 || !selectedIso2 || selectedIso2 === targetIso2)
        }
      } else countrySource && (isCountrySelected = true);
      if (countrySource && targetIso2 && selectedIso2 && selectedIso2 !== targetIso2) {
        console.info("[RecruiterflowPhoneDebug] country-not-committed", {
          attempt: attempt + 1,
          targetIso2: targetIso2,
          selectedIso2: selectedIso2,
          phoneDigitLength: phoneDigitLength
        });
        continue
      }
      if (!phoneInput.isConnected
        || phoneInput.disabled
        || phoneInput.readOnly
        || phoneInput.matches(":disabled")
        || phoneInput.closest('[aria-disabled="true"]'))
        break;
      if (setPhoneInputValue(phoneInput, phoneNumber),
        await (0, _delay.delay)(200),
        phoneFilled = phoneInput.isConnected
          && !phoneInput.disabled
          && !phoneInput.readOnly
          && !phoneInput.matches(":disabled")
          && !phoneInput.closest('[aria-disabled="true"]')
          && phoneInput.value.replace(/\D/g, "") === phoneNumber.replace(/\D/g, "")
          && phoneInput.checkValidity()
          && "true" !== phoneInput.getAttribute("aria-invalid"),
        selectedIso2 = getSelectedPhoneIso2(),
        countrySource && targetIso2 && selectedIso2 && selectedIso2 !== targetIso2) {
        console.info("[RecruiterflowPhoneDebug] country-reset-after-phone-write", {
          attempt: attempt + 1,
          targetIso2: targetIso2,
          selectedIso2: selectedIso2,
          phoneDigitLength: phoneDigitLength
        });
        continue
      }
      phoneCountryFilled = isCountrySelected,
        console.info("[RecruiterflowPhoneDebug] fill-result", {
          attempt: attempt + 1,
          targetIso2: targetIso2,
          selectedIso2: selectedIso2 || "unknown",
          phoneDigitLength: phoneDigitLength,
          phoneFilled: phoneFilled,
          phoneCountryFilled: phoneCountryFilled
        });
      break
    }
    return phoneInput.dispatchEvent(new Event("blur", { bubbles: true })),
      await (0, _delay.delay)(100),
      {
        phoneFilled: phoneFilled = phoneFilled
          && phoneInput.isConnected
          && !phoneInput.disabled
          && !phoneInput.readOnly
          && !phoneInput.matches(":disabled")
          && phoneInput.value.replace(/\D/g, "") === phoneNumber.replace(/\D/g, "")
          && phoneInput.checkValidity()
          && "true" !== phoneInput.getAttribute("aria-invalid"),
        phoneCountryFilled: phoneCountryFilled
      }
  } catch (error) {
    return console.error("Error filling phone number:", error),
      { phoneFilled: phoneFilled, phoneCountryFilled: false }
  }
}
async function fillYesNoButtons(rule, values) {
  if (!rule.$checkboxs || !values || 0 === values.length) return;
  let answer = values[0].toLowerCase(),
    yesButton = rule.$checkboxs[0],
    noButton = rule.$checkboxs[1];
  (0, _choiceMatch.isExactChoiceMatch)(answer, "yes") && yesButton
    ? (yesButton.click(), await (0, _delay.delay)(200))
    : (0, _choiceMatch.isExactChoiceMatch)(answer, "no") && noButton && (noButton.click(), await (0, _delay.delay)(200))
}
async function fillCheckboxField(rule, values) {
  let checkboxes = rule.$checkboxs || [];
  if (checkboxes.length && checkboxes.every(checkbox => checkbox instanceof HTMLButtonElement)) {
    await fillYesNoButtons(rule, values);
    return
  }
  if (!checkboxes.length
    || !Array.isArray(values)
    || !values.length
    || rule.options?.length !== checkboxes.length
    || checkboxes.some(checkbox => "checkbox" !== checkbox.type
      || !checkbox.isConnected
      || checkbox.matches(":disabled")
      || "true" === checkbox.getAttribute("aria-disabled")))
    return false;
  let targetCheckboxes = new Set,
    booleanAnswer = 1 === checkboxes.length && 1 === values.length ? String(values[0]).trim().toLowerCase() : "";
  if (["true", "yes", "false", "no"].includes(booleanAnswer)) ["true", "yes"].includes(booleanAnswer) && targetCheckboxes.add(checkboxes[0]);
  else
    for (let value of values) {
      let matchedCheckboxes = checkboxes.filter((_checkbox, index) => (0, _choiceMatch.isExactChoiceMatch)(rule.options[index], value));
      if (1 !== matchedCheckboxes.length) return false;
      targetCheckboxes.add(matchedCheckboxes[0])
    }
  for (let checkbox of checkboxes) {
    if (!checkbox.isConnected || checkbox.matches(":disabled") || "true" === checkbox.getAttribute("aria-disabled"))
      return false;
    checkbox.checked !== targetCheckboxes.has(checkbox) && checkbox.click()
  }
  return await (0, _delay.delay)(100),
    (!rule.required || targetCheckboxes.size > 0)
      && checkboxes.every(checkbox => checkbox.isConnected
        && !checkbox.matches(":disabled")
        && "true" !== checkbox.getAttribute("aria-disabled")
        && "true" !== checkbox.getAttribute("aria-invalid")
        && checkbox.validity.valid
        && checkbox.checked === targetCheckboxes.has(checkbox))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = (0, _xpath.getFirstOrderedNodeSafe)('//div[contains(@class, "form-dnd-container")][1]//input[@type="file"]');
  fileInput
    && await (0, _dom.uploadFiles)(
      fileInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV"
    )
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let uploadDom = getRecruiterflowCoverLetterUploadDom();
  if (!uploadDom.container || !uploadDom.input?.files) return false;
  uploadDom.input.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100);
  let dataTransfer = await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter);
  uploadDom.input.files = dataTransfer.files,
    (0, _dom.triggerEvents)(uploadDom.input, ["change"]);
  let isUploaded = await (0, _observer.waitForCondition)(
    () => {
      if (!hasSameSelectedFile(uploadDom.input, dataTransfer)) return false;
      let uploadedText = getRecruiterflowCoverLetterUploadDom().uploadedItem?.textContent || "";
      return !!uploadedText.trim()
    },
    { timeout: 1e4, interval: 100, observeTarget: uploadDom.container }
  );
  return !!isUploaded
    && (updateFieldRequiredStatus({
      label: "Cover Letter",
      required: "required" === getUploadDomStatus(uploadDom),
      type: "file"
    }),
      updateFilledProgress("Cover Letter"),
      true)
}
async function expandForm(answer) {
  if (answer.education && answer.education.length > 0) {
    let currentEducationCount = await getEducationSectionCount(),
      educationCount = answer.education.length;
    for (let i = currentEducationCount; i < educationCount; i++) await addEducationSection()
  }
  if (answer.workExperience && answer.workExperience.length > 0) {
    let currentRowCount = await getEmploymentSectionCount(),
      answerRecordCount = answer.workExperience.length;
    console.info(
      "[Recruiterflow][Experience] reconcile:start",
      { currentRowCount: currentRowCount, answerRecordCount: answerRecordCount }
    );
    for (let i = currentRowCount; i < answerRecordCount; i++) await addEmploymentSection();
    let removedEmptyRows = await removeEmptyTrailingExperienceRows(answerRecordCount);
    console.info("[Recruiterflow][Experience] reconcile:complete", {
      answerRecordCount: answerRecordCount,
      removedEmptyRows: removedEmptyRows,
      finalRowCount: await getEmploymentSectionCount()
    })
  }
}
async function getEducationSectionCount() {
  let schoolInputs = (0, _xpath.getOrderedNodesSafe)('//input[starts-with(@name, "candidate_profile.school.")]');
  return schoolInputs.length
}
async function getEmploymentSectionCount() {
  let companyInputs = (0, _xpath.getOrderedNodesSafe)('//input[starts-with(@name, "candidate_profile.company-name.")]');
  return companyInputs.length
}
function isSectionRowEmpty(row) {
  let fields = Array.from(row.querySelectorAll("input, textarea, select"))
    .filter(field => {
      let fieldType = (field.getAttribute("type") || "").toLowerCase();
      return "hidden" !== fieldType && "file" !== fieldType && "button" !== fieldType && "submit" !== fieldType
    });
  return fields.every(field => {
    let fieldType = (field.getAttribute("type") || "").toLowerCase();
    return "checkbox" === fieldType || "radio" === fieldType ? !field.checked : !String(field.value || "").trim()
  })
}
async function removeEmptyTrailingExperienceRows(answerRecordCount) {
  let experienceRows = Array.from(document.querySelectorAll(".experience-input-wrapper")),
    removedCount = 0;
  for (; experienceRows.length > answerRecordCount;) {
    let lastRow = experienceRows[experienceRows.length - 1];
    if (!lastRow || !isSectionRowEmpty(lastRow)) {
      console.info("[Recruiterflow][Experience] reconcile:preserve-tail", {
        answerRecordCount: answerRecordCount,
        currentRowCount: experienceRows.length
      });
      break
    }
    let removeButton = lastRow.querySelector("button#remove-experience-button, button.remove-experience-button");
    if (!removeButton) {
      console.warn("[Recruiterflow][Experience] reconcile:missing-remove", {
        answerRecordCount: answerRecordCount,
        currentRowCount: experienceRows.length
      });
      break
    }
    let previousRowCount = experienceRows.length;
    removeButton.click();
    let isRemoved = await (0, _observer.waitForCondition)(
      () => document.querySelectorAll(".experience-input-wrapper").length < previousRowCount,
      { timeout: 3e3, interval: 100, observeTarget: document.body }
    );
    if (experienceRows = Array.from(document.querySelectorAll(".experience-input-wrapper")),
      !isRemoved || experienceRows.length >= previousRowCount) {
      console.warn("[Recruiterflow][Experience] reconcile:remove-not-applied", {
        answerRecordCount: answerRecordCount,
        previousRowCount: previousRowCount,
        currentRowCount: experienceRows.length
      });
      break
    }
    removedCount += 1
  }
  return removedCount
}
async function addEducationSection() {
  let addButton = (0, _xpath.getFirstOrderedNodeSafe)('//button[@id="add-education-button"] | //button[contains(@class, "add-education-button")] | //button[contains(text(), "Add") and contains(., "Education")]');
  addButton && (addButton.click(), await (0, _delay.delay)(500))
}
async function addEmploymentSection() {
  let addButton = (0, _xpath.getFirstOrderedNodeSafe)('//button[@id="add-experience-button"] | //button[contains(@class, "add-experience-button")] | //button[contains(text(), "Add") and contains(., "Experience")]');
  addButton && (addButton.click(), await (0, _delay.delay)(500))
}
async function removeEducationSection(index) {
  let removeButtons = (0, _xpath.getOrderedNodesSafe)('//button[@id="remove-education-button"] | //button[contains(@class, "remove-education-button")]');
  removeButtons[index] && (removeButtons[index].click(), await (0, _delay.delay)(300))
}
async function removeEmploymentSection(index) {
  let removeButtons = (0, _xpath.getOrderedNodesSafe)('//button[@id="remove-experience-button"] | //button[contains(@class, "remove-experience-button")]');
  removeButtons[index] && (removeButtons[index].click(), await (0, _delay.delay)(300))
}
async function blurPage() {
  let pageContainer = (0, _xpath.getFirstOrderedNodeSafe)('//div[contains(@class, "apply-to-job-form-container-wrapper")] | //main | //body');
  pageContainer && ((0, _dom.triggerEvents)(pageContainer, ["mousedown", "click"]),
    await (0, _delay.delay)(100))
}
async function waitPageClean() {
  let timeout = 5e3, startTime = Date.now();
  for (; Date.now() - startTime < timeout;) {
    let formContainer = (0, _xpath.getFirstOrderedNodeSafe)('//div[contains(@class, "apply-to-job-form-container-wrapper")]');
    if (formContainer) {
      await (0, _delay.delay)(500);
      break
    }
    await (0, _delay.delay)(100)
  }
  let loadingStartTime = Date.now();
  for (; Date.now() - loadingStartTime < 2e3;) {
    let loadingElements = document.querySelectorAll('[class*="loading"], [class*="spinner"], [class*="Loading"]');
    if (0 === loadingElements.length) break;
    await (0, _delay.delay)(100)
  }
  await (0, _delay.delay)(300)
}
async function expandAllSections() {
  let sectionHeaders = (0, _xpath.getOrderedNodesSafe)('//div[contains(@class, "input-section-container")]');
  for (let sectionHeader of sectionHeaders) {
    let sectionContent = sectionHeader.nextElementSibling;
    sectionContent && "none" === sectionContent.style.display && (sectionHeader.click(), await (0, _delay.delay)(300))
  }
}
async function scrollToElement(element) {
  element && (element.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(300))
}
function submitHandler(_event) {}
async function clickSubmitButton() {
  let submitButton = (0, _xpath.getFirstOrderedNodeSafe)('//button[@id="submit-application-button"] | //button[contains(@class, "submit-application-button")]');
  submitButton && (await scrollToElement(submitButton),
    submitButton.click(),
    await (0, _delay.delay)(500))
}
function validateRequiredFields() {
  let missingFields = [],
    requiredFields = [
      { name: "personal_info.first_name", label: "First Name" },
      { name: "personal_info.last_name", label: "Last Name" },
      { name: "personal_info.email", label: "Email" },
      { name: "personal_info.phone", label: "Phone" },
      { name: "personal_info.location.city", label: "City" },
      { name: "personal_info.location.state", label: "State" },
      { name: "personal_info.location.postal_code", label: "Zip Code" }
    ];
  for (let field of requiredFields) {
    let input = (0, _xpath.getFirstOrderedNodeSafe)(`//input[@name="${field.name}"]`);
    input && input.value.trim() || missingFields.push(field.label)
  }
  let companyInput = (0, _xpath.getFirstOrderedNodeSafe)('//input[@name="candidate_profile.company-name.0"]');
  companyInput && companyInput.value.trim() || missingFields.push("Experience");
  let schoolInput = (0, _xpath.getFirstOrderedNodeSafe)('//input[@name="candidate_profile.school.0"]');
  return schoolInput && schoolInput.value.trim() || missingFields.push("Education"),
    { valid: 0 === missingFields.length, missingFields: missingFields }
}
function debugFormState() {
  let formState = { personalInfo: {}, experience: [], education: [], additionalQuestions: [] },
    personalInfoFields = ["first_name", "last_name", "email", "phone", "location.city", "location.state", "location.postal_code"];
  for (let fieldName of personalInfoFields) {
    let input = (0, _xpath.getFirstOrderedNodeSafe)(`//input[@name="personal_info.${fieldName}"]`);
    input && (formState.personalInfo[fieldName] = input.value)
  }
  let experienceIndex = 0;
  for (;;) {
    let companyInput = (0, _xpath.getFirstOrderedNodeSafe)(`//input[@name="candidate_profile.company-name.${experienceIndex}"]`);
    if (!companyInput) break;
    formState.experience.push({
      company: companyInput.value,
      title: _xpath.getFirstOrderedNodeSafe(`//input[@name="candidate_profile.designation.${experienceIndex}"]`)?.value || ""
    }),
      experienceIndex++
  }
  let educationIndex = 0;
  for (;;) {
    let schoolInput = (0, _xpath.getFirstOrderedNodeSafe)(`//input[@name="candidate_profile.school.${educationIndex}"]`);
    if (!schoolInput) break;
    formState.education.push({
      school: schoolInput.value,
      degree: _xpath.getFirstOrderedNodeSafe(`//input[@name="candidate_profile.degree.${educationIndex}"]`)?.value || ""
    }),
      educationIndex++
  }
  return formState
}
