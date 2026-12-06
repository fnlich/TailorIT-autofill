var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "hasResumeSection", () => hasResumeSection),
  parcelHelpers.export(exports, "hasUploadedResume", () => hasUploadedResume),
  parcelHelpers.export(exports, "hasUploadedResumeQueryFlag", () => hasUploadedResumeQueryFlag),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "clearInputField", () => clearInputField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillSignatureCheckboxes", () => fillSignatureCheckboxes),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(
    exports,
    "resolveIcimsSchoolCompanionInput",
    () => resolveIcimsSchoolCompanionInput
  ),
  parcelHelpers.export(
    exports,
    "getSearchDropdownOptionItems",
    () => getSearchDropdownOptionItems
  ),
  parcelHelpers.export(exports, "fillSearchSelectField", () => fillSearchSelectField),
  parcelHelpers.export(exports, "fillOriginSelectField", () => fillOriginSelectField),
  parcelHelpers.export(exports, "autoSelectCertifyField", () => autoSelectCertifyField),
  parcelHelpers.export(exports, "clearSelectField", () => clearSelectField),
  parcelHelpers.export(exports, "clearDateFieldValue", () => clearDateFieldValue),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(
    exports,
    "getVisibleEducationSectionCount",
    () => getVisibleEducationSectionCount
  ),
  parcelHelpers.export(
    exports,
    "getVisibleEmploymentSectionCount",
    () => getVisibleEmploymentSectionCount
  ),
  parcelHelpers.export(exports, "syncEducationSections", () => syncEducationSections),
  parcelHelpers.export(exports, "syncEmploymentSections", () => syncEmploymentSections),
  parcelHelpers.export(
    exports,
    "getSelectedIcimsCountryText",
    () => getSelectedIcimsCountryText
  ),
  parcelHelpers.export(exports, "fillCountry", () => fillCountry);
var _constants = require("~constants"),
  _paragraphCheckbox = require("./paragraph-checkbox"),
  _checkboxLabel = require("~contents/methods/checkbox-label"),
  _signatureProgress = require("./signature-progress"),
  _optionText = require("./option-text"),
  _countryOption = require("./country-option"),
  _committedProgress = require("./committed-progress"),
  _portalLocation = require("./portal-location"),
  _choiceMatch = require("~contents/methods/choice-match"),
  _checkbox = require("~contents/crawler/utils/checkbox"),
  _input = require("~contents/crawler/utils/input"),
  _select = require("~contents/crawler/utils/select"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _answer2 = require("./answer"),
  _clientSearchWidget = require("./client-search-widget"),
  _rules = require("./rules"),
  _utils = require("./utils");
async function uploadResume(resumeUrl, onFieldFilled, onLabelFilled, onUploadStatus) {
  let navigationSignal;
  let reportStatus = status => {
    try {
      onUploadStatus?.(status)
    } catch {}
  };
  if (hasUploadedResume()) {
    let resumeButton = document.getElementById("PortalProfileFields.Resume_Button");
    resumeButton && null !== resumeButton.offsetParent && (resumeButton.click(), await (0, _delay.delay)(300))
  }
  let fileInput = (0, _xpath.getFirstOrderedNode)('//input[@type="file" and @id="PortalProfileFields.Resume_File"]');
  if (!fileInput) return reportStatus("failed"), false;
  let resumeDataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeUrl),
    resumeFiles = Array.from(resumeDataTransfer.files);
  if (!resumeFiles.length) return reportStatus("failed"), false;
  let ownerDocument = fileInput.ownerDocument,
    ownerWindow = ownerDocument.defaultView,
    ownerForm = fileInput.form,
    inputName = fileInput.name,
    pageUrl = ownerWindow?.location.href,
    isSameFileInput = () => fileInput.ownerDocument === ownerDocument
      && fileInput.form === ownerForm
      && fileInput.name === inputName
      && "file" === fileInput.type,
    hasSameFiles = expectedFiles => fileInput.files?.length === expectedFiles.length
      && Array.from(fileInput.files).every((file, index) => file === expectedFiles[index]),
    uploadedFiles = null,
    uploadedField = null,
    hasSeenResumeAbsent = !hasUploadedResume(),
    hasInputChanged = false,
    isNavigating = false,
    isNavigationPending = false,
    hasNavigationFailed = false,
    resolveNavigation = () => {},
    navigationPromise = new Promise(resolve => {
      resolveNavigation = resolve
    }),
    handleInputChange = changeEvent => {
      changeEvent.target === fileInput && isSameFileInput() && (hasInputChanged = true)
    },
    isUploadFormSubmission = () => {
      if (!hasInputChanged || !isSameFileInput() || !(hasSameFiles(resumeFiles) || uploadedFiles && hasSameFiles(uploadedFiles))) return false;
      try {
        let actionUrl = new URL(ownerForm?.action || "", pageUrl),
          currentUrl = new URL(pageUrl || ""),
          uploadResumeFlags = actionUrl.searchParams.getAll("uploadResume");
        return ownerForm?.method.toLowerCase() === "post"
          && actionUrl.origin === currentUrl.origin
          && actionUrl.pathname === currentUrl.pathname
          && uploadResumeFlags.length > 0
          && uploadResumeFlags.every(flag => "1" === flag)
      } catch {
        return false
      }
    },
    isUploadInvalid = () => !isSameFileInput() || !hasSameFiles(uploadedFiles || resumeFiles) || "true" === fileInput.getAttribute("aria-invalid"),
    isUploadCommitted = () => (hasUploadedResume() || (hasSeenResumeAbsent = true),
      hasSeenResumeAbsent
        && hasUploadedResume()
        && null !== uploadedFiles
        && !isUploadInvalid()
        && fileInput.isConnected
        && !fileInput.disabled
        && !fileInput.matches(":disabled")
        && "true" !== fileInput.getAttribute("aria-disabled")),
    handleBeforeUnload = unloadEvent => {
      true !== unloadEvent.isTrusted
        || !isUploadFormSubmission()
        || isUploadInvalid()
        || (isNavigationPending = true, reportStatus("navigation-pending"))
    },
    handlePageHide = pageHideEvent => {
      true === pageHideEvent.isTrusted
        && isUploadFormSubmission()
        && (isNavigating = true,
          reportStatus("navigating"),
          resolveNavigation(true))
    },
    handleNavigationAbort = () => {
      isNavigationPending
        && !isNavigating
        && isSameFileInput()
        && (hasNavigationFailed = true,
          isNavigationPending = false,
          reportStatus("failed"),
          resolveNavigation(false))
    },
    handleNavigateError = errorEvent => {
      true === errorEvent.isTrusted && handleNavigationAbort()
    },
    handleNavigate = event => {
      let navigateEvent = event;
      if (!(!navigateEvent.isTrusted || !isUploadFormSubmission() || isUploadInvalid())
        && navigateEvent.formData?.has(inputName)
        && navigateEvent.signal) {
        try {
          if (new URL(navigateEvent.destination?.url || "", pageUrl).href !== new URL(ownerForm?.action || "", pageUrl).href) return
        } catch {
          return
        }
        isNavigationPending = true,
          reportStatus("navigation-pending"),
          navigationSignal?.removeEventListener("abort", handleNavigationAbort),
          navigationSignal = navigateEvent.signal,
          navigationSignal.addEventListener("abort", handleNavigationAbort, { once: true }),
          navigationSignal.aborted && handleNavigationAbort()
      }
    },
    navigation = ownerWindow?.navigation;
  fileInput.addEventListener("change", handleInputChange, true),
    ownerWindow?.addEventListener("pagehide", handlePageHide),
    ownerWindow?.addEventListener("beforeunload", handleBeforeUnload),
    navigation?.addEventListener("navigateerror", handleNavigateError),
    navigation?.addEventListener("navigate", handleNavigate);
  try {
    if (await (0, _dom.uploadFiles)(
      fileInput,
      resumeDataTransfer,
      fieldInfo => {
        uploadedField = fieldInfo
      },
      () => {
        uploadedFiles = Array.from(fileInput.files || [])
      },
      "Resume/CV"
    ),
      !isNavigating && (!hasInputChanged || isUploadInvalid()))
      return reportStatus("failed"), false;
    if (isNavigating
      || isUploadCommitted()
      || await Promise.race([
        (0, _observer.waitForCondition)(
          () => isNavigating || hasNavigationFailed || isUploadCommitted() || isUploadInvalid(),
          { timeout: 1e4, interval: 200 }
        ),
        navigationPromise
      ]),
      !onUploadStatus
        || !isNavigationPending
        || isNavigating
        || hasNavigationFailed
        || isUploadInvalid()
        || await Promise.race([
          (0, _observer.waitForCondition)(
            () => isNavigating || hasNavigationFailed || isUploadInvalid(),
            { timeout: 15e3, interval: 200 }
          ),
          navigationPromise
        ]),
      isNavigating)
      return reportStatus("navigating"), true;
    if (hasNavigationFailed || isUploadInvalid()) return reportStatus("failed"), false;
    if (isNavigationPending) return reportStatus("navigation-pending"), false;
    if (isUploadCommitted()) return onFieldFilled(uploadedField || { label: "Resume/CV", required: true }),
      onLabelFilled("Resume/CV"),
      reportStatus("committed"),
      true;
    return reportStatus("failed"), false
  } finally {
    fileInput.removeEventListener("change", handleInputChange, true),
      ownerWindow?.removeEventListener("pagehide", handlePageHide),
      ownerWindow?.removeEventListener("beforeunload", handleBeforeUnload),
      navigation?.removeEventListener("navigateerror", handleNavigateError),
      navigation?.removeEventListener("navigate", handleNavigate),
      navigationSignal?.removeEventListener("abort", handleNavigationAbort)
  }
}
function hasResumeSection() {
  let resumeLabel = document.getElementById("label_PortalProfileFields.Resume_File");
  return null !== resumeLabel && null !== resumeLabel.offsetParent
}
function hasUploadedResume() {
  let deleteButtonSpan = document.getElementById("PortalProfileFields.Resume_DeleteButtonSpan");
  return null !== deleteButtonSpan
    && null !== deleteButtonSpan.offsetParent
    && !deleteButtonSpan.classList.contains("iCIMS_NoDisplay")
}
function hasUploadedResumeQueryFlag() {
  return window.location.href.includes("uploadResume=1") || window.location.href.includes("resumeSubmitted=1")
}
function normalizeDateToIso(dateText) {
  let dateParts;
  let trimmedText = dateText.trim(),
    monthPattern = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)",
    isoMatch = trimmedText.match(/^(\d{4})\s*([/.-])\s*(\d{1,2})\s*\2\s*(\d{1,2})$/),
    monthDelimitedMatch = trimmedText.match(RegExp(`^(${monthPattern})\\s*([/.-])\\s*(\\d{1,2})\\s*\\2\\s*(\\d{4})$`, "i")),
    monthDayYearMatch = trimmedText.match(RegExp(`^(${monthPattern})\\s+(\\d{1,2})(?:,\\s*|\\s+)(\\d{4})$`, "i")),
    dayMonthYearMatch = trimmedText.match(RegExp(`^(\\d{1,2})\\s+(${monthPattern})(?:,\\s*|\\s+)(\\d{4})$`, "i"));
  if (isoMatch) dateParts = [isoMatch[1], isoMatch[3], isoMatch[4]];
  else if (monthDelimitedMatch) dateParts = [monthDelimitedMatch[4], (0, _utils.getMonthNumber)(monthDelimitedMatch[1]), monthDelimitedMatch[3]];
  else if (monthDayYearMatch) dateParts = [monthDayYearMatch[3], (0, _utils.getMonthNumber)(monthDayYearMatch[1]), monthDayYearMatch[2]];
  else {
    if (!dayMonthYearMatch) return null;
    dateParts = [dayMonthYearMatch[3], (0, _utils.getMonthNumber)(dayMonthYearMatch[2]), dayMonthYearMatch[1]]
  }
  let[year, month, day] = dateParts;
  if (1 > Number(year) || 1 > Number(month) || Number(month) > 12 || 1 > Number(day)) return null;
  let date = new Date(0);
  return (date.setUTCFullYear(Number(year), Number(month) - 1, Number(day)),
    date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day))
    ? null
    : `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
}
async function fillInputTextField(input, value) {
  if (!input || !value || false === input.isConnected || input.disabled || input.matches?.(":disabled") || input.readOnly) return false;
  if (input.classList.contains("iCIMS_Forms_NumberField")) {
    let trimmedValue = value.trim();
    if (!/^-?\d+$/.test(trimmedValue) || -2147483648 > Number(trimmedValue) || Number(trimmedValue) > 2147483647) return false;
    value = trimmedValue
  }
  let maxLengthAttr = input.getAttribute?.("maxlength"),
    maxLength = null != maxLengthAttr && /^\d+$/.test(maxLengthAttr.trim()) ? Number(maxLengthAttr) : null;
  if (null !== maxLength && Number.isSafeInteger(maxLength) && value.length > maxLength) {
    let isoDate = normalizeDateToIso(value);
    if (!isoDate || isoDate.length > maxLength) return false;
    value = isoDate
  }
  isAddressStreetInput(input)
    ? await fillAddressStreetInput(input, value)
    : await (0, _input.fillDefaultInputField)(input, value),
    await (0, _delay.delay)(100);
  let currentInput = isAddressStreetInput(input) && input.id ? document.getElementById(input.id) : input;
  return !!currentInput
    && false !== currentInput.isConnected
    && !currentInput.disabled
    && !currentInput.matches?.(":disabled")
    && !currentInput.readOnly
    && currentInput.validity?.valid !== false
    && currentInput.value === value
}
async function clearInputField(input) {
  input && await (0, _input.fillDefaultInputField)(input, "")
}
function normalizeChoiceText(text) {
  return (0, _utils.normalizeIcimsWhitespace)(text).toLowerCase().replace(/[\u2019']/g, "'")
}
function humanizeChoiceValue(value) {
  return (0, _utils.normalizeIcimsWhitespace)(value).replace(/([a-z])([A-Z])/g, "$1 $2").replace(
    /[_-]+/g,
    " "
  )
}
function isAffirmativeAnswer(answer) {
  let normalizedAnswer = normalizeChoiceText(answer);
  return "true" === normalizedAnswer
    || "yes" === normalizedAnswer
    || "y" === normalizedAnswer
    || "1" === normalizedAnswer
    || "checked" === normalizedAnswer
}
function matchesChoiceInput(answer, choiceInput, fieldLabel, choiceType) {
  let normalizedAnswer = normalizeChoiceText(answer);
  if (!normalizedAnswer) return false;
  let choiceText = (0, _rules.readChoiceText)(choiceInput, choiceType),
    candidates = [choiceText, choiceInput.value, humanizeChoiceValue(choiceInput.value), choiceInput.id, fieldLabel];
  if ("radio" === choiceType) return (0, _utils.isExactIcimsChoiceMatch)(answer, candidates);
  for (let candidate of candidates.map(candidateText => normalizeChoiceText(candidateText)))
    if (candidate && (0, _choiceMatch.isExactChoiceMatch)(candidate, normalizedAnswer)) return true;
  return false
}
function matchesOptionText(optionText, answer) {
  return (0, _utils.isExactIcimsChoiceMatch)(answer, [optionText])
}
async function fillCheckboxField(rule, answers) {
  let checkboxes = (rule.$checkboxs ?? []).filter(checkboxNode => checkboxNode instanceof HTMLInputElement);
  if (0 === checkboxes.length) return false;
  if (checkboxes.length > 1) {
    let paragraphGroup = (0, _paragraphCheckbox.getIcimsParagraphCheckboxGroup)(checkboxes[0]),
      optionTexts = paragraphGroup
        && paragraphGroup.inputs.length === checkboxes.length
        && paragraphGroup.inputs.every((groupInput, inputIndex) => groupInput === checkboxes[inputIndex])
        ? paragraphGroup.options
        : rule.options;
    if (optionTexts?.length === checkboxes.length) {
      let checkTexts = [];
      for (let answer of answers) {
        let matchedOptions = optionTexts.map((text, index) => ({ text: text, index: index }))
          .filter(option => (0, _choiceMatch.isExactChoiceMatch)(option.text, answer));
        if (1 !== matchedOptions.length) return false;
        checkTexts.push((0, _checkboxLabel.getRadioCheckText)(checkboxes[matchedOptions[0].index]))
      }
      return (0, _dom.fillCheckBoxesField)(rule, checkTexts)
    }
    return (0, _dom.fillCheckBoxesField)(rule, answers)
  }
  let checkbox = checkboxes[0];
  if (!checkbox.isConnected || checkbox.matches(":disabled")) return false;
  let firstAnswer = Array.isArray(answers) ? answers[0] : answers;
  if (!firstAnswer) return false;
  let shouldCheck = isAffirmativeAnswer(String(firstAnswer))
    || matchesChoiceInput(String(firstAnswer), checkbox, rule.label, "checkbox");
  return !!shouldCheck
    && (await (0, _checkbox.fillCheckbox)(checkbox, true),
      await (0, _delay.delay)(100),
      checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.checked)
}
async function fillSignatureCheckboxes() {
  let queryAll = selectors => selectors.flatMap(selector => Array.from(document.querySelectorAll(selector))),
    signatureControls = (0, _signatureProgress.getIcimsSignatureControls)()
      .filter(control => null !== control.offsetParent && !control.disabled && !control.checked);
  for (let signatureControl of signatureControls)
    await (0, _checkbox.fillCheckbox)(signatureControl, true);
  let autoCheckCheckboxes = queryAll(['.iCIMS_TableRow input[type="checkbox"]', 'table.iCIMS_dependentGroupTable input[type="checkbox"]'])
    .filter(node => {
      let checkbox = node;
      if (null === checkbox.offsetParent || checkbox.disabled || checkbox.checked) return false;
      let labelText = (0, _utils.normalizeIcimsWhitespace)((0, _rules.readChoiceText)(checkbox, "checkbox"))
          .replace(
            /\s*\*\s*/g,
            " "
          )
          .replace(
            /[\u2019']/g,
            "'"
          )
          .trim(),
        lowerLabelText = labelText.toLowerCase();
      return (0, _answer2.ICIMS_AUTO_CHECK_CHECKBOX_LABELS).includes(labelText)
        || (0, _answer2.ICIMS_AUTO_CHECK_CHECKBOX_SIGNAL_GROUPS).some(signalGroup => signalGroup.every(signal => lowerLabelText.includes(signal)))
    });
  for (let autoCheckCheckbox of autoCheckCheckboxes)
    await (0, _checkbox.fillCheckbox)(autoCheckCheckbox, true);
  let agreementSelects = Array.from(document.querySelectorAll(".iCIMS_TableRow select"))
    .filter(selectNode => {
      let select = selectNode;
      if (null === select.offsetParent || select.disabled) return false;
      let optionTexts = Array
          .from(select.options)
          .map(option => (0, _utils.normalizeIcimsWhitespace)(option.text).toLowerCase())
          .filter(Boolean),
        selectableTexts = optionTexts.filter(optionText => "— make a selection —" !== optionText && "- make a selection -" !== optionText),
        hasAgreeOption = selectableTexts.some(selectableText => "i agree." === selectableText);
      if (!hasAgreeOption || 1 !== selectableTexts.length) return false;
      let tableRow = select.closest(".iCIMS_TableRow"),
        rowText = (0, _utils.normalizeIcimsWhitespace)(tableRow?.querySelector(".iCIMS_InfoField")?.textContent ?? tableRow?.textContent)
          .replace(
            /\s*\*\s*/g,
            " "
          )
          .replace(
            /[\u2019']/g,
            "'"
          )
          .toLowerCase(),
        hasAgreementTitle = (0, _answer2.ICIMS_AUTO_ACCEPT_AGREEMENT_TITLES).some(title => rowText.startsWith(title));
      return !!hasAgreementTitle
        && (0, _answer2.ICIMS_AUTO_ACCEPT_AGREEMENT_SIGNAL_GROUPS).some(agreementSignalGroup => agreementSignalGroup.every(agreementSignal => rowText.includes(agreementSignal)))
    });
  for (let agreementSelect of agreementSelects)
    fillOriginSelectField(agreementSelect, "I agree.")
}
async function fillRadioGroupField(rule, answers) {
  let firstAnswer = answers?.[0];
  if (!firstAnswer) return false;
  let radioParent = rule.$radioParent;
  if (!radioParent) return false;
  (radioParent.getBoundingClientRect().top < 0 || radioParent.getBoundingClientRect().bottom > window.innerHeight)
    && (radioParent.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100));
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    ruleInput = rule.$input;
  ruleInput instanceof HTMLInputElement
    && ruleInput.name
    && (radios = radios.filter(radioInput => radioInput.name === ruleInput.name));
  let answerText = String(firstAnswer), matchedRadio = null;
  for (let[index, radio]of radios.entries()) {
    if (radio.disabled) continue;
    let optionText = rule.options?.[index];
    if (matchesOptionText(optionText, answerText) || matchesChoiceInput(answerText, radio, rule.label, "radio")) {
      matchedRadio = radio;
      break
    }
  }
  return !matchedRadio && 1 === radios.length && isAffirmativeAnswer(answerText) && (matchedRadio = radios[0]),
    !!matchedRadio
      && (matchedRadio.checked
        || (matchedRadio.focus(),
          matchedRadio.click(),
          await (0, _delay.delay)(50),
          matchedRadio.blur()),
        matchedRadio.checked && radios.every(otherRadio => otherRadio === matchedRadio || !otherRadio.checked))
}
function isPhoneCountryCodeLabel(label) {
  return (0, _phoneCountryCode.PHONE_COUNTRY_CODE_ANSWER_LABELS).some(answerLabel => answerLabel.toLowerCase() === (0, _utils.normalizeIcimsWhitespace)(label).toLowerCase())
}
function findPhoneCountryOptionElement(optionElements, answer) {
  let parsedOptions = optionElements.filter(optionNode => "true" !== optionNode.getAttribute("aria-disabled") && !optionNode.classList.contains("result-unselectable"))
      .map(optionElement => {
        let parsedLabel = (0, _phoneCountryCode.parsePhoneCountryOptionLabel)(
            optionElement.getAttribute("title") || optionElement.textContent,
            optionElement
          ),
          optionValue = optionElement.getAttribute("dropdown-result") || optionElement.getAttribute("data-value") || "",
          country = (0, _phoneCountryCode.getCountryByIso2)(optionValue);
        return { ...parsedLabel, ...country ? { iso2: country.iso2 } : {} }
      }),
    matchedOptions = parsedOptions.filter(parsedOption => (0, _phoneCountryCode.findPhoneCountryOption)(
      answer,
      [parsedOption],
      { bareDialPolicy: "reject-shared" }
    ) === parsedOption);
  return 1 === matchedOptions.length ? matchedOptions[0].element ?? null : null
}
function getPhoneCountrySearchText(answer) {
  let parsedLabel = (0, _phoneCountryCode.parsePhoneCountryOptionLabel)(answer),
    countryName = parsedLabel.countryName,
    country = /^[a-z]{2,3}$/i.test(countryName)
      ? (0, _phoneCountryCode.getCountryByIso2)(countryName)
        || (0, _phoneCountryCode.getCountryByIso2)((0, _phoneCountryCode.resolveIso2FromCountryName)(countryName))
      : undefined;
  return country?.name || countryName || parsedLabel.dialCode || answer
}
function setSearchInputValue(input, value) {
  let isEditable = () => input.isConnected
    && !input.disabled
    && !input.readOnly
    && !input.matches(":disabled")
    && "true" !== input.getAttribute("aria-disabled");
  if (!isEditable()) return false;
  let valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  return !!valueSetter
    && (input.focus(),
      !!isEditable()
        && (valueSetter.call(input, value),
          input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
          !!isEditable()
            && (input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, cancelable: true, key: "Unidentified", keyCode: 0 })),
              isEditable() && input.value === value)))
}
function isSelectCommittedToIdentities(select, identities) {
  if (!select.isConnected || select.disabled || select.matches(":disabled")) return false;
  let selectedOptions = Array.from(select.selectedOptions);
  if (1 !== selectedOptions.length || !(0, _utils.normalizeIcimsWhitespace)(select.value)) return false;
  let selectedOption = selectedOptions[0];
  if (selectedOption.disabled || selectedOption.value !== select.value) return false;
  let matchesNativeOption = [selectedOption.text, selectedOption.title].some(optionText => identities.includes((0, _utils.normalizeIcimsWhitespace)(optionText).toLowerCase())),
    fakeSelected = document.getElementById(`${select.id}_fakeSelected_icimsDropdown`) || select.nextElementSibling,
    matchesFakeSelected = identities.includes((0, _utils.normalizeIcimsWhitespace)(fakeSelected?.textContent).toLowerCase());
  return matchesNativeOption && matchesFakeSelected
}
let SELECTION_WAIT_TIMEOUT = 500, SELECTION_POLL_INTERVAL = 25;
function isAddressStreetInput(field) {
  return field.tagName?.toLowerCase() === "input"
    && [field.id, field.name].some(identifier => identifier.includes("PersonProfileFields.AddressStreet1"))
}
function isAddressStreetSelect(field) {
  return field.tagName?.toLowerCase() === "select"
    && [field.id, field.name].some(identifier => identifier.includes("PersonProfileFields.AddressStreet1"))
}
async function chooseEnterManuallyOption(fieldId, openDropdown) {
  let manualOptionId = `result-selectable_${fieldId}_-2`;
  openDropdown();
  for (let attempt = 0; attempt < 20; attempt++) {
    await (0, _delay.delay)(200);
    let manualOption = document.getElementById(manualOptionId),
      optionText = (0, _utils.normalizeIcimsWhitespace)(manualOption?.getAttribute("title") || manualOption?.textContent);
    if (manualOption && /enter manually/i.test(optionText))
      return (0, _utils.triggerEvents)(manualOption, ["focus", "mousedown", "mouseup", "click"]),
        true
  }
  return false
}
async function fillManualAddressInput(inputId, value) {
  for (let attempt = 0; attempt < 20; attempt++) {
    await (0, _delay.delay)(100);
    let input = document.getElementById(inputId);
    if (input?.tagName?.toLowerCase() === "input" && !input.disabled) {
      await (0, _input.fillDefaultInputField)(input, value);
      let normalizedValue = (0, _utils.normalizeIcimsWhitespace)(value).toLowerCase(),
        stableSince = 0;
      return (0, _observer.waitForCondition)(
        () => {
          let currentInput = document.getElementById(inputId),
            hasValue = currentInput?.tagName?.toLowerCase() === "input"
              && (0, _utils.normalizeIcimsWhitespace)(currentInput.value).toLowerCase() === normalizedValue;
          return hasValue ? (0 === stableSince && (stableSince = Date.now()),
            Date.now() - stableSince >= 50) : (stableSince = 0, false)
        },
        { timeout: SELECTION_WAIT_TIMEOUT, interval: SELECTION_POLL_INTERVAL }
      )
    }
  }
  return false
}
async function fillAddressStreetInput(input, value) {
  if (!input.id) {
    await (0, _input.fillDefaultInputField)(input, value);
    return
  }
  let didChooseManual = await chooseEnterManuallyOption(input.id, () => {
    input.focus(),
      (0, _utils.triggerEvents)(input, ["mousedown", "mouseup", "click"])
  });
  if (!didChooseManual) {
    await (0, _input.fillDefaultInputField)(input, value);
    return
  }
  let isFilled = await fillManualAddressInput(input.id, value);
  isFilled || await (0, _input.fillDefaultInputField)(input, value)
}
async function fillAddressStreetSelect(select, value) {
  if (!select.id) return false;
  let dropdownTrigger = document.getElementById(`${select.id}_icimsDropdown`) ?? select.nextElementSibling;
  if (!dropdownTrigger) return false;
  let didChooseManual = await chooseEnterManuallyOption(select.id, () => {
    select.focus(),
      (0, _utils.triggerEvents)(dropdownTrigger, ["mousedown", "mouseup", "click"])
  });
  return !!didChooseManual && fillManualAddressInput(select.id, value)
}
function resolveIcimsSchoolCompanionInput(select) {
  let tableRow = select.closest(".iCIMS_TableRow[data-collection][data-index]");
  if (!tableRow) return null;
  let collection = tableRow.getAttribute("data-collection"),
    rowIndex = tableRow.getAttribute("data-index");
  if (!collection || !rowIndex) return null;
  let siblingRows = document.querySelectorAll(`.iCIMS_TableRow[data-collection="${collection}"][data-index="${rowIndex}"]`),
    companionInputs = new Set;
  for (let row of siblingRows) {
    if (!(row instanceof HTMLElement) || row === tableRow) continue;
    let infoField = row.querySelector(".iCIMS_InfoField"),
      labelText = (0, _utils.normalizeIcimsWhitespace)(infoField?.textContent).toLowerCase(),
      isOtherSchoolLabel = labelText.includes("other") && (labelText.includes("school") || labelText.includes("institution"));
    for (let textInput of row.querySelectorAll('input[type="text"]')) {
      if (!textInput.isConnected || !(0, _utils.isVisibleIcimsElement)(textInput)) continue;
      let inputIdentifier = `${textInput.name}${textInput.id}`.toLowerCase();
      (inputIdentifier.includes("otherschool") || isOtherSchoolLabel) && companionInputs.add(textInput)
    }
  }
  return 1 === companionInputs.size ? companionInputs.values().next().value ?? null : null
}
let SEARCH_SELECT_FALLBACK_RULES = [
  {
    match: label => /^please select the university\b/i.test(label)
      && /if your university is not listed,?\s*please select\s*[\u201c"']other[\u201d"']/i.test(label),
    fallbackValue: "Other",
    resolveCompanionInput: resolveIcimsSchoolCompanionInput,
    allowWithoutCompanion: true
  },
  {
    match: label => /school|university|college|institution/i.test(label)
      && !/major|field of study|degree|graduat|date|program|country|state|city/i.test(label),
    fallbackValue: "Other",
    resolveCompanionInput: resolveIcimsSchoolCompanionInput
  }
];
function findSearchSelectFallbackRule(label) {
  return SEARCH_SELECT_FALLBACK_RULES.find(fallbackRule => fallbackRule.match(label))
}
let getSearchDropdownOptionItems = _clientSearchWidget.getIcimsSearchDropdownOptionItems;
function isSelectShowingIdentities(select, identities) {
  let normalizedIdentities = identities.map(identity => (0, _utils.normalizeIcimsWhitespace)(identity).toLowerCase())
    .filter(Boolean);
  if (0 === normalizedIdentities.length) return false;
  let selectedOptions = Array.from(select.selectedOptions ?? []);
  if (0 === selectedOptions.length) {
    let selectedOption = select.options?.[select.selectedIndex];
    selectedOption && selectedOptions.push(selectedOption)
  }
  let fakeSelected = select.id ? document.getElementById(`${select.id}_fakeSelected_icimsDropdown`) : null,
    nextSibling = select.nextElementSibling,
    displayElements = [fakeSelected, nextSibling].filter(element => !!element),
    selectedValueElements = displayElements.flatMap(displayElement => Array.from(displayElement.querySelectorAll(':scope > [data-value], [data-selected-value], [aria-selected="true"][data-value]'))),
    selectedIdentities = [
      ...selectedOptions.flatMap(option => [option.text, option.title, option.value].map(text => (0, _utils.normalizeIcimsWhitespace)(text).toLowerCase())
        .filter(Boolean)),
      ...selectedValueElements.flatMap(_clientSearchWidget.getIcimsSearchSelectIdentities),
      ...displayElements.map(displayNode => (0, _utils.normalizeIcimsWhitespace)(displayNode.textContent).toLowerCase())
        .filter(Boolean)
    ];
  return normalizedIdentities.some(normalizedIdentity => selectedIdentities.includes(normalizedIdentity))
}
function waitForSelectIdentities(select, identities) {
  return (0, _observer.waitForCondition)(
    () => isSelectShowingIdentities(select, identities),
    { timeout: SELECTION_WAIT_TIMEOUT, interval: SELECTION_POLL_INTERVAL }
  )
}
function findDuplicateStateOption(optionItems, answer, select) {
  if (!select?.id.endsWith("PersonProfileFields.AddressState")
    || "1" !== select.getAttribute("icimsdropdown-enabled")
    || "1" !== select.getAttribute("icimsdropdown-search"))
    return null;
  let countrySelect = select.ownerDocument.getElementById(select.id.replace(/AddressState$/, "AddressCountry"));
  if (countrySelect?.tagName !== "SELECT"
    || countrySelect.disabled
    || !Array.from(countrySelect.selectedOptions)
      .some(option => (0, _choiceMatch.isExactChoiceMatch)(option.text, "United States"))
    || !Object.values(_constants.STATE_MAP)
      .some(stateName => (0, _choiceMatch.isExactChoiceMatch)(stateName, answer)))
    return null;
  let matchedItems = optionItems.filter(item => (0, _utils.isVisibleIcimsElement)(item)
    && "true" !== item.getAttribute("aria-disabled")
    && !item.classList.contains("result-unselectable")
    && (0, _choiceMatch.isExactChoiceMatch)(item.textContent, answer));
  return matchedItems.length > 1 ? matchedItems[0] : null
}
async function searchAndPickOption(dropdownContext, answer, isPhoneCountryCode = false, useNativeSetter = false, select) {
  if (isPhoneCountryCode || useNativeSetter) {
    let searchText = isPhoneCountryCode ? getPhoneCountrySearchText(answer) : answer;
    if (!setSearchInputValue(dropdownContext.$input, searchText)) return null
  } else await (0, _input.fillDefaultInputField)(dropdownContext.$input, answer);
  await (0, _delay.delay)(500),
    dropdownContext.$input.classList.contains("dropdown-invisible")
      && console.info(`[IcimsSelectDebug] ${JSON.stringify({
        stage: "hidden-search-input",
        optionCount: getSearchDropdownOptionItems(dropdownContext.$container).length,
        noResults: (0, _clientSearchWidget.hasIcimsSearchDropdownNoResults)(dropdownContext.$container)
      })}`);
  let attempts = 0, loadingChecks = 0;
  for (; attempts < 15 && !(0, _clientSearchWidget.hasIcimsSearchDropdownNoResults)(dropdownContext.$container);) {
    let loadingIndicator = (0, _clientSearchWidget.getIcimsSearchDropdownLoading)(dropdownContext.$container);
    if (loadingIndicator && !loadingIndicator.classList.contains("hide")) {
      if (++loadingChecks > 30) return null;
      await (0, _delay.delay)(100), attempts = 1;
      continue
    }
    let optionItems = getSearchDropdownOptionItems(dropdownContext.$container),
      matchedOption = isPhoneCountryCode
        ? findPhoneCountryOptionElement(optionItems.filter(_utils.isVisibleIcimsElement), answer)
        : (0, _select.findMatchOption)(optionItems, answer) ?? findDuplicateStateOption(optionItems, answer, select);
    if (matchedOption) {
      let identities = (0, _clientSearchWidget.getIcimsSearchSelectIdentities)(matchedOption);
      if (0 === identities.length) return null;
      return (0, _utils.triggerEvents)(matchedOption, ["focus", "click"]),
        { identities: identities }
    }
    await (0, _delay.delay)(100), attempts += 1
  }
  return null
}
function waitForDropdownReady(dropdownContext) {
  return (0, _observer.waitForCondition)(
    () => dropdownContext.$trigger.isConnected
      && dropdownContext.$container.isConnected
      && dropdownContext.$input.isConnected
      && !dropdownContext.$input.disabled
      && !dropdownContext.$input.readOnly
      && "true" === dropdownContext.$trigger.getAttribute("aria-expanded")
      && (0, _utils.isVisibleIcimsElement)(dropdownContext.$container)
      && (0, _utils.isVisibleIcimsElement)(dropdownContext.$input),
    { timeout: SELECTION_WAIT_TIMEOUT, interval: SELECTION_POLL_INTERVAL }
  )
}
async function fillEmailPhoneCountryWidget(select, answer, answerCount) {
  let widget = (0, _rules.getIcimsEmailPhoneCountryWidget)(select);
  if (!widget) return null;
  if (1 !== answerCount
    || !select.isConnected
    || widget.input.disabled
    || widget.input.readOnly
    || widget.input.matches(":disabled")
    || "true" === widget.trigger.getAttribute("aria-disabled")
    || !(0, _utils.isVisibleIcimsElement)(widget.trigger))
    return false;
  let optionElement = findPhoneCountryOptionElement(widget.options, answer);
  if (!optionElement) return false;
  let optionValue = optionElement.getAttribute("dropdown-result"),
    optionText = (0, _utils.normalizeIcimsWhitespace)(optionElement.textContent);
  if ("true" !== widget.trigger.getAttribute("aria-expanded") || !(0, _utils.isVisibleIcimsElement)(widget.container)) {
    let openResult = await (0, _clientSearchWidget.openIcimsSearchDropdown)(select);
    if ("unavailable" === openResult.status || openResult.context.$container !== widget.container) return false
  }
  let isReady = await waitForDropdownReady({
    $trigger: widget.trigger,
    $container: widget.container,
    $input: widget.searchInput
  });
  if (!isReady
    || !setSearchInputValue(
      widget.searchInput,
      (0, _phoneCountryCode.parsePhoneCountryOptionLabel)(optionText).countryName
    )) return false;
  let refreshedWidget = (0, _rules.getIcimsEmailPhoneCountryWidget)(select);
  if (!refreshedWidget || refreshedWidget.container !== widget.container) return false;
  let matchingOptions = refreshedWidget.options.filter(option => option.getAttribute("dropdown-result") === optionValue
    && (0, _utils.normalizeIcimsWhitespace)(option.textContent) === optionText
    && (0, _utils.isVisibleIcimsElement)(option));
  return 1 === matchingOptions.length
    && ((0, _utils.triggerEvents)(matchingOptions[0], ["focus", "mousedown", "mouseup"]),
      matchingOptions[0].click(),
      (0, _observer.waitForCondition)(
        () => widget.input.isConnected
          && widget.trigger.isConnected
          && !widget.input.disabled
          && !widget.input.readOnly
          && !widget.input.matches(":disabled")
          && widget.input.value === optionValue
          && (0, _utils.normalizeIcimsWhitespace)(widget.trigger.textContent) === optionText,
        { timeout: SELECTION_WAIT_TIMEOUT, interval: SELECTION_POLL_INTERVAL }
      ))
}
async function fillSearchSelectField(select, answer, label) {
  if (!select) return false;
  let answers = Array.isArray(answer) ? answer : [answer];
  if (0 === answers.length || !answers[0]) return false;
  let firstAnswer = String(answers[0]);
  "0" === select.getAttribute("icimsdropdown-search")
    && console.info(`[IcimsSelectDebug] ${JSON.stringify({
      stage: "static-widget-start",
      nativeOptionCount: select.options.length,
      requestedValueCount: answers.length
    })}`);
  let phoneWidgetResult = await fillEmailPhoneCountryWidget(select, firstAnswer, answers.length);
  if (null !== phoneWidgetResult) return phoneWidgetResult;
  let isPhoneCountryCode = isPhoneCountryCodeLabel(label);
  if (isPhoneCountryCode && 1 !== answers.length) return false;
  if (isAddressStreetSelect(select) && await fillAddressStreetSelect(select, firstAnswer)) return 1 === answers.length;
  if ("1" === select.getAttribute("icimsdropdown-enabled") && "0" === select.getAttribute("icimsdropdown-search"))
    return 1 === answers.length && fillStaticDropdownWidget(select, firstAnswer);
  let isNativelyFilled = !isPhoneCountryCode && await fillNativeSelectOption(select, firstAnswer);
  if (isNativelyFilled && !isSelectShowingIdentities(select, [firstAnswer])) return false;
  if (isNativelyFilled && 1 === answers.length) return true;
  let trigger = isPhoneCountryCode ? (0, _clientSearchWidget.getIcimsSearchDropdownTrigger)(select) : null,
    container = trigger ? (0, _clientSearchWidget.getIcimsSearchDropdownContainer)(trigger) : null,
    searchInput = container?.querySelector("input.dropdown-search"),
    openContext = trigger
      && container
      && searchInput
      && "true" === trigger.getAttribute("aria-expanded")
      && (0, _utils.isVisibleIcimsElement)(container)
      ? { $trigger: trigger, $container: container, $input: searchInput }
      : null,
    openResult = openContext
      ? { status: "opened", context: openContext }
      : await (0, _clientSearchWidget.openIcimsSearchDropdown)(select);
  if ("unavailable" === openResult.status) return false;
  let dropdownContext = openResult.context;
  if (isPhoneCountryCode && !await waitForDropdownReady(dropdownContext)) return false;
  let isSearchableDropdown = select.getAttribute?.("icimsdropdown-enabled") === "1"
      && select.getAttribute?.("icimsdropdown-search") === "1"
      && dropdownContext.$input.matches?.("input.dropdown-search") === true,
    startIndex = isNativelyFilled ? 1 : 0,
    committedIdentities = isNativelyFilled ? [[firstAnswer]] : [];
  for (let i = startIndex; i < answers.length; i++) {
    let answerText = String(answers[i]),
      pickResult = await searchAndPickOption(
        dropdownContext,
        answerText,
        isPhoneCountryCode,
        isSearchableDropdown,
        select
      );
    if (!pickResult) {
      if (i > 0 || answers.length > 1 || !label) return false;
      let fallbackRule = findSearchSelectFallbackRule(label);
      if (!fallbackRule) return false;
      let fallbackResult = await searchAndPickOption(dropdownContext, fallbackRule.fallbackValue, false, isSearchableDropdown);
      if (!fallbackResult || !await waitForSelectIdentities(select, fallbackResult.identities)) return false;
      let companionInput = fallbackRule.resolveCompanionInput(select);
      if (!companionInput) return true === fallbackRule.allowWithoutCompanion;
      return await (0, _input.fillDefaultInputField)(companionInput, firstAnswer),
        companionInput.value === firstAnswer
    }
    if (!await waitForSelectIdentities(select, pickResult.identities)
      || isPhoneCountryCode
        && !await (0, _observer.waitForCondition)(
          () => isSelectCommittedToIdentities(select, pickResult.identities),
          { timeout: SELECTION_WAIT_TIMEOUT, interval: SELECTION_POLL_INTERVAL }
        )
      || (committedIdentities.push(pickResult.identities),
        !committedIdentities.every(identities => isSelectShowingIdentities(select, identities))))
      return false
  }
  return committedIdentities.every(identityGroup => isSelectShowingIdentities(select, identityGroup))
}
function selectNativeOption(select, optionText, {
  includeTitle: includeTitle = false,
  includeValue: includeValue = false,
  caseInsensitive: caseInsensitive = false
} = {}) {
  if (!select || false === select.isConnected || select.disabled || select.matches?.(":disabled")) return false;
  let options = select.options;
  if (!options) return false;
  let targetText = optionText.trim();
  if (!targetText) return false;
  let matchedOptions = Array.from(options)
    .filter(option => {
      if (option.disabled || option.parentElement?.matches?.("optgroup:disabled")) return false;
      let candidates = [option.text?.trim()];
      return includeTitle && candidates.push(option.title?.trim()),
        includeValue && candidates.push(option.value?.trim()),
        candidates.some(candidate => candidate && (caseInsensitive ? candidate.toLowerCase() === targetText.toLowerCase() : candidate === targetText))
    });
  if (!matchedOptions.length
    || matchedOptions.length > 1
      && (select.multiple
        || matchedOptions.some(matchedOption => matchedOption.value !== matchedOptions[0].value || matchedOption.text.trim() !== matchedOptions[0].text.trim())))
    return false;
  let targetOption = matchedOptions[0];
  return targetOption.selected = true,
    select.dispatchEvent(new Event("input", { bubbles: true })),
    select.dispatchEvent(new Event("change", { bubbles: true })),
    false !== select.isConnected
      && !select.disabled
      && !select.matches?.(":disabled")
      && select.validity?.valid !== false
      && Array.from(select.options).includes(targetOption)
      && targetOption.selected
      && !targetOption.disabled
      && !targetOption.parentElement?.matches?.("optgroup:disabled")
}
function fillOriginSelectField(select, value) {
  return selectNativeOption(
    select,
    (0, _portalLocation.normalizeIcimsStateOption)(select, value),
    { includeTitle: true, includeValue: true }
  )
}
function autoSelectCertifyField() {
  let certifySelect = document.querySelector('form.iCIMS_FormMainStyle select#icims_f_Certify[name="icims_f_Certify"]');
  if (!certifySelect || certifySelect.disabled || !(0, _utils.isVisibleIcimsElement)(certifySelect)) return null;
  let label = (0, _utils.normalizeIcimsWhitespace)(certifySelect.getAttribute("aria-label") || certifySelect.getAttribute("data-label"))
    .toLowerCase();
  if ("certify" !== label) return null;
  let selectedText = (0, _utils.normalizeIcimsWhitespace)(certifySelect.selectedOptions?.[0]?.text),
    hasSelection = !!certifySelect.value && "0" !== certifySelect.value && !/make a selection/i.test(selectedText),
    isFilled = !!hasSelection || fillOriginSelectField(certifySelect, "Yes");
  return {
    label: "Certify",
    required: "true" === certifySelect.getAttribute("aria-required") || "true" === certifySelect.getAttribute("i_required"),
    options: ["Yes"],
    type: "select",
    filled: isFilled
  }
}
function clearSelectField(select, skipPerformActions = false) {
  if (skipPerformActions && /\bperformActions\s*\(/.test(select.getAttribute("onchange") ?? "")) return;
  let options = select.options;
  if (!options || 0 === options.length) return;
  if ("1" === select.getAttribute("icimsdropdown-enabled") && select.id) {
    let dropdownTrigger = document.getElementById(`${select.id}_icimsDropdown`),
      placeholderResult = document.getElementById(`${select.id}_dropdown-results`)
          ?.querySelector('li.dropdown-result[dropdown-index="-1"]')
        ?? null;
    if (dropdownTrigger && placeholderResult) {
      dropdownTrigger.click(), placeholderResult.click();
      return
    }
  }
  if (select.multiple) {
    Array.from(options).forEach(option => {
      option.selected = false
    }),
      select.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }));
    return
  }
  let placeholderIndex = Array.from(options)
      .findIndex(candidateOption => {
        let optionText = candidateOption.text?.trim() ?? "";
        return "0" === candidateOption.value || /make a selection/i.test(optionText)
      }),
    targetIndex = placeholderIndex >= 0 ? placeholderIndex : 0;
  select.selectedIndex = targetIndex,
    select.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }))
}
async function fillNativeSelectOption(select, value) {
  let focusEvent = new FocusEvent("focus", { bubbles: true, cancelable: true, view: window });
  select.dispatchEvent(focusEvent), select.focus();
  let isSelected = selectNativeOption(select, String(value), { caseInsensitive: true });
  return isSelected ? (select.blur(), true) : (select.blur(), false)
}
async function clearDateFieldValue(dateField) {
  if (!dateField) return;
  let dateControls = (0, _utils.getIcimsDateControls)(dateField);
  if (dateControls) {
    for (let select of [dateControls.monthSelect, dateControls.daySelect])
      select && clearSelectField(select);
    await clearInputField(dateControls.yearInput)
  }
}
async function fillDateField(dateField, dateValue) {
  if (!dateField || false === dateField.isConnected || !dateValue) return false;
  let normalizedDate = dateValue.trim().replace(/[/.]/g, "-"),
    isoDate = normalizedDate,
    monthNameMatch = dateValue.trim().replace(/,\s*/g, " ").toLowerCase().match(/^([a-z]+)(?:\s+(\d{1,2}))?\s+(\d{4})$/);
  if (monthNameMatch) {
    let monthNumber = (0, _utils.getMonthNumber)(monthNameMatch[1]);
    monthNumber
      && (isoDate = `${monthNameMatch[3]}-${monthNumber}${monthNameMatch[2] ? `-${monthNameMatch[2].padStart(2, "0")}` : ""}`)
  } else {
    let monthYearMatch = normalizedDate.match(/^(\d{1,2})-(\d{4})$/);
    monthYearMatch && (isoDate = `${monthYearMatch[2]}-${monthYearMatch[1].padStart(2, "0")}`)
  }
  if (!/^\d{4}(?:-\d{1,2}(?:-\d{1,2})?)?$/.test(isoDate)) return false;
  let{ year: year, month: month, day: day } = (0, _answer.parseDateParts)(isoDate),
    yearValue = /^\d{4}$/.test(normalizedDate) ? normalizedDate : year,
    dayValue = !day && yearValue && month ? "1" : day;
  if (!yearValue && !month && !dayValue) return false;
  if (month) {
    let monthIndex = (0, _utils.getMonthNumber)(month);
    if (!/^\d{4}$/.test(yearValue) || !/^\d{1,2}$/.test(dayValue || "")) return false;
    let date = new Date(0);
    if (date.setUTCFullYear(Number(yearValue), Number(monthIndex) - 1, Number(dayValue)),
      date.getUTCFullYear() !== Number(yearValue)
        || date.getUTCMonth() !== Number(monthIndex) - 1
        || date.getUTCDate() !== Number(dayValue))
      return false
  } else if (!/^\d{4}$/.test(normalizedDate)) return false;
  let dateControls = (0, _utils.getIcimsDateControls)(dateField);
  if (!dateControls) return false;
  let{ monthSelect: monthSelect, daySelect: daySelect, yearInput: yearInput } = dateControls;
  if ([monthSelect, daySelect, yearInput].some(control => control
      && (false === control.isConnected
        || control.disabled
        || control.matches?.(':disabled, [aria-disabled="true"]')
        || "readOnly" in control && control.readOnly))
    || monthSelect && !month
    || daySelect && !dayValue
    || !yearValue)
    return false;
  let filledControls = [];
  for (let[select, partValue]of [[monthSelect, month], [daySelect, dayValue]])
    if (select) {
      if (!partValue
        || false === select.isConnected
        || select.disabled
        || select.matches?.(":disabled")
        || !fillOriginSelectField(select, partValue)) return false;
      filledControls.push({ input: select, value: select.value }),
        await (0, _delay.delay)(100)
    }
  if (yearInput) {
    if (!yearValue
      || false === yearInput.isConnected
      || yearInput.disabled
      || yearInput.matches?.(":disabled")
      || yearInput.readOnly) return false;
    await fillInputTextField(yearInput, yearValue),
      filledControls.push({ input: yearInput, value: yearValue })
  }
  return await (0, _delay.delay)(100),
    filledControls.length > 0
      && filledControls.every(({ input: input, value: value }) => false !== input.isConnected
        && !input.disabled
        && !input.matches?.(":disabled")
        && (!("readOnly" in input) || !input.readOnly)
        && input.validity?.valid !== false
        && input.value === value
        && "" !== value)
}
function getVisibleEducationSnapshots() {
  return (0, _rules.getEducationSectionSnapshots)().filter(_utils.isVisibleIcimsElement)
}
function getVisibleEmploymentSnapshots() {
  return (0, _rules.getExperienceSectionSnapshots)().filter(_utils.isVisibleIcimsElement)
}
function findLastVisibleNode(container, xpath) {
  return (0, _xpath.getOrderedNodes)(xpath, container).reverse().find(_utils.isVisibleIcimsElement) ?? null
}
function hasVisibleButton(container, xpath) {
  let button = findLastVisibleNode(container, xpath);
  return !!button && null !== button.offsetParent
}
let EDUCATION_SECTION_CONFIG = {
    getContainer: _rules.getEducationSectionContainer,
    getSnapshots: getVisibleEducationSnapshots,
    addButtonXpath: _rules.EDUCATION_ADD_BUTTON_XPATH,
    removeButtonXpath: _rules.EDUCATION_REMOVE_BUTTON_XPATH
  },
  EMPLOYMENT_SECTION_CONFIG = {
    getContainer: _rules.getEmploymentSectionContainer,
    getSnapshots: getVisibleEmploymentSnapshots,
    addButtonXpath: _rules.EMPLOYMENT_ADD_BUTTON_XPATH,
    removeButtonXpath: _rules.EMPLOYMENT_REMOVE_BUTTON_XPATH
  };
async function addSections(config, targetCount) {
  if (targetCount <= 0) return;
  let container = config.getContainer();
  if (container)
    for (; config.getSnapshots().length < targetCount;) {
      let addButton = findLastVisibleNode(container, config.addButtonXpath);
      if (!addButton) break;
      let previousCount = config.getSnapshots().length;
      if (addButton.click(),
        await (0, _observer.waitForCondition)(
          () => config.getSnapshots().length > previousCount,
          { timeout: 5e3, interval: 100 }
        ),
        config.getSnapshots().length <= previousCount)
        break
    }
}
async function removeSections(config, targetCount) {
  if (targetCount < 0) return;
  let container = config.getContainer();
  if (!container) return;
  let snapshots = config.getSnapshots();
  for (; snapshots.length > targetCount;) {
    let removeButton = findLastVisibleNode(container, config.removeButtonXpath);
    if (!removeButton || null === removeButton.offsetParent) break;
    let previousCount = snapshots.length;
    if (removeButton.click(),
      await (0, _observer.waitForCondition)(
        () => config.getSnapshots().length < previousCount,
        { timeout: 5e3, interval: 100 }
      ),
      await (0, _delay.delay)(300),
      (snapshots = config.getSnapshots()).length >= previousCount)
      break
  }
}
async function syncSections(config, targetCount) {
  let container = config.getContainer();
  if (!container) return 0;
  let canEditSections = hasVisibleButton(container, config.addButtonXpath) || hasVisibleButton(container, config.removeButtonXpath);
  return canEditSections
    && (await removeSections(config, targetCount),
      await addSections(config, targetCount),
      await (0, _observer.waitForCondition)(
        () => config.getSnapshots().length === targetCount,
        { timeout: 3e3, interval: 100 }
      )),
    config.getSnapshots().length
}
function getVisibleEducationSectionCount() {
  return getVisibleEducationSnapshots().length
}
function getVisibleEmploymentSectionCount() {
  return getVisibleEmploymentSnapshots().length
}
let syncEducationSections = targetCount => syncSections(EDUCATION_SECTION_CONFIG, targetCount),
  syncEmploymentSections = targetCount => syncSections(EMPLOYMENT_SECTION_CONFIG, targetCount);
function logCountryDebug(stage, details) {
  console.info(`[IcimsCountryDebug] ${stage} ${JSON.stringify(details)}`)
}
function getSelectedIcimsCountryText(preferredSelect) {
  let countrySelect = preferredSelect ?? (0, _xpath.getFirstOrderedNode)('//select[@data-label="Country"]');
  return countrySelect
    ? (0, _utils.normalizeIcimsWhitespace)(document.getElementById(`${countrySelect.id}_fakeSelected_icimsDropdown`)?.textContent)
      || (0, _utils.normalizeIcimsWhitespace)(countrySelect.selectedOptions?.[0]?.text)
    : ""
}
function isSearchableIcimsDropdown(select) {
  return "1" === select.getAttribute("icimsdropdown-enabled") && "1" === select.getAttribute("icimsdropdown-search")
}
function findDropdownResultByText(listbox, text) {
  return listbox
    ? Array.from(listbox.querySelectorAll("li.dropdown-result"))
        .find(result => {
          let resultText = (0, _optionText.normalizeIcimsOptionText)(result.getAttribute("title") || result.textContent);
          return resultText === (0, _optionText.normalizeIcimsOptionText)(text)
        })
      ?? null
    : null
}
async function fillStaticDropdownWidget(select, answer) {
  let dropdownTrigger = document.getElementById(`${select.id}_icimsDropdown`),
    getListbox = () => document.getElementById(`${select.id}_dropdown-results`),
    logResult = (reason, filled = false) => console.info(`[IcimsSelectDebug] ${JSON.stringify({ stage: "static-widget-result", reason: reason, filled: filled })}`);
  if (!dropdownTrigger || !answer.trim()) return logResult("control-or-answer-missing"), false;
  let listbox = getListbox(),
    realResults = Array.from(listbox?.querySelectorAll("li.dropdown-result") ?? [])
      .filter(result => !(0, _utils.isIcimsPlaceholderSelectOptionText)(result.textContent)
        && "no results" !== (0, _utils.normalizeIcimsWhitespace)(result.textContent).toLowerCase());
  if (realResults.length && !findDropdownResultByText(listbox, answer)) return logResult("exact-option-missing"), false;
  (0, _utils.triggerEvents)(dropdownTrigger, ["mousedown", "mouseup", "click"]);
  let hasOption = await (0, _observer.waitForCondition)(
      () => !!findDropdownResultByText(getListbox(), answer),
      { timeout: 1500, interval: SELECTION_POLL_INTERVAL }
    ),
    targetResult = hasOption ? findDropdownResultByText(getListbox(), answer) : null;
  if (!targetResult) return logResult("exact-option-missing-after-open"), false;
  (0, _utils.triggerEvents)(targetResult, ["focus", "click"]);
  let isCommitted = await (0, _observer.waitForCondition)(
    () => Array.from(select.selectedOptions ?? [])
      .some(option => !!option.value
        && !(0, _utils.isIcimsPlaceholderSelectOptionText)(option.text)
        && [option.text, option.title].some(text => (0, _optionText.normalizeIcimsOptionText)(text) === (0, _optionText.normalizeIcimsOptionText)(answer))),
    { timeout: SELECTION_WAIT_TIMEOUT, interval: SELECTION_POLL_INTERVAL }
  );
  return logResult(
    isCommitted ? "native-selection-committed" : "native-selection-not-committed",
    isCommitted
  ),
    isCommitted
}
function findCountryDropdownResult(listbox, countryName) {
  return (0, _countryOption.findUniqueIcimsCountryOption)(
    Array.from(listbox?.querySelectorAll("li.dropdown-result") ?? [])
      .filter(result => "true" !== result.getAttribute("aria-disabled") && !result.matches(".disabled,[disabled]")),
    countryName,
    resultItem => [resultItem.getAttribute("title"), resultItem.textContent]
  )
}
function isCountryCommitted(select, countryName) {
  if (!(0, _committedProgress.hasIcimsCommittedSelect)(select) || 1 !== select.selectedOptions.length) return false;
  let selectedOption = select.selectedOptions[0];
  if (!(0, _countryOption.matchesIcimsCountry)(
    [selectedOption.text, selectedOption.title],
    countryName
  )) return false;
  let dropdownTrigger = document.getElementById(`${select.id}_icimsDropdown`);
  return !dropdownTrigger || (0, _countryOption.matchesIcimsCountry)([getSelectedIcimsCountryText(select)], countryName)
}
async function fillSearchableCountry(select, countryName) {
  let openResult = await (0, _clientSearchWidget.openIcimsSearchDropdown)(select);
  if ("unavailable" === openResult.status) return false;
  let dropdownContext = openResult.context;
  if (!setSearchInputValue(dropdownContext.$input, countryName)) return false;
  let getListbox = () => document.getElementById(`${select.id}_dropdown-results`) ?? dropdownContext.$container,
    lastMatch = null,
    lastChangeTime = 0,
    isStable = await (0, _observer.waitForCondition)(
      () => {
        let match = findCountryDropdownResult(getListbox(), countryName);
        return match !== lastMatch && (lastMatch = match, lastChangeTime = Date.now()),
          !!match && Date.now() - lastChangeTime >= 75
      },
      { timeout: 1500, interval: SELECTION_POLL_INTERVAL }
    );
  if (!isStable
    || !select.isConnected
    || select.disabled
    || select.matches(":disabled")
    || !dropdownContext.$container.isConnected
    || !dropdownContext.$input.isConnected
    || dropdownContext.$input.value !== countryName)
    return false;
  let targetResult = findCountryDropdownResult(getListbox(), countryName);
  return !!targetResult
    && ((0, _utils.triggerEvents)(targetResult, ["focus", "click"]),
      (0, _observer.waitForCondition)(
        () => isCountryCommitted(select, countryName),
        { timeout: SELECTION_WAIT_TIMEOUT, interval: SELECTION_POLL_INTERVAL }
      ))
}
async function fillCountry(country, preferredSelect) {
  let countrySelect = preferredSelect ?? (0, _xpath.getFirstOrderedNode)('//select[@data-label="Country"]');
  if (!countrySelect || !countrySelect.id) return logCountryDebug("control-missing", { preferredControlProvided: !!preferredSelect }),
    false;
  let countryIso2 = (0, _countryOption.resolveIcimsCountryIdentity)(String(country ?? "")),
    countryName = _phoneCountryCode.getCountryByIso2(countryIso2)?.name;
  if (!countryName || !countrySelect.isConnected || countrySelect.disabled || countrySelect.matches(":disabled"))
    return logCountryDebug("country-or-control-unavailable", {}), false;
  let dropdownTrigger = document.getElementById(`${countrySelect.id}_icimsDropdown`),
    listbox = document.getElementById(`${countrySelect.id}_dropdown-results`),
    renderedOptionCount = listbox?.querySelectorAll("li.dropdown-result").length ?? 0,
    isSearchable = isSearchableIcimsDropdown(countrySelect);
  if (logCountryDebug("attempt", {
    countryProvided: !!String(country ?? "").trim(),
    normalizedToDefault: false,
    hasDropdownTrigger: !!dropdownTrigger,
    searchable: isSearchable,
    nativeOptionCount: countrySelect.options.length,
    renderedOptionCount: renderedOptionCount
  }),
    isCountryCommitted(countrySelect, countryName))
    return true;
  if (!dropdownTrigger) {
    let nativeOption = (0, _countryOption.findUniqueIcimsCountryOption)(
      Array.from(countrySelect.options)
        .filter(option => !!option.value.trim() && !option.disabled && !option.parentElement?.matches("optgroup:disabled")),
      countryName,
      candidateOption => [candidateOption.text, candidateOption.title]
    );
    if (!nativeOption) return false;
    let isNativeFilled = fillOriginSelectField(countrySelect, nativeOption.text) && isCountryCommitted(countrySelect, countryName);
    return logCountryDebug("native-result", { filled: isNativeFilled }),
      isNativeFilled
  }
  if (isSearchable) {
    let isSearchFilled = await fillSearchableCountry(countrySelect, countryName);
    return logCountryDebug("search-result", {
      filled: isSearchFilled,
      renderedOptionCount: document.getElementById(`${countrySelect.id}_dropdown-results`)?.querySelectorAll("li.dropdown-result").length
        ?? 0
    }),
      isSearchFilled
  }
  let preOpenResult = findCountryDropdownResult(listbox, countryName);
  if (!isSearchable && renderedOptionCount > 0 && !preOpenResult) return logCountryDebug("exact-option-missing", { renderedOptionCount: renderedOptionCount }),
    false;
  (0, _utils.triggerEvents)(dropdownTrigger, ["mousedown", "mouseup", "click"]),
    await (0, _delay.delay)(50);
  let openedListbox = document.getElementById(`${countrySelect.id}_dropdown-results`);
  if (!openedListbox) return logCountryDebug("listbox-missing", {}), false;
  let targetResult = findCountryDropdownResult(openedListbox, countryName);
  if (!targetResult)
    return logCountryDebug("exact-option-missing", {
      renderedOptionCount: openedListbox.querySelectorAll("li.dropdown-result").length
    }),
      false;
  if (!countrySelect.isConnected || countrySelect.disabled || countrySelect.matches(":disabled")) return false;
  (0, _utils.triggerEvents)(targetResult, ["focus", "click"]),
    await (0, _delay.delay)(100);
  let isCommitted = await (0, _observer.waitForCondition)(
    () => isCountryCommitted(countrySelect, countryName),
    { timeout: SELECTION_WAIT_TIMEOUT, interval: SELECTION_POLL_INTERVAL }
  );
  return logCountryDebug("visible-option-result", { filled: isCommitted }),
    isCommitted
}
