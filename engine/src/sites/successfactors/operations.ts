import { sendToBackground } from "../../platform/messaging";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { waitForFormToSettle } from "../../fill/methods/form-settle";
import { waitForCondition } from "../../fill/methods/observer";
import { sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { FIELD_TYPE } from "../../constants/core-enums";
import { isSuccessFactorsUI5SuggestionInput, fillSuccessFactorsUI5Suggestion } from "./ui5-fields";
import { getSuccessFactorsUI5Host } from "./control-owner";
import { findSuccessFactorsUI5ResumeSurface, hasSuccessFactorsUI5ResumeReceipt } from "./ui5-upload";
import { getFirstOrderedNode } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { useUrlStore } from "../../store/url";
import dayjs from "dayjs";
import { hasSelectedUSCountry, hasUSStateReferenceCandidates } from "../us-state-candidates";
import { getSuccessFactorsUSStateSearchCandidates, isSuccessFactorsUSStateEquivalent } from "./state-candidates";
import { isSuccessFactorsAddressCountryLabel, isSuccessFactorsCountryCatalogLabel } from "./country-labels";
import { hasSuccessFactorsCountryReferenceCandidates } from "./country-candidates";
import { readSuccessFactorsCountryOptions } from "./country-options";
import { SUCCESSFACTORS_ADDRESS_OWNER, isSuccessFactorsAddressStateLabel } from "./address-scope";
import { resolveSuccessFactorsCheckboxAnswer } from "./checkbox-answer";
import { resolveCPKCIdenticalVisibleAnswer, getCPKCIdenticalVisibleItem } from "./cpkc-visible-answer";
import { isSuccessFactorsApplicantInput } from "./applicant-input";
import { isSuccessFactorsTextWithinLimits, isSuccessFactorsTextCommitted, hasSuccessFactorsFieldValidationError } from "./field-validation";
import { getFormSnapshot, getAdditionalFormSnapshotData } from "./rules";
import { getSuccessFactorsComboboxItems, getSuccessFactorsOwnedComboboxList, getSuccessFactorsComboboxOptionText, getSuccessFactorsNativeSelectOptions } from "./select-options";
import { COVER_LETTER_LABEL } from "../../constants/sites/shared";
import { RESUME_FIELD_LABEL, EDUCATION_SECTION_KEYWORDS, EXPERIENCE_SECTION_KEYWORDS, IMMEDIATE_START_DATE_VALUES, UI5_DATE_PICKER_TAGS, COUNTRY_ALIAS_GROUPS, KEEP_CURRENT_PROFILE_TITLE, KEEP_PROFILE_BUTTON_SELECTOR, OVERWRITE_PROFILE_BUTTON_SELECTOR, PORTLET_BACKGROUND_SELECTOR, UPLOAD_BUTTON_SELECTOR, PROFILE_DIALOG_TIMEOUT_MS, COVER_LETTER_PROFILE_DIALOG_TIMEOUT_MS, UPLOAD_IDLE_GRACE_MS, PROFILE_REBUILD_TIMEOUT_MS, PROFILE_REBUILD_QUIET_MS, PROFILE_REBUILD_SETTLE_MAX_MS, RESUME_ALIASES, COVER_LETTER_ALIASES, SEARCH_COMBOBOX_OPTIONS_MAX_ATTEMPTS, WAIT_FOR_COUNTRY_COMMIT_MAX_ATTEMPTS, MAX_POLLS, UPLOAD_RESUME_MAX_ATTEMPTS, STOP_LABELS, DELETE_EDUCATION_SECTIONS_DELETE_X_PATH, DELETE_EXPERIENCE_SECTIONS_DELETE_X_PATH } from "../../constants/sites/successfactors";
function toSuccessFactorsDateValue(dateValue) {
  const normalizedDateValue = dateValue.trim().toLowerCase();
  if (IMMEDIATE_START_DATE_VALUES.has(normalizedDateValue)) return dayjs().format("MM/DD/YYYY");
  const parsedDate = dayjs(dateValue);
  return parsedDate.isValid() ? parsedDate.format("MM/DD/YYYY") : (console.warn("[fillInputTextField] Date value is not a date, leaving the field unchanged"), null);
}
function dispatchFieldEvent(element, eventType) {
  element.dispatchEvent(new Event(eventType, {
    bubbles: true,
    composed: true
  }));
}
function normalizeLabelText(text) {
  return (text || "").replace(/\u00a0/g, " ").replace(/\*/g, " ").replace(/\s*:\s*$/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function normalizeKeywordText(text) {
  return normalizeLabelText(text);
}
function includesAnyKeyword(text, keywords) {
  const normalizedText = normalizeKeywordText(text);
  return keywords.some(keyword => normalizedText.includes(normalizeKeywordText(keyword)));
}
function compactLabelText(text) {
  return normalizeLabelText(text).replace(/[^a-z0-9]/g, "");
}
function isAttachmentLabelMatch(actualLabel, expectedLabel) {
  const compactActual = compactLabelText(actualLabel);
  const compactExpected = compactLabelText(expectedLabel);
  if (!compactActual || !compactExpected) return false;
  if (RESUME_ALIASES.has(compactExpected)) return RESUME_ALIASES.has(compactActual);
  return COVER_LETTER_ALIASES.has(compactExpected) ? COVER_LETTER_ALIASES.has(compactActual) : compactActual === compactExpected;
}
function isElementVisible(element) {
  if (!(element instanceof HTMLElement) || element.classList.contains("displayNone") || element.getAttribute("aria-hidden") === "true") return false;
  const computedStyle = window.getComputedStyle(element);
  return computedStyle.display !== "none" && computedStyle.visibility !== "hidden";
}
function findAttachmentField(attachmentLabel) {
  return Array.from(document.querySelectorAll(".RCMFormField.attachmentField, .RCMFormField.rcmFormElement.attachmentField")).find(field => {
    const fieldLabelText = field.querySelector(".rcmFormFieldLabel")?.textContent;
    return isAttachmentLabelMatch(fieldLabelText, attachmentLabel);
  }) || null;
}
function findAttachmentDeleteButton(container) {
  if (!container) return null;
  const candidates = Array.from(container.querySelectorAll('button, a, span[role="button"], div[role="button"], [title], [aria-label]'));
  return candidates.find(candidate => {
    const candidateText = normalizeLabelText([candidate.textContent, candidate.getAttribute("title"), candidate.getAttribute("aria-label"), candidate.getAttribute("onclick")].filter(Boolean).join(" "));
    return isElementVisible(candidate) && /delete|remove/.test(candidateText);
  }) || null;
}
function getElementActionText(element) {
  return normalizeLabelText([element.textContent, element.getAttribute("title"), element.getAttribute("aria-label"), element.getAttribute("id")].filter(Boolean).join(" "));
}
function isDeleteActionElement(element) {
  return element.classList.contains("removeAttachments") || element.classList.contains("glyphicon-trash") || !!element.querySelector(".removeAttachments, .glyphicon-trash") || /\b(delete|remove)\b/.test(getElementActionText(element));
}
function isAttachActionElement(element) {
  return !(!isElementVisible(element) || isDeleteActionElement(element)) && (element.classList.contains("addAttachments") || element.classList.contains("glyphicon-plus-sign") || !!element.querySelector(".addAttachments, .glyphicon-plus-sign") || /\b(upload|attach|add)\b/.test(getElementActionText(element)));
}
function getAttachmentFieldParts(attachmentLabel, container = findAttachmentField(attachmentLabel)) {
  const labelElement = container?.querySelector(".rcmFormFieldLabel");
  const attachButton = container?.querySelector('[id$="_attach"]');
  const actionButton = Array.from(container?.querySelectorAll('.attachActions [role="button"], .attachActions, [id$="_attachIcon"]') || []).find(isAttachActionElement) || null;
  const successIcon = container?.querySelector('[id$="_attachSuccess"]');
  const downloadLabel = container?.querySelector('[id$="_attachDownloadLabel"]');
  const downloadLink = downloadLabel?.querySelector("a");
  const uploadedFileName = downloadLabel?.querySelector('[id$="_attachDownloadLabelLink"]') || downloadLink || downloadLabel;
  const deleteButton = findAttachmentDeleteButton(container);
  return {
    container,
    label: labelElement,
    actionButton,
    attachButton,
    successIcon,
    downloadLabel,
    downloadLink,
    uploadedFileName,
    deleteButton
  };
}
function hasUploadedAttachment(attachment) {
  if (!attachment.container || !isElementVisible(attachment.downloadLabel) || Array.from(attachment.container.querySelectorAll(".attachLoading")).some(isElementVisible)) return false;
  const uploadedFileName = attachment.uploadedFileName?.textContent?.trim();
  return !!uploadedFileName && (!!attachment.attachButton?.classList.contains("successBtn") || !!attachment.container.querySelector(".removeAttachments") || !!attachment.downloadLink);
}
function isElementTreeVisible(element) {
  if (!element || element.isConnected === false) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) if (ancestor.getAttribute("hidden") !== null || !isElementVisible(ancestor)) return false;
  return true;
}
function isCoverLetterUploadConfirmed(expectedFileName?, expectedSlot?) {
  const coverLetterFields = Array.from(document.querySelectorAll(".RCMFormField.attachmentField, .RCMFormField.rcmFormElement.attachmentField")).filter(field => isAttachmentLabelMatch(field.querySelector(".rcmFormFieldLabel")?.textContent, COVER_LETTER_LABEL) && isElementTreeVisible(field) && (!expectedSlot?.fieldId || field.id === expectedSlot.fieldId) && (!expectedSlot?.form || field.closest("form") === expectedSlot.form));
  if (coverLetterFields.length !== 1) return false;
  const attachment = getAttachmentFieldParts(COVER_LETTER_LABEL, coverLetterFields[0]);
  if (!attachment.container || !isElementTreeVisible(attachment.downloadLabel) || !isElementTreeVisible(attachment.uploadedFileName)) return false;
  const uploadedFileName = attachment.uploadedFileName?.textContent?.trim();
  return !(!uploadedFileName || expectedFileName && uploadedFileName !== expectedFileName || Array.from(attachment.container.querySelectorAll(".attachLoading")).some(isElementTreeVisible) || attachment.container.getAttribute("aria-invalid") === "true" || Array.from(attachment.container.querySelectorAll('.rcmValidationMsgArea, .error, .errorMessage, [aria-invalid="true"]')).some(validationElement => isElementTreeVisible(validationElement) && (validationElement.getAttribute("aria-invalid") === "true" || !!validationElement.textContent?.trim()))) && (!!attachment.attachButton?.classList.contains("successBtn") && isElementTreeVisible(attachment.attachButton) || Array.from(attachment.container.querySelectorAll(".removeAttachments")).some(isElementTreeVisible) || isElementTreeVisible(attachment.downloadLink));
}
function findProfileCoverLetterUpload() {
  const summaryContainers = Array.from(document.querySelectorAll(".candidate_summary_details, .candidate_summary, .candProfileUpperRight"));
  const coverLetterContainer = summaryContainers.find(summary => {
    const summaryText = getElementActionText(summary);
    return summaryText.includes("cover letter") && (summaryText.includes("upload cover letter") || summaryText.includes("attach your cover letter") || summaryText.includes("cover letter is not on file"));
  }) || null;
  if (!coverLetterContainer) return {
    container: null,
    actionButton: null
  };
  const uploadButtons = Array.from(coverLetterContainer.querySelectorAll('a[title="Upload Cover Letter"], a[aria-label="Upload Cover Letter"], a[id$="_uploadButton"][role="button"], a[role="button"]')).filter(uploadCandidate => {
    const buttonText = getElementActionText(uploadCandidate);
    return buttonText.includes("upload cover letter") || buttonText.includes("attach your cover letter") || buttonText.includes("uploadbutton");
  });
  const actionButton = uploadButtons.find(uploadButton => uploadButton.id.endsWith("_uploadButton")) || uploadButtons.find(visibleButton => isElementVisible(visibleButton)) || null;
  return {
    container: coverLetterContainer,
    actionButton
  };
}
function findFallbackFileInput() {
  const fileInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="file"], input[type="file"].fileUpload, input[type="file"][name="fileData1"]')).filter(input => input.isConnected && !input.disabled);
  return fileInputs.find(fileInput => fileInput.classList.contains("fileUpload") || fileInput.name === "fileData1") || fileInputs.at(-1) || null;
}
function findAttachmentFileInput(attachmentLabel) {
  const attachmentField = findAttachmentField(attachmentLabel);
  const fileInput = attachmentField?.querySelector('input[type="file"]');
  return fileInput || findFallbackFileInput();
}
function findUploadSubmitButton() {
  return document.querySelector('button[title="Upload"][name="Upload"][type="button"]');
}
function normalizeSectionText(text) {
  return (text || "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function matchesSectionKeywords(text, sectionType) {
  const normalizedText = normalizeSectionText(text);
  return sectionType === "education" ? EDUCATION_SECTION_KEYWORDS.some(educationKeyword => normalizedText.includes(normalizeSectionText(educationKeyword))) : EXPERIENCE_SECTION_KEYWORDS.some(experienceKeyword => normalizedText.includes(normalizeSectionText(experienceKeyword)));
}
function getSectionHeadingText(section) {
  const headingText = section.querySelector(".rcmFormSectionTopBar")?.textContent || section.querySelector("h2")?.textContent || "";
  const ariaLabelText = Array.from(section.querySelectorAll(".hiddenAriaContent[aria-label]")).map(hiddenLabel => hiddenLabel.getAttribute("aria-label") || "").join(" ");
  return `${headingText} ${ariaLabelText}`;
}
function isCareerSection(section) {
  const headingText = section.querySelector(".rcmFormSectionTopBar")?.textContent || section.getAttribute("aria-label") || section.querySelector("h2")?.textContent || "";
  return normalizeSectionText(headingText) === "career";
}
function findFormSection(sectionType) {
  const sections = Array.from(document.querySelectorAll(".rcmFormSection"));
  return sections.find(section => sectionType === "experience" && isCareerSection(section) || matchesSectionKeywords(getSectionHeadingText(section), sectionType)) || null;
}
function shouldHandleRepeatableSection(sectionType) {
  const hasStructuredSections = document.querySelectorAll(".rcmFormSection").length > 0;
  return !hasStructuredSections || !!findFormSection(sectionType);
}
function getStructuredSectionLabels() {
  return Array.from(document.querySelectorAll(".rcmFormSection")).map(section => getSectionHeadingText(section).replace(/\s+/g, " ").trim()).filter(Boolean);
}
function getSectionRowCount(section) {
  const rowComponents = section.querySelectorAll(".rcmSectionComponent");
  if (rowComponents.length > 0) return rowComponents.length;
  const sectionText = normalizeSectionText(section.textContent);
  if (sectionText.includes("there are no items in this section")) return 0;
  const spanTexts = Array.from(section.querySelectorAll("span")).map(span => span.textContent || "");
  if (spanTexts.some(spanText => normalizeSectionText(spanText).includes("there are no items in this section"))) return 0;
  const rowCountText = spanTexts.find(candidateText => /section\s+(?:with|has)\s+\d+\s+rows?/i.test(candidateText));
  const rowCountMatch = rowCountText?.match(/section\s+(?:with|has)\s+(\d+)\s+rows?/i);
  return rowCountMatch ? parseInt(rowCountMatch[1], 10) : null;
}
function findSectionAddRowButton(sectionType) {
  const section = findFormSection(sectionType);
  return section ? section.querySelector('[id$="_addRowBtn"], .addRowButton, [role="button"][title="Add new row"]') : null;
}
function getButtonLabelText(element) {
  return normalizeSectionText([element.textContent, element.getAttribute("aria-label"), element.getAttribute("title")].filter(Boolean).join(" "));
}
function isSectionAddButton(button, sectionType) {
  const buttonText = getButtonLabelText(button);
  return !!buttonText.includes("add") && matchesSectionKeywords(buttonText, sectionType);
}
function findSectionAddLinkButton(sectionType) {
  const buttons = Array.from(document.querySelectorAll('a[role="button"]'));
  return buttons.find(button => isSectionAddButton(button, sectionType)) || null;
}
function clickAttachmentActionButton(attachmentLabel) {
  const attachment = getAttachmentFieldParts(attachmentLabel);
  return !!attachment.actionButton && ((attachment.actionButton as HTMLButtonElement).click(), true);
}
function clickCoverLetterAttachAction() {
  if (clickAttachmentActionButton(COVER_LETTER_LABEL)) return true;
  const profileUpload = findProfileCoverLetterUpload();
  return !!profileUpload.actionButton && ((profileUpload.actionButton as HTMLButtonElement).click(), true);
}
async function waitForAttachmentFileInput(attachmentLabel) {
  const isFileInputReady = await waitForCondition(() => !!findAttachmentFileInput(attachmentLabel), {
    timeout: 4000,
    interval: 100,
    observeTarget: document.body
  });
  return isFileInputReady ? findAttachmentFileInput(attachmentLabel) : null;
}
function isMarkedRequired(element) {
  return !!element && (element.getAttribute("required") !== null || element.getAttribute("aria-required") === "true" || element.getAttribute("title")?.trim().toLowerCase() === "required");
}
export function getSuccessFactorsCoverLetterStatus() {
  const attachmentField = getAttachmentFieldParts(COVER_LETTER_LABEL);
  const profileUpload = findProfileCoverLetterUpload();
  const hasAttachmentField = !!attachmentField.container && (!!attachmentField.actionButton || !!attachmentField.attachButton || !!attachmentField.successIcon || !!attachmentField.downloadLabel);
  const hasProfileUpload = !!profileUpload.container && !!profileUpload.actionButton;
  if (hasAttachmentField) {
    const {
      container,
      label: fieldLabel,
      actionButton,
      attachButton
    } = attachmentField;
    const isRequired = !!fieldLabel?.textContent?.includes("*") || !!fieldLabel?.querySelector(".required, .requiredAccessible") || [container, fieldLabel, actionButton, attachButton, ...Array.from(container.querySelectorAll('input[type="file"]'))].some(isMarkedRequired);
    return isRequired ? "required" : "optional";
  }
  return hasProfileUpload ? isMarkedRequired(profileUpload.actionButton) ? "required" : "optional" : "";
}
export async function fillInputTextField(input, value) {
  try {
    if (!input || input.isConnected === false || input.disabled || input.matches?.(":disabled") || input.readOnly) {
      console.warn("[fillInputTextField] Invalid input element");
      return false;
    }
    const datePickerHost = findUI5DatePickerHost(input);
    const isDateInput = input.getAttribute("aria-roledescription") === "Date Input" || !!datePickerHost;
    let valueToFill = value;
    if (isDateInput) {
      const formattedDate = toSuccessFactorsDateValue(value);
      if (formattedDate === null) return false;
      valueToFill = formattedDate;
      if (datePickerHost) {
        let formatResponse;
        const parsedDate = dayjs(formattedDate);
        const markerId = `ti-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        datePickerHost.setAttribute("data-ti-clear-date", markerId);
        try {
          formatResponse = await sendToBackground({
            name: "clearSuccessFactorsDatePicker",
            body: {
              markerId,
              action: "format",
              date: {
                year: parsedDate.year(),
                month: parsedDate.month() + 1,
                day: parsedDate.date()
              }
            }
          }).catch(() => null);
        } finally {
          datePickerHost.removeAttribute("data-ti-clear-date");
        }
        if (formatResponse?.status !== "formatted" || !formatResponse.value.trim() || input.isConnected === false || input.disabled || input.readOnly || findUI5DatePickerHost(input) !== datePickerHost) return false;
        valueToFill = formatResponse.value;
      }
    }
    if (!isSuccessFactorsTextWithinLimits(input, valueToFill)) return false;
    const originalForm = input.closest?.("form");
    const originalParent = input.parentElement;
    const originalDocument = input.ownerDocument;
    const isPlainTextInput = !isDateInput && !!originalForm && input.getRootNode?.() === originalDocument && (input.tagName === "TEXTAREA" || ["text", "email", "url"].includes((input.getAttribute("type") || "text").toLowerCase())) && !input.getAttribute("role") && !input.getAttribute("aria-roledescription") && !input.getAttribute("pattern") && !input.getAttribute("inputmode") && !input.closest?.(".sfCascadingPicklist");
    if (isPlainTextInput) {
      const isInputStable = () => input.isConnected === true && input.ownerDocument === originalDocument && input.closest("form") === originalForm && input.parentElement === originalParent && !input.disabled && !input.readOnly;
      input.focus();
      if (!isInputStable() || (input.value = "", dispatchFieldEvent(input, "input"), !isInputStable()) || (input.value = valueToFill, dispatchFieldEvent(input, "input"), dispatchFieldEvent(input, "change"), !isInputStable())) return false;
      input.blur();
      await delay(200);
      return isInputStable() && isSuccessFactorsTextCommitted(input, valueToFill);
    }
    input.focus();
    await delay(100);
    input.value = "";
    dispatchFieldEvent(input, "input");
    await delay(100);
    input.value = valueToFill;
    dispatchFieldEvent(input, "input");
    dispatchFieldEvent(input, "change");
    await delay(100);
    input.blur();
    await delay(100);
    const ui5Host = findUI5DatePickerHost(input) || getSuccessFactorsUI5Host(input);
    if (ui5Host) {
      const isValueCommitted = () => isSuccessFactorsTextCommitted(input, valueToFill) && ui5Host.getAttribute("value") === valueToFill && [ui5Host, getSuccessFactorsUI5Host(input)].every(host => !["negative", "error"].includes(host?.getAttribute("value-state")?.toLowerCase() || ""));
      await waitForCondition(() => input.isConnected === false || isValueCommitted(), {
        timeout: 1500,
        interval: 50,
        observeTarget: ui5Host
      });
      return isValueCommitted();
    }
    return isSuccessFactorsTextCommitted(input, valueToFill);
  } catch (error) {
    console.warn("[fillInputTextField] Error:", error);
    return false;
  }
}
function findUI5DatePickerHost(element) {
  let current = element;
  while (current) {
    if (UI5_DATE_PICKER_TAGS.has(current.tagName)) return current;
    const rootNode = typeof current.getRootNode === "function" ? current.getRootNode() : null;
    current = rootNode?.host ?? null;
  }
  return null;
}
export async function clearSuccessFactorsDateInput(input) {
  if (!input || input.isConnected === false) return false;
  const datePickerHost = findUI5DatePickerHost(input);
  if (datePickerHost) {
    if (!datePickerHost.getAttribute("value")) return true;
    const markerId = `ti-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    datePickerHost.setAttribute("data-ti-clear-date", markerId);
    const clearResponse = await sendToBackground({
      name: "clearSuccessFactorsDatePicker",
      body: {
        markerId
      }
    }).catch(() => null);
    datePickerHost.removeAttribute("data-ti-clear-date");
    return clearResponse?.status === "cleared";
  }
  return !input.value || (input.focus(), await delay(100), input.value = "", dispatchFieldEvent(input, "input"), dispatchFieldEvent(input, "change"), await delay(100), input.blur(), input.value === "");
}
export function simulateTyping(input, text, shouldContinue?) {
  if (shouldContinue?.() === false || (input.focus(), shouldContinue?.() === false)) return false;
  input.value = "";
  for (let i = 0; i < text.length; i++) {
    if (shouldContinue?.() === false) return false;
    const character = text[i];
    const typedValue = text.slice(0, i + 1);
    const isLetter = character.length === 1 && /[a-zA-Z]/.test(character);
    const keyCode = isLetter ? `Key${character.toUpperCase()}` : "Unidentified";
    input.dispatchEvent(new KeyboardEvent("keydown", {
      key: character,
      code: keyCode,
      bubbles: true,
      cancelable: true
    }));
    if (shouldContinue?.() === false || (input.value = typedValue, input.dispatchEvent(new InputEvent("input", {
      data: character,
      inputType: "insertText",
      bubbles: true
    })), shouldContinue?.() === false)) return false;
    input.dispatchEvent(new KeyboardEvent("keyup", {
      key: character,
      code: keyCode,
      bubbles: true,
      cancelable: true
    }));
  }
  return shouldContinue?.() !== false;
}
function getComboboxItems(listbox) {
  return getSuccessFactorsComboboxItems(listbox);
}
function normalizeOptionText(text) {
  return text.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}
function compactOptionText(text) {
  return normalizeOptionText(text).replace(/[^\p{L}\p{N}]/gu, "");
}
function isCountryLabel(label) {
  return normalizeOptionText(label || "").includes("country");
}
function areCountryAliases(leftValue, rightValue) {
  const compactLeft = compactOptionText(leftValue);
  const compactRight = compactOptionText(String(rightValue));
  return !!compactLeft && !!compactRight && COUNTRY_ALIAS_GROUPS.some(aliasGroup => aliasGroup.includes(compactLeft) && aliasGroup.includes(compactRight));
}
function getCountrySearchCandidates(value) {
  const trimmedValue = String(value ?? "").trim();
  return trimmedValue ? COUNTRY_ALIAS_GROUPS.some(aliasGroup => aliasGroup.includes(compactOptionText(trimmedValue))) ? [trimmedValue, "USA", "United States", "United States of America", "US"].map(rawCandidate => rawCandidate.trim()).filter((candidate, index, allCandidates) => {
    if (!candidate) return false;
    const compactCandidate = compactOptionText(candidate);
    return allCandidates.findIndex(otherCandidate => compactOptionText(otherCandidate) === compactCandidate) === index;
  }) : [trimmedValue] : [];
}
function isOptionTextMatch(optionText, targetValue, matchOptions: Record<string, any> = {}) {
  const targetText = String(targetValue).trim();
  if (!optionText.trim() || !targetText) return false;
  const normalizedOption = normalizeOptionText(optionText);
  const normalizedTarget = normalizeOptionText(targetText);
  const compactOption = compactOptionText(optionText);
  const compactTarget = compactOptionText(targetText);
  return optionText === targetText || normalizedOption === normalizedTarget || !!compactOption && !!compactTarget && compactOption === compactTarget || matchOptions.allowCountryAliases === true && areCountryAliases(optionText, targetValue);
}
function isOptionItemMatch(optionItem, targetValue, allowCountryAliases = false) {
  const itemText = optionItem.querySelector("a")?.textContent?.trim() || optionItem.textContent?.trim() || "";
  return isOptionTextMatch(itemText, targetValue, {
    allowCountryAliases
  });
}
export function resolveSelectTarget(rule, answer, allowCountryAliases) {
  const isOrdinalAnswer = typeof answer === "number" || typeof answer === "string" && /^\d+$/.test(answer.trim());
  const options = rule.options;
  const findMatchingOptions = candidateValue => (Array.isArray(options) ? options : []).filter(option => typeof option === "string" && isOptionTextMatch(option, candidateValue, {
    allowCountryAliases
  }));
  let targetValue = answer;
  let isResolvedOrdinal = false;
  if (isOrdinalAnswer && options != null) {
    if (!Array.isArray(options)) return null;
    const optionIndex = Number(answer) - 1;
    if (Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex < options.length) targetValue = options[optionIndex];else {
      const matchingOptions = findMatchingOptions(answer);
      if (matchingOptions.length !== 1) return null;
      targetValue = matchingOptions[0];
    }
    if (typeof targetValue !== "string" || findMatchingOptions(targetValue).length !== 1) return null;
    isResolvedOrdinal = true;
  } else if (findMatchingOptions(targetValue).length > 1) return null;
  const normalizedTarget = normalizeOptionText(String(targetValue ?? ""));
  return normalizedTarget && normalizedTarget !== "no selection" ? {
    value: targetValue,
    useLiveOptionIndex: isOrdinalAnswer && !isResolvedOrdinal,
    resolvedAdvertisedOrdinal: isResolvedOrdinal
  } : null;
}
function isComboboxValueCommitted(input, expectedValue) {
  const isValueMatch = isOptionTextMatch(input.value || "", expectedValue, {
    allowCountryAliases: true
  });
  const title = input.getAttribute("title") || "";
  return title.trim() ? isValueMatch && isOptionTextMatch(title, expectedValue, {
    allowCountryAliases: true
  }) : isValueMatch;
}
function clickOptionItem(item) {
  const link = item.querySelector("a");
  (link || item).click();
}
function isCascadingPicklistInput(input) {
  return input instanceof HTMLInputElement && !!input.closest(".sfCascadingPicklist");
}
function captureComboboxIdentity(input) {
  const linkedId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || "";
  return !linkedId || input.isConnected === false || input.disabled || input.readOnly || input.matches?.(":disabled") || input.getAttribute("aria-disabled") === "true" || input.getAttribute("aria-readonly") === "true" || input.tagName && input.tagName !== "INPUT" || input.type && input.type !== "text" || input.getAttribute("role") && input.getAttribute("role") !== "combobox" ? null : {
    document: input.ownerDocument || document,
    owner: input.closest(".sfCascadingPicklist, .RCMFormField") || input.parentElement,
    form: input.closest("form"),
    linkedId,
    inputId: input.id || "",
    role: input.getAttribute("role") || "",
    type: input.type || "text"
  };
}
function isComboboxIdentityCurrent(input, identity) {
  const currentIdentity = captureComboboxIdentity(input);
  return !!currentIdentity && currentIdentity.document === identity.document && currentIdentity.owner === identity.owner && currentIdentity.form === identity.form && currentIdentity.linkedId === identity.linkedId && currentIdentity.inputId === identity.inputId && currentIdentity.role === identity.role && currentIdentity.type === identity.type && (!identity.inputId || identity.document.getElementById(identity.inputId) === input) && identity.isAddressCountryCurrent?.() !== false;
}
function createAddressCountryGuard(addressCountry, stateInput) {
  const countryInput = addressCountry?.$input;
  const ownerDoc = stateInput.ownerDocument || document;
  const form = stateInput.closest("form");
  const addressOwner = stateInput.closest(SUCCESSFACTORS_ADDRESS_OWNER) || form;
  if (!countryInput || countryInput === stateInput || !isSuccessFactorsAddressCountryLabel(addressCountry.label || "") || !form || !addressOwner) return null;
  const getCountrySnapshot = () => {
    if (countryInput.isConnected === false || countryInput.disabled || countryInput.matches?.(":disabled") || countryInput.getAttribute("aria-disabled") === "true" || countryInput.getAttribute("aria-invalid") === "true" || countryInput.getAttribute("aria-busy") === "true" || countryInput.checkValidity?.() === false || hasSuccessFactorsFieldValidationError(countryInput) || (countryInput.ownerDocument || document) !== ownerDoc || (stateInput.ownerDocument || document) !== ownerDoc || countryInput.closest("form") !== form || stateInput.closest("form") !== form || (countryInput.closest(SUCCESSFACTORS_ADDRESS_OWNER) || form) !== addressOwner || (stateInput.closest(SUCCESSFACTORS_ADDRESS_OWNER) || form) !== addressOwner || countryInput.id && ownerDoc.getElementById(countryInput.id) !== countryInput) return null;
    const countryValue = countryInput.value?.trim() || "";
    if (!countryValue || normalizeOptionText(countryValue) === "no selection") return null;
    if (countryInput.tagName === "SELECT") {
      const countrySelect = countryInput;
      const selectedOptions = countrySelect.selectedOptions;
      const selectedOption = selectedOptions?.[0];
      const selectedText = selectedOption?.textContent?.trim() || selectedOption?.text?.trim() || "";
      return countrySelect.multiple || selectedOptions?.length !== 1 || !selectedOption?.value || selectedOption.value !== countryValue || selectedOption.disabled || !selectedText || normalizeOptionText(selectedText) === "no selection" || selectedOption.closest?.("optgroup[disabled]") ? null : JSON.stringify([countryInput.tagName, countryValue, selectedText, selectedOption.value]);
    }
    const countryCombobox = countryInput;
    const countryTitle = countryCombobox.getAttribute("title")?.trim() || "";
    return countryCombobox.tagName === "INPUT" && countryCombobox.type === "text" && countryCombobox.getAttribute("role") === "combobox" && countryTitle && isOptionTextMatch(countryValue, countryTitle, {
      allowCountryAliases: true
    }) ? JSON.stringify([countryCombobox.tagName, countryCombobox.type, countryCombobox.getAttribute("role"), countryValue, countryTitle]) : null;
  };
  const initialSnapshot = getCountrySnapshot();
  return initialSnapshot ? () => getCountrySnapshot() === initialSnapshot : null;
}
function getOwnedListbox(input, identity) {
  if (!isComboboxIdentityCurrent(input, identity)) return null;
  const listbox = identity.document.getElementById(identity.linkedId);
  return !listbox || listbox.isConnected === false || listbox.getAttribute && (listbox.getAttribute("role") !== "listbox" || listbox.getAttribute("aria-hidden") === "true") || typeof identity.document.querySelectorAll === "function" && getSuccessFactorsOwnedComboboxList(input) !== listbox ? null : listbox;
}
function isComboboxListOpen(input, identity) {
  const listId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls");
  const listbox = identity ? getOwnedListbox(input, identity) : listId ? (input.ownerDocument || document).getElementById(listId) : null;
  return listbox?.getAttribute?.("aria-hidden") !== "true" && (listbox && typeof listbox.getClientRects === "function" ? listbox.getClientRects().length > 0 : input.getAttribute("aria-expanded") === "true");
}
async function searchComboboxOptions(input, targetValue, searchTerms = [String(targetValue ?? "").trim()], allowCountryAliases = false, comboboxIdentity, itemMatcher, commitGuard) {
  const nonEmptySearchTerms = searchTerms.filter(Boolean);
  if (nonEmptySearchTerms.length === 0) return [];
  const identity = comboboxIdentity || null;
  for (const searchTerm of nonEmptySearchTerms) {
    if (commitGuard?.() === false || identity && !isComboboxIdentityCurrent(input, identity) || (isComboboxListOpen(input, identity) || input.click(), await delay(200), commitGuard?.() === false || !simulateTyping(input, searchTerm, identity || commitGuard ? () => commitGuard?.() !== false && (!identity || isComboboxIdentityCurrent(input, identity)) : undefined))) break;
    for (let attempt = 0; attempt < SEARCH_COMBOBOX_OPTIONS_MAX_ATTEMPTS; attempt++) {
      await delay(400);
      if (commitGuard?.() === false || identity && !isComboboxIdentityCurrent(input, identity)) return [];
      const listId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls");
      const listbox = identity ? getOwnedListbox(input, identity) : (listId ? document.getElementById(listId) : null) || document.querySelector('[role="listbox"]');
      const items = getComboboxItems(listbox);
      if (items.length > 0 && items.some(item => itemMatcher ? itemMatcher(item) : isOptionItemMatch(item, targetValue, allowCountryAliases))) return items;
    }
  }
  return [];
}
async function selectComboboxItem(input, item, identity, commitGuard?) {
  return commitGuard?.() !== false && (!identity || !!isComboboxIdentityCurrent(input, identity)) && (clickOptionItem(item), await delay(200), commitGuard?.("after-selection") !== false && (!identity || !!isComboboxIdentityCurrent(input, identity)) && (input.dispatchEvent(new Event("change", {
    bubbles: true
  })), commitGuard?.("after-selection") !== false && (input.ownerDocument?.activeElement === input ? input.blur() : input.dispatchEvent(new Event("blur", {
    bubbles: true
  })), commitGuard?.("after-selection") !== false)));
}
async function waitForCountryCommit(input, expectedCountry, comboboxIdentity) {
  const isCommitted = () => isComboboxIdentityCurrent(input, comboboxIdentity) && !!input.getAttribute("title")?.trim() && isComboboxValueCommitted(input, expectedCountry) && input.getAttribute("aria-invalid") !== "true" && input.checkValidity?.() !== false;
  for (let attempt = 0; attempt < WAIT_FOR_COUNTRY_COMMIT_MAX_ATTEMPTS; attempt++) {
    if (isCommitted()) return true;
    await delay(200);
  }
  return isCommitted();
}
function restoreComboboxValue(input, previousValue, previousTitle) {
  input.value = previousValue;
  input.title = previousTitle;
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("blur", {
    bubbles: true
  }));
}
export async function fillCountryCombobox(input, countryValue) {
  if (!input || !countryValue?.trim()) return false;
  const comboboxIdentity = captureComboboxIdentity(input);
  if (!comboboxIdentity) return false;
  const targetCountry = String(countryValue).trim();
  const originalValue = input.value;
  const originalTitle = input.getAttribute("title") || "";
  if (input.getAttribute("title")?.trim() && isComboboxValueCommitted(input, targetCountry) && isComboboxIdentityCurrent(input, comboboxIdentity) && input.getAttribute("aria-invalid") !== "true" && input.checkValidity?.() !== false) return true;
  const searchTerms = getCountrySearchCandidates(targetCountry);
  let listbox = null;
  for (const searchTerm of searchTerms) {
    if (!isComboboxIdentityCurrent(input, comboboxIdentity) || (isComboboxListOpen(input, comboboxIdentity) || input.click(), await delay(200), !simulateTyping(input, searchTerm, () => isComboboxIdentityCurrent(input, comboboxIdentity)))) return false;
    await delay(1000);
    for (let poll = 0; poll < MAX_POLLS; poll++) {
      await delay(400);
      if (!isComboboxIdentityCurrent(input, comboboxIdentity)) return false;
      if (listbox = getOwnedListbox(input, comboboxIdentity)) {
        const options = getComboboxItems(listbox);
        if (options.length > 0) {
          const exactOptions = options.filter(option => isOptionItemMatch(option, targetCountry, true));
          if (exactOptions.length > 1) break;
          if (exactOptions.length === 1) {
            await selectComboboxItem(input, exactOptions[0], comboboxIdentity);
            if (await waitForCountryCommit(input, targetCountry, comboboxIdentity)) return true;
            console.warn("[fillCountryCombobox] Exact option did not commit:", targetCountry);
            if (isComboboxIdentityCurrent(input, comboboxIdentity)) restoreComboboxValue(input, originalValue, originalTitle);
            return false;
          }
        }
      }
    }
  }
  if (isComboboxIdentityCurrent(input, comboboxIdentity)) restoreComboboxValue(input, originalValue, originalTitle);
  console.warn("[fillCountryCombobox] No exact Country option found:", targetCountry);
  return false;
}
async function waitForSelectionCommit(input, option, allowCountryAliases, comboboxIdentity, commitGuard) {
  const optionText = option.querySelector("a")?.textContent?.trim() || option.textContent?.trim() || "";
  if (!optionText) return false;
  const isCommitted = () => {
    if (commitGuard?.() === false || comboboxIdentity && !isComboboxIdentityCurrent(input, comboboxIdentity) || !input.isConnected || input.matches(":disabled") || input.getAttribute("aria-disabled") === "true" || input.getAttribute("aria-invalid") === "true" || !input.checkValidity() || hasSuccessFactorsFieldValidationError(input)) return false;
    const inputTitle = input.getAttribute("title") || "";
    return (!comboboxIdentity || !!inputTitle.trim()) && isOptionTextMatch(input.value, optionText, {
      allowCountryAliases
    }) && (!inputTitle.trim() || isOptionTextMatch(inputTitle, optionText, {
      allowCountryAliases
    }));
  };
  for (let attempt = 0; attempt < 5; attempt++) {
    if (isCommitted()) return true;
    await delay(200);
  }
  return isCommitted();
}
function isOptionSelectable(option) {
  const isElementVisible = element => {
    if (element.isConnected === false || !element.getClientRects?.().length || element.getAttribute("aria-hidden") === "true" || element.getAttribute("aria-disabled") === "true" || element.matches?.(":disabled, [disabled], [hidden]")) return false;
    const computedStyle = element.ownerDocument?.defaultView?.getComputedStyle(element);
    return !computedStyle || computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && computedStyle.visibility !== "collapse";
  };
  const optionLink = option.querySelector("a");
  return isElementVisible(option) && (!optionLink || isElementVisible(optionLink));
}
function isPaginatedSelectInput(input) {
  if (input.tagName !== "INPUT" || input.type !== "text" || input.getAttribute("role") !== "combobox" || !/(?:^|\s)rcmpaginatedselectinput(?:\s|$)/.test(input.getAttribute("class") || "")) return false;
  const juicFireMatches = ["onclick", "onkeydown", "onkeyup"].map(handlerAttribute => input.getAttribute(handlerAttribute)?.match(/^\s*juic\.fire\(\s*(["'])([^"']+)\1\s*,\s*(["'])_click\3\s*,\s*event\s*\)\s*;?\s*$/));
  return juicFireMatches.every(Boolean) && juicFireMatches.every(handlerMatch => handlerMatch[2] === juicFireMatches[0][2]) && input.id === `${juicFireMatches[0][2]}_input` && !input.getAttribute("oninput")?.trim() && !input.getAttribute("onchange")?.trim();
}
function isPaginatedComboboxReady(input, comboboxIdentity) {
  const ariaOwns = input.getAttribute("aria-owns");
  const ariaControls = input.getAttribute("aria-controls");
  return isPaginatedSelectInput(input) && isComboboxIdentityCurrent(input, comboboxIdentity) && !!comboboxIdentity.form && !!comboboxIdentity.owner && comboboxIdentity.form.isConnected === true && comboboxIdentity.owner.isConnected === true && comboboxIdentity.form.ownerDocument === comboboxIdentity.document && comboboxIdentity.owner.ownerDocument === comboboxIdentity.document && !(ariaOwns && ariaControls && ariaOwns !== ariaControls) && !!input.getClientRects().length && !input.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]');
}
async function waitForStablePaginatedOptions(input, comboboxIdentity, targetValue, pageUrl, commitGuard, fallbackMatcher, isCountryCatalog = false) {
  const startTime = Date.now();
  let previousListbox = null;
  let previousOptions = [];
  let previousOptionTexts = [];
  let wasBusy = false;
  let lastChangeTime = startTime;
  const isStillValid = () => commitGuard?.() !== false && isPaginatedComboboxReady(input, comboboxIdentity) && comboboxIdentity.document.location?.href === pageUrl;
  while (Date.now() - startTime <= 3000 && isStillValid()) {
    const listbox = getOwnedListbox(input, comboboxIdentity);
    const options = getComboboxItems(listbox);
    if (previousListbox && listbox !== previousListbox) break;
    const optionTexts = options.map(option => option.querySelector("a")?.textContent?.trim() || option.textContent?.trim() || "");
    const isBusy = [input, comboboxIdentity.owner, listbox].some(element => element?.getAttribute("aria-busy") === "true");
    if (isBusy || isBusy !== wasBusy || listbox !== previousListbox || options.length !== previousOptions.length || options.some((option, index) => option !== previousOptions[index] || optionTexts[index] !== previousOptionTexts[index])) lastChangeTime = Date.now();
    previousListbox = listbox;
    previousOptions = options;
    previousOptionTexts = optionTexts;
    wasBusy = isBusy;
    if (listbox && !isBusy && input.getAttribute("aria-expanded") === "true" && isComboboxListOpen(input, comboboxIdentity) && !listbox.closest('[hidden], [inert], [aria-hidden="true"]') && Date.now() - lastChangeTime >= 100) {
      if (isCountryCatalog) {
        const isListboxCurrent = () => isStillValid() && getOwnedListbox(input, comboboxIdentity) === listbox && input.getAttribute("aria-expanded") === "true" && isComboboxListOpen(input, comboboxIdentity);
        const catalogOptionTexts = await readSuccessFactorsCountryOptions(input, listbox, isListboxCurrent);
        if (!catalogOptionTexts.length || !isListboxCurrent() || comboboxIdentity.owner?.getAttribute("aria-busy") === "true") return [];
        const currentOptions = getComboboxItems(listbox);
        return currentOptions.length === catalogOptionTexts.length && currentOptions.every((currentOption, optionIndex) => getSuccessFactorsComboboxOptionText(currentOption) === catalogOptionTexts[optionIndex]) && currentOptions.filter(matchOption => isOptionItemMatch(matchOption, targetValue, true)).length === 1 ? currentOptions : [];
      }
      const exactMatches = options.filter(option => isOptionItemMatch(option, targetValue));
      const candidateMatches = exactMatches.length ? exactMatches : fallbackMatcher ? options.filter(fallbackMatcher) : [];
      if (candidateMatches.length > 1) return [];
      if (candidateMatches.length === 1 && isOptionSelectable(candidateMatches[0]) && !candidateMatches[0].closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]')) return options;
    }
    const remainingMs = 3000 - (Date.now() - startTime);
    if (remainingMs <= 0) break;
    await delay(Math.min(25, remainingMs));
  }
  return [];
}
export async function fillSelectField(field, answer, fillOptions?) {
  if (isSuccessFactorsApplicantInput(field)) return false;
  const input = field.$input;
  if (Array.isArray(answer) && answer.length !== 1) return false;
  const isCountryField = isCountryLabel(field.label);
  const isCountryCatalog = isCountryField && isSuccessFactorsCountryCatalogLabel(field.label) && input instanceof HTMLInputElement && isPaginatedSelectInput(input);
  const requestContext = fillOptions && Object.prototype.hasOwnProperty.call(fillOptions, "requestRule") ? fillOptions : undefined;
  const commitGuard = typeof requestContext?.commitGuard === "function" ? requestContext.commitGuard : undefined;
  const canCommit = (stage?) => commitGuard?.(stage) !== false;
  if (!canCommit()) return false;
  const requestRule = requestContext?.requestRule;
  const addressCountry = fillOptions && Object.prototype.hasOwnProperty.call(fillOptions, "addressCountry") ? fillOptions.addressCountry : undefined;
  const hasRequestRuleOptions = requestRule?.type === FIELD_TYPE.SELECT && Array.isArray(requestRule.options);
  const selectRule = hasRequestRuleOptions ? requestRule : requestContext ? {
    ...field,
    options: undefined
  } : field;
  const answerValue = Array.isArray(answer) ? answer[0] : answer;
  const cpkcVisibleAnswer = resolveCPKCIdenticalVisibleAnswer(selectRule, answerValue, input);
  let selectTarget = resolveSelectTarget(selectRule, answerValue, isCountryField) || cpkcVisibleAnswer;
  if (!selectTarget && isCountryCatalog) {
    const fallbackTarget = resolveSelectTarget(selectRule, answerValue, false);
    if (fallbackTarget && !fallbackTarget.useLiveOptionIndex && selectRule.options?.filter(option => typeof option === "string" && isOptionTextMatch(option, fallbackTarget.value)).length === 1) selectTarget = fallbackTarget;
  }
  if (!selectTarget || requestContext && selectTarget.useLiveOptionIndex) return false;
  const targetValue = selectTarget.value;
  if (isSuccessFactorsUI5SuggestionInput(input)) return !commitGuard && !selectTarget.useLiveOptionIndex && typeof targetValue === "string" && fillSuccessFactorsUI5Suggestion(input, targetValue);
  const listboxId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls");
  if (!listboxId) {
    let nativeOption;
    if (!input.isConnected || input.disabled || input.matches(":disabled") || input.multiple || Array.isArray(answer) && answer.length !== 1) return false;
    const nativeOptions = getSuccessFactorsNativeSelectOptions(input);
    if (selectTarget.useLiveOptionIndex) {
      const nativeIndex = Number(targetValue) - 1;
      if (Number.isInteger(nativeIndex) && nativeIndex >= 0 && nativeIndex < nativeOptions.length) nativeOption = nativeOptions[nativeIndex];
    }
    if (!nativeOption) {
      const matchingNativeOptions = nativeOptions.filter(candidateOption => isOptionTextMatch(candidateOption.textContent?.trim() || "", targetValue, {
        allowCountryAliases: isCountryField
      }) || isOptionTextMatch(candidateOption.value, targetValue, {
        allowCountryAliases: isCountryField
      }));
      if (matchingNativeOptions.length !== 1) return false;
      nativeOption = matchingNativeOptions[0];
    }
    return !!canCommit() && (input.selectedIndex = nativeOption.index, input.dispatchEvent(new Event("input", {
      bubbles: true
    })), !!canCommit("after-selection") && (input.dispatchEvent(new Event("change", {
      bubbles: true
    })), await delay(200), canCommit("after-selection") && input.isConnected && !input.disabled && !input.matches(":disabled") && nativeOption.isConnected && nativeOption.closest("select") === input && !nativeOption.disabled && !nativeOption.closest("optgroup[disabled]") && nativeOption.selected && input.selectedOptions.length === 1 && input.selectedOptions[0] === nativeOption && input.checkValidity()));
  }
  const isAddressCountry = isSuccessFactorsAddressCountryLabel(field.label || "") && input instanceof HTMLInputElement;
  const isAddressState = isSuccessFactorsAddressStateLabel(field.label || "") && input instanceof HTMLInputElement;
  const isPaginatedSelect = !cpkcVisibleAnswer && (isCountryCatalog || input instanceof HTMLInputElement && !isCountryField && isPaginatedSelectInput(input));
  const pageUrl = isPaginatedSelect ? (input.ownerDocument || document).location?.href : undefined;
  const comboboxIdentity: Record<string, any> = isAddressCountry || isAddressState || cpkcVisibleAnswer || isPaginatedSelect ? captureComboboxIdentity(input) : null;
  if ((isAddressCountry || isAddressState || cpkcVisibleAnswer || isPaginatedSelect) && !comboboxIdentity || isPaginatedSelect && (selectTarget.useLiveOptionIndex || !isPaginatedComboboxReady(input, comboboxIdentity))) return false;
  const isAddressCountryCurrent = isAddressState && addressCountry ? createAddressCountryGuard(addressCountry, input) : null;
  if (isAddressState && addressCountry && !isAddressCountryCurrent) return false;
  if (comboboxIdentity && isAddressCountryCurrent) comboboxIdentity.isAddressCountryCurrent = isAddressCountryCurrent;
  const stateSearchCandidates = isAddressState && hasRequestRuleOptions && isAddressCountryCurrent && hasSelectedUSCountry(addressCountry) ? getSuccessFactorsUSStateSearchCandidates(targetValue) : [];
  const matchesStateOption = stateSearchCandidates.length ? stateOption => isAddressCountryCurrent() && hasSelectedUSCountry(addressCountry) && isOptionSelectable(stateOption) && (isOptionItemMatch(stateOption, targetValue) || isSuccessFactorsUSStateEquivalent(stateOption.querySelector("a")?.textContent?.trim() || stateOption.textContent?.trim() || "", targetValue)) : undefined;
  const isScopedStateCombobox = !!isAddressCountryCurrent && input.tagName === "INPUT" && input.type === "text" && input.getAttribute("role") === "combobox";
  if (!canCommit() || (input.focus(), !canCommit() || input instanceof HTMLInputElement && (isComboboxListOpen(input, comboboxIdentity) || input.click(), await delay(200), !canCommit() || input.isConnected === false || input.disabled || input.matches?.(":disabled") || comboboxIdentity && !isComboboxIdentityCurrent(input, comboboxIdentity)))) return false;
  const listbox = comboboxIdentity ? getOwnedListbox(input, comboboxIdentity) : document.getElementById(listboxId);
  let options = getComboboxItems(listbox);
  const isCascadingPicklist = isCascadingPicklistInput(input);
  if (isPaginatedSelect && (options = await waitForStablePaginatedOptions(input, comboboxIdentity, targetValue, pageUrl, commitGuard, matchesStateOption, isCountryCatalog), !canCommit() || !options.length)) {
    if (isCountryCatalog && canCommit() && isPaginatedComboboxReady(input, comboboxIdentity) && comboboxIdentity.document.location?.href === pageUrl) input.blur();
    return false;
  }
  if (options.length === 0 && selectTarget.useLiveOptionIndex) return false;
  const needsSearch = (selectTarget.resolvedAdvertisedOrdinal || isCountryField || hasUSStateReferenceCandidates(field) || hasSuccessFactorsCountryReferenceCandidates(field) || isScopedStateCombobox) && !options.some(option => matchesStateOption ? matchesStateOption(option) : isOptionItemMatch(option, targetValue, isCountryField));
  if (!isPaginatedSelect && (options.length === 0 || needsSearch) && input instanceof HTMLInputElement && (options = await searchComboboxOptions(input, targetValue, isCountryField ? getCountrySearchCandidates(targetValue) : stateSearchCandidates.length ? stateSearchCandidates : [String(targetValue ?? "").trim()], isCountryField, comboboxIdentity, matchesStateOption, commitGuard), !canCommit()) || !canCommit()) return false;
  if (options.length === 0) {
    console.warn("[fillSelectField] Options list did not appear or was empty");
    return false;
  }
  if (comboboxIdentity && (!isComboboxIdentityCurrent(input, comboboxIdentity) || options.some(option => !getComboboxItems(getOwnedListbox(input, comboboxIdentity)).includes(option)))) return false;
  if (selectTarget.useLiveOptionIndex) {
    const ordinal = typeof targetValue === "number" ? targetValue : parseInt(String(targetValue).trim(), 10);
    const liveIndex = ordinal - 1;
    if (Number.isInteger(liveIndex) && liveIndex >= 0 && liveIndex < options.length) {
      const liveOption = options[liveIndex];
      if (!canCommit()) return false;
      if (isCascadingPicklist && input instanceof HTMLInputElement) {
        if (!(await selectComboboxItem(input, liveOption, comboboxIdentity, commitGuard))) return false;
      } else {
        clickOptionItem(liveOption);
        await delay(200);
      }
      return input instanceof HTMLInputElement && (await waitForSelectionCommit(input, liveOption, isCountryField, comboboxIdentity, () => canCommit("after-selection")));
    }
  }
  let matchingOptions = options.filter(option => isOptionItemMatch(option, targetValue, isCountryField) && (!(matchesStateOption || isPaginatedSelect) || isOptionSelectable(option)));
  if (matchingOptions.length === 0 && matchesStateOption) matchingOptions = options.filter(matchesStateOption);
  if (cpkcVisibleAnswer) {
    const visibleItem = input instanceof HTMLInputElement && comboboxIdentity && isComboboxIdentityCurrent(input, comboboxIdentity) && getCPKCIdenticalVisibleItem(selectRule, answerValue, input, getOwnedListbox(input, comboboxIdentity), options);
    return !!(visibleItem && canCommit() && (await selectComboboxItem(input, visibleItem, comboboxIdentity, commitGuard))) && (await waitForSelectionCommit(input, visibleItem, false, comboboxIdentity, () => canCommit("after-selection"))) && !hasSuccessFactorsFieldValidationError(input);
  }
  if (matchingOptions.length !== 1) return false;
  for (const matchedOption of matchingOptions) {
    if (!canCommit()) return false;
    if (isOptionItemMatch(matchedOption, targetValue, isCountryField) || matchesStateOption?.(matchedOption)) {
      if (isPaginatedSelect && (!(input instanceof HTMLInputElement) || !isPaginatedComboboxReady(input, comboboxIdentity) || !isComboboxListOpen(input, comboboxIdentity) || !getComboboxItems(getOwnedListbox(input, comboboxIdentity)).includes(matchedOption))) return false;
      if ((isCascadingPicklist || isPaginatedSelect) && input instanceof HTMLInputElement) {
        if (!(await selectComboboxItem(input, matchedOption, comboboxIdentity, commitGuard))) return false;
      } else {
        clickOptionItem(matchedOption);
        await delay(200);
      }
      return input instanceof HTMLInputElement && (await waitForSelectionCommit(input, matchedOption, isCountryField, comboboxIdentity, () => canCommit("after-selection") && (!isPaginatedSelect || isPaginatedComboboxReady(input, comboboxIdentity) && (input.ownerDocument || document).location?.href === pageUrl && ![input, comboboxIdentity.owner].some(element => element?.getAttribute("aria-busy") === "true")))) && (!matchesStateOption || !hasSuccessFactorsFieldValidationError(input));
    }
  }
  console.warn("[fillSelectField] No matching option found for:", targetValue);
  return false;
}
export async function fillCheckboxField(field, answer) {
  const checkbox = field.$input;
  const shouldBeChecked = resolveSuccessFactorsCheckboxAnswer(field, answer);
  return !(shouldBeChecked === null || !checkbox?.isConnected || checkbox.disabled || checkbox.matches(":disabled")) && (checkbox.checked !== shouldBeChecked && checkbox.click(), await delay(100), checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled") && checkbox.checked === shouldBeChecked && checkbox.checkValidity() && !hasSuccessFactorsFieldValidationError(checkbox));
}
export async function fillRadioGroupFiled(field, answer) {
  if (Array.isArray(answer) && answer.length !== 1) return false;
  const answerValue = Array.isArray(answer) ? answer[0] : answer;
  if (typeof answerValue !== "string" && typeof answerValue !== "number") return false;
  const targetLabel = String(answerValue).trim();
  const radioGroup = field.$radioParent;
  if (!targetLabel || !radioGroup?.isConnected) return false;
  const radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]')).filter(radio => radio.closest('[role="radiogroup"]') === radioGroup);
  if (radios.some(radio => radio.name === "fbclc_searPref")) return false;
  if (radios.length > 0 && radios[0].name && radios.every(radio => radio.name === radios[0].name)) {
    const normalizeLabel = text => text.normalize("NFKC").replace(/\s+/g, " ").trim();
    const matchingRadios = radios.filter(radio => {
      const labelTexts = Array.from(radio.labels || []).map(label => normalizeLabel(label.textContent || "")).filter(Boolean);
      const ariaLabel = normalizeLabel(radio.getAttribute("aria-label") || "");
      return (labelTexts.length === 1 ? labelTexts[0] : ariaLabel) === normalizeLabel(targetLabel);
    });
    if (matchingRadios.length !== 1) return false;
    const targetRadio = matchingRadios[0];
    const isSelectable = () => {
      const computedStyle = typeof getComputedStyle === "function" ? getComputedStyle(targetRadio) : null;
      return radioGroup.isConnected && targetRadio.isConnected && radioGroup.contains(targetRadio) && !targetRadio.disabled && !targetRadio.matches(":disabled") && !targetRadio.closest('fieldset[disabled], [aria-disabled="true"], [hidden], [aria-hidden="true"]') && (!radioGroup.getClientRects || radioGroup.getClientRects().length > 0) && (!computedStyle || computedStyle.display !== "none" && computedStyle.visibility !== "hidden");
    };
    return !!isSelectable() && (targetRadio.checked || targetRadio.click(), await delay(100), isSelectable() && targetRadio.checked && targetRadio.checkValidity());
  }
  const radioItems = Array.from(radioGroup.querySelectorAll("li[class='fd-form-item fd-form-item--compact'], .checkbox_column, .globalRadio.sfRadioInputField"));
  const matchingItems = radioItems.filter(item => item.querySelector("label, .radioLabel")?.textContent?.trim() === targetLabel || item.id === targetLabel);
  if (matchingItems.length !== 1) return false;
  const radioItem = matchingItems[0];
  const radioInput = radioItem.querySelector('input[type="radio"]');
  const clickTarget = radioInput || radioItem.querySelector('[role="radio"]') || radioItem.querySelector(".radioCheck") || radioItem;
  const isClickable = () => clickTarget.isConnected && radioGroup.contains(clickTarget) && !clickTarget.matches(":disabled") && !clickTarget.closest('fieldset[disabled], [aria-disabled="true"]');
  if (!isClickable()) return false;
  const isChecked = () => radioInput ? radioInput.checked : clickTarget.getAttribute("aria-checked") === "true";
  if (!isChecked()) clickTarget.click();
  await delay(100);
  return radioGroup.isConnected && isClickable() && isChecked() && (!radioInput || radioInput.checkValidity());
}
async function waitForElementToDisappear(selector, timeoutMs = 5000, intervalMs = 200) {
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    const element = document.querySelector(selector);
    if (!element) return;
    await delay(intervalMs);
  }
  console.warn(`[uploadResume] Element "${selector}" still present after ${timeoutMs}ms`);
}
function findProfileDialogButton() {
  return document.querySelector(KEEP_PROFILE_BUTTON_SELECTOR) ?? document.querySelector(OVERWRITE_PROFILE_BUTTON_SELECTOR);
}
function isUploadPending() {
  const uploadButton = document.querySelector<HTMLButtonElement>(UPLOAD_BUTTON_SELECTOR);
  return !!document.querySelector(PORTLET_BACKGROUND_SELECTOR) || !!uploadButton && uploadButton.offsetParent !== null;
}
async function waitForProfileDialogButton(timeoutMs) {
  let idleSince = null;
  const isDialogSettled = () => !!findProfileDialogButton() || (isUploadPending() ? (idleSince = null, false) : (idleSince ??= Date.now(), Date.now() - idleSince >= UPLOAD_IDLE_GRACE_MS));
  const dialogSettled = await waitForCondition(isDialogSettled, {
    timeout: timeoutMs,
    interval: 150,
    observeTarget: document.body,
    observerInit: {
      childList: true,
      subtree: true,
      attributes: true
    }
  });
  if (!dialogSettled) console.warn("[uploadResume] Profile dialog did not appear before timeout", {
    timeoutMs
  });
  return findProfileDialogButton();
}
async function clickProfileDialogButton(dialogButton) {
  dialogButton.click();
  await delay(500);
  await waitForElementToDisappear(PORTLET_BACKGROUND_SELECTOR, 5000);
}
export async function resolveSuccessFactorsProfileDialog(timeoutMs = PROFILE_DIALOG_TIMEOUT_MS) {
  const dialogButton = await waitForProfileDialogButton(timeoutMs);
  if (!dialogButton) return "none";
  const isKeepCurrent = dialogButton.getAttribute("title") === KEEP_CURRENT_PROFILE_TITLE;
  await clickProfileDialogButton(dialogButton);
  return isKeepCurrent ? "kept" : "overwritten";
}
function getProfileLowerLayout() {
  return document.querySelector("div.profileLowerLayout");
}
export async function waitForSuccessFactorsProfileRebuild(previousLayout, {
  timeoutMs = PROFILE_REBUILD_TIMEOUT_MS,
  quietMs = PROFILE_REBUILD_QUIET_MS,
  settleMaxMs = PROFILE_REBUILD_SETTLE_MAX_MS
} = {}) {
  if (!previousLayout) return "skipped";
  const wasDetached = await waitForCondition(() => !previousLayout.isConnected, {
    timeout: timeoutMs,
    interval: 150,
    observeTarget: document.body,
    observerInit: {
      childList: true,
      subtree: true
    }
  });
  return wasDetached ? (await waitForFormToSettle(document.body, {
    quietMs,
    maxMs: settleMaxMs
  }), "rebuilt") : (console.warn("[uploadResume] Profile layout was not rebuilt after Overwrite Profile", {
    timeoutMs
  }), "timeout");
}
async function uploadResumeToInput(fileInput, resumeInfo, updateProgress, updateFilledProgress) {
  const resumeDataTransfer = await fetchPdfAsBlob(resumeInfo);
  await uploadFiles(fileInput, resumeDataTransfer, updateProgress, updateFilledProgress, "Resume/CV");
  const uploadButton = document.querySelector<HTMLButtonElement>(UPLOAD_BUTTON_SELECTOR);
  if (uploadButton) {
    const profileLayout = getProfileLowerLayout();
    uploadButton.click();
    const dialogResult = await resolveSuccessFactorsProfileDialog();
    if (dialogResult === "overwritten") await waitForSuccessFactorsProfileRebuild(profileLayout);
  } else console.warn("[uploadResume] Upload button not found, cannot trigger upload");
}
function findUploadResumeButton() {
  const uploadResumeLink = document.querySelector('a[aria-label="Upload Resume"][title="Upload Resume"], span[aria-label="Update Resume"]');
  if (uploadResumeLink) return uploadResumeLink;
  const attachActions = Array.from(document.querySelectorAll("div.attachActions"));
  const uploadAction = attachActions.find(action => action.textContent?.toLowerCase().includes("upload a resume"));
  return uploadAction || null;
}
export function hasSuccessFactorsResumeUploadSurface() {
  return !!findAttachmentField(RESUME_FIELD_LABEL) || !!findUploadResumeButton() || !!findSuccessFactorsUI5ResumeSurface();
}
export async function uploadResume(resumeInfo, updateProgress, updateFilledProgress) {
  const ui5ResumeSurface = findSuccessFactorsUI5ResumeSurface();
  if (ui5ResumeSurface) {
    updateProgress({
      label: "Resume/CV",
      required: true,
      type: "file"
    });
    if (hasSuccessFactorsUI5ResumeReceipt(ui5ResumeSurface)) {
      updateFilledProgress("Resume/CV");
      return "preserved";
    }
    if (!ui5ResumeSurface.input) return;
    const surfaceDocument = ui5ResumeSurface.collection.ownerDocument;
    const pageUrl = surfaceDocument.location.href;
    const resumeDataTransfer = await fetchPdfAsBlob(resumeInfo);
    const uploadResult = await uploadFiles(ui5ResumeSurface.input, resumeDataTransfer, updateProgress, () => {}, "Resume/CV");
    if (uploadResult?.status === "rejected") return;
    const hasResumeReceipt = () => {
      if (document !== surfaceDocument || surfaceDocument.location.href !== pageUrl) return false;
      const currentSurface = findSuccessFactorsUI5ResumeSurface();
      return !!currentSurface && currentSurface.group === ui5ResumeSurface.group && hasSuccessFactorsUI5ResumeReceipt(currentSurface);
    };
    const receiptConfirmed = await waitForCondition(hasResumeReceipt, {
      timeout: 15000,
      interval: 100,
      observeTarget: ui5ResumeSurface.group
    });
    return void (receiptConfirmed && hasResumeReceipt() && updateFilledProgress("Resume/CV"));
  }
  const resumeAttachment = getAttachmentFieldParts(RESUME_FIELD_LABEL);
  if (hasUploadedAttachment(resumeAttachment)) {
    updateProgress({
      label: "Resume/CV",
      required: true,
      type: "file"
    });
    updateFilledProgress("Resume/CV");
    return "preserved";
  }
  if (findAttachmentField(RESUME_FIELD_LABEL)) {
    const actionClicked = clickAttachmentActionButton(RESUME_FIELD_LABEL);
    if (!actionClicked) {
      console.warn("[uploadResume] Resume attachment action button not found");
      return;
    }
    const attachmentInput = await waitForAttachmentFileInput(RESUME_FIELD_LABEL);
    if (!attachmentInput) {
      console.warn("[uploadResume] Resume attachment file input not found");
      return;
    }
    await uploadResumeToInput(attachmentInput, resumeInfo, updateProgress, updateFilledProgress);
    return;
  }
  let fileInput = document.querySelector('input[type="file"]');
  if (fileInput) {
    await uploadResumeToInput(fileInput, resumeInfo, updateProgress, updateFilledProgress);
    return;
  }
  const uploadResumeButton = findUploadResumeButton() as HTMLButtonElement;
  if (!uploadResumeButton) {
    console.warn("[uploadResume] Upload Resume button not found");
    return;
  }
  uploadResumeButton.click();
  await delay(1000);
  const profileDialogButton = findProfileDialogButton();
  if (profileDialogButton) await clickProfileDialogButton(profileDialogButton);
  let attempts = 0;
  while (!fileInput && attempts < UPLOAD_RESUME_MAX_ATTEMPTS) {
    const spans = Array.from(document.querySelectorAll("span"));
    const uploadFromDeviceLabel = spans.find(span => span.textContent?.trim() === "Upload from Device");
    if (uploadFromDeviceLabel) {
      let sibling = uploadFromDeviceLabel.nextElementSibling;
      while (sibling) {
        const deviceFileInput = sibling.querySelector('input[type="file"][class="fileUpload"]');
        if (deviceFileInput) {
          fileInput = deviceFileInput;
          break;
        }
        sibling = sibling.nextElementSibling;
      }
    }
    if (!fileInput) fileInput = document.querySelector('input[type="file"][name="fileData1"]');
    if (!fileInput) {
      await delay(500);
      attempts++;
    }
  }
  if (!fileInput) {
    console.warn("[uploadResume] File input not found after waiting");
    return;
  }
  await uploadResumeToInput(fileInput, resumeInfo, updateProgress, updateFilledProgress);
}
export async function uploadCoverLetter(coverLetterInfo, updateProgress, updateFilledProgress) {
  if (isCoverLetterUploadConfirmed()) {
    updateFilledProgress("Cover Letter");
    return true;
  }
  const coverLetterStatus = getSuccessFactorsCoverLetterStatus();
  if (!coverLetterStatus) {
    console.warn("[successfactors][Cover Letter] attachment slot is not ready");
    return false;
  }
  const coverLetterField = findAttachmentField(COVER_LETTER_LABEL);
  const fieldScope = coverLetterField ? {
    fieldId: coverLetterField.id,
    form: coverLetterField.closest?.("form") || null
  } : null;
  const pageUrl = window.location?.href;
  const actionClicked = clickCoverLetterAttachAction();
  if (!actionClicked) {
    console.warn("[successfactors][Cover Letter] attach action button not found");
    return false;
  }
  const fileInput = (await waitForAttachmentFileInput(COVER_LETTER_LABEL)) as HTMLInputElement;
  if (!fileInput) {
    console.warn("[successfactors][Cover Letter] file input not found");
    return false;
  }
  const coverLetterDataTransfer = await fetchCoverLetterPdfAsBlob(coverLetterInfo);
  const fileName = coverLetterDataTransfer.files[0]?.name;
  if (fieldScope && !fileName) return false;
  const inputSnapshot = {
    name: fileInput.name,
    type: fileInput.type,
    form: fileInput.form
  };
  const uploadResult = await uploadFiles(fileInput, coverLetterDataTransfer, updateProgress, fieldScope ? () => {} : updateFilledProgress, "Cover Letter", coverLetterStatus === "required");
  const isOwnerReplaced = !!fieldScope && uploadResult.dispatched && uploadResult.reason === "input-owner-changed" && fileInput.name === inputSnapshot.name && fileInput.type === inputSnapshot.type && !!fileInput.form && fileInput.form !== inputSnapshot.form;
  if (!uploadResult.dispatched || uploadResult.status === "rejected" && !isOwnerReplaced) return false;
  const uploadButton = findUploadSubmitButton() as HTMLButtonElement;
  if (!uploadButton && !fieldScope) {
    console.warn("[successfactors][Cover Letter] upload button not found");
    return false;
  }
  uploadButton?.click();
  const confirmationPromise = fieldScope ? waitForCondition(() => window.location?.href === pageUrl && isCoverLetterUploadConfirmed(fileName, fieldScope), {
    timeout: 10000,
    interval: 100,
    observeTarget: document.body
  }).then(slotConfirmed => !!(slotConfirmed && window.location?.href === pageUrl && isCoverLetterUploadConfirmed(fileName, fieldScope)) && (updateProgress({
    label: "Cover Letter",
    required: coverLetterStatus === "required",
    type: "file"
  }), updateFilledProgress("Cover Letter"), true)) : Promise.resolve(true);
  const [isConfirmed] = await Promise.all([confirmationPromise, resolveSuccessFactorsProfileDialog(COVER_LETTER_PROFILE_DIALOG_TIMEOUT_MS)]);
  if (!isConfirmed) console.warn("[successfactors][Cover Letter] upload not confirmed by attachment slot");
  return isConfirmed;
}
function findProfileLowerLayout() {
  return document.querySelector("div.profileLowerLayout");
}
function findProfilePanel(sectionKeywords) {
  const profileLayout = findProfileLowerLayout();
  if (!profileLayout) return null;
  const panels = Array.from(profileLayout.querySelectorAll(".sfCollapse.fd-panel, .sfCollapse, .fd-panel, div[aria-label]"));
  return panels.find(panel => {
    const panelLabel = panel.getAttribute("aria-label") || panel.querySelector("h2, [role='heading']")?.textContent || "";
    return includesAnyKeyword(panelLabel, sectionKeywords) || sectionKeywords === EXPERIENCE_SECTION_KEYWORDS && isCareerSection(panel);
  }) || null;
}
function getAccessibleButtonText(element) {
  const hiddenAriaLabels = Array.from(element.querySelectorAll(".hiddenAriaContent[aria-label]")).map(hiddenSpan => hiddenSpan.getAttribute("aria-label"));
  const labelledByTexts = (element.getAttribute("aria-labelledby") || "").split(/\s+/).map(labelId => document.getElementById(labelId)?.textContent);
  return [element.getAttribute("aria-label"), element.getAttribute("title"), element.textContent, ...labelledByTexts, ...hiddenAriaLabels].filter(Boolean).join(" ");
}
function getSectionKeywords(sectionType) {
  return sectionType === "education" ? EDUCATION_SECTION_KEYWORDS : EXPERIENCE_SECTION_KEYWORDS;
}
function findSectionActionButtons(container, sectionKeywords, action) {
  const actionKeywords = action === "delete" ? ["delete", "remove"] : ["add", "add another"];
  const isCareerSection2 = sectionKeywords === EXPERIENCE_SECTION_KEYWORDS && isCareerSection(container);
  return Array.from(container.querySelectorAll('a[role="button"], button, [role="button"]')).filter(button => {
    const buttonText = getAccessibleButtonText(button);
    return (isCareerSection2 ? button.closest(".rcmFormSection, .sfCollapse, .fd-panel") === container : includesAnyKeyword(buttonText, sectionKeywords)) && includesAnyKeyword(buttonText, actionKeywords);
  });
}
function findRepeatableSectionButtons(sectionType, action) {
  const section = findFormSection(sectionType);
  return section ? findSectionActionButtons(section, getSectionKeywords(sectionType), action) : [];
}
function getSectionCounter(sectionType) {
  return sectionType === "education" ? countEducationSections : countExperienceSections;
}
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function getNormalizedText(element) {
  return (element?.textContent || "").replace(/\s+/g, " ").trim();
}
function normalizeFieldLabel(label) {
  return normalizeSectionText(label).replace(/\*/g, "").replace(/\s*:\s*$/g, "").trim();
}
function matchesAnyLabel(label, candidateLabels) {
  const normalizedLabel = normalizeFieldLabel(label);
  return candidateLabels.some(candidate => normalizedLabel === normalizeFieldLabel(candidate));
}
function readCellInputValue(cell) {
  const control = cell?.querySelector("input, textarea, select");
  return control ? control.type === "checkbox" ? control.checked ? "true" : "" : String(control.value || "").trim() : "";
}
function readTableFieldValue(row, labels) {
  const tableRows = Array.from(row.querySelectorAll("tr"));
  for (const tableRow of tableRows) {
    const cells = Array.from(tableRow.querySelectorAll("th, td"));
    if (cells.length < 2) continue;
    const cellLabel = getNormalizedText(cells[0]);
    if (!matchesAnyLabel(cellLabel, labels)) continue;
    const inputValue = readCellInputValue(cells[1]);
    if (inputValue) return inputValue;
    const titledElement = cells[1].querySelector("[title]");
    const titleValue = titledElement?.getAttribute("title")?.trim();
    if (titleValue) return titleValue;
    return getNormalizedText(cells[1]);
  }
  return "";
}
function extractLabeledText(text, labels) {
  const labelPattern = labels.map(escapeRegExp).join("|");
  const stopPattern = STOP_LABELS.map(escapeRegExp).join("|");
  const match = text.match(RegExp(`(?:^|\\s)(?:${labelPattern})\\s*:?\\s*(.*?)\\s*(?=(?:${stopPattern})\\s*:?|$)`, "i"));
  return match?.[1]?.trim() || "";
}
function readExperienceRowField(row, labels) {
  const tableValue = readTableFieldValue(row, labels);
  return tableValue || extractLabeledText(getNormalizedText(row), labels);
}
function readExperienceRow(row) {
  return {
    company: readExperienceRowField(row, ["Company Name", "Company", "Employer", "Organization"]),
    text: getNormalizedText(row),
    title: readExperienceRowField(row, ["Title", "Job Title", "Position"])
  };
}
function getExperienceRows() {
  const experienceSection = findFormSection("experience");
  if (experienceSection) {
    const sectionComponents = Array.from(experienceSection.querySelectorAll(".rcmSectionComponent"));
    if (sectionComponents.length > 0) return sectionComponents;
  }
  const experiencePanel = findProfilePanel(EXPERIENCE_SECTION_KEYWORDS);
  if (!experiencePanel) return [];
  const newRows = Array.from(experiencePanel.querySelectorAll('[id*="NEW_ROW"]')).filter(row => row.querySelector('[id$="_fieldsLayout"], table[role="presentation"]'));
  if (newRows.length > 0) return newRows;
  const fieldLayouts = Array.from(experiencePanel.querySelectorAll('[id$="_fieldsLayout"], table[role="presentation"]'));
  const rowSet = new Set();
  for (const fieldLayout of fieldLayouts) rowSet.add(fieldLayout.closest('[id*="NEW_ROW"], [id$="_row"], .bg_info.bgElem, .bg_info') ?? fieldLayout);
  return Array.from(rowSet);
}
export function captureSuccessFactorsExperienceRows() {
  return {
    count: getExperienceRows().length
  };
}
function looksLikeProject(value) {
  const normalized = normalizeSectionText(value);
  return !!normalized && ["project", "portfolio", "capstone", "codelens", "metropulse", "notepad", "review assistant", "dashboard", "workspace"].some(keyword => normalized.includes(keyword));
}
function isEmptyPlaceholder(value) {
  const normalized = normalizeSectionText(value);
  return !normalized || normalized === "no selection" || normalized === "unspecified" || normalized === "unknown" || normalized === "n/a" || normalized === "not applicable";
}
function isParsedProjectRow(row) {
  const isCompanyEmpty = isEmptyPlaceholder(row.company);
  const isCompanyProject = looksLikeProject(row.company);
  const isTitleEmpty = isEmptyPlaceholder(row.title);
  const isTitleProject = looksLikeProject(row.title);
  return (!!isCompanyEmpty || !!isCompanyProject || !!isTitleEmpty || !!isTitleProject) && (isCompanyEmpty ? looksLikeProject([row.title, row.text].join(" ")) : isCompanyProject && isTitleEmpty || isTitleProject);
}
function findRowDeleteButton(row) {
  const buttons = Array.from(row.querySelectorAll('a[role="button"], button, [role="button"]'));
  return buttons.find(button => includesAnyKeyword(getAccessibleButtonText(button), ["delete", "remove"])) || null;
}
export async function cleanupSuccessFactorsParsedExperienceRows(capturedRows) {
  try {
    await waitForCondition(() => getExperienceRows().length !== capturedRows.count, {
      timeout: 1500,
      interval: 150,
      observeTarget: document.body
    });
    const rows = getExperienceRows();
    for (let rowIndex = rows.length - 1; rowIndex >= 0; rowIndex -= 1) {
      const rowDetails = readExperienceRow(rows[rowIndex]);
      if (!isParsedProjectRow(rowDetails)) continue;
      const deleteButton = findRowDeleteButton(rows[rowIndex]);
      if (deleteButton) {
        deleteButton.click();
        await delay(300);
      }
    }
  } catch (error) {
    console.warn("[successfactors][resume-parser-cleanup] failed to clean parsed Work History rows", error);
  }
}
async function waitForCountDecrease(getCount, previousCount, timeoutMs = 3000) {
  await waitForCondition(() => getCount() < previousCount, {
    timeout: timeoutMs,
    interval: 100,
    observeTarget: document.body
  });
  return getCount();
}
async function reduceRepeatableSectionRows(sectionType, targetCount) {
  if (!findFormSection(sectionType)) return false;
  const countRows = getSectionCounter(sectionType);
  let currentCount = countRows();
  while (currentCount > targetCount) {
    const deleteButtons = findRepeatableSectionButtons(sectionType, "delete");
    const lastDeleteButton = deleteButtons.at(-1);
    if (!lastDeleteButton) {
      console.warn(`[reduceRepeatableSectionRows] No delete button found for ${sectionType}`);
      break;
    }
    lastDeleteButton.click();
    const newCount = await waitForCountDecrease(countRows, currentCount);
    if (newCount >= currentCount) {
      console.warn(`[reduceRepeatableSectionRows] ${sectionType} count did not decrease after click, breaking loop`);
      break;
    }
    currentCount = newCount;
  }
  return true;
}
export async function preclickAddButtons() {
  const shouldHandleEducation = shouldHandleRepeatableSection("education");
  const shouldHandleExperience = shouldHandleRepeatableSection("experience");
  console.info("[SuccessFactors][preclickAddButtons] repeatable gate", JSON.stringify({
    structuredSectionCount: document.querySelectorAll(".rcmFormSection").length,
    structuredSectionLabels: getStructuredSectionLabels(),
    shouldHandleEducation,
    shouldHandleExperience
  }));
  if (shouldHandleEducation) {
    await deleteEducationSections();
    await delay(300);
  }
  if (shouldHandleExperience) {
    await deleteExperienceSections();
    await delay(300);
  }
  if (shouldHandleEducation) {
    const educationCount = countEducationSections();
    if (educationCount < 1) {
      await addEducationSection();
      await delay(300);
    }
  }
  if (shouldHandleExperience) {
    const experienceCount = countExperienceSections();
    if (experienceCount < 1) {
      await addExperienceSection();
      await delay(300);
    }
  }
}
async function deleteEducationSections() {
  const wasReduced = await reduceRepeatableSectionRows("education", 0);
  if (wasReduced) return;
  const profileLayout = findProfileLowerLayout();
  if (!profileLayout) {
    console.warn("[deleteEducationSections] profileLowerLayout not found");
    return;
  }
  const educationPanel = findProfilePanel(EDUCATION_SECTION_KEYWORDS);
  let deleteButtons = educationPanel ? findSectionActionButtons(educationPanel, EDUCATION_SECTION_KEYWORDS, "delete") : findSectionActionButtons(profileLayout, EDUCATION_SECTION_KEYWORDS, "delete");
  if (deleteButtons.length === 0) {
    console.warn("[deleteEducationSections] No delete buttons found, trying XPath...");
    const xpathButton = getFirstOrderedNode(DELETE_EDUCATION_SECTIONS_DELETE_X_PATH);
    if (xpathButton) deleteButtons = [xpathButton];
  }
  if (deleteButtons.length === 0) {
    console.warn("[deleteEducationSections] No delete buttons found after XPath");
    return;
  }
  for (const deleteButton of deleteButtons) {
    deleteButton.click();
    await delay(300);
  }
}
async function deleteExperienceSections() {
  const wasReduced = await reduceRepeatableSectionRows("experience", 0);
  if (wasReduced) return;
  const profileLayout = findProfileLowerLayout();
  if (!profileLayout) {
    console.warn("[deleteExperienceSections] profileLowerLayout not found");
    return;
  }
  const experiencePanel = findProfilePanel(EXPERIENCE_SECTION_KEYWORDS);
  let deleteButtons = experiencePanel ? findSectionActionButtons(experiencePanel, EXPERIENCE_SECTION_KEYWORDS, "delete") : findSectionActionButtons(profileLayout, EXPERIENCE_SECTION_KEYWORDS, "delete");
  if (deleteButtons.length === 0) {
    console.warn("[deleteExperienceSections] No delete buttons found, trying XPath...");
    const xpathButton = getFirstOrderedNode(DELETE_EXPERIENCE_SECTIONS_DELETE_X_PATH);
    if (xpathButton) deleteButtons = [xpathButton];
  }
  if (deleteButtons.length === 0) {
    console.warn("[deleteExperienceSections] No delete buttons found after XPath");
    return;
  }
  for (const deleteButton of deleteButtons) {
    deleteButton.click();
    await delay(300);
  }
}
function parseSectionRowCount(text) {
  const match = text?.replace(/\s+/g, " ").match(/(?:section\s+has|section\s+with)\s+(\d+)\s+rows?/i);
  return match ? parseInt(match[1], 10) : null;
}
function countPanelRows(sectionKeywords) {
  const panel = findProfilePanel(sectionKeywords);
  if (!panel) return null;
  const rowCount = parseSectionRowCount(panel.textContent);
  if (rowCount !== null) return rowCount;
  const fieldLayouts = panel.querySelectorAll('[id$="_fieldsLayout"], table[role="presentation"]');
  return fieldLayouts.length > 0 ? fieldLayouts.length : null;
}
function countRowsFromAriaContent(keywords) {
  const ariaSpans = Array.from(document.querySelectorAll("span.hiddenAriaContent, span[id$='_noItems']"));
  for (const span of ariaSpans) {
    const spanText = span.textContent?.replace(/\s+/g, " ").trim() || "";
    const lowerText = spanText.toLowerCase();
    const isMatchingSection = keywords.some(keyword => lowerText.includes(keyword));
    if (!isMatchingSection) continue;
    const rowCount = parseSectionRowCount(spanText);
    if (rowCount !== null) return rowCount;
  }
  return null;
}
function countEducationSections() {
  const educationSection = findFormSection("education");
  const sectionCount = educationSection ? getSectionRowCount(educationSection) : null;
  if (sectionCount !== null) return sectionCount;
  const educationContainer = document.querySelector("#education, #educationNA");
  if (educationContainer) {
    const childCount = educationContainer.children.length;
    return childCount;
  }
  const panelCount = countPanelRows(EDUCATION_SECTION_KEYWORDS);
  if (panelCount !== null) return panelCount;
  const ariaCount = countRowsFromAriaContent(EDUCATION_SECTION_KEYWORDS);
  if (ariaCount !== null) return ariaCount;
  console.warn("[countEducationSections] Education container not found, trying h2 search...");
  const headings = Array.from(document.querySelectorAll("h2"));
  const educationHeading = headings.find(heading => heading.textContent?.toLowerCase().includes("education"));
  if (educationHeading && educationHeading.nextElementSibling) {
    const spans = educationHeading.nextElementSibling.querySelectorAll("span");
    for (const span of spans) {
      const spanText = span.textContent?.trim();
      const rowCount = parseSectionRowCount(spanText);
      if (rowCount !== null) return rowCount;
    }
  }
  console.warn("[countEducationSections] Unable to extract count from XPath");
  return 0;
}
function countExperienceSections() {
  const experienceSection = findFormSection("experience");
  const sectionCount = experienceSection ? getSectionRowCount(experienceSection) : null;
  if (sectionCount !== null) return sectionCount;
  const experienceContainer = document.querySelector("#outsideWorkExperience, #outsideWorkExperienceNA");
  if (experienceContainer) {
    const childCount = experienceContainer.children.length;
    return childCount;
  }
  const panelCount = countPanelRows(EXPERIENCE_SECTION_KEYWORDS);
  if (panelCount !== null) return panelCount;
  const ariaCount = countRowsFromAriaContent(EXPERIENCE_SECTION_KEYWORDS);
  if (ariaCount !== null) return ariaCount;
  console.warn("[countExperienceSections] Experience container not found, trying h2 search...");
  const headings = Array.from(document.querySelectorAll("h2"));
  const experienceHeading = headings.find(heading => {
    const headingText = heading.textContent?.toLowerCase() || "";
    return headingText.includes("experience") || headingText.includes("employ") || headingText.includes("work history");
  });
  if (experienceHeading && experienceHeading.nextElementSibling) {
    const spans = experienceHeading.nextElementSibling.querySelectorAll("span");
    for (const span of spans) {
      const spanText = span.textContent?.trim();
      const rowCount = parseSectionRowCount(spanText);
      if (rowCount !== null) return rowCount;
    }
  }
  console.warn("[countExperienceSections] Unable to extract count from XPath");
  return 0;
}
async function waitForCountIncrease(getCount, previousCount, timeoutMs = 3000) {
  await waitForCondition(() => getCount() > previousCount, {
    timeout: timeoutMs,
    interval: 100,
    observeTarget: document.body
  });
  return getCount();
}
function findAddButton(sectionType) {
  const sectionAddButton = findSectionAddRowButton(sectionType);
  if (sectionAddButton) return sectionAddButton;
  if (sectionType === "experience") {
    const fallbackAddButton = findSectionAddLinkButton(sectionType);
    if (fallbackAddButton) return fallbackAddButton;
  }
  const sectionLabel = sectionType === "education" ? "Education" : "Work Experience";
  const addXPath = `//span[contains(@class, "hiddenAriaContent") and contains(@aria-label, "${sectionLabel}")]
    /parent::*[contains(translate(@title, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "add")]`;
  return getFirstOrderedNode(addXPath) || findSectionAddLinkButton(sectionType);
}
export function hasSuccessFactorsRepeatableSurface(sectionType) {
  return !!findFormSection(sectionType) || !!findProfilePanel(getSectionKeywords(sectionType)) || !!findAddButton(sectionType);
}
async function waitForAddButton(sectionType) {
  const addButton = findAddButton(sectionType);
  if (addButton) return addButton;
  if (!findFormSection(sectionType) && !findProfilePanel(getSectionKeywords(sectionType))) return null;
  const hasAddButton = await waitForCondition(() => !!findAddButton(sectionType), {
    timeout: 3000,
    interval: 100,
    observeTarget: document.body
  });
  return hasAddButton ? findAddButton(sectionType) : null;
}
async function addEducationSection() {
  const addButton = (await waitForAddButton("education")) as HTMLButtonElement;
  return addButton ? (addButton.click(), true) : (console.warn("[addEducationSection] Add button not found"), false);
}
async function addExperienceSection() {
  const addButton = (await waitForAddButton("experience")) as HTMLButtonElement;
  return addButton ? (addButton.click(), true) : (console.warn("[addExperienceSection] Add button not found"), false);
}
export async function expandForm(profile) {
  const sections = [{
    type: "education",
    records: profile.education,
    count: countEducationSections,
    add: addEducationSection
  }, {
    type: "experience",
    records: profile.workExperience,
    count: countExperienceSections,
    add: addExperienceSection
  }];
  let hasChanged = false;
  for (const section of sections) {
    if (!hasSuccessFactorsRepeatableSurface(section.type)) continue;
    const targetCount = Array.isArray(section.records) ? section.records.length : 0;
    const initialCount = section.count();
    if (targetCount > 0) await reduceRepeatableSectionRows(section.type, targetCount);
    let currentCount = section.count();
    if (currentCount !== initialCount) hasChanged = true;
    while (currentCount < targetCount && (await section.add())) {
      const newCount = await waitForCountIncrease(section.count, currentCount);
      if (newCount <= currentCount) {
        console.warn(`[expandForm] ${section.type} count did not increase after click, breaking loop`);
        break;
      }
      hasChanged = true;
      currentCount = newCount;
    }
  }
  if (hasChanged) await delay(500);
}
export async function preFillForm() {
  await delay(500);
}
export async function fillSkills(profile) {
  try {
    const headings = Array.from(document.querySelectorAll("h2"));
    const skillsHeading = headings.find(heading => heading.textContent?.toLowerCase().includes("skill"));
    if (!skillsHeading) return;
    const skillsContainer = skillsHeading.nextElementSibling;
    if (!skillsContainer) return;
    const skillProfiler = skillsContainer.querySelector("ui5-input-xweb-skill-profiler");
    if (!skillProfiler || !skillProfiler.shadowRoot) return;
    const skillInput = skillProfiler.shadowRoot.querySelector<HTMLInputElement>('input[type="text"]');
    if (!skillInput) return;
    const skills = profile?.skills || [];
    for (const skill of skills) {
      skillInput.focus();
      await delay(100);
      skillInput.value = skill;
      skillInput.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      await delay(500);
      const suggestionItem = skillProfiler.querySelector("ui5-suggestion-item-xweb-skill-profiler");
      if (suggestionItem) {
        const suggestionText = suggestionItem.shadowRoot.querySelector("span");
        suggestionText.click();
        await delay(200);
      } else console.warn(`[fillSkills] No suggestion found for skill: ${skill}`);
    }
  } catch (error) {
    console.error("[fillSkills] Error:", error);
  }
}
export function submitHandler(autofillSnapshot, additionalAutofillData = {}) {
  const submitSnapshot = getFormSnapshot();
  const additionalSubmitData = getAdditionalFormSnapshotData();
  sendAutofillAnswerPairEvent({
    formUrl: useUrlStore.getState().currentTabUrl,
    autofillSnapshot,
    submitSnapshot,
    additionalAutofillData,
    additionalSubmitData,
    source: "successfactors"
  });
}
