import dayjs from "dayjs";
import { fillCheckbox } from "../../fill/crawler/utils/checkbox";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob, createSectionResultReporter } from "../../fill/methods/answer";
import { checkpoint, cancellableDelay, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { fillInputTextField, triggerEvents } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { setSectionResultFocusRules } from "../../core/dom";
import { findPhoneCountryOptionElement } from "../../core/phone-country-code/index";
import { isDayforceUploadComplete, isDayforcePhoneCountryCodeLabel, isDayforceDropdownMatched, normalizeDayforceDropdownOptionText } from "./answer";
import { DAYFORCE_SECTIONS, getCurrentDayforceElement, getDayforceSectionRows, getDayforceDropdownCurrentValue } from "./rules";
import { SETTLE_MINIMUM_WAIT_MS, SETTLE_QUIET_PERIOD_MS, SETTLE_MAX_WAIT_MS, SETTLE_POLL_INTERVAL_MS, SUMMARY_RECORD_SELECTORS, DELETE_RECORD_BUTTON_SELECTOR, CANCEL_BUTTON_SELECTORS } from "../../constants/sites/dayforce";
import { RESUME_LABEL, COVER_LETTER_LABEL } from "../../constants/sites/shared";
function sleep(ms) {
  const setTimeoutFn = typeof window !== "undefined" ? window.setTimeout : globalThis.setTimeout;
  return new Promise(resolve => setTimeoutFn(resolve, ms));
}
async function waitUntil(predicate, timeoutMs, intervalMs) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    checkpoint();
    if (predicate()) return true;
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) return false;
    await cancellableDelay(Math.min(intervalMs, remainingMs));
  }
}
export function getDayforceResumeUploadDom() {
  const section = document.querySelector('[test-id="resume-upload-section"]');
  return section ? {
    section,
    input: section.querySelector('input[type="file"][name="personal.resume"], input[type="file"]#jobPostingApplication_files_resume'),
    uploadItem: section.querySelector(".ant-upload-list-item"),
    uploadedName: section.querySelector(".ant-upload-list-item-name")
  } : {
    section: null,
    input: null,
    uploadItem: null,
    uploadedName: null
  };
}
export function getDayforceCoverLetterUploadDom() {
  const section = document.querySelector('section[test-id="cover-letter-upload-section"]');
  return section ? {
    section,
    input: section.querySelector('input[type="file"]#jobPostingApplication_files_coverLetter'),
    uploadList: section.querySelector(".ant-upload-list.ant-upload-list-text"),
    uploadedName: section.querySelector(".ant-upload-list-item-name"),
    deleteButton: section.querySelector('button[title="Remove file"]')
  } : {
    section: null,
    input: null,
    uploadList: null,
    uploadedName: null,
    deleteButton: null
  };
}
function resolveCoverLetterRequiredStatus() {
  const {
    section,
    input,
    uploadList
  } = getDayforceCoverLetterUploadDom();
  if (!section || !input || !uploadList) return {
    status: "",
    source: "slot-missing"
  };
  const formItem = input.closest(".ant-form-item");
  const requiredCandidates = [section, formItem, input].filter(candidate => !!candidate);
  const ariaRequiredValues = requiredCandidates.map(candidate => candidate.getAttribute("aria-required"));
  if (ariaRequiredValues.includes("true")) return {
    status: "required",
    source: "aria-required"
  };
  if ((input as HTMLInputElement).required || input.hasAttribute("required")) return {
    status: "required",
    source: "native-required"
  };
  const labelElement = formItem?.querySelector("label") ?? section.querySelector("label");
  const labelClassName = String(labelElement?.className || "").toLowerCase();
  const labelText = labelElement?.textContent || "";
  return labelClassName.includes("required") || /[*\uff0a]/.test(labelText) // \uff0a = full-width *
  ? {
    status: "required",
    source: "label-required"
  } : ariaRequiredValues.includes("false") ? {
    status: "optional",
    source: "aria-required"
  } : {
    status: "optional",
    source: "slot-optional"
  };
}
export function getDayforceCoverLetterStatus() {
  return resolveCoverLetterRequiredStatus().status;
}
export function isResumeUploadComplete() {
  const {
    uploadItem,
    uploadedName
  } = getDayforceResumeUploadDom();
  return isDayforceUploadComplete(uploadedName?.textContent, uploadItem?.className);
}
async function waitForResumeUploadComplete() {
  return await waitUntil(isResumeUploadComplete, 30000, 500);
}
function getCompositeSectionsSnapshot() {
  const querySectionRows = sectionConfig => typeof document !== "undefined" && typeof document.querySelectorAll === "function" ? Array.from(document.querySelectorAll(sectionConfig.rowSelector)) : [];
  const educationRows = querySectionRows(DAYFORCE_SECTIONS.education);
  const workExperienceRows = querySectionRows(DAYFORCE_SECTIONS.workExperience);
  const getRowSignature = row => [row.id || "", row.getAttribute?.("test-id") || "", ...Array.from(row.querySelectorAll("input, textarea, select")).map(control => [control.tagName, control.id || "", control.getAttribute?.("name") || "", control.getAttribute?.("type") || "", "checked" in control ? String(control.checked) : "", control.value || ""].join(":"))].join("|");
  return {
    educationRowCount: educationRows.length,
    workExperienceRowCount: workExperienceRows.length,
    signature: [...educationRows, ...workExperienceRows].map(getRowSignature).join("\n")
  };
}
export async function waitForDayforceCompositeSectionsToSettle({
  minimumWaitMs = SETTLE_MINIMUM_WAIT_MS,
  quietPeriodMs = SETTLE_QUIET_PERIOD_MS,
  maxWaitMs = SETTLE_MAX_WAIT_MS,
  pollIntervalMs = SETTLE_POLL_INTERVAL_MS
} = {}) {
  const startTime = Date.now();
  let lastChangeTime = startTime;
  let snapshot = getCompositeSectionsSnapshot();
  let sawChange = false;
  console.info("[Dayforce][ResumeParser] waiting for composite DOM settle", {
    educationRowCount: snapshot.educationRowCount,
    workExperienceRowCount: snapshot.workExperienceRowCount
  });
  const settled = await waitUntil(() => {
    const currentSnapshot = getCompositeSectionsSnapshot();
    if (currentSnapshot.signature !== snapshot.signature) {
      snapshot = currentSnapshot;
      lastChangeTime = Date.now();
      sawChange = true;
    }
    const now = Date.now();
    return now - startTime >= Math.max(0, minimumWaitMs) && now - lastChangeTime >= Math.max(0, quietPeriodMs);
  }, Math.max(0, maxWaitMs), Math.max(1, pollIntervalMs));
  snapshot = getCompositeSectionsSnapshot();
  console.info("[Dayforce][ResumeParser] composite DOM settle completed", {
    settled,
    sawChange,
    educationRowCount: snapshot.educationRowCount,
    workExperienceRowCount: snapshot.workExperienceRowCount
  });
  return settled;
}
export async function uploadResume(resumeInfo, disableUploadResume, registerField, markFilled, markMissed) {
  const {
    section,
    input,
    uploadItem,
    uploadedName
  } = getDayforceResumeUploadDom();
  if (!section) return true;
  registerField({
    label: RESUME_LABEL,
    required: true
  });
  if (isDayforceUploadComplete(uploadedName?.textContent, uploadItem?.className)) {
    console.info("[Dayforce][Diagnostics] resume " + JSON.stringify({
      branch: "already-uploaded"
    }));
    markFilled(RESUME_LABEL);
    return true;
  }
  if (disableUploadResume || !(input as HTMLInputElement)?.files) {
    console.info("[Dayforce][Diagnostics] resume " + JSON.stringify({
      branch: "blocked",
      disableUploadResume,
      hasFileInput: !!(input as HTMLInputElement)?.files
    }));
    markMissed(RESUME_LABEL);
    return false;
  }
  try {
    const dataTransfer = await fetchPdfAsBlob(resumeInfo);
    checkpoint();
    (input as HTMLInputElement).files = dataTransfer.files;
    input.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: false
    }));
    const isUploaded = await waitForResumeUploadComplete();
    if (!isUploaded) {
      markMissed(RESUME_LABEL);
      return false;
    }
    const settled = await waitForDayforceCompositeSectionsToSettle();
    console.info("[Dayforce][Diagnostics] resume " + JSON.stringify({
      branch: "uploaded",
      settled
    }));
    markFilled(RESUME_LABEL);
    return true;
  } catch (error) {
    if (error instanceof CancelledError || error instanceof SkippedError) throw error;
    console.error("[Dayforce] Error uploading resume:", error);
    markMissed(RESUME_LABEL);
    return false;
  }
}
export function syncCoverLetterRequiredStatus(registerField) {
  const {
    status,
    source
  } = resolveCoverLetterRequiredStatus();
  return !!status && (console.info("[Dayforce][CoverLetter] progress status resolved", {
    status,
    source
  }), registerField({
    label: COVER_LETTER_LABEL,
    required: status === "required",
    type: "file"
  }), true);
}
function reportCoverLetterMissed(previousStatus, registerField, markMissed) {
  const {
    status,
    source
  } = resolveCoverLetterRequiredStatus();
  const isRequired = status === "required";
  console.info("[Dayforce][CoverLetter] missed status resolved", {
    required: isRequired,
    source
  });
  if (status && status !== previousStatus) registerField({
    label: COVER_LETTER_LABEL,
    required: isRequired,
    type: "file"
  });
  if (isRequired) markMissed(COVER_LETTER_LABEL);
  return isRequired;
}
async function waitForCoverLetterRemoved() {
  return await waitUntil(() => !getDayforceCoverLetterUploadDom().uploadedName?.textContent?.trim(), 4000, 200);
}
async function waitForCoverLetterUploaded(fileName) {
  return await waitUntil(() => {
    const uploadedNameText = getDayforceCoverLetterUploadDom().uploadedName?.textContent?.trim();
    return !!uploadedNameText && uploadedNameText.includes(fileName);
  }, 4000, 200);
}
export async function uploadCoverLetter(coverLetterInfo, registerField, markFilled, markMissed) {
  const {
    status,
    source
  } = resolveCoverLetterRequiredStatus();
  if (!status) return;
  const isRequired = status === "required";
  const {
    uploadedName
  } = getDayforceCoverLetterUploadDom();
  console.info("[Dayforce][CoverLetter] upload status resolved", {
    status,
    source
  });
  registerField({
    label: COVER_LETTER_LABEL,
    required: isRequired,
    type: "file"
  });
  const coverLetterId = coverLetterInfo?.coverLetterId;
  const coverLetterName = coverLetterInfo?.coverLetterName;
  if (!coverLetterId || !coverLetterName) {
    if (uploadedName?.textContent?.trim()) markFilled(COVER_LETTER_LABEL);else reportCoverLetterMissed(status, registerField, markMissed);
    return;
  }
  try {
    const {
      deleteButton
    } = getDayforceCoverLetterUploadDom();
    if (uploadedName?.textContent?.trim() && deleteButton) {
      (deleteButton as HTMLButtonElement).click();
      const isRemoved = await waitForCoverLetterRemoved();
      if (!isRemoved) {
        reportCoverLetterMissed(status, registerField, markMissed);
        return;
      }
    }
    const input = getDayforceCoverLetterUploadDom().input as HTMLInputElement;
    if (!input?.files) {
      console.error("[Dayforce] Cover letter file input not found");
      reportCoverLetterMissed(status, registerField, markMissed);
      return;
    }
    const dataTransfer = await fetchCoverLetterPdfAsBlob({
      ...coverLetterInfo,
      coverLetterId,
      coverLetterName
    });
    checkpoint();
    input.files = dataTransfer.files;
    input.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: false
    }));
    const expectedFileName = `${coverLetterName}.pdf`;
    const isUploaded = await waitForCoverLetterUploaded(expectedFileName);
    if (!isUploaded) {
      console.error("[Dayforce] Cover letter upload not confirmed:", expectedFileName);
      reportCoverLetterMissed(status, registerField, markMissed);
      return;
    }
    markFilled(COVER_LETTER_LABEL);
  } catch (error) {
    if (error instanceof CancelledError || error instanceof SkippedError) throw error;
    console.error("[Dayforce] Error uploading cover letter:", error);
    reportCoverLetterMissed(status, registerField, markMissed);
  }
}
function getFirstAnswer(answer) {
  return Array.isArray(answer) ? answer[0] : answer;
}
function getCurrentElement(element, label = "") {
  return element ? getCurrentDayforceElement(element, label) : null;
}
function isVisibleSummaryRecord(node) {
  const element = node;
  return !element.hidden && element.getAttribute?.("aria-hidden") !== "true" && /[a-z0-9]/i.test(element.textContent?.replace(/\s+/g, " ").trim() || "");
}
export function hasDayforceConfiguredSectionSummary(section) {
  return getSectionSummaryRecords(section).length > 0;
}
function getSectionSummaryRecords(section) {
  if (typeof document === "undefined") return [];
  const recordSelector = SUMMARY_RECORD_SELECTORS[section.label];
  if (!recordSelector) return [];
  const container = document.querySelector(section.containerSelector);
  const records = new Set();
  if (container) for (const containerRecord of Array.from(container.querySelectorAll(recordSelector))) records.add(containerRecord);
  if (typeof document.querySelectorAll === "function") for (const documentRecord of Array.from(document.querySelectorAll(recordSelector))) records.add(documentRecord);
  const cancelButtonSelector = CANCEL_BUTTON_SELECTORS[section.label];
  return Array.from(records).filter(record => isVisibleSummaryRecord(record) && (!cancelButtonSelector || typeof record.querySelector !== "function" || !record.querySelector(cancelButtonSelector)));
}
export function isDayforceConfiguredSectionFilled(section, records) {
  if (!records?.length) return hasDayforceConfiguredSectionSummary(section);
  const rows = getDayforceSectionRows(section);
  return records.every((record, index) => {
    const row = rows[index];
    if (!row || row.isConnected === false) return false;
    const presentFields = section.fields.filter(field => row.querySelector(field.selector));
    const answeredFields = presentFields.filter(presentField => {
      const fieldAnswer = getSectionFieldAnswer(presentField, record);
      return fieldAnswer != null && String(fieldAnswer).trim() !== "";
    });
    return answeredFields.length > 0 && answeredFields.every(answeredField => {
      const expectedAnswer = getSectionFieldAnswer(answeredField, record);
      return expectedAnswer == null || String(expectedAnswer).trim() === "" || isSectionFieldFilled(answeredField, record, row);
    });
  });
}
function canInputAcceptValue(input, value) {
  if (!input || input.isConnected === false || input.disabled || input.readOnly || input.matches?.(":disabled")) return false;
  const probeInput = input.cloneNode(false);
  probeInput.value = value;
  return probeInput.value === value && probeInput.checkValidity();
}
export async function fillDayforceTextField(rule, answer) {
  const firstAnswer = getFirstAnswer(answer);
  if (firstAnswer == null || String(firstAnswer).trim() === "") return false;
  const text = String(firstAnswer ?? "");
  const maxAttempts = String(rule.label || "").includes("Phone Number") ? 3 : 1;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const input = getCurrentElement(rule.$input, rule.label);
    if (!input || !canInputAcceptValue(input, text) || (input.focus(), !canInputAcceptValue(input, text))) break;
    await fillInputTextField(input, text);
    await sleep(250);
    const currentInput = getCurrentElement(rule.$input, rule.label);
    if (currentInput && canInputAcceptValue(currentInput, text) && currentInput.checkValidity() && currentInput.value === text && currentInput.getAttribute("aria-invalid") !== "true") return true;
  }
  return false;
}
export async function fillDayforceDateField(rule, answer) {
  const firstAnswer = getFirstAnswer(answer);
  if (!firstAnswer) return false;
  const dateText = formatDayforceDate(firstAnswer);
  if (!dateText) return false;
  const input = getCurrentElement(rule.$input, rule.label);
  if (!input || !canInputAcceptValue(input, dateText) || (input.focus(), !canInputAcceptValue(input, dateText))) return false;
  await fillInputTextField(input, dateText);
  await sleep(250);
  const currentInput = getCurrentElement(input, rule.label);
  return !!currentInput && currentInput.isConnected !== false && canInputAcceptValue(currentInput, dateText) && currentInput.getAttribute("aria-invalid") !== "true" && currentInput.validity?.valid !== false && currentInput.value === dateText;
}
function isPhoneRelatedLabel(label = "") {
  return isDayforcePhoneCountryCodeLabel(label) || label.includes("Phone Number");
}
function hasAnswerValue(value) {
  return value != null && String(value).trim() !== "";
}
function resolveDropdownAnswers(rule, answer) {
  const answers = (Array.isArray(answer) ? answer : [answer]).filter(hasAnswerValue);
  if (answers.length > 0) return answers;
  if (!isPhoneRelatedLabel(rule.label)) return [];
  const recordCountry = rule.recordCountry;
  return hasAnswerValue(recordCountry) ? [recordCountry] : [];
}
export async function fillDayforceDropdownField(rule, answer, recordCountry?) {
  const input = getCurrentElement(rule.$input, rule.label);
  if (!input) return false;
  const answers = resolveDropdownAnswers({
    ...rule,
    recordCountry
  }, answer);
  if (!isDayforcePhoneCountryCodeLabel(rule.label) && Array.isArray(answer) && answer.length > 1) return false;
  if (rule.label === "Country") {
    const prefilledValue = getDayforceDropdownCurrentValue(input, rule.label);
    const matchesAnswer = answers.some(prefillCandidate => isDayforceDropdownMatched(prefilledValue, String(prefillCandidate), rule.label, recordCountry));
    const isCommitted = !!prefilledValue && (answers.length === 0 || matchesAnswer);
    console.debug("[Dayforce][Country] prefill-readback", {
      hasCommittedValue: !!prefilledValue,
      answerCount: answers.length,
      matchesAnswer,
      committed: isCommitted
    });
    if (isCommitted) return true;
  }
  if (!isDayforcePhoneCountryCodeLabel(rule.label) && Array.isArray(answer) && answer.length !== 1 || answers.length === 0) return false;
  input.dispatchEvent(new FocusEvent("focus", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  input.focus();
  input.dispatchEvent(new Event("click", {
    bubbles: true,
    cancelable: true
  }));
  await sleep(200);
  triggerEvents(input, ["mousedown"]);
  await sleep(200);
  const getOptionElements = () => {
    const listElement = input.id ? document.querySelector(`#${CSS.escape(input.id)}_list`) : null;
    return Array.from(listElement?.children || []);
  };
  await waitForCondition(() => getOptionElements().length > 0, {
    timeout: 1200,
    interval: 100,
    observeTarget: document.body
  });
  const optionElements = getOptionElements();
  if (isDayforcePhoneCountryCodeLabel(rule.label)) {
    let countryOption = null;
    for (const [answerIndex, countryAnswer] of answers.entries()) if (countryOption = findPhoneCountryOptionElement(countryAnswer, optionElements, {
      debugLabel: answerIndex === answers.length - 1 ? rule.label : undefined
    })) break;
    if (countryOption) {
      triggerEvents(countryOption, ["click"]);
      await sleep(200);
    }
    input.blur();
    return !!countryOption;
  }
  for (const optionElement of optionElements) {
    let optionText = normalizeDayforceDropdownOptionText(optionElement.textContent);
    if (rule.label.includes("Phone Number")) {
      const bracketParts = optionText.split("[");
      optionText = bracketParts[bracketParts.length - 1].trim();
    }
    if (answers.some(optionCandidate => isDayforceDropdownMatched(optionText, String(optionCandidate), rule.label, recordCountry))) {
      triggerEvents(optionElement, ["click"]);
      await sleep(200);
      input.blur();
      if (rule.label === "Country") {
        const committedValue = getDayforceDropdownCurrentValue(input, rule.label);
        const isSelectionCommitted = answers.some(committedCandidate => isDayforceDropdownMatched(committedValue, String(committedCandidate), rule.label, recordCountry));
        console.debug("[Dayforce][Country] selection-readback", {
          optionCount: optionElements.length,
          committed: isSelectionCommitted
        });
        return isSelectionCommitted;
      }
      const currentInput = getCurrentElement(input, rule.label);
      const selectedValue = currentInput ? getDayforceDropdownCurrentValue(currentInput, rule.label) : "";
      return answers.some(selectedCandidate => isDayforceDropdownMatched(selectedValue, String(selectedCandidate), rule.label, recordCountry));
    }
  }
  input.blur();
  return false;
}
export async function fillDayforceSelectField(rule, answer) {
  const select = rule.$input;
  if (!select || select.multiple || Array.isArray(answer) && answer.length !== 1) return false;
  const isSelectEnabled = () => select.isConnected && !select.disabled && !select.matches(":disabled");
  const firstAnswer = getFirstAnswer(answer);
  if (!isSelectEnabled() || typeof firstAnswer !== "string" && typeof firstAnswer !== "number") return false;
  const normalizedAnswer = String(firstAnswer).trim().toLowerCase();
  if (!normalizedAnswer) return false;
  const matchingOptions = Array.from(select.options).filter(option => option.textContent?.trim().toLowerCase() === normalizedAnswer || option.value.trim().toLowerCase() === normalizedAnswer);
  if (matchingOptions.length !== 1) return false;
  const targetOption = matchingOptions[0];
  const isOptionEnabled = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled;
  return !!isOptionEnabled() && (select.selectedIndex = targetOption.index, select.dispatchEvent(new Event("input", {
    bubbles: true
  })), select.dispatchEvent(new Event("change", {
    bubbles: true
  })), await sleep(100), isSelectEnabled() && isOptionEnabled() && select.selectedOptions.length === 1 && select.selectedOptions[0] === targetOption && select.checkValidity());
}
export async function fillDayforceCheckboxField(rule, answer) {
  const normalizedAnswers = (Array.isArray(answer) ? answer : [answer]).map(rawAnswer => String(rawAnswer ?? "").toLowerCase().trim());
  if (normalizedAnswers.length === 0 || normalizedAnswers.some(emptyCandidate => !emptyCandidate)) return false;
  const checkboxes = Array.from(rule.$checkboxs || []);
  if (!checkboxes.length || checkboxes.some(checkbox => checkbox.isConnected === false || checkbox.disabled)) return false;
  const checkboxEntries = checkboxes.map(checkboxInput => {
    const labelElement = checkboxInput.id === "agreeCheckbox" ? document.querySelector(`#${checkboxInput.id}Label`) : checkboxInput.closest("label[class*='ant-']");
    return {
      input: checkboxInput,
      text: labelElement?.innerText?.toLowerCase().trim() || ""
    };
  });
  if (checkboxEntries.length === 1 && !checkboxEntries[0].text) {
    const checkedState = getDayforceCheckboxState(answer);
    if (checkedState == null) return false;
    const singleCheckbox = checkboxEntries[0].input;
    return (!singleCheckbox.disabled || singleCheckbox.checked === checkedState) && (await setCheckboxChecked(singleCheckbox, checkedState), await sleep(100), singleCheckbox.isConnected !== false && !singleCheckbox.disabled && singleCheckbox.checked === checkedState);
  }
  const isEntryMatched = (entry, answerText) => entry.text === answerText || answerText === "true" && entry.text === "yes" || answerText === "false" && entry.text === "no" || entry.input.id === "agreeCheckbox" && answerText === "true";
  if (normalizedAnswers.some(requestedAnswer => !checkboxEntries.some(candidateEntry => isEntryMatched(candidateEntry, requestedAnswer)))) return false;
  const targetStates = checkboxEntries.map(targetEntry => normalizedAnswers.some(targetAnswer => isEntryMatched(targetEntry, targetAnswer)));
  if (checkboxEntries.some((lockedEntry, lockedIndex) => lockedEntry.input.disabled && lockedEntry.input.checked !== targetStates[lockedIndex])) return false;
  for (let i = 0; i < checkboxEntries.length; i++) await setCheckboxChecked(checkboxEntries[i].input, targetStates[i]);
  await sleep(100);
  return checkboxEntries.every((verifiedEntry, verifiedIndex) => verifiedEntry.input.isConnected !== false && !verifiedEntry.input.disabled && verifiedEntry.input.checked === targetStates[verifiedIndex]);
}
function formatDayforceDate(value) {
  if (!value) return "";
  const dateText = String(value).split("-").length === 2 ? `${value}-01` : value;
  const parsedDate = dayjs(dateText);
  if (!parsedDate.isValid()) return "";
  const formattedDate = parsedDate.format("YYYY-MM-DD");
  const isoMatch = String(dateText).match(/^(\d{4}-\d{2}-\d{2})$/);
  return isoMatch && formattedDate !== isoMatch[1] ? "" : formattedDate;
}
function getSectionFieldAnswer(field, record) {
  let value = record[field.key] ?? record[field.alternateKey || ""];
  if (value == null) {
    for (const alternateKey of field.alternateKeys || []) if (record[alternateKey] != null) {
      value = record[alternateKey];
      break;
    }
  }
  if (field.type === FIELD_TYPE.DATE || field.key === "Start" || field.key === "End" || field.alternateKey === "Start" || field.alternateKey === "End") value = formatDayforceDate(value);
  return field.format ? field.format(value, record) : value;
}
export function getDayforceCheckboxState(answer) {
  if (Array.isArray(answer) && answer.length !== 1) return null;
  const firstAnswer = getFirstAnswer(answer);
  if (firstAnswer == null || firstAnswer === "") return null;
  if (typeof firstAnswer === "boolean") return firstAnswer;
  const normalized = String(firstAnswer).trim().toLowerCase();
  return normalized ? !!["true", "yes", "1", "current", "present"].includes(normalized) || !["false", "no", "0", "not current"].includes(normalized) && null : null;
}
async function setCheckboxChecked(checkbox, checked) {
  if (checkbox.checked !== checked) {
    if (checked) {
      await fillCheckbox(checkbox, true);
      return;
    }
    checkbox.focus();
    checkbox.dispatchEvent(new Event("focus", {
      bubbles: true,
      cancelable: false
    }));
    checkbox.click();
    checkbox.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: false
    }));
    checkbox.blur();
    checkbox.dispatchEvent(new Event("blur", {
      bubbles: true,
      cancelable: false
    }));
  }
}
async function fillSectionField(field, record, row) {
  const input = row.querySelector(field.selector);
  if (!input) return false;
  const answer = getSectionFieldAnswer(field, record);
  if (field.isCheckbox) {
    const checkedState = getDayforceCheckboxState(answer);
    return checkedState !== null && void (await setCheckboxChecked(input, checkedState));
  }
  if (!answer) {
    if (field.type === FIELD_TYPE.DROPDOWN) {
      const selectWrapper = input.closest(".ant-select");
      const clearButton = selectWrapper?.querySelector(".ant-select-clear");
      if (clearButton) {
        clearButton.click();
        await sleep(100);
        return;
      }
    }
    await fillDefaultInputField(input, "");
    return;
  }
  return field.type === FIELD_TYPE.DROPDOWN ? await fillDayforceDropdownField({
    label: field.key,
    type: FIELD_TYPE.DROPDOWN,
    required: false,
    $input: input
  }, answer) : await fillDefaultInputField(input, answer);
}
function isSectionFieldFilled(field, record, row) {
  const input = row.querySelector(field.selector);
  if (!input || row.isConnected === false || input.isConnected === false || input.disabled || field.type !== FIELD_TYPE.DROPDOWN && input.readOnly || input.matches?.(":disabled") || input.getAttribute?.("aria-disabled") === "true" || input.getAttribute?.("aria-invalid") === "true" || input.checkValidity?.() === false) return false;
  const answer = getSectionFieldAnswer(field, record);
  if (answer == null || String(answer).trim() === "") return false;
  if (field.isCheckbox) {
    const checkedState = getDayforceCheckboxState(answer);
    return checkedState !== null && input.checked === checkedState;
  }
  return field.type === FIELD_TYPE.DROPDOWN ? isDayforceDropdownMatched(getDayforceDropdownCurrentValue(input, field.key), String(answer), field.key) : input.value?.trim() === String(answer).trim();
}
function findConfirmButton() {
  const dialogs = Array.from(document.querySelectorAll(".ant-popconfirm, .ant-popover, .ant-modal-confirm, [role='dialog']"));
  for (const dialog of dialogs) {
    const confirmButton = Array.from(dialog.querySelectorAll("button")).find(button => /^(ok|yes|delete|confirm)$/i.test(button.textContent?.trim() || ""));
    if (confirmButton) return confirmButton;
  }
  return null;
}
function clickConfirmButton() {
  const confirmButton = findConfirmButton();
  return !!confirmButton && (confirmButton.click(), true);
}
function isDeleteButton(button) {
  const descriptor = [button.getAttribute("aria-label"), button.getAttribute("title"), button.getAttribute("test-id"), button.textContent, ...Array.from(button.querySelectorAll("[aria-label]")).map(labelledNode => labelledNode.getAttribute("aria-label"))].filter(Boolean).join(" ").toLowerCase();
  return descriptor.includes("delete");
}
function findRecordDeleteButton(record) {
  const form = record.matches("form") || !record.closest("form") ? record : record.closest("form");
  const deleteButton = form.querySelector(DELETE_RECORD_BUTTON_SELECTOR) ?? record.querySelector(DELETE_RECORD_BUTTON_SELECTOR);
  return deleteButton || Array.from(form.querySelectorAll("button")).concat(Array.from(record.querySelectorAll("button"))).find(isDeleteButton);
}
function findSectionDeleteButton(section) {
  const container = document.querySelector(section.containerSelector) ?? document;
  const deleteButton = container.querySelector(DELETE_RECORD_BUTTON_SELECTOR);
  return deleteButton || Array.from(container.querySelectorAll("button")).find(isDeleteButton);
}
async function waitForSummaryRecordRemoved(section, previousCount) {
  return await waitForCondition(() => getSectionSummaryRecords(section).length < previousCount, {
    timeout: 3000,
    interval: 150,
    observeTarget: document.body
  });
}
async function deleteSectionSummaryRecords(section) {
  const initialCount = getSectionSummaryRecords(section).length;
  for (let i = 0; i < initialCount; i += 1) {
    const summaryRecords = getSectionSummaryRecords(section);
    if (summaryRecords.length === 0) return;
    const deleteButton = findRecordDeleteButton(summaryRecords[0]) ?? findSectionDeleteButton(section);
    if (!deleteButton) {
      console.warn(`[Dayforce] ${section.label} summary record found without delete button`);
      return;
    }
    deleteButton.click();
    await waitForCondition(() => getSectionSummaryRecords(section).length < summaryRecords.length || !!findConfirmButton(), {
      timeout: 3000,
      interval: 100,
      observeTarget: document.body
    });
    clickConfirmButton();
    const isDeleted = await waitForSummaryRecordRemoved(section, summaryRecords.length);
    if (!isDeleted) {
      console.warn(`[Dayforce] Failed to delete ${section.label} summary record`);
      return;
    }
  }
  const remainingCount = getSectionSummaryRecords(section).length;
  if (remainingCount > 0) console.warn(`[Dayforce] Failed to delete all ${section.label} summary records, remaining: ${remainingCount}`);
}
async function trimSectionRows(section, expectedCount) {
  const targetCount = Math.max(expectedCount, 1);
  const cancelButtonSelector = CANCEL_BUTTON_SELECTORS[section.label];
  let rows = getDayforceSectionRows(section);
  if (!(rows.length <= targetCount) && cancelButtonSelector) {
    console.info("[Dayforce][CompositeSections] trimming parser rows", {
      label: section.label,
      currentCount: rows.length,
      targetCount
    });
    while (rows.length > targetCount) {
      checkpoint();
      const currentCount = rows.length;
      const lastRow = rows[rows.length - 1];
      const cancelButton = lastRow.querySelector(cancelButtonSelector);
      if (!cancelButton) {
        console.warn("[Dayforce][CompositeSections] parser row cannot be removed", {
          label: section.label,
          currentCount,
          targetCount,
          reason: "cancel-button-missing"
        });
        return;
      }
      cancelButton.click();
      const isRowRemoved = await waitForCondition(() => {
        const currentRows = getDayforceSectionRows(section);
        if (currentRows.length < currentCount) return true;
        const restoredRow = currentRows.find(candidateRow => candidateRow.id === lastRow.id);
        return !!(restoredRow && findRecordDeleteButton(restoredRow));
      }, {
        timeout: 3000,
        interval: 100,
        observeTarget: document.body
      });
      if (!isRowRemoved) {
        console.warn("[Dayforce][CompositeSections] parser row cannot be removed", {
          label: section.label,
          currentCount,
          targetCount,
          reason: "row-count-unchanged"
        });
        return;
      }
      if ((rows = getDayforceSectionRows(section)).length === currentCount) {
        const remainingRow = rows.find(row => row.id === lastRow.id);
        const deleteButton = remainingRow ? findRecordDeleteButton(remainingRow) : null;
        if (!deleteButton) {
          console.warn("[Dayforce][CompositeSections] restored parser row cannot be deleted", {
            label: section.label,
            currentCount,
            targetCount,
            reason: "delete-button-missing"
          });
          return;
        }
        deleteButton.click();
        await waitForCondition(() => getDayforceSectionRows(section).length < currentCount || !!findConfirmButton(), {
          timeout: 3000,
          interval: 100,
          observeTarget: document.body
        });
        clickConfirmButton();
        const isRowDeleted = await waitForCondition(() => getDayforceSectionRows(section).length < currentCount, {
          timeout: 3000,
          interval: 100,
          observeTarget: document.body
        });
        if (!isRowDeleted) {
          console.warn("[Dayforce][CompositeSections] restored parser row cannot be deleted", {
            label: section.label,
            currentCount,
            targetCount,
            reason: "row-count-unchanged"
          });
          return;
        }
      }
      rows = getDayforceSectionRows(section);
    }
    console.info("[Dayforce][CompositeSections] parser rows trimmed", {
      label: section.label,
      rowCount: rows.length,
      targetCount
    });
  }
}
async function ensureSectionRows(section, expectedCount) {
  const container = document.querySelector(section.containerSelector);
  if (!container) return;
  const rows = getDayforceSectionRows(section);
  const rowsToAdd = Math.max(expectedCount - rows.length, rows.length === 0 ? 1 : 0);
  const addButton = container.querySelector(section.addButtonSelector);
  console.info("[Dayforce][Diagnostics] ensure-rows " + JSON.stringify({
    section: section.label,
    expectedCount,
    currentRows: rows.length,
    rowsToAdd,
    hasAddButton: !!addButton
  }));
  for (let i = 0; i < rowsToAdd; i++) {
    checkpoint();
    addButton?.click();
    await cancellableDelay(200);
  }
}
export async function initializeDayforceCompositeSections(educationCount, workExperienceCount) {
  await deleteSectionSummaryRecords(DAYFORCE_SECTIONS.education);
  await deleteSectionSummaryRecords(DAYFORCE_SECTIONS.workExperience);
  await trimSectionRows(DAYFORCE_SECTIONS.education, educationCount);
  await trimSectionRows(DAYFORCE_SECTIONS.workExperience, workExperienceCount);
  await ensureSectionRows(DAYFORCE_SECTIONS.education, educationCount);
  await ensureSectionRows(DAYFORCE_SECTIONS.workExperience, workExperienceCount);
}
export async function fillConfiguredSection(section, records, onSectionResult) {
  let isAllFilled = true;
  await ensureSectionRows(section, records.length);
  const rows = getDayforceSectionRows(section);
  console.info("[Dayforce][Diagnostics] fill-rows " + JSON.stringify({
    section: section.label,
    recordCount: records.length,
    rowCount: rows.length
  }));
  const sectionKey = section.type === FIELD_TYPE.EDUCATION ? "education" : "employment";
  const reporter = onSectionResult ? createSectionResultReporter(sectionKey, onSectionResult) : undefined;
  reporter?.setLabel(section.label);
  const focusRules = reporter ? rows.map(sectionRow => ({
    type: section.type,
    label: section.label,
    $input: sectionRow,
    children: section.fields.map(sectionField => ({
      type: sectionField.type,
      label: sectionField.key,
      $input: sectionRow.querySelector(sectionField.selector)
    }))
  })) : [];
  if (reporter) setSectionResultFocusRules(sectionKey, focusRules);
  for (let index = 0; index < records.length; index++) {
    const row = rows[index];
    const record = records[index];
    const resultRow = record ? reporter?.ensureRow(index, record) : undefined;
    if (!row || !record) {
      isAllFilled = false;
      console.warn("[Dayforce][Diagnostics] row-skipped " + JSON.stringify({
        section: section.label,
        index,
        hasRow: !!row,
        hasRecord: !!record
      }));
      if (reporter && resultRow && record) {
        for (const missedField of section.fields) {
          const missedAnswer = getSectionFieldAnswer(missedField, record);
          reporter.updateField(resultRow, missedField.key, missedAnswer == null ? undefined : String(missedAnswer), "missed");
        }
        reporter.emit();
      }
      continue;
    }
    for (const [fieldIndex, field] of (reporter?.emit(), section.fields.entries())) {
      try {
        checkpoint();
        const fillResult = await fillSectionField(field, record, row);
        checkpoint();
        const input = row.querySelector(field.selector);
        const answer = getSectionFieldAnswer(field, record);
        const hasAnswer = answer != null && String(answer).trim() !== "";
        const hasValue = fillResult !== false && isSectionFieldFilled(field, record, row);
        if (input && hasAnswer && !hasValue) isAllFilled = false;
        if (reporter && resultRow) {
          focusRules[index].children[fieldIndex].$input = input;
          if (!input) continue;
          console.info("[Dayforce][Diagnostics] field-result " + JSON.stringify({
            section: section.label,
            index,
            field: field.key,
            hasAnswer,
            hasValue,
            rowConnected: row.isConnected
          }));
          reporter.updateField(resultRow, field.key, hasAnswer ? String(answer) : undefined, input && hasAnswer && hasValue ? "filled" : "missed");
          reporter.emit();
        }
      } catch (error) {
        if (reporter && resultRow) {
          reporter.updateField(resultRow, field.key, undefined, error instanceof SkippedError ? "skipped" : "missed");
          reporter.emit();
        }
        throw error;
      }
      await cancellableDelay(200);
    }
  }
  return isAllFilled;
}
