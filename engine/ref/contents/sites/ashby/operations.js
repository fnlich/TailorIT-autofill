var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "fillAshbyCountryCombobox",
    () => _country.fillAshbyCountryCombobox
  ),
  parcelHelpers.export(
    exports,
    "resolveAshbyCountryOption",
    () => _country.resolveAshbyCountryOption
  ),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(
    exports,
    "syncEducationHistorySections",
    () => syncEducationHistorySections
  ),
  parcelHelpers.export(exports, "getAshbyResumeInput", () => getAshbyResumeInput),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "getAshbyCoverLetterStatus", () => getAshbyCoverLetterStatus),
  parcelHelpers.export(
    exports,
    "getAshbyCoverLetterFieldType",
    () => getAshbyCoverLetterFieldType
  ),
  parcelHelpers.export(exports, "getAshbyCoverLetterInput", () => getAshbyCoverLetterInput),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillComboboxField", () => fillComboboxField),
  parcelHelpers.export(
    exports,
    "findExactAshbyComboboxOption",
    () => findExactAshbyComboboxOption
  ),
  parcelHelpers.export(
    exports,
    "fillResolvedLocationCombobox",
    () => fillResolvedLocationCombobox
  ),
  parcelHelpers.export(exports, "clearExistingResume", () => clearExistingResume);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _customParseFormat = require("dayjs/plugin/customParseFormat"),
  _customParseFormatDefault = parcelHelpers.interopDefault(_customParseFormat),
  _fuse = require("fuse.js"),
  _fuseDefault = parcelHelpers.interopDefault(_fuse),
  _filler = require("~contents/shared/filler"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _answer2 = require("~contents/sites/ashby/answer"),
  _phoneValue = require("~contents/sites/ashby/phone-value"),
  _canonicalSearch = require("~contents/sites/ashby/canonical-search"),
  _nativeSelect = require("~contents/sites/ashby/native-select"),
  _rules = require("~contents/sites/ashby/rules"),
  _domProgress = require("~contents/sites/ashby/dom-progress"),
  _rulesContract = require("~contents/sites/ashby/rules-contract"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _country = require("~contents/sites/ashby/country");
async function preFillForm() {
  let applicationFormTab = document.getElementById((0, _rulesContract.prefill).applicationFormTabId());
  applicationFormTab
    && "true" !== applicationFormTab.getAttribute("aria-selected")
    && "page" !== applicationFormTab.getAttribute("aria-current")
    && (applicationFormTab.click(),
      await (0, _delay.delay)((0, _rulesContract.prefill).tabClickDelayMs()))
}
async function syncEducationHistorySections(educationCount) {
  let desiredCount = Math.max(educationCount, 1),
    iterationCount = 0;
  for (; getEducationRowCount() < desiredCount;) {
    if (iterationCount++ > desiredCount + 5) {
      console.warn(
        "[Ashby][Education] safety break",
        { rows: getEducationRowCount(), desiredCount: desiredCount }
      );
      break
    }
    let rowsBefore = getEducationRowCount(),
      addButton = await waitForAddEducationButton({ maxWaitMs: (0, _rulesContract.educationSync).addButtonWaitMs() });
    if (!addButton) {
      console.warn(
        "[Ashby][Education] Add education button not found",
        { rows: rowsBefore, desiredCount: desiredCount }
      );
      break
    }
    addButton.click();
    let rowsAfter = await waitForEducationRowCountIncrease(rowsBefore, {
      maxWaitMs: (0, _rulesContract.educationSync).rowChangeWaitMs(),
      intervalMs: (0, _rulesContract.educationSync).rowChangeIntervalMs()
    });
    if (rowsAfter <= rowsBefore) {
      console.warn(
        "[Ashby][Education] click had no effect after 2s",
        { rowsBefore: rowsBefore, rowsAfter: rowsAfter }
      );
      break
    }
  }
  for (iterationCount = 0; !(iterationCount++ > 20);) {
    let educationContainer = (0, _rules.getAshbyEducationHistoryContainer)();
    if (!educationContainer) break;
    let educationRows = (0, _rules.getAshbyEducationRows)(educationContainer);
    if (educationRows.length <= desiredCount || educationRows.length <= 1) break;
    let deleteButton = findEducationActionButton(educationRows[educationRows.length - 1], "delete");
    if (!deleteButton) {
      console.warn("[Ashby][Education] Delete education button not found");
      break
    }
    deleteButton.click(),
      await (0, _delay.delay)((0, _rulesContract.educationSync).deleteDelayMs())
  }
}
function getEducationRowCount() {
  let educationContainer = (0, _rules.getAshbyEducationHistoryContainer)();
  return educationContainer ? (0, _rules.getAshbyEducationRows)(educationContainer).length : 0
}
(0, _dayjsDefault.default).extend(_customParseFormatDefault.default);
let ADD_EDUCATION_BUTTON_FINDERS = [
  () => Array.from(document.querySelectorAll((0, _rulesContract.educationSync).addButtonCss()))
      .find(button => !button.disabled
        && (button.textContent ?? "").toLowerCase().includes((0, _rulesContract.educationSync).addKeyword()))
    ?? null,
  () => Array.from(document.querySelectorAll("button"))
      .find(button => {
        if (button.disabled) return false;
        let buttonText = [button.textContent, button.getAttribute("aria-label")].filter(Boolean).join(" ").toLowerCase();
        return buttonText.includes((0, _rulesContract.educationSync).addKeyword())
          && buttonText.includes((0, _rulesContract.educationSync).educationKeyword())
      })
    ?? null,
  () => {
    let educationContainer = (0, _rules.getAshbyEducationHistoryContainer)();
    return educationContainer ? findEducationActionButton(educationContainer, "add") : null
  }
];
function findAddEducationButton() {
  for (let findButton of ADD_EDUCATION_BUTTON_FINDERS) {
    let addButton = findButton();
    if (addButton) return addButton
  }
  return null
}
async function waitForAddEducationButton(waitOptions) {
  let startTime = Date.now(), addButton = findAddEducationButton();
  for (; !addButton && Date.now() - startTime < waitOptions.maxWaitMs;)
    await (0, _delay.delay)((0, _rulesContract.educationSync).buttonPollIntervalMs()),
      addButton = findAddEducationButton();
  return addButton
}
async function waitForEducationRowCountIncrease(previousRowCount, waitOptions) {
  let startTime = Date.now(), rowCount = getEducationRowCount();
  for (; rowCount <= previousRowCount && Date.now() - startTime < waitOptions.maxWaitMs;)
    await (0, _delay.delay)(waitOptions.intervalMs),
      rowCount = getEducationRowCount();
  return rowCount
}
function findEducationActionButton(container, action) {
  let buttons = Array.from(container.querySelectorAll("button"));
  return buttons.find(button => {
      if (button.disabled) return false;
      let buttonDescriptor = getButtonDescriptor(button);
      return "add" === action
        ? buttonDescriptor.includes((0, _rulesContract.educationSync).addKeyword())
        : (0, _rulesContract.educationSync).deleteKeywords().some(keyword => buttonDescriptor.includes(keyword))
    })
    ?? null
}
function getButtonDescriptor(button) {
  return [button.textContent, button.getAttribute("aria-label"), button.getAttribute("title")]
    .filter(Boolean)
    .join(" ")
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
function getAshbyResumeInput(root = document) {
  let systemInputs = root.querySelectorAll((0, _rulesContract.upload).resumeSystemInputCss());
  if (systemInputs.length) return 1 === systemInputs.length ? systemInputs[0] : null;
  let fieldEntries = Array.from(root.querySelectorAll((0, _rulesContract.upload).fieldEntryContainerCss())),
    resumeInputs = [];
  for (let fieldEntry of fieldEntries) {
    let fieldLabel = fieldEntry.querySelector("label"),
      labelText = fieldLabel ? getNormalizedTextContent(fieldLabel) : "";
    if ((0, _rulesContract.upload).resumeLabelPattern().test(labelText)
      && !(0, _rulesContract.upload).coverLetterLabelPattern().test(labelText)) {
      let fileInputs = fieldEntry.querySelectorAll((0, _rulesContract.upload).fileInputCss());
      for (let fileInput of fileInputs)
        fileInput.closest((0, _rulesContract.upload).fieldEntryContainerCss()) === fieldEntry
          && resumeInputs.push(fileInput)
    }
  }
  return 1 === resumeInputs.length ? resumeInputs[0] : null
}
async function uploadResume(resumeInfo, updateProgress, updateFilledProgress) {
  let resumeInput = getAshbyResumeInput();
  if (resumeInput) {
    let requirement = getResumeRequirement(resumeInput);
    requirement.required && updateProgress({ label: "Resume/CV", required: true }),
      console.info("[Ashby][Resume] upload status", {
        required: requirement.required,
        requirementSource: requirement.source,
        inputKind: "_systemfield_resume" === resumeInput.id ? "system" : "custom"
      }),
      await (0, _dom.uploadFiles)(
        resumeInput,
        await (0, _answer.fetchPdfAsBlob)(resumeInfo),
        updateProgress,
        updateFilledProgress,
        "Resume/CV",
        requirement.required
      )
  }
}
function getResumeRequirement(fileInput) {
  if (fileInput.required) return { required: true, source: "native-required" };
  if ("true" === fileInput.getAttribute("aria-required")) return { required: true, source: "aria-required" };
  let fieldEntry = fileInput.closest?.(_rulesContract.upload.fieldEntryContainerCss()),
    fieldLabel = fieldEntry?.querySelector("label"),
    isLabelRequired = !!fieldLabel?.className.includes(_rulesContract.classTokens.required())
      || getNormalizedTextContent(fieldLabel ?? fileInput)
        .includes((0, _rulesContract.classTokens).requiredMarkChar());
  return isLabelRequired ? { required: true, source: "label-required" } : { required: false, source: "none" }
}
function getAshbyCoverLetterStatus(root = document) {
  let fieldType = getAshbyCoverLetterFieldType(root);
  return "file" === fieldType ? "required" : "text" === fieldType ? "optional" : ""
}
function getAshbyCoverLetterFieldType(root = document) {
  let coverLetterLabel = findCoverLetterLabel(root),
    fieldContainer = coverLetterLabel ? getCoverLetterFieldContainer(coverLetterLabel) : null;
  return fieldContainer?.querySelector(_rulesContract.upload.fileInputCss())
    ? "file"
    : fieldContainer && findCoverLetterTextControl(fieldContainer)
      ? "text"
      : findCoverLetterFileInputByAttributes(root) ? "file" : ""
}
function getAshbyCoverLetterInput(root = document) {
  let coverLetterLabel = findCoverLetterLabel(root),
    fieldContainer = coverLetterLabel ? getCoverLetterFieldContainer(coverLetterLabel) : null,
    fileInput = fieldContainer?.querySelector(_rulesContract.upload.fileInputCss());
  return fileInput || findCoverLetterFileInputByAttributes(root)
}
function findCoverLetterTextControl(fieldContainer) {
  return fieldContainer.querySelector((0, _rulesContract.upload).textControlCss())
}
function findCoverLetterLabel(root = document) {
  let labels = Array.from(root.querySelectorAll("label")),
    labelPattern = (0, _rulesContract.upload).coverLetterLabelPattern();
  return labels.find(labelNode => labelPattern.test(getNormalizedTextContent(labelNode))) ?? null
}
function findCoverLetterFileInputByAttributes(root) {
  let fileInputs = Array.from(root.querySelectorAll((0, _rulesContract.upload).fileInputCss())),
    fileInputPattern = (0, _rulesContract.upload).coverLetterFileInputPattern();
  return fileInputs.find(fileInput => {
      let attributeText = [
          fileInput.id,
          fileInput.name,
          fileInput.getAttribute("aria-label"),
          fileInput.getAttribute("data-testid"),
          fileInput.getAttribute("data-qa")
        ].filter(Boolean)
        .join(" ");
      return fileInputPattern.test(attributeText)
    })
    ?? null
}
function getCoverLetterFieldContainer(coverLetterLabel) {
  let fieldEntry = coverLetterLabel.closest?.(_rulesContract.upload.fieldEntryContainerCss());
  if (fieldEntry) return fieldEntry;
  let ancestor = coverLetterLabel.parentElement;
  for (; ancestor;) {
    if (ancestor.querySelector((0, _rulesContract.upload).fieldProbeWithFileCss())) return ancestor;
    if (ancestor === document.body) break;
    ancestor = ancestor.parentElement
  }
  return coverLetterLabel.parentElement
}
function getNormalizedTextContent(node) {
  return String(node.textContent ?? "").replace(/\s+/g, " ").trim()
}
async function uploadCoverLetter(coverLetterInfo, updateProgress, updateFilledProgress) {
  let coverLetterInput = getAshbyCoverLetterInput();
  coverLetterInput
    && await (0, _dom.uploadFiles)(
      coverLetterInput,
      await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetterInfo),
      updateProgress,
      updateFilledProgress,
      "Cover Letter"
    )
}
async function fillCheckboxField(field, answers) {
  let answerText = getSingleChoiceAnswer(answers),
    matchingButtons = Array.from(field.$input.children)
      .filter(child => "BUTTON" === child.tagName && normalizeAnswerText(child.textContent) === answerText),
    [optionButton] = matchingButtons;
  if (1 !== matchingButtons.length
    || !optionButton.isConnected
    || optionButton.closest('[aria-disabled="true"], [aria-readonly="true"]'))
    throw new _filler.FillError("Ashby Yes/No answer does not match a unique writable option");
  assertFieldWritable(optionButton);
  let isOptionActive = () => "true" === optionButton.getAttribute("aria-pressed")
    || optionButton.className.includes((0, _rulesContract.classTokens).active());
  if (isOptionActive()
    || ((0, _cancellation.checkpoint)(),
      optionButton.click(),
      await (0, _delay.delay)((0, _rulesContract.checkboxControl).clickDelayMs())),
    assertFieldWritable(optionButton),
    !optionButton.isConnected || !isOptionActive())
    throw new _filler.FillError("Checkbox option click was not applied")
}
async function fillInputTextField(input, answer, label = "") {
  assertFieldWritable(input);
  let answerText = "string" == typeof answer ? answer : String(answer ?? ""),
    resolvedValue = resolveTextInputValue(input, answerText, label);
  if (isDatePickerInput(input) && !parseDateValue(resolvedValue))
    throw new _filler.FillError("Date input answer is not a supported calendar date");
  if (input instanceof HTMLInputElement && "number" === input.type) {
    let numberProbe = input.cloneNode(false);
    if (numberProbe.value = resolvedValue,
      !resolvedValue.trim()
        || !numberProbe.value
        || !Number.isFinite(numberProbe.valueAsNumber)
        || !numberProbe.validity.valid)
      throw new _filler.FillError("Numeric input answer does not satisfy field constraints")
  }
  if (input instanceof HTMLInputElement && "number" !== input.type) {
    let textProbe = input.cloneNode(false);
    if (textProbe.value = resolvedValue, !textProbe.validity.valid)
      throw new _filler.FillError("Text input answer does not satisfy field constraints")
  }
  await setTextInputValue(input, resolvedValue);
  let datepickerPopper = document.querySelector((0, _rulesContract.textField).datepickerPopperCss());
  datepickerPopper
    ? (document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      document.body.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      document.body.click(),
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })),
      input.blur(),
      await (0, _delay.delay)((0, _rulesContract.textField).commitDelayMs()))
    : (dispatchTextInputEvents(input),
      await (0, _delay.delay)((0, _rulesContract.textField).commitDelayMs()),
      input.blur());
  let isApplied = await verifyTextInputValue(input, resolvedValue);
  if (!isApplied) throw new _filler.FillError(`Text input value was not applied: ${resolvedValue}`)
}
function resolveTextInputValue(input, answerText, label = "") {
  if (input instanceof HTMLInputElement && "tel" === input.type) return (0, _phoneValue.resolveAshbyPhoneValue)(answerText);
  let isDateInput = isDatePickerInput(input),
    isDateLabel = isDateFieldLabel(label);
  return isDateInput || isDateLabel ? (0, _answer2.normalizeAshbyDateInputValue)(answerText) : answerText
}
function isDateFieldLabel(label) {
  let normalizedLabel = String(label ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  return (0, _rulesContract.textField).dateFieldLabelPattern().test(normalizedLabel)
    || normalizedLabel.includes((0, _rulesContract.textField).availableStartDateText())
}
function isWritableRadio(radio) {
  return radio.isConnected
    && !radio.matches(":disabled")
    && !radio.closest('[aria-disabled="true"], [aria-readonly="true"]')
}
function assertRadioCommitted(radio) {
  let fieldset = radio.closest("fieldset");
  if (!isWritableRadio(radio)
    || !radio.checked
    || !radio.checkValidity()
    || "true" === radio.getAttribute("aria-invalid")
    || fieldset?.getAttribute("aria-invalid") === "true")
    throw new _filler.FillError("Ashby radio value was not committed to a writable valid control")
}
let CHOICE_GROUP_SELECTOR = ".ashby-application-form-input-checkbox-group, fieldset, .ashby-application-form-field-entry";
async function fillMultiSelectCheckboxes(field, answers) {
  let checkboxGroup = field.$input?.closest(CHOICE_GROUP_SELECTOR),
    answerSet = new Set(answers.map(normalizeAnswerText));
  if (!checkboxGroup || !answerSet.size || answerSet.has(""))
    throw new _filler.FillError("Ashby multi-select requires a checkbox group and nonempty answers");
  let isWritableCheckbox = candidateInput => "checkbox" === candidateInput.type
      && candidateInput.isConnected
      && candidateInput.closest(CHOICE_GROUP_SELECTOR) === checkboxGroup
      && !isDisabledOrReadOnly(candidateInput)
      && !candidateInput.closest('[aria-disabled="true"], [aria-readonly="true"]'),
    labelByCheckbox = new Map;
  for (let answerText of answerSet) {
    let optionLabels = (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.selectControl).optionLabelXpTpl((0, _xpath.escapeXPath)(answerText)),
          field.$label
        )
        .filter(labelNode => labelNode.closest(CHOICE_GROUP_SELECTOR) === checkboxGroup),
      [optionLabel] = optionLabels,
      optionInputs = 1 === optionLabels.length
        ? (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.selectControl).optionInputXp(),
          optionLabel
        )
        : [],
      [optionInput] = optionInputs;
    if (1 !== optionInputs.length
      || optionLabel.control !== optionInput
      || !isWritableCheckbox(optionInput)
      || labelByCheckbox.has(optionInput))
      throw new _filler.FillError("Ashby multi-select answer does not match a unique writable option");
    labelByCheckbox.set(optionInput, optionLabel)
  }
  for (let[checkbox, checkboxLabel]of labelByCheckbox) {
    if (!isWritableCheckbox(checkbox) || checkboxLabel.control !== checkbox)
      throw new _filler.FillError("Ashby multi-select option became unavailable");
    await clickSelectOption(checkbox, checkboxLabel)
  }
  if (Array.from(labelByCheckbox.keys())
    .some(selectedCheckbox => !isWritableCheckbox(selectedCheckbox) || !selectedCheckbox.checked))
    throw new _filler.FillError("Ashby multi-select options were not all committed")
}
async function fillSelectField(field, answer) {
  let answers = Array.isArray(answer) ? answer : [answer];
  if (field.type === _enums.FIELD_TYPE.MULTI_SELECT) {
    await fillMultiSelectCheckboxes(field, answers);
    return
  }
  if (isCommunicationConsentField(field)) {
    await fillCommunicationConsentField(field, answers);
    return
  }
  if (field.$input?.type === "radio") {
    let answerText = getSingleChoiceAnswer(answers),
      optionLabels = (0, _xpath.getOrderedNodesSafe)(
        (0, _rulesContract.selectControl).optionLabelXpTpl((0, _xpath.escapeXPath)(answerText)),
        field.$label
      ),
      [optionLabel] = optionLabels,
      optionInputs = 1 === optionLabels.length
        ? (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.selectControl).optionInputXp(),
          optionLabel
        )
        : [],
      [radioInput] = optionInputs;
    if (1 !== optionInputs.length || "radio" !== radioInput.type || !isWritableRadio(radioInput))
      throw new _filler.FillError("Ashby radio answer does not match a unique writable option");
    await clickSelectOption(radioInput, optionLabel);
    return
  }
  for (let answerItem of answers) {
    if (isNativeSelectElement(field.$input)) {
      await fillNativeSelect(field.$input, answerItem, field.label);
      continue
    }
    let normalizedAnswer = normalizeAnswerText(answerItem),
      matchedLabel = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.selectControl).optionLabelXpTpl((0, _xpath.escapeXPath)(normalizedAnswer)),
        field.$label
      );
    if (matchedLabel) {
      let matchedInput = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.selectControl).optionInputXp(),
        matchedLabel
      );
      if (!matchedInput)
        throw new _filler.FillError(`No clickable select input for label: ${field.label} with value: ${answerItem}`);
      await clickSelectOption(matchedInput, matchedLabel)
    } else
      throw new _filler.FillError(`No matching select option for label: ${field.label} with value: ${answerItem}`)
  }
}
function normalizeAnswerText(rawText) {
  return String(rawText ?? "").replace(/\s+/g, " ").trim()
}
function getSingleChoiceAnswer(answers) {
  let uniqueAnswers = [...new Set(answers.map(normalizeAnswerText))],
    [singleAnswer] = uniqueAnswers;
  if (1 !== uniqueAnswers.length || !singleAnswer)
    throw new _filler.FillError("Ashby single-choice field requires one nonempty answer");
  return singleAnswer
}
async function clickSelectOption(optionInput, optionLabel) {
  if ("radio" === optionInput.type && !isWritableRadio(optionInput)) throw new _filler.FillError("Ashby radio option is not writable");
  if (!optionInput.checked) {
    if ((0, _cancellation.checkpoint)(),
      optionInput.click(),
      await (0, _delay.delay)((0, _rulesContract.selectControl).clickDelayMs()),
      "radio" === optionInput.type && !isWritableRadio(optionInput))
      throw new _filler.FillError("Ashby radio became unavailable after click");
    !optionInput.checked
      && optionLabel instanceof HTMLElement
      && ((0, _cancellation.checkpoint)(),
        optionLabel.click(),
        await (0, _delay.delay)((0, _rulesContract.selectControl).clickDelayMs()))
  }
  if (!optionInput.checked) throw new _filler.FillError("Ashby select option click was not applied");
  "radio" === optionInput.type && assertRadioCommitted(optionInput)
}
function isCommunicationConsentField(field) {
  let input = field.$input, radioParent = field.$radioParent;
  return input?.tagName === "INPUT" && "radio" === input.type && "communicationConsent" === input.name && !!radioParent
}
async function fillCommunicationConsentField(field, answers) {
  let answerText = normalizeConsentText(answers[0] ?? ""),
    consentRadios = Array.from(field.$radioParent.querySelectorAll('input[type="radio"][name="communicationConsent"]')),
    matchingRadios = consentRadios.filter(radio => !radio.disabled && normalizeConsentText(radio.closest("label")?.textContent ?? "") === answerText);
  if (console.info("[Ashby][CommunicationConsent] fill-start", {
    optionCount: consentRadios.length,
    matchCount: matchingRadios.length,
    hasAnswer: !!answerText
  }),
    !answerText || 1 !== matchingRadios.length)
    throw new _filler.FillError(`No unique communication consent option for label: ${field.label}`);
  let consentRadio = matchingRadios[0];
  if (consentRadio.checked || (consentRadio.click(), await (0, _delay.delay)(200)),
    !consentRadio.checked) {
    let radioLabel = consentRadio.closest("label");
    radioLabel?.click(), await (0, _delay.delay)(200)
  }
  if (!consentRadio.checked)
    throw console.warn(
      "[Ashby][CommunicationConsent] fill-failed",
      { reason: "checked-readback-failed" }
    ),
      new _filler.FillError(`Communication consent option click was not applied for label: ${field.label}`);
  console.info("[Ashby][CommunicationConsent] fill-committed", { checked: true })
}
async function fillNativeSelect(select, answer, label) {
  let selectOptions = Array.from(select.options)
      .map(option => ({
        value: option.value,
        text: option.textContent?.trim() || "",
        disabled: option.disabled,
        hidden: option.hidden
      })),
    optionValue = (0, _nativeSelect.resolveAshbyNativeSelectOptionValue)(answer, selectOptions);
  if (null === optionValue)
    throw new _filler.FillError(`No matching native select option for label: ${label} with value: ${answer}`);
  let isApplied = await applyNativeSelectValue(select, optionValue);
  if (!isApplied)
    throw new _filler.FillError(`Native select value was not applied for label: ${label} with value: ${answer}`)
}
async function applyNativeSelectValue(select, optionValue) {
  let optionIndex = Array.from(select.options).findIndex(option => option.value === optionValue);
  if (optionIndex < 0) return false;
  let maxAttempts = (0, _rulesContract.selectControl).nativeMaxAttempts();
  for (let attempt = 0; attempt < maxAttempts; attempt++)
    if (setNativeSelectValue(select, optionIndex, optionValue),
      dispatchNativeSelectEvents(select),
      await (0, _delay.delay)(0 === attempt
        ? (0, _rulesContract.selectControl).nativeFirstDelayMs()
        : (0, _rulesContract.selectControl).nativeRetryDelayMs()),
      select.value === optionValue)
      return true;
  return select.value === optionValue
}
function setNativeSelectValue(select, optionIndex, optionValue) {
  let valueSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set,
    selectedIndexSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "selectedIndex")?.set,
    previousValue = select.value;
  selectedIndexSetter ? selectedIndexSetter.call(select, optionIndex) : select.selectedIndex = optionIndex,
    valueSetter ? valueSetter.call(select, optionValue) : select.value = optionValue,
    Array.from(select.options).forEach((option, index) => {
      option.selected = index === optionIndex
    });
  try {
    select._valueTracker?.setValue?.(previousValue)
  } catch (error) {
    console.warn("Ashby native select tracker update failed", error)
  }
}
function dispatchNativeSelectEvents(select) {
  select.focus(),
    select.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
    select.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
    select.dispatchEvent(new MouseEvent("click", { bubbles: true })),
    select.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    select.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
    select.blur()
}
function isNativeSelectElement(control) {
  return "undefined" != typeof HTMLSelectElement && control instanceof HTMLSelectElement || control?.tagName === "SELECT"
}
function normalizeConsentText(rawText) {
  return rawText
    .normalize("NFKC")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
async function setTextInputValue(input, newValue) {
  if (!input) throw new _filler.FillError("Text input element is null");
  input.focus(),
    assertFieldWritable(input),
    input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
    input.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
    input.dispatchEvent(new MouseEvent("click", { bubbles: true })),
    assertFieldWritable(input),
    setReactInputValue(input, newValue),
    dispatchTextInputEvents(input)
}
function dispatchTextInputEvents(input) {
  input.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, composed: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, cancelable: true }))
}
async function verifyTextInputValue(input, expectedValue) {
  let retryCount = (0, _rulesContract.textField).verifyRetryCount();
  for (let attempt = 0; attempt < retryCount; attempt++) {
    if (isTextValueApplied(input, expectedValue) && isWritableAndValid(input)) return true;
    await (0, _delay.delay)((0, _rulesContract.textField).verifyIntervalMs())
  }
  return isTextValueApplied(input, expectedValue) && isWritableAndValid(input)
}
function isWritableAndValid(input) {
  return !isDisabledOrReadOnly(input) && (input.validity?.valid ?? true)
}
function isDisabledOrReadOnly(control) {
  let formControl = control;
  return !!(formControl.disabled
    || formControl.readOnly
    || control.matches?.(":disabled")
    || control.getAttribute?.("aria-disabled") === "true"
    || control.getAttribute?.("aria-readonly") === "true")
}
function assertFieldWritable(control) {
  if (isDisabledOrReadOnly(control)) throw new _filler.FillError("Field is disabled or read-only")
}
function normalizeInputValue(rawValue) {
  return String(rawValue ?? "").replace(/\r\n/g, "\n").trim()
}
function isTextValueApplied(input, expectedValue) {
  let actualText = normalizeInputValue(input.value),
    expectedText = normalizeInputValue(expectedValue);
  return actualText === expectedText
    || (isDatePickerInput(input)
      ? isSameDateValue(actualText, expectedText)
      : !!isPhoneInput(input) && extractDigits(actualText) === extractDigits(expectedText))
}
function isDatePickerInput(input) {
  return input instanceof HTMLInputElement
    && (input.placeholder === (0, _rulesContract.textField).pickDatePlaceholder()
      || !!input.closest((0, _rulesContract.textField).datepickerWrapperCss()))
}
function isPhoneInput(input) {
  return input instanceof HTMLInputElement && "tel" === input.type
}
function extractDigits(rawValue) {
  return String(rawValue ?? "").replace(/\D/g, "")
}
function isSameDateValue(actualValue, expectedValue) {
  let actualDate = parseDateValue(actualValue),
    expectedDate = parseDateValue(expectedValue);
  return !!actualDate
    && !!expectedDate
    && ("month" === expectedDate.precision
      ? actualDate.date.isSame(expectedDate.date, "month")
      : actualDate.date.isSame(expectedDate.date, "day"))
}
function parseDateValue(rawValue) {
  let dateText = String(rawValue ?? "").trim();
  if (!dateText) return null;
  let monthFormats = ["YYYY-MM", "YYYY/MM", "MM/YYYY", "MM-YYYY", "MMM YYYY", "MMMM YYYY", "MMM, YYYY", "MMMM, YYYY"];
  for (let monthFormat of monthFormats) {
    let parsedMonth = (0, _dayjsDefault.default)(dateText, monthFormat, true);
    if (parsedMonth.isValid()) return { date: parsedMonth, precision: "month" }
  }
  let dayFormats = ["YYYY-MM-DD", "YYYY/MM/DD", "MM/DD/YYYY", "MM-DD-YYYY", "M/D/YYYY", "M-D-YYYY"];
  for (let dayFormat of dayFormats) {
    let parsedDay = (0, _dayjsDefault.default)(dateText, dayFormat, true);
    if (parsedDay.isValid()) return { date: parsedDay, precision: "day" }
  }
  return null
}
async function fillComboboxField(field, answer) {
  let answerText = "string" == typeof answer ? answer : String(answer ?? "");
  if (isSchoolLikeLabel(field.label)) {
    let canonicalSchool = await (0, _canonicalSearch.resolveAshbyCanonicalSchool)(answerText).catch(() => null);
    if (canonicalSchool) {
      let isSchoolFilled = await fillCanonicalSchoolCombobox(field, canonicalSchool);
      if (isSchoolFilled) return
    }
  }
  let searchQueries = buildComboboxSearchQueries(field, answerText);
  for (let searchQuery of searchQueries) {
    await typeComboboxSearch(field.$input, searchQuery);
    let matchedOption = await waitForComboboxOption(answerText, field.options);
    if (matchedOption) {
      matchedOption.click(),
        await (0, _delay.delay)((0, _rulesContract.combobox).commitDelayMs());
      return
    }
  }
  throw clearComboboxInput(field.$input),
    new _filler.FillError(`No matching combobox option for label: ${field.label} with value: ${answerText}`)
}
function findExactAshbyComboboxOption(target, optionElements) {
  let normalizedTarget = normalizeComboboxText(target);
  if (!normalizedTarget) return null;
  let exactMatches = optionElements.filter(optionElement => normalizeComboboxText(optionElement.textContent ?? "") === normalizedTarget);
  return 1 === exactMatches.length ? exactMatches[0] : null
}
async function clickExactComboboxOption(target, getInput) {
  let deadline = Date.now() + (0, _rulesContract.locationFill).optionWaitMs();
  for (;;) {
    (0, _cancellation.checkpoint)();
    let input = getInput(),
      listboxId = "true" === input.getAttribute("aria-expanded") ? input.getAttribute("aria-controls") : null,
      listbox = listboxId ? document.getElementById(listboxId) : null,
      optionElements = listbox ? Array.from(listbox.querySelectorAll((0, _rulesContract.combobox).controlledOptionCss())) : [],
      exactOption = findExactAshbyComboboxOption(target, optionElements);
    if (exactOption) return (0, _cancellation.checkpoint)(),
      getInput(),
      exactOption.click(),
      true;
    let remainingMs = deadline - Date.now();
    if (remainingMs <= 0) return false;
    await (0, _delay.delay)(Math.min((0, _rulesContract.combobox).pollIntervalMs(), remainingMs))
  }
}
function getConnectedTextControl(domField) {
  let control = domField.getControl();
  return control?.isConnected && (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement)
    ? control
    : null
}
async function waitForLocationCommit(domField, target) {
  let normalizedTarget = normalizeComboboxText(target),
    deadline = Date.now() + (0, _rulesContract.locationFill).commitWaitMs();
  for (;;) {
    (0, _cancellation.checkpoint)();
    let input = getConnectedTextControl(domField);
    if (input && normalizeComboboxText(input.value) === normalizedTarget && "true" !== input.getAttribute("aria-expanded")) {
      let fieldState = await (0, _domProgress.readAshbyDomField)(domField);
      if ((0, _cancellation.checkpoint)(),
        fieldState
          && getConnectedTextControl(domField) === input
          && normalizeComboboxText(input.value) === normalizedTarget
          && "true" !== input.getAttribute("aria-expanded"))
        return input
    }
    let remainingMs = deadline - Date.now();
    if (remainingMs <= 0) return null;
    await (0, _delay.delay)(Math.min((0, _rulesContract.combobox).pollIntervalMs(), remainingMs))
  }
}
async function fillResolvedLocationCombobox(field, resolvedLocation) {
  let target = String(resolvedLocation ?? "").trim();
  if (!target) throw new _filler.FillError("Resolved Ashby location value is empty");
  let domField = (0, _domProgress.createAshbyDomField)(field.$input, field.label),
    getCurrentInput = () => getConnectedTextControl(domField),
    input = getCurrentInput();
  if (!input) throw new _filler.FillError("Ashby location input is unavailable");
  console.info(
    "[Ashby][GeoLocation] exact-fill-start",
    { label: field.label, targetLength: target.length }
  ),
    input.setAttribute("data-ti-ashby-resolve-stage", "exact-fill");
  let initialValue = input.value,
    wasExpanded = "true" === input.getAttribute("aria-expanded"),
    hasTypedTarget = false,
    hasUserInput = false,
    handleUserInput = event => {
      hasUserInput ||= event.isTrusted
    },
    isInputUntouched = () => !hasUserInput && getCurrentInput() === input,
    assertInputUnchanged = () => {
      if (!isInputUntouched() || input.value !== (hasTypedTarget ? target : initialValue)) throw new _filler.FillError("Ashby location changed during search");
      return input
    };
  input.addEventListener("input", handleUserInput);
  try {
    (0, _cancellation.checkpoint)(),
      await typeComboboxSearch(input, target, () => {
        (0, _cancellation.checkpoint)(),
          assertInputUnchanged(),
          hasTypedTarget = true
      });
    let isOptionClicked = await clickExactComboboxOption(target, assertInputUnchanged);
    if ((0, _cancellation.checkpoint)(), !isOptionClicked)
      throw input.setAttribute("data-ti-ashby-resolve-stage", "no-exact-option"),
        new _filler.FillError(`No exact combobox option for label: ${field.label}`);
    getCurrentInput()?.setAttribute("data-ti-ashby-resolve-stage", "verifying-commit"),
      await (0, _delay.delay)((0, _rulesContract.combobox).commitDelayMs());
    let committedInput = await waitForLocationCommit(domField, target);
    if (!committedInput)
      throw getCurrentInput()?.setAttribute("data-ti-ashby-resolve-stage", "uncommitted-selection"),
        new _filler.FillError(`Ashby location selection did not commit for label: ${field.label}`);
    console.info(
      "[Ashby][GeoLocation] exact-fill-committed",
      { label: field.label, committedLength: committedInput.value.length }
    ),
      committedInput.setAttribute("data-ti-ashby-resolve-stage", "committed")
  } catch (error) {
    throw isInputUntouched()
      && "true" === input.getAttribute("aria-expanded")
      && (hasTypedTarget ? input.value === target : !wasExpanded && input.value === initialValue)
      && (dispatchEscapeKey(input),
        isInputUntouched() && input.value === (hasTypedTarget ? target : initialValue) && input.blur(),
        !initialValue && hasTypedTarget && isInputUntouched() && input.value === target && clearComboboxInput(input)),
      error
  } finally {
    input.removeEventListener("input", handleUserInput)
  }
}
async function fillCanonicalSchoolCombobox(field, schoolName) {
  await typeComboboxSearch(field.$input, schoolName);
  let matchedOption = await waitForCanonicalOption(schoolName);
  return !!matchedOption
    && (matchedOption.click(),
      await (0, _delay.delay)((0, _rulesContract.combobox).commitDelayMs()),
      true)
}
async function waitForCanonicalOption(schoolName) {
  let maxTries = (0, _rulesContract.combobox).pollMaxTry(),
    normalizedTarget = normalizeComboboxText(schoolName);
  if (!normalizedTarget) return null;
  for (let attempt = 0; attempt < maxTries; attempt++) {
    let optionElements = document.querySelectorAll((0, _rulesContract.combobox).listboxOptionsCss()),
      prefixMatch = null,
      partialMatch = null;
    for (let optionElement of optionElements) {
      let optionText = normalizeComboboxText(optionElement.textContent ?? "");
      if (optionText === normalizedTarget) return optionElement;
      !prefixMatch && optionText.startsWith(normalizedTarget)
        ? prefixMatch = optionElement
        : !partialMatch && optionText.includes(normalizedTarget) && (partialMatch = optionElement)
    }
    if (prefixMatch ?? partialMatch) return prefixMatch ?? partialMatch;
    await (0, _delay.delay)((0, _rulesContract.combobox).pollIntervalMs())
  }
  return null
}
function dispatchEscapeKey(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true }))
}
function clearComboboxInput(input) {
  input
    && (setReactInputValue(input, ""),
      input.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, composed: true })),
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })),
      input.blur())
}
function setReactInputValue(input, newValue) {
  let prototype = input instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype,
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set,
    previousValue = input.value;
  valueSetter ? valueSetter.call(input, newValue) : input.value = newValue;
  try {
    let valueTracker = input?._valueTracker;
    valueTracker?.setValue && valueTracker.setValue(previousValue)
  } catch (error) {
    console.warn("Ashby react input tracker update failed", error)
  }
}
function buildComboboxSearchQueries(field, answerText) {
  let queries = [],
    addQuery = query => {
      let trimmedQuery = query.trim();
      trimmedQuery
        && (queries.some(existingQuery => normalizeComboboxText(existingQuery) === normalizeComboboxText(trimmedQuery))
          || queries.push(trimmedQuery))
    };
  for (let primaryQuery of (addQuery(answerText),
    getPrimarySearchQueries(answerText, field.label, field.options)))
    addQuery(primaryQuery);
  for (let fallbackQuery of getFallbackSearchQueries(answerText, field.label, field.options))
    addQuery(fallbackQuery);
  return queries
}
function getPrimarySearchQueries(answerText, label, knownOptions = []) {
  let normalizedAnswer = normalizeComboboxText(answerText);
  if (!normalizedAnswer) return [];
  let queries = [],
    bestOptionText = findBestOptionText(answerText, knownOptions),
    answerWords = normalizedAnswer.split(" ").filter(Boolean),
    commaParts = splitAndTrim(answerText, ","),
    dashParts = splitByDash(answerText);
  if (isSchoolLikeLabel(label)) {
    if (bestOptionText) {
      let optionWords = normalizeComboboxText(bestOptionText).split(" ").filter(Boolean);
      optionWords.length >= 2 && queries.push(optionWords.slice(0, Math.min(optionWords.length, 4)).join(" "))
    }
    answerWords.length >= 4
      ? queries.push(answerWords.slice(0, 4).join(" "))
      : answerWords.length >= 2 && queries.push(answerWords.join(" "))
  } else
    bestOptionText && queries.push(bestOptionText),
      commaParts[0] && queries.push(commaParts[0]),
      dashParts[0] && queries.push(dashParts[0]);
  return 0 === queries.length
    && answerWords.length >= 2
    && queries.push(answerWords.slice(0, Math.min(answerWords.length, 3)).join(" ")),
    queries
}
function getFallbackSearchQueries(answerText, label, knownOptions = []) {
  let normalizedAnswer = normalizeComboboxText(answerText),
    queries = [],
    bestOptionText = findBestOptionText(answerText, knownOptions);
  for (let segment of (bestOptionText && queries.push(bestOptionText),
    splitSearchSegments(answerText, label)))
    queries.push(segment);
  if (normalizedAnswer.includes(" ")) {
    let answerWords = normalizedAnswer.split(" ").filter(Boolean);
    for (let wordCount = answerWords.length - 1; wordCount >= 2; wordCount--)
      queries.push(answerWords.slice(0, wordCount).join(" "))
  }
  return queries
}
function splitSearchSegments(answerText, label) {
  let normalizedAnswer = normalizeComboboxText(answerText),
    segments = [],
    commaParts = normalizedAnswer.split(",").map(commaPart => commaPart.trim()).filter(Boolean);
  segments.push(...commaParts);
  let dashParts = normalizedAnswer.split(/\s+-\s+|-/).map(dashPart => dashPart.trim()).filter(Boolean);
  segments.push(...dashParts);
  let answerWords = normalizedAnswer.split(" ").filter(Boolean);
  return isSchoolLikeLabel(label)
    && answerWords.length >= 2
    && segments.push(answerWords.slice(0, Math.min(answerWords.length, 4)).join(" ")),
    Array.from(new Set(segments.map(segment => segment.trim()).filter(Boolean)))
}
async function waitForComboboxOption(answerText, knownOptions = []) {
  let maxTries = (0, _rulesContract.combobox).pollMaxTry();
  for (let attempt = 0; attempt < maxTries; attempt++) {
    let optionElements = Array.from(document.querySelectorAll((0, _rulesContract.combobox).listboxOptionsCss())),
      matchedOption = findBestComboboxOption(answerText, optionElements, knownOptions);
    if (matchedOption) return matchedOption;
    await (0, _delay.delay)((0, _rulesContract.combobox).pollIntervalMs())
  }
  return null
}
function findBestComboboxOption(answerText, optionElements, knownOptions = []) {
  if (0 === optionElements.length) return null;
  let normalizedAnswer = normalizeComboboxText(answerText),
    bestOptionText = findBestOptionText(answerText, knownOptions),
    normalizedBestOption = normalizeComboboxText(bestOptionText),
    directMatch = optionElements.find(exactCandidate => {
        let exactCandidateText = normalizeComboboxText(exactCandidate.textContent ?? "");
        return exactCandidateText === normalizedAnswer || normalizedBestOption && exactCandidateText === normalizedBestOption
      })
      || optionElements.find(partialCandidate => {
        let partialCandidateText = normalizeComboboxText(partialCandidate.textContent ?? "");
        return partialCandidateText.includes(normalizedAnswer) || normalizedAnswer.includes(partialCandidateText)
      });
  if (directMatch) return directMatch;
  let candidates = optionElements.map(optionElement => ({
      element: optionElement,
      text: optionElement.textContent ?? "",
      normalized: normalizeComboboxText(optionElement.textContent ?? "")
    })),
    fuzzyMatch = fuzzyFindCandidate(answerText, candidates);
  return fuzzyMatch?.element || null
}
function findBestOptionText(answerText, knownOptions = []) {
  if (!knownOptions.length) return "";
  let bestCandidate = fuzzyFindCandidate(
    answerText,
    knownOptions.map(optionText => ({ text: optionText, normalized: normalizeComboboxText(optionText) }))
  );
  return bestCandidate?.text || ""
}
function normalizeComboboxText(rawText) {
  return String(rawText ?? "")
    .normalize("NFKC")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(
      /[\u201C\u201D]/g,
      '"'
    )
    .replace(
      /[(),]/g,
      " "
    )
    .replace(
      /\s*-\s*/g,
      " "
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
function fuzzyFindCandidate(query, candidates) {
  if (!candidates.length) return null;
  let fuse = new _fuseDefault.default(candidates, {
      keys: ["normalized", "text"],
      includeScore: true,
      ignoreLocation: true,
      threshold: .35,
      minMatchCharLength: 2
    }),
    normalizedQuery = normalizeComboboxText(query),
    [bestResult] = fuse.search(normalizedQuery);
  return bestResult?.item || null
}
function isSchoolLikeLabel(label) {
  let lowerLabel = label.toLowerCase();
  return (0, _rulesContract.combobox).schoolLikeKeywords().some(keyword => lowerLabel.includes(keyword))
}
function splitAndTrim(text, separator) {
  return text.split(separator).map(part => part.trim()).filter(Boolean)
}
function splitByDash(text) {
  return text.split(/\s+-\s+|-/).map(part => part.trim()).filter(Boolean)
}
async function typeComboboxSearch(input, searchText, beforeInput) {
  if (!input) return;
  input.focus(),
    input.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
    await (0, _delay.delay)((0, _rulesContract.combobox).searchFocusDelayMs()),
    beforeInput?.();
  let inputPrototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  valueSetter ? valueSetter.call(input, searchText) : input.value = searchText,
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true })),
    await (0, _delay.delay)((0, _rulesContract.combobox).searchSettleDelayMs())
}
async function clearExistingResume(root = document) {
  let resumeInput = getAshbyResumeInput(root),
    fieldEntrySelector = (0, _rulesContract.upload).fieldEntryContainerCss(),
    fieldEntry = resumeInput?.closest(fieldEntrySelector);
  if (!fieldEntry) return false;
  let fileInputs = fieldEntry.querySelectorAll((0, _rulesContract.upload).fileInputCss());
  if (1 !== fileInputs.length || fileInputs[0] !== resumeInput) return false;
  let deleteButtons = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.upload).deleteFileButtonXp(), fieldEntry),
    [deleteButton] = deleteButtons;
  return !(1 !== deleteButtons.length
      || deleteButton?.tagName !== "BUTTON"
      || deleteButton.closest(fieldEntrySelector) !== fieldEntry
      || !fieldEntry.contains(deleteButton)
      || deleteButton.matches(':disabled, [aria-disabled="true"]'))
    && ((0, _cancellation.checkpoint)(),
      deleteButton.click(),
      await (0, _delay.delay)((0, _rulesContract.upload).deleteDelayMs()),
      true)
}
