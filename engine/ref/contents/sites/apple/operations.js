var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getAppleCurrentStepTitle", () => getAppleCurrentStepTitle),
  parcelHelpers.export(exports, "isAppleCoverLetterStep", () => isAppleCoverLetterStep),
  parcelHelpers.export(
    exports,
    "getAppleCoverLetterUploadDom",
    () => getAppleCoverLetterUploadDom
  ),
  parcelHelpers.export(exports, "getAppleCoverLetterStatus", () => getAppleCoverLetterStatus),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillListbox", () => fillListbox),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCustomDropdown", () => fillCustomDropdown),
  parcelHelpers.export(exports, "fillRadioGroup", () => fillRadioGroup),
  parcelHelpers.export(exports, "fillAgreementCheckbox", () => fillAgreementCheckbox),
  parcelHelpers.export(exports, "openDisabilityModal", () => openDisabilityModal),
  parcelHelpers.export(exports, "submitDisabilityModal", () => submitDisabilityModal),
  parcelHelpers.export(exports, "selectManualFillOption", () => selectManualFillOption),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "fillSplitDate", () => fillSplitDate),
  parcelHelpers.export(exports, "preclickAddButtons", () => preclickAddButtons),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "addEmploymentSection", () => addEmploymentSection),
  parcelHelpers.export(exports, "fillSkills", () => fillSkills),
  parcelHelpers.export(exports, "waitPageClean", () => waitPageClean),
  parcelHelpers.export(exports, "blurPage", () => blurPage),
  parcelHelpers.export(exports, "submitHandler", () => submitHandler);
var _choiceMatch = require("~contents/methods/choice-match"),
  _delay = require("~utils/delay"),
  _dom = require("~contents/methods/dom"),
  _checkbox = require("~contents/crawler/utils/checkbox"),
  _xpath = require("~core/xpath"),
  _answer = require("~contents/methods/answer"),
  _observer = require("~contents/methods/observer"),
  _rules = require("~contents/sites/apple/rules"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _typeahead = require("~contents/sites/apple/typeahead"),
  _url = require("~store/url");
function normalizeLabel(label) {
  return label.trim().replace(/\*/g, "").replace(/\(optional\)/gi, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function findElementByLabel(label, elementType = "input") {
  if (!label) return null;
  let normalizedLabel = normalizeLabel(label),
    labelSpans = document.querySelectorAll("span.form-textbox-label");
  for (let labelSpan of Array.from(labelSpans)) {
    let labelText = labelSpan.textContent || "",
      normalizedLabelText = normalizeLabel(labelText);
    if (normalizedLabelText === normalizedLabel) {
      let fieldContainer = labelSpan.parentElement;
      if (!fieldContainer) continue;
      if ("input" === elementType) {
        let inputElement = fieldContainer.querySelector("input, textarea");
        if (inputElement) return inputElement
      } else if ("select" === elementType) {
        let selectElement = fieldContainer.querySelector("select");
        if (selectElement) return selectElement
      } else if ("container" === elementType) return fieldContainer
    }
  }
  return console.warn("[Apple] Could not find element by label:", label),
    null
}
function resolveElementInDom(element, label, elementType = "input") {
  if (document.contains(element)) return element;
  console.warn("[Apple] Element no longer in DOM, attempting to refind by label:", label);
  let refoundElement = findElementByLabel(label, elementType);
  return refoundElement || null
}
function dispatchPointerClickEvents(element) {
  let eventInit = { bubbles: true, cancelable: true, view: window };
  element.dispatchEvent(new PointerEvent("pointerover", eventInit)),
    element.dispatchEvent(new MouseEvent("mouseover", eventInit)),
    element.dispatchEvent(new PointerEvent("pointerenter", eventInit)),
    element.dispatchEvent(new MouseEvent("mouseenter", eventInit)),
    element.dispatchEvent(new PointerEvent("pointerdown", eventInit)),
    element.dispatchEvent(new MouseEvent("mousedown", eventInit)),
    element.dispatchEvent(new PointerEvent("pointerup", eventInit)),
    element.dispatchEvent(new MouseEvent("mouseup", eventInit)),
    element.dispatchEvent(new MouseEvent("click", eventInit))
}
let SUPPORT_FILE_INPUT_ID = "attachfile-resume-supportfile",
  SUPPORT_FILE_CONTAINER_ID = "file-resume-supportfile",
  FILES_AND_LINKS_TITLE_ID = "parsedmodal-review-filesAndLinks-title",
  FILES_AND_LINKS_GROUP_LABEL = "Edit Additional Files & Links",
  SUPPORT_FILE_DESCRIPTION_ID = "resume-supportfile-description",
  SUPPORT_FILE_ROW_SELECTOR = 'li[role="listitem"]',
  SUPPORT_FILE_NAME_ID_PREFIX = "resume-supportfile-text-",
  SUPPORT_FILE_CATEGORY_ID_PREFIX = "resume-supportfile-category-",
  SUPPORT_FILE_REMOVE_ID_PREFIX = "resume-supportfile-remove-",
  COVER_LETTER_CATEGORY_VALUE = "supportingFileCategory-COVLT",
  COVER_LETTER_STEP_TITLE = "profile information";
function normalizeFileName(text) {
  return text?.trim().toLowerCase() || ""
}
function getAppleCurrentStepTitle() {
  return document.querySelector('li.apply-progress-step[aria-current="step"] .apply-progress-label span')?.textContent?.trim()
      .toLowerCase()
    || ""
}
function isAppleCoverLetterStep() {
  return getAppleCurrentStepTitle() === COVER_LETTER_STEP_TITLE
}
function getSupportFileSection() {
  let titleElement = document.getElementById(FILES_AND_LINKS_TITLE_ID),
    supportFileContainer = document.getElementById(SUPPORT_FILE_CONTAINER_ID);
  return titleElement?.closest(".row.pt-30")
    || supportFileContainer?.closest('[role="group"]')
    || document.querySelector(`[role="group"][aria-label="${FILES_AND_LINKS_GROUP_LABEL}"]`)
    || document.getElementById(SUPPORT_FILE_DESCRIPTION_ID)?.closest('[role="group"]')
}
function parseSupportFileRow(row) {
  let fileNameInput = row.querySelector(`input[id^="${SUPPORT_FILE_NAME_ID_PREFIX}"]`),
    categorySelect = row.querySelector(`select[id^="${SUPPORT_FILE_CATEGORY_ID_PREFIX}"]`),
    deleteButton = row.querySelector(`button[id^="${SUPPORT_FILE_REMOVE_ID_PREFIX}"]`);
  return {
    row: row,
    fileNameInput: fileNameInput,
    categorySelect: categorySelect,
    deleteButton: deleteButton,
    fileName: fileNameInput?.value?.trim() || "",
    categoryValue: categorySelect?.value?.trim() || "",
    hasCoverLetterOption: !!categorySelect?.querySelector(`option[value="${COVER_LETTER_CATEGORY_VALUE}"]`)
  }
}
function getAppleCoverLetterUploadDom() {
  let section = getSupportFileSection(),
    uploadedList = section?.querySelector('ul[role="list"]'),
    rows = Array
      .from(uploadedList?.querySelectorAll(SUPPORT_FILE_ROW_SELECTOR) || [])
      .map(rowElement => parseSupportFileRow(rowElement))
      .filter(row => !!row.fileNameInput || !!row.categorySelect || !!row.deleteButton);
  return {
    section: section,
    description: document.getElementById(SUPPORT_FILE_DESCRIPTION_ID),
    input: document.getElementById(SUPPORT_FILE_CONTAINER_ID)
        ?.querySelector(`input[type="file"]#${SUPPORT_FILE_INPUT_ID}`)
      || document.getElementById(SUPPORT_FILE_INPUT_ID),
    uploadedList: uploadedList,
    rows: rows
  }
}
function isCoverLetterSlotReady(uploadDom) {
  let descriptionText = uploadDom.description?.textContent?.toLowerCase() || "",
    titleElement = document.getElementById(FILES_AND_LINKS_TITLE_ID),
    supportFileContainer = document.getElementById(SUPPORT_FILE_CONTAINER_ID);
  return !!titleElement
    && !!supportFileContainer
    && !!uploadDom.section
    && !!uploadDom.input
    && descriptionText.includes("cover letter")
}
function isCompleteSupportFileRow(row) {
  return !!(row?.fileNameInput && row?.deleteButton && row?.categorySelect && row.fileName)
}
function findCoverLetterRow(uploadDom, matchOptions = {}) {
  let expectedFileName = normalizeFileName(matchOptions.expectedFileName),
    reversedRows = [...uploadDom.rows].reverse();
  return reversedRows.find(row => {
      if (!isCompleteSupportFileRow(row) || !row.hasCoverLetterOption) return false;
      let isFileNameMatch = !expectedFileName || normalizeFileName(row.fileName) === expectedFileName;
      return !!isFileNameMatch && (row.categoryValue === COVER_LETTER_CATEGORY_VALUE || !!matchOptions.allowUncategorizedMatch)
    })
    || null
}
function findExistingCoverLetterRow(uploadDom, fileName) {
  let normalizedFileName = normalizeFileName(fileName);
  return [...uploadDom.rows].reverse()
      .find(row => !!isCompleteSupportFileRow(row)
        && !!row.hasCoverLetterOption
        && (row.categoryValue === COVER_LETTER_CATEGORY_VALUE || normalizeFileName(row.fileName) === normalizedFileName))
    || null
}
function isCoverLetterUploadVerified(expectedFileName) {
  let uploadDom = getAppleCoverLetterUploadDom(),
    coverLetterRow = findCoverLetterRow(uploadDom, { expectedFileName: expectedFileName });
  return !!(coverLetterRow
    && isCompleteSupportFileRow(coverLetterRow)
    && coverLetterRow.categoryValue === COVER_LETTER_CATEGORY_VALUE
    && (!expectedFileName || normalizeFileName(coverLetterRow.fileName) === normalizeFileName(expectedFileName)))
}
function getAppleCoverLetterStatus() {
  if (!isAppleCoverLetterStep()) return "";
  let uploadDom = getAppleCoverLetterUploadDom();
  return uploadDom.input && isCoverLetterSlotReady(uploadDom)
    ? uploadDom.input.required || "true" === uploadDom.input.getAttribute("aria-required") ? "required" : "optional"
    : ""
}
async function setCoverLetterCategory(expectedFileName) {
  let coverLetterRow = findCoverLetterRow(
    getAppleCoverLetterUploadDom(),
    { expectedFileName: expectedFileName, allowUncategorizedMatch: true }
  );
  return !!coverLetterRow?.categorySelect
    && !!coverLetterRow.hasCoverLetterOption
    && (coverLetterRow.categorySelect.focus(),
      coverLetterRow.categorySelect.value = COVER_LETTER_CATEGORY_VALUE,
      coverLetterRow.categorySelect.dispatchEvent(new Event("input", { bubbles: true })),
      coverLetterRow.categorySelect.dispatchEvent(new Event("change", { bubbles: true })),
      coverLetterRow.categorySelect.dispatchEvent(new Event("blur", { bubbles: true })),
      await (0, _observer.waitForCondition)(() => isCoverLetterUploadVerified(expectedFileName), {
        timeout: 5e3,
        interval: 100,
        observeTarget: getAppleCoverLetterUploadDom().section || document.body
      }))
}
async function removeExistingCoverLetterRows(fileName) {
  let attempt = 0;
  for (; attempt < 3;) {
    let existingRow = findExistingCoverLetterRow(getAppleCoverLetterUploadDom(), fileName);
    if (!existingRow?.deleteButton) return true;
    existingRow.deleteButton.click();
    let isRemoved = await (0, _observer.waitForCondition)(() => !findExistingCoverLetterRow(getAppleCoverLetterUploadDom(), fileName), {
      timeout: 5e3,
      interval: 100,
      observeTarget: getAppleCoverLetterUploadDom().section || document.body
    });
    if (isRemoved) return true;
    attempt += 1
  }
  return false
}
function setNativeValue(input, value) {
  let prototype = input instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype,
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) {
    valueSetter.call(input, value);
    return
  }
  input.value = value
}
function dispatchInputEvents(input, nextValue, previousValue) {
  let insertedText = nextValue.length > previousValue.length ? nextValue.slice(previousValue.length) : null,
    deletedText = nextValue.length < previousValue.length ? previousValue.slice(nextValue.length) : null,
    eventData = insertedText ?? deletedText ?? "",
    inputType = insertedText ? "insertText" : deletedText ? "deleteContentBackward" : "insertReplacementText";
  try {
    input.dispatchEvent(new InputEvent(
      "beforeinput",
      { data: eventData, inputType: inputType, bubbles: true, cancelable: true }
    ))
  } catch {}
  try {
    input.dispatchEvent(new InputEvent("input", { data: eventData, inputType: inputType, bubbles: true }))
  } catch {
    input.dispatchEvent(new Event("input", { bubbles: true }))
  }
}
async function typeIntoTypeahead(input, text) {
  let clearStepDelayMs = 20,
    typeStepDelayMs = 35,
    inputSteps = (0, _typeahead.buildTypeaheadInputSteps)(input.value || "", text);
  for (let stepValue of inputSteps) {
    let previousValue = input.value || "",
      key = stepValue.length > previousValue.length ? stepValue.slice(-1) : "Backspace";
    input.dispatchEvent(new KeyboardEvent("keydown", { key: key, bubbles: true, cancelable: true })),
      setNativeValue(input, stepValue),
      dispatchInputEvents(input, stepValue, previousValue),
      input.dispatchEvent(new KeyboardEvent("keyup", { key: key, bubbles: true, cancelable: true })),
      await (0, _delay.delay)("" === stepValue ? clearStepDelayMs : typeStepDelayMs)
  }
  input.dispatchEvent(new Event("change", { bubbles: true }))
}
async function commitWithEnter(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })),
    input.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter", bubbles: true, cancelable: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true, cancelable: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.dispatchEvent(new FocusEvent("blur", { bubbles: true })),
    await blurPage(),
    await (0, _delay.delay)(100)
}
async function fillInputTextField(inputElement, value, label) {
  if (!inputElement || "string" != typeof value || !value.trim()) return false;
  let targetInput = inputElement;
  if (label) {
    let refoundInput = resolveElementInDom(inputElement, label, "input");
    if (!refoundInput) return false;
    targetInput = refoundInput
  }
  let isInputEditable = () => targetInput.isConnected
    && !targetInput.matches(":disabled")
    && !targetInput.readOnly
    && "true" !== targetInput.getAttribute("aria-disabled");
  if (!isInputEditable()) return false;
  let probeInput = targetInput.cloneNode();
  return probeInput.value = value,
    !!(probeInput.value === value && probeInput.checkValidity())
      && (targetInput.focus(),
        await (0, _delay.delay)(50),
        !!isInputEditable()
          && (setNativeValue(targetInput, value),
            targetInput.dispatchEvent(new Event("input", { bubbles: true })),
            targetInput.dispatchEvent(new Event("change", { bubbles: true })),
            targetInput.dispatchEvent(new Event("blur", { bubbles: true })),
            await blurPage(),
            await (0, _delay.delay)(50),
            isInputEditable()
              && targetInput.value === value
              && targetInput.checkValidity()
              && "true" !== targetInput.getAttribute("aria-invalid")))
}
async function fillListbox(inputElement, value, label) {
  if (!inputElement || !value) return;
  let targetInput = inputElement;
  if (label) {
    let refoundInput = resolveElementInDom(inputElement, label, "input");
    if (!refoundInput) return;
    targetInput = refoundInput
  }
  let normalizeOptionText = text => text.replace(/\s+/g, " ").trim().toLowerCase(),
    getTypeaheadContainer = () => targetInput.closest(".typeahead-container") || targetInput.parentElement?.closest(".typeahead-container"),
    getOptionButtons = () => {
      let typeaheadContainer = getTypeaheadContainer(),
        listboxId = targetInput.getAttribute("aria-controls") || targetInput.getAttribute("aria-owns"),
        controlledListbox = listboxId ? document.getElementById(listboxId) : null,
        listbox = controlledListbox
          || typeaheadContainer?.querySelector('[role="listbox"], .typeahead-list')
          || document.querySelector('div.typeahead-list, [role="listbox"]');
      return Array.from(listbox?.querySelectorAll('button[role="option"], button.typeahead-button[role="option"]') || [])
    },
    waitForVisibleOptions = async() => {
      let startTime = Date.now(), timeoutMs = 5e3;
      for (; Date.now() - startTime < timeoutMs;) {
        let shownOptions = getOptionButtons().filter(optionButton => null !== optionButton.offsetParent);
        if (shownOptions.length > 0) return shownOptions;
        await (0, _delay.delay)(100)
      }
      return []
    },
    selectOption = async optionButton => {
      optionButton.scrollIntoView({ block: "nearest" }),
        targetInput.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true })),
        await (0, _delay.delay)(50),
        optionButton.focus(),
        optionButton.dispatchEvent(new FocusEvent("focus", { bubbles: true })),
        dispatchPointerClickEvents(optionButton),
        optionButton.click(),
        optionButton.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })),
        optionButton.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true, cancelable: true })),
        targetInput.dispatchEvent(new Event("input", { bubbles: true })),
        targetInput.dispatchEvent(new Event("change", { bubbles: true })),
        targetInput.dispatchEvent(new FocusEvent("blur", { bubbles: true })),
        await blurPage()
    };
  targetInput.scrollIntoView({ behavior: "smooth", block: "center" }),
    dispatchPointerClickEvents(targetInput),
    targetInput.focus(),
    targetInput.dispatchEvent(new FocusEvent("focus", { bubbles: true })),
    await (0, _delay.delay)(100),
    await typeIntoTypeahead(targetInput, value);
  let visibleOptions = await waitForVisibleOptions();
  if (0 === visibleOptions.length) {
    await commitWithEnter(targetInput);
    return
  }
  let normalizedValue = normalizeOptionText(value),
    exactOption = visibleOptions.find(option => {
      let optionText = normalizeOptionText(option.textContent || "");
      return optionText === normalizedValue
    }),
    matchedOption = exactOption
      || visibleOptions.find(option => {
        let optionText = normalizeOptionText(option.textContent || "");
        return (0, _choiceMatch.isExactChoiceMatch)(optionText, normalizedValue)
      }),
    targetOption = matchedOption ?? null;
  targetOption ? (await selectOption(targetOption), await (0, _delay.delay)(300)) : await commitWithEnter(targetInput)
}
async function fillSelectField(selectElement, values, label) {
  if (!selectElement
    || !Array.isArray(values)
    || !values.length
    || values.some(value => "string" != typeof value || !value.trim())) return false;
  let uniqueValues = [...new Set(values.map(value => value.trim().toLowerCase()))];
  if (1 !== uniqueValues.length) return false;
  let targetSelect = label ? resolveElementInDom(selectElement, label, "select") : selectElement;
  if (!targetSelect) return false;
  let isSelectEnabled = () => targetSelect.isConnected
    && !targetSelect.matches(":disabled")
    && "true" !== targetSelect.getAttribute("aria-disabled");
  if (!isSelectEnabled()) return false;
  let targetValue = uniqueValues[0],
    matchingOptions = Array.from(targetSelect.options)
      .filter(option => option.text.trim().toLowerCase() === targetValue || option.value.toLowerCase() === targetValue);
  if (1 !== matchingOptions.length) return false;
  let targetOption = matchingOptions[0],
    isOptionEnabled = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled;
  return !!isOptionEnabled()
    && 1 === Array.from(targetSelect.options).filter(option => option.value === targetOption.value).length
    && (targetSelect.selectedIndex = Array.from(targetSelect.options).indexOf(targetOption),
      targetSelect.dispatchEvent(new Event("input", { bubbles: true })),
      targetSelect.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(100),
      isSelectEnabled()
        && isOptionEnabled()
        && targetOption.selected
        && targetSelect.value === targetOption.value
        && targetSelect.checkValidity()
        && "true" !== targetSelect.getAttribute("aria-invalid"))
}
async function fillCustomDropdown(containerElement, values, label) {
  if (!containerElement || !values || 0 === values.length) return;
  let dropdownContainer = containerElement;
  if (label) {
    let refoundContainer = resolveElementInDom(containerElement, label, "container");
    if (!refoundContainer) return;
    dropdownContainer = refoundContainer
  }
  let targetValue = values[0],
    toggleButton = dropdownContainer.querySelector("button");
  toggleButton && (toggleButton.click(), await (0, _delay.delay)(200));
  let optionInputs = Array.from(dropdownContainer.querySelectorAll("ul li input")),
    matchingInput = optionInputs.find(optionInput => optionInput.value.toLowerCase() === targetValue.toLowerCase());
  matchingInput
    ? (matchingInput.click(), await (0, _delay.delay)(100))
    : toggleButton && (toggleButton.click(), await (0, _delay.delay)(100))
}
async function fillRadioGroup(rule, values) {
  if (!rule.$checkboxs || !values || 0 === values.length) return;
  let normalizeText = text => text.replace(/\s+/g, " ").trim().toLowerCase();
  normalizeText(values[0]);
  let choices = (rule.options || []).map((optionLabel, index) => ({ label: optionLabel, index: index })),
    matchedIndex = _choiceMatch.findExactChoice(choices, values[0], choice => choice.label)?.index;
  if (undefined !== matchedIndex && -1 !== matchedIndex && rule.$checkboxs[matchedIndex]) {
    let radio = rule.$checkboxs[matchedIndex];
    if (!radio.checked) {
      let radioLabel = rule.options?.[matchedIndex] ? rule.$label?.querySelector(`label[for="${radio.id}"]`) : null;
      radio.focus(),
        radio.dispatchEvent(new Event("focus", { bubbles: true })),
        radio.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })),
        radio.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window })),
        radio.click(),
        radio.dispatchEvent(new Event("input", { bubbles: true })),
        radio.dispatchEvent(new Event("change", { bubbles: true })),
        radioLabel && radioLabel.click(),
        await (0, _delay.delay)(100)
    }
  }
}
async function fillAgreementCheckbox() {
  let consentCheckbox = (0, _xpath.getFirstOrderedNode)('.//input[@type="checkbox" and @id="selfdisclosure-active-consent-checkbox-consent"]');
  consentCheckbox && await (0, _checkbox.fillCheckbox)(consentCheckbox, true)
}
async function openDisabilityModal() {
  let existingModal = document.getElementById("selfdisclosure-disabilitymodal-modal");
  if (existingModal) return existingModal;
  let updateFormButton = Array.from(document.querySelectorAll("button"))
    .find(button => button.textContent?.trim() === "Update Form");
  if (!updateFormButton) return null;
  updateFormButton.scrollIntoView({ behavior: "smooth", block: "center" }),
    updateFormButton.click();
  let timeoutMs = 1e4, startTime = Date.now();
  for (; Date.now() - startTime < timeoutMs;) {
    let modal = document.getElementById("selfdisclosure-disabilitymodal-modal");
    if (modal) return await (0, _delay.delay)(500), modal;
    await (0, _delay.delay)(100)
  }
  return null
}
async function submitDisabilityModal() {
  let submitButton = document.getElementById("selfdisclosure-disability-modal-submit-button");
  if (!submitButton) return false;
  submitButton.scrollIntoView({ behavior: "smooth", block: "center" }),
    submitButton.click();
  let timeoutMs = 1e4, startTime = Date.now();
  for (; Date.now() - startTime < timeoutMs;) {
    if (!document.getElementById("selfdisclosure-disabilitymodal-modal"))
      return await (0, _delay.delay)(300), true;
    await (0, _delay.delay)(100)
  }
  return false
}
async function selectManualFillOption() {
  let manualOption = document.getElementById("manualOption");
  if (!manualOption) return;
  manualOption.checked
    || (manualOption.click(),
      manualOption.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(300)),
    await (0, _delay.delay)(200);
  let continueButton = document.getElementById("apply-step-continue-button");
  continueButton && (continueButton.click(), await (0, _delay.delay)(500))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let removeResumeButton = document.getElementById("resume-remove");
  removeResumeButton
    && (removeResumeButton.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })),
      await (0, _delay.delay)(50),
      removeResumeButton.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window })),
      removeResumeButton.click(),
      await (0, _delay.delay)(500));
  let uploadButton = document.getElementById("attachfile-button-resume-fileupload");
  if (!uploadButton) return;
  let fileInput = document.querySelector('input[type="file"][id*="resume"], input[type="file"][name*="resume"]');
  if (fileInput)
    try {
      await (0, _dom.uploadFiles)(
        fileInput,
        await (0, _answer.fetchPdfAsBlob)(resumeInfo),
        updateFieldRequiredStatus,
        updateFilledProgress,
        "Resume/CV"
      )
    } catch (error) {
      console.error("[Apple] Resume upload failed:", error)
    }
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  if (!isAppleCoverLetterStep())
    return console.warn("[Apple] Cover letter upload skipped: current step is not Profile Information"),
      false;
  let uploadDom = getAppleCoverLetterUploadDom();
  if (!isCoverLetterSlotReady(uploadDom) || !uploadDom.input)
    return console.warn("[Apple] Cover letter upload aborted: supportfile slot is not ready"),
      false;
  let expectedFileName = `${coverLetter.coverLetterName}.pdf`,
    isExistingRemoved = await removeExistingCoverLetterRows(expectedFileName);
  if (!isExistingRemoved) return console.warn("[Apple] Existing cover letter row could not be removed"),
    false;
  await (0, _dom.uploadFiles)(
    uploadDom.input,
    await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
    updateFieldRequiredStatus,
    updateFilledProgress,
    "Cover Letter",
    "required" === getAppleCoverLetterStatus()
  );
  let hasUploadedRow = await (0, _observer.waitForCondition)(
    () => {
      let currentDom = getAppleCoverLetterUploadDom(),
        uploadedRow = findCoverLetterRow(
          currentDom,
          { expectedFileName: expectedFileName, allowUncategorizedMatch: true }
        );
      return !!(uploadedRow
        && isCompleteSupportFileRow(uploadedRow)
        && normalizeFileName(uploadedRow.fileName) === normalizeFileName(expectedFileName))
    },
    {
      timeout: 8e3,
      interval: 100,
      observeTarget: uploadDom.section || document.body
    }
  );
  if (!hasUploadedRow)
    return console.warn("[Apple] Cover letter upload did not produce a supportfile success row"),
      false;
  let isCategorySet = await setCoverLetterCategory(expectedFileName);
  if (!isCategorySet)
    return console.warn(
      "[Apple] Cover letter category was not set to Cover Letter",
      { expectedFileName: expectedFileName, dom: getAppleCoverLetterUploadDom() }
    ),
      false;
  let isVerified = await (0, _observer.waitForCondition)(() => isCoverLetterUploadVerified(expectedFileName), {
    timeout: 5e3,
    interval: 100,
    observeTarget: uploadDom.section || document.body
  });
  return isVerified
    || console.warn(
      "[Apple] Cover letter upload did not reach verified success state",
      { expectedFileName: expectedFileName, dom: getAppleCoverLetterUploadDom() }
    ),
    isVerified
}
async function fillSplitDate(rule, value) {
  let year, month;
  if ("string" != typeof value || !value.trim()) return false;
  let isoMatch = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value.trim());
  if (isoMatch) {
    let isoYear = Number(isoMatch[1]),
      isoMonth = Number(isoMatch[2]),
      isoDay = Number(isoMatch[3] || "1"),
      isoDate = new Date(Date.UTC(isoYear, isoMonth - 1, isoDay));
    if (isoDate.getUTCFullYear() !== isoYear || isoDate.getUTCMonth() !== isoMonth - 1 || isoDate.getUTCDate() !== isoDay) return false;
    year = isoMatch[1], month = isoMatch[2]
  } else {
    let monthAbbreviations = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
      monthNameMatch = /^([A-Za-z]+)\s+(?:(\d{1,2}),?\s+)?(\d{4})$/.exec(value.trim());
    if (monthNameMatch
      && !/^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/i.test(monthNameMatch[1]))
      return false;
    let slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim()),
      monthNumber = monthNameMatch
        ? monthAbbreviations.indexOf(monthNameMatch[1].slice(0, 3).toLowerCase()) + 1
        : slashMatch ? Number(slashMatch[1]) : 0,
      dayNumber = monthNameMatch ? Number(monthNameMatch[2] || "1") : slashMatch ? Number(slashMatch[2]) : 0,
      yearNumber = monthNameMatch ? Number(monthNameMatch[3]) : slashMatch ? Number(slashMatch[3]) : 0,
      parsedDate = new Date(Date.UTC(yearNumber, monthNumber - 1, dayNumber));
    if (!monthNumber
      || parsedDate.getUTCFullYear() !== yearNumber
      || parsedDate.getUTCMonth() !== monthNumber - 1
      || parsedDate.getUTCDate() !== dayNumber) return false;
    month = String(monthNumber).padStart(2, "0"),
      year = String(yearNumber)
  }
  let input = rule.$input,
    fieldset = input?.closest("fieldset"),
    monthSelect = fieldset?.querySelector('select[name="Month"]'),
    yearSelect = fieldset?.querySelector('select[name="Year"]');
  if (!monthSelect || !yearSelect) return false;
  let canSelectOption = (select, optionValue) => {
    let matchingOptions = Array.from(select.options)
      .filter(option => option.text.trim().toLowerCase() === optionValue.toLowerCase()
        || option.value.toLowerCase() === optionValue.toLowerCase());
    return select.isConnected
      && !select.matches(":disabled")
      && "true" !== select.getAttribute("aria-disabled")
      && 1 === matchingOptions.length
      && !matchingOptions[0].disabled
      && !matchingOptions[0].closest("optgroup")?.disabled
  };
  return !!(canSelectOption(monthSelect, month)
      && canSelectOption(yearSelect, year)
      && await fillSelectField(monthSelect, [month])
      && canSelectOption(yearSelect, year)
      && await fillSelectField(yearSelect, [year]))
    && canSelectOption(monthSelect, month)
    && monthSelect.value === month
    && canSelectOption(yearSelect, year)
    && yearSelect.value === year
    && monthSelect.checkValidity()
    && yearSelect.checkValidity()
}
function getEducationSection() {
  return document.getElementById("parsedmodal-review-education-title")
}
function getEmploymentSection() {
  return document.getElementById("parsedmodal-review-employments-title")
}
async function preclickAddButtons() {
  let educationSection = getEducationSection();
  educationSection
    && (await removeExistingEducationSections(),
      0 === countEducationSections() && (await addEducationSection(), await (0, _delay.delay)(500)));
  let employmentSection = getEmploymentSection();
  employmentSection
    && (await removeExistingEmploymentSections(),
      0 === countEmploymentSections() && (await addEmploymentSection(), await (0, _delay.delay)(500)))
}
async function removeExistingEducationSections() {
  let removeButtons = document.querySelectorAll('[id*="remove-education"]');
  for (let removeButton of Array.from(removeButtons))
    removeButton.click(), await (0, _delay.delay)(300)
}
async function removeExistingEmploymentSections() {
  let removeButtons = document.querySelectorAll('[id*="remove-employment"]');
  for (let removeButton of Array.from(removeButtons))
    removeButton.click(), await (0, _delay.delay)(300)
}
function countEducationSections() {
  let educationSection = getEducationSection();
  return educationSection ? educationSection.querySelectorAll('[id^="parsedmodal-edu-form-"]').length : 0
}
function countEmploymentSections() {
  let employmentSection = getEmploymentSection();
  if (!employmentSection) return 0;
  let employmentGroup = employmentSection.querySelector('[role="group"][aria-label="Edit Employment Summary"]');
  if (!employmentGroup) return 0;
  let fieldsets = employmentGroup.querySelectorAll("fieldset"),
    employmentCount = 0;
  return fieldsets.forEach(fieldset => {
    let legend = fieldset.querySelector("legend");
    legend && legend.textContent?.includes("Edit Employment") && employmentCount++
  }),
    employmentCount
}
async function addEducationSection() {
  let addButtons = document.querySelectorAll('[id*="add-education"]'),
    lastAddButton = addButtons[addButtons.length - 1];
  lastAddButton && (lastAddButton.click(), await (0, _delay.delay)(500))
}
async function addEmploymentSection() {
  let addButtons = document.querySelectorAll('[id*="add-employment"]'),
    lastAddButton = addButtons[addButtons.length - 1];
  lastAddButton && (lastAddButton.click(), await (0, _delay.delay)(500))
}
async function fillSkills(skills) {
  let skillList = (Array.isArray(skills) ? skills : [skills])
    .flatMap(rawSkill => String(rawSkill ?? "").split(/[,\n]/))
    .map(skillPart => skillPart.trim())
    .filter(Boolean);
  if (0 === skillList.length) return;
  let skillsInputId = "apply-skills-typeahead-suggestion-textbox",
    skillsInput = document.getElementById(skillsInputId);
  if (!skillsInput) return;
  for (let skill of skillList)
    skill
      && (skillsInput.click(),
        skillsInput.focus(),
        await (0, _delay.delay)(200),
        setNativeValue(skillsInput, skill),
        skillsInput.dispatchEvent(new Event("input", { bubbles: true })),
        await (0, _delay.delay)(400),
        skillsInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })),
        skillsInput.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter", bubbles: true, cancelable: true })),
        skillsInput.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true, cancelable: true })),
        skillsInput.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(500),
        skillsInput.value
          && (setNativeValue(skillsInput, ""),
            skillsInput.dispatchEvent(new Event("input", { bubbles: true })),
            await (0, _delay.delay)(200)));
  let rateSkillsButton = (0, _xpath.getFirstOrderedNode)('.//button[@id="rate-skills-button"]');
  rateSkillsButton && (rateSkillsButton.click(), await (0, _delay.delay)(500))
}
async function waitPageClean() {
  let timeoutMs = 1e4, startTime = Date.now();
  for (; Date.now() - startTime < timeoutMs;) {
    if (document.getElementById("apply-profileInformation-form")) {
      await (0, _delay.delay)(500);
      return
    }
    await (0, _delay.delay)(200)
  }
}
async function blurPage() {
  let blurTarget = document.getElementById("apply-profileInformation-form") || document.body;
  blurTarget.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(50),
    blurTarget.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window })),
    blurTarget.click()
}
async function submitHandler(autofillSnapshot, reportingFields) {
  let submitSnapshot = (0, _rules.getFormSnapshot)(),
    { education: submitEducation, employment: submitEmployment, ...submitRest } = submitSnapshot,
    { education: autofillEducation, employment: autofillEmployment, ...autofillRest } = autofillSnapshot;
  (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)({
    ...reportingFields ? { fields: reportingFields } : {},
    formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
    autofillSnapshot: autofillRest,
    submitSnapshot: submitRest,
    additionalAutofillData: { education: autofillEducation, employment: autofillEmployment },
    additionalSubmitData: { education: submitEducation, employment: submitEmployment },
    source: "apple"
  })
}
