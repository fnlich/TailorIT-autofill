var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsCoverLetterStatus",
    () => getSuccessFactorsCoverLetterStatus
  ),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(
    exports,
    "clearSuccessFactorsDateInput",
    () => clearSuccessFactorsDateInput
  ),
  parcelHelpers.export(exports, "simulateTyping", () => simulateTyping),
  parcelHelpers.export(exports, "resolveSelectTarget", () => resolveSelectTarget),
  parcelHelpers.export(exports, "fillCountryCombobox", () => fillCountryCombobox),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(
    exports,
    "resolveSuccessFactorsProfileDialog",
    () => resolveSuccessFactorsProfileDialog
  ),
  parcelHelpers.export(
    exports,
    "waitForSuccessFactorsProfileRebuild",
    () => waitForSuccessFactorsProfileRebuild
  ),
  parcelHelpers.export(
    exports,
    "hasSuccessFactorsResumeUploadSurface",
    () => hasSuccessFactorsResumeUploadSurface
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(
    exports,
    "captureSuccessFactorsExperienceRows",
    () => captureSuccessFactorsExperienceRows
  ),
  parcelHelpers.export(
    exports,
    "cleanupSuccessFactorsParsedExperienceRows",
    () => cleanupSuccessFactorsParsedExperienceRows
  ),
  parcelHelpers.export(exports, "preclickAddButtons", () => preclickAddButtons),
  parcelHelpers.export(
    exports,
    "hasSuccessFactorsRepeatableSurface",
    () => hasSuccessFactorsRepeatableSurface
  ),
  parcelHelpers.export(exports, "expandForm", () => expandForm),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "fillSkills", () => fillSkills),
  parcelHelpers.export(exports, "submitHandler", () => submitHandler);
var _messaging = require("@plasmohq/messaging"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _formSettle = require("~contents/methods/form-settle"),
  _observer = require("~contents/methods/observer"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _enums = require("~core/enums"),
  _ui5Fields = require("./ui5-fields"),
  _controlOwner = require("./control-owner"),
  _ui5Upload = require("./ui5-upload"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _url = require("~store/url"),
  _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _usStateCandidates = require("../us-state-candidates"),
  _stateCandidates = require("./state-candidates"),
  _countryLabels = require("./country-labels"),
  _countryCandidates = require("./country-candidates"),
  _countryOptions = require("./country-options"),
  _addressScope = require("./address-scope"),
  _checkboxAnswer = require("./checkbox-answer"),
  _cpkcVisibleAnswer = require("./cpkc-visible-answer"),
  _applicantInput = require("./applicant-input"),
  _fieldValidation = require("./field-validation"),
  _rules = require("./rules"),
  _selectOptions = require("./select-options");
let RESUME_FIELD_LABEL = "Resume / CV",
  COVER_LETTER_FIELD_LABEL = "Cover Letter",
  EDUCATION_SECTION_KEYWORDS = ["education", "educational background", "higher education", "formal education"],
  EXPERIENCE_SECTION_KEYWORDS = [
    "experience", "work experience", "work history", "employment history", "previous work experience",
    "previous work history", "employment", "previous employment"
  ],
  IMMEDIATE_START_DATE_VALUES = new Set(["immediately", "asap", "as soon as possible"]);
function toSuccessFactorsDateValue(dateValue) {
  let normalizedDateValue = dateValue.trim().toLowerCase();
  if (IMMEDIATE_START_DATE_VALUES.has(normalizedDateValue)) return (0, _dayjsDefault.default)().format("MM/DD/YYYY");
  let parsedDate = (0, _dayjsDefault.default)(dateValue);
  return parsedDate.isValid()
    ? parsedDate.format("MM/DD/YYYY")
    : (console.warn("[fillInputTextField] Date value is not a date, leaving the field unchanged"),
      null)
}
function dispatchFieldEvent(element, eventType) {
  element.dispatchEvent(new Event(eventType, { bubbles: true, composed: true }))
}
function normalizeLabelText(text) {
  return (text || "")
    .replace(/\u00a0/g, " ")
    .replace(/\*/g, " ")
    .replace(/\s*:\s*$/g, "")
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
function normalizeKeywordText(text) {
  return normalizeLabelText(text)
}
function includesAnyKeyword(text, keywords) {
  let normalizedText = normalizeKeywordText(text);
  return keywords.some(keyword => normalizedText.includes(normalizeKeywordText(keyword)))
}
function compactLabelText(text) {
  return normalizeLabelText(text).replace(/[^a-z0-9]/g, "")
}
function isAttachmentLabelMatch(actualLabel, expectedLabel) {
  let compactActual = compactLabelText(actualLabel),
    compactExpected = compactLabelText(expectedLabel);
  if (!compactActual || !compactExpected) return false;
  let resumeAliases = new Set(["resume", "resumecv"]);
  if (resumeAliases.has(compactExpected)) return resumeAliases.has(compactActual);
  let coverLetterAliases = new Set(["coverletter"]);
  return coverLetterAliases.has(compactExpected) ? coverLetterAliases.has(compactActual) : compactActual === compactExpected
}
function isElementVisible(element) {
  if (!(element instanceof HTMLElement)
    || element.classList.contains("displayNone")
    || "true" === element.getAttribute("aria-hidden"))
    return false;
  let computedStyle = window.getComputedStyle(element);
  return "none" !== computedStyle.display && "hidden" !== computedStyle.visibility
}
function findAttachmentField(attachmentLabel) {
  return Array.from(document.querySelectorAll(".RCMFormField.attachmentField, .RCMFormField.rcmFormElement.attachmentField"))
      .find(field => {
        let fieldLabelText = field.querySelector(".rcmFormFieldLabel")?.textContent;
        return isAttachmentLabelMatch(fieldLabelText, attachmentLabel)
      })
    || null
}
function findAttachmentDeleteButton(container) {
  if (!container) return null;
  let candidates = Array.from(container.querySelectorAll('button, a, span[role="button"], div[role="button"], [title], [aria-label]'));
  return candidates.find(candidate => {
      let candidateText = normalizeLabelText([
          candidate.textContent,
          candidate.getAttribute("title"),
          candidate.getAttribute("aria-label"),
          candidate.getAttribute("onclick")
        ].filter(Boolean)
        .join(" "));
      return isElementVisible(candidate) && /delete|remove/.test(candidateText)
    })
    || null
}
function getElementActionText(element) {
  return normalizeLabelText([
      element.textContent,
      element.getAttribute("title"),
      element.getAttribute("aria-label"),
      element.getAttribute("id")
    ].filter(Boolean)
    .join(" "))
}
function isDeleteActionElement(element) {
  return element.classList.contains("removeAttachments")
    || element.classList.contains("glyphicon-trash")
    || !!element.querySelector(".removeAttachments, .glyphicon-trash")
    || /\b(delete|remove)\b/.test(getElementActionText(element))
}
function isAttachActionElement(element) {
  return !(!isElementVisible(element) || isDeleteActionElement(element))
    && (element.classList.contains("addAttachments")
      || element.classList.contains("glyphicon-plus-sign")
      || !!element.querySelector(".addAttachments, .glyphicon-plus-sign")
      || /\b(upload|attach|add)\b/.test(getElementActionText(element)))
}
function getAttachmentFieldParts(attachmentLabel, container = findAttachmentField(attachmentLabel)) {
  let labelElement = container?.querySelector(".rcmFormFieldLabel"),
    attachButton = container?.querySelector('[id$="_attach"]'),
    actionButton = Array.from(container?.querySelectorAll('.attachActions [role="button"], .attachActions, [id$="_attachIcon"]') || [])
        .find(isAttachActionElement)
      || null,
    successIcon = container?.querySelector('[id$="_attachSuccess"]'),
    downloadLabel = container?.querySelector('[id$="_attachDownloadLabel"]'),
    downloadLink = downloadLabel?.querySelector("a"),
    uploadedFileName = downloadLabel?.querySelector('[id$="_attachDownloadLabelLink"]') || downloadLink || downloadLabel,
    deleteButton = findAttachmentDeleteButton(container);
  return {
    container: container,
    label: labelElement,
    actionButton: actionButton,
    attachButton: attachButton,
    successIcon: successIcon,
    downloadLabel: downloadLabel,
    downloadLink: downloadLink,
    uploadedFileName: uploadedFileName,
    deleteButton: deleteButton
  }
}
function hasUploadedAttachment(attachment) {
  if (!attachment.container
    || !isElementVisible(attachment.downloadLabel)
    || Array.from(attachment.container.querySelectorAll(".attachLoading")).some(isElementVisible))
    return false;
  let uploadedFileName = attachment.uploadedFileName?.textContent?.trim();
  return !!uploadedFileName
    && (!!attachment.attachButton?.classList.contains("successBtn")
      || !!attachment.container.querySelector(".removeAttachments")
      || !!attachment.downloadLink)
}
function isElementTreeVisible(element) {
  if (!element || false === element.isConnected) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement)
    if (null !== ancestor.getAttribute("hidden") || !isElementVisible(ancestor)) return false;
  return true
}
function isCoverLetterUploadConfirmed(expectedFileName, expectedSlot) {
  let coverLetterFields = Array.from(document.querySelectorAll(".RCMFormField.attachmentField, .RCMFormField.rcmFormElement.attachmentField"))
    .filter(field => isAttachmentLabelMatch(
        field.querySelector(".rcmFormFieldLabel")?.textContent,
        COVER_LETTER_FIELD_LABEL
      )
      && isElementTreeVisible(field)
      && (!expectedSlot?.fieldId || field.id === expectedSlot.fieldId)
      && (!expectedSlot?.form || field.closest("form") === expectedSlot.form));
  if (1 !== coverLetterFields.length) return false;
  let attachment = getAttachmentFieldParts(COVER_LETTER_FIELD_LABEL, coverLetterFields[0]);
  if (!attachment.container
    || !isElementTreeVisible(attachment.downloadLabel)
    || !isElementTreeVisible(attachment.uploadedFileName)) return false;
  let uploadedFileName = attachment.uploadedFileName?.textContent?.trim();
  return !(!uploadedFileName
      || expectedFileName && uploadedFileName !== expectedFileName
      || Array.from(attachment.container.querySelectorAll(".attachLoading")).some(isElementTreeVisible)
      || "true" === attachment.container.getAttribute("aria-invalid")
      || Array.from(attachment.container.querySelectorAll('.rcmValidationMsgArea, .error, .errorMessage, [aria-invalid="true"]'))
        .some(validationElement => isElementTreeVisible(validationElement)
          && ("true" === validationElement.getAttribute("aria-invalid") || !!validationElement.textContent?.trim())))
    && (!!attachment.attachButton?.classList.contains("successBtn") && isElementTreeVisible(attachment.attachButton)
      || Array.from(attachment.container.querySelectorAll(".removeAttachments")).some(isElementTreeVisible)
      || isElementTreeVisible(attachment.downloadLink))
}
function findProfileCoverLetterUpload() {
  let summaryContainers = Array.from(document.querySelectorAll(".candidate_summary_details, .candidate_summary, .candProfileUpperRight")),
    coverLetterContainer = summaryContainers.find(summary => {
        let summaryText = getElementActionText(summary);
        return summaryText.includes("cover letter")
          && (summaryText.includes("upload cover letter")
            || summaryText.includes("attach your cover letter")
            || summaryText.includes("cover letter is not on file"))
      })
      || null;
  if (!coverLetterContainer) return { container: null, actionButton: null };
  let uploadButtons = Array.from(coverLetterContainer.querySelectorAll('a[title="Upload Cover Letter"], a[aria-label="Upload Cover Letter"], a[id$="_uploadButton"][role="button"], a[role="button"]'))
      .filter(uploadCandidate => {
        let buttonText = getElementActionText(uploadCandidate);
        return buttonText.includes("upload cover letter")
          || buttonText.includes("attach your cover letter")
          || buttonText.includes("uploadbutton")
      }),
    actionButton = uploadButtons.find(uploadButton => uploadButton.id.endsWith("_uploadButton"))
      || uploadButtons.find(visibleButton => isElementVisible(visibleButton))
      || null;
  return { container: coverLetterContainer, actionButton: actionButton }
}
function findFallbackFileInput() {
  let fileInputs = Array.from(document.querySelectorAll('input[type="file"], input[type="file"].fileUpload, input[type="file"][name="fileData1"]'))
    .filter(input => input.isConnected && !input.disabled);
  return fileInputs.find(fileInput => fileInput.classList.contains("fileUpload") || "fileData1" === fileInput.name)
    || fileInputs.at(-1)
    || null
}
function findAttachmentFileInput(attachmentLabel) {
  let attachmentField = findAttachmentField(attachmentLabel),
    fileInput = attachmentField?.querySelector('input[type="file"]');
  return fileInput || findFallbackFileInput()
}
function findUploadSubmitButton() {
  return document.querySelector('button[title="Upload"][name="Upload"][type="button"]')
}
function normalizeSectionText(text) {
  return (text || "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim().toLowerCase()
}
function matchesSectionKeywords(text, sectionType) {
  let normalizedText = normalizeSectionText(text);
  return "education" === sectionType
    ? EDUCATION_SECTION_KEYWORDS.some(educationKeyword => normalizedText.includes(normalizeSectionText(educationKeyword)))
    : EXPERIENCE_SECTION_KEYWORDS.some(experienceKeyword => normalizedText.includes(normalizeSectionText(experienceKeyword)))
}
function getSectionHeadingText(section) {
  let headingText = section.querySelector(".rcmFormSectionTopBar")?.textContent || section.querySelector("h2")?.textContent || "",
    ariaLabelText = Array
      .from(section.querySelectorAll(".hiddenAriaContent[aria-label]"))
      .map(hiddenLabel => hiddenLabel.getAttribute("aria-label") || "")
      .join(" ");
  return`${headingText} ${ariaLabelText}`
}
function isCareerSection(section) {
  let headingText = section.querySelector(".rcmFormSectionTopBar")?.textContent
    || section.getAttribute("aria-label")
    || section.querySelector("h2")?.textContent
    || "";
  return "career" === normalizeSectionText(headingText)
}
function findFormSection(sectionType) {
  let sections = Array.from(document.querySelectorAll(".rcmFormSection"));
  return sections.find(section => "experience" === sectionType && isCareerSection(section)
      || matchesSectionKeywords(getSectionHeadingText(section), sectionType))
    || null
}
function shouldHandleRepeatableSection(sectionType) {
  let hasStructuredSections = document.querySelectorAll(".rcmFormSection").length > 0;
  return !hasStructuredSections || !!findFormSection(sectionType)
}
function getStructuredSectionLabels() {
  return Array
    .from(document.querySelectorAll(".rcmFormSection"))
    .map(section => getSectionHeadingText(section).replace(/\s+/g, " ").trim())
    .filter(Boolean)
}
function getSectionRowCount(section) {
  let rowComponents = section.querySelectorAll(".rcmSectionComponent");
  if (rowComponents.length > 0) return rowComponents.length;
  let sectionText = normalizeSectionText(section.textContent);
  if (sectionText.includes("there are no items in this section")) return 0;
  let spanTexts = Array.from(section.querySelectorAll("span")).map(span => span.textContent || "");
  if (spanTexts.some(spanText => normalizeSectionText(spanText).includes("there are no items in this section"))) return 0;
  let rowCountText = spanTexts.find(candidateText => /section\s+(?:with|has)\s+\d+\s+rows?/i.test(candidateText)),
    rowCountMatch = rowCountText?.match(/section\s+(?:with|has)\s+(\d+)\s+rows?/i);
  return rowCountMatch ? parseInt(rowCountMatch[1], 10) : null
}
function findSectionAddRowButton(sectionType) {
  let section = findFormSection(sectionType);
  return section ? section.querySelector('[id$="_addRowBtn"], .addRowButton, [role="button"][title="Add new row"]') : null
}
function getButtonLabelText(element) {
  return normalizeSectionText([element.textContent, element.getAttribute("aria-label"), element.getAttribute("title")].filter(Boolean)
    .join(" "))
}
function isSectionAddButton(button, sectionType) {
  let buttonText = getButtonLabelText(button);
  return !!buttonText.includes("add") && matchesSectionKeywords(buttonText, sectionType)
}
function findSectionAddLinkButton(sectionType) {
  let buttons = Array.from(document.querySelectorAll('a[role="button"]'));
  return buttons.find(button => isSectionAddButton(button, sectionType)) || null
}
function clickAttachmentActionButton(attachmentLabel) {
  let attachment = getAttachmentFieldParts(attachmentLabel);
  return !!attachment.actionButton && (attachment.actionButton.click(), true)
}
function clickCoverLetterAttachAction() {
  if (clickAttachmentActionButton(COVER_LETTER_FIELD_LABEL)) return true;
  let profileUpload = findProfileCoverLetterUpload();
  return !!profileUpload.actionButton && (profileUpload.actionButton.click(), true)
}
async function waitForAttachmentFileInput(attachmentLabel) {
  let isFileInputReady = await (0, _observer.waitForCondition)(
    () => !!findAttachmentFileInput(attachmentLabel),
    { timeout: 4e3, interval: 100, observeTarget: document.body }
  );
  return isFileInputReady ? findAttachmentFileInput(attachmentLabel) : null
}
function isMarkedRequired(element) {
  return !!element
    && (null !== element.getAttribute("required")
      || "true" === element.getAttribute("aria-required")
      || element.getAttribute("title")?.trim().toLowerCase() === "required")
}
function getSuccessFactorsCoverLetterStatus() {
  let attachmentField = getAttachmentFieldParts(COVER_LETTER_FIELD_LABEL),
    profileUpload = findProfileCoverLetterUpload(),
    hasAttachmentField = !!attachmentField.container
      && (!!attachmentField.actionButton
        || !!attachmentField.attachButton
        || !!attachmentField.successIcon
        || !!attachmentField.downloadLabel),
    hasProfileUpload = !!profileUpload.container && !!profileUpload.actionButton;
  if (hasAttachmentField) {
    let{ container: container, label: fieldLabel, actionButton: actionButton, attachButton: attachButton } = attachmentField,
      isRequired = !!fieldLabel?.textContent?.includes("*")
        || !!fieldLabel?.querySelector(".required, .requiredAccessible")
        || [
          container,
          fieldLabel,
          actionButton,
          attachButton,
          ...Array.from(container.querySelectorAll('input[type="file"]'))
        ].some(isMarkedRequired);
    return isRequired ? "required" : "optional"
  }
  return hasProfileUpload ? isMarkedRequired(profileUpload.actionButton) ? "required" : "optional" : ""
}
async function fillInputTextField(input, value) {
  try {
    if (!input || false === input.isConnected || input.disabled || input.matches?.(":disabled") || input.readOnly)
      return console.warn("[fillInputTextField] Invalid input element"),
        false;
    let datePickerHost = findUI5DatePickerHost(input),
      isDateInput = "Date Input" === input.getAttribute("aria-roledescription") || !!datePickerHost,
      valueToFill = value;
    if (isDateInput) {
      let formattedDate = toSuccessFactorsDateValue(value);
      if (null === formattedDate) return false;
      if (valueToFill = formattedDate, datePickerHost) {
        let formatResponse;
        let parsedDate = (0, _dayjsDefault.default)(formattedDate),
          markerId = `ti-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        datePickerHost.setAttribute("data-ti-clear-date", markerId);
        try {
          formatResponse = await (0, _messaging.sendToBackground)({
              name: "clearSuccessFactorsDatePicker",
              body: {
                markerId: markerId,
                action: "format",
                date: {
                  year: parsedDate.year(),
                  month: parsedDate.month() + 1,
                  day: parsedDate.date()
                }
              }
            })
            .catch(() => null)
        } finally {
          datePickerHost.removeAttribute("data-ti-clear-date")
        }
        if (formatResponse?.status !== "formatted"
          || !formatResponse.value.trim()
          || false === input.isConnected
          || input.disabled
          || input.readOnly
          || findUI5DatePickerHost(input) !== datePickerHost)
          return false;
        valueToFill = formatResponse.value
      }
    }
    if (!(0, _fieldValidation.isSuccessFactorsTextWithinLimits)(input, valueToFill)) return false;
    let originalForm = input.closest?.("form"),
      originalParent = input.parentElement,
      originalDocument = input.ownerDocument,
      isPlainTextInput = !isDateInput
        && !!originalForm
        && input.getRootNode?.() === originalDocument
        && ("TEXTAREA" === input.tagName
          || ["text", "email", "url"].includes((input.getAttribute("type") || "text").toLowerCase()))
        && !input.getAttribute("role")
        && !input.getAttribute("aria-roledescription")
        && !input.getAttribute("pattern")
        && !input.getAttribute("inputmode")
        && !input.closest?.(".sfCascadingPicklist");
    if (isPlainTextInput) {
      let isInputStable = () => true === input.isConnected
        && input.ownerDocument === originalDocument
        && input.closest("form") === originalForm
        && input.parentElement === originalParent
        && !input.disabled
        && !input.readOnly;
      if (input.focus(),
        !isInputStable()
          || (input.value = "",
            dispatchFieldEvent(input, "input"),
            !isInputStable())
          || (input.value = valueToFill,
            dispatchFieldEvent(input, "input"),
            dispatchFieldEvent(input, "change"),
            !isInputStable()))
        return false;
      return input.blur(),
        await (0, _delay.delay)(200),
        isInputStable() && (0, _fieldValidation.isSuccessFactorsTextCommitted)(input, valueToFill)
    }
    input.focus(),
      await (0, _delay.delay)(100),
      input.value = "",
      dispatchFieldEvent(input, "input"),
      await (0, _delay.delay)(100),
      input.value = valueToFill,
      dispatchFieldEvent(input, "input"),
      dispatchFieldEvent(input, "change"),
      await (0, _delay.delay)(100),
      input.blur(),
      await (0, _delay.delay)(100);
    let ui5Host = findUI5DatePickerHost(input) || (0, _controlOwner.getSuccessFactorsUI5Host)(input);
    if (ui5Host) {
      let isValueCommitted = () => (0, _fieldValidation.isSuccessFactorsTextCommitted)(input, valueToFill)
        && ui5Host.getAttribute("value") === valueToFill
        && [ui5Host, (0, _controlOwner.getSuccessFactorsUI5Host)(input)].every(host => !["negative", "error"].includes(host?.getAttribute("value-state")?.toLowerCase() || ""));
      return await (0, _observer.waitForCondition)(
        () => false === input.isConnected || isValueCommitted(),
        { timeout: 1500, interval: 50, observeTarget: ui5Host }
      ),
        isValueCommitted()
    }
    return (0, _fieldValidation.isSuccessFactorsTextCommitted)(input, valueToFill)
  } catch (error) {
    return console.warn("[fillInputTextField] Error:", error), false
  }
}
let UI5_DATE_PICKER_TAGS = new Set(["UI5-DATE-PICKER-XWEB-CALENDAR-WIDGET", "UI5-DATE-PICKER-XWEB-DYNAMIC-CONTENT"]);
function findUI5DatePickerHost(element) {
  let current = element;
  for (; current;) {
    if (UI5_DATE_PICKER_TAGS.has(current.tagName)) return current;
    let rootNode = "function" == typeof current.getRootNode ? current.getRootNode() : null;
    current = rootNode?.host ?? null
  }
  return null
}
async function clearSuccessFactorsDateInput(input) {
  if (!input || false === input.isConnected) return false;
  let datePickerHost = findUI5DatePickerHost(input);
  if (datePickerHost) {
    if (!datePickerHost.getAttribute("value")) return true;
    let markerId = `ti-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    datePickerHost.setAttribute("data-ti-clear-date", markerId);
    let clearResponse = await (0, _messaging.sendToBackground)({ name: "clearSuccessFactorsDatePicker", body: { markerId: markerId } })
      .catch(() => null);
    return datePickerHost.removeAttribute("data-ti-clear-date"),
      clearResponse?.status === "cleared"
  }
  return !input.value
    || (input.focus(),
      await (0, _delay.delay)(100),
      input.value = "",
      dispatchFieldEvent(input, "input"),
      dispatchFieldEvent(input, "change"),
      await (0, _delay.delay)(100),
      input.blur(),
      "" === input.value)
}
function simulateTyping(input, text, shouldContinue) {
  if (shouldContinue?.() === false || (input.focus(), shouldContinue?.() === false)) return false;
  input.value = "";
  for (let i = 0; i < text.length; i++) {
    if (shouldContinue?.() === false) return false;
    let character = text[i],
      typedValue = text.slice(0, i + 1),
      isLetter = 1 === character.length && /[a-zA-Z]/.test(character),
      keyCode = isLetter ? `Key${character.toUpperCase()}` : "Unidentified";
    if (input.dispatchEvent(new KeyboardEvent("keydown", { key: character, code: keyCode, bubbles: true, cancelable: true })),
      shouldContinue?.() === false
        || (input.value = typedValue,
          input.dispatchEvent(new InputEvent("input", { data: character, inputType: "insertText", bubbles: true })),
          shouldContinue?.() === false))
      return false;
    input.dispatchEvent(new KeyboardEvent("keyup", { key: character, code: keyCode, bubbles: true, cancelable: true }))
  }
  return shouldContinue?.() !== false
}
function getComboboxItems(listbox) {
  return (0, _selectOptions.getSuccessFactorsComboboxItems)(listbox)
}
function normalizeOptionText(text) {
  return text.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ")
}
function compactOptionText(text) {
  return normalizeOptionText(text).replace(/[^\p{L}\p{N}]/gu, "")
}
let COUNTRY_ALIAS_GROUPS = [["unitedstates", "unitedstatesofamerica", "usa", "us"]];
function isCountryLabel(label) {
  return normalizeOptionText(label || "").includes("country")
}
function areCountryAliases(leftValue, rightValue) {
  let compactLeft = compactOptionText(leftValue),
    compactRight = compactOptionText(String(rightValue));
  return !!compactLeft
    && !!compactRight
    && COUNTRY_ALIAS_GROUPS.some(aliasGroup => aliasGroup.includes(compactLeft) && aliasGroup.includes(compactRight))
}
function getCountrySearchCandidates(value) {
  let trimmedValue = String(value ?? "").trim();
  return trimmedValue
    ? COUNTRY_ALIAS_GROUPS.some(aliasGroup => aliasGroup.includes(compactOptionText(trimmedValue)))
      ? [trimmedValue, "USA", "United States", "United States of America", "US"].map(rawCandidate => rawCandidate.trim())
        .filter((candidate, index, allCandidates) => {
          if (!candidate) return false;
          let compactCandidate = compactOptionText(candidate);
          return allCandidates.findIndex(otherCandidate => compactOptionText(otherCandidate) === compactCandidate) === index
        })
      : [trimmedValue]
    : []
}
function isOptionTextMatch(optionText, targetValue, matchOptions = {}) {
  let targetText = String(targetValue).trim();
  if (!optionText.trim() || !targetText) return false;
  let normalizedOption = normalizeOptionText(optionText),
    normalizedTarget = normalizeOptionText(targetText),
    compactOption = compactOptionText(optionText),
    compactTarget = compactOptionText(targetText);
  return optionText === targetText
    || normalizedOption === normalizedTarget
    || !!compactOption && !!compactTarget && compactOption === compactTarget
    || true === matchOptions.allowCountryAliases && areCountryAliases(optionText, targetValue)
}
function isOptionItemMatch(optionItem, targetValue, allowCountryAliases = false) {
  let itemText = optionItem.querySelector("a")?.textContent?.trim() || optionItem.textContent?.trim() || "";
  return isOptionTextMatch(itemText, targetValue, { allowCountryAliases: allowCountryAliases })
}
function resolveSelectTarget(rule, answer, allowCountryAliases) {
  let isOrdinalAnswer = "number" == typeof answer || "string" == typeof answer && /^\d+$/.test(answer.trim()),
    options = rule.options,
    findMatchingOptions = candidateValue => (Array.isArray(options) ? options : []).filter(option => "string" == typeof option && isOptionTextMatch(option, candidateValue, { allowCountryAliases: allowCountryAliases })),
    targetValue = answer,
    isResolvedOrdinal = false;
  if (isOrdinalAnswer && null != options) {
    if (!Array.isArray(options)) return null;
    let optionIndex = Number(answer) - 1;
    if (Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex < options.length) targetValue = options[optionIndex];
    else {
      let matchingOptions = findMatchingOptions(answer);
      if (1 !== matchingOptions.length) return null;
      targetValue = matchingOptions[0]
    }
    if ("string" != typeof targetValue || 1 !== findMatchingOptions(targetValue).length) return null;
    isResolvedOrdinal = true
  } else if (findMatchingOptions(targetValue).length > 1) return null;
  let normalizedTarget = normalizeOptionText(String(targetValue ?? ""));
  return normalizedTarget && "no selection" !== normalizedTarget
    ? {
      value: targetValue,
      useLiveOptionIndex: isOrdinalAnswer && !isResolvedOrdinal,
      resolvedAdvertisedOrdinal: isResolvedOrdinal
    }
    : null
}
function isComboboxValueCommitted(input, expectedValue) {
  let isValueMatch = isOptionTextMatch(input.value || "", expectedValue, { allowCountryAliases: true }),
    title = input.getAttribute("title") || "";
  return title.trim() ? isValueMatch && isOptionTextMatch(title, expectedValue, { allowCountryAliases: true }) : isValueMatch
}
function clickOptionItem(item) {
  let link = item.querySelector("a");
  (link || item).click()
}
function isCascadingPicklistInput(input) {
  return input instanceof HTMLInputElement && !!input.closest(".sfCascadingPicklist")
}
function captureComboboxIdentity(input) {
  let linkedId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || "";
  return !linkedId
    || false === input.isConnected
    || input.disabled
    || input.readOnly
    || input.matches?.(":disabled")
    || "true" === input.getAttribute("aria-disabled")
    || "true" === input.getAttribute("aria-readonly")
    || input.tagName && "INPUT" !== input.tagName
    || input.type && "text" !== input.type
    || input.getAttribute("role") && "combobox" !== input.getAttribute("role")
    ? null
    : {
      document: input.ownerDocument || document,
      owner: input.closest(".sfCascadingPicklist, .RCMFormField") || input.parentElement,
      form: input.closest("form"),
      linkedId: linkedId,
      inputId: input.id || "",
      role: input.getAttribute("role") || "",
      type: input.type || "text"
    }
}
function isComboboxIdentityCurrent(input, identity) {
  let currentIdentity = captureComboboxIdentity(input);
  return !!currentIdentity
    && currentIdentity.document === identity.document
    && currentIdentity.owner === identity.owner
    && currentIdentity.form === identity.form
    && currentIdentity.linkedId === identity.linkedId
    && currentIdentity.inputId === identity.inputId
    && currentIdentity.role === identity.role
    && currentIdentity.type === identity.type
    && (!identity.inputId || identity.document.getElementById(identity.inputId) === input)
    && identity.isAddressCountryCurrent?.() !== false
}
function createAddressCountryGuard(addressCountry, stateInput) {
  let countryInput = addressCountry?.$input,
    ownerDoc = stateInput.ownerDocument || document,
    form = stateInput.closest("form"),
    addressOwner = stateInput.closest(_addressScope.SUCCESSFACTORS_ADDRESS_OWNER) || form;
  if (!countryInput
    || countryInput === stateInput
    || !(0, _countryLabels.isSuccessFactorsAddressCountryLabel)(addressCountry.label || "")
    || !form
    || !addressOwner) return null;
  let getCountrySnapshot = () => {
      if (false === countryInput.isConnected
        || countryInput.disabled
        || countryInput.matches?.(":disabled")
        || "true" === countryInput.getAttribute("aria-disabled")
        || "true" === countryInput.getAttribute("aria-invalid")
        || "true" === countryInput.getAttribute("aria-busy")
        || countryInput.checkValidity?.() === false
        || (0, _fieldValidation.hasSuccessFactorsFieldValidationError)(countryInput)
        || (countryInput.ownerDocument || document) !== ownerDoc
        || (stateInput.ownerDocument || document) !== ownerDoc
        || countryInput.closest("form") !== form
        || stateInput.closest("form") !== form
        || (countryInput.closest(_addressScope.SUCCESSFACTORS_ADDRESS_OWNER) || form) !== addressOwner
        || (stateInput.closest(_addressScope.SUCCESSFACTORS_ADDRESS_OWNER) || form) !== addressOwner
        || countryInput.id && ownerDoc.getElementById(countryInput.id) !== countryInput)
        return null;
      let countryValue = countryInput.value?.trim() || "";
      if (!countryValue || "no selection" === normalizeOptionText(countryValue)) return null;
      if ("SELECT" === countryInput.tagName) {
        let countrySelect = countryInput,
          selectedOptions = countrySelect.selectedOptions,
          selectedOption = selectedOptions?.[0],
          selectedText = selectedOption?.textContent?.trim() || selectedOption?.text?.trim() || "";
        return countrySelect.multiple
          || selectedOptions?.length !== 1
          || !selectedOption?.value
          || selectedOption.value !== countryValue
          || selectedOption.disabled
          || !selectedText
          || "no selection" === normalizeOptionText(selectedText)
          || selectedOption.closest?.("optgroup[disabled]")
          ? null
          : JSON.stringify([countryInput.tagName, countryValue, selectedText, selectedOption.value])
      }
      let countryCombobox = countryInput,
        countryTitle = countryCombobox.getAttribute("title")?.trim() || "";
      return "INPUT" === countryCombobox.tagName
        && "text" === countryCombobox.type
        && "combobox" === countryCombobox.getAttribute("role")
        && countryTitle
        && isOptionTextMatch(countryValue, countryTitle, { allowCountryAliases: true })
        ? JSON.stringify([
          countryCombobox.tagName,
          countryCombobox.type,
          countryCombobox.getAttribute("role"),
          countryValue,
          countryTitle
        ])
        : null
    },
    initialSnapshot = getCountrySnapshot();
  return initialSnapshot ? () => getCountrySnapshot() === initialSnapshot : null
}
function getOwnedListbox(input, identity) {
  if (!isComboboxIdentityCurrent(input, identity)) return null;
  let listbox = identity.document.getElementById(identity.linkedId);
  return !listbox
    || false === listbox.isConnected
    || listbox.getAttribute && ("listbox" !== listbox.getAttribute("role") || "true" === listbox.getAttribute("aria-hidden"))
    || "function" == typeof identity.document.querySelectorAll
      && (0, _selectOptions.getSuccessFactorsOwnedComboboxList)(input) !== listbox
    ? null
    : listbox
}
function isComboboxListOpen(input, identity) {
  let listId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls"),
    listbox = identity ? getOwnedListbox(input, identity) : listId ? (input.ownerDocument || document).getElementById(listId) : null;
  return listbox?.getAttribute?.("aria-hidden") !== "true"
    && (listbox && "function" == typeof listbox.getClientRects
      ? listbox.getClientRects().length > 0
      : "true" === input.getAttribute("aria-expanded"))
}
async function searchComboboxOptions(input, targetValue, searchTerms = [String(targetValue ?? "").trim()], allowCountryAliases = false, comboboxIdentity, itemMatcher, commitGuard) {
  let nonEmptySearchTerms = searchTerms.filter(Boolean);
  if (0 === nonEmptySearchTerms.length) return [];
  let identity = comboboxIdentity || null;
  for (let searchTerm of nonEmptySearchTerms) {
    if (commitGuard?.() === false
      || identity && !isComboboxIdentityCurrent(input, identity)
      || (isComboboxListOpen(input, identity) || input.click(),
        await (0, _delay.delay)(200),
        commitGuard?.() === false
          || !simulateTyping(
            input,
            searchTerm,
            identity || commitGuard
              ? () => commitGuard?.() !== false && (!identity || isComboboxIdentityCurrent(input, identity))
              : undefined
          )))
      break;
    let maxAttempts = 8;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (await (0, _delay.delay)(400),
        commitGuard?.() === false || identity && !isComboboxIdentityCurrent(input, identity)) return [];
      let listId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls"),
        listbox = identity
          ? getOwnedListbox(input, identity)
          : (listId ? document.getElementById(listId) : null) || document.querySelector('[role="listbox"]'),
        items = getComboboxItems(listbox);
      if (items.length > 0
        && items.some(item => itemMatcher ? itemMatcher(item) : isOptionItemMatch(item, targetValue, allowCountryAliases))) return items
    }
  }
  return []
}
async function selectComboboxItem(input, item, identity, commitGuard) {
  return commitGuard?.() !== false
    && (!identity || !!isComboboxIdentityCurrent(input, identity))
    && (clickOptionItem(item),
      await (0, _delay.delay)(200),
      commitGuard?.("after-selection") !== false
        && (!identity || !!isComboboxIdentityCurrent(input, identity))
        && (input.dispatchEvent(new Event("change", { bubbles: true })),
          commitGuard?.("after-selection") !== false
            && (input.ownerDocument?.activeElement === input ? input.blur() : input.dispatchEvent(new Event("blur", { bubbles: true })),
              commitGuard?.("after-selection") !== false)))
}
async function waitForCountryCommit(input, expectedCountry, comboboxIdentity) {
  let isCommitted = () => isComboboxIdentityCurrent(input, comboboxIdentity)
      && !!input.getAttribute("title")?.trim()
      && isComboboxValueCommitted(input, expectedCountry)
      && "true" !== input.getAttribute("aria-invalid")
      && input.checkValidity?.() !== false,
    maxAttempts = 5;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (isCommitted()) return true;
    await (0, _delay.delay)(200)
  }
  return isCommitted()
}
function restoreComboboxValue(input, previousValue, previousTitle) {
  input.value = previousValue,
    input.title = previousTitle,
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.dispatchEvent(new Event("blur", { bubbles: true }))
}
async function fillCountryCombobox(input, countryValue) {
  if (!input || !countryValue?.trim()) return false;
  let comboboxIdentity = captureComboboxIdentity(input);
  if (!comboboxIdentity) return false;
  let targetCountry = String(countryValue).trim(),
    originalValue = input.value,
    originalTitle = input.getAttribute("title") || "";
  if (input.getAttribute("title")?.trim()
    && isComboboxValueCommitted(input, targetCountry)
    && isComboboxIdentityCurrent(input, comboboxIdentity)
    && "true" !== input.getAttribute("aria-invalid")
    && input.checkValidity?.() !== false)
    return true;
  let searchTerms = getCountrySearchCandidates(targetCountry),
    listbox = null,
    maxPolls = 8;
  for (let searchTerm of searchTerms) {
    if (!isComboboxIdentityCurrent(input, comboboxIdentity)
      || (isComboboxListOpen(input, comboboxIdentity) || input.click(),
        await (0, _delay.delay)(200),
        !simulateTyping(input, searchTerm, () => isComboboxIdentityCurrent(input, comboboxIdentity)))) return false;
    await (0, _delay.delay)(1e3);
    for (let poll = 0; poll < maxPolls; poll++) {
      if (await (0, _delay.delay)(400),
        !isComboboxIdentityCurrent(input, comboboxIdentity)) return false;
      if (listbox = getOwnedListbox(input, comboboxIdentity)) {
        let options = getComboboxItems(listbox);
        if (options.length > 0) {
          let exactOptions = options.filter(option => isOptionItemMatch(option, targetCountry, true));
          if (exactOptions.length > 1) break;
          if (1 === exactOptions.length) {
            if (await selectComboboxItem(input, exactOptions[0], comboboxIdentity),
              await waitForCountryCommit(input, targetCountry, comboboxIdentity)) return true;
            return console.warn("[fillCountryCombobox] Exact option did not commit:", targetCountry),
              isComboboxIdentityCurrent(input, comboboxIdentity) && restoreComboboxValue(input, originalValue, originalTitle),
              false
          }
        }
      }
    }
  }
  return isComboboxIdentityCurrent(input, comboboxIdentity) && restoreComboboxValue(input, originalValue, originalTitle),
    console.warn("[fillCountryCombobox] No exact Country option found:", targetCountry),
    false
}
async function waitForSelectionCommit(input, option, allowCountryAliases, comboboxIdentity, commitGuard) {
  let optionText = option.querySelector("a")?.textContent?.trim() || option.textContent?.trim() || "";
  if (!optionText) return false;
  let isCommitted = () => {
    if (commitGuard?.() === false
      || comboboxIdentity && !isComboboxIdentityCurrent(input, comboboxIdentity)
      || !input.isConnected
      || input.matches(":disabled")
      || "true" === input.getAttribute("aria-disabled")
      || "true" === input.getAttribute("aria-invalid")
      || !input.checkValidity()
      || (0, _fieldValidation.hasSuccessFactorsFieldValidationError)(input))
      return false;
    let inputTitle = input.getAttribute("title") || "";
    return (!comboboxIdentity || !!inputTitle.trim())
      && isOptionTextMatch(input.value, optionText, { allowCountryAliases: allowCountryAliases })
      && (!inputTitle.trim() || isOptionTextMatch(inputTitle, optionText, { allowCountryAliases: allowCountryAliases }))
  };
  for (let attempt = 0; attempt < 5; attempt++) {
    if (isCommitted()) return true;
    await (0, _delay.delay)(200)
  }
  return isCommitted()
}
function isOptionSelectable(option) {
  let isElementVisible = element => {
      if (false === element.isConnected
        || !element.getClientRects?.().length
        || "true" === element.getAttribute("aria-hidden")
        || "true" === element.getAttribute("aria-disabled")
        || element.matches?.(":disabled, [disabled], [hidden]"))
        return false;
      let computedStyle = element.ownerDocument?.defaultView?.getComputedStyle(element);
      return !computedStyle
        || "none" !== computedStyle.display && "hidden" !== computedStyle.visibility && "collapse" !== computedStyle.visibility
    },
    optionLink = option.querySelector("a");
  return isElementVisible(option) && (!optionLink || isElementVisible(optionLink))
}
function isPaginatedSelectInput(input) {
  if ("INPUT" !== input.tagName
    || "text" !== input.type
    || "combobox" !== input.getAttribute("role")
    || !/(?:^|\s)rcmpaginatedselectinput(?:\s|$)/.test(input.getAttribute("class") || ""))
    return false;
  let juicFireMatches = ["onclick", "onkeydown", "onkeyup"].map(handlerAttribute => input.getAttribute(handlerAttribute)
    ?.match(/^\s*juic\.fire\(\s*(["'])([^"']+)\1\s*,\s*(["'])_click\3\s*,\s*event\s*\)\s*;?\s*$/));
  return juicFireMatches.every(Boolean)
    && juicFireMatches.every(handlerMatch => handlerMatch[2] === juicFireMatches[0][2])
    && input.id === `${juicFireMatches[0][2]}_input`
    && !input.getAttribute("oninput")?.trim()
    && !input.getAttribute("onchange")?.trim()
}
function isPaginatedComboboxReady(input, comboboxIdentity) {
  let ariaOwns = input.getAttribute("aria-owns"),
    ariaControls = input.getAttribute("aria-controls");
  return isPaginatedSelectInput(input)
    && isComboboxIdentityCurrent(input, comboboxIdentity)
    && !!comboboxIdentity.form
    && !!comboboxIdentity.owner
    && true === comboboxIdentity.form.isConnected
    && true === comboboxIdentity.owner.isConnected
    && comboboxIdentity.form.ownerDocument === comboboxIdentity.document
    && comboboxIdentity.owner.ownerDocument === comboboxIdentity.document
    && !(ariaOwns && ariaControls && ariaOwns !== ariaControls)
    && !!input.getClientRects().length
    && !input.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]')
}
async function waitForStablePaginatedOptions(input, comboboxIdentity, targetValue, pageUrl, commitGuard, fallbackMatcher, isCountryCatalog = false) {
  let startTime = Date.now(),
    previousListbox = null,
    previousOptions = [],
    previousOptionTexts = [],
    wasBusy = false,
    lastChangeTime = startTime,
    isStillValid = () => commitGuard?.() !== false
      && isPaginatedComboboxReady(input, comboboxIdentity)
      && comboboxIdentity.document.location?.href === pageUrl;
  for (; Date.now() - startTime <= 3e3 && isStillValid();) {
    let listbox = getOwnedListbox(input, comboboxIdentity),
      options = getComboboxItems(listbox);
    if (previousListbox && listbox !== previousListbox) break;
    let optionTexts = options.map(option => option.querySelector("a")?.textContent?.trim() || option.textContent?.trim() || ""),
      isBusy = [input, comboboxIdentity.owner, listbox].some(element => element?.getAttribute("aria-busy") === "true");
    if ((isBusy
        || isBusy !== wasBusy
        || listbox !== previousListbox
        || options.length !== previousOptions.length
        || options.some((option, index) => option !== previousOptions[index] || optionTexts[index] !== previousOptionTexts[index]))
      && (lastChangeTime = Date.now()),
      previousListbox = listbox,
      previousOptions = options,
      previousOptionTexts = optionTexts,
      wasBusy = isBusy,
      listbox
        && !isBusy
        && "true" === input.getAttribute("aria-expanded")
        && isComboboxListOpen(input, comboboxIdentity)
        && !listbox.closest('[hidden], [inert], [aria-hidden="true"]')
        && Date.now() - lastChangeTime >= 100) {
      if (isCountryCatalog) {
        let isListboxCurrent = () => isStillValid()
            && getOwnedListbox(input, comboboxIdentity) === listbox
            && "true" === input.getAttribute("aria-expanded")
            && isComboboxListOpen(input, comboboxIdentity),
          catalogOptionTexts = await (0, _countryOptions.readSuccessFactorsCountryOptions)(input, listbox, isListboxCurrent);
        if (!catalogOptionTexts.length || !isListboxCurrent() || comboboxIdentity.owner?.getAttribute("aria-busy") === "true") return [];
        let currentOptions = getComboboxItems(listbox);
        return currentOptions.length === catalogOptionTexts.length
          && currentOptions.every((currentOption, optionIndex) => (0, _selectOptions.getSuccessFactorsComboboxOptionText)(currentOption) === catalogOptionTexts[optionIndex])
          && 1 === currentOptions.filter(matchOption => isOptionItemMatch(matchOption, targetValue, true)).length
          ? currentOptions
          : []
      }
      let exactMatches = options.filter(option => isOptionItemMatch(option, targetValue)),
        candidateMatches = exactMatches.length ? exactMatches : fallbackMatcher ? options.filter(fallbackMatcher) : [];
      if (candidateMatches.length > 1) return [];
      if (1 === candidateMatches.length
        && isOptionSelectable(candidateMatches[0])
        && !candidateMatches[0].closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]'))
        return options
    }
    let remainingMs = 3e3 - (Date.now() - startTime);
    if (remainingMs <= 0) break;
    await (0, _delay.delay)(Math.min(25, remainingMs))
  }
  return []
}
async function fillSelectField(field, answer, fillOptions) {
  if ((0, _applicantInput.isSuccessFactorsApplicantInput)(field)) return false;
  let input = field.$input;
  if (Array.isArray(answer) && 1 !== answer.length) return false;
  let isCountryField = isCountryLabel(field.label),
    isCountryCatalog = isCountryField
      && (0, _countryLabels.isSuccessFactorsCountryCatalogLabel)(field.label)
      && input instanceof HTMLInputElement
      && isPaginatedSelectInput(input),
    requestContext = fillOptions && Object.prototype.hasOwnProperty.call(fillOptions, "requestRule") ? fillOptions : undefined,
    commitGuard = "function" == typeof requestContext?.commitGuard ? requestContext.commitGuard : undefined,
    canCommit = stage => commitGuard?.(stage) !== false;
  if (!canCommit()) return false;
  let requestRule = requestContext?.requestRule,
    addressCountry = fillOptions && Object.prototype.hasOwnProperty.call(fillOptions, "addressCountry")
      ? fillOptions.addressCountry
      : undefined,
    hasRequestRuleOptions = requestRule?.type === _enums.FIELD_TYPE.SELECT && Array.isArray(requestRule.options),
    selectRule = hasRequestRuleOptions ? requestRule : requestContext ? { ...field, options: undefined } : field,
    answerValue = Array.isArray(answer) ? answer[0] : answer,
    cpkcVisibleAnswer = (0, _cpkcVisibleAnswer.resolveCPKCIdenticalVisibleAnswer)(selectRule, answerValue, input),
    selectTarget = resolveSelectTarget(selectRule, answerValue, isCountryField) || cpkcVisibleAnswer;
  if (!selectTarget && isCountryCatalog) {
    let fallbackTarget = resolveSelectTarget(selectRule, answerValue, false);
    fallbackTarget
      && !fallbackTarget.useLiveOptionIndex
      && selectRule.options?.filter(option => "string" == typeof option && isOptionTextMatch(option, fallbackTarget.value)).length === 1
      && (selectTarget = fallbackTarget)
  }
  if (!selectTarget || requestContext && selectTarget.useLiveOptionIndex) return false;
  let targetValue = selectTarget.value;
  if ((0, _ui5Fields.isSuccessFactorsUI5SuggestionInput)(input))
    return !commitGuard
      && !selectTarget.useLiveOptionIndex
      && "string" == typeof targetValue
      && (0, _ui5Fields.fillSuccessFactorsUI5Suggestion)(input, targetValue);
  let listboxId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls");
  if (!listboxId) {
    let nativeOption;
    if (!input.isConnected
      || input.disabled
      || input.matches(":disabled")
      || input.multiple
      || Array.isArray(answer) && 1 !== answer.length)
      return false;
    let nativeOptions = (0, _selectOptions.getSuccessFactorsNativeSelectOptions)(input);
    if (selectTarget.useLiveOptionIndex) {
      let nativeIndex = Number(targetValue) - 1;
      Number.isInteger(nativeIndex)
        && nativeIndex >= 0
        && nativeIndex < nativeOptions.length
        && (nativeOption = nativeOptions[nativeIndex])
    }
    if (!nativeOption) {
      let matchingNativeOptions = nativeOptions.filter(candidateOption => isOptionTextMatch(
          candidateOption.textContent?.trim() || "",
          targetValue,
          { allowCountryAliases: isCountryField }
        )
        || isOptionTextMatch(candidateOption.value, targetValue, { allowCountryAliases: isCountryField }));
      if (1 !== matchingNativeOptions.length) return false;
      nativeOption = matchingNativeOptions[0]
    }
    return !!canCommit()
      && (input.selectedIndex = nativeOption.index,
        input.dispatchEvent(new Event("input", { bubbles: true })),
        !!canCommit("after-selection")
          && (input.dispatchEvent(new Event("change", { bubbles: true })),
            await (0, _delay.delay)(200),
            canCommit("after-selection")
              && input.isConnected
              && !input.disabled
              && !input.matches(":disabled")
              && nativeOption.isConnected
              && nativeOption.closest("select") === input
              && !nativeOption.disabled
              && !nativeOption.closest("optgroup[disabled]")
              && nativeOption.selected
              && 1 === input.selectedOptions.length
              && input.selectedOptions[0] === nativeOption
              && input.checkValidity()))
  }
  let isAddressCountry = (0, _countryLabels.isSuccessFactorsAddressCountryLabel)(field.label || "") && input instanceof HTMLInputElement,
    isAddressState = (0, _addressScope.isSuccessFactorsAddressStateLabel)(field.label || "") && input instanceof HTMLInputElement,
    isPaginatedSelect = !cpkcVisibleAnswer
      && (isCountryCatalog || input instanceof HTMLInputElement && !isCountryField && isPaginatedSelectInput(input)),
    pageUrl = isPaginatedSelect ? (input.ownerDocument || document).location?.href : undefined,
    comboboxIdentity = isAddressCountry || isAddressState || cpkcVisibleAnswer || isPaginatedSelect ? captureComboboxIdentity(input) : null;
  if ((isAddressCountry || isAddressState || cpkcVisibleAnswer || isPaginatedSelect) && !comboboxIdentity
    || isPaginatedSelect && (selectTarget.useLiveOptionIndex || !isPaginatedComboboxReady(input, comboboxIdentity))) return false;
  let isAddressCountryCurrent = isAddressState && addressCountry ? createAddressCountryGuard(addressCountry, input) : null;
  if (isAddressState && addressCountry && !isAddressCountryCurrent) return false;
  comboboxIdentity && isAddressCountryCurrent && (comboboxIdentity.isAddressCountryCurrent = isAddressCountryCurrent);
  let stateSearchCandidates = isAddressState
      && hasRequestRuleOptions
      && isAddressCountryCurrent
      && (0, _usStateCandidates.hasSelectedUSCountry)(addressCountry)
      ? (0, _stateCandidates.getSuccessFactorsUSStateSearchCandidates)(targetValue)
      : [],
    matchesStateOption = stateSearchCandidates.length
      ? stateOption => isAddressCountryCurrent()
        && (0, _usStateCandidates.hasSelectedUSCountry)(addressCountry)
        && isOptionSelectable(stateOption)
        && (isOptionItemMatch(stateOption, targetValue)
          || (0, _stateCandidates.isSuccessFactorsUSStateEquivalent)(
            stateOption.querySelector("a")?.textContent?.trim() || stateOption.textContent?.trim() || "",
            targetValue
          ))
      : undefined,
    isScopedStateCombobox = !!isAddressCountryCurrent
      && "INPUT" === input.tagName
      && "text" === input.type
      && "combobox" === input.getAttribute("role");
  if (!canCommit()
    || (input.focus(),
      !canCommit()
        || input instanceof HTMLInputElement
          && (isComboboxListOpen(input, comboboxIdentity) || input.click(),
            await (0, _delay.delay)(200),
            !canCommit()
              || false === input.isConnected
              || input.disabled
              || input.matches?.(":disabled")
              || comboboxIdentity && !isComboboxIdentityCurrent(input, comboboxIdentity))))
    return false;
  let listbox = comboboxIdentity ? getOwnedListbox(input, comboboxIdentity) : document.getElementById(listboxId),
    options = getComboboxItems(listbox),
    isCascadingPicklist = isCascadingPicklistInput(input);
  if (isPaginatedSelect
    && (options = await waitForStablePaginatedOptions(
      input,
      comboboxIdentity,
      targetValue,
      pageUrl,
      commitGuard,
      matchesStateOption,
      isCountryCatalog
    ),
      !canCommit() || !options.length))
    return isCountryCatalog
      && canCommit()
      && isPaginatedComboboxReady(input, comboboxIdentity)
      && comboboxIdentity.document.location?.href === pageUrl
      && input.blur(),
      false;
  if (0 === options.length && selectTarget.useLiveOptionIndex) return false;
  let needsSearch = (selectTarget.resolvedAdvertisedOrdinal
      || isCountryField
      || (0, _usStateCandidates.hasUSStateReferenceCandidates)(field)
      || (0,
        _countryCandidates.hasSuccessFactorsCountryReferenceCandidates)(field)
      || isScopedStateCombobox)
    && !options.some(option => matchesStateOption ? matchesStateOption(option) : isOptionItemMatch(option, targetValue, isCountryField));
  if (!isPaginatedSelect
      && (0 === options.length || needsSearch)
      && input instanceof HTMLInputElement
      && (options = await searchComboboxOptions(
        input,
        targetValue,
        isCountryField
          ? getCountrySearchCandidates(targetValue)
          : stateSearchCandidates.length ? stateSearchCandidates : [String(targetValue ?? "").trim()],
        isCountryField,
        comboboxIdentity,
        matchesStateOption,
        commitGuard
      ),
        !canCommit())
    || !canCommit())
    return false;
  if (0 === options.length)
    return console.warn("[fillSelectField] Options list did not appear or was empty"),
      false;
  if (comboboxIdentity
    && (!isComboboxIdentityCurrent(input, comboboxIdentity)
      || options.some(option => !getComboboxItems(getOwnedListbox(input, comboboxIdentity)).includes(option)))) return false;
  if (selectTarget.useLiveOptionIndex) {
    let ordinal = "number" == typeof targetValue ? targetValue : parseInt(String(targetValue).trim(), 10),
      liveIndex = ordinal - 1;
    if (Number.isInteger(liveIndex) && liveIndex >= 0 && liveIndex < options.length) {
      let liveOption = options[liveIndex];
      if (!canCommit()) return false;
      if (isCascadingPicklist && input instanceof HTMLInputElement) {
        if (!await selectComboboxItem(input, liveOption, comboboxIdentity, commitGuard)) return false
      } else clickOptionItem(liveOption), await (0, _delay.delay)(200);
      return input instanceof HTMLInputElement
        && await waitForSelectionCommit(
          input,
          liveOption,
          isCountryField,
          comboboxIdentity,
          () => canCommit("after-selection")
        )
    }
  }
  let matchingOptions = options.filter(option => isOptionItemMatch(option, targetValue, isCountryField)
    && (!(matchesStateOption || isPaginatedSelect) || isOptionSelectable(option)));
  if (0 === matchingOptions.length && matchesStateOption && (matchingOptions = options.filter(matchesStateOption)),
    cpkcVisibleAnswer) {
    let visibleItem = input instanceof HTMLInputElement
      && comboboxIdentity
      && isComboboxIdentityCurrent(input, comboboxIdentity)
      && (0, _cpkcVisibleAnswer.getCPKCIdenticalVisibleItem)(
        selectRule,
        answerValue,
        input,
        getOwnedListbox(input, comboboxIdentity),
        options
      );
    return !!(visibleItem && canCommit() && await selectComboboxItem(input, visibleItem, comboboxIdentity, commitGuard))
      && await waitForSelectionCommit(
        input,
        visibleItem,
        false,
        comboboxIdentity,
        () => canCommit("after-selection")
      )
      && !(0, _fieldValidation.hasSuccessFactorsFieldValidationError)(input)
  }
  if (1 !== matchingOptions.length) return false;
  for (let matchedOption of matchingOptions) {
    if (!canCommit()) return false;
    if (isOptionItemMatch(matchedOption, targetValue, isCountryField) || matchesStateOption?.(matchedOption)) {
      if (isPaginatedSelect
        && (!(input instanceof HTMLInputElement)
          || !isPaginatedComboboxReady(input, comboboxIdentity)
          || !isComboboxListOpen(input, comboboxIdentity)
          || !getComboboxItems(getOwnedListbox(input, comboboxIdentity)).includes(matchedOption)))
        return false;
      if ((isCascadingPicklist || isPaginatedSelect) && input instanceof HTMLInputElement) {
        if (!await selectComboboxItem(input, matchedOption, comboboxIdentity, commitGuard)) return false
      } else clickOptionItem(matchedOption), await (0, _delay.delay)(200);
      return input instanceof HTMLInputElement
        && await waitForSelectionCommit(
          input,
          matchedOption,
          isCountryField,
          comboboxIdentity,
          () => canCommit("after-selection")
            && (!isPaginatedSelect
              || isPaginatedComboboxReady(input, comboboxIdentity)
                && (input.ownerDocument || document).location?.href === pageUrl
                && ![input, comboboxIdentity.owner].some(element => element?.getAttribute("aria-busy") === "true"))
        )
        && (!matchesStateOption || !(0, _fieldValidation.hasSuccessFactorsFieldValidationError)(input))
    }
  }
  return console.warn("[fillSelectField] No matching option found for:", targetValue),
    false
}
async function fillCheckboxField(field, answer) {
  let checkbox = field.$input,
    shouldBeChecked = (0, _checkboxAnswer.resolveSuccessFactorsCheckboxAnswer)(field, answer);
  return !(null === shouldBeChecked || !checkbox?.isConnected || checkbox.disabled || checkbox.matches(":disabled"))
    && (checkbox.checked !== shouldBeChecked && checkbox.click(),
      await (0, _delay.delay)(100),
      checkbox.isConnected
        && !checkbox.disabled
        && !checkbox.matches(":disabled")
        && checkbox.checked === shouldBeChecked
        && checkbox.checkValidity()
        && !(0, _fieldValidation.hasSuccessFactorsFieldValidationError)(checkbox))
}
async function fillRadioGroupFiled(field, answer) {
  if (Array.isArray(answer) && 1 !== answer.length) return false;
  let answerValue = Array.isArray(answer) ? answer[0] : answer;
  if ("string" != typeof answerValue && "number" != typeof answerValue) return false;
  let targetLabel = String(answerValue).trim(),
    radioGroup = field.$radioParent;
  if (!targetLabel || !radioGroup?.isConnected) return false;
  let radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]'))
    .filter(radio => radio.closest('[role="radiogroup"]') === radioGroup);
  if (radios.some(radio => "fbclc_searPref" === radio.name)) return false;
  if (radios.length > 0 && radios[0].name && radios.every(radio => radio.name === radios[0].name)) {
    let normalizeLabel = text => text.normalize("NFKC").replace(/\s+/g, " ").trim(),
      matchingRadios = radios.filter(radio => {
        let labelTexts = Array.from(radio.labels || []).map(label => normalizeLabel(label.textContent || "")).filter(Boolean),
          ariaLabel = normalizeLabel(radio.getAttribute("aria-label") || "");
        return (1 === labelTexts.length ? labelTexts[0] : ariaLabel) === normalizeLabel(targetLabel)
      });
    if (1 !== matchingRadios.length) return false;
    let targetRadio = matchingRadios[0],
      isSelectable = () => {
        let computedStyle = "function" == typeof getComputedStyle ? getComputedStyle(targetRadio) : null;
        return radioGroup.isConnected
          && targetRadio.isConnected
          && radioGroup.contains(targetRadio)
          && !targetRadio.disabled
          && !targetRadio.matches(":disabled")
          && !targetRadio.closest('fieldset[disabled], [aria-disabled="true"], [hidden], [aria-hidden="true"]')
          && (!radioGroup.getClientRects || radioGroup.getClientRects().length > 0)
          && (!computedStyle || "none" !== computedStyle.display && "hidden" !== computedStyle.visibility)
      };
    return !!isSelectable()
      && (targetRadio.checked || targetRadio.click(),
        await (0, _delay.delay)(100),
        isSelectable() && targetRadio.checked && targetRadio.checkValidity())
  }
  let radioItems = Array.from(radioGroup.querySelectorAll("li[class='fd-form-item fd-form-item--compact'], .checkbox_column, .globalRadio.sfRadioInputField")),
    matchingItems = radioItems.filter(item => item.querySelector("label, .radioLabel")?.textContent?.trim() === targetLabel || item.id === targetLabel);
  if (1 !== matchingItems.length) return false;
  let radioItem = matchingItems[0],
    radioInput = radioItem.querySelector('input[type="radio"]'),
    clickTarget = radioInput || radioItem.querySelector('[role="radio"]') || radioItem.querySelector(".radioCheck") || radioItem,
    isClickable = () => clickTarget.isConnected
      && radioGroup.contains(clickTarget)
      && !clickTarget.matches(":disabled")
      && !clickTarget.closest('fieldset[disabled], [aria-disabled="true"]');
  if (!isClickable()) return false;
  let isChecked = () => radioInput ? radioInput.checked : "true" === clickTarget.getAttribute("aria-checked");
  return isChecked() || clickTarget.click(),
    await (0, _delay.delay)(100),
    radioGroup.isConnected && isClickable() && isChecked() && (!radioInput || radioInput.checkValidity())
}
async function waitForElementToDisappear(selector, timeoutMs = 5e3, intervalMs = 200) {
  let startTime = Date.now();
  for (; Date.now() - startTime < timeoutMs;) {
    let element = document.querySelector(selector);
    if (!element) return;
    await (0, _delay.delay)(intervalMs)
  }
  console.warn(`[uploadResume] Element "${selector}" still present after ${timeoutMs}ms`)
}
let KEEP_CURRENT_PROFILE_TITLE = "Keep Current Profile",
  KEEP_PROFILE_BUTTON_SELECTOR = `button[title="${KEEP_CURRENT_PROFILE_TITLE}"]`,
  OVERWRITE_PROFILE_BUTTON_SELECTOR = 'button[title="Overwrite Profile"]',
  PORTLET_BACKGROUND_SELECTOR = 'div[class="globalPortletBodyBackground"]',
  UPLOAD_BUTTON_SELECTOR = 'button[title="Upload"][name="Upload"][type="button"]',
  PROFILE_DIALOG_TIMEOUT_MS = 3e4,
  COVER_LETTER_PROFILE_DIALOG_TIMEOUT_MS = 8e3,
  UPLOAD_IDLE_GRACE_MS = 2e3;
function findProfileDialogButton() {
  return document.querySelector(KEEP_PROFILE_BUTTON_SELECTOR)
    ?? document.querySelector(OVERWRITE_PROFILE_BUTTON_SELECTOR)
}
function isUploadPending() {
  let uploadButton = document.querySelector(UPLOAD_BUTTON_SELECTOR);
  return !!document.querySelector(PORTLET_BACKGROUND_SELECTOR) || !!uploadButton && null !== uploadButton.offsetParent
}
async function waitForProfileDialogButton(timeoutMs) {
  let idleSince = null,
    isDialogSettled = () => !!findProfileDialogButton()
      || (isUploadPending() ? (idleSince = null, false) : (idleSince ??= Date.now(),
        Date.now() - idleSince >= UPLOAD_IDLE_GRACE_MS)),
    dialogSettled = await (0, _observer.waitForCondition)(isDialogSettled, {
      timeout: timeoutMs,
      interval: 150,
      observeTarget: document.body,
      observerInit: { childList: true, subtree: true, attributes: true }
    });
  return dialogSettled
    || console.warn(
      "[uploadResume] Profile dialog did not appear before timeout",
      { timeoutMs: timeoutMs }
    ),
    findProfileDialogButton()
}
async function clickProfileDialogButton(dialogButton) {
  dialogButton.click(),
    await (0, _delay.delay)(500),
    await waitForElementToDisappear(PORTLET_BACKGROUND_SELECTOR, 5e3)
}
async function resolveSuccessFactorsProfileDialog(timeoutMs = PROFILE_DIALOG_TIMEOUT_MS) {
  let dialogButton = await waitForProfileDialogButton(timeoutMs);
  if (!dialogButton) return "none";
  let isKeepCurrent = dialogButton.getAttribute("title") === KEEP_CURRENT_PROFILE_TITLE;
  return await clickProfileDialogButton(dialogButton),
    isKeepCurrent ? "kept" : "overwritten"
}
let PROFILE_REBUILD_TIMEOUT_MS = 15e3,
  PROFILE_REBUILD_QUIET_MS = 400,
  PROFILE_REBUILD_SETTLE_MAX_MS = 3e3;
function getProfileLowerLayout() {
  return document.querySelector("div.profileLowerLayout")
}
async function waitForSuccessFactorsProfileRebuild(previousLayout, {
  timeoutMs: timeoutMs = PROFILE_REBUILD_TIMEOUT_MS,
  quietMs: quietMs = PROFILE_REBUILD_QUIET_MS,
  settleMaxMs: settleMaxMs = PROFILE_REBUILD_SETTLE_MAX_MS
} = {}) {
  if (!previousLayout) return "skipped";
  let wasDetached = await (0, _observer.waitForCondition)(() => !previousLayout.isConnected, {
    timeout: timeoutMs,
    interval: 150,
    observeTarget: document.body,
    observerInit: { childList: true, subtree: true }
  });
  return wasDetached
    ? (await (0, _formSettle.waitForFormToSettle)(document.body, { quietMs: quietMs, maxMs: settleMaxMs }),
      "rebuilt")
    : (console.warn(
      "[uploadResume] Profile layout was not rebuilt after Overwrite Profile",
      { timeoutMs: timeoutMs }
    ),
      "timeout")
}
async function uploadResumeToInput(fileInput, resumeInfo, updateProgress, updateFilledProgress) {
  let resumeDataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
  await (0, _dom.uploadFiles)(
    fileInput,
    resumeDataTransfer,
    updateProgress,
    updateFilledProgress,
    "Resume/CV"
  );
  let uploadButton = document.querySelector(UPLOAD_BUTTON_SELECTOR);
  if (uploadButton) {
    let profileLayout = getProfileLowerLayout();
    uploadButton.click();
    let dialogResult = await resolveSuccessFactorsProfileDialog();
    "overwritten" === dialogResult && await waitForSuccessFactorsProfileRebuild(profileLayout)
  } else console.warn("[uploadResume] Upload button not found, cannot trigger upload")
}
function findUploadResumeButton() {
  let uploadResumeLink = document.querySelector('a[aria-label="Upload Resume"][title="Upload Resume"], span[aria-label="Update Resume"]');
  if (uploadResumeLink) return uploadResumeLink;
  let attachActions = Array.from(document.querySelectorAll("div.attachActions")),
    uploadAction = attachActions.find(action => action.textContent?.toLowerCase().includes("upload a resume"));
  return uploadAction || null
}
function hasSuccessFactorsResumeUploadSurface() {
  return !!findAttachmentField(RESUME_FIELD_LABEL)
    || !!findUploadResumeButton()
    || !!(0, _ui5Upload.findSuccessFactorsUI5ResumeSurface)()
}
async function uploadResume(resumeInfo, updateProgress, updateFilledProgress) {
  let ui5ResumeSurface = (0, _ui5Upload.findSuccessFactorsUI5ResumeSurface)();
  if (ui5ResumeSurface) {
    if (updateProgress({ label: "Resume/CV", required: true, type: "file" }),
      (0, _ui5Upload.hasSuccessFactorsUI5ResumeReceipt)(ui5ResumeSurface))
      return updateFilledProgress("Resume/CV"), "preserved";
    if (!ui5ResumeSurface.input) return;
    let surfaceDocument = ui5ResumeSurface.collection.ownerDocument,
      pageUrl = surfaceDocument.location.href,
      resumeDataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      uploadResult = await (0, _dom.uploadFiles)(
        ui5ResumeSurface.input,
        resumeDataTransfer,
        updateProgress,
        () => {},
        "Resume/CV"
      );
    if (uploadResult?.status === "rejected") return;
    let hasResumeReceipt = () => {
        if (document !== surfaceDocument || surfaceDocument.location.href !== pageUrl) return false;
        let currentSurface = (0, _ui5Upload.findSuccessFactorsUI5ResumeSurface)();
        return !!currentSurface
          && currentSurface.group === ui5ResumeSurface.group
          && (0, _ui5Upload.hasSuccessFactorsUI5ResumeReceipt)(currentSurface)
      },
      receiptConfirmed = await (0, _observer.waitForCondition)(
        hasResumeReceipt,
        { timeout: 15e3, interval: 100, observeTarget: ui5ResumeSurface.group }
      );
    return void (receiptConfirmed && hasResumeReceipt() && updateFilledProgress("Resume/CV"))
  }
  let resumeAttachment = getAttachmentFieldParts(RESUME_FIELD_LABEL);
  if (hasUploadedAttachment(resumeAttachment)) return updateProgress({ label: "Resume/CV", required: true, type: "file" }),
    updateFilledProgress("Resume/CV"),
    "preserved";
  if (findAttachmentField(RESUME_FIELD_LABEL)) {
    let actionClicked = clickAttachmentActionButton(RESUME_FIELD_LABEL);
    if (!actionClicked) {
      console.warn("[uploadResume] Resume attachment action button not found");
      return
    }
    let attachmentInput = await waitForAttachmentFileInput(RESUME_FIELD_LABEL);
    if (!attachmentInput) {
      console.warn("[uploadResume] Resume attachment file input not found");
      return
    }
    await uploadResumeToInput(attachmentInput, resumeInfo, updateProgress, updateFilledProgress);
    return
  }
  let fileInput = document.querySelector('input[type="file"]');
  if (fileInput) {
    await uploadResumeToInput(fileInput, resumeInfo, updateProgress, updateFilledProgress);
    return
  }
  let uploadResumeButton = findUploadResumeButton();
  if (!uploadResumeButton) {
    console.warn("[uploadResume] Upload Resume button not found");
    return
  }
  uploadResumeButton.click(), await (0, _delay.delay)(1e3);
  let profileDialogButton = findProfileDialogButton();
  profileDialogButton && await clickProfileDialogButton(profileDialogButton);
  let attempts = 0, maxAttempts = 6;
  for (; !fileInput && attempts < maxAttempts;) {
    let spans = Array.from(document.querySelectorAll("span")),
      uploadFromDeviceLabel = spans.find(span => span.textContent?.trim() === "Upload from Device");
    if (uploadFromDeviceLabel) {
      let sibling = uploadFromDeviceLabel.nextElementSibling;
      for (; sibling;) {
        let deviceFileInput = sibling.querySelector('input[type="file"][class="fileUpload"]');
        if (deviceFileInput) {
          fileInput = deviceFileInput;
          break
        }
        sibling = sibling.nextElementSibling
      }
    }
    fileInput || (fileInput = document.querySelector('input[type="file"][name="fileData1"]')),
      !fileInput && (await (0, _delay.delay)(500), attempts++)
  }
  if (!fileInput) {
    console.warn("[uploadResume] File input not found after waiting");
    return
  }
  await uploadResumeToInput(fileInput, resumeInfo, updateProgress, updateFilledProgress)
}
async function uploadCoverLetter(coverLetterInfo, updateProgress, updateFilledProgress) {
  if (isCoverLetterUploadConfirmed()) return updateFilledProgress("Cover Letter"), true;
  let coverLetterStatus = getSuccessFactorsCoverLetterStatus();
  if (!coverLetterStatus)
    return console.warn("[successfactors][Cover Letter] attachment slot is not ready"),
      false;
  let coverLetterField = findAttachmentField(COVER_LETTER_FIELD_LABEL),
    fieldScope = coverLetterField ? {
      fieldId: coverLetterField.id,
      form: coverLetterField.closest?.("form") || null
    } : null,
    pageUrl = window.location?.href,
    actionClicked = clickCoverLetterAttachAction();
  if (!actionClicked)
    return console.warn("[successfactors][Cover Letter] attach action button not found"),
      false;
  let fileInput = await waitForAttachmentFileInput(COVER_LETTER_FIELD_LABEL);
  if (!fileInput) return console.warn("[successfactors][Cover Letter] file input not found"),
    false;
  let coverLetterDataTransfer = await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetterInfo),
    fileName = coverLetterDataTransfer.files[0]?.name;
  if (fieldScope && !fileName) return false;
  let inputSnapshot = { name: fileInput.name, type: fileInput.type, form: fileInput.form },
    uploadResult = await (0, _dom.uploadFiles)(
      fileInput,
      coverLetterDataTransfer,
      updateProgress,
      fieldScope ? () => {} : updateFilledProgress,
      "Cover Letter",
      "required" === coverLetterStatus
    ),
    isOwnerReplaced = !!fieldScope
      && uploadResult.dispatched
      && "input-owner-changed" === uploadResult.reason
      && fileInput.name === inputSnapshot.name
      && fileInput.type === inputSnapshot.type
      && !!fileInput.form
      && fileInput.form !== inputSnapshot.form;
  if (!uploadResult.dispatched || "rejected" === uploadResult.status && !isOwnerReplaced) return false;
  let uploadButton = findUploadSubmitButton();
  if (!uploadButton && !fieldScope)
    return console.warn("[successfactors][Cover Letter] upload button not found"),
      false;
  uploadButton?.click();
  let confirmationPromise = fieldScope
      ? (0, _observer.waitForCondition)(
          () => window.location?.href === pageUrl && isCoverLetterUploadConfirmed(fileName, fieldScope),
          { timeout: 1e4, interval: 100, observeTarget: document.body }
        )
        .then(slotConfirmed => !!(slotConfirmed && window.location?.href === pageUrl && isCoverLetterUploadConfirmed(fileName, fieldScope))
          && (updateProgress({
            label: "Cover Letter",
            required: "required" === coverLetterStatus,
            type: "file"
          }),
            updateFilledProgress("Cover Letter"),
            true))
      : Promise.resolve(true),
    [isConfirmed] = await Promise.all([confirmationPromise, resolveSuccessFactorsProfileDialog(COVER_LETTER_PROFILE_DIALOG_TIMEOUT_MS)]);
  return isConfirmed || console.warn("[successfactors][Cover Letter] upload not confirmed by attachment slot"),
    isConfirmed
}
function findProfileLowerLayout() {
  return document.querySelector("div.profileLowerLayout")
}
function findProfilePanel(sectionKeywords) {
  let profileLayout = findProfileLowerLayout();
  if (!profileLayout) return null;
  let panels = Array.from(profileLayout.querySelectorAll(".sfCollapse.fd-panel, .sfCollapse, .fd-panel, div[aria-label]"));
  return panels.find(panel => {
      let panelLabel = panel.getAttribute("aria-label") || panel.querySelector("h2, [role='heading']")?.textContent || "";
      return includesAnyKeyword(panelLabel, sectionKeywords)
        || sectionKeywords === EXPERIENCE_SECTION_KEYWORDS && isCareerSection(panel)
    })
    || null
}
function getAccessibleButtonText(element) {
  let hiddenAriaLabels = Array.from(element.querySelectorAll(".hiddenAriaContent[aria-label]"))
      .map(hiddenSpan => hiddenSpan.getAttribute("aria-label")),
    labelledByTexts = (element.getAttribute("aria-labelledby") || "").split(/\s+/)
      .map(labelId => document.getElementById(labelId)?.textContent);
  return [
      element.getAttribute("aria-label"),
      element.getAttribute("title"),
      element.textContent,
      ...labelledByTexts,
      ...hiddenAriaLabels
    ].filter(Boolean)
    .join(" ")
}
function getSectionKeywords(sectionType) {
  return "education" === sectionType ? EDUCATION_SECTION_KEYWORDS : EXPERIENCE_SECTION_KEYWORDS
}
function findSectionActionButtons(container, sectionKeywords, action) {
  let actionKeywords = "delete" === action ? ["delete", "remove"] : ["add", "add another"],
    isCareerSection2 = sectionKeywords === EXPERIENCE_SECTION_KEYWORDS && isCareerSection(container);
  return Array.from(container.querySelectorAll('a[role="button"], button, [role="button"]'))
    .filter(button => {
      let buttonText = getAccessibleButtonText(button);
      return (isCareerSection2
          ? button.closest(".rcmFormSection, .sfCollapse, .fd-panel") === container
          : includesAnyKeyword(buttonText, sectionKeywords))
        && includesAnyKeyword(buttonText, actionKeywords)
    })
}
function findRepeatableSectionButtons(sectionType, action) {
  let section = findFormSection(sectionType);
  return section ? findSectionActionButtons(section, getSectionKeywords(sectionType), action) : []
}
function getSectionCounter(sectionType) {
  return "education" === sectionType ? countEducationSections : countExperienceSections
}
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
function getNormalizedText(element) {
  return (element?.textContent || "").replace(/\s+/g, " ").trim()
}
function normalizeFieldLabel(label) {
  return normalizeSectionText(label).replace(/\*/g, "").replace(/\s*:\s*$/g, "").trim()
}
function matchesAnyLabel(label, candidateLabels) {
  let normalizedLabel = normalizeFieldLabel(label);
  return candidateLabels.some(candidate => normalizedLabel === normalizeFieldLabel(candidate))
}
function readCellInputValue(cell) {
  let control = cell?.querySelector("input, textarea, select");
  return control ? "checkbox" === control.type ? control.checked ? "true" : "" : String(control.value || "").trim() : ""
}
function readTableFieldValue(row, labels) {
  let tableRows = Array.from(row.querySelectorAll("tr"));
  for (let tableRow of tableRows) {
    let cells = Array.from(tableRow.querySelectorAll("th, td"));
    if (cells.length < 2) continue;
    let cellLabel = getNormalizedText(cells[0]);
    if (!matchesAnyLabel(cellLabel, labels)) continue;
    let inputValue = readCellInputValue(cells[1]);
    if (inputValue) return inputValue;
    let titledElement = cells[1].querySelector("[title]"),
      titleValue = titledElement?.getAttribute("title")?.trim();
    if (titleValue) return titleValue;
    return getNormalizedText(cells[1])
  }
  return ""
}
function extractLabeledText(text, labels) {
  let labelPattern = labels.map(escapeRegExp).join("|"),
    stopLabels = [
      "Start Date", "From Date", "End Date", "Company Name", "Company", "Employer", "Organization",
      "Type of Business", "Title", "Job Title", "Position", "Function", "Country", "State", "City"
    ],
    stopPattern = stopLabels.map(escapeRegExp).join("|"),
    match = text.match(RegExp(
      `(?:^|\\s)(?:${labelPattern})\\s*:?\\s*(.*?)\\s*(?=(?:${stopPattern})\\s*:?|$)`,
      "i"
    ));
  return match?.[1]?.trim() || ""
}
function readExperienceRowField(row, labels) {
  let tableValue = readTableFieldValue(row, labels);
  return tableValue || extractLabeledText(getNormalizedText(row), labels)
}
function readExperienceRow(row) {
  return {
    company: readExperienceRowField(row, ["Company Name", "Company", "Employer", "Organization"]),
    text: getNormalizedText(row),
    title: readExperienceRowField(row, ["Title", "Job Title", "Position"])
  }
}
function getExperienceRows() {
  let experienceSection = findFormSection("experience");
  if (experienceSection) {
    let sectionComponents = Array.from(experienceSection.querySelectorAll(".rcmSectionComponent"));
    if (sectionComponents.length > 0) return sectionComponents
  }
  let experiencePanel = findProfilePanel(EXPERIENCE_SECTION_KEYWORDS);
  if (!experiencePanel) return [];
  let newRows = Array.from(experiencePanel.querySelectorAll('[id*="NEW_ROW"]'))
    .filter(row => row.querySelector('[id$="_fieldsLayout"], table[role="presentation"]'));
  if (newRows.length > 0) return newRows;
  let fieldLayouts = Array.from(experiencePanel.querySelectorAll('[id$="_fieldsLayout"], table[role="presentation"]')),
    rowSet = new Set;
  for (let fieldLayout of fieldLayouts)
    rowSet.add(fieldLayout.closest('[id*="NEW_ROW"], [id$="_row"], .bg_info.bgElem, .bg_info') ?? fieldLayout);
  return Array.from(rowSet)
}
function captureSuccessFactorsExperienceRows() {
  return { count: getExperienceRows().length }
}
function looksLikeProject(value) {
  let normalized = normalizeSectionText(value);
  return !!normalized
    && [
      "project", "portfolio", "capstone", "codelens", "metropulse", "notepad", "review assistant",
      "dashboard", "workspace"
    ].some(keyword => normalized.includes(keyword))
}
function isEmptyPlaceholder(value) {
  let normalized = normalizeSectionText(value);
  return !normalized
    || "no selection" === normalized
    || "unspecified" === normalized
    || "unknown" === normalized
    || "n/a" === normalized
    || "not applicable" === normalized
}
function isParsedProjectRow(row) {
  let isCompanyEmpty = isEmptyPlaceholder(row.company),
    isCompanyProject = looksLikeProject(row.company),
    isTitleEmpty = isEmptyPlaceholder(row.title),
    isTitleProject = looksLikeProject(row.title);
  return (!!isCompanyEmpty || !!isCompanyProject || !!isTitleEmpty || !!isTitleProject)
    && (isCompanyEmpty ? looksLikeProject([row.title, row.text].join(" ")) : isCompanyProject && isTitleEmpty || isTitleProject)
}
function findRowDeleteButton(row) {
  let buttons = Array.from(row.querySelectorAll('a[role="button"], button, [role="button"]'));
  return buttons.find(button => includesAnyKeyword(getAccessibleButtonText(button), ["delete", "remove"])) || null
}
async function cleanupSuccessFactorsParsedExperienceRows(capturedRows) {
  try {
    await (0, _observer.waitForCondition)(
      () => getExperienceRows().length !== capturedRows.count,
      { timeout: 1500, interval: 150, observeTarget: document.body }
    );
    let rows = getExperienceRows();
    for (let rowIndex = rows.length - 1; rowIndex >= 0; rowIndex -= 1) {
      let rowDetails = readExperienceRow(rows[rowIndex]);
      if (!isParsedProjectRow(rowDetails)) continue;
      let deleteButton = findRowDeleteButton(rows[rowIndex]);
      deleteButton && (deleteButton.click(), await (0, _delay.delay)(300))
    }
  } catch (error) {
    console.warn(
      "[successfactors][resume-parser-cleanup] failed to clean parsed Work History rows",
      error
    )
  }
}
async function waitForCountDecrease(getCount, previousCount, timeoutMs = 3e3) {
  return await (0, _observer.waitForCondition)(
    () => getCount() < previousCount,
    { timeout: timeoutMs, interval: 100, observeTarget: document.body }
  ),
    getCount()
}
async function reduceRepeatableSectionRows(sectionType, targetCount) {
  if (!findFormSection(sectionType)) return false;
  let countRows = getSectionCounter(sectionType),
    currentCount = countRows();
  for (; currentCount > targetCount;) {
    let deleteButtons = findRepeatableSectionButtons(sectionType, "delete"),
      lastDeleteButton = deleteButtons.at(-1);
    if (!lastDeleteButton) {
      console.warn(`[reduceRepeatableSectionRows] No delete button found for ${sectionType}`);
      break
    }
    lastDeleteButton.click();
    let newCount = await waitForCountDecrease(countRows, currentCount);
    if (newCount >= currentCount) {
      console.warn(`[reduceRepeatableSectionRows] ${sectionType} count did not decrease after click, breaking loop`);
      break
    }
    currentCount = newCount
  }
  return true
}
async function preclickAddButtons() {
  let shouldHandleEducation = shouldHandleRepeatableSection("education"),
    shouldHandleExperience = shouldHandleRepeatableSection("experience");
  if (console.info(
    "[SuccessFactors][preclickAddButtons] repeatable gate",
    JSON.stringify({
      structuredSectionCount: document.querySelectorAll(".rcmFormSection").length,
      structuredSectionLabels: getStructuredSectionLabels(),
      shouldHandleEducation: shouldHandleEducation,
      shouldHandleExperience: shouldHandleExperience
    })
  ),
    shouldHandleEducation && (await deleteEducationSections(), await (0, _delay.delay)(300)),
    shouldHandleExperience && (await deleteExperienceSections(), await (0, _delay.delay)(300)),
    shouldHandleEducation) {
    let educationCount = countEducationSections();
    educationCount < 1 && (await addEducationSection(), await (0, _delay.delay)(300))
  }
  if (shouldHandleExperience) {
    let experienceCount = countExperienceSections();
    experienceCount < 1 && (await addExperienceSection(), await (0, _delay.delay)(300))
  }
}
async function deleteEducationSections() {
  let wasReduced = await reduceRepeatableSectionRows("education", 0);
  if (wasReduced) return;
  let profileLayout = findProfileLowerLayout();
  if (!profileLayout) {
    console.warn("[deleteEducationSections] profileLowerLayout not found");
    return
  }
  let educationPanel = findProfilePanel(EDUCATION_SECTION_KEYWORDS),
    deleteButtons = educationPanel
      ? findSectionActionButtons(educationPanel, EDUCATION_SECTION_KEYWORDS, "delete")
      : findSectionActionButtons(profileLayout, EDUCATION_SECTION_KEYWORDS, "delete");
  if (0 === deleteButtons.length) {
    console.warn("[deleteEducationSections] No delete buttons found, trying XPath...");
    let deleteXPath = `
      //span[contains(@class, "hiddenAriaContent")
             and contains(@aria-label, "Education")]
      /parent::*[contains(translate(@title, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "delete")]
    `,
      xpathButton = (0, _xpath.getFirstOrderedNode)(deleteXPath);
    xpathButton && (deleteButtons = [xpathButton])
  }
  if (0 === deleteButtons.length) {
    console.warn("[deleteEducationSections] No delete buttons found after XPath");
    return
  }
  for (let deleteButton of deleteButtons) deleteButton.click(), await (0, _delay.delay)(300)
}
async function deleteExperienceSections() {
  let wasReduced = await reduceRepeatableSectionRows("experience", 0);
  if (wasReduced) return;
  let profileLayout = findProfileLowerLayout();
  if (!profileLayout) {
    console.warn("[deleteExperienceSections] profileLowerLayout not found");
    return
  }
  let experiencePanel = findProfilePanel(EXPERIENCE_SECTION_KEYWORDS),
    deleteButtons = experiencePanel
      ? findSectionActionButtons(experiencePanel, EXPERIENCE_SECTION_KEYWORDS, "delete")
      : findSectionActionButtons(profileLayout, EXPERIENCE_SECTION_KEYWORDS, "delete");
  if (0 === deleteButtons.length) {
    console.warn("[deleteExperienceSections] No delete buttons found, trying XPath...");
    let deleteXPath = `
      //span[contains(@class, "hiddenAriaContent")
             and contains(@aria-label, "Work Experience")]
      /parent::*[contains(translate(@title, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "delete")]
    `,
      xpathButton = (0, _xpath.getFirstOrderedNode)(deleteXPath);
    xpathButton && (deleteButtons = [xpathButton])
  }
  if (0 === deleteButtons.length) {
    console.warn("[deleteExperienceSections] No delete buttons found after XPath");
    return
  }
  for (let deleteButton of deleteButtons) deleteButton.click(), await (0, _delay.delay)(300)
}
function parseSectionRowCount(text) {
  let match = text?.replace(/\s+/g, " ").match(/(?:section\s+has|section\s+with)\s+(\d+)\s+rows?/i);
  return match ? parseInt(match[1], 10) : null
}
function countPanelRows(sectionKeywords) {
  let panel = findProfilePanel(sectionKeywords);
  if (!panel) return null;
  let rowCount = parseSectionRowCount(panel.textContent);
  if (null !== rowCount) return rowCount;
  let fieldLayouts = panel.querySelectorAll('[id$="_fieldsLayout"], table[role="presentation"]');
  return fieldLayouts.length > 0 ? fieldLayouts.length : null
}
function countRowsFromAriaContent(keywords) {
  let ariaSpans = Array.from(document.querySelectorAll("span.hiddenAriaContent, span[id$='_noItems']"));
  for (let span of ariaSpans) {
    let spanText = span.textContent?.replace(/\s+/g, " ").trim() || "",
      lowerText = spanText.toLowerCase(),
      isMatchingSection = keywords.some(keyword => lowerText.includes(keyword));
    if (!isMatchingSection) continue;
    let rowCount = parseSectionRowCount(spanText);
    if (null !== rowCount) return rowCount
  }
  return null
}
function countEducationSections() {
  let educationSection = findFormSection("education"),
    sectionCount = educationSection ? getSectionRowCount(educationSection) : null;
  if (null !== sectionCount) return sectionCount;
  let educationContainer = document.querySelector("#education, #educationNA");
  if (educationContainer) {
    let childCount = educationContainer.children.length;
    return childCount
  }
  let panelCount = countPanelRows(EDUCATION_SECTION_KEYWORDS);
  if (null !== panelCount) return panelCount;
  let ariaCount = countRowsFromAriaContent(EDUCATION_SECTION_KEYWORDS);
  if (null !== ariaCount) return ariaCount;
  console.warn("[countEducationSections] Education container not found, trying h2 search...");
  let headings = Array.from(document.querySelectorAll("h2")),
    educationHeading = headings.find(heading => heading.textContent?.toLowerCase().includes("education"));
  if (educationHeading && educationHeading.nextElementSibling) {
    let spans = educationHeading.nextElementSibling.querySelectorAll("span");
    for (let span of spans) {
      let spanText = span.textContent?.trim(),
        rowCount = parseSectionRowCount(spanText);
      if (null !== rowCount) return rowCount
    }
  }
  return console.warn("[countEducationSections] Unable to extract count from XPath"),
    0
}
function countExperienceSections() {
  let experienceSection = findFormSection("experience"),
    sectionCount = experienceSection ? getSectionRowCount(experienceSection) : null;
  if (null !== sectionCount) return sectionCount;
  let experienceContainer = document.querySelector("#outsideWorkExperience, #outsideWorkExperienceNA");
  if (experienceContainer) {
    let childCount = experienceContainer.children.length;
    return childCount
  }
  let panelCount = countPanelRows(EXPERIENCE_SECTION_KEYWORDS);
  if (null !== panelCount) return panelCount;
  let ariaCount = countRowsFromAriaContent(EXPERIENCE_SECTION_KEYWORDS);
  if (null !== ariaCount) return ariaCount;
  console.warn("[countExperienceSections] Experience container not found, trying h2 search...");
  let headings = Array.from(document.querySelectorAll("h2")),
    experienceHeading = headings.find(heading => {
      let headingText = heading.textContent?.toLowerCase() || "";
      return headingText.includes("experience") || headingText.includes("employ") || headingText.includes("work history")
    });
  if (experienceHeading && experienceHeading.nextElementSibling) {
    let spans = experienceHeading.nextElementSibling.querySelectorAll("span");
    for (let span of spans) {
      let spanText = span.textContent?.trim(),
        rowCount = parseSectionRowCount(spanText);
      if (null !== rowCount) return rowCount
    }
  }
  return console.warn("[countExperienceSections] Unable to extract count from XPath"),
    0
}
async function waitForCountIncrease(getCount, previousCount, timeoutMs = 3e3) {
  return await (0, _observer.waitForCondition)(
    () => getCount() > previousCount,
    { timeout: timeoutMs, interval: 100, observeTarget: document.body }
  ),
    getCount()
}
function findAddButton(sectionType) {
  let sectionAddButton = findSectionAddRowButton(sectionType);
  if (sectionAddButton) return sectionAddButton;
  if ("experience" === sectionType) {
    let fallbackAddButton = findSectionAddLinkButton(sectionType);
    if (fallbackAddButton) return fallbackAddButton
  }
  let sectionLabel = "education" === sectionType ? "Education" : "Work Experience",
    addXPath = `//span[contains(@class, "hiddenAriaContent") and contains(@aria-label, "${sectionLabel}")]
    /parent::*[contains(translate(@title, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "add")]`;
  return (0, _xpath.getFirstOrderedNode)(addXPath) || findSectionAddLinkButton(sectionType)
}
function hasSuccessFactorsRepeatableSurface(sectionType) {
  return !!findFormSection(sectionType)
    || !!findProfilePanel(getSectionKeywords(sectionType))
    || !!findAddButton(sectionType)
}
async function waitForAddButton(sectionType) {
  let addButton = findAddButton(sectionType);
  if (addButton) return addButton;
  if (!findFormSection(sectionType) && !findProfilePanel(getSectionKeywords(sectionType))) return null;
  let hasAddButton = await (0, _observer.waitForCondition)(
    () => !!findAddButton(sectionType),
    { timeout: 3e3, interval: 100, observeTarget: document.body }
  );
  return hasAddButton ? findAddButton(sectionType) : null
}
async function addEducationSection() {
  let addButton = await waitForAddButton("education");
  return addButton ? (addButton.click(), true) : (console.warn("[addEducationSection] Add button not found"),
    false)
}
async function addExperienceSection() {
  let addButton = await waitForAddButton("experience");
  return addButton ? (addButton.click(), true) : (console.warn("[addExperienceSection] Add button not found"),
    false)
}
async function expandForm(profile) {
  let sections = [
      {
        type: "education",
        records: profile.education,
        count: countEducationSections,
        add: addEducationSection
      },
      {
        type: "experience",
        records: profile.workExperience,
        count: countExperienceSections,
        add: addExperienceSection
      }
    ],
    hasChanged = false;
  for (let section of sections) {
    if (!hasSuccessFactorsRepeatableSurface(section.type)) continue;
    let targetCount = Array.isArray(section.records) ? section.records.length : 0,
      initialCount = section.count();
    targetCount > 0 && await reduceRepeatableSectionRows(section.type, targetCount);
    let currentCount = section.count();
    for (currentCount !== initialCount && (hasChanged = true); currentCount < targetCount && await section.add();) {
      let newCount = await waitForCountIncrease(section.count, currentCount);
      if (newCount <= currentCount) {
        console.warn(`[expandForm] ${section.type} count did not increase after click, breaking loop`);
        break
      }
      hasChanged = true, currentCount = newCount
    }
  }
  hasChanged && await (0, _delay.delay)(500)
}
async function preFillForm() {
  await (0, _delay.delay)(500)
}
async function fillSkills(profile) {
  try {
    let headings = Array.from(document.querySelectorAll("h2")),
      skillsHeading = headings.find(heading => heading.textContent?.toLowerCase().includes("skill"));
    if (!skillsHeading) return;
    let skillsContainer = skillsHeading.nextElementSibling;
    if (!skillsContainer) return;
    let skillProfiler = skillsContainer.querySelector("ui5-input-xweb-skill-profiler");
    if (!skillProfiler || !skillProfiler.shadowRoot) return;
    let skillInput = skillProfiler.shadowRoot.querySelector('input[type="text"]');
    if (!skillInput) return;
    let skills = profile?.skills || [];
    for (let skill of skills) {
      skillInput.focus(),
        await (0, _delay.delay)(100),
        skillInput.value = skill,
        skillInput.dispatchEvent(new Event("input", { bubbles: true })),
        await (0, _delay.delay)(500);
      let suggestionItem = skillProfiler.querySelector("ui5-suggestion-item-xweb-skill-profiler");
      if (suggestionItem) {
        let suggestionText = suggestionItem.shadowRoot.querySelector("span");
        suggestionText.click(), await (0, _delay.delay)(200)
      } else console.warn(`[fillSkills] No suggestion found for skill: ${skill}`)
    }
  } catch (error) {
    console.error("[fillSkills] Error:", error)
  }
}
function submitHandler(autofillSnapshot, additionalAutofillData = {}) {
  let submitSnapshot = (0, _rules.getFormSnapshot)(),
    additionalSubmitData = (0, _rules.getAdditionalFormSnapshotData)();
  (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)({
    formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
    autofillSnapshot: autofillSnapshot,
    submitSnapshot: submitSnapshot,
    additionalAutofillData: additionalAutofillData,
    additionalSubmitData: additionalSubmitData,
    source: "successfactors"
  })
}
