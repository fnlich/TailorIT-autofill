var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getDayforceResumeUploadDom", () => getDayforceResumeUploadDom),
  parcelHelpers.export(
    exports,
    "getDayforceCoverLetterUploadDom",
    () => getDayforceCoverLetterUploadDom
  ),
  parcelHelpers.export(
    exports,
    "getDayforceCoverLetterStatus",
    () => getDayforceCoverLetterStatus
  ),
  parcelHelpers.export(exports, "isResumeUploadComplete", () => isResumeUploadComplete),
  parcelHelpers.export(
    exports,
    "waitForDayforceCompositeSectionsToSettle",
    () => waitForDayforceCompositeSectionsToSettle
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(
    exports,
    "syncCoverLetterRequiredStatus",
    () => syncCoverLetterRequiredStatus
  ),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(
    exports,
    "hasDayforceConfiguredSectionSummary",
    () => hasDayforceConfiguredSectionSummary
  ),
  parcelHelpers.export(
    exports,
    "isDayforceConfiguredSectionFilled",
    () => isDayforceConfiguredSectionFilled
  ),
  parcelHelpers.export(exports, "fillDayforceTextField", () => fillDayforceTextField),
  parcelHelpers.export(exports, "fillDayforceDateField", () => fillDayforceDateField),
  parcelHelpers.export(exports, "fillDayforceDropdownField", () => fillDayforceDropdownField),
  parcelHelpers.export(exports, "fillDayforceSelectField", () => fillDayforceSelectField),
  parcelHelpers.export(exports, "fillDayforceCheckboxField", () => fillDayforceCheckboxField),
  parcelHelpers.export(exports, "getDayforceCheckboxState", () => getDayforceCheckboxState),
  parcelHelpers.export(
    exports,
    "initializeDayforceCompositeSections",
    () => initializeDayforceCompositeSections
  ),
  parcelHelpers.export(exports, "fillConfiguredSection", () => fillConfiguredSection);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _checkbox = require("~contents/crawler/utils/checkbox"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _enums = require("~core/enums"),
  _dom2 = require("~core/dom"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _answer2 = require("./answer"),
  _rules = require("./rules");
let RESUME_LABEL = "Resume/CV",
  COVER_LETTER_LABEL = "Cover Letter",
  SETTLE_MINIMUM_WAIT_MS = 800,
  SETTLE_QUIET_PERIOD_MS = 400,
  SETTLE_MAX_WAIT_MS = 5e3,
  SETTLE_POLL_INTERVAL_MS = 100;
function sleep(ms) {
  let setTimeoutFn = "undefined" != typeof window ? window.setTimeout : globalThis.setTimeout;
  return new Promise(resolve => setTimeoutFn(resolve, ms))
}
async function waitUntil(predicate, timeoutMs, intervalMs) {
  let deadline = Date.now() + timeoutMs;
  for (;;) {
    if ((0, _cancellation.checkpoint)(), predicate()) return true;
    let remainingMs = deadline - Date.now();
    if (remainingMs <= 0) return false;
    await (0, _cancellation.cancellableDelay)(Math.min(intervalMs, remainingMs))
  }
}
function getDayforceResumeUploadDom() {
  let section = document.querySelector('[test-id="resume-upload-section"]');
  return section
    ? {
      section: section,
      input: section.querySelector('input[type="file"][name="personal.resume"], input[type="file"]#jobPostingApplication_files_resume'),
      uploadItem: section.querySelector(".ant-upload-list-item"),
      uploadedName: section.querySelector(".ant-upload-list-item-name")
    }
    : { section: null, input: null, uploadItem: null, uploadedName: null }
}
function getDayforceCoverLetterUploadDom() {
  let section = document.querySelector('section[test-id="cover-letter-upload-section"]');
  return section
    ? {
      section: section,
      input: section.querySelector('input[type="file"]#jobPostingApplication_files_coverLetter'),
      uploadList: section.querySelector(".ant-upload-list.ant-upload-list-text"),
      uploadedName: section.querySelector(".ant-upload-list-item-name"),
      deleteButton: section.querySelector('button[title="Remove file"]')
    }
    : {
      section: null,
      input: null,
      uploadList: null,
      uploadedName: null,
      deleteButton: null
    }
}
function resolveCoverLetterRequiredStatus() {
  let{ section: section, input: input, uploadList: uploadList } = getDayforceCoverLetterUploadDom();
  if (!section || !input || !uploadList) return { status: "", source: "slot-missing" };
  let formItem = input.closest(".ant-form-item"),
    requiredCandidates = [section, formItem, input].filter(candidate => !!candidate),
    ariaRequiredValues = requiredCandidates.map(candidate => candidate.getAttribute("aria-required"));
  if (ariaRequiredValues.includes("true")) return { status: "required", source: "aria-required" };
  if (input.required || input.hasAttribute("required"))
    return { status: "required", source: "native-required" };
  let labelElement = formItem?.querySelector("label") ?? section.querySelector("label"),
    labelClassName = String(labelElement?.className || "").toLowerCase(),
    labelText = labelElement?.textContent || "";
  return labelClassName.includes("required") || /[*\uff0a]/.test(labelText)  // \uff0a = full-width *
    ? { status: "required", source: "label-required" }
    : ariaRequiredValues.includes("false")
      ? { status: "optional", source: "aria-required" }
      : { status: "optional", source: "slot-optional" }
}
function getDayforceCoverLetterStatus() {
  return resolveCoverLetterRequiredStatus().status
}
function isResumeUploadComplete() {
  let{ uploadItem: uploadItem, uploadedName: uploadedName } = getDayforceResumeUploadDom();
  return (0, _answer2.isDayforceUploadComplete)(uploadedName?.textContent, uploadItem?.className)
}
async function waitForResumeUploadComplete() {
  return await waitUntil(isResumeUploadComplete, 3e4, 500)
}
function getCompositeSectionsSnapshot() {
  let querySectionRows = sectionConfig => "undefined" != typeof document && "function" == typeof document.querySelectorAll
      ? Array.from(document.querySelectorAll(sectionConfig.rowSelector))
      : [],
    educationRows = querySectionRows(_rules.DAYFORCE_SECTIONS.education),
    workExperienceRows = querySectionRows(_rules.DAYFORCE_SECTIONS.workExperience),
    getRowSignature = row => [
      row.id || "",
      row.getAttribute?.("test-id") || "",
      ...Array.from(row.querySelectorAll("input, textarea, select"))
        .map(control => [
          control.tagName,
          control.id || "",
          control.getAttribute?.("name") || "",
          control.getAttribute?.("type") || "",
          "checked" in control ? String(control.checked) : "",
          control.value || ""
        ].join(":"))
    ].join("|");
  return {
    educationRowCount: educationRows.length,
    workExperienceRowCount: workExperienceRows.length,
    signature: [...educationRows, ...workExperienceRows].map(getRowSignature).join("\n")
  }
}
async function waitForDayforceCompositeSectionsToSettle({
  minimumWaitMs: minimumWaitMs = SETTLE_MINIMUM_WAIT_MS,
  quietPeriodMs: quietPeriodMs = SETTLE_QUIET_PERIOD_MS,
  maxWaitMs: maxWaitMs = SETTLE_MAX_WAIT_MS,
  pollIntervalMs: pollIntervalMs = SETTLE_POLL_INTERVAL_MS
} = {}) {
  let startTime = Date.now(),
    lastChangeTime = startTime,
    snapshot = getCompositeSectionsSnapshot(),
    sawChange = false;
  console.info("[Dayforce][ResumeParser] waiting for composite DOM settle", {
    educationRowCount: snapshot.educationRowCount,
    workExperienceRowCount: snapshot.workExperienceRowCount
  });
  let settled = await waitUntil(
    () => {
      let currentSnapshot = getCompositeSectionsSnapshot();
      currentSnapshot.signature !== snapshot.signature
        && (snapshot = currentSnapshot,
          lastChangeTime = Date.now(),
          sawChange = true);
      let now = Date.now();
      return now - startTime >= Math.max(0, minimumWaitMs) && now - lastChangeTime >= Math.max(0, quietPeriodMs)
    },
    Math.max(0, maxWaitMs),
    Math.max(1, pollIntervalMs)
  );
  return snapshot = getCompositeSectionsSnapshot(),
    console.info("[Dayforce][ResumeParser] composite DOM settle completed", {
      settled: settled,
      sawChange: sawChange,
      educationRowCount: snapshot.educationRowCount,
      workExperienceRowCount: snapshot.workExperienceRowCount
    }),
    settled
}
async function uploadResume(resumeInfo, disableUploadResume, registerField, markFilled, markMissed) {
  let{ section: section, input: input, uploadItem: uploadItem, uploadedName: uploadedName } = getDayforceResumeUploadDom();
  if (!section) return true;
  if (registerField({ label: RESUME_LABEL, required: true }),
    (0, _answer2.isDayforceUploadComplete)(uploadedName?.textContent, uploadItem?.className))
    return console.info("[Dayforce][Diagnostics] resume " + JSON.stringify({ branch: "already-uploaded" })),
      markFilled(RESUME_LABEL),
      true;
  if (disableUploadResume || !input?.files)
    return console.info("[Dayforce][Diagnostics] resume "
      + JSON.stringify({
        branch: "blocked",
        disableUploadResume: disableUploadResume,
        hasFileInput: !!input?.files
      })),
      markMissed(RESUME_LABEL),
      false;
  try {
    let dataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
    (0, _cancellation.checkpoint)(),
      input.files = dataTransfer.files,
      input.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
    let isUploaded = await waitForResumeUploadComplete();
    if (!isUploaded) return markMissed(RESUME_LABEL), false;
    let settled = await waitForDayforceCompositeSectionsToSettle();
    return console.info("[Dayforce][Diagnostics] resume " + JSON.stringify({ branch: "uploaded", settled: settled })),
      markFilled(RESUME_LABEL),
      true
  } catch (error) {
    if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
    return console.error("[Dayforce] Error uploading resume:", error),
      markMissed(RESUME_LABEL),
      false
  }
}
function syncCoverLetterRequiredStatus(registerField) {
  let{ status: status, source: source } = resolveCoverLetterRequiredStatus();
  return !!status
    && (console.info(
      "[Dayforce][CoverLetter] progress status resolved",
      { status: status, source: source }
    ),
      registerField({ label: COVER_LETTER_LABEL, required: "required" === status, type: "file" }),
      true)
}
function reportCoverLetterMissed(previousStatus, registerField, markMissed) {
  let{ status: status, source: source } = resolveCoverLetterRequiredStatus(),
    isRequired = "required" === status;
  return console.info(
    "[Dayforce][CoverLetter] missed status resolved",
    { required: isRequired, source: source }
  ),
    status && status !== previousStatus && registerField({ label: COVER_LETTER_LABEL, required: isRequired, type: "file" }),
    isRequired && markMissed(COVER_LETTER_LABEL),
    isRequired
}
async function waitForCoverLetterRemoved() {
  return await waitUntil(
    () => !getDayforceCoverLetterUploadDom().uploadedName?.textContent?.trim(),
    4e3,
    200
  )
}
async function waitForCoverLetterUploaded(fileName) {
  return await waitUntil(
    () => {
      let uploadedNameText = getDayforceCoverLetterUploadDom().uploadedName?.textContent?.trim();
      return !!uploadedNameText && uploadedNameText.includes(fileName)
    },
    4e3,
    200
  )
}
async function uploadCoverLetter(coverLetterInfo, registerField, markFilled, markMissed) {
  let{ status: status, source: source } = resolveCoverLetterRequiredStatus();
  if (!status) return;
  let isRequired = "required" === status,
    { uploadedName: uploadedName } = getDayforceCoverLetterUploadDom();
  console.info(
    "[Dayforce][CoverLetter] upload status resolved",
    { status: status, source: source }
  ),
    registerField({ label: COVER_LETTER_LABEL, required: isRequired, type: "file" });
  let coverLetterId = coverLetterInfo?.coverLetterId,
    coverLetterName = coverLetterInfo?.coverLetterName;
  if (!coverLetterId || !coverLetterName) {
    uploadedName?.textContent?.trim()
      ? markFilled(COVER_LETTER_LABEL)
      : reportCoverLetterMissed(status, registerField, markMissed);
    return
  }
  try {
    let{ deleteButton: deleteButton } = getDayforceCoverLetterUploadDom();
    if (uploadedName?.textContent?.trim() && deleteButton) {
      deleteButton.click();
      let isRemoved = await waitForCoverLetterRemoved();
      if (!isRemoved) {
        reportCoverLetterMissed(status, registerField, markMissed);
        return
      }
    }
    let input = getDayforceCoverLetterUploadDom().input;
    if (!input?.files) {
      console.error("[Dayforce] Cover letter file input not found"),
        reportCoverLetterMissed(status, registerField, markMissed);
      return
    }
    let dataTransfer = await (0, _answer.fetchCoverLetterPdfAsBlob)({
      ...coverLetterInfo,
      coverLetterId: coverLetterId,
      coverLetterName: coverLetterName
    });
    (0, _cancellation.checkpoint)(),
      input.files = dataTransfer.files,
      input.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
    let expectedFileName = `${coverLetterName}.pdf`,
      isUploaded = await waitForCoverLetterUploaded(expectedFileName);
    if (!isUploaded) {
      console.error("[Dayforce] Cover letter upload not confirmed:", expectedFileName),
        reportCoverLetterMissed(status, registerField, markMissed);
      return
    }
    markFilled(COVER_LETTER_LABEL)
  } catch (error) {
    if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
    console.error("[Dayforce] Error uploading cover letter:", error),
      reportCoverLetterMissed(status, registerField, markMissed)
  }
}
function getFirstAnswer(answer) {
  return Array.isArray(answer) ? answer[0] : answer
}
function getCurrentElement(element, label = "") {
  return element ? (0, _rules.getCurrentDayforceElement)(element, label) : null
}
let SUMMARY_RECORD_SELECTORS = {
    Education: 'form[test-id*="educationhistory-record" i]',
    Employment: 'form[test-id*="workhistory-record" i]'
  },
  DELETE_RECORD_BUTTON_SELECTOR = 'button[aria-label="Delete Record"], button[title="Delete Record"], button[test-id*="delete-button" i]',
  CANCEL_BUTTON_SELECTORS = {
    Education: '[test-id="educationHistory-cancel-button"]',
    Employment: '[test-id="workHistory-cancel-button"]'
  };
function isVisibleSummaryRecord(node) {
  let element = node;
  return !element.hidden
    && element.getAttribute?.("aria-hidden") !== "true"
    && /[a-z0-9]/i.test(element.textContent?.replace(/\s+/g, " ").trim() || "")
}
function hasDayforceConfiguredSectionSummary(section) {
  return getSectionSummaryRecords(section).length > 0
}
function getSectionSummaryRecords(section) {
  if ("undefined" == typeof document) return [];
  let recordSelector = SUMMARY_RECORD_SELECTORS[section.label];
  if (!recordSelector) return [];
  let container = document.querySelector(section.containerSelector),
    records = new Set;
  if (container) for (let containerRecord of Array.from(container.querySelectorAll(recordSelector)))
    records.add(containerRecord);
  if ("function" == typeof document.querySelectorAll)
    for (let documentRecord of Array.from(document.querySelectorAll(recordSelector)))
      records.add(documentRecord);
  let cancelButtonSelector = CANCEL_BUTTON_SELECTORS[section.label];
  return Array.from(records)
    .filter(record => isVisibleSummaryRecord(record)
      && (!cancelButtonSelector || "function" != typeof record.querySelector || !record.querySelector(cancelButtonSelector)))
}
function isDayforceConfiguredSectionFilled(section, records) {
  if (!records?.length) return hasDayforceConfiguredSectionSummary(section);
  let rows = (0, _rules.getDayforceSectionRows)(section);
  return records.every((record, index) => {
    let row = rows[index];
    if (!row || false === row.isConnected) return false;
    let presentFields = section.fields.filter(field => row.querySelector(field.selector)),
      answeredFields = presentFields.filter(presentField => {
        let fieldAnswer = getSectionFieldAnswer(presentField, record);
        return null != fieldAnswer && "" !== String(fieldAnswer).trim()
      });
    return answeredFields.length > 0
      && answeredFields.every(answeredField => {
        let expectedAnswer = getSectionFieldAnswer(answeredField, record);
        return null == expectedAnswer || "" === String(expectedAnswer).trim() || isSectionFieldFilled(answeredField, record, row)
      })
  })
}
function canInputAcceptValue(input, value) {
  if (!input || false === input.isConnected || input.disabled || input.readOnly || input.matches?.(":disabled")) return false;
  let probeInput = input.cloneNode(false);
  return probeInput.value = value,
    probeInput.value === value && probeInput.checkValidity()
}
async function fillDayforceTextField(rule, answer) {
  let firstAnswer = getFirstAnswer(answer);
  if (null == firstAnswer || "" === String(firstAnswer).trim()) return false;
  let text = String(firstAnswer ?? ""),
    maxAttempts = String(rule.label || "").includes("Phone Number") ? 3 : 1;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    let input = getCurrentElement(rule.$input, rule.label);
    if (!input || !canInputAcceptValue(input, text) || (input.focus(), !canInputAcceptValue(input, text))) break;
    await (0, _dom.fillInputTextField)(input, text),
      await sleep(250);
    let currentInput = getCurrentElement(rule.$input, rule.label);
    if (currentInput
      && canInputAcceptValue(currentInput, text)
      && currentInput.checkValidity()
      && currentInput.value === text
      && "true" !== currentInput.getAttribute("aria-invalid"))
      return true
  }
  return false
}
async function fillDayforceDateField(rule, answer) {
  let firstAnswer = getFirstAnswer(answer);
  if (!firstAnswer) return false;
  let dateText = formatDayforceDate(firstAnswer);
  if (!dateText) return false;
  let input = getCurrentElement(rule.$input, rule.label);
  if (!input || !canInputAcceptValue(input, dateText) || (input.focus(), !canInputAcceptValue(input, dateText))) return false;
  await (0, _dom.fillInputTextField)(input, dateText),
    await sleep(250);
  let currentInput = getCurrentElement(input, rule.label);
  return !!currentInput
    && false !== currentInput.isConnected
    && canInputAcceptValue(currentInput, dateText)
    && "true" !== currentInput.getAttribute("aria-invalid")
    && currentInput.validity?.valid !== false
    && currentInput.value === dateText
}
function isPhoneRelatedLabel(label = "") {
  return (0, _answer2.isDayforcePhoneCountryCodeLabel)(label) || label.includes("Phone Number")
}
function hasAnswerValue(value) {
  return null != value && "" !== String(value).trim()
}
function resolveDropdownAnswers(rule, answer) {
  let answers = (Array.isArray(answer) ? answer : [answer]).filter(hasAnswerValue);
  if (answers.length > 0) return answers;
  if (!isPhoneRelatedLabel(rule.label)) return [];
  let recordCountry = rule.recordCountry;
  return hasAnswerValue(recordCountry) ? [recordCountry] : []
}
async function fillDayforceDropdownField(rule, answer, recordCountry) {
  let input = getCurrentElement(rule.$input, rule.label);
  if (!input) return false;
  let answers = resolveDropdownAnswers({ ...rule, recordCountry: recordCountry }, answer);
  if (!(0, _answer2.isDayforcePhoneCountryCodeLabel)(rule.label) && Array.isArray(answer) && answer.length > 1) return false;
  if ("Country" === rule.label) {
    let prefilledValue = (0, _rules.getDayforceDropdownCurrentValue)(input, rule.label),
      matchesAnswer = answers.some(prefillCandidate => (0, _answer2.isDayforceDropdownMatched)(
        prefilledValue,
        String(prefillCandidate),
        rule.label,
        recordCountry
      )),
      isCommitted = !!prefilledValue && (0 === answers.length || matchesAnswer);
    if (console.debug("[Dayforce][Country] prefill-readback", {
      hasCommittedValue: !!prefilledValue,
      answerCount: answers.length,
      matchesAnswer: matchesAnswer,
      committed: isCommitted
    }),
      isCommitted)
      return true
  }
  if (!(0, _answer2.isDayforcePhoneCountryCodeLabel)(rule.label) && Array.isArray(answer) && 1 !== answer.length
    || 0 === answers.length)
    return false;
  input.dispatchEvent(new FocusEvent("focus", { bubbles: true, cancelable: true, view: window })),
    input.focus(),
    input.dispatchEvent(new Event("click", { bubbles: true, cancelable: true })),
    await sleep(200),
    (0, _dom.triggerEvents)(input, ["mousedown"]),
    await sleep(200);
  let getOptionElements = () => {
    let listElement = input.id ? document.querySelector(`#${CSS.escape(input.id)}_list`) : null;
    return Array.from(listElement?.children || [])
  };
  await (0, _observer.waitForCondition)(
    () => getOptionElements().length > 0,
    { timeout: 1200, interval: 100, observeTarget: document.body }
  );
  let optionElements = getOptionElements();
  if ((0, _answer2.isDayforcePhoneCountryCodeLabel)(rule.label)) {
    let countryOption = null;
    for (let[answerIndex, countryAnswer]of answers.entries())
      if (countryOption = (0, _phoneCountryCode.findPhoneCountryOptionElement)(
        countryAnswer,
        optionElements,
        { debugLabel: answerIndex === answers.length - 1 ? rule.label : undefined }
      ))
        break;
    return countryOption && ((0, _dom.triggerEvents)(countryOption, ["click"]),
      await sleep(200)),
      input.blur(),
      !!countryOption
  }
  for (let optionElement of optionElements) {
    let optionText = (0, _answer2.normalizeDayforceDropdownOptionText)(optionElement.textContent);
    if (rule.label.includes("Phone Number")) {
      let bracketParts = optionText.split("[");
      optionText = bracketParts[bracketParts.length - 1].trim()
    }
    if (answers.some(optionCandidate => (0, _answer2.isDayforceDropdownMatched)(
      optionText,
      String(optionCandidate),
      rule.label,
      recordCountry
    ))) {
      if ((0, _dom.triggerEvents)(optionElement, ["click"]),
        await sleep(200),
        input.blur(),
        "Country" === rule.label) {
        let committedValue = (0, _rules.getDayforceDropdownCurrentValue)(input, rule.label),
          isSelectionCommitted = answers.some(committedCandidate => (0, _answer2.isDayforceDropdownMatched)(
            committedValue,
            String(committedCandidate),
            rule.label,
            recordCountry
          ));
        return console.debug(
          "[Dayforce][Country] selection-readback",
          { optionCount: optionElements.length, committed: isSelectionCommitted }
        ),
          isSelectionCommitted
      }
      let currentInput = getCurrentElement(input, rule.label),
        selectedValue = currentInput ? (0, _rules.getDayforceDropdownCurrentValue)(currentInput, rule.label) : "";
      return answers.some(selectedCandidate => (0, _answer2.isDayforceDropdownMatched)(
        selectedValue,
        String(selectedCandidate),
        rule.label,
        recordCountry
      ))
    }
  }
  return input.blur(), false
}
async function fillDayforceSelectField(rule, answer) {
  let select = rule.$input;
  if (!select || select.multiple || Array.isArray(answer) && 1 !== answer.length) return false;
  let isSelectEnabled = () => select.isConnected && !select.disabled && !select.matches(":disabled"),
    firstAnswer = getFirstAnswer(answer);
  if (!isSelectEnabled() || "string" != typeof firstAnswer && "number" != typeof firstAnswer) return false;
  let normalizedAnswer = String(firstAnswer).trim().toLowerCase();
  if (!normalizedAnswer) return false;
  let matchingOptions = Array.from(select.options)
    .filter(option => option.textContent?.trim().toLowerCase() === normalizedAnswer
      || option.value.trim().toLowerCase() === normalizedAnswer);
  if (1 !== matchingOptions.length) return false;
  let targetOption = matchingOptions[0],
    isOptionEnabled = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled;
  return !!isOptionEnabled()
    && (select.selectedIndex = targetOption.index,
      select.dispatchEvent(new Event("input", { bubbles: true })),
      select.dispatchEvent(new Event("change", { bubbles: true })),
      await sleep(100),
      isSelectEnabled()
        && isOptionEnabled()
        && 1 === select.selectedOptions.length
        && select.selectedOptions[0] === targetOption
        && select.checkValidity())
}
async function fillDayforceCheckboxField(rule, answer) {
  let normalizedAnswers = (Array.isArray(answer) ? answer : [answer]).map(rawAnswer => String(rawAnswer ?? "").toLowerCase().trim());
  if (0 === normalizedAnswers.length || normalizedAnswers.some(emptyCandidate => !emptyCandidate)) return false;
  let checkboxes = Array.from(rule.$checkboxs || []);
  if (!checkboxes.length || checkboxes.some(checkbox => false === checkbox.isConnected || checkbox.disabled)) return false;
  let checkboxEntries = checkboxes.map(checkboxInput => {
    let labelElement = "agreeCheckbox" === checkboxInput.id
      ? document.querySelector(`#${checkboxInput.id}Label`)
      : checkboxInput.closest("label[class*='ant-']");
    return {
      input: checkboxInput,
      text: labelElement?.innerText?.toLowerCase().trim() || ""
    }
  });
  if (1 === checkboxEntries.length && !checkboxEntries[0].text) {
    let checkedState = getDayforceCheckboxState(answer);
    if (null == checkedState) return false;
    let singleCheckbox = checkboxEntries[0].input;
    return (!singleCheckbox.disabled || singleCheckbox.checked === checkedState)
      && (await setCheckboxChecked(singleCheckbox, checkedState),
        await sleep(100),
        false !== singleCheckbox.isConnected && !singleCheckbox.disabled && singleCheckbox.checked === checkedState)
  }
  let isEntryMatched = (entry, answerText) => entry.text === answerText
    || "true" === answerText && "yes" === entry.text
    || "false" === answerText && "no" === entry.text
    || "agreeCheckbox" === entry.input.id && "true" === answerText;
  if (normalizedAnswers.some(requestedAnswer => !checkboxEntries.some(candidateEntry => isEntryMatched(candidateEntry, requestedAnswer)))) return false;
  let targetStates = checkboxEntries.map(targetEntry => normalizedAnswers.some(targetAnswer => isEntryMatched(targetEntry, targetAnswer)));
  if (checkboxEntries.some((lockedEntry, lockedIndex) => lockedEntry.input.disabled && lockedEntry.input.checked !== targetStates[lockedIndex])) return false;
  for (let i = 0; i < checkboxEntries.length; i++)
    await setCheckboxChecked(checkboxEntries[i].input, targetStates[i]);
  return await sleep(100),
    checkboxEntries.every((verifiedEntry, verifiedIndex) => false !== verifiedEntry.input.isConnected
      && !verifiedEntry.input.disabled
      && verifiedEntry.input.checked === targetStates[verifiedIndex])
}
function formatDayforceDate(value) {
  if (!value) return "";
  let dateText = 2 === String(value).split("-").length ? `${value}-01` : value,
    parsedDate = (0, _dayjsDefault.default)(dateText);
  if (!parsedDate.isValid()) return "";
  let formattedDate = parsedDate.format("YYYY-MM-DD"),
    isoMatch = String(dateText).match(/^(\d{4}-\d{2}-\d{2})$/);
  return isoMatch && formattedDate !== isoMatch[1] ? "" : formattedDate
}
function getSectionFieldAnswer(field, record) {
  let value = record[field.key] ?? record[field.alternateKey || ""];
  if (null == value) {
    for (let alternateKey of field.alternateKeys || [])
      if (null != record[alternateKey]) {
        value = record[alternateKey];
        break
      }
  }
  return (field.type === _enums.FIELD_TYPE.DATE
      || "Start" === field.key
      || "End" === field.key
      || "Start" === field.alternateKey
      || "End" === field.alternateKey)
    && (value = formatDayforceDate(value)),
    field.format ? field.format(value, record) : value
}
function getDayforceCheckboxState(answer) {
  if (Array.isArray(answer) && 1 !== answer.length) return null;
  let firstAnswer = getFirstAnswer(answer);
  if (null == firstAnswer || "" === firstAnswer) return null;
  if ("boolean" == typeof firstAnswer) return firstAnswer;
  let normalized = String(firstAnswer).trim().toLowerCase();
  return normalized
    ? !!["true", "yes", "1", "current", "present"].includes(normalized)
      || !["false", "no", "0", "not current"].includes(normalized) && null
    : null
}
async function setCheckboxChecked(checkbox, checked) {
  if (checkbox.checked !== checked) {
    if (checked) {
      await (0, _checkbox.fillCheckbox)(checkbox, true);
      return
    }
    checkbox.focus(),
      checkbox.dispatchEvent(new Event("focus", { bubbles: true, cancelable: false })),
      checkbox.click(),
      checkbox.dispatchEvent(new Event("change", { bubbles: true, cancelable: false })),
      checkbox.blur(),
      checkbox.dispatchEvent(new Event("blur", { bubbles: true, cancelable: false }))
  }
}
async function fillSectionField(field, record, row) {
  let input = row.querySelector(field.selector);
  if (!input) return false;
  let answer = getSectionFieldAnswer(field, record);
  if (field.isCheckbox) {
    let checkedState = getDayforceCheckboxState(answer);
    return null !== checkedState && void await setCheckboxChecked(input, checkedState)
  }
  if (!answer) {
    if (field.type === _enums.FIELD_TYPE.DROPDOWN) {
      let selectWrapper = input.closest(".ant-select"),
        clearButton = selectWrapper?.querySelector(".ant-select-clear");
      if (clearButton) {
        clearButton.click(), await sleep(100);
        return
      }
    }
    await (0, _input.fillDefaultInputField)(input, "");
    return
  }
  return field.type === _enums.FIELD_TYPE.DROPDOWN
    ? await fillDayforceDropdownField(
      {
        label: field.key,
        type: _enums.FIELD_TYPE.DROPDOWN,
        required: false,
        $input: input
      },
      answer
    )
    : await (0, _input.fillDefaultInputField)(input, answer)
}
function isSectionFieldFilled(field, record, row) {
  let input = row.querySelector(field.selector);
  if (!input
    || false === row.isConnected
    || false === input.isConnected
    || input.disabled
    || field.type !== _enums.FIELD_TYPE.DROPDOWN && input.readOnly
    || input.matches?.(":disabled")
    || input.getAttribute?.("aria-disabled") === "true"
    || input.getAttribute?.("aria-invalid") === "true"
    || input.checkValidity?.() === false)
    return false;
  let answer = getSectionFieldAnswer(field, record);
  if (null == answer || "" === String(answer).trim()) return false;
  if (field.isCheckbox) {
    let checkedState = getDayforceCheckboxState(answer);
    return null !== checkedState && input.checked === checkedState
  }
  return field.type === _enums.FIELD_TYPE.DROPDOWN
    ? (0, _answer2.isDayforceDropdownMatched)(
      (0, _rules.getDayforceDropdownCurrentValue)(input, field.key),
      String(answer),
      field.key
    )
    : input.value?.trim() === String(answer).trim()
}
function findConfirmButton() {
  let dialogs = Array.from(document.querySelectorAll(".ant-popconfirm, .ant-popover, .ant-modal-confirm, [role='dialog']"));
  for (let dialog of dialogs) {
    let confirmButton = Array.from(dialog.querySelectorAll("button"))
      .find(button => /^(ok|yes|delete|confirm)$/i.test(button.textContent?.trim() || ""));
    if (confirmButton) return confirmButton
  }
  return null
}
function clickConfirmButton() {
  let confirmButton = findConfirmButton();
  return !!confirmButton && (confirmButton.click(), true)
}
function isDeleteButton(button) {
  let descriptor = [
      button.getAttribute("aria-label"),
      button.getAttribute("title"),
      button.getAttribute("test-id"),
      button.textContent,
      ...Array.from(button.querySelectorAll("[aria-label]"))
        .map(labelledNode => labelledNode.getAttribute("aria-label"))
    ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return descriptor.includes("delete")
}
function findRecordDeleteButton(record) {
  let form = record.matches("form") || !record.closest("form") ? record : record.closest("form"),
    deleteButton = form.querySelector(DELETE_RECORD_BUTTON_SELECTOR) ?? record.querySelector(DELETE_RECORD_BUTTON_SELECTOR);
  return deleteButton
    || Array
      .from(form.querySelectorAll("button"))
      .concat(Array.from(record.querySelectorAll("button")))
      .find(isDeleteButton)
}
function findSectionDeleteButton(section) {
  let container = document.querySelector(section.containerSelector) ?? document,
    deleteButton = container.querySelector(DELETE_RECORD_BUTTON_SELECTOR);
  return deleteButton || Array.from(container.querySelectorAll("button")).find(isDeleteButton)
}
async function waitForSummaryRecordRemoved(section, previousCount) {
  return await (0, _observer.waitForCondition)(
    () => getSectionSummaryRecords(section).length < previousCount,
    { timeout: 3e3, interval: 150, observeTarget: document.body }
  )
}
async function deleteSectionSummaryRecords(section) {
  let initialCount = getSectionSummaryRecords(section).length;
  for (let i = 0; i < initialCount; i += 1) {
    let summaryRecords = getSectionSummaryRecords(section);
    if (0 === summaryRecords.length) return;
    let deleteButton = findRecordDeleteButton(summaryRecords[0]) ?? findSectionDeleteButton(section);
    if (!deleteButton) {
      console.warn(`[Dayforce] ${section.label} summary record found without delete button`);
      return
    }
    deleteButton.click(),
      await (0, _observer.waitForCondition)(
        () => getSectionSummaryRecords(section).length < summaryRecords.length || !!findConfirmButton(),
        { timeout: 3e3, interval: 100, observeTarget: document.body }
      ),
      clickConfirmButton();
    let isDeleted = await waitForSummaryRecordRemoved(section, summaryRecords.length);
    if (!isDeleted) {
      console.warn(`[Dayforce] Failed to delete ${section.label} summary record`);
      return
    }
  }
  let remainingCount = getSectionSummaryRecords(section).length;
  remainingCount > 0
    && console.warn(`[Dayforce] Failed to delete all ${section.label} summary records, remaining: ${remainingCount}`)
}
async function trimSectionRows(section, expectedCount) {
  let targetCount = Math.max(expectedCount, 1),
    cancelButtonSelector = CANCEL_BUTTON_SELECTORS[section.label],
    rows = (0, _rules.getDayforceSectionRows)(section);
  if (!(rows.length <= targetCount) && cancelButtonSelector) {
    for (console.info(
      "[Dayforce][CompositeSections] trimming parser rows",
      { label: section.label, currentCount: rows.length, targetCount: targetCount }
    ); rows.length > targetCount;) {
      (0, _cancellation.checkpoint)();
      let currentCount = rows.length,
        lastRow = rows[rows.length - 1],
        cancelButton = lastRow.querySelector(cancelButtonSelector);
      if (!cancelButton) {
        console.warn("[Dayforce][CompositeSections] parser row cannot be removed", {
          label: section.label,
          currentCount: currentCount,
          targetCount: targetCount,
          reason: "cancel-button-missing"
        });
        return
      }
      cancelButton.click();
      let isRowRemoved = await (0, _observer.waitForCondition)(
        () => {
          let currentRows = (0, _rules.getDayforceSectionRows)(section);
          if (currentRows.length < currentCount) return true;
          let restoredRow = currentRows.find(candidateRow => candidateRow.id === lastRow.id);
          return !!(restoredRow && findRecordDeleteButton(restoredRow))
        },
        { timeout: 3e3, interval: 100, observeTarget: document.body }
      );
      if (!isRowRemoved) {
        console.warn("[Dayforce][CompositeSections] parser row cannot be removed", {
          label: section.label,
          currentCount: currentCount,
          targetCount: targetCount,
          reason: "row-count-unchanged"
        });
        return
      }
      if ((rows = (0, _rules.getDayforceSectionRows)(section)).length === currentCount) {
        let remainingRow = rows.find(row => row.id === lastRow.id),
          deleteButton = remainingRow ? findRecordDeleteButton(remainingRow) : null;
        if (!deleteButton) {
          console.warn("[Dayforce][CompositeSections] restored parser row cannot be deleted", {
            label: section.label,
            currentCount: currentCount,
            targetCount: targetCount,
            reason: "delete-button-missing"
          });
          return
        }
        deleteButton.click(),
          await (0, _observer.waitForCondition)(
            () => (0, _rules.getDayforceSectionRows)(section).length < currentCount || !!findConfirmButton(),
            { timeout: 3e3, interval: 100, observeTarget: document.body }
          ),
          clickConfirmButton();
        let isRowDeleted = await (0, _observer.waitForCondition)(
          () => (0, _rules.getDayforceSectionRows)(section).length < currentCount,
          { timeout: 3e3, interval: 100, observeTarget: document.body }
        );
        if (!isRowDeleted) {
          console.warn("[Dayforce][CompositeSections] restored parser row cannot be deleted", {
            label: section.label,
            currentCount: currentCount,
            targetCount: targetCount,
            reason: "row-count-unchanged"
          });
          return
        }
      }
      rows = (0, _rules.getDayforceSectionRows)(section)
    }
    console.info(
      "[Dayforce][CompositeSections] parser rows trimmed",
      { label: section.label, rowCount: rows.length, targetCount: targetCount }
    )
  }
}
async function ensureSectionRows(section, expectedCount) {
  let container = document.querySelector(section.containerSelector);
  if (!container) return;
  let rows = (0, _rules.getDayforceSectionRows)(section),
    rowsToAdd = Math.max(expectedCount - rows.length, 0 === rows.length ? 1 : 0),
    addButton = container.querySelector(section.addButtonSelector);
  console.info("[Dayforce][Diagnostics] ensure-rows "
    + JSON.stringify({
      section: section.label,
      expectedCount: expectedCount,
      currentRows: rows.length,
      rowsToAdd: rowsToAdd,
      hasAddButton: !!addButton
    }));
  for (let i = 0; i < rowsToAdd; i++)
    (0, _cancellation.checkpoint)(),
      addButton?.click(),
      await (0, _cancellation.cancellableDelay)(200)
}
async function initializeDayforceCompositeSections(educationCount, workExperienceCount) {
  await deleteSectionSummaryRecords(_rules.DAYFORCE_SECTIONS.education),
    await deleteSectionSummaryRecords(_rules.DAYFORCE_SECTIONS.workExperience),
    await trimSectionRows(_rules.DAYFORCE_SECTIONS.education, educationCount),
    await trimSectionRows(_rules.DAYFORCE_SECTIONS.workExperience, workExperienceCount),
    await ensureSectionRows(_rules.DAYFORCE_SECTIONS.education, educationCount),
    await ensureSectionRows(_rules.DAYFORCE_SECTIONS.workExperience, workExperienceCount)
}
async function fillConfiguredSection(section, records, onSectionResult) {
  let isAllFilled = true;
  await ensureSectionRows(section, records.length);
  let rows = (0, _rules.getDayforceSectionRows)(section);
  console.info("[Dayforce][Diagnostics] fill-rows "
    + JSON.stringify({ section: section.label, recordCount: records.length, rowCount: rows.length }));
  let sectionKey = section.type === _enums.FIELD_TYPE.EDUCATION ? "education" : "employment",
    reporter = onSectionResult ? (0, _answer.createSectionResultReporter)(sectionKey, onSectionResult) : undefined;
  reporter?.setLabel(section.label);
  let focusRules = reporter
    ? rows.map(sectionRow => ({
      type: section.type,
      label: section.label,
      $input: sectionRow,
      children: section.fields.map(sectionField => ({
        type: sectionField.type,
        label: sectionField.key,
        $input: sectionRow.querySelector(sectionField.selector)
      }))
    }))
    : [];
  reporter && (0, _dom2.setSectionResultFocusRules)(sectionKey, focusRules);
  for (let index = 0; index < records.length; index++) {
    let row = rows[index],
      record = records[index],
      resultRow = record ? reporter?.ensureRow(index, record) : undefined;
    if (!row || !record) {
      if (isAllFilled = false,
        console.warn("[Dayforce][Diagnostics] row-skipped "
          + JSON.stringify({ section: section.label, index: index, hasRow: !!row, hasRecord: !!record })),
        reporter && resultRow && record) {
        for (let missedField of section.fields) {
          let missedAnswer = getSectionFieldAnswer(missedField, record);
          reporter.updateField(
            resultRow,
            missedField.key,
            null == missedAnswer ? undefined : String(missedAnswer),
            "missed"
          )
        }
        reporter.emit()
      }
      continue
    }
    for (let[fieldIndex, field]of (reporter?.emit(), section.fields.entries())) {
      try {
        (0, _cancellation.checkpoint)();
        let fillResult = await fillSectionField(field, record, row);
        (0, _cancellation.checkpoint)();
        let input = row.querySelector(field.selector),
          answer = getSectionFieldAnswer(field, record),
          hasAnswer = null != answer && "" !== String(answer).trim(),
          hasValue = false !== fillResult && isSectionFieldFilled(field, record, row);
        if (input && hasAnswer && !hasValue && (isAllFilled = false),
          reporter && resultRow) {
          if (focusRules[index].children[fieldIndex].$input = input, !input) continue;
          console.info("[Dayforce][Diagnostics] field-result "
            + JSON.stringify({
              section: section.label,
              index: index,
              field: field.key,
              hasAnswer: hasAnswer,
              hasValue: hasValue,
              rowConnected: row.isConnected
            })),
            reporter.updateField(
              resultRow,
              field.key,
              hasAnswer ? String(answer) : undefined,
              input && hasAnswer && hasValue ? "filled" : "missed"
            ),
            reporter.emit()
        }
      } catch (error) {
        throw reporter
          && resultRow
          && (reporter.updateField(
            resultRow,
            field.key,
            undefined,
            error instanceof _cancellation.SkippedError ? "skipped" : "missed"
          ),
            reporter.emit()),
          error
      }
      await (0, _cancellation.cancellableDelay)(200)
    }
  }
  return isAllFilled
}
