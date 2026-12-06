var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "recordPhenomDateDebug", () => recordPhenomDateDebug),
  parcelHelpers.export(
    exports,
    "getPhenomCoverLetterUploadPayload",
    () => getPhenomCoverLetterUploadPayload
  ),
  parcelHelpers.export(
    exports,
    "shouldSuppressPhenomUploadAlertMessage",
    () => shouldSuppressPhenomUploadAlertMessage
  ),
  parcelHelpers.export(
    exports,
    "installPhenomUploadAlertSuppressor",
    () => installPhenomUploadAlertSuppressor
  ),
  parcelHelpers.export(
    exports,
    "suppressPhenomUploadSuccessAlert",
    () => suppressPhenomUploadSuccessAlert
  ),
  parcelHelpers.export(
    exports,
    "hasPhenomAnswerForSnapshotField",
    () => hasPhenomAnswerForSnapshotField
  ),
  parcelHelpers.export(
    exports,
    "isPhenomBlockingLoaderVisible",
    () => isPhenomBlockingLoaderVisible
  ),
  parcelHelpers.export(exports, "waitForPhenomLoaderIdle", () => waitForPhenomLoaderIdle),
  parcelHelpers.export(
    exports,
    "captureCiscoPhenomResumeParserBaseline",
    () => captureCiscoPhenomResumeParserBaseline
  ),
  parcelHelpers.export(
    exports,
    "waitForCiscoPhenomResumeParserToSettle",
    () => waitForCiscoPhenomResumeParserToSettle
  ),
  parcelHelpers.export(
    exports,
    "fillPhoneCountryCodeSelectsFromRecord",
    () => fillPhoneCountryCodeSelectsFromRecord
  ),
  parcelHelpers.export(exports, "findBestNativeSelectOption", () => findBestNativeSelectOption),
  parcelHelpers.export(
    exports,
    "fillRequiredConsentCheckboxes",
    () => fillRequiredConsentCheckboxes
  ),
  parcelHelpers.export(exports, "waitForResumeFileInput", () => waitForResumeFileInput),
  parcelHelpers.export(
    exports,
    "getCoverLetterFileInputSync",
    () => getCoverLetterFileInputSync
  ),
  parcelHelpers.export(
    exports,
    "hasCoverLetterFieldPresence",
    () => hasCoverLetterFieldPresence
  ),
  parcelHelpers.export(exports, "getCoverLetterFieldStatus", () => getCoverLetterFieldStatus),
  parcelHelpers.export(exports, "hasResumeFieldPresence", () => hasResumeFieldPresence),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "fillPhenomRegularTextField", () => fillPhenomRegularTextField),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(
    exports,
    "capturePhenomSchoolCandidates",
    () => capturePhenomSchoolCandidates
  ),
  parcelHelpers.export(exports, "typePhenomSchoolProbe", () => typePhenomSchoolProbe),
  parcelHelpers.export(exports, "clearPhenomSchoolProbe", () => clearPhenomSchoolProbe),
  parcelHelpers.export(
    exports,
    "fillResolvedPhenomSchoolField",
    () => fillResolvedPhenomSchoolField
  ),
  parcelHelpers.export(exports, "fillSearchField", () => fillSearchField),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "getContinueButton", () => getContinueButton),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "countCompositeSections", () => countCompositeSections),
  parcelHelpers.export(
    exports,
    "ensureInitialCompositeSection",
    () => ensureInitialCompositeSection
  ),
  parcelHelpers.export(exports, "addCompositeSection", () => addCompositeSection),
  parcelHelpers.export(exports, "processCompositeBlocks", () => processCompositeBlocks);
var _choiceMatch = require("~contents/methods/choice-match"),
  _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _customParseFormat = require("dayjs/plugin/customParseFormat"),
  _customParseFormatDefault = parcelHelpers.interopDefault(_customParseFormat),
  _messaging = require("@plasmohq/messaging"),
  _select = require("~contents/crawler/utils/select"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _dom2 = require("~core/dom"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _attachmentField = require("./attachment-field"),
  _answer2 = require("./answer"),
  _rules = require("./rules");
(0, _dayjsDefault.default).extend(_customParseFormatDefault.default);
let UPLOAD_ALERT_PATCH_MARKER_ATTR = "data-tailorit-phenom-upload-alert-patch",
  UPLOAD_ALERT_SUPPRESSOR_STATE_KEY = "__ti_phenom_upload_alert_suppressor",
  UPLOAD_SUCCESS_ALERT_PATTERN = /(?:(?:resume|file)\s+(?:has\s+been\s+)?(?:uploaded|attached)\s+successfully|uploaded\s+(?:your\s+)?(?:resume|file)\s+successfully|(?:resume|file)\s+has\s+been\s+successfully\s+attached)/i,
  COVER_LETTER_FILE_PREFIX = "Cover_Letter",
  CISCO_PARSER_START_TIMEOUT_MS = 12e3,
  CISCO_PARSER_SETTLE_TIMEOUT_MS = 3e4,
  CISCO_PARSER_QUIET_MS = 800,
  CISCO_PARSER_POLL_INTERVAL_MS = 100,
  EMPLOYMENT_DESCRIPTION_WAIT_MS = 1e3,
  EMPLOYMENT_DESCRIPTION_PROBE_MS = 200;
function recordPhenomDateDebug(step, details) {
  console.info(`[phenom][date-debug] ${step} ${JSON.stringify(details)}`)
}
function getPhenomCoverLetterUploadPayload(payload) {
  return {
    ...payload,
    coverLetterName: buildCoverLetterFileName(payload.coverLetterName)
  }
}
function sanitizeFileBaseName(fileName) {
  return fileName.replace(/\.[^/.]+$/, "").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim()
}
function buildCoverLetterFileName(coverLetterName) {
  let baseName = sanitizeFileBaseName(coverLetterName),
    prefixedNameMatch = baseName.match(/^Cover_Letter_([^_]+)/i),
    existingSuffix = sanitizeFileBaseName(prefixedNameMatch?.[1] || "");
  if (existingSuffix) return`${COVER_LETTER_FILE_PREFIX}_${existingSuffix}`;
  let shortName = baseName
    .replace(/\bcover\s+letter\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(/\s+/)
    .slice(
      0,
      2
    )
    .join(" ");
  return shortName ? `${COVER_LETTER_FILE_PREFIX}_${shortName}` : COVER_LETTER_FILE_PREFIX
}
function shouldSuppressPhenomUploadAlertMessage(message) {
  return UPLOAD_SUCCESS_ALERT_PATTERN.test(String(message ?? ""))
}
async function installPhenomUploadAlertSuppressor() {
  if (document.documentElement?.getAttribute(UPLOAD_ALERT_PATCH_MARKER_ATTR) === "true") return true;
  let response = await (0, _messaging.sendToBackground)({
    name: "installMainWorldAlertSuppressor",
    body: {
      markerAttr: UPLOAD_ALERT_PATCH_MARKER_ATTR,
      patternFlags: UPLOAD_SUCCESS_ALERT_PATTERN.flags,
      patternSource: UPLOAD_SUCCESS_ALERT_PATTERN.source,
      stateKey: UPLOAD_ALERT_SUPPRESSOR_STATE_KEY
    }
  });
  return response?.success === true
}
async function suppressPhenomUploadSuccessAlert() {
  let isInstalled = await installPhenomUploadAlertSuppressor();
  return isInstalled || console.warn("[phenom] upload alert suppressor is not installed"),
    isInstalled
}
function dispatchValueEvents(element) {
  element.dispatchEvent(new Event("input", { bubbles: true })),
    element.dispatchEvent(new Event("change", { bubbles: true })),
    element.dispatchEvent(new Event("blur", { bubbles: true }))
}
function blurElement(element) {
  element?.blur()
}
function dispatchBubblingEvent(element, eventType) {
  element.dispatchEvent(new Event(eventType, { bubbles: true, cancelable: true, composed: true }))
}
function dispatchMouseEvent(element, eventType) {
  element.dispatchEvent(new MouseEvent(eventType, { bubbles: true, cancelable: true, view: window }))
}
function simulateClick(element) {
  dispatchMouseEvent(element, "mousedown"),
    dispatchMouseEvent(element, "mouseup"),
    dispatchMouseEvent(element, "click")
}
function setNativeInputValue(input, value) {
  let prototype = Object.getPrototypeOf(input),
    valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  valueDescriptor?.set?.call(input, value),
    valueDescriptor?.set || (input.value = value)
}
function setNativeSelectValue(select, value) {
  let valueDescriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")
    || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(select), "value");
  valueDescriptor?.set?.call(select, value),
    valueDescriptor?.set || (select.value = value)
}
function normalizeText(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase()
}
function compactText(text) {
  return normalizeText(text).replace(/[^a-z0-9]/g, "")
}
function digitsOnly(text) {
  return String(text ?? "").replace(/\D/g, "")
}
function isValueMatch(actual, expected) {
  let normalizedActual = normalizeText(actual),
    normalizedExpected = normalizeText(expected);
  if (!normalizedActual || !normalizedExpected) return false;
  if (normalizedActual === normalizedExpected) return true;
  let compactActual = compactText(actual),
    compactExpected = compactText(expected);
  if (compactActual && compactActual === compactExpected) return true;
  let actualDigits = digitsOnly(actual),
    expectedDigits = digitsOnly(expected);
  return !!actualDigits
      && !!expectedDigits
      && actualDigits.replace(/^1(?=\d{10}$)/, "") === expectedDigits.replace(/^1(?=\d{10}$)/, "")
    || normalizedActual.includes(normalizedExpected)
    || normalizedExpected.includes(normalizedActual)
}
function hasMeaningfulValue(value) {
  return Array.isArray(value)
    ? value.some(item => hasMeaningfulValue(item))
    : "string" == typeof value ? value.trim().length > 0 : null != value
}
function hasRegularAnswer(label, regularAnswers) {
  let labelKey = compactText(label);
  return !!labelKey
    && Object.entries(regularAnswers || {})
      .some(([answerLabel, answerValue]) => compactText(answerLabel) === labelKey && hasMeaningfulValue(answerValue))
}
function isCountryOrPhoneCodeLabel(label) {
  let labelKey = compactText(label);
  return "country" === labelKey
    || "countryregion" === labelKey
    || "countryorregion" === labelKey
    || "placeofresidencecountry" === labelKey
    || labelKey.includes("phonecountrycode")
    || labelKey.includes("countryphonecode")
    || labelKey.includes("countryregionphonecode")
    || labelKey.includes("country") && labelKey.includes("phone") && labelKey.includes("code")
}
function hasCountryAnswer(record) {
  if (hasMeaningfulValue(record?.country)) return true;
  let regularAnswers = record?.regular || {};
  return ["Country", "Country/Region", "Country or Region", "Place of Residence - Country"].some(countryLabel => hasMeaningfulValue(regularAnswers[countryLabel]))
}
function hasEmptyFillDataEntry(label, record) {
  let labelKey = compactText(label),
    fillDataList = record?.fillDataList || record?.fill_data_list || [];
  return Array.isArray(fillDataList)
    && fillDataList.some(entry => compactText(entry?.name) === labelKey && !hasMeaningfulValue(entry?.value))
}
function hasPhenomAnswerForSnapshotField(label, record, currentSelection) {
  return !!(label.trim() && (!currentSelection || isCountrySelectionConsistent(label, record, currentSelection)))
    && (!!hasRegularAnswer(label, record?.regular || {})
      || isCountryOrPhoneCodeLabel(label) && hasEmptyFillDataEntry(label, record) && hasCountryAnswer(record))
}
function resolveCountryIso2(countryName) {
  return "string" == typeof countryName && countryName.trim()
    ? _phoneCountryCode.getCountryByIso2(countryName)?.iso2
      || (0, _phoneCountryCode.resolveIso2FromCountryName)(countryName)
    : ""
}
function isCountrySelectionConsistent(label, record, currentSelection) {
  let labelKey = compactText(label);
  if (!["country", "countryregion", "countryorregion", "placeofresidencecountry"].includes(labelKey))
    return true;
  let matchingCountryAnswer = Object.entries(record?.regular || {}).find(([answerLabel, answerValue]) => compactText(answerLabel) === labelKey && hasMeaningfulValue(answerValue))?.[1],
    countryAnswer = matchingCountryAnswer
      ?? (hasMeaningfulValue(record?.country) ? record?.country : undefined)
      ?? Object.entries(record?.regular || {}).find(([answerLabel, answerValue]) => ["country", "countryregion", "countryorregion", "placeofresidencecountry"].includes(compactText(answerLabel))
        && hasMeaningfulValue(answerValue))?.[1],
    countryIso2List = (Array.isArray(countryAnswer) ? countryAnswer : [countryAnswer]).filter(country => "string" == typeof country && country.trim())
      .map(resolveCountryIso2),
    uniqueIso2Codes = new Set(countryIso2List);
  if (1 !== uniqueIso2Codes.size
    || uniqueIso2Codes.has("")
    || "string" != typeof currentSelection.value
    || !currentSelection.value.trim()) return false;
  let valueIso2 = resolveCountryIso2(currentSelection.value),
    textIso2 = resolveCountryIso2(currentSelection.text);
  return valueIso2
    ? uniqueIso2Codes.has(valueIso2) && (!currentSelection.text || uniqueIso2Codes.has(textIso2))
    : !!(textIso2 && uniqueIso2Codes.has(textIso2))
}
function isPhenomBlockingLoaderVisible() {
  let overlay = document.querySelector(".overlaybg"),
    widgetLoader = document.querySelector(".widget-loader");
  return (0, _rules.isActuallyVisible)(overlay) || (0, _rules.isActuallyVisible)(widgetLoader)
}
async function waitForLoaderHidden(timeoutMs = 12e3) {
  return await (0, _observer.waitForCondition)(
    () => !isPhenomBlockingLoaderVisible(),
    { timeout: timeoutMs, interval: 50, observeTarget: document.body }
  )
}
async function waitForPhenomLoaderIdle(settleMs = 0) {
  let isLoaderHidden = await waitForLoaderHidden();
  if (!isLoaderHidden) return console.warn("[phenom] loader did not become hidden before timeout"),
    false;
  if (settleMs <= 0) return true;
  let deadline = Date.now() + settleMs;
  for (; Date.now() < deadline;) {
    if (isPhenomBlockingLoaderVisible()) {
      let isLoaderSettled = await waitForLoaderHidden();
      if (!isLoaderSettled) return console.warn("[phenom] loader did not settle before timeout"),
        false
    }
    await (0, _delay.delay)(50)
  }
  return true
}
function isCiscoInitialApplicationStep() {
  return "careers.cisco.com" === window.location.hostname
    && (0, _rules.isInitialApplicationStep)((0, _rules.getStepInfo)())
    && !!(0, _rules.getFormRoot)()
}
function isTrackableParserField(field) {
  if (!(field instanceof HTMLElement)
    || !field.isConnected
    || field.disabled
    || !(0, _rules.isActuallyVisible)(field)
    || field.closest(".resume-upload-wrapper"))
    return false;
  let tagName = field.tagName.toLowerCase();
  if (!["input", "textarea", "select"].includes(tagName)) return false;
  let inputType = "input" === tagName ? (field.getAttribute("type") || "text").toLowerCase() : "";
  if (["file", "hidden", "checkbox", "radio"].includes(inputType)) return false;
  let idAndName = `${field.getAttribute("id") || ""} ${field.getAttribute("name") || ""}`.toLowerCase();
  return !/(resumepath|resumename|resumefilesize|resumebucketid|resumerelativepath|isresume)/.test(idAndName)
}
function captureFormFieldSnapshot() {
  let fields = Array.from(_rules.getFormRoot()?.querySelectorAll("input, textarea, select") ?? [])
    .filter(isTrackableParserField);
  return {
    fieldCount: fields.length,
    fieldSignature: fields.map((field, index) => [index, field.tagName, field.getAttribute("id") || "", field.getAttribute("name") || "", field.value || ""].join(":"))
      .join("|")
  }
}
function captureCiscoPhenomResumeParserBaseline() {
  return isCiscoInitialApplicationStep() ? captureFormFieldSnapshot() : null
}
async function waitForCiscoPhenomResumeParserToSettle(baseline, options = {}) {
  let startTimeoutMs = options.startTimeoutMs ?? CISCO_PARSER_START_TIMEOUT_MS,
    settleTimeoutMs = options.settleTimeoutMs ?? CISCO_PARSER_SETTLE_TIMEOUT_MS,
    quietMs = options.quietMs ?? CISCO_PARSER_QUIET_MS,
    intervalMs = options.intervalMs ?? CISCO_PARSER_POLL_INTERVAL_MS,
    observeTarget = document.documentElement || document.body,
    lastSnapshot = baseline,
    lastActivityAt = Date.now(),
    sawLoader = false,
    sawFieldRewrite = false,
    checkFieldRewrite = () => {
      let snapshot = captureFormFieldSnapshot();
      snapshot.fieldSignature !== lastSnapshot.fieldSignature
        && (lastSnapshot = snapshot,
          lastActivityAt = Date.now(),
          sawFieldRewrite = true)
    },
    sawActivity = await (0, _observer.waitForCondition)(
      () => isPhenomBlockingLoaderVisible()
        ? (sawLoader = true, lastActivityAt = Date.now(), true)
        : (checkFieldRewrite(), sawFieldRewrite),
      { timeout: startTimeoutMs, interval: intervalMs, observeTarget: observeTarget }
    );
  if (!sawActivity)
    return console.warn(
      "[phenom] Cisco resume parser did not show activity after upload",
      { fieldCount: lastSnapshot.fieldCount, sawFieldRewrite: sawFieldRewrite }
    ),
      false;
  let isSettled = await (0, _observer.waitForCondition)(() => isPhenomBlockingLoaderVisible()
    ? (sawLoader = true, lastActivityAt = Date.now(), false)
    : (checkFieldRewrite(), Date.now() - lastActivityAt >= quietMs), {
    timeout: settleTimeoutMs,
    interval: intervalMs,
    observeTarget: observeTarget
  });
  return isSettled
    ? (console.log("[phenom] Cisco resume parser settled", {
      fieldCount: lastSnapshot.fieldCount,
      sawLoader: sawLoader,
      sawFieldRewrite: sawFieldRewrite
    }),
      true)
    : (console.warn("[phenom] Cisco resume parser did not settle after upload", {
      fieldCount: lastSnapshot.fieldCount,
      sawLoader: sawLoader,
      sawFieldRewrite: sawFieldRewrite
    }),
      false)
}
function isTruthyAnswer(value) {
  return ["true", "yes", "1", "checked", "agree", "agreed", "current"].includes(normalizeText(value))
}
function isFalsyAnswer(value) {
  return ["false", "no", "0", "unchecked", "disagree", "decline"].includes(normalizeText(value))
}
function getCleanLabelText(labelElement) {
  if (!labelElement) return "";
  let clone = labelElement.cloneNode(true);
  return clone.querySelectorAll("input, .check, .checkmark, .required, [aria-hidden='true']")
    .forEach(node => {
      node.remove()
    }),
    clone.textContent?.replace(/\s+/g, " ").trim() || ""
}
function getInputLabelText(input) {
  let label = input.id ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`) : null;
  return getCleanLabelText(label || input.closest("label") || input.parentElement)
}
function getCheckboxLabelText(checkbox) {
  let label = checkbox.closest("label"),
    dateRangeCheckbox = checkbox.closest(".daterangepicker-checkbox"),
    labelText = getCleanLabelText(label?.querySelector(".checkboxText"))
      || getCleanLabelText(label)
      || getCleanLabelText(dateRangeCheckbox?.querySelector(".checkboxText"))
      || getCleanLabelText(dateRangeCheckbox)
      || getInputLabelText(checkbox);
  return labelText.replace(/\*/g, " ").replace(/\s+/g, " ").trim()
}
function escapeCssIdentifier(value) {
  return "undefined" != typeof CSS && "function" == typeof CSS.escape ? CSS.escape(value) : value.replace(/["\\]/g, "\\$&")
}
function getFieldLabelText(field) {
  let label = field.id ? document.querySelector(`label[for="${escapeCssIdentifier(field.id)}"]`) : null;
  return (label?.textContent
      || field.closest(".form-group.field")?.querySelector("label.control-label, legend, label")?.textContent
      || "")
    .replace(
      /\*/g,
      " "
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function resolveSelectElement(field, fallbackSelect) {
  let input = field.$input, inputId = input?.id;
  if (inputId) {
    let selectById = document.getElementById(inputId);
    if (selectById instanceof HTMLSelectElement) return selectById
  }
  let labelFor = field.$label?.getAttribute?.("for");
  if (labelFor) {
    let selectByLabelFor = document.getElementById(labelFor);
    if (selectByLabelFor instanceof HTMLSelectElement) return selectByLabelFor
  }
  let inputName = input?.name;
  if (inputName) {
    let selectByName = Array.from(document.querySelectorAll("select")).find(select => select.name === inputName);
    if (selectByName) return selectByName
  }
  let normalizedLabel = normalizeText(field.label);
  return normalizedLabel
    ? Array.from(document.querySelectorAll("select"))
        .find(select => normalizeText(getFieldLabelText(select)) === normalizedLabel)
      || (fallbackSelect?.isConnected ? fallbackSelect : null)
      || (input?.isConnected ? input : null)
    : null
}
function isPlaceholderOption(option) {
  let optionText = normalizeText(option.textContent);
  return !option.value
    && ("" === optionText || "select" === optionText || "please select" === optionText || "please select..." === optionText)
}
function isPhoneCountryCodeLabel(label) {
  let labelKey = compactText(label);
  return labelKey.includes("phonecountrycode")
    || labelKey.includes("countryphonecode")
    || labelKey.includes("countryregionphonecode")
    || labelKey.includes("country") && labelKey.includes("phone") && labelKey.includes("code")
}
function isUnitedStatesValue(value) {
  return ["united states", "united states of america", "usa", "us"].includes(normalizeText(value))
}
function isUnitedStatesOption(option) {
  let optionText = normalizeText(option.textContent),
    optionValue = normalizeText(option.value);
  return ["usa", "us"].includes(optionValue)
    || ["usa", "united states", "united states of america"].includes(optionText)
    || optionText.startsWith("usa (")
    || optionText.startsWith("united states (")
    || optionText.startsWith("united states of america (")
}
function firstNonEmptyString(value) {
  let values = Array.isArray(value) ? value : [value];
  for (let item of values) {
    let text = String(item ?? "").trim();
    if (text) return text
  }
  return ""
}
function getPhoneCountryCodeAnswer(regularAnswers) {
  let entries = Object.entries(regularAnswers || {}),
    phoneCodeEntry = entries.find(([label]) => isPhoneCountryCodeLabel(label));
  if (phoneCodeEntry) return firstNonEmptyString(phoneCodeEntry[1]);
  let countryCodeEntry = entries.find(([label]) => "countrycode" === compactText(label));
  return countryCodeEntry ? firstNonEmptyString(countryCodeEntry[1]) : ""
}
function hasDialCodeOptions(select) {
  return Array.from(select.options).some(option => /\(\s*\+\s*\d/.test(option.textContent || ""))
}
function isPhoneCountryCodeSelect(select) {
  let descriptor = [
      getFieldLabelText(select),
      select.id,
      select.name,
      select.getAttribute("aria-label"),
      select.getAttribute("aria-labelledby")
    ].join(" "),
    descriptorKey = compactText(descriptor),
    looksLikePhoneCode = isPhoneCountryCodeLabel(descriptor) || descriptorKey.includes("countrycode") && descriptorKey.includes("phone");
  return looksLikePhoneCode && hasDialCodeOptions(select)
}
function isRequiredSelect(select, fieldGroup) {
  return !select.disabled
    && (select.required
      || "true" === select.getAttribute("aria-required")
      || !!fieldGroup?.querySelector(".required")
      || !!fieldGroup?.querySelector(".error-detail, [role='alert'], .text-danger"))
}
function isSelectVisibleOrRequired(select) {
  let fieldGroup = select.closest(".form-group.field");
  return (0, _rules.isActuallyVisible)(select) || isRequiredSelect(select, fieldGroup)
}
function buildSelectFieldRule(select) {
  let fieldGroup = select.closest(".form-group.field"),
    label = getFieldLabelText(select) || select.getAttribute("aria-label") || select.id || "Country/Region Phone Code";
  return {
    label: label,
    required: select.required
      || "true" === select.getAttribute("aria-required")
      || !!fieldGroup?.querySelector(".required, .error-detail, [role='alert']"),
    type: _enums.FIELD_TYPE.SELECT,
    options: Array
      .from(select.options)
      .map(option => option.textContent?.replace(/\s+/g, " ").trim() || "")
      .filter(Boolean),
    $label: (select.id ? document.querySelector(`label[for="${escapeCssIdentifier(select.id)}"]`) : null) || fieldGroup || select,
    $input: select
  }
}
async function fillPhoneCountryCodeSelectsFromRecord(regularAnswers) {
  let countryCode = getPhoneCountryCodeAnswer(regularAnswers);
  if (!countryCode) return [];
  let filledLabels = [],
    formRoot = (0, _rules.getFormRoot)() ?? document,
    phoneCodeSelects = Array.from(formRoot.querySelectorAll("select"))
      .filter(select => !select.disabled && isSelectVisibleOrRequired(select) && isPhoneCountryCodeSelect(select));
  for (let select of phoneCodeSelects) {
    let selectedOption = select.selectedOptions?.[0];
    if (select.value && selectedOption && !isPlaceholderOption(selectedOption)) continue;
    let rule = buildSelectFieldRule(select),
      isFilled = await fillSelectField(rule, countryCode);
    isFilled && filledLabels.push(rule.label)
  }
  return filledLabels
}
function findBestNativeSelectOption(options, value, label) {
  let targetValue = String(value ?? "").trim();
  if (!targetValue) return null;
  let normalizedTarget = normalizeText(targetValue),
    enabledOptions = options.filter(option => !option.disabled && !option.closest?.("optgroup[disabled]") && !isPlaceholderOption(option)),
    exactMatches = enabledOptions.filter(option => {
      let optionText = normalizeText(option.textContent),
        optionValue = normalizeText(option.value);
      return optionText === normalizedTarget || optionValue === normalizedTarget
    });
  if (exactMatches.length > 1) return null;
  if (1 === exactMatches.length) return exactMatches[0];
  let isPhoneCodeField = isPhoneCountryCodeLabel(label),
    isCountryField = normalizeText(label).includes("country") && !isPhoneCodeField;
  if ((isCountryField || isPhoneCodeField) && isUnitedStatesValue(targetValue)) {
    let usOption = enabledOptions.find(isUnitedStatesOption);
    if (usOption) return usOption
  }
  let isPhoneField = normalizeText(label).includes("phone");
  if (isPhoneField) {
    let mobileAliases = ["mobile", "cell", "cellphone", "cell phone"];
    if (mobileAliases.includes(normalizedTarget)) {
      let mobileOption = enabledOptions.find(option => (0, _choiceMatch.isExactChoiceMatch)(option.textContent || option.value, "mobile"));
      if (mobileOption) return mobileOption
    }
  }
  return (0, _select.findMatchOption)(enabledOptions, targetValue) || null
}
function isSelectValueCommitted(select, option) {
  if (!select?.isConnected) return false;
  let currentValue = normalizeText(select.value),
    expectedValue = normalizeText(option.value);
  return !!currentValue && !!expectedValue && (select.value === option.value || currentValue === expectedValue)
}
async function selectNativeOption(select, option) {
  let options = Array.from(select.options),
    optionIndex = options.findIndex(candidate => candidate === option);
  for (let currentOption of (select.focus(),
    simulateClick(select),
    optionIndex >= 0 && (select.selectedIndex = optionIndex),
    setNativeSelectValue(select, option.value),
    options))
    currentOption.selected = currentOption === option;
  option.selected = true,
    select.setAttribute("value", option.value),
    dispatchBubblingEvent(select, "change"),
    dispatchBubblingEvent(select, "input"),
    dispatchBubblingEvent(select, "blur"),
    dispatchBubblingEvent(select, "focusout"),
    blurElement(select),
    await (0, _delay.delay)(160)
}
async function waitForSelectCommit(field, select, option) {
  let isCommitted = await (0, _observer.waitForCondition)(
    () => {
      let currentSelect = resolveSelectElement(field, select);
      return isSelectValueCommitted(currentSelect, option)
    },
    { timeout: 900, interval: 50, observeTarget: document.body }
  );
  return !!isCommitted && (await (0, _delay.delay)(150),
    isSelectValueCommitted(resolveSelectElement(field, select), option))
}
function getRadioLabelText(radio) {
  let label = radio.closest("label"),
    radioText = label?.querySelector(".radio-text"),
    text = getCleanLabelText(radioText);
  if (text) return text;
  let labelFor = radio.id ? document.querySelector(`label[for="${escapeCssIdentifier(radio.id)}"]`) : null;
  return getCleanLabelText(labelFor || label || radio.parentElement)
}
function getRadioClickTarget(radio) {
  return radio.closest("label")
    || (radio.id ? document.querySelector(`label[for="${escapeCssIdentifier(radio.id)}"]`) : null)
    || radio
}
function resolveRadioInput(radio) {
  if (radio.isConnected) return radio;
  if (radio.id) {
    let radioById = document.getElementById(radio.id);
    if (radioById instanceof HTMLInputElement && "radio" === radioById.type) return radioById
  }
  let radios = Array.from(document.querySelectorAll('input[type="radio"]'));
  if (radio.name) {
    let radioByName = radios.find(candidate => candidate.name === radio.name && candidate.value === radio.value);
    if (radioByName) return radioByName
  }
  let radioLabel = normalizeText(getRadioLabelText(radio));
  return radios.find(candidate => normalizeText(getRadioLabelText(candidate)) === radioLabel
      && normalizeText(candidate.value) === normalizeText(radio.value))
    || null
}
function getRadioGroupInputs(radio) {
  let groupRoot = radio.closest(".field-radio-group, .form-group.field") ?? document,
    radios = Array.from(groupRoot.querySelectorAll('input[type="radio"]'));
  if (!radio.name) return radios;
  let sameNameRadios = radios.filter(candidate => candidate.name === radio.name);
  return sameNameRadios.length > 0 ? sameNameRadios : radios
}
function isRadioChecked(radio) {
  if (!radio?.isConnected
    || !radio.checked
    || radio.disabled
    || radio.matches?.(":disabled")
    || "true" === radio.getAttribute("aria-disabled"))
    return false;
  let isCheckedAttr = radio.getAttribute("ischecked");
  if ("true" === isCheckedAttr) return true;
  if ("false" === isCheckedAttr) return false;
  let ariaChecked = radio.getAttribute("aria-checked");
  return "true" === ariaChecked || "false" !== ariaChecked && radio.checked
}
function isRadioOptionMatch(radio, value) {
  let normalizedValue = normalizeText(value);
  if (!normalizedValue) return false;
  let radioLabel = normalizeText(getRadioLabelText(radio)),
    radioValue = normalizeText(radio.value),
    ariaLabel = normalizeText(radio.getAttribute("aria-label")),
    candidates = [radioLabel, radioValue, ariaLabel].filter(Boolean),
    compactValue = compactText(normalizedValue);
  return !!(candidates.some(candidate => candidate === normalizedValue)
    || compactValue && candidates.some(candidate => compactText(candidate) === compactValue)
    || isTruthyAnswer(normalizedValue) && ("yes" === radioLabel || "true" === radioValue || "true" === ariaLabel)
    || isFalsyAnswer(normalizedValue) && ("no" === radioLabel || "false" === radioValue || "false" === ariaLabel))
}
async function clickRadio(radio) {
  if (radio.disabled || radio.matches?.(":disabled") || "true" === radio.getAttribute("aria-disabled")) return;
  let clickTarget = getRadioClickTarget(radio);
  if (radio.focus(),
    simulateClick(clickTarget),
    clickTarget.click(),
    await (0, _delay.delay)(80),
    isRadioChecked(radio)) {
    blurElement(radio);
    return
  }
  if (!(radio.disabled || radio.matches?.(":disabled")) && "true" !== radio.getAttribute("aria-disabled")) {
    for (let groupRadio of getRadioGroupInputs(radio))
      groupRadio.checked = groupRadio === radio,
        groupRadio.setAttribute("aria-checked", groupRadio === radio ? "true" : "false"),
        groupRadio.setAttribute("ischecked", groupRadio === radio ? "true" : "false");
    dispatchBubblingEvent(radio, "input"),
      dispatchBubblingEvent(radio, "change"),
      dispatchBubblingEvent(radio, "click"),
      getRadioClickTarget(radio).click(),
      blurElement(radio),
      await (0, _delay.delay)(120)
  }
}
async function waitForRadioCommit(radio) {
  let isCommitted = await (0, _observer.waitForCondition)(
    () => isRadioChecked(resolveRadioInput(radio)),
    { timeout: 900, interval: 50, observeTarget: document.body }
  );
  return !!isCommitted && (await (0, _delay.delay)(150),
    isRadioChecked(resolveRadioInput(radio)))
}
function resolveTextInput(input, context = {}) {
  if (input.isConnected && (0, _rules.isActuallyVisible)(input)) return input;
  if (input.id) {
    let inputById = document.getElementById(input.id);
    if ((inputById instanceof HTMLInputElement || inputById instanceof HTMLTextAreaElement)
      && inputById.tagName === input.tagName)
      return inputById
  }
  if (input.name) {
    let inputByName = Array.from(document.querySelectorAll("input, textarea"))
      .find(candidate => candidate.name === input.name && candidate.tagName === input.tagName);
    if (inputByName) return inputByName
  }
  let normalizedLabel = normalizeText(context.label);
  if (normalizedLabel) {
    let inputByLabel = Array.from(document.querySelectorAll("input, textarea"))
      .find(candidate => {
        if ("hidden" === candidate.type
          || "radio" === candidate.type
          || "checkbox" === candidate.type
          || candidate.disabled
          || candidate.tagName !== input.tagName
          || !(0, _rules.isActuallyVisible)(candidate))
          return false;
        let fieldGroup = candidate.closest(".form-group.field"),
          candidateLabel = fieldGroup?.querySelector("label.control-label, legend, label")?.textContent
              ?.replace(
                /\*/g,
                " "
              )
              .replace(
                /\s+/g,
                " "
              )
              .trim()
            || candidate.getAttribute("aria-label")
            || candidate.getAttribute("label")
            || "";
        return normalizeText(candidateLabel) === normalizedLabel
      });
    if (inputByLabel) return inputByLabel
  }
  return null
}
async function waitForTextCommit(input, value, context = {}) {
  let isCommitted = await (0, _observer.waitForCondition)(
    () => {
      let currentInput = resolveTextInput(input, context);
      return isValueMatch(currentInput?.value, value)
    },
    { timeout: 900, interval: 50, observeTarget: document.body }
  );
  return !!isCommitted && (await (0, _delay.delay)(100),
    isValueMatch(resolveTextInput(input, context)?.value, value))
}
function getTypeaheadDisplayValue(input) {
  let inputValue = input.value.trim();
  if (inputValue) return inputValue;
  let container = input.closest(".rbt, .async-typeahead-v3, .form-group.field") ?? input.parentElement;
  return container?.querySelector(".rbt-token, .rbt-token-label, .rbt-input-main, [class*='token'], [class*='selected']")?.textContent?.replace(
        /\s+/g,
        " "
      )
      .trim()
    || ""
}
function isTypeaheadInput(input) {
  return "combobox" === input.getAttribute("role")
    || "list" === input.getAttribute("aria-autocomplete")
    || "asyncTypeahead" === input.getAttribute("data-attribute")
    || !!input.closest(".rbt, .async-typeahead-v3")
}
async function waitForTypeaheadCommit(input, value, matchedOptionText) {
  let expectedValues = [matchedOptionText, value].filter(candidate => !!candidate && candidate.trim().length > 0),
    isCommitted = () => {
      let currentInput = resolveTextInput(input);
      if (!currentInput) return false;
      let displayedValue = getTypeaheadDisplayValue(currentInput);
      return expectedValues.some(expected => isValueMatch(displayedValue, expected))
    },
    hasCommitted = await (0, _observer.waitForCondition)(
      isCommitted,
      { timeout: 900, interval: 50, observeTarget: document.body }
    );
  return !!hasCommitted && (await (0, _delay.delay)(100), isCommitted())
}
function getCheckboxClickTarget(checkbox) {
  return checkbox.closest("label")
    || (checkbox.id ? document.querySelector(`label[for="${escapeCssIdentifier(checkbox.id)}"]`) : null)
    || checkbox.closest(".daterangepicker-checkbox")
    || checkbox
}
function getCheckboxClickTargets(checkbox) {
  return [
    getCheckboxClickTarget(checkbox),
    checkbox.closest("label"),
    checkbox.id ? document.querySelector(`label[for="${escapeCssIdentifier(checkbox.id)}"]`) : null,
    checkbox.closest(".checkbox, .daterangepicker-checkbox"),
    checkbox
  ].filter((target, index, targets) => !!target && targets.indexOf(target) === index)
}
function resolveCheckboxInput(checkbox, context = {}) {
  if (checkbox.isConnected) return checkbox;
  if (checkbox.id) {
    let checkboxById = document.getElementById(checkbox.id);
    if (checkboxById instanceof HTMLInputElement && "checkbox" === checkboxById.type) return checkboxById
  }
  let checkboxes = Array.from(document.querySelectorAll('input[type="checkbox"]'));
  if (checkbox.name) {
    let sameNameCheckboxes = checkboxes.filter(candidate => candidate.name === checkbox.name),
      normalizedValue = normalizeText(checkbox.value),
      matchingCheckbox = sameNameCheckboxes.find(candidate => normalizeText(candidate.value) === normalizedValue);
    if (matchingCheckbox) return matchingCheckbox;
    if (1 === sameNameCheckboxes.length) return sameNameCheckboxes[0]
  }
  let labelCandidates = [getCheckboxLabelText(checkbox), context.label].map(label => normalizeText(label)).filter(Boolean);
  return checkboxes.find(candidate => labelCandidates.includes(normalizeText(getCheckboxLabelText(candidate)))) || null
}
function isCheckboxChecked(checkbox) {
  if (!checkbox) return false;
  let stateValues = [
      checkbox.getAttribute("ischecked"),
      checkbox.getAttribute("aria-checked"),
      checkbox.getAttribute("value")
    ].map(attributeValue => normalizeText(attributeValue)),
    hasTrueState = stateValues.includes("true"),
    hasFalseState = stateValues.includes("false");
  if (checkbox.checked && hasTrueState) return true;
  if (!checkbox.checked && hasFalseState) return false;
  let isCheckedAttribute = normalizeText(checkbox.getAttribute("ischecked")),
    ariaChecked = normalizeText(checkbox.getAttribute("aria-checked"));
  return isCheckedAttribute && isCheckedAttribute === ariaChecked
    ? "true" === isCheckedAttribute
    : "true" === isCheckedAttribute
      || "false" !== isCheckedAttribute && ("true" === ariaChecked || "false" !== ariaChecked && checkbox.checked)
}
function hasCheckboxState(checkbox, expectedChecked) {
  return isCheckboxChecked(checkbox) === expectedChecked
}
function hasCheckboxStateMismatch(checkbox) {
  return ["ischecked", "aria-checked"].some(attributeName => {
    let attributeValue = normalizeText(checkbox.getAttribute(attributeName));
    return ("true" === attributeValue || "false" === attributeValue) && "true" === attributeValue !== checkbox.checked
  })
}
function isCheckboxStateCommitted(checkbox, expectedChecked) {
  return checkbox.checked === expectedChecked
    && !hasCheckboxStateMismatch(checkbox)
    && hasCheckboxState(checkbox, expectedChecked)
}
function isRequiredInput(input) {
  return true === input.required || null != input.getAttribute("required") || "true" === input.getAttribute("aria-required")
}
function getVisibleCheckboxContainer(checkbox) {
  let candidates = [
    checkbox,
    checkbox.closest("label"),
    checkbox.closest(".checkbox"),
    checkbox.closest(".form-group.field"),
    checkbox.closest("fieldset")
  ].filter(candidate => !!candidate);
  return candidates.find(candidate => (0, _rules.isActuallyVisible)(candidate)) ?? null
}
function isConsentCheckbox(checkbox) {
  let descriptorText = normalizeText([
    checkbox.id,
    checkbox.name,
    checkbox.getAttribute("aria-describedby"),
    checkbox.closest(".form-group.field")?.textContent,
    checkbox.closest("fieldset")?.id
  ].join(" "));
  return descriptorText.includes("consent")
    || descriptorText.includes("agreement")
    || descriptorText.includes("optin")
    || descriptorText.includes("opt-in")
    || descriptorText.includes("opt in")
    || descriptorText.includes("privacy")
    || descriptorText.includes("applicantcertification")
    || descriptorText.includes("usconsentobject")
}
function getConsentCheckboxLabel(checkbox) {
  return getCheckboxLabelText(checkbox)
    || checkbox.getAttribute("aria-label")
    || checkbox.id
    || checkbox.name
    || "Required Consent"
}
async function setCheckboxChecked(checkbox, shouldBeChecked, options = {}) {
  let liveCheckbox = resolveCheckboxInput(checkbox, options);
  if (!liveCheckbox) return false;
  let clickTargetCount = getCheckboxClickTargets(liveCheckbox).length;
  for (let targetIndex = 0; targetIndex < clickTargetCount; targetIndex += 1) {
    let currentCheckbox = resolveCheckboxInput(liveCheckbox, options);
    if (!currentCheckbox) return false;
    if (options.consent) {
      if (isCheckboxStateCommitted(currentCheckbox, shouldBeChecked)) return true;
      if (currentCheckbox.checked === shouldBeChecked || shouldBeChecked && hasCheckboxStateMismatch(currentCheckbox)) return false
    }
    let clickTarget = getCheckboxClickTargets(currentCheckbox)[targetIndex];
    if (!clickTarget) continue;
    clickTarget.scrollIntoView?.({ block: "center", inline: "nearest" }),
      currentCheckbox.focus(),
      dispatchMouseEvent(clickTarget, "mousedown"),
      dispatchMouseEvent(clickTarget, "mouseup"),
      clickTarget.click();
    let isCommitted = await (0, _observer.waitForCondition)(() => {
      let refreshedCheckbox = resolveCheckboxInput(currentCheckbox, options);
      return !!refreshedCheckbox
        && (options.consent
          ? isCheckboxStateCommitted(refreshedCheckbox, shouldBeChecked)
          : hasCheckboxState(refreshedCheckbox, shouldBeChecked))
    }, {
      timeout: 450,
      interval: 50,
      observeTarget: currentCheckbox.closest(".form-group.field") || document.body
    });
    if (isCommitted) return blurElement(resolveCheckboxInput(currentCheckbox, options)),
      true
  }
  return blurElement(resolveCheckboxInput(liveCheckbox, options)),
    false
}
async function fillRequiredConsentCheckboxes() {
  let consentCheckboxes = Array.from(document.querySelectorAll('input[type="checkbox"]'))
      .filter(checkbox => !checkbox.disabled
        && isRequiredInput(checkbox)
        && isConsentCheckbox(checkbox)
        && !!getVisibleCheckboxContainer(checkbox)
        && !isCheckboxStateCommitted(checkbox, true)),
    checkedLabels = [];
  for (let checkbox of consentCheckboxes) {
    let label = getConsentCheckboxLabel(checkbox),
      isChecked = await setCheckboxChecked(checkbox, true, { label: label, consent: true });
    isChecked
      ? checkedLabels.push(label)
      : console.warn(
        "[phenom] required consent checkbox did not commit",
        { id: checkbox.id, label: label }
      )
  }
  return checkedLabels
}
function getResumeFileInput() {
  let uploadWrapper = document.querySelector(".resume-upload-wrapper"),
    wrapperFileInput = uploadWrapper?.querySelector('input[type="file"]') ?? null;
  if (wrapperFileInput?.isConnected && !wrapperFileInput.disabled) return wrapperFileInput;
  let fileInputs = Array.from(document.querySelectorAll('input[type="file"]'))
    .filter(input => input.isConnected && !input.disabled);
  return fileInputs.find(input => !!input.closest(".resume-upload-wrapper")
      && (0, _rules.isActuallyVisible)(input.closest(".resume-upload-wrapper")))
    || fileInputs.find(input => (0, _rules.isActuallyVisible)(input))
    || fileInputs[0]
    || null
}
async function waitForResumeFileInput() {
  return await (0, _getTargetOrTimeoutDefault.default)(() => getResumeFileInput(), () => false, 25)
}
function getResumeUploadWrapper() {
  return document.querySelector(".resume-upload-wrapper")
}
function getCoverLetterFilesContainer() {
  return _attachmentField.getPhenomCoverLetterField()?.container.querySelector("#cover-letter-files-div, .attachment-files")
    ?? null
}
function getCoverLetterFileInputSync() {
  return _attachmentField.getPhenomCoverLetterField()?.input ?? null
}
function getCoverLetterDeleteButton() {
  return getCoverLetterFilesContainer()?.querySelector(".delete-text, .icon-delete, .glyphicon-trash") ?? null
}
function getCoverLetterDownloadLink() {
  return getCoverLetterFilesContainer()?.querySelector("a.download-link") ?? null
}
function normalizeFileNameSignature(fileName) {
  return String(fileName ?? "")
    .replace(/\.(pdf|docx?|rtf|txt)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(
      /[^a-z0-9]/g,
      ""
    )
}
function getCoverLetterAttachmentText() {
  let downloadLink = getCoverLetterDownloadLink(),
    filesContainer = getCoverLetterFilesContainer();
  return [
      downloadLink?.textContent,
      downloadLink?.getAttribute("title"),
      downloadLink?.getAttribute("aria-label"),
      filesContainer?.textContent
    ].filter(text => !!text && text.trim().length > 0)
    .join(" ")
}
function getCoverLetterAttachmentState() {
  let hasControls = !!(getCoverLetterFilesContainer() && (getCoverLetterDownloadLink() || getCoverLetterDeleteButton()));
  return {
    hasControls: hasControls,
    signature: normalizeFileNameSignature(getCoverLetterAttachmentText())
  }
}
function hasCoverLetterUploadUpdated(fileName, previousState) {
  let currentState = getCoverLetterAttachmentState();
  if (!currentState.hasControls) return false;
  if (!previousState.hasControls) return true;
  let normalizedFileName = normalizeFileNameSignature(fileName);
  return !!(normalizedFileName && currentState.signature.includes(normalizedFileName))
    || currentState.signature !== previousState.signature
}
function getSelectedFileName(fileInput) {
  let file = fileInput.files?.[0];
  return "string" == typeof file?.name ? file.name : ""
}
function hasCoverLetterFieldPresence() {
  return !!getCoverLetterFileInputSync()
}
function getCoverLetterFieldStatus() {
  let coverLetterField = (0, _attachmentField.getPhenomCoverLetterField)();
  return coverLetterField ? coverLetterField.required ? "required" : "optional" : ""
}
async function waitForCoverLetterFileInput() {
  return await (0, _observer.waitForCondition)(
    () => !!getCoverLetterFileInputSync(),
    { timeout: 4e3, interval: 100, observeTarget: document.body }
  )
}
function getResumeUploadButton() {
  return document.querySelector('.resume-upload-wrapper button.upload-resume-btn[atm-id="resume-button"]')
}
function getResumeDeleteButton() {
  return document.querySelector(".has-resume.resume-info .deleteFile, .has-resume.resume-info a[aria-label='Delete']")
}
function getResumeDownloadLink() {
  return document.querySelector(".has-resume.resume-info .downloadFile, .has-resume.resume-info a[atm-id='uploadedresume-link']")
}
function getResumeInfoContainer() {
  return document.querySelector(".has-resume.resume-info")
}
function hasUploadedResume() {
  return !!(getResumeInfoContainer() && (getResumeDownloadLink() || getResumeDeleteButton()))
}
function hasResumeFieldPresence() {
  return !!(getResumeUploadWrapper() && (0, _rules.isActuallyVisible)(getResumeUploadWrapper())
    || getResumeUploadButton() && (0, _rules.isActuallyVisible)(getResumeUploadButton()))
}
async function waitForResumeUploadControls() {
  return await (0, _observer.waitForCondition)(
    () => !!getResumeUploadWrapper() && !!getResumeFileInput() && !!getResumeUploadButton(),
    { timeout: 4e3, interval: 100, observeTarget: document.body }
  )
}
async function deleteExistingResume() {
  let deleteButton = getResumeDeleteButton(), attempts = 0;
  for (; deleteButton && attempts < 5;) {
    deleteButton.click();
    let isDeleted = await (0, _observer.waitForCondition)(
      () => !getResumeDeleteButton(),
      { timeout: 2e3, interval: 100, observeTarget: document.body }
    );
    if (!isDeleted) break;
    await (0, _observer.waitForCondition)(
      () => !!getResumeFileInput(),
      { timeout: 2e3, interval: 100, observeTarget: document.body }
    ),
      await (0, _delay.delay)(150),
      deleteButton = getResumeDeleteButton(),
      attempts += 1
  }
}
function getArrayRemoveButtons(arrayContainer) {
  return Array
    .from(arrayContainer.querySelectorAll('button[id*="array-button-remove-"], input[id*="array-button-remove-"], [role="button"][id*="array-button-remove-"]'))
    .filter(button => (0, _rules.isActuallyVisible)(button))
    .sort((buttonA, buttonB) => {
      let indexA = Number(buttonA.id.match(/(\d+)$/)?.[1] || "-1"),
        indexB = Number(buttonB.id.match(/(\d+)$/)?.[1] || "-1");
      return indexB - indexA
    })
}
async function removeExtraCompositeSections(fieldType) {
  let arrayContainer = (0, _rules.getArrayContainer)(fieldType);
  if (!arrayContainer) return;
  let sectionCount = (0, _rules.getCompositeItemFieldsets)(arrayContainer).length;
  for (; sectionCount > 1;) {
    let removeButton = getArrayRemoveButtons(arrayContainer)[0];
    if (!removeButton) break;
    removeButton.click();
    let isRemoved = await (0, _observer.waitForCondition)(
      () => {
        let currentContainer = (0, _rules.getArrayContainer)(fieldType);
        return !!currentContainer && countCompositeSections(currentContainer) < sectionCount
      },
      { timeout: 1500, interval: 100, observeTarget: document.body }
    );
    if (!isRemoved || !(arrayContainer = (0, _rules.getArrayContainer)(fieldType))) break;
    sectionCount = countCompositeSections(arrayContainer),
      await (0, _delay.delay)(150)
  }
}
function findEndDateField(fieldset) {
  return fieldset
    ? Array.from(fieldset.querySelectorAll(".form-group.field"))
        .find(field => {
          let labelText = field.querySelector("label.control-label, legend")?.textContent
            ?.replace(/\s+/g, " ")
            .trim()
            .toLowerCase() || "";
          return labelText.includes("end date") && (0, _rules.isActuallyVisible)(field)
        })
      ?? null
    : null
}
async function uncheckCurrentlyWorkHere() {
  let employmentContainer = (0, _rules.getArrayContainer)(_enums.FIELD_TYPE.EMPLOYMENT),
    firstEmploymentFieldset = employmentContainer ? (0, _rules.getCompositeItemFieldsets)(employmentContainer)[0] ?? null : null;
  if (!firstEmploymentFieldset) return;
  let currentlyWorkHereCheckbox = firstEmploymentFieldset.querySelector('input[type="checkbox"][id*="currentlyWorkHere"], input[type="checkbox"][name*="currentlyWorkHere"], input[type="checkbox"][aria-describedby*="currentlyWorkHere"]');
  currentlyWorkHereCheckbox
    && (isCheckboxChecked(currentlyWorkHereCheckbox)
      && (await setCheckboxChecked(currentlyWorkHereCheckbox, false),
        await (0, _observer.waitForCondition)(
          () => !isCheckboxChecked(currentlyWorkHereCheckbox),
          { timeout: 1e3, interval: 50, observeTarget: firstEmploymentFieldset }
        )),
      blurElement(currentlyWorkHereCheckbox),
      await (0, _observer.waitForCondition)(
        () => !!findEndDateField(firstEmploymentFieldset),
        { timeout: 1500, interval: 100, observeTarget: firstEmploymentFieldset }
      ))
}
async function preFillForm() {
  let stepInfo = (0, _rules.getStepInfo)();
  console.log("[phenom] preFillForm entry", { step: stepInfo.step, stepName: stepInfo.stepName });
  let hasFormRoot = await (0, _observer.waitForCondition)(
    () => !!(0, _rules.getFormRoot)(),
    { timeout: 3e3, interval: 100, observeTarget: document.body }
  );
  hasFormRoot
    && ((0, _rules.isInitialApplicationStep)(stepInfo)
      && (console.log("[phenom] preFillForm initial-step cleanup start"),
        await waitForResumeUploadControls(),
        await deleteExistingResume()),
      await ensureInitialCompositeSection(_enums.FIELD_TYPE.EDUCATION),
      await ensureInitialCompositeSection(_enums.FIELD_TYPE.EMPLOYMENT),
      await removeExtraCompositeSections(_enums.FIELD_TYPE.EDUCATION),
      await removeExtraCompositeSections(_enums.FIELD_TYPE.EMPLOYMENT),
      await uncheckCurrentlyWorkHere())
}
function isEditableInput(input) {
  return !!input
    && input.isConnected
    && (0, _rules.isActuallyVisible)(input)
    && !input.disabled
    && !input.readOnly
    && !input.matches(":disabled")
    && "true" !== input.getAttribute("aria-disabled")
}
function isValueValidForInput(input, value) {
  if (!value || input.maxLength >= 0 && value.length > input.maxLength) return false;
  let probeInput = input.cloneNode(false);
  return probeInput.value = value, probeInput.validity.valid
}
function isInputValueValid(input) {
  return isEditableInput(input)
    && input.validity.valid
    && "true" !== input.getAttribute("aria-invalid")
    && (input.maxLength < 0 || input.value.length <= input.maxLength)
}
async function fillPhenomRegularTextField(input, value, label) {
  if ("tel" === input.type
    || /^(?:(?:primary|secondary|alternate|home|work|contact)\s+)?(?:phone|mobile(?:\s+phone)?|cell(?:\s+phone)?|telephone)(?:\s+number)?[\s:*]*$/i.test(label))
    return await fillInputTextField(input, value, label);
  let textValue = String(value ?? "").trim(),
    resolveOptions = { label: label },
    liveInput = resolveTextInput(input, resolveOptions);
  if (!isEditableInput(liveInput) || !isValueValidForInput(liveInput, textValue)) return false;
  let isFilled = await fillInputTextField(liveInput, textValue, label),
    currentInput = resolveTextInput(liveInput, resolveOptions);
  return isFilled && isInputValueValid(currentInput) && normalizeText(currentInput.value) === normalizeText(textValue)
}
async function fillInputTextField(input, value, label) {
  let textValue = String(value ?? "").trim();
  if (!textValue) return false;
  let resolveOptions = { label: label },
    liveInput = resolveTextInput(input, resolveOptions) || input;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    attempt > 0 && (await (0, _delay.delay)(250),
      liveInput = resolveTextInput(liveInput, resolveOptions) || liveInput),
      liveInput.focus(),
      setNativeInputValue(liveInput, textValue),
      dispatchValueEvents(liveInput),
      blurElement(liveInput);
    let isCommitted = await waitForTextCommit(liveInput, textValue, resolveOptions);
    if (isCommitted) return true
  }
  let currentInput = resolveTextInput(liveInput, resolveOptions);
  return console.warn("[phenom] text input did not commit", {
    label: label,
    value: textValue,
    inputId: input.id,
    currentInputId: currentInput?.id || "",
    currentValue: currentInput?.value || ""
  }),
    false
}
function isAborted(signal) {
  return signal?.aborted === true
}
function getLiveSearchInput(input) {
  return resolveTextInput(input)
}
function findSearchListbox(input) {
  if ("false" === input.getAttribute("aria-expanded")) return null;
  let isVisibleListbox = element => {
      if (!(element instanceof HTMLElement)) return false;
      let isListbox = "listbox" === element.getAttribute("role") || element.classList?.contains("rbt-menu");
      return isListbox
        && element.isConnected
        && !element.hidden
        && "true" !== element.getAttribute("aria-hidden")
        && (0, _rules.isActuallyVisible)(element)
    },
    controlledIds = [input.getAttribute("aria-controls"), input.getAttribute("aria-owns")].flatMap(attributeValue => String(attributeValue ?? "").split(/\s+/))
      .filter((id, index, ids) => id && ids.indexOf(id) === index);
  if (controlledIds.length > 0) {
    let controlledListboxes = Array.from(new Set(controlledIds.map(id => document.getElementById(id)).filter(isVisibleListbox)));
    return 1 === controlledListboxes.length ? controlledListboxes[0] : null
  }
  let listboxSelector = '[role="listbox"], .rbt-menu',
    typeaheadContainer = input.closest(".rbt, .async-typeahead-v3"),
    localListboxes = Array.from(new Set(Array.from(typeaheadContainer?.querySelectorAll(listboxSelector) || []).filter(isVisibleListbox)));
  if (1 === localListboxes.length) return localListboxes[0];
  if (localListboxes.length > 1) return null;
  let globalListboxes = Array.from(new Set(Array.from(document.querySelectorAll(listboxSelector)).filter(isVisibleListbox)));
  return 1 === globalListboxes.length ? globalListboxes[0] : null
}
let LOADING_TEXT_PATTERN = /^(?:searching|loading|fetching|please\s+wait)(?:\s*(?:\.{3}|\u2026))?$/iu,
  NO_RESULTS_TEXT_PATTERN = /^(?:no\s+(?:results?|matches?|options?)(?:\s+found)?|nothing\s+found)$/iu,
  TYPE_TO_SEARCH_PATTERN = /^type(?:\s+\d+)?(?:\s+characters?)?\s+to\s+(?:search|see\s+(?:the\s+)?list)(?:\s*(?:\.{3}|\u2026))?$/iu;
function getOptionText(option) {
  return String(option.textContent ?? "").replace(/\s+/g, " ").trim()
}
function getVisibleListboxOptions(listbox) {
  return Array.from(listbox.querySelectorAll('[role="option"], .dropdown-item'))
    .filter(option => option.isConnected
      && !option.hidden
      && "true" !== option.getAttribute("aria-hidden")
      && (0, _rules.isActuallyVisible)(option)
      && getOptionText(option).length > 0)
}
function isListboxLoading(listbox, options) {
  if ("true" === listbox.getAttribute("aria-busy")) return true;
  let loadingIndicator = "function" == typeof listbox.querySelector
    ? listbox.querySelector('[aria-busy="true"], [aria-label*="loading" i], .loading, .loader, .spinner')
    : null;
  return !!(loadingIndicator && (0, _rules.isActuallyVisible)(loadingIndicator))
    || options.some(option => {
      let optionText = getOptionText(option),
        className = String(option.className ?? "");
      return LOADING_TEXT_PATTERN.test(optionText) || /\b(?:loading|loader|spinner)\b/iu.test(className)
    })
}
function isNoResultsOption(option) {
  return NO_RESULTS_TEXT_PATTERN.test(getOptionText(option))
}
function isCustomOption(option) {
  let optionText = getOptionText(option);
  return /\brbt-menu-custom-option\b/iu.test(String(option.className ?? ""))
    || /^add\s+new\s*:/iu.test(optionText)
    || /^other$/iu.test(optionText)
}
function getSelectableOptions(listbox) {
  let options = getVisibleListboxOptions(listbox);
  return options.filter(option => {
    let optionText = getOptionText(option),
      className = String(option.className ?? "");
    return !LOADING_TEXT_PATTERN.test(optionText)
      && !NO_RESULTS_TEXT_PATTERN.test(optionText)
      && !TYPE_TO_SEARCH_PATTERN.test(optionText)
      && !isCustomOption(option)
      && !/\b(?:loading|loader|spinner)\b/iu.test(className)
  })
}
function getOptionValue(option, fallbackText) {
  let optionValue = option.getAttribute("data-value") || option.getAttribute("value") || option.getAttribute("data-id") || fallbackText;
  return optionValue.trim()
}
let STABLE_SAMPLE_THRESHOLD = 4,
  PROBE_CAPTURE_POLL_ATTEMPTS = 6,
  CANDIDATE_SETTLE_ATTEMPTS = 50,
  CAPTURE_POLL_ATTEMPTS = 20,
  EVIDENCE_MATCH_ATTEMPTS = 20;
function snapshotListboxCandidates(listbox) {
  let options = getVisibleListboxOptions(listbox);
  if (isListboxLoading(listbox, options)) return { status: "loading", candidates: [] };
  let candidates = [], seenKeys = new Set;
  for (let option of getSelectableOptions(listbox)) {
    let text = getOptionText(option),
      value = getOptionValue(option, text),
      dedupeKey = `${normalizeText(text)}\u0000${normalizeText(value)}`;
    if (!(!text || !value || seenKeys.has(dedupeKey))
      && (seenKeys.add(dedupeKey),
        candidates.push({
          candidate_key: `phenom-school-${candidates.length + 1}`,
          value: value,
          text: text
        }),
        25 === candidates.length))
      break
  }
  return candidates.length > 0
    ? { status: "ready", candidates: candidates }
    : {
      status: options.some(isNoResultsOption) ? "no-results" : "empty",
      candidates: []
    }
}
function getSnapshotSignature(snapshot) {
  return JSON.stringify([snapshot.status, snapshot.candidates.map(candidate => [candidate.value, candidate.text])])
}
async function prepareSchoolResponseCapture(expectedValue) {
  try {
    let response = await (0, _messaging.sendToBackground)({
      name: "preparePhenomSchoolCapture",
      body: { captureResponse: true, expectedValue: expectedValue }
    });
    return "string" == typeof response?.captureId ? response.captureId : ""
  } catch {
    return console.warn("[Phenom][SchoolSearch] response capture unavailable", { stage: "prepare" }),
      ""
  }
}
async function inspectSchoolResponseCapture(captureId, maxAttempts = CAPTURE_POLL_ATTEMPTS) {
  if (!captureId) return { captureStatus: "unavailable", responseEvidence: null };
  let lastCaptureStatus = "pending";
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    let response = null;
    try {
      response = await (0, _messaging.sendToBackground)({
        name: "waitForPhenomSchoolCapture",
        body: { captureId: captureId, responseMode: "peek" }
      })
    } catch {
      return console.warn("[Phenom][SchoolSearch] response capture unavailable", { stage: "inspect" }),
        { captureStatus: "inspect-unavailable", responseEvidence: null }
    }
    let captureStatus = response?.captureStatus ?? "failed";
    if (lastCaptureStatus = captureStatus, response?.responseEvidence) return { captureStatus: captureStatus, responseEvidence: response.responseEvidence };
    if ("idle" !== captureStatus && "pending" !== captureStatus) return { captureStatus: captureStatus, responseEvidence: null };
    await (0, _delay.delay)(100)
  }
  return { captureStatus: lastCaptureStatus, responseEvidence: null }
}
async function matchEvidenceCandidates(input, responseEvidence) {
  if ("failed" === responseEvidence.status) return { status: "failed", candidates: [] };
  if ("no-results" === responseEvidence.status) return { status: "no-results", candidates: [] };
  let evidenceTexts = new Set(responseEvidence.candidateTexts.map(text => normalizeText(text))),
    matchResult = await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        let liveInput = getLiveSearchInput(input),
          listbox = liveInput ? findSearchListbox(liveInput) : null;
        if (!listbox) return null;
        let snapshot = snapshotListboxCandidates(listbox);
        if ("ready" !== snapshot.status || 0 === snapshot.candidates.length) return null;
        let matchedCandidates = snapshot.candidates.filter(candidate => evidenceTexts.has(normalizeText(candidate.text)));
        return 0 === matchedCandidates.length ? null : { status: "ready", candidates: matchedCandidates }
      },
      () => false,
      EVIDENCE_MATCH_ATTEMPTS
    );
  return matchResult ?? { status: "failed", candidates: [] }
}
function findExactOptions(listbox, normalizedText, expectedValue = "") {
  return getSelectableOptions(listbox)
    .filter(option => normalizeText(option.textContent) === normalizedText
      && (!expectedValue || normalizeText(getOptionValue(option, getOptionText(option))) === normalizeText(expectedValue)))
}
async function capturePhenomSchoolCandidates(input, probeText) {
  let captureId = await prepareSchoolResponseCapture(probeText),
    initialListbox = findSearchListbox(input),
    initialSnapshot = initialListbox ? snapshotListboxCandidates(initialListbox) : null,
    initialSignature = initialSnapshot?.status === "ready" || initialSnapshot?.status === "no-results"
      ? getSnapshotSignature(initialSnapshot)
      : "",
    initialStatus = initialSnapshot?.status ?? "listbox-not-found",
    isProbeTyped = await typePhenomSchoolProbe(input, probeText);
  if (!isProbeTyped)
    return console.warn("[Phenom][SchoolSearch] probe did not commit", { reason: "input-not-confirmed" }),
      { status: "failed", candidates: [] };
  let probeCapture = await inspectSchoolResponseCapture(captureId, PROBE_CAPTURE_POLL_ATTEMPTS);
  if ("idle" === probeCapture.captureStatus && !probeCapture.responseEvidence) {
    console.warn("[Phenom][SchoolSearch] request did not start; retrying probe "
      + JSON.stringify({
        inputId: getLiveSearchInput(input)?.id || input.id || "",
        responseCaptureStatus: probeCapture.captureStatus
      }));
    let isRetryTyped = await typePhenomSchoolProbe(input, probeText);
    if (!isRetryTyped) return { status: "failed", candidates: [] }
  }
  let freshResultTransitionObserved = !initialSignature && initialSnapshot?.status !== "loading",
    loadingCycleStarted = false,
    lastListboxId = initialListbox?.id ?? "",
    lastSnapshotStatus = initialStatus,
    lastSignature = "",
    stableSamples = 0,
    settledResult = await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        let currentInput = getLiveSearchInput(input),
          currentListbox = currentInput ? findSearchListbox(currentInput) : null;
        if (!currentListbox) return lastListboxId = "",
          lastSnapshotStatus = "listbox-not-found",
          lastSignature = "",
          stableSamples = 0,
          null;
        let snapshot = snapshotListboxCandidates(currentListbox);
        if (lastListboxId = currentListbox.id || "",
          lastSnapshotStatus = snapshot.status,
          "loading" === snapshot.status) return loadingCycleStarted = true,
          lastSignature = "",
          stableSamples = 0,
          null;
        loadingCycleStarted && (freshResultTransitionObserved = true);
        let signature = getSnapshotSignature(snapshot);
        return ("empty" !== snapshot.status
          && initialSignature
          && signature !== initialSignature
          && (freshResultTransitionObserved = true),
          "empty" !== snapshot.status && freshResultTransitionObserved)
          ? (signature === lastSignature ? stableSamples += 1 : (lastSignature = signature, stableSamples = 1),
            stableSamples < STABLE_SAMPLE_THRESHOLD)
            ? null
            : { status: snapshot.status, candidates: snapshot.candidates }
          : (lastSignature = "", stableSamples = 0, null)
      },
      () => false,
      CANDIDATE_SETTLE_ATTEMPTS
    ),
    captureResult = probeCapture.responseEvidence ? probeCapture : await inspectSchoolResponseCapture(captureId),
    responseEvidence = captureResult.responseEvidence,
    evidenceResult = responseEvidence ? await matchEvidenceCandidates(input, responseEvidence) : null;
  if (evidenceResult && (settledResult || "failed" !== evidenceResult.status))
    return console.info("[Phenom][SchoolSearch] response evidence "
      + JSON.stringify({
        captureStatus: responseEvidence?.status,
        responseCandidateCount: responseEvidence?.candidateTexts.length,
        resultStatus: evidenceResult.status,
        resultCandidateCount: evidenceResult.candidates.length
      })),
      evidenceResult;
  if (!settledResult) {
    let failedInput = getLiveSearchInput(input);
    return console.warn("[Phenom][SchoolSearch] candidates did not settle "
      + JSON.stringify({
        reason: "loading-or-empty-results",
        inputId: failedInput?.id || input.id || "",
        ariaExpanded: failedInput?.getAttribute("aria-expanded") ?? null,
        ariaControls: failedInput?.getAttribute("aria-controls") ?? null,
        ariaOwns: failedInput?.getAttribute("aria-owns") ?? null,
        initialSnapshotStatus: initialStatus,
        lastSnapshotStatus: lastSnapshotStatus,
        lastListboxId: lastListboxId,
        freshResultTransitionObserved: freshResultTransitionObserved,
        loadingCycleStarted: loadingCycleStarted,
        stableSamples: stableSamples,
        responseCaptureStatus: captureResult.captureStatus,
        responseHttpStatus: responseEvidence?.httpStatus ?? null,
        responseCandidateCount: responseEvidence?.candidateTexts.length ?? 0,
        evidenceResultStatus: evidenceResult?.status ?? null,
        evidenceResultCandidateCount: evidenceResult?.candidates.length ?? 0
      })),
      { status: "failed", candidates: [] }
  }
  if ("unavailable" !== captureResult.captureStatus
    && "inspect-unavailable" !== captureResult.captureStatus
    && "idle" !== captureResult.captureStatus)
    return { status: "failed", candidates: [] };
  let finalInput = getLiveSearchInput(input),
    finalListbox = finalInput ? findSearchListbox(finalInput) : null;
  return console.warn("[Phenom][SchoolSearch] candidates captured "
    + JSON.stringify({
      source: "visible-dom-listbox",
      inputId: finalInput?.id || "",
      listboxId: finalListbox?.id || "",
      candidateCount: settledResult.candidates.length,
      status: settledResult.status,
      stableSamples: stableSamples,
      loadingCycleStarted: loadingCycleStarted,
      responseCaptureStatus: captureResult.captureStatus
    })),
    settledResult
}
async function restoreSearchInputValue(input, value, signal) {
  let currentInput = input,
    dispatchedInputs = new WeakSet,
    result = await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        if (isAborted(signal)) return null;
        let liveInput = getLiveSearchInput(currentInput);
        if (!liveInput) return null;
        if (currentInput = liveInput,
          !dispatchedInputs.has(liveInput) || liveInput.value !== value) {
          if (isAborted(signal)
            || (setNativeInputValue(liveInput, value), isAborted(signal))
            || (liveInput.dispatchEvent(new Event("input", { bubbles: true })),
              isAborted(signal)))
            return null;
          liveInput.dispatchEvent(new Event("change", { bubbles: true })),
            dispatchedInputs.add(liveInput)
        }
        let refreshedInput = getLiveSearchInput(liveInput);
        return refreshedInput && dispatchedInputs.has(refreshedInput)
          ? (currentInput = refreshedInput,
            refreshedInput.value === value || null)
          : null
      },
      () => isAborted(signal),
      10
    );
  return true === result
}
async function typePhenomSchoolProbe(input, probeText, signal) {
  let text = String(probeText ?? "");
  if (!normalizeText(text)) return false;
  let liveInput = getLiveSearchInput(input);
  if (!liveInput || isAborted(signal) || isAborted(signal)) return false;
  if (liveInput.focus(), "" !== liveInput.value) {
    let isCleared = await clearPhenomSchoolProbe(liveInput, signal);
    if (!isCleared || isAborted(signal) || !(liveInput = getLiveSearchInput(liveInput))) return false
  }
  return !isAborted(signal)
    && (setNativeInputValue(liveInput, text),
      !isAborted(signal)
        && (liveInput.dispatchEvent(new Event("input", { bubbles: true })),
          !isAborted(signal)
            && (liveInput.dispatchEvent(new Event("change", { bubbles: true })),
              await (0, _delay.delay)(150),
              !isAborted(signal) && normalizeText(getLiveSearchInput(liveInput)?.value) === normalizeText(text))))
}
async function clearPhenomSchoolProbe(input, signal) {
  let currentInput = input;
  for (let attempt = 0; attempt < 3 && !isAborted(signal); attempt += 1) {
    let liveInput = getLiveSearchInput(currentInput);
    if (!liveInput) break;
    if (currentInput = liveInput, "" !== liveInput.value) {
      if (isAborted(signal)
        || (setNativeInputValue(liveInput, ""), isAborted(signal))
        || (liveInput.dispatchEvent(new Event("input", { bubbles: true })),
          isAborted(signal)))
        return false;
      liveInput.dispatchEvent(new Event("change", { bubbles: true }))
    }
    if (await (0, _delay.delay)(50), isAborted(signal)) break;
    let refreshedInput = getLiveSearchInput(currentInput);
    if (refreshedInput?.value === "") return true
  }
  return false
}
async function fillResolvedPhenomSchoolField(input, value, searchText = "", expectedValue = "") {
  let targetText = String(value ?? ""),
    normalizedTarget = normalizeText(targetText);
  if (!normalizedTarget) return false;
  let liveInput = getLiveSearchInput(input);
  if (!liveInput)
    return console.warn(
      "[phenom] resolved school fill failed",
      { stage: "type", reason: "live-input-missing" }
    ),
      false;
  let originalValue = liveInput.value,
    restoreAndFail = async(stage, reason, optionCount = 0) => {
      let isRestored = await restoreSearchInputValue(liveInput, originalValue);
      return console.warn("[Phenom][SchoolSearch] exact commit failed "
        + JSON.stringify({ stage: stage, optionCount: optionCount, reason: reason, restored: isRestored })),
        false
    };
  if (normalizeText(liveInput.value) === normalizedTarget) return true;
  let commitOption = async(match, shouldClearInput = false) => {
      shouldClearInput && setNativeInputValue(match.input, ""),
        simulateClick(match.option);
      let committedInput = await (0, _getTargetOrTimeoutDefault.default)(
        () => {
          let currentInput = getLiveSearchInput(match.input);
          return currentInput && normalizeText(getTypeaheadDisplayValue(currentInput)) === normalizedTarget ? currentInput : null
        },
        () => false,
        10
      );
      return null !== committedInput
    },
    currentListbox = findSearchListbox(liveInput);
  if (currentListbox && normalizeText(liveInput.value)) {
    let exactOptions = findExactOptions(currentListbox, normalizedTarget, expectedValue);
    if (console.info("[Phenom][SchoolSearch] exact commit candidate "
      + JSON.stringify({
        source: "current-search-listbox",
        inputId: liveInput.id || "",
        listboxId: currentListbox.id || "",
        optionCount: getSelectableOptions(currentListbox).length,
        exactOptionCount: exactOptions.length,
        valueCheck: !!expectedValue
      })),
      1 === exactOptions.length) {
      let isListboxCommitted = await commitOption({ input: liveInput, option: exactOptions[0] });
      return !!isListboxCommitted
        || await restoreAndFail(
          "commit",
          "exact-value-not-committed",
          getSelectableOptions(currentListbox).length
        )
    }
  }
  let searchTerms = [targetText, searchText].map(term => String(term ?? "").trim())
      .filter((term, index, terms) => term.length > 0 && terms.indexOf(term) === index),
    lastOptionCount = 0;
  for (let searchTerm of searchTerms) {
    let searchInput = getLiveSearchInput(liveInput);
    if (!searchInput) continue;
    let searchSource = normalizeText(searchTerm) === normalizedTarget ? "selected-value" : "selected-round-search";
    console.info("[Phenom][SchoolSearch] exact commit search " + JSON.stringify({ source: searchSource, inputId: searchInput.id || "" })),
      searchInput.focus(),
      setNativeInputValue(searchInput, searchTerm),
      searchInput.dispatchEvent(new Event("input", { bubbles: true })),
      searchInput.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(150);
    let searchMatch = await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        let currentInput = getLiveSearchInput(searchInput);
        if (!currentInput) return null;
        let listbox = findSearchListbox(currentInput);
        if (!listbox) return null;
        let selectableOptions = getSelectableOptions(listbox);
        lastOptionCount = selectableOptions.length;
        let matchingOptions = findExactOptions(listbox, normalizedTarget, expectedValue);
        return 1 === matchingOptions.length
          ? {
            input: currentInput,
            option: matchingOptions[0],
            optionCount: selectableOptions.length
          }
          : null
      },
      () => false,
      25
    );
    if (!searchMatch) {
      console.info("[Phenom][SchoolSearch] exact commit search result "
        + JSON.stringify({
          source: searchSource,
          inputId: searchInput.id || "",
          optionCount: lastOptionCount,
          exactOptionCount: 0
        }));
      continue
    }
    console.info("[Phenom][SchoolSearch] exact commit search result "
      + JSON.stringify({
        source: searchSource,
        inputId: searchMatch.input.id || "",
        optionCount: searchMatch.optionCount,
        exactOptionCount: 1
      }));
    let isSearchCommitted = await commitOption(searchMatch, true);
    if (isSearchCommitted) return true;
    return await restoreAndFail("commit", "exact-value-not-committed", searchMatch.optionCount)
  }
  return await restoreAndFail("options", "unique-exact-missing", lastOptionCount)
}
async function fillSearchField(input, value, options) {
  let textValue = String(value ?? "").trim();
  if (!textValue) return false;
  let logFailure = (message, details, redactedDetails) => {
    console.warn(message, options?.redactValues === true ? redactedDetails : details)
  };
  input.focus(),
    setNativeInputValue(input, textValue),
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true }));
  let listbox = await (0, _getTargetOrTimeoutDefault.default)(
    () => {
      let ownedListboxId = input.getAttribute("aria-owns");
      if (ownedListboxId) {
        let ownedListbox = document.getElementById(ownedListboxId);
        if (ownedListbox && "listbox" === ownedListbox.getAttribute("role")) return ownedListbox
      }
      let typeaheadRoot = input.closest(".rbt");
      if (typeaheadRoot) {
        let menu = typeaheadRoot.querySelector('[role="listbox"], .rbt-menu');
        if (menu) return menu
      }
      return document.querySelector('[role="listbox"].show, .rbt-menu.dropdown-menu.show, [role="listbox"]')
    },
    () => false,
    25
  );
  if (!listbox) {
    if (blurElement(input), isTypeaheadInput(input))
      return logFailure(
        "[phenom] search input listbox not found",
        { value: textValue, currentValue: getTypeaheadDisplayValue(input) },
        { stage: "options", reason: "listbox-not-found", optionCount: 0 }
      ),
        false;
    let isCommittedWithoutListbox = await waitForTypeaheadCommit(input, textValue);
    return isCommittedWithoutListbox
      || logFailure(
        "[phenom] search input did not commit without listbox",
        { value: textValue, currentValue: getTypeaheadDisplayValue(input) },
        { stage: "commit", reason: "value-not-committed", optionCount: 0 }
      ),
      isCommittedWithoutListbox
  }
  await (0, _delay.delay)(150);
  let optionElements = Array.from(listbox.querySelectorAll('[role="option"], .dropdown-item'))
    .filter(option => normalizeText(option.textContent).length > 0);
  if (0 === optionElements.length)
    return logFailure(
      "[phenom] search input has no options",
      { value: textValue },
      { stage: "options", reason: "no-options", optionCount: 0 }
    ),
      false;
  let matchedOption = (0, _choiceMatch.findExactChoice)(optionElements, textValue, option => option.textContent);
  if (!matchedOption)
    return logFailure(
      "[phenom] search option not matched",
      {
        value: textValue,
        options: optionElements.map(option => option.textContent?.trim() || "")
      },
      {
        stage: "options",
        reason: "option-not-matched",
        optionCount: optionElements.length
      }
    ),
      false;
  let matchedText = matchedOption.textContent?.trim() || "";
  matchedOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(30),
    matchedOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window })),
    matchedOption.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(150),
    blurElement(input);
  let isCommitted = await waitForTypeaheadCommit(input, textValue, matchedText);
  return isCommitted
    || logFailure("[phenom] search option did not commit", {
      value: textValue,
      matchedOption: matchedText,
      currentValue: getTypeaheadDisplayValue(input)
    }, {
      stage: "commit",
      reason: "option-not-committed",
      optionCount: optionElements.length
    }),
    isCommitted
}
function detectDateFormatToken(formatText) {
  if (!formatText) return;
  let formatMatch = formatText.match(/\b(?:YYYY-MM-DD|YYYY\/MM\/DD|MM\/DD\/YYYY|MM\/YYYY|YYYY)\b/i);
  return formatMatch?.[0]?.toUpperCase()
}
function isMonthYearFormat(formatText) {
  return "MM/YYYY" === detectDateFormatToken(formatText)
}
function isYearOnlyFormat(formatText) {
  return "YYYY" === detectDateFormatToken(formatText)
}
function parseDateValue(rawValue) {
  let trimmedValue = String(rawValue ?? "").trim();
  if (!trimmedValue) return null;
  let parsedDate = (0, _dayjsDefault.default)(
    trimmedValue,
    [
      "YYYY-MM-DD", "YYYY/MM/DD", "YYYY/M/D", "MM/DD/YYYY", "M/D/YYYY", "MM/YYYY", "M/YYYY", "YYYY-MM",
      "YYYY/M", "YYYY/MM", "MMM YYYY", "MMMM YYYY", "YYYY"
    ],
    true
  );
  return parsedDate.isValid() ? parsedDate : null
}
function normalizeDateValue(rawValue, preferredFormat) {
  let trimmedValue = String(rawValue ?? "").trim();
  if (!trimmedValue) return "";
  if ("current" === normalizeText(trimmedValue)) return "current";
  let parsedDate = parseDateValue(trimmedValue);
  return parsedDate
    ? isMonthYearFormat(preferredFormat)
      ? /^\d{4}$/.test(trimmedValue) ? `01/${trimmedValue}` : parsedDate.format("MM/YYYY")
      : "MM/DD/YYYY" === detectDateFormatToken(preferredFormat)
        ? /^\d{4}$/.test(trimmedValue) ? `01/01/${trimmedValue}` : parsedDate.format("MM/DD/YYYY")
        : isYearOnlyFormat(preferredFormat)
          ? parsedDate.format("YYYY")
          : /^\d{4}$/.test(trimmedValue)
            ? `${trimmedValue}-01-01`
            : /^\d{4}-\d{2}$/.test(trimmedValue) ? `${trimmedValue}-01` : parsedDate.format("YYYY-MM-DD")
    : trimmedValue
}
function getDateValueDebugInfo(rawValue) {
  let trimmedValue = String(rawValue ?? "").trim(),
    parsedDate = parseDateValue(trimmedValue);
  return {
    present: "" !== trimmedValue,
    length: trimmedValue.length,
    parsed: parsedDate ? {
      year: parsedDate.year(),
      month: parsedDate.month() + 1,
      day: parsedDate.date()
    } : null
  }
}
function getDateInputDebugInfo(input) {
  let currentInput = resolveTextInput(input);
  return {
    inputId: input.id,
    inputName: input.name,
    connected: input.isConnected,
    currentInputId: currentInput?.id || "",
    currentInputName: currentInput?.name || "",
    currentValue: getDateValueDebugInfo(currentInput?.value)
  }
}
async function openDatePickerPopper(input) {
  return input.focus(),
    input.click(),
    await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        let currentInput = resolveTextInput(input);
        if (!currentInput) return null;
        let calendarWidget = currentInput.closest(".calendar-widget") || currentInput.closest(".react-datepicker-wrapper")?.parentElement;
        return calendarWidget
          ? calendarWidget.querySelector(".react-datepicker-popper")
          : document.querySelector(".react-datepicker-popper")
      },
      () => false,
      25
    )
}
function getRangeSelect(popper) {
  return popper.querySelector(".range-select, .react-datepicker__year-select")
}
function getYearSelect(popper) {
  return popper.querySelector(".react-datepicker__year-select")
    || Array.from(popper.querySelectorAll(".range-select"))
      .find(select => Array.from(select.options).some(option => /^\d{4}$/.test(option.value)))
    || null
}
function getMonthSelect(popper) {
  return popper.querySelector(".react-datepicker__month-select")
    || Array.from(popper.querySelectorAll(".range-select"))
      .find(select => Array.from(select.options)
        .some(option => /^(january|february|march|april|may|june|july|august|september|october|november|december)$/i.test(option.value)))
    || null
}
function selectNativeOptionByValue(select, optionValue) {
  let matchedOption = Array.from(select.options).find(option => option.value === optionValue);
  return !!matchedOption
    && (select.value = matchedOption.value,
      matchedOption.selected = true,
      select.dispatchEvent(new Event("input", { bubbles: true })),
      select.dispatchEvent(new Event("change", { bubbles: true })),
      true)
}
function getSelectYearRange(select) {
  let years = Array.from(select.options).map(option => Number(option.value)).filter(year => Number.isFinite(year));
  return 0 === years.length ? null : { minYear: Math.min(...years), maxYear: Math.max(...years) }
}
async function clickPopperNavigationButton(popper, direction) {
  let labelPattern = "previous" === direction ? /previous/i : /next/i,
    navigationButton = Array
      .from(popper.querySelectorAll("button"))
      .filter(button => !button.disabled)
      .find(candidateButton => labelPattern.test(candidateButton.getAttribute("aria-label") || ""));
  return !!navigationButton
    && (simulateClick(navigationButton),
      navigationButton.click(),
      await (0, _delay.delay)(150),
      true)
}
async function selectYearInRangeSelect(popper, yearText) {
  let targetYear = Number(yearText);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    let rangeSelect = getRangeSelect(popper);
    if (!rangeSelect) return true;
    let matchedOption = Array.from(rangeSelect.options).find(option => option.value === yearText);
    if (matchedOption)
      return rangeSelect.value = yearText,
        matchedOption.selected = true,
        rangeSelect.dispatchEvent(new Event("input", { bubbles: true })),
        rangeSelect.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(150),
        true;
    let yearRange = getSelectYearRange(rangeSelect);
    if (!yearRange || !Number.isFinite(targetYear)) break;
    let navigated = targetYear < yearRange.minYear
      ? await clickPopperNavigationButton(popper, "previous")
      : targetYear > yearRange.maxYear && await clickPopperNavigationButton(popper, "next");
    if (!navigated) break
  }
  return false
}
async function waitForMonthYearCommit(input, targetDate) {
  let isCommitted = () => {
      let currentValue = String(resolveTextInput(input)?.value ?? "").trim();
      if (!currentValue || /^\d{4}$/.test(currentValue)) return false;
      let parsedValue = parseDateValue(currentValue);
      return !!parsedValue && parsedValue.isSame(targetDate, "month")
    },
    conditionMet = await (0, _observer.waitForCondition)(
      isCommitted,
      { timeout: 900, interval: 50, observeTarget: document.body }
    );
  return !!conditionMet && (await (0, _delay.delay)(100), isCommitted())
}
async function typeMonthYearValue(input, dateText, targetDate) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    attempt > 0 && await (0, _delay.delay)(250);
    let currentInput = resolveTextInput(input);
    if (!currentInput) break;
    if (currentInput.focus(),
      setNativeInputValue(currentInput, dateText),
      dispatchValueEvents(currentInput),
      blurElement(resolveTextInput(currentInput)),
      await waitForMonthYearCommit(input, targetDate)) return true
  }
  return false
}
async function fillMonthYearDatePicker(input, dateText) {
  let targetDate = parseDateValue(dateText);
  if (!targetDate)
    return console.warn(
      "[phenom][date-debug] month-year parse failed",
      { ...getDateInputDebugInfo(input), target: getDateValueDebugInfo(dateText) }
    ),
      false;
  let popper = await openDatePickerPopper(input);
  if (!popper)
    return console.warn(
      "[phenom][date-debug] month-year popper missing",
      { ...getDateInputDebugInfo(input), target: getDateValueDebugInfo(dateText) }
    ),
      await typeMonthYearValue(input, dateText, targetDate);
  let targetYear = String(targetDate.year()),
    monthIndex = targetDate.month(),
    monthName = targetDate.format("MMMM"),
    monthShortName = targetDate.format("MMM");
  recordPhenomDateDebug("month-year picker opened", {
    ...getDateInputDebugInfo(input),
    target: getDateValueDebugInfo(dateText),
    popperInSameWidget: input.closest(".calendar-widget")?.contains(popper) === true
  });
  let yearSelected = await selectYearInRangeSelect(popper, targetYear);
  if (!yearSelected) {
    let yearSelect = getRangeSelect(popper);
    return console.warn("[phenom] month-year datepicker year not available", {
      value: dateText,
      year: targetYear,
      years: yearSelect ? Array.from(yearSelect.options).map(option => option.value) : []
    }),
      await typeMonthYearValue(input, dateText, targetDate)
  }
  let monthOption = await (0, _getTargetOrTimeoutDefault.default)(
    () => {
      let monthByClass = popper.querySelector(`.react-datepicker__month-text.react-datepicker__month-${monthIndex}:not(.react-datepicker__month-text--disabled)`);
      return monthByClass
        || Array.from(popper.querySelectorAll(".react-datepicker__month-text"))
          .find(monthCell => {
            let cellText = normalizeText(monthCell.textContent),
              cellAriaLabel = normalizeText(monthCell.getAttribute("aria-label"));
            return (cellText === normalizeText(monthShortName) || cellText === normalizeText(monthName))
              && (!cellAriaLabel || cellAriaLabel.includes(targetYear))
          })
        || null
    },
    () => false,
    20
  );
  if (!monthOption)
    return console.warn("[phenom][date-debug] month option missing", {
      ...getDateInputDebugInfo(input),
      target: getDateValueDebugInfo(dateText),
      monthIndex: monthIndex,
      monthName: monthName
    }),
      await typeMonthYearValue(input, dateText, targetDate);
  simulateClick(monthOption),
    monthOption.click(),
    await (0, _delay.delay)(180),
    blurElement(resolveTextInput(input));
  let committed = await waitForMonthYearCommit(input, targetDate);
  return recordPhenomDateDebug("month-year selection readback", {
    ...getDateInputDebugInfo(input),
    target: getDateValueDebugInfo(dateText),
    committed: committed
  }),
    !!committed || await typeMonthYearValue(input, dateText, targetDate)
}
function getEnabledYearCells(popper) {
  return Array.from(popper.querySelectorAll(".react-datepicker__year-text"))
    .filter(cell => !cell.classList.contains("react-datepicker__year-text--disabled"))
}
function getVisibleYearRange(popper) {
  let years = getEnabledYearCells(popper)
    .map(cell => Number(normalizeText(cell.textContent)))
    .filter(year => Number.isFinite(year));
  return 0 === years.length ? null : { minYear: Math.min(...years), maxYear: Math.max(...years) }
}
async function navigateYearPickerPage(popper, direction) {
  let labelPattern = "previous" === direction ? /previous year/i : /next year/i,
    navigationButton = Array
      .from(popper.querySelectorAll("button"))
      .filter(button => !button.disabled)
      .find(candidateButton => labelPattern.test(candidateButton.getAttribute("aria-label") || ""));
  if (!navigationButton) return false;
  let previousRange = getVisibleYearRange(popper);
  return !!previousRange
    && (navigationButton.click(),
      await (0, _observer.waitForCondition)(
        () => {
          let currentRange = getVisibleYearRange(popper);
          return null != currentRange
            && (currentRange.minYear !== previousRange.minYear || currentRange.maxYear !== previousRange.maxYear)
        },
        { timeout: 450, interval: 20, observeTarget: popper }
      ))
}
async function findYearPickerCell(popper, targetYearText) {
  let targetYear = Number(targetYearText);
  for (let attempt = 0; attempt < 16; attempt += 1) {
    let yearCell = getEnabledYearCells(popper).find(cell => normalizeText(cell.textContent) === targetYearText);
    if (yearCell) return yearCell;
    let visibleRange = getVisibleYearRange(popper);
    if (!visibleRange || !Number.isFinite(targetYear)) break;
    let direction = targetYear < visibleRange.minYear ? "previous" : targetYear > visibleRange.maxYear ? "next" : null;
    if (!direction) break;
    let moved = await navigateYearPickerPage(popper, direction);
    if (recordPhenomDateDebug("year range navigation", {
      targetYear: targetYearText,
      direction: direction,
      attempt: attempt + 1,
      visibleRange: visibleRange,
      moved: moved
    }),
      !moved)
      break
  }
  return null
}
async function fillYearDatePicker(input, dateText) {
  let parsedDate = parseDateValue(dateText);
  if (!parsedDate) return await fillInputTextField(input, dateText);
  let targetYear = String(parsedDate.year()),
    popper = await openDatePickerPopper(input);
  if (!popper) return await fillInputTextField(input, targetYear);
  recordPhenomDateDebug("year picker opened", {
    ...getDateInputDebugInfo(input),
    target: getDateValueDebugInfo(targetYear),
    popperInSameWidget: input.closest(".calendar-widget")?.contains(popper) === true
  });
  let yearCell = await findYearPickerCell(popper, targetYear);
  if (!yearCell) {
    let visibleYears = Array.from(popper.querySelectorAll(".react-datepicker__year-text"))
      .map(cell => normalizeText(cell.textContent));
    return recordPhenomDateDebug("year option missing", {
      ...getDateInputDebugInfo(input),
      targetYear: targetYear,
      visibleYears: visibleYears,
      previousButtonPresent: Array.from(popper.querySelectorAll("button"))
        .some(button => /previous year/i.test(button.getAttribute("aria-label") || "")),
      nextButtonPresent: Array.from(popper.querySelectorAll("button"))
        .some(candidateButton => /next year/i.test(candidateButton.getAttribute("aria-label") || ""))
    }),
      await fillInputTextField(input, targetYear)
  }
  simulateClick(yearCell), yearCell.click(), blurElement(input);
  let committed = await (0, _observer.waitForCondition)(
    () => normalizeText(resolveTextInput(input)?.value) === targetYear,
    { timeout: 900, interval: 50, observeTarget: document.body }
  );
  return recordPhenomDateDebug("year selection readback", {
    ...getDateInputDebugInfo(input),
    target: getDateValueDebugInfo(targetYear),
    committed: committed
  }),
    !!committed || await fillInputTextField(input, targetYear)
}
async function fillDateField(input, rawValue, preferredFormat) {
  let originalInput = input,
    currentInput = resolveTextInput(originalInput);
  if (!currentInput)
    return console.warn("[phenom][date-debug] current date input missing", {
      inputId: originalInput.id,
      inputName: originalInput.name,
      previousInputConnected: originalInput.isConnected
    }),
      false;
  input = currentInput;
  let normalizedValue = normalizeDateValue(rawValue, preferredFormat);
  if (recordPhenomDateDebug("fill start", {
    ...getDateInputDebugInfo(input),
    inputReacquired: input !== originalInput,
    previousInputConnected: originalInput.isConnected,
    preferredFormat: preferredFormat,
    mode: isMonthYearFormat(preferredFormat) ? "month-year" : isYearOnlyFormat(preferredFormat) ? "year" : "date",
    source: getDateValueDebugInfo(rawValue),
    target: getDateValueDebugInfo(normalizedValue)
  }),
    !normalizedValue)
    return console.warn(
      "[phenom][date-debug] normalized value empty",
      { ...getDateInputDebugInfo(input), preferredFormat: preferredFormat }
    ),
      false;
  if ("current" === normalizeText(normalizedValue)) {
    let fieldset = input.closest("fieldset[id]"),
      currentlyWorkHereCheckbox = fieldset?.querySelector('input[type="checkbox"][id*="currentlyWorkHere"]');
    return !!currentlyWorkHereCheckbox
      && (await setCheckboxChecked(currentlyWorkHereCheckbox, true),
        await (0, _observer.waitForCondition)(
          () => isCheckboxChecked(currentlyWorkHereCheckbox),
          { timeout: 900, interval: 50, observeTarget: fieldset || document.body }
        ))
  }
  if (isMonthYearFormat(preferredFormat)) return await fillMonthYearDatePicker(input, normalizedValue);
  if (isYearOnlyFormat(preferredFormat)) return await fillYearDatePicker(input, normalizedValue);
  let targetDate = parseDateValue(normalizedValue);
  if (!targetDate) return await fillInputTextField(input, normalizedValue);
  let targetYear = String(targetDate.year()),
    monthIndex = targetDate.month(),
    dayOfMonth = targetDate.date(),
    popper = await openDatePickerPopper(input);
  if (!popper) return await fillInputTextField(input, normalizedValue);
  let yearSelect = getYearSelect(popper);
  if (yearSelect) {
    let yearSelected = selectNativeOptionByValue(yearSelect, targetYear);
    if (!yearSelected) return await fillInputTextField(input, normalizedValue);
    await (0, _delay.delay)(120)
  }
  let monthSelect = getMonthSelect(popper);
  if (monthSelect) {
    let monthValue = null != monthSelect.querySelector(`option[value="${monthIndex}"]`) ? String(monthIndex) : targetDate.format("MMMM"),
      monthSelected = selectNativeOptionByValue(monthSelect, monthValue);
    if (!monthSelected) return await fillInputTextField(input, normalizedValue);
    await (0, _delay.delay)(120)
  }
  let dayClassName = `react-datepicker__day--${String(dayOfMonth).padStart(3, "0")}`,
    dayCell = await (0, _getTargetOrTimeoutDefault.default)(
      () => popper.querySelector(`.${dayClassName}:not(.react-datepicker__day--outside-month):not(.react-datepicker__day--disabled)`),
      () => false,
      20
    );
  if (dayCell) {
    dayCell.click(), await (0, _delay.delay)(150), input.blur();
    let isDayCommitted = () => {
        let currentValue = resolveTextInput(input)?.value,
          parsedValue = currentValue ? parseDateValue(currentValue) : null;
        return !!parsedValue && parsedValue.isSame(targetDate, "day")
      },
      conditionMet = await (0, _observer.waitForCondition)(
        isDayCommitted,
        { timeout: 900, interval: 50, observeTarget: document.body }
      );
    if (conditionMet && (await (0, _delay.delay)(100), isDayCommitted())) return true
  }
  return await fillInputTextField(input, normalizedValue)
}
async function fillSelectField(rule, answer) {
  let answerText = String(answer ?? "").trim();
  if (!answerText) return false;
  let selectElement = resolveSelectElement(rule, null);
  if (!selectElement) return false;
  let matchedOption = findBestNativeSelectOption(Array.from(selectElement.options), answerText, rule.label);
  if (!matchedOption)
    return console.warn("[phenom] select option not matched", {
      label: rule.label,
      value: answerText,
      options: Array.from(selectElement.options)
        .map(option => ({ value: option.value, text: option.textContent?.trim() || "" }))
    }),
      false;
  await selectNativeOption(selectElement, matchedOption);
  let committed = await waitForSelectCommit(rule, selectElement, matchedOption);
  if (!committed) {
    let refreshedSelect = resolveSelectElement(rule, selectElement);
    if (refreshedSelect) {
      let retryOption = findBestNativeSelectOption(Array.from(refreshedSelect.options), answerText, rule.label);
      retryOption
        && (await selectNativeOption(refreshedSelect, retryOption),
          committed = await waitForSelectCommit(rule, refreshedSelect, retryOption))
    }
  }
  return committed
    || console.warn("[phenom] select option did not commit", {
      label: rule.label,
      value: answerText,
      matchedOption: { value: matchedOption.value, text: matchedOption.textContent?.trim() || "" },
      currentValue: resolveSelectElement(rule, selectElement)?.value || ""
    }),
    committed
}
async function fillRadioGroupField(rule, answer) {
  let radioParent = rule.$radioParent;
  if (!radioParent) return false;
  let answerText = String(answer ?? "").trim();
  if (!answerText) return false;
  let matchedRadio = Array.from(radioParent.querySelectorAll('input[type="radio"]'))
    .find(radio => !radio.disabled
      && !radio.matches?.(":disabled")
      && "true" !== radio.getAttribute("aria-disabled")
      && isRadioOptionMatch(radio, answerText));
  if (!matchedRadio)
    return console.warn("[phenom] radio option not matched", {
      label: rule.label,
      value: answerText,
      options: Array.from(radioParent.querySelectorAll('input[type="radio"]'))
        .map(radioInput => ({
          label: getRadioLabelText(radioInput),
          value: radioInput.value,
          ariaLabel: radioInput.getAttribute("aria-label") || ""
        }))
    }),
      false;
  await clickRadio(matchedRadio);
  let committed = await waitForRadioCommit(matchedRadio);
  if (!committed) {
    let reacquiredRadio = resolveRadioInput(matchedRadio);
    reacquiredRadio && (await clickRadio(reacquiredRadio),
      committed = await waitForRadioCommit(reacquiredRadio))
  }
  return committed
    || console.warn("[phenom] radio option did not commit", {
      label: rule.label,
      value: answerText,
      matchedOption: {
        label: getRadioLabelText(matchedRadio),
        value: matchedRadio.value,
        ariaLabel: matchedRadio.getAttribute("aria-label") || ""
      }
    }),
    committed
}
async function fillCheckboxField(rule, answers) {
  let normalizedAnswers = new Set(answers.map(answer => normalizeText(answer))),
    checkboxes = rule.$checkboxs?.filter(checkboxNode => checkboxNode instanceof HTMLInputElement)
      ?? Array.from((rule.$input ?? document).querySelectorAll('input[type="checkbox"]'));
  if (0 === checkboxes.length || 0 === normalizedAnswers.size) return false;
  let hasTruthyAnswer = answers.some(answerItem => isTruthyAnswer(answerItem)),
    hasFalsyAnswer = answers.some(answerEntry => isFalsyAnswer(answerEntry)),
    singleCheckbox = 1 === checkboxes.length ? checkboxes[0] : null;
  if (singleCheckbox) {
    let checkboxContext = { label: rule.label, consent: isConsentCheckbox(singleCheckbox) },
      optionLabel = normalizeText(getCheckboxLabelText(singleCheckbox)),
      ruleLabel = normalizeText(rule.label),
      labelMatched = Array.from(normalizedAnswers)
        .some(normalizedAnswer => {
          if (!normalizedAnswer) return false;
          let labelCandidates = [optionLabel, ruleLabel].filter(Boolean);
          return labelCandidates.some(labelCandidate => normalizedAnswer === labelCandidate || (0, _choiceMatch.isExactChoiceMatch)(labelCandidate, normalizedAnswer))
        }),
      explicitState = !!hasTruthyAnswer || !hasFalsyAnswer && null,
      desiredChecked = explicitState ?? (!!labelMatched || null);
    if (null === desiredChecked)
      return console.warn(
        "[phenom] single checkbox value not matched",
        { label: rule.label, value: answers, option: optionLabel || ruleLabel }
      ),
        false;
    let resolvedCheckbox = resolveCheckboxInput(singleCheckbox, checkboxContext);
    if (!resolvedCheckbox) return false;
    let isInDesiredState = targetCheckbox => checkboxContext.consent
      ? isCheckboxStateCommitted(targetCheckbox, desiredChecked)
      : hasCheckboxState(targetCheckbox, desiredChecked);
    isInDesiredState(resolvedCheckbox) || await setCheckboxChecked(resolvedCheckbox, desiredChecked, checkboxContext);
    let checkboxCommitted = await (0, _observer.waitForCondition)(
      () => {
        let refreshedCheckbox = resolveCheckboxInput(resolvedCheckbox, checkboxContext);
        return !!refreshedCheckbox && isInDesiredState(refreshedCheckbox)
      },
      { timeout: 900, interval: 50, observeTarget: document.body }
    );
    return checkboxCommitted
      || console.warn("[phenom] single checkbox did not commit", {
        label: rule.label,
        value: answers,
        checked: isCheckboxChecked(resolveCheckboxInput(resolvedCheckbox, checkboxContext))
      }),
      checkboxCommitted
  }
  for (let expectedAnswer of normalizedAnswers) {
    if (!expectedAnswer) return false;
    let matchingCheckboxes = checkboxes.filter(checkboxInput => {
      if (checkboxInput.disabled
        || checkboxInput.matches?.(":disabled")
        || "true" === checkboxInput.getAttribute("aria-disabled"))
        return false;
      let checkboxTexts = [getCheckboxLabelText(checkboxInput), checkboxInput.value, checkboxInput.getAttribute("aria-label")].map(normalizeText)
        .filter(Boolean);
      return checkboxTexts.some(checkboxText => (0, _choiceMatch.isExactChoiceMatch)(checkboxText, expectedAnswer))
    });
    if (1 !== matchingCheckboxes.length) return false
  }
  let matchedCount = 0, matchedCheckboxes = [];
  for (let checkbox of checkboxes) {
    let checkboxLabel = normalizeText(getCheckboxLabelText(checkbox)),
      lookupContext = { label: checkboxLabel, consent: isConsentCheckbox(checkbox) },
      checkboxValue = normalizeText(checkbox.value),
      checkboxAriaLabel = normalizeText(checkbox.getAttribute("aria-label")),
      checkboxCandidates = [checkboxLabel, checkboxValue, checkboxAriaLabel].filter(Boolean),
      isMatched = checkboxCandidates.some(candidateText => normalizedAnswers.has(candidateText))
        || Array.from(normalizedAnswers)
          .some(expected => checkboxCandidates.some(candidateValue => (0, _choiceMatch.isExactChoiceMatch)(candidateValue, expected)));
    if (isMatched) {
      matchedCount += 1, matchedCheckboxes.push(checkbox);
      let liveCheckbox = resolveCheckboxInput(checkbox, lookupContext);
      !liveCheckbox
        || (lookupContext.consent ? isCheckboxStateCommitted(liveCheckbox, true) : isCheckboxChecked(liveCheckbox))
        || await setCheckboxChecked(liveCheckbox, true, lookupContext)
    }
    blurElement(resolveCheckboxInput(checkbox, lookupContext))
  }
  if (0 === matchedCount)
    return console.warn("[phenom] checkbox options not matched", {
      label: rule.label,
      value: answers,
      options: checkboxes.map(optionCheckbox => ({
        label: getCheckboxLabelText(optionCheckbox),
        value: optionCheckbox.value,
        ariaLabel: optionCheckbox.getAttribute("aria-label") || ""
      }))
    }),
      false;
  let allCommitted = await (0, _observer.waitForCondition)(
    () => matchedCheckboxes.every(selectedCheckbox => {
      let liveSelected = resolveCheckboxInput(selectedCheckbox, { label: getCheckboxLabelText(selectedCheckbox) });
      return !!liveSelected
        && (isConsentCheckbox(liveSelected) ? isCheckboxStateCommitted(liveSelected, true) : isCheckboxChecked(liveSelected))
    }),
    { timeout: 900, interval: 50, observeTarget: document.body }
  );
  return allCommitted
    || console.warn("[phenom] checkbox options did not commit", {
      label: rule.label,
      value: answers,
      selected: matchedCheckboxes
        .map(selectedItem => resolveCheckboxInput(selectedItem, { label: getCheckboxLabelText(selectedItem) }))
        .filter(resolvedItem => !!resolvedItem && isCheckboxChecked(resolvedItem))
        .map(checkedItem => getCheckboxLabelText(checkedItem))
    }),
    allCommitted
}
function getContinueButton() {
  let formRoot = (0, _rules.getFormRoot)();
  if (!formRoot) return null;
  let candidateButtons = Array.from(formRoot.querySelectorAll(_rules.CONTINUE_BUTTON_SELECTOR));
  return candidateButtons.find(button => {
      if (!(button instanceof HTMLElement)
        || button.closest("#tailorit-helper-id")
        || button.disabled
        || !(0, _rules.isActuallyVisible)(button))
        return false;
      let buttonText = normalizeText(button.textContent || button.getAttribute("value") || ""),
        ariaLabel = normalizeText(button.getAttribute("aria-label") || ""),
        buttonId = normalizeText(button.getAttribute("id") || "");
      return "next" === buttonId
        || "continue" === ariaLabel
        || "next" === buttonText
        || "continue" === buttonText
        || "submit" === buttonText
        || "apply" === buttonText
    })
    ?? null
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  await waitForResumeUploadControls(),
    await deleteExistingResume();
  let fileInput = await waitForResumeFileInput();
  if (!fileInput || !updateFieldRequiredStatus || !updateFilledProgress)
    return console.log("[phenom] resume upload aborted: missing input or callbacks", {
      hasFileInput: !!fileInput,
      hasUpdateFieldRequiredStatus: !!updateFieldRequiredStatus,
      hasUpdateFilledProgress: !!updateFilledProgress
    }),
      { uploaded: false, parserReady: false };
  let parserBaseline = captureCiscoPhenomResumeParserBaseline();
  console.log("[phenom] resume upload start", {
    inputConnected: fileInput.isConnected,
    inputDisabled: fileInput.disabled,
    inputDisplay: window.getComputedStyle(fileInput).display,
    hasUploadedStateBefore: hasUploadedResume(),
    triggerButtonClick: false
  }),
    fileInput.focus(),
    await suppressPhenomUploadSuccessAlert(),
    await (0, _dom.uploadFiles)(
      fileInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV"
    ),
    fileInput.dispatchEvent(new Event("input", { bubbles: true })),
    fileInput.dispatchEvent(new Event("blur", { bubbles: true })),
    blurElement(fileInput);
  let uploadSettled = await (0, _observer.waitForCondition)(
      () => hasUploadedResume() || !!(fileInput.files && fileInput.files.length > 0),
      { timeout: 5e3, interval: 100, observeTarget: document.body }
    ),
    hasSelectedFile = !!(fileInput.files && fileInput.files.length > 0),
    uploadSucceeded = hasUploadedResume() || hasSelectedFile;
  if (console.log("[phenom] resume upload settled", {
    uploadSettled: uploadSettled,
    uploadSucceeded: uploadSucceeded,
    hasWrapper: !!getResumeUploadWrapper(),
    hasButton: !!getResumeUploadButton(),
    hasInput: !!fileInput,
    inputFileCount: fileInput.files?.length ?? 0,
    hasSelectedFile: hasSelectedFile,
    hasUploadedLink: !!getResumeDownloadLink(),
    hasDeleteButton: !!getResumeDeleteButton()
  }),
    !uploadSucceeded)
    return console.log("[phenom] resume upload did not reach uploaded DOM state"),
      { uploaded: false, parserReady: false };
  let parserReady = !parserBaseline || await waitForCiscoPhenomResumeParserToSettle(parserBaseline);
  return parserReady || console.warn("[phenom] resume upload completed before Cisco parser was ready"),
    { uploaded: true, parserReady: parserReady }
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  await waitForCoverLetterFileInput();
  let fileInput = getCoverLetterFileInputSync();
  if (!fileInput || !updateFieldRequiredStatus || !updateFilledProgress)
    return console.log("[phenom] cover letter upload aborted: missing input or callbacks", {
      hasFileInput: !!fileInput,
      hasUpdateFieldRequiredStatus: !!updateFieldRequiredStatus,
      hasUpdateFilledProgress: !!updateFilledProgress
    }),
      false;
  let stateBeforeUpload = getCoverLetterAttachmentState(),
    uploadPayload = getPhenomCoverLetterUploadPayload(coverLetter),
    coverLetterDataTransfer = await (0, _answer.fetchCoverLetterPdfAsBlob)(uploadPayload),
    uploadedFileName = getSelectedFileName(coverLetterDataTransfer) || uploadPayload.coverLetterName;
  fileInput.focus(),
    await suppressPhenomUploadSuccessAlert(),
    await (0, _dom.uploadFiles)(
      fileInput,
      coverLetterDataTransfer,
      () => undefined,
      () => undefined,
      "Cover Letter"
    ),
    fileInput.dispatchEvent(new Event("input", { bubbles: true })),
    fileInput.dispatchEvent(new Event("blur", { bubbles: true })),
    blurElement(fileInput);
  let uploadSettled = await (0, _observer.waitForCondition)(
      () => hasCoverLetterUploadUpdated(uploadedFileName, stateBeforeUpload),
      { timeout: 5e3, interval: 100, observeTarget: document.body }
    ),
    hasSelectedFile = !!(fileInput.files && fileInput.files.length > 0),
    uploadSucceeded = hasCoverLetterUploadUpdated(uploadedFileName, stateBeforeUpload);
  return (console.log("[phenom] cover letter upload settled", {
    uploadSettled: uploadSettled,
    uploadSucceeded: uploadSucceeded,
    hasInput: !!fileInput,
    inputFileCount: fileInput.files?.length ?? 0,
    hasSelectedFile: hasSelectedFile,
    hasUploadedLink: !!getCoverLetterDownloadLink(),
    hasDeleteButton: !!getCoverLetterDeleteButton()
  }),
    uploadSucceeded)
    ? (updateFieldRequiredStatus({
      label: "Cover Letter",
      required: "required" === getCoverLetterFieldStatus(),
      type: "file"
    }),
      updateFilledProgress("Cover Letter"),
      await (0, _delay.delay)(200),
      true)
    : (console.log("[phenom] cover letter upload did not reach uploaded DOM state"),
      false)
}
function countCompositeSections(container) {
  return (0, _rules.getCompositeItemFieldsets)(container).length
}
async function ensureInitialCompositeSection(fieldType) {
  let arrayContainer = (0, _rules.getArrayContainer)(fieldType);
  if (!arrayContainer || countCompositeSections(arrayContainer) > 0) return;
  let addButton = arrayContainer.querySelector(".more-actions .array-button-add");
  addButton && await addCompositeSection(arrayContainer)
}
async function addCompositeSection(container) {
  let getContainer = () => false !== container.isConnected ? container : container.id ? document.getElementById(container.id) : null,
    currentContainer = getContainer();
  if (!currentContainer) return;
  let addButton = currentContainer.querySelector(".more-actions .array-button-add");
  if (!addButton || addButton.disabled) return;
  let sectionCountBefore = countCompositeSections(currentContainer);
  addButton.click(),
    await (0, _observer.waitForCondition)(
      () => {
        let refreshedContainer = getContainer();
        return !!refreshedContainer && countCompositeSections(refreshedContainer) > sectionCountBefore
      },
      { timeout: 3e3, interval: 100, observeTarget: document.body }
    ),
    await (0, _delay.delay)(200)
}
function reorderMonthYearRangeRules(sectionRules, records) {
  return sectionRules.map((sectionRule, sectionIndex) => {
    let startDate, endDate;
    let children = sectionRule.children;
    if (!Array.isArray(children)) return sectionRule;
    let findRangeChildIndex = rangeKey => children.findIndex(child => child.type === _enums.FIELD_TYPE.DATE
        && isMonthYearFormat(child.description)
        && String(child.$input?.id || "").endsWith(`.fromTo.${rangeKey}`)),
      startIndex = findRangeChildIndex("startDate"),
      endIndex = findRangeChildIndex("endDate");
    if (startIndex < 0 || endIndex <= startIndex) return sectionRule;
    let startRule = children[startIndex],
      endRule = children[endIndex],
      currentEndDate = parseDateValue(resolveTextInput(endRule.$input)?.value || "");
    if (!currentEndDate) return sectionRule;
    let getRecordDate = dateRule => {
      let recordValue = (0, _answer.findValueInRecord)(dateRule.label, records[sectionIndex] ?? {});
      return parseDateValue(String(Array.isArray(recordValue) ? recordValue[0] : recordValue ?? ""))
    };
    try {
      startDate = getRecordDate(startRule),
        endDate = getRecordDate(endRule)
    } catch {
      return sectionRule
    }
    if (!startDate || !endDate || startDate.isAfter(endDate, "month") || !startDate.isAfter(currentEndDate, "month")) return sectionRule;
    let reorderedChildren = [...children];
    return reorderedChildren[startIndex] = endRule,
      reorderedChildren[endIndex] = startRule,
      { ...sectionRule, children: reorderedChildren }
  })
}
function getRowIdentityInputs(sectionRule, record) {
  return (sectionRule.children ?? []).flatMap(childRule => {
    if (childRule.type !== _enums.FIELD_TYPE.TEXT && childRule.type !== _enums.FIELD_TYPE.SEARCH || !("$input" in childRule)) return [];
    let input = childRule.$input;
    if (!(input instanceof HTMLInputElement) || !(input.id || input.name)) return [];
    let isIdentityField = [childRule.label, (input.id || input.name).split(".").pop()].some(identifier => /^(?:jobtitle|title|position|role|company(?:name)?|employer(?:name)?|organization)$/.test(compactText(identifier)));
    if (!isIdentityField) return [];
    let expectedValue = "";
    try {
      let recordValue = (0, _answer.findValueInRecord)(childRule.label, record);
      expectedValue = normalizeText(Array.isArray(recordValue) ? recordValue[0] : recordValue)
    } catch {}
    return [{ input: input, expected: expectedValue }]
  })
}
function rebindIdentityInputs(fieldset, identityInputs) {
  let fieldsetInputs = Array.from(fieldset.querySelectorAll("input")),
    reboundInputs = [];
  for (let{ input: trackedInput, expected: expectedValue }of identityInputs) {
    let matchingInputs = fieldsetInputs.filter(fieldsetInput => trackedInput.id ? fieldsetInput.id === trackedInput.id : fieldsetInput.name === trackedInput.name);
    if (matchingInputs.length > 1) return;
    let matchedInput = matchingInputs[0],
      trackedValue = normalizeText(trackedInput.value),
      matchedValue = normalizeText(matchedInput?.value);
    if (matchedValue !== trackedValue && (!matchedValue || matchedValue !== expectedValue)) return;
    reboundInputs.push({ input: matchedInput ?? trackedInput, expected: expectedValue })
  }
  return reboundInputs
}
function createEmploymentRowTracker(initialFieldsets, sectionRules, records) {
  let formElement = initialFieldsets[0].closest(_rules.FORM_SELECTOR),
    identityInputsByRow = sectionRules.map((sectionRule, sectionIndex) => getRowIdentityInputs(sectionRule, records[sectionIndex] ?? {})),
    knownFieldsets = initialFieldsets,
    isInvalidated = false,
    unresolvedRows = new Set,
    getRow = requestedIndex => {
      if (isInvalidated) return;
      let arrayContainer = (0, _rules.getArrayContainer)(_enums.FIELD_TYPE.EMPLOYMENT);
      if (!arrayContainer?.isConnected) return;
      let currentForm = arrayContainer.closest(_rules.FORM_SELECTOR),
        currentFieldsets = (0, _rules.getCompositeItemFieldsets)(arrayContainer);
      if (!formElement
        || currentForm !== formElement
        || 1 !== document.querySelectorAll("form.rjsf fieldset#experienceData").length
        || currentFieldsets.length !== knownFieldsets.length
        || currentFieldsets.some((candidateFieldset, candidateIndex) => candidateFieldset.id !== `experienceData[${candidateIndex}]`
          || knownFieldsets[candidateIndex].isConnected && knownFieldsets[candidateIndex] !== candidateFieldset
          || initialFieldsets[candidateIndex].isConnected && initialFieldsets[candidateIndex] !== candidateFieldset)) {
        isInvalidated = true;
        return
      }
      for (let[rowIndex, rowFieldset]of currentFieldsets.entries()) {
        if (knownFieldsets[rowIndex] === rowFieldset || unresolvedRows.has(rowIndex)) continue;
        let reboundInputs = rebindIdentityInputs(rowFieldset, identityInputsByRow[rowIndex]);
        reboundInputs ? identityInputsByRow[rowIndex] = reboundInputs : unresolvedRows.add(rowIndex)
      }
      return knownFieldsets = currentFieldsets,
        unresolvedRows.has(requestedIndex) ? undefined : currentFieldsets[requestedIndex]
    };
  return {
    getRow: getRow,
    async track(operation) {
      let mutationObserver = new MutationObserver(() => {
        getRow(0)
      });
      formElement && mutationObserver.observe(formElement, { childList: true, subtree: true });
      try {
        await operation()
      } finally {
        mutationObserver.disconnect()
      }
    }
  }
}
function isDescriptionCommitted(descriptionRule, expectedText) {
  let textarea = descriptionRule?.$input;
  return isInputValueValid(textarea) && textarea.value.trim() === expectedText.replace(/\r\n?/g, "\n")
}
async function writeEmploymentDescription(getDescriptionRule, descriptionText) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    (0, _cancellation.checkpoint)();
    let textarea = getDescriptionRule()?.$input;
    if (!isEditableInput(textarea) || !isValueValidForInput(textarea, descriptionText)) break;
    textarea.focus();
    let currentTextarea = getDescriptionRule()?.$input;
    if (!isEditableInput(currentTextarea) || !isValueValidForInput(currentTextarea, descriptionText)) break;
    for (let eventType of (setNativeInputValue(currentTextarea, descriptionText),
      ["input", "change", "blur"])) {
      if (getDescriptionRule()?.$input !== currentTextarea) break;
      currentTextarea.dispatchEvent(new Event(eventType, { bubbles: true }))
    }
    getDescriptionRule()?.$input === currentTextarea && blurElement(currentTextarea);
    let conditionMet = await (0, _observer.waitForCondition)(
      () => isDescriptionCommitted(getDescriptionRule(), descriptionText),
      { timeout: 900, observeTarget: document.body }
    );
    if (await (0, _delay.delay)(conditionMet ? 100 : 250),
      isDescriptionCommitted(getDescriptionRule(), descriptionText)) return true
  }
  return false
}
function getEmploymentOperationsWithDescriptions(sectionRules, { getRow: getRow }, records, operationConfig, callbacks) {
  let employmentRules = sectionRules,
    descriptionRules = employmentRules.map(sectionRule => sectionRule.children?.find(_rules.isPhenomEmploymentDescriptionRule)),
    fallbackDescriptionRule = descriptionRules.find(Boolean),
    canWaitForUnknownDescription = true,
    rulesWithoutDescription = employmentRules.map(rowRule => ({
      ...rowRule,
      children: rowRule.children?.filter(childRule => !_rules.isPhenomEmploymentDescriptionRule(childRule))
    })),
    focusRules = [...rulesWithoutDescription],
    employmentHooks = {
      afterRow: async(rowIndex, record, updateField) => {
        let getLiveDescriptionRule = () => {
            let rowFieldset = getRow(rowIndex);
            return rowFieldset && (0, _rules.getPhenomEmploymentDescriptionRule)(rowFieldset)
          },
          liveDescriptionRule = getLiveDescriptionRule(),
          initialDescriptionRule = descriptionRules[rowIndex],
          recordDescriptionLabel = Object.keys(record)
            .find(recordKey => "jobDescriptions" !== recordKey && (0, _answer2.isPhenomEmploymentDescriptionLabel)(recordKey)),
          descriptionRule = liveDescriptionRule ?? initialDescriptionRule ?? fallbackDescriptionRule,
          descriptionLabel = descriptionRule?.label ?? recordDescriptionLabel,
          descriptionText = descriptionLabel && (0, _answer2.getPhenomEmploymentDescription)(descriptionLabel, record),
          getVerifiedDescriptionRule = getLiveDescriptionRule,
          loaderIdle = false,
          descriptionFilled = false;
        try {
          descriptionText
            && (descriptionFilled = await (0, _cancellation.withSkip)(async() => {
              if (!await waitForPhenomLoaderIdle()) return false;
              if ((0, _cancellation.checkpoint)(),
                !(liveDescriptionRule = getLiveDescriptionRule())
                  && getRow(rowIndex)
                  && (descriptionRule || canWaitForUnknownDescription)) {
                let waitTimeout = descriptionRule ? EMPLOYMENT_DESCRIPTION_WAIT_MS : EMPLOYMENT_DESCRIPTION_PROBE_MS;
                descriptionRule || (canWaitForUnknownDescription = false),
                  await (0, _observer.waitForCondition)(
                    () => !!getLiveDescriptionRule(),
                    { timeout: waitTimeout, observeTarget: document.body }
                  ),
                  liveDescriptionRule = getLiveDescriptionRule()
              }
              if (!liveDescriptionRule) return false;
              descriptionRule = liveDescriptionRule,
                descriptionLabel = liveDescriptionRule.label,
                descriptionText = (0, _answer2.getPhenomEmploymentDescription)(descriptionLabel, record);
              let{ id: inputId, name: inputName } = liveDescriptionRule.$input;
              if (getVerifiedDescriptionRule = () => {
                let currentRule = getLiveDescriptionRule();
                if (currentRule
                  && (!inputId || currentRule.$input.id === inputId)
                  && (inputId || !inputName || currentRule.$input.name === inputName)
                  && (0, _answer2.getPhenomEmploymentDescription)(currentRule.label, record) === descriptionText)
                  return currentRule
              },
                !descriptionText)
                return false;
              let wrote = await writeEmploymentDescription(getVerifiedDescriptionRule, descriptionText);
              return loaderIdle = await waitForPhenomLoaderIdle(200),
                (0, _cancellation.checkpoint)(),
                wrote && loaderIdle && isDescriptionCommitted(getVerifiedDescriptionRule(), descriptionText)
            }))
        } catch (error) {
          throw error instanceof _cancellation.SkippedError
            && descriptionLabel
            && updateField(descriptionLabel, descriptionText, "skipped", descriptionRule?.required),
            error
        }
        return liveDescriptionRule && (fallbackDescriptionRule ??= liveDescriptionRule),
          (liveDescriptionRule || initialDescriptionRule || fallbackDescriptionRule)
            && descriptionLabel
            && updateField(
              descriptionLabel,
              descriptionText,
              descriptionFilled ? "filled" : "missed",
              descriptionRule?.required
            ),
          () => {
            let finalRule = getVerifiedDescriptionRule();
            if (finalRule
              && (focusRules[rowIndex] = {
                ...rulesWithoutDescription[rowIndex],
                children: [...rulesWithoutDescription[rowIndex].children ?? [], finalRule]
              },
                (0, _dom2.setSectionResultFocusRules)(_enums.FIELD_TYPE.EMPLOYMENT, focusRules)),
              descriptionLabel && descriptionRule && descriptionText) {
              let isFilledNow = loaderIdle && !isPhenomBlockingLoaderVisible() && isDescriptionCommitted(finalRule, descriptionText);
              descriptionFilled !== isFilledNow
                && updateField(
                  descriptionLabel,
                  descriptionText,
                  isFilledNow ? "filled" : "missed",
                  descriptionRule.required
                )
            } else if (!descriptionRule && (finalRule || fallbackDescriptionRule)) {
              let reportRule = finalRule ?? fallbackDescriptionRule;
              reportRule
                && updateField(
                  reportRule.label,
                  (0, _answer2.getPhenomEmploymentDescription)(reportRule.label, record),
                  "missed",
                  reportRule.required
                )
            }
          }
      }
    };
  return (0, _answer.getEmploymentOperations)(
    rulesWithoutDescription,
    records,
    operationConfig,
    undefined,
    callbacks,
    employmentHooks
  )
}
async function processCompositeBlocks(records, fieldType, operationConfig, taskQueue, resolveRecordForRule, callbacks) {
  let arrayContainer = (0, _rules.getArrayContainer)(fieldType);
  if (!arrayContainer || 0 === records.length) return;
  let existingSectionCount = countCompositeSections(arrayContainer),
    missingSectionCount = Math.max(0, records.length - existingSectionCount);
  for (let addAttempt = 0; addAttempt < missingSectionCount; addAttempt += 1) {
    let container = (0, _rules.getArrayContainer)(fieldType);
    if (!container) break;
    let countBefore = countCompositeSections(container);
    await addCompositeSection(container);
    let refreshedContainer = (0, _rules.getArrayContainer)(fieldType);
    if (!refreshedContainer || countCompositeSections(refreshedContainer) <= countBefore) break
  }
  let fieldsets = [],
    compositeRules = reorderMonthYearRangeRules(
      await (0, _rules.getCompositeRules)(fieldType, fieldsets),
      records
    ),
    rowTracker = fieldsets.length > 0 ? createEmploymentRowTracker(fieldsets, compositeRules, records) : undefined;
  if ((0, _dom2.setSectionResultFocusRules)(fieldType, compositeRules),
    0 === compositeRules.length) return;
  let currentJobCheckboxRules = fieldType === _enums.FIELD_TYPE.EMPLOYMENT
    ? compositeRules.map((sectionRule, sectionIndex) => ({
      ...sectionRule,
      children: (sectionRule.children || []).filter(childRule => {
        if (childRule.type !== _enums.FIELD_TYPE.CHECKBOX
          || !childRule.$checkboxs?.some(checkbox => checkbox.id?.includes("currentlyWorkHere")))
          return false;
        try {
          return !!(0, _answer.findValueInRecord)(childRule.label, records[sectionIndex] ?? {})
        } catch {
          return false
        }
      })
    }))
    : [];
  if (currentJobCheckboxRules.some(checkboxSection => checkboxSection.children.length > 0)) {
    let runEmploymentOperations = async() => {
      let wasSkipped = false;
      if (currentJobCheckboxRules.some(pendingSection => pendingSection.children.length > 0))
        for (let checkboxOperation of (0, _answer.getEmploymentOperations)(currentJobCheckboxRules, records, operationConfig, undefined, {
          onSkipped: () => {
            wasSkipped = true, callbacks?.onSkipped?.()
          }
        }))
          await checkboxOperation();
      if (wasSkipped) return;
      let refreshedRules = reorderMonthYearRangeRules(await (0, _rules.getCompositeRules)(fieldType), records);
      (0, _dom2.setSectionResultFocusRules)(fieldType, refreshedRules);
      let employmentOperations = rowTracker
        ? getEmploymentOperationsWithDescriptions(
          refreshedRules,
          rowTracker,
          records,
          operationConfig,
          callbacks
        )
        : (0, _answer.getEmploymentOperations)(
          refreshedRules,
          records,
          operationConfig,
          undefined,
          callbacks
        );
      for (let employmentOperation of employmentOperations) await employmentOperation()
    };
    taskQueue.add(rowTracker ? () => rowTracker.track(runEmploymentOperations) : runEmploymentOperations),
      await taskQueue.run();
    return
  }
  let operations = fieldType === _enums.FIELD_TYPE.EDUCATION
    ? (0, _answer.getEducationOperations)(
      compositeRules,
      records,
      operationConfig,
      resolveRecordForRule,
      callbacks,
      resolveRecordForRule ? { wrapTransformedFieldWithSkip: true } : undefined
    )
    : rowTracker
      ? getEmploymentOperationsWithDescriptions(
        compositeRules,
        rowTracker,
        records,
        operationConfig,
        callbacks
      )
      : (0, _answer.getEmploymentOperations)(
        compositeRules,
        records,
        operationConfig,
        undefined,
        callbacks
      );
  for (let sectionOperation of operations)
    taskQueue.add(rowTracker ? () => rowTracker.track(sectionOperation) : sectionOperation);
  await taskQueue.run()
}
