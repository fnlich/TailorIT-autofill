var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preclickAddButtons", () => _addButtons.preclickAddButtons),
  parcelHelpers.export(
    exports,
    "getAdpWorkforceNowAdvanceButton",
    () => getAdpWorkforceNowAdvanceButton
  ),
  parcelHelpers.export(exports, "getResumeUploadDom", () => getResumeUploadDom),
  parcelHelpers.export(exports, "getCoverLetterUploadDom", () => getCoverLetterUploadDom),
  parcelHelpers.export(exports, "hasCoverLetterUploadSlot", () => hasCoverLetterUploadSlot),
  parcelHelpers.export(exports, "getCoverLetterFieldStatus", () => getCoverLetterFieldStatus),
  parcelHelpers.export(
    exports,
    "bindCoverLetterAdvanceRecheckObserver",
    () => bindCoverLetterAdvanceRecheckObserver
  ),
  parcelHelpers.export(
    exports,
    "getCurrentAdpWorkforceNowTextInput",
    () => getCurrentAdpWorkforceNowTextInput
  ),
  parcelHelpers.export(exports, "isAdpNumericValueCommitted", () => isAdpNumericValueCommitted),
  parcelHelpers.export(
    exports,
    "fillAdpWorkforceNowTextInput",
    () => fillAdpWorkforceNowTextInput
  ),
  parcelHelpers.export(
    exports,
    "fillAdpWorkforceNowPhoneInput",
    () => fillAdpWorkforceNowPhoneInput
  ),
  parcelHelpers.export(
    exports,
    "fillAdpWorkforceNowPhoneCountryCode",
    () => fillAdpWorkforceNowPhoneCountryCode
  ),
  parcelHelpers.export(exports, "fillCountry", () => fillCountry),
  parcelHelpers.export(exports, "prefillCountry", () => prefillCountry),
  parcelHelpers.export(
    exports,
    "preselectDesiredSalaryControls",
    () => preselectDesiredSalaryControls
  ),
  parcelHelpers.export(exports, "fillCustomSelectField", () => fillCustomSelectField),
  parcelHelpers.export(exports, "getAdpSdfCommittedTexts", () => getAdpSdfCommittedTexts),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(
    exports,
    "fillDisabilityStatusIfPresent",
    () => fillDisabilityStatusIfPresent
  ),
  parcelHelpers.export(
    exports,
    "hasCommittedAdpRadioSelection",
    () => hasCommittedAdpRadioSelection
  ),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "getSelectOptionsElement", () => getSelectOptionsElement);
var _choiceMatch = require("~contents/methods/choice-match"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _country = require("../adp-shared/country"),
  _answer2 = require("./answer"),
  _salary = require("./salary"),
  _salaryControls = require("./salary-controls"),
  _wfnDropdown = require("./wfn-dropdown"),
  _addButtons = require("../adp-shared/add-buttons");
function isElementVisible(element) {
  if (!element) return false;
  let hasCheckVisibility = "function" == typeof element.checkVisibility;
  return hasCheckVisibility ? element.checkVisibility() ?? false : !!element.offsetParent
}
function getAdpWorkforceNowAdvanceButton() {
  let nextFooterButton = document.getElementById("ja_sv_cw_next_footer_btn");
  if (nextFooterButton && isElementVisible(nextFooterButton)) return nextFooterButton;
  let submitButton = Array.from(document.querySelectorAll('button, input[type="submit"]'))
    .find(button => {
      let buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "").trim()
        .toLowerCase();
      return isElementVisible(button) && buttonText.includes("submit")
    });
  return submitButton ?? null
}
function getButtonLabelText(button) {
  return button
    ? (button.textContent || button.getAttribute("button-title") || button.getAttribute("aria-label") || "").trim()
      .toLowerCase()
    : ""
}
function getResumeUploadDom() {
  let container = document.querySelector("#resumeUploadContainer, .resume-upload-container")
      || Array.from(document.querySelectorAll(".upload-resume-container"))
        .find(uploadContainer => {
          let containerText = uploadContainer.textContent?.toLowerCase() || "";
          return !uploadContainer.closest(".additional-documents-container")
            && !!uploadContainer.querySelector('input[type="file"]')
            && (containerText.includes("upload resume") || containerText.includes("resume"))
        })
      || null,
    input = container?.querySelector('input[type="file"][name="file"], input[type="file"]'),
    uploadButton = container?.querySelector('sdf-button[id^="fileUpload-"][button-title*="Upload resume"], sdf-button[id^="fileUpload-"][aria-label*="Upload resume"], sdf-button[button-title*="Upload resume"], sdf-button[aria-label*="Upload resume"]')
      || Array.from(container?.querySelectorAll("sdf-button") || [])
        .find(sdfButton => getButtonLabelText(sdfButton).includes("upload resume"))
      || null;
  return { container: container, input: input, uploadButton: uploadButton }
}
function getCoverLetterUploadDom() {
  let container = Array.from(document.querySelectorAll(".additional-documents-container"))
        .find(documentsContainer => {
          let headingText = documentsContainer.querySelector("h3")?.textContent?.toLowerCase() || "",
            containerText = documentsContainer.textContent?.toLowerCase() || "";
          return headingText.includes("attachment") && containerText.includes("cover letter")
        })
      || null,
    input = container?.querySelector('input[type="file"][name="file"]'),
    uploadButton = container?.querySelector('sdf-button[id^="fileUpload-"], sdf-button[button-title*="Upload attachments"]'),
    uploadedValue = container?.querySelector(".additional-document-result, .additional-document-success"),
    uploadedFileName = container?.querySelector(".additional-document-result .fileDetails .fileName, .additional-document-result .fileName, [class*='fileName']"),
    deleteButton = container?.querySelector('button[id^="recruitment_afterAdditionalDocumentsUpload_remove_"], .additional-document-result button.removeIcon[aria-label^="Remove,"]');
  return {
    container: container,
    input: input,
    uploadButton: uploadButton,
    uploadedValue: uploadedValue,
    uploadedFileName: uploadedFileName,
    deleteButton: deleteButton
  }
}
function hasCoverLetterUploadSlot() {
  let coverLetterDom = getCoverLetterUploadDom();
  return !!coverLetterDom.container && !!coverLetterDom.input && !!coverLetterDom.uploadButton
}
function isUploadContainerRequired(container) {
  if (container.querySelector('[aria-required="true"], [required], .required, .mdf-required-indicator, .required-indicator'))
    return true;
  let headingText = container.querySelector("h3")?.textContent?.trim() || "";
  return /\*\s*$/.test(headingText) || /\bRequired\b/.test(container.textContent || "")
}
function getCoverLetterFieldStatus() {
  let{ container: container } = getCoverLetterUploadDom();
  return hasCoverLetterUploadSlot() && container && isUploadContainerRequired(container) ? "required" : ""
}
function bindCoverLetterAdvanceRecheckObserver(onRecheck) {
  let lastPageSignature = "",
    hasInitialSignature = false,
    recheckTimer = null,
    getPageSignature = () => [
      window.location.pathname + window.location.search + window.location.hash,
      document.title?.trim() ?? "",
      document.querySelector("h1")?.textContent?.trim() ?? ""
    ].join("\x1e"),
    scheduleRecheck = delayMs => {
      recheckTimer && clearTimeout(recheckTimer),
        recheckTimer = setTimeout(() => {
          recheckTimer = null, onRecheck()
        }, delayMs)
    };
  document.addEventListener(
    "click",
    event => {
      let advanceButton = getAdvanceButtonFromEvent(event);
      advanceButton?.isConnected && advanceButton.innerText?.trim() !== "Submit" && scheduleRecheck(1500)
    },
    true
  ),
    setInterval(
      () => {
        let currentSignature = getPageSignature();
        if (!hasInitialSignature) {
          lastPageSignature = currentSignature, hasInitialSignature = true;
          return
        }
        currentSignature !== lastPageSignature && (lastPageSignature = currentSignature, scheduleRecheck(800))
      },
      1e3
    )
}
function getAdvanceButtonFromEvent(event) {
  for (let pathNode of event.composedPath()) {
    if (!(pathNode instanceof HTMLElement) || "ja_sv_cw_next_footer_btn" !== pathNode.id) continue;
    if (pathNode instanceof HTMLButtonElement) return pathNode;
    let closestButton = pathNode.closest("button");
    return closestButton instanceof HTMLButtonElement ? closestButton : null
  }
  return null
}
function getUploadedCoverLetterFileName() {
  return getCoverLetterUploadDom().uploadedFileName?.textContent?.trim() || ""
}
function hasUploadedCoverLetter() {
  let{ uploadedFileName: uploadedFileName, deleteButton: deleteButton } = getCoverLetterUploadDom();
  return !!uploadedFileName?.textContent?.trim() || !!deleteButton
}
function getCurrentPhoneInput(input) {
  if (!input.id || "function" != typeof document.getElementById) return input.isConnected ? input : null;
  let currentElement = document.getElementById(input.id);
  return currentElement instanceof HTMLInputElement ? currentElement : null
}
function getCurrentAdpWorkforceNowTextInput(input) {
  if (!input.id || "undefined" == typeof document || "function" != typeof document.getElementById)
    return input.isConnected ? input : null;
  let currentElement = document.getElementById(input.id);
  return currentElement instanceof HTMLInputElement
    || "undefined" != typeof HTMLTextAreaElement && currentElement instanceof HTMLTextAreaElement
    ? currentElement
    : null
}
function getNativeValueSetter(element) {
  let prototype = Object.getPrototypeOf(element);
  for (; prototype && prototype !== Object.prototype;) {
    let valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
    if (valueSetter) return valueSetter;
    prototype = Object.getPrototypeOf(prototype)
  }
  return null
}
function isEditableInput(input) {
  return isEnabledElement(input) && !input.readOnly && "true" !== input.getAttribute("aria-readonly")
}
function hasClearedQuestionValidationError(input) {
  let questionContainer = input.closest(".qMainDiv"),
    questionId = input.id.match(/^question_(\d+)$/)?.[1],
    salaryControls = questionId && questionContainer ? (0, _salary.getAdpSalaryControls)(questionContainer) : null,
    currencySelect = salaryControls?.amount === input
      && salaryControls.currency.id === `question_currency_type_${questionId}`
      && salaryControls.currency.closest(".qMainDiv, .additional-question") === questionContainer
      ? salaryControls.currency
      : null;
  if (!questionContainer?.closest(".quesitions-container, .qContainerRowsWhite")
    || !currencySelect
      && !input.matches("textarea.qTextArea, input.question__text[type='text'], input.question__number[type='text'], input.vdl-date-time-picker__input[type='text']")
    || !input.value.trim()
    || input.maxLength >= 0 && input.value.length > input.maxLength
    || input.minLength > 0 && input.value.length < input.minLength)
    return false;
  let questionLabels = questionContainer.querySelectorAll(".question-label-container label.qLabel"),
    questionControls = Array.from(questionContainer.querySelectorAll("input:not([type='hidden']), textarea, select")),
    itemContainer = input.closest(".itemPadLeft");
  if (!input.id
    || 1 !== questionLabels.length
    || questionLabels[0].getAttribute("for") !== input.id
    || !questionControls.includes(input)
    || questionControls.some(control => control !== input && control !== currencySelect)
    || itemContainer?.closest(".qMainDiv") !== questionContainer
    || !itemContainer.querySelector(".vdl-validation-error"))
    return false;
  let errorElements = Array.from(questionContainer.querySelectorAll(".vdl-validation-error, [role='alert']"));
  for (let ariaAttribute of ["aria-errormessage", "aria-describedby"])
    for (let referencedId of (input.getAttribute(ariaAttribute) || "").split(/\s+/).filter(Boolean)) {
      let referencedElement = document.getElementById(referencedId);
      if ("aria-errormessage" === ariaAttribute && !referencedElement) return false;
      referencedElement
        && ("aria-errormessage" === ariaAttribute || referencedElement.matches(".vdl-validation-error, [role='alert']"))
        && errorElements.push(referencedElement)
    }
  return errorElements.every(errorElement => !errorElement.textContent?.trim())
}
let isExactValueCommitted = (actualValue, expectedValue) => actualValue === expectedValue,
  isAdpNumericValueCommitted = (actualValue, expectedValue) => {
    let parseNumericValue = text => {
        let numericText = text.replace(/[^\d.-]/g, "");
        return numericText ? Number(numericText) : Number.NaN
      },
      actualNumber = parseNumericValue(actualValue);
    return !Number.isNaN(actualNumber) && actualNumber === parseNumericValue(expectedValue)
  };
async function fillAdpWorkforceNowTextInput(input, value, label, options = {}) {
  return writeAdpTextInput(
    input,
    value,
    label,
    options.matchesCommittedValue ?? isExactValueCommitted,
    options.beforeWrite
  )
}
async function writeAdpTextInput(input, value, label, matchesCommittedValue, beforeWrite) {
  let currentInput = getCurrentAdpWorkforceNowTextInput(input);
  if (!currentInput || !isEditableInput(currentInput))
    return console.info(
      "[AdpWorkforceNowInputDebug] write",
      JSON.stringify({
        label: label,
        valueLength: value.length,
        committed: false,
        reason: "input-not-connected-or-replaced"
      })
    ),
      false;
  try {
    currentInput.focus()
  } catch {
    return console.info(
      "[AdpWorkforceNowInputDebug] write",
      JSON.stringify({
        label: label,
        valueLength: value.length,
        committed: false,
        reason: "focus-error"
      })
    ),
      false
  }
  if (await (0, _delay.delay)(0),
    !(currentInput = getCurrentAdpWorkforceNowTextInput(currentInput)) || !isEditableInput(currentInput))
    return console.info(
      "[AdpWorkforceNowInputDebug] write",
      JSON.stringify({
        label: label,
        valueLength: value.length,
        committed: false,
        reason: "input-replaced-after-focus"
      })
    ),
      false;
  if (beforeWrite && !beforeWrite(currentInput)) return currentInput === currentInput.ownerDocument.activeElement && currentInput.blur(),
    false;
  let nativeSetter = getNativeValueSetter(currentInput);
  if (!nativeSetter)
    return console.info(
      "[AdpWorkforceNowInputDebug] write",
      JSON.stringify({
        label: label,
        valueLength: value.length,
        committed: false,
        reason: "no-native-setter"
      })
    ),
      false;
  let wasInvalid = "true" === currentInput.getAttribute("aria-invalid");
  try {
    nativeSetter.call(currentInput, value),
      currentInput.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
      currentInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      currentInput.blur(),
      await (0, _delay.delay)(50);
    let committedInput = getCurrentAdpWorkforceNowTextInput(currentInput),
      isCommitted = !!committedInput
        && isEditableInput(committedInput)
        && committedInput.validity?.valid !== false
        && ("true" !== committedInput.getAttribute("aria-invalid")
          || wasInvalid && hasClearedQuestionValidationError(committedInput))
        && matchesCommittedValue(committedInput.value, value);
    if (isCommitted && committedInput) {
      let salaryGroup = (0, _salaryControls.getAdpDesiredSalaryGroups)()
        .find(group => group.amount === committedInput && group.questionCurrency);
      if (salaryGroup && !(0, _salary.getAdpSalaryControls)(salaryGroup.container)) {
        (0, _salaryControls.allowsAdpSalaryUsdDefault)(salaryGroup)
          && !(0, _salaryControls.hasAdpSalaryCurrencySelection)(salaryGroup)
          && salaryGroup.currency
          && isEnabledElement(salaryGroup.currency)
          && await selectDropdownOption(salaryGroup.currency, "United States Dollar ( USD )");
        let refreshedInput = getCurrentAdpWorkforceNowTextInput(committedInput),
          refreshedSalaryGroup = (0, _salaryControls.getAdpDesiredSalaryGroups)()
            .find(group => group.amount === refreshedInput && group.questionCurrency);
        isCommitted = refreshedInput?.isConnected === true
          && matchesCommittedValue(refreshedInput.value, value)
          && !!refreshedSalaryGroup
          && (0, _salaryControls.isAdpSalaryCurrencyCommitted)(refreshedSalaryGroup)
      }
    }
    return console.info(
      "[AdpWorkforceNowInputDebug] write",
      JSON.stringify({
        label: label,
        valueLength: value.length,
        committed: isCommitted,
        events: "focus-input-change-blur"
      })
    ),
      isCommitted
  } catch {
    return console.info(
      "[AdpWorkforceNowInputDebug] write",
      JSON.stringify({
        label: label,
        valueLength: value.length,
        committed: false,
        reason: "write-error"
      })
    ),
      false
  }
}
async function fillAdpWorkforceNowPhoneInput(input, answer, label) {
  let phoneText = (0, _phoneCountryCode.resolvePhoneAnswerText)(answer),
    currentInput = getCurrentPhoneInput(input);
  if (!currentInput || !phoneText) return false;
  let isWritten = await writeAdpTextInput(
    currentInput,
    phoneText,
    label,
    _answer2.isAdpWorkforceNowPhoneValueCommitted
  );
  if (!isWritten) return false;
  await (0, _delay.delay)(100);
  let committedInput = getCurrentPhoneInput(currentInput),
    isCommitted = !!committedInput
      && isEditableInput(committedInput)
      && committedInput.validity?.valid !== false
      && "true" !== committedInput.getAttribute("aria-invalid")
      && (0, _answer2.isAdpWorkforceNowPhoneValueCommitted)(committedInput.value, phoneText);
  return console.info(
    "[AdpWorkforceNowPhoneDebug] phone-write",
    JSON.stringify({
      label: label,
      expectedLength: phoneText.length,
      expectedDigitsLength: phoneText.replace(/\D/g, "").length,
      actualLength: committedInput?.value.length ?? 0,
      actualDigitsLength: committedInput?.value.replace(/\D/g, "").length ?? 0,
      committed: isCommitted
    })
  ),
    isCommitted
}
function fillAdpWorkforceNowPhoneCountryCode(select, answer, label) {
  let answerText = (0, _phoneCountryCode.resolvePhoneAnswerText)(answer);
  if (!answerText || !select?.isConnected) return false;
  let countryOptions = Array.from(select.options)
      .map(option => {
        let iso2 = option.value.trim().toLowerCase(),
          country = (0, _phoneCountryCode.getCountryByIso2)(iso2);
        return {
          label: option.textContent?.trim() || "",
          countryName: country?.name || option.textContent?.trim() || "",
          dialCode: country?.dialCode || "",
          iso2: iso2,
          element: option
        }
      }),
    matchedOption = _phoneCountryCode.findPhoneCountryOption(
      answerText,
      countryOptions,
      { bareDialPolicy: "reject-shared" }
    )?.element;
  if (!matchedOption)
    return console.info(
      "[AdpWorkforceNowPhoneDebug] country-code-write",
      JSON.stringify({
        label: label,
        answerLength: answerText.length,
        optionCount: countryOptions.length,
        matched: false,
        committed: false
      })
    ),
      false;
  select.value = matchedOption.value,
    matchedOption.selected = true,
    select.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    select.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }));
  let isCommitted = select.value === matchedOption.value && matchedOption.selected;
  return console.info(
    "[AdpWorkforceNowPhoneDebug] country-code-write",
    JSON.stringify({
      label: label,
      answerLength: answerText.length,
      optionCount: countryOptions.length,
      matched: true,
      committed: isCommitted
    })
  ),
    isCommitted
}
async function fillCountry(countryElement, country) {
  if (!country?.trim()) return false;
  let matchesCountryOption = (optionText, optionValue) => (0, _country.isAdpCountryOptionMatch)(country, optionText, optionValue);
  if (hasSelectedOptionMatch(countryElement, matchesCountryOption)) return true;
  let isSelected = await selectDropdownOption(countryElement, country, matchesCountryOption);
  return !!isSelected && waitForSelectedOption(countryElement, matchesCountryOption)
}
async function prefillCountry(preferredCountry) {
  let country = (0, _autofillCountry.resolveAutofillCountry)(preferredCountry),
    hasFilledCountry = false;
  for (let field of Array.from(document.querySelectorAll(".mdf-validated-field"))) {
    let labelElement = field.querySelector(".mdf-label label"),
      labelText = normalizeText(labelElement?.textContent?.replace(/\*+/g, ""));
    if ("country" !== labelText) continue;
    let controlId = labelElement?.getAttribute("for"),
      countryControl = (controlId ? document.getElementById(controlId) : null)
        || field.querySelector('[role="combobox"], input.MDFSelectBox__input');
    countryControl?.isConnected && (hasFilledCountry = await fillCountry(countryControl, country) || hasFilledCountry)
  }
  return hasFilledCountry
}
async function preselectDesiredSalaryControls() {
  let salaryQuestions = Array.from(document.querySelectorAll(".additional-question"))
    .filter(question => normalizeText(question.textContent).includes("what is your desired salary"));
  for (let salaryQuestion of salaryQuestions) {
    (0, _cancellation.checkpoint)();
    let radioButtons = Array.from(salaryQuestion.querySelectorAll("sdf-radio-button")),
      annuallyRadio = radioButtons.find(radioButton => {
        let radioLabel = radioButton.getAttribute("label") || radioButton.getAttribute("value") || radioButton.textContent;
        return "annually" === normalizeText(radioLabel)
      });
    !radioButtons.some(isRadioChecked) && annuallyRadio && isEnabledElement(annuallyRadio) && annuallyRadio.click()
  }
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
async function waitForSelectedOption(element, matchesOption) {
  let observeTarget = element.closest(".mdf-validated-field, sdf-select-simple") || element;
  return (0, _observer.waitForCondition)(
    () => hasSelectedOptionMatch(element, matchesOption),
    { timeout: 3e3, interval: 100, observeTarget: observeTarget }
  )
}
async function fillCustomSelectField(element, answer, labelSelector, beforeWrite) {
  if (element?.tagName === "SDF-SELECT-SIMPLE"
    && Array.isArray(answer)
    && new Set(answer.map(normalizeText).filter(Boolean)).size > 1)
    return false;
  if (getMultiSelectValueContainer(element)) return fillMultiSelectField(element, answer);
  let questionContainer = element?.closest(".additional-question, .qMainDiv"),
    salaryControls = questionContainer && (0, _salary.getAdpSalaryControls)(questionContainer);
  if (salaryControls?.currency === element) {
    if ((0, _salary.readAdpSalaryCurrency)(element)) return true;
    if (!isEnabledElement(element)) return false;
    let currencyAnswer = Array.isArray(answer) ? answer[0] : answer;
    return !!String(currencyAnswer || "").trim()
      && selectDropdownOption(
        element,
        currencyAnswer,
        (optionText, optionValue) => (0, _answer.isMatched)(optionText, currencyAnswer)
          || !!optionValue && (0, _answer.isMatched)(optionValue, currencyAnswer)
      )
  }
  let answerText = Array.isArray(answer) ? answer[0] : answer;
  return (0, _wfnDropdown.isAdpWfnDropdown)(element)
    ? (0, _wfnDropdown.fillAdpWfnDropdown)(element, answerText, labelSelector, beforeWrite)
    : element?.tagName === "TABLE"
      ? fillDijitTableSelect(element, answerText, beforeWrite)
      : selectDropdownOption(element, answerText, undefined, beforeWrite)
}
function getMultiSelectValueContainer(element) {
  if (element?.getAttribute("role") !== "combobox") return null;
  let valueContainer = element.closest(".MDFSelectBox__value-container--is-multi");
  return valueContainer && valueContainer.closest(".MDFSelectBox__control") === element.closest(".MDFSelectBox__control")
    ? valueContainer
    : null
}
function getMultiSelectValueLabels(element) {
  let valueContainer = getMultiSelectValueContainer(element);
  return valueContainer
    ? Array
      .from(valueContainer.querySelectorAll(".MDFSelectBox__multi-value__label"))
      .map(labelElement => labelElement.textContent?.trim() || "")
      .filter(Boolean)
    : []
}
async function fillMultiSelectField(combobox, answer) {
  let answers = Array.isArray(answer) ? answer : [answer];
  if (!answers.length || answers.some(answerItem => "string" != typeof answerItem || !answerItem.trim())) return false;
  let answersByNormalizedText = new Map(answers.map(answerText => [normalizeText(answerText), answerText])),
    questionContainer = combobox.closest(".qMainDiv"),
    getCurrentCombobox = () => {
      let currentElement = combobox.id ? document.getElementById(combobox.id) : combobox;
      return currentElement
        && currentElement.closest(".qMainDiv") === questionContainer
        && getMultiSelectValueContainer(currentElement)
        && isEnabledElement(currentElement)
        && "true" !== currentElement.getAttribute("aria-invalid")
        ? currentElement
        : null
    },
    getSelectedTextSet = comboboxElement => new Set(getMultiSelectValueLabels(comboboxElement).map(normalizeText));
  for (let[normalizedAnswer, originalAnswer]of answersByNormalizedText) {
    let currentCombobox = getCurrentCombobox();
    if (!currentCombobox) return false;
    let selectedTexts = getSelectedTextSet(currentCombobox);
    if (Array.from(selectedTexts).some(selectedText => !answersByNormalizedText.has(selectedText))
      || !selectedTexts.has(normalizedAnswer) && !await selectDropdownOption(currentCombobox, originalAnswer)) return false
  }
  let finalCombobox = getCurrentCombobox();
  if (!finalCombobox) return false;
  let finalSelectedTexts = getSelectedTextSet(finalCombobox);
  return finalSelectedTexts.size === answersByNormalizedText.size
    && Array.from(answersByNormalizedText.keys()).every(expectedText => finalSelectedTexts.has(expectedText))
}
async function fillDijitTableSelect(table, answer, beforeWrite) {
  if (!table) return null;
  let tableId = table.getAttribute("id");
  (0, _dom.triggerEvents)(table, ["mousedown"]),
    await (0, _delay.delay)(100);
  let optionLabels = (0, _xpath.getOrderedNodesSafe)(
    `.//table[@aria-labelledby="${tableId}"]/tbody/tr/td[contains(@class, "dijitMenuItemLabel")]/span[@class="label"]`,
    document
  );
  for (let optionLabel of optionLabels) {
    let optionText = optionLabel.textContent?.trim();
    if ((0, _answer.isMatched)(optionText, answer)) {
      if (beforeWrite && !beforeWrite(table)) return false;
      (0, _dom.triggerEvents)(optionLabel, ["click"]);
      break
    }
  }
}
async function selectDropdownOption(element, answer, customMatcher, beforeWrite) {
  let matchesOption = customMatcher ?? (optionText => (0, _answer.isMatched)(optionText, answer));
  try {
    if (element instanceof HTMLSelectElement) {
      if (beforeWrite && !beforeWrite(element)) return false;
      return selectNativeOption(
        element,
        customMatcher
          ?? ((optionText, optionValue) => (0, _answer.isMatched)(optionText, answer) || !!optionValue && (0, _answer.isMatched)(optionValue, answer))
      )
    }
    let sdfSelect = element.closest("sdf-select-simple");
    if (sdfSelect) return await selectSdfOption(
      sdfSelect,
      matchesOption,
      !!customMatcher,
      beforeWrite && (() => beforeWrite(element))
    );
    if (hasSelectedOptionMatch(element, matchesOption)) return true;
    let optionElements = await getSelectOptionsElement(element, false);
    if (!optionElements || 0 === optionElements.length) return false;
    for (let optionElement of optionElements) {
      let optionText = optionElement.textContent?.trim();
      if (!optionText) continue;
      let optionValue = optionElement.getAttribute("value") || optionElement.getAttribute("aria-label") || "";
      if (matchesOption(optionText, optionValue) && optionElement.isConnected) {
        if (beforeWrite && !beforeWrite(element)) return false;
        try {
          return optionElement.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })),
            optionElement.click(),
            await (0, _delay.delay)(200),
            true
        } catch (error) {
          continue
        }
      }
    }
    return false
  } catch (error) {
    return false
  } finally {
    try {
      await closeDropdown(element)
    } catch (error) {}
  }
}
function hasSelectedOptionMatch(element, matchesOption) {
  if (element instanceof HTMLSelectElement) {
    let selectedOption = Array.from(element.options).find(option => option.selected) || element.options[element.selectedIndex];
    if (selectedOption) return matchesOption(selectedOption.textContent?.trim() || "", selectedOption.value?.trim() || "")
  }
  let committedTexts = [];
  for (let singleValueElement of ("undefined" != typeof HTMLInputElement
    && element instanceof HTMLInputElement
    && committedTexts.push(element.value || ""),
    committedTexts.push(element.textContent || "", ...getMultiSelectValueLabels(element)),
    element.querySelectorAll(".MDFSelectBox__single-value, .single-value, [class*='SingleValue'], [class*='single-value']")))
    committedTexts.push(singleValueElement.textContent || "");
  let ancestorContainers = [
    element.closest(".MDFSelectBox"),
    element.closest(".mdf-validated-field"),
    element.closest("[class*='MDFSelectBox__value-container'], [class*='MDFSelectBox__control']")
  ].filter(ancestor => !!ancestor);
  for (let ancestorContainer of new Set(ancestorContainers))
    for (let singleValueElement of ancestorContainer.querySelectorAll(".MDFSelectBox__single-value, .single-value, [class*='SingleValue'], [class*='single-value']"))
      committedTexts.push(singleValueElement.textContent || "");
  let sdfSelect = element.closest("sdf-select-simple");
  if (sdfSelect)
    for (let singleValueElement of (committedTexts.push(sdfSelect.textContent || ""),
      sdfSelect.querySelectorAll(".MDFSelectBox__single-value, .single-value, [class*='SingleValue'], [class*='single-value']")))
      committedTexts.push(singleValueElement.textContent || "");
  return committedTexts.some(text => {
    let trimmedText = text.trim();
    return trimmedText.length > 0 && matchesOption(trimmedText)
  })
}
async function selectNativeOption(select, matchesOption) {
  if (!isEnabledElement(select)) return false;
  let matchingOptions = Array.from(select.options)
    .filter(option => !option.disabled
      && !option.parentElement?.matches?.("optgroup:disabled")
      && matchesOption(option.textContent?.trim() || "", option.value?.trim() || ""));
  if (1 !== matchingOptions.length) return false;
  let matchedOption = matchingOptions[0];
  return select.value = matchedOption.value,
    matchedOption.selected = true,
    select.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    select.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
    await (0, _delay.delay)(100),
    isEnabledElement(select)
      && select.validity?.valid !== false
      && "true" !== select.getAttribute("aria-invalid")
      && select.value === matchedOption.value
      && Array.from(select.options).includes(matchedOption)
      && matchedOption.selected
      && !matchedOption.disabled
      && !matchedOption.parentElement?.matches?.("optgroup:disabled")
}
async function selectSdfOption(sdfSelect, matchesOption, shouldMatchEachText = false, beforeWrite) {
  try {
    if (!isEnabledElement(sdfSelect)) return false;
    let shadowRoot = sdfSelect.shadowRoot,
      isVisible = element => {
        if (!element || !element.isConnected || "true" === element.getAttribute("aria-hidden")) return false;
        let computedStyle = window.getComputedStyle(element);
        if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false;
        let rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0
      },
      getOptionLabel = optionElement => (optionElement.getAttribute("aria-label") || optionElement.getAttribute("value") || optionElement.textContent || "").trim(),
      isOptionMatch = optionElement => {
        if (!shouldMatchEachText) return matchesOption(
          getOptionLabel(optionElement),
          optionElement.getAttribute("value") || undefined
        );
        let candidateTexts = [
          optionElement.textContent,
          optionElement.getAttribute("aria-label"),
          optionElement.getAttribute("value")
        ];
        return candidateTexts.some(candidateText => {
          let trimmedText = candidateText?.trim() || "";
          return trimmedText.length > 0 && matchesOption(trimmedText)
        })
      },
      getVisibleListboxes = () => Array.from(document.querySelectorAll('[role="listbox"]')).filter(isVisible),
      trigger = shadowRoot?.querySelector('input[role="combobox"], [role="button"][aria-expanded], input, button')
        || sdfSelect.querySelector("input, button");
    if (!trigger || !isEnabledElement(trigger)) return false;
    let isSelectionCommitted = () => isEnabledElement(sdfSelect)
      && isEnabledElement(trigger)
      && "true" !== sdfSelect.getAttribute("aria-invalid")
      && "true" !== trigger.getAttribute("aria-invalid")
      && trigger.validity?.valid !== false
      && getAdpSdfCommittedTexts(sdfSelect)
        .some(committedText => !!committedText && matchesOption(committedText));
    if (isSelectionCommitted()) return true;
    let existingListboxes = new Set(Array.from(document.querySelectorAll('[role="listbox"]')));
    await (0, _delay.delay)(100),
      trigger.isConnected && trigger.click(),
      await (0, _delay.delay)(300);
    let listboxId = trigger.getAttribute("aria-controls"),
      listbox = null;
    for (let attempt = 0; attempt < 6 && !listbox; attempt++) {
      if (attempt > 0 && await (0, _delay.delay)(100), listboxId) {
        let controlledListbox = shadowRoot?.querySelector(`[id="${listboxId}"]`) || document.getElementById(listboxId);
        if (isVisible(controlledListbox)) {
          listbox = controlledListbox;
          break
        }
      }
      let shadowListboxes = Array.from(shadowRoot?.querySelectorAll('[role="listbox"]') || []).filter(isVisible);
      if (shadowListboxes.length > 0) {
        listbox = shadowListboxes[shadowListboxes.length - 1];
        break
      }
      let visibleListboxes = getVisibleListboxes(),
        newListboxes = visibleListboxes.filter(listboxElement => !existingListboxes.has(listboxElement));
      if (newListboxes.length > 0) {
        listbox = newListboxes[newListboxes.length - 1];
        break
      }
      if (visibleListboxes.length > 0) {
        listbox = visibleListboxes[visibleListboxes.length - 1];
        break
      }
    }
    if (!listbox) {
      let menus = Array.from(document.querySelectorAll("menu[role='menu'], ul[role='menu']")),
        visibleMenus = menus.filter(menu => null !== menu.offsetParent && "none" !== menu.style.display);
      visibleMenus.length > 0 && (listbox = visibleMenus[visibleMenus.length - 1])
    }
    if (!listbox) return false;
    let optionElements = listbox.querySelectorAll("sdf-select-item, li[role='menuitem'], li[role='option'], [role='menuitem'], [role='option']");
    for (let item of optionElements) {
      let optionElement = item;
      if (isVisible(optionElement) && isEnabledElement(optionElement) && isOptionMatch(optionElement)) {
        if (await (0, _delay.delay)(50),
          beforeWrite && !beforeWrite()
            || !(isEnabledElement(sdfSelect) && isEnabledElement(trigger) && isEnabledElement(optionElement))) return false;
        if (optionElement.click(),
          await (0, _delay.delay)(200),
          (!optionElement.isConnected || isEnabledElement(optionElement)) && isSelectionCommitted()) return true
      }
    }
    return false
  } catch (error) {
    return false
  }
}
function getAdpSdfCommittedTexts(sdfSelect) {
  let committedTexts = [],
    pushValue = element => {
      let value = element?.value;
      "string" == typeof value && committedTexts.push(value.trim())
    };
  pushValue(sdfSelect);
  let root = sdfSelect.shadowRoot || sdfSelect,
    trigger = root.querySelector('input[role="combobox"], [role="button"][aria-expanded], input, button');
  pushValue(trigger);
  let listboxId = trigger?.getAttribute("aria-controls"),
    listbox = listboxId ? sdfSelect.shadowRoot?.getElementById(listboxId) || document.getElementById(listboxId) : null,
    searchRoots = new Set([sdfSelect, root, ...listbox ? [listbox] : []]);
  for (let searchRoot of searchRoots)
    for (let selectedElement of searchRoot.querySelectorAll('[aria-selected="true"], .MDFSelectBox__single-value, .single-value')) {
      if (!isEnabledElement(selectedElement)) continue;
      committedTexts.push((selectedElement.textContent || "").trim());
      let valueAttribute = selectedElement.getAttribute("value");
      valueAttribute && committedTexts.push(valueAttribute.trim())
    }
  return committedTexts
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  (0, _cancellation.checkpoint)();
  let{ container: container, input: input } = getResumeUploadDom();
  if (!container) return false;
  if (!input) {
    let hasUploadedResume = !!container.querySelector('.fileDetails .fileName, button[id^="recruitment_afterResumeUpload_remove_"]');
    return !!hasUploadedResume
      && (updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
        updateFilledProgress("Resume/CV"),
        true)
  }
  let resumeBlob = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
  return (0, _cancellation.checkpoint)(),
    await (0, _dom.uploadFiles)(
      input,
      resumeBlob,
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV"
    ),
    true
}
async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress) {
  (0, _cancellation.checkpoint)();
  let{ container: container, input: input, deleteButton: deleteButton } = getCoverLetterUploadDom();
  if (!container || !input) return false;
  if (hasUploadedCoverLetter()) {
    if (!deleteButton) return false;
    deleteButton.click();
    let isRemoved = await (0, _observer.waitForCondition)(
      () => !hasUploadedCoverLetter(),
      { timeout: 5e3, interval: 100, observeTarget: container }
    );
    if (!isRemoved) return false
  }
  let coverLetterBlob = await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetterInfo);
  (0, _cancellation.checkpoint)(),
    await (0, _dom.uploadFiles)(
      input,
      coverLetterBlob,
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Cover Letter"
    );
  let expectedFileName = `${coverLetterInfo.coverLetterName}.pdf`.toLowerCase(),
    isUploaded = await (0, _observer.waitForCondition)(
      () => {
        let uploadedFileName = getUploadedCoverLetterFileName().toLowerCase();
        if (uploadedFileName
          && (uploadedFileName.includes(coverLetterInfo.coverLetterName.toLowerCase())
            || uploadedFileName.includes(expectedFileName))) return true;
        let{ uploadedValue: uploadedValue } = getCoverLetterUploadDom(),
          successAlert = uploadedValue?.querySelector('sdf-alert[status="success"]');
        return !!successAlert
      },
      { timeout: 8e3, interval: 100, observeTarget: container }
    );
  return isUploaded
}
async function fillDisabilityStatusIfPresent() {
  let disabilityCheckbox = document.querySelector('#disabilityStatusCheck input[type="checkbox"], input[name="disabilityStatusCheck"][type="checkbox"]');
  disabilityCheckbox
    && !disabilityCheckbox.checked
    && (disabilityCheckbox.checked = true,
      disabilityCheckbox.dispatchEvent(new Event("click", { bubbles: true, cancelable: true })),
      disabilityCheckbox.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      disabilityCheckbox.closest('[role="checkbox"], .vdl-checkbox')
        ?.dispatchEvent(new Event("click", { bubbles: true, cancelable: true })),
      await (0, _delay.delay)(300),
      await selectDeclineDisabilityOption())
}
async function selectDeclineDisabilityOption() {
  let statusQuestionBlock = await pollForElement(() => document.querySelector(".vsid-status-question-block"), 30),
    radioGroup = await pollForElement(() => statusQuestionBlock?.querySelector("sdf-radio-group") ?? null, 30);
  if (!radioGroup) return;
  await (0, _delay.delay)(200);
  let radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button")),
    declineRadio = radioButtons.find(radioButton => {
        let radioLabel = radioButton.getAttribute("label")?.toLowerCase() ?? "",
          radioValue = radioButton.getAttribute("value") ?? "";
        return radioLabel.includes("don't wish") || radioLabel.includes("decline") || "D" === radioValue
      })
      ?? null;
  declineRadio?.isConnected && (declineRadio.click(), await (0, _delay.delay)(100))
}
async function pollForElement(getElement, maxAttempts) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let element = getElement();
    if (element) return element;
    await (0, _delay.delay)(100)
  }
  return null
}
function isEnabledElement(element) {
  return !!element
    && false !== element.isConnected
    && !element.disabled
    && !element.matches?.(":disabled")
    && !element.closest?.('[disabled], [aria-disabled="true"]')
}
function isRadioChecked(radio) {
  if (radio instanceof HTMLInputElement) return radio.checked;
  let radioInput = radio.querySelector('input[type="radio"]');
  return radioInput ? radioInput.checked : "true" === radio.getAttribute("aria-checked") || true === radio.checked
}
function getWfnInnerRadioButton(wfnRadioButton) {
  return wfnRadioButton.shadowRoot?.querySelector("sdf-radio-button") ?? null
}
function isWfnRadioChecked(wfnRadioButton) {
  return getWfnInnerRadioButton(wfnRadioButton)?.getAttribute("aria-checked") === "true"
}
function hasCommittedAdpRadioSelection(rule) {
  let radioParent = rule.$radioParent;
  if (!radioParent || !isEnabledElement(radioParent) || "true" === radioParent.getAttribute("aria-invalid")) return false;
  let radios = rule.$radios;
  if (radios?.length)
    return radios.some(radio => radioParent.contains(radio)
      && isEnabledElement(radio)
      && radio.checked
      && radio.validity?.valid !== false
      && "true" !== radio.getAttribute("aria-invalid"));
  let wfnRadioButtons = Array.from(radioParent.querySelectorAll("wfn-radio-button"));
  return wfnRadioButtons.length
    ? wfnRadioButtons.some(wfnRadioButton => {
      let innerRadioButton = getWfnInnerRadioButton(wfnRadioButton);
      return isEnabledElement(wfnRadioButton)
        && isEnabledElement(innerRadioButton)
        && "true" !== wfnRadioButton.getAttribute("aria-invalid")
        && innerRadioButton?.getAttribute("aria-invalid") !== "true"
        && isWfnRadioChecked(wfnRadioButton)
    })
    : Array.from(radioParent.querySelectorAll("sdf-radio-button"))
      .some(sdfRadioButton => {
        let radioInput = sdfRadioButton.querySelector('input[type="radio"]');
        return isEnabledElement(sdfRadioButton)
          && "true" !== sdfRadioButton.getAttribute("aria-invalid")
          && (!radioInput
            || isEnabledElement(radioInput) && radioInput.validity.valid && "true" !== radioInput.getAttribute("aria-invalid"))
          && isRadioChecked(sdfRadioButton)
      })
}
async function fillWfnRadioButtons(wfnRadioButtons, answer) {
  let matchedRadio = (0, _choiceMatch.findExactChoice)(
      wfnRadioButtons.filter(isEnabledElement),
      answer,
      radioButton => radioButton.textContent,
      radioButton => radioButton.getAttribute("value")
    ),
    innerRadioButton = matchedRadio ? getWfnInnerRadioButton(matchedRadio) : null;
  return !!(matchedRadio && innerRadioButton && isEnabledElement(innerRadioButton))
    && (isWfnRadioChecked(matchedRadio) || innerRadioButton.click(),
      await (0, _delay.delay)(100),
      false !== matchedRadio.isConnected && isWfnRadioChecked(matchedRadio))
}
async function fillRadioGroupField(rule, answers) {
  let answer = answers?.[0];
  if (!answer) return false;
  let radioParent = rule.$radioParent || document,
    radios = rule.$radios;
  if (radios?.length) {
    let matchedRadio = (0, _choiceMatch.findExactChoice)(
      radios.filter(isEnabledElement),
      answer,
      radio => radio.closest("label")?.textContent,
      radio => radio.value
    );
    return !!(matchedRadio && isEnabledElement(matchedRadio) && radioParent.contains(matchedRadio))
      && (matchedRadio.checked || matchedRadio.click(),
        await (0, _delay.delay)(100),
        isEnabledElement(matchedRadio)
          && radioParent.contains(matchedRadio)
          && matchedRadio.checked
          && matchedRadio.validity?.valid !== false)
  }
  let wfnRadioButtons = Array.from(radioParent.querySelectorAll("wfn-radio-button"));
  if (wfnRadioButtons.length) return fillWfnRadioButtons(wfnRadioButtons, answer);
  let sdfRadioButtons = Array.from(radioParent.querySelectorAll("sdf-radio-button")),
    matchedSdfRadio = (0, _choiceMatch.findExactChoice)(
      sdfRadioButtons.filter(isEnabledElement),
      answer,
      sdfRadioButton => sdfRadioButton.getAttribute("label"),
      sdfRadioButton => sdfRadioButton.getAttribute("value")
    );
  if (!matchedSdfRadio || !isEnabledElement(matchedSdfRadio)) return false;
  let radioInput = matchedSdfRadio.querySelector('input[type="radio"]');
  return (!radioInput || !!isEnabledElement(radioInput))
    && (isRadioChecked(matchedSdfRadio) || matchedSdfRadio.click(),
      await (0, _delay.delay)(100),
      isEnabledElement(matchedSdfRadio)
        && radioParent.contains(matchedSdfRadio)
        && (!radioInput || isEnabledElement(radioInput))
        && isRadioChecked(matchedSdfRadio))
}
function getSdfSelectHost(element) {
  if ("sdf-select-simple" === element.tagName.toLowerCase()) return element;
  let closestSdfSelect = element.closest("sdf-select-simple");
  if (closestSdfSelect) return closestSdfSelect;
  let shadowHost = element.getRootNode?.()?.host;
  return shadowHost?.tagName.toLowerCase() === "sdf-select-simple" ? shadowHost : null
}
async function getSelectOptionsElement(element, shouldClose = true) {
  if ((0, _wfnDropdown.isAdpWfnDropdown)(element)) return (0, _wfnDropdown.getAdpWfnDropdownOptionElements)(element, shouldClose);
  let getOptionLabel = optionElement => (optionElement.getAttribute("aria-label")
      || optionElement.getAttribute("value")
      || optionElement.textContent?.trim()
      || "").trim(),
    sdfSelect = getSdfSelectHost(element);
  if (sdfSelect) {
    for (let attempt = 0; attempt < 4 && sdfSelect.isConnected; attempt++) {
      let sdfOptions = Array.from(sdfSelect.shadowRoot?.querySelectorAll("sdf-select-item, [role='option']") || [])
        .filter(sdfOption => !!getOptionLabel(sdfOption));
      if (sdfOptions.length) return sdfOptions;
      attempt < 3 && await (0, _delay.delay)(100)
    }
    return null
  }
  try {
    let searchRoot = sdfSelect?.shadowRoot || sdfSelect || document,
      hasOpened = false,
      simulateClick = async target => {
        if (target && target.isConnected)
          try {
            await (0, _delay.delay)(50);
            let mouseEventInit = { bubbles: true, cancelable: true, view: window, buttons: 1 };
            target.dispatchEvent(new MouseEvent("mousedown", mouseEventInit)),
              await (0, _delay.delay)(50),
              target.dispatchEvent(new MouseEvent("mouseup", mouseEventInit)),
              await (0, _delay.delay)(50),
              target.isConnected && (target.click(),
                target.dispatchEvent(new MouseEvent("click", mouseEventInit)))
          } catch (error) {}
      },
      vsidItem = element.closest(".vsid-item");
    if (vsidItem) {
      await simulateClick(vsidItem);
      let vsidSelectControl = vsidItem.querySelector(".MDFSelectBox__control");
      vsidSelectControl && await simulateClick(vsidSelectControl),
        hasOpened = true
    }
    if (!hasOpened) {
      let inputContainer = element.closest(".vdl-dropdown-list__input-container");
      if (inputContainer) {
        let picker = inputContainer.querySelector(".vdl-dropdown-list__picker");
        picker ? await simulateClick(picker) : await simulateClick(inputContainer),
          hasOpened = true
      }
    }
    if (!hasOpened) {
      let selectControl = element.closest(".MDFSelectBox__control");
      if (selectControl) {
        let dropdownIndicator = selectControl.querySelector(".MDFSelectBox__dropdown-indicator");
        dropdownIndicator ? await simulateClick(dropdownIndicator) : await simulateClick(selectControl),
          hasOpened = true
      }
    }
    hasOpened || await simulateClick(element);
    let ariaExpanded = element.getAttribute("aria-expanded"),
      waitCount = 0,
      hasAriaExpanded = element.hasAttribute("aria-expanded"),
      maxWaitCount = hasAriaExpanded ? 20 : 4;
    for (; "true" !== ariaExpanded && waitCount < maxWaitCount;)
      await (0, _delay.delay)(100),
        ariaExpanded = element.getAttribute("aria-expanded"),
        waitCount++;
    if ("false" === ariaExpanded || null === ariaExpanded) {
      let fallbackInputContainer = element.closest(".vdl-dropdown-list__input-container");
      if (fallbackInputContainer && fallbackInputContainer.isConnected) await simulateClick(fallbackInputContainer),
        await (0, _delay.delay)(500),
        ariaExpanded = element.getAttribute("aria-expanded");
      else {
        let fallbackSelectControl = element.closest(".MDFSelectBox__control") || element.parentElement?.closest(".MDFSelectBox__control");
        fallbackSelectControl
          && fallbackSelectControl.isConnected
          && (await simulateClick(fallbackSelectControl),
            await (0, _delay.delay)(500),
            ariaExpanded = element.getAttribute("aria-expanded"))
      }
    }
    let listboxId = element?.getAttribute("aria-controls");
    if (!listboxId) {
      let describedBy = element.getAttribute("aria-describedby");
      if (describedBy) {
        let instanceMatch = describedBy.match(/react-select-instance-(.*?)-placeholder/);
        if (instanceMatch && instanceMatch[1]) {
          let instanceId = instanceMatch[1],
            candidateListboxId = `react-select-instance-${instanceId}-listbox`;
          searchRoot.querySelector(`[id="${candidateListboxId}"]`) && (listboxId = candidateListboxId)
        }
      }
    }
    let optionElements = [];
    if (listboxId)
      optionElements = Array.from(searchRoot.querySelectorAll(`#${listboxId} .MDFSelectBox__option, #${listboxId} .vdl-list__option, #${listboxId} [role="option"]`));
    else if ("combobox" !== element.getAttribute("role") || !element.closest(".MDFSelectBox__control")) {
      let listboxes = Array.from(searchRoot.querySelectorAll(".MDFSelectBox__menu-list, [role='listbox']")),
        visibleListbox = listboxes.find(listbox => {
          let rect = listbox.getBoundingClientRect(),
            computedStyle = window.getComputedStyle(listbox),
            isVisible = rect.width > 0 && rect.height > 0 && "none" !== computedStyle.display && "hidden" !== computedStyle.visibility;
          return isVisible
        });
      visibleListbox
        && (optionElements = Array.from(visibleListbox.querySelectorAll(".MDFSelectBox__option, .vdl-list__option, [role='option']")))
    }
    let labeledOptions = optionElements.filter(labeledOption => !!getOptionLabel(labeledOption));
    if (0 === labeledOptions.length) return null;
    return labeledOptions
  } finally {
    shouldClose && await closeDropdown(element)
  }
}
async function closeDropdown(element) {
  try {
    if (!element || !element.isConnected) return;
    let sdfSelect = getSdfSelectHost(element),
      sdfTrigger = sdfSelect?.shadowRoot?.querySelector('[role="button"][aria-expanded], input[role="combobox"]');
    sdfTrigger && (element = sdfTrigger);
    let ariaExpanded = element.getAttribute("aria-expanded");
    if ("true" !== ariaExpanded) return;
    let escapeEvent = new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      keyCode: 27,
      bubbles: true,
      cancelable: true,
      view: window
    });
    element.dispatchEvent(escapeEvent),
      await (0, _delay.delay)(50);
    let ariaExpandedAfterEscape = element.getAttribute("aria-expanded");
    if ("true" === ariaExpandedAfterEscape)
      try {
        let focusOutEvent = new FocusEvent("focusout", { bubbles: true, cancelable: true, view: window });
        element.dispatchEvent(focusOutEvent),
          await (0, _delay.delay)(50)
      } catch (error) {}
  } catch (error) {}
}
