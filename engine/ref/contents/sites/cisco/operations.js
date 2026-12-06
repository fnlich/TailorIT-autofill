var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "shouldSuppressCiscoResumeAlertMessage",
    () => shouldSuppressCiscoResumeAlertMessage
  ),
  parcelHelpers.export(
    exports,
    "installCiscoResumeAlertSuppressor",
    () => installCiscoResumeAlertSuppressor
  ),
  parcelHelpers.export(
    exports,
    "suppressCiscoResumeSuccessAlert",
    () => suppressCiscoResumeSuccessAlert
  ),
  parcelHelpers.export(
    exports,
    "preserveCiscoLegalNameFields",
    () => preserveCiscoLegalNameFields
  ),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "isInitialStep", () => isInitialStep),
  parcelHelpers.export(exports, "hasResumeInput", () => hasResumeInput),
  parcelHelpers.export(
    exports,
    "getCoverLetterFileInputSync",
    () => getCoverLetterFileInputSync
  ),
  parcelHelpers.export(exports, "hasCoverLetterInput", () => hasCoverLetterInput),
  parcelHelpers.export(exports, "getContinueButton", () => getContinueButton),
  parcelHelpers.export(exports, "getAdvanceButtonType", () => getAdvanceButtonType),
  parcelHelpers.export(
    exports,
    "getCiscoCoverLetterUploadPayload",
    () => getCiscoCoverLetterUploadPayload
  ),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSearchField", () => fillSearchField),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "countCompositeSections", () => countCompositeSections),
  parcelHelpers.export(exports, "addCompositeSection", () => addCompositeSection),
  parcelHelpers.export(exports, "processCompositeBlocks", () => processCompositeBlocks),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "submitHandler", () => submitHandler);
var _choiceMatch = require("~contents/methods/choice-match"),
  _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _customParseFormat = require("dayjs/plugin/customParseFormat"),
  _customParseFormatDefault = parcelHelpers.interopDefault(_customParseFormat),
  _messaging = require("@plasmohq/messaging"),
  _select = require("~contents/crawler/utils/select"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~core/dom"),
  _dom2 = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _enums = require("~core/enums"),
  _url = require("~store/url"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _rules = require("./rules");
(0, _dayjsDefault.default).extend(_customParseFormatDefault.default);
let RESUME_ALERT_PATCH_ATTR = "data-tailorit-cisco-resume-alert-patch",
  RESUME_ALERT_SUPPRESSOR_STATE_KEY = "__ti_cisco_resume_alert_suppressor",
  RESUME_UPLOAD_SUCCESS_PATTERN = /uploaded\s+resume\s+successfully/i,
  CISCO_COVER_LETTER_NAME = "cover-letter",
  LEGAL_NAME_MAX_CHECKS = 5,
  LEGAL_NAME_CHECK_INTERVAL_MS = 250,
  INTERNAL_KEY_PREFIX = "__",
  LEGAL_NAME_FIELD_MAPPINGS = [
    {
      ruleLabels: ["Legal First Name", "Legal Given Name(s)"],
      answerLabels: [
        "Legal First Name", "Legal Given Name(s)", "Legal Given Name", "First Name", "Given Name", "First",
        "firstName"
      ]
    },
    {
      ruleLabels: ["Legal Last Name", "Legal Family Name"],
      answerLabels: ["Legal Last Name", "Legal Family Name", "Last Name", "Family Name", "Surname", "lastName"]
    }
  ];
function getSnapshotStringFields(snapshot) {
  return !snapshot || "object" != typeof snapshot || Array.isArray(snapshot)
    ? {}
    : Object.fromEntries(Object.entries(snapshot)
      .filter(([key, value]) => !key.startsWith(INTERNAL_KEY_PREFIX) && "string" == typeof value))
}
function collectAllowedLabels(snapshotFields, rules) {
  let allowedLabels = new Set(Object.keys(snapshotFields));
  for (let rule of rules || [])
    "string" == typeof rule?.label && "" !== rule.label.trim() && allowedLabels.add(rule.label);
  return allowedLabels
}
function filterAnswerPairs(answerPairs, allowedLabels) {
  return Object.fromEntries(Object.entries(answerPairs)
    .filter(([key, value]) => "" !== key.trim()
      && !key.startsWith(INTERNAL_KEY_PREFIX)
      && "string" == typeof value
      && (0 === allowedLabels.size || allowedLabels.has(key))))
}
function getRegularAnswerPairs(answer, allowedLabels) {
  let regularAnswers = answer?.regular;
  return !regularAnswers || "object" != typeof regularAnswers || Array.isArray(regularAnswers)
    ? {}
    : filterAnswerPairs(regularAnswers, allowedLabels)
}
function buildCiscoFalconExtraData(falconData, autofillSnapshot, answer, rules) {
  let snapshotFields = getSnapshotStringFields(autofillSnapshot),
    allowedLabels = collectAllowedLabels(snapshotFields, rules),
    regularPairs = getRegularAnswerPairs(answer, allowedLabels),
    normalPairs = falconData?.normal && "object" == typeof falconData.normal && !Array.isArray(falconData.normal)
      ? filterAnswerPairs(falconData.normal, allowedLabels)
      : {},
    mergedNormal = { ...snapshotFields, ...regularPairs, ...normalPairs };
  if (falconData || 0 !== Object.keys(mergedNormal).length) return {
    ...falconData || {},
    ...Object.keys(mergedNormal).length > 0 ? { normal: mergedNormal } : {}
  }
}
function shouldSuppressCiscoResumeAlertMessage(message) {
  return RESUME_UPLOAD_SUCCESS_PATTERN.test(String(message ?? ""))
}
async function installCiscoResumeAlertSuppressor() {
  if (document.documentElement?.getAttribute(RESUME_ALERT_PATCH_ATTR) === "true") return true;
  let response = await (0, _messaging.sendToBackground)({
    name: "installMainWorldAlertSuppressor",
    body: {
      markerAttr: RESUME_ALERT_PATCH_ATTR,
      patternFlags: RESUME_UPLOAD_SUCCESS_PATTERN.flags,
      patternSource: RESUME_UPLOAD_SUCCESS_PATTERN.source,
      stateKey: RESUME_ALERT_SUPPRESSOR_STATE_KEY
    }
  });
  return response?.success === true
}
async function suppressCiscoResumeSuccessAlert() {
  let isInstalled = await installCiscoResumeAlertSuppressor();
  return isInstalled || console.warn("[cisco] resume upload alert suppressor is not installed"),
    isInstalled
}
function dispatchInputEvents(element) {
  element.dispatchEvent(new Event("input", { bubbles: true })),
    element.dispatchEvent(new Event("change", { bubbles: true })),
    element.dispatchEvent(new Event("blur", { bubbles: true }))
}
function simulateMouseClick(element) {
  let eventInit = { bubbles: true, cancelable: true, view: window };
  element.dispatchEvent(new MouseEvent("mousedown", eventInit)),
    element.dispatchEvent(new MouseEvent("mouseup", eventInit)),
    element.dispatchEvent(new MouseEvent("click", eventInit))
}
function dispatchArrowDown(element) {
  element.dispatchEvent(new KeyboardEvent(
    "keydown",
    { key: "ArrowDown", code: "ArrowDown", bubbles: true, cancelable: true }
  )),
    element.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowDown", code: "ArrowDown", bubbles: true, cancelable: true }))
}
function dispatchEscape(target) {
  target
    && "function" == typeof target.dispatchEvent
    && (target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true })),
      target.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", code: "Escape", bubbles: true, cancelable: true })))
}
function clickDocumentBody() {
  let body = document.body || document.documentElement;
  body
    && (body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      body.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      body.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })))
}
async function dismissDatePicker(input) {
  try {
    input.blur()
  } catch {}
  let activeElement = document.activeElement;
  try {
    activeElement?.blur?.()
  } catch {}
  dispatchEscape(input),
    dispatchEscape(activeElement),
    dispatchEscape(document),
    dispatchEscape(window),
    await (0, _delay.delay)(40),
    clickDocumentBody(),
    await (0, _delay.delay)(40),
    dispatchEscape(document),
    dispatchEscape(window),
    await (0, _delay.delay)(60)
}
async function selectNativeOption(select, option, optionIndex) {
  select.focus(),
    simulateMouseClick(select),
    dispatchArrowDown(select),
    optionIndex >= 0 && (select.selectedIndex = optionIndex),
    select.value = option.value,
    option.selected = true,
    select.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    select.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
    select.dispatchEvent(new Event("blur", { bubbles: true, composed: true })),
    clickDocumentBody(),
    await (0, _delay.delay)(40)
}
function isHiddenElement(element) {
  return element instanceof HTMLElement && element.classList.contains("hidden")
}
function isLoadingOverlayHidden() {
  let overlay = document.querySelector(".overlaybg"),
    loader = document.querySelector(".widget-loader");
  return !overlay && !loader || isHiddenElement(overlay) && isHiddenElement(loader)
}
function getPhoneCodeSelect() {
  return document.getElementById("phoneWidget.countryPhoneCode")
}
function isPhoneCodeSelectReady() {
  let phoneCodeSelect = getPhoneCodeSelect();
  return !phoneCodeSelect || phoneCodeSelect.options.length > 1
}
async function waitForLoadingOverlayShown(timeoutMs = 900) {
  let overlay = document.querySelector(".overlaybg"),
    loader = document.querySelector(".widget-loader");
  return !!(overlay instanceof HTMLElement || loader instanceof HTMLElement)
    && (!isLoadingOverlayHidden()
      || await new Promise(resolve => {
        let isSettled = false,
          settle = wasShown => {
            isSettled
              || (isSettled = true,
                observer.disconnect(),
                clearTimeout(timeoutId),
                clearInterval(intervalId),
                resolve(wasShown))
          },
          checkOverlay = () => {
            isLoadingOverlayHidden() || settle(true)
          },
          observer = new MutationObserver(checkOverlay);
        overlay instanceof HTMLElement && observer.observe(overlay, { attributes: true, attributeFilter: ["class"] }),
          loader instanceof HTMLElement && observer.observe(loader, { attributes: true, attributeFilter: ["class"] });
        let intervalId = window.setInterval(checkOverlay, 25),
          timeoutId = window.setTimeout(() => settle(false), timeoutMs);
        checkOverlay()
      }))
}
async function waitForLoadingOverlayCycle() {
  let wasOverlayShown = await waitForLoadingOverlayShown();
  wasOverlayShown
    && await new Promise(resolve => {
      let isSettled = false,
        overlay = document.querySelector(".overlaybg"),
        loader = document.querySelector(".widget-loader");
      if (!(overlay instanceof HTMLElement) && !(loader instanceof HTMLElement)) {
        resolve();
        return
      }
      let settle = () => {
          isSettled || (isSettled = true,
            observer.disconnect(),
            clearTimeout(timeoutId),
            clearInterval(intervalId),
            resolve())
        },
        checkOverlay = () => {
          isLoadingOverlayHidden() && settle()
        },
        observer = new MutationObserver(checkOverlay);
      overlay instanceof HTMLElement && observer.observe(overlay, { attributes: true, attributeFilter: ["class"] }),
        loader instanceof HTMLElement && observer.observe(loader, { attributes: true, attributeFilter: ["class"] });
      let intervalId = window.setInterval(checkOverlay, 25),
        timeoutId = window.setTimeout(settle, 4e3);
      checkOverlay()
    })
}
async function waitForCountryChangeSettled(select, expectedValue, expectedText) {
  let isSelected = await (0, _observer.waitForCondition)(
    () => {
      if (!select.isConnected) return false;
      let selectedText = select.selectedOptions?.[0]?.textContent?.trim() || "";
      return select.value === expectedValue || normalizeText(selectedText) === normalizeText(expectedText)
    },
    { timeout: 4e3, interval: 100, observeTarget: select }
  );
  if (!isSelected) return;
  await waitForLoadingOverlayCycle();
  let phoneCodeSelect = getPhoneCodeSelect();
  await (0, _observer.waitForCondition)(
    () => isPhoneCodeSelectReady(),
    { timeout: 1800, interval: 100, observeTarget: phoneCodeSelect || undefined }
  )
}
function setNativeValue(element, value) {
  let prototype = Object.getPrototypeOf(element),
    valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  valueDescriptor?.set?.call(element, value),
    valueDescriptor?.set || (element.value = value)
}
function normalizeLabelKey(text) {
  return String(text ?? "").replace(/[^a-zA-Z0-9\s]/g, "").replace(/\s+/g, " ").toLowerCase().trim()
}
function getFirstNonEmptyValue(value) {
  if (null == value) return;
  if (Array.isArray(value)) {
    for (let item of value) {
      let nestedValue = getFirstNonEmptyValue(item);
      if (undefined !== nestedValue) return nestedValue
    }
    return
  }
  let text = String(value).trim();
  return text || undefined
}
function findAnswerValueByLabels(answer, labels) {
  let normalizedLabels = new Set(labels.map(normalizeLabelKey)),
    regularAnswers = answer?.regular && "object" == typeof answer.regular && !Array.isArray(answer.regular) ? answer.regular : null;
  if (regularAnswers)
    for (let[label, value]of Object.entries(regularAnswers)) {
      if (!normalizedLabels.has(normalizeLabelKey(label))) continue;
      let regularValue = getFirstNonEmptyValue(value);
      if (undefined !== regularValue) return regularValue
    }
  let fillDataList = Array.isArray(answer?.fillDataList) ? answer.fillDataList : [];
  for (let fillData of fillDataList) {
    if (!normalizedLabels.has(normalizeLabelKey(fillData?.name))) continue;
    let fillDataValue = getFirstNonEmptyValue(fillData?.value);
    if (undefined !== fillDataValue) return fillDataValue
  }
}
function findLegalNameMapping(label) {
  let normalizedLabel = normalizeLabelKey(label);
  return LEGAL_NAME_FIELD_MAPPINGS.find(mapping => mapping.ruleLabels.some(ruleLabel => normalizeLabelKey(ruleLabel) === normalizedLabel))
}
async function preserveCiscoLegalNameFields(rules, answer, options = {}) {
  let targets = rules.map(rule => {
      if (rule.type !== _enums.FIELD_TYPE.TEXT) return null;
      let mapping = findLegalNameMapping(rule.label);
      if (!mapping) return null;
      let input = rule.$input;
      if (!input || "string" != typeof input.value) return null;
      let value = findAnswerValueByLabels(answer, mapping.answerLabels);
      return undefined === value ? null : { input: input, value: value }
    })
    .filter(target => null !== target);
  if (0 === targets.length) return;
  let maxChecks = Math.max(1, options.maxChecks ?? LEGAL_NAME_MAX_CHECKS),
    intervalMs = options.intervalMs ?? LEGAL_NAME_CHECK_INTERVAL_MS;
  for (let i = 0; i < maxChecks; i += 1) {
    for (let target of targets)
      target.input.value !== target.value && await fillInputTextField(target.input, target.value);
    i < maxChecks - 1 && await (0, _delay.delay)(intervalMs)
  }
}
function dispatchTypingInputEvents(input, nextValue, previousValue) {
  let data = "", inputType = "insertReplacementText";
  nextValue.length > previousValue.length
    ? (data = nextValue.slice(previousValue.length),
      inputType = "insertText")
    : nextValue.length < previousValue.length
      && (data = previousValue.slice(nextValue.length),
        inputType = "deleteContentBackward");
  try {
    input.dispatchEvent(new InputEvent("beforeinput", { bubbles: true, cancelable: true, data: data, inputType: inputType }))
  } catch {}
  try {
    input.dispatchEvent(new InputEvent("input", { bubbles: true, data: data, inputType: inputType }))
  } catch {
    input.dispatchEvent(new Event("input", { bubbles: true }))
  }
}
async function typeValueStep(input, nextValue) {
  let previousValue = input.value || "";
  if (nextValue === previousValue) return;
  let key = nextValue.length > previousValue.length ? nextValue.slice(-1) : "Backspace";
  input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: key })),
    setNativeValue(input, nextValue),
    dispatchTypingInputEvents(input, nextValue, previousValue),
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, cancelable: true, key: key })),
    await (0, _delay.delay)("" === nextValue ? 20 : 35)
}
async function typeText(input, text) {
  await typeValueStep(input, "");
  for (let i = 0; i < text.length; i += 1) await typeValueStep(input, text.slice(0, i + 1));
  input.dispatchEvent(new Event("change", { bubbles: true }))
}
function normalizeText(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase()
}
function getOptionTexts(option) {
  return [option.getAttribute("aria-label"), option.textContent].map(text => normalizeText(text))
    .filter(text => text.length > 0)
}
function isCustomOption(option) {
  return option.classList.contains("rbt-menu-custom-option") || normalizeText(option.textContent).startsWith("add new:")
}
function stripAddNewPrefix(text) {
  return normalizeText(text).replace(/^add new:?\s*/, "").trim()
}
function getCustomOptionTexts(option) {
  return [option.getAttribute("aria-label"), option.textContent, stripAddNewPrefix(option.textContent)].map(text => normalizeText(text))
    .filter(text => text.length > 0)
}
function findCustomOption(options, value) {
  let normalizedValue = normalizeText(value);
  return normalizedValue
    ? options.filter(isCustomOption)
        .find(option => getCustomOptionTexts(option).some(text => text === normalizedValue))
      ?? null
    : null
}
function findSearchOption(options, value) {
  let normalizedValue = normalizeText(value);
  if (!normalizedValue) return null;
  let regularOptions = options.filter(option => !isCustomOption(option)),
    exactOption = regularOptions.find(option => getOptionTexts(option).some(text => text === normalizedValue));
  if (exactOption) return exactOption;
  let customOption = findCustomOption(options, value);
  return customOption || (0, _select.findMatchOption)(regularOptions, value) || null
}
function normalizeCountryName(text) {
  let countryName = normalizeText(text).replace(/\s*\(\+\d+\)\s*/g, "").replace(/^the\s+/, "").trim();
  return countryName
    ? "united states" === countryName
      || "united states of america" === countryName
      || "usa" === countryName
      || "us" === countryName
      ? "united states"
      : "canada" === countryName || "ca" === countryName ? "canada" : countryName
    : ""
}
function getCountryCode(text) {
  let countryName = normalizeText(text);
  return countryName
    ? "united states" === countryName
      || "united states of america" === countryName
      || "usa" === countryName
      || "us" === countryName
      ? "USA"
      : "canada" === countryName || "ca" === countryName ? "CAN" : ""
    : ""
}
function getSelectedCountryCode() {
  let countrySelect = document.querySelector("#country")
    || Array.from(document.querySelectorAll("select"))
      .find(select => "country or region" === normalizeText(document.querySelector(`label[for="${CSS.escape(select.id)}"]`)?.textContent));
  return countrySelect?.value?.trim().toUpperCase() || ""
}
function getOptionCountryName(option) {
  let optionText = option.textContent || option.value || "",
    countryText = optionText.split("(")[0]?.trim() || optionText;
  return normalizeCountryName(countryText)
}
function findCiscoSelectOption(options, answer, label) {
  let answerText = String(answer ?? "").trim();
  if (!answerText) return;
  let validOptions = options.filter(option => "" !== option.value || option.textContent?.trim().length),
    normalizedAnswer = normalizeText(answerText),
    normalizedLabel = normalizeText(label),
    isPhoneCodeField = normalizedLabel.includes("phone code"),
    isCountryField = "country or region" === normalizedLabel || "country" === normalizedLabel,
    countryName = normalizeCountryName(answerText),
    exactOption = validOptions.find(option => {
      let optionText = normalizeText(option.textContent),
        optionValue = normalizeText(option.value);
      return optionText === normalizedAnswer || optionValue === normalizedAnswer
    });
  if (exactOption) return exactOption;
  if (isPhoneCodeField) {
    let countryCode = getCountryCode(answerText) || getSelectedCountryCode();
    if (countryCode) {
      let countryCodeOption = validOptions.find(option => {
        let optionValue = option.value.trim().toUpperCase();
        return optionValue.startsWith(`${countryCode}_`)
      });
      if (countryCodeOption) return countryCodeOption
    }
  }
  if ((isPhoneCodeField || isCountryField) && countryName) {
    let countryOption = validOptions.find(option => getOptionCountryName(option) === countryName);
    if (countryOption) return countryOption
  }
  if (isPhoneCodeField) {
    let partialCountryOption = validOptions.find(option => {
      let optionCountryName = normalizeCountryName(option.textContent || option.value || "");
      return !!countryName && optionCountryName.includes(countryName)
    });
    if (partialCountryOption) return partialCountryOption;
    let dialCode = answerText.match(/\+\s*(\d{1,4})\b/)?.[1]
      ?? answerText.match(/\b(\d{1,4})\b/)?.[1]
      ?? ("canada" === countryName || "united states" === countryName ? "1" : null);
    if (dialCode) {
      let dialCodeText = `+${dialCode}`,
        dialCodeOption = validOptions.find(option => {
          let optionText = option.textContent || "",
            optionValue = option.value || "";
          return optionText.includes(dialCodeText)
            || optionText.includes(`(+${dialCode})`)
            || optionValue.endsWith(`_${dialCode}`)
            || optionValue.includes(`_${dialCode}`)
        });
      if (dialCodeOption) return dialCodeOption
    }
  }
}
async function preFillForm() {
  await (0, _observer.waitForCondition)(
    () => !!document.querySelector(_rules.FORM_SELECTOR),
    { timeout: 3e3, interval: 100 }
  ),
    await resetCompositeSections(),
    await ensureCompositeSections(),
    await uncheckCurrentlyWorkHere()
}
function isInitialStep() {
  let{ index: stepIndex, key: stepKey } = (0, _rules.getStepInfo)();
  return stepIndex <= 1 || "personalinformation" === stepKey
}
function hasResumeInput() {
  return !!document.querySelector(_rules.RESUME_FILE_INPUT_SELECTOR)
}
function getAttachmentRows() {
  return Array.from(document.querySelectorAll(".row.form-group.additional-attachment-v2"))
}
function isCoverLetterRow(row) {
  return !!(row.querySelector('input[type="file"]') && row.querySelector("#cover-letter-files-div"))
}
function getCoverLetterRow() {
  let coverLetterRow = getAttachmentRows().find(isCoverLetterRow);
  if (coverLetterRow) return coverLetterRow;
  let filesDiv = getCoverLetterFilesDiv(),
    ancestor = filesDiv?.parentElement ?? null;
  for (; ancestor && ancestor !== document.body;) {
    if (ancestor.matches(".row.form-group.additional-attachment-v2") && ancestor.querySelector('input[type="file"]'))
      return ancestor;
    ancestor = ancestor.parentElement
  }
  return null
}
function getCoverLetterFilesDiv() {
  return document.querySelector("#cover-letter-files-div")
}
function getCoverLetterFileInputSync() {
  let coverLetterRow = getCoverLetterRow(),
    fileInput = coverLetterRow?.querySelector('input[type="file"]');
  return fileInput?.isConnected && !fileInput.disabled ? fileInput : null
}
function hasCoverLetterInput() {
  return !!getCoverLetterFileInputSync()
}
function normalizeFileSignature(text) {
  return String(text ?? "")
    .replace(/\.(pdf|docx?|rtf|txt)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(
      /[^a-z0-9]/g,
      ""
    )
}
function getCoverLetterFilesText() {
  let filesDiv = getCoverLetterFilesDiv(),
    downloadLinks = Array.from(filesDiv?.querySelectorAll("a.download-link") ?? []);
  return [
      ...downloadLinks.flatMap(link => [link.textContent, link.getAttribute("title"), link.getAttribute("aria-label")]),
      filesDiv?.textContent
    ].filter(text => !!text && text.trim().length > 0)
    .join(" ")
}
function getCoverLetterUploadState() {
  let filesDiv = getCoverLetterFilesDiv(),
    hasControls = !!(filesDiv
      && (filesDiv.querySelector("a.download-link")
        || filesDiv.querySelector(".delete-text, .icon-delete, .glyphicon-trash")));
  return {
    hasControls: hasControls,
    signature: normalizeFileSignature(getCoverLetterFilesText())
  }
}
function isCoverLetterUploaded(fileName, previousState) {
  let currentState = getCoverLetterUploadState();
  if (!currentState.hasControls) return false;
  if (!previousState.hasControls) return true;
  let fileSignature = normalizeFileSignature(fileName);
  return !!(fileSignature && currentState.signature.includes(fileSignature))
    || currentState.signature !== previousState.signature
}
function getFirstFileName(fileSource) {
  let file = fileSource.files?.[0];
  return "string" == typeof file?.name ? file.name : ""
}
let ARRAY_REMOVE_BUTTON_SELECTOR = 'button.array-button-remove, .array-button-remove, button[aria-label^="Remove"], button[id*="array-button-remove"]',
  FORM_CONTROL_SELECTOR = "input, textarea, select",
  NON_CLEARABLE_INPUT_TYPES = new Set(["button", "file", "hidden", "image", "reset", "submit"]);
async function waitForCoverLetterInput() {
  return await (0, _observer.waitForCondition)(
    () => !!getCoverLetterFileInputSync(),
    { timeout: 4e3, interval: 100, observeTarget: document.body }
  )
}
function getRemoveButtons(container) {
  return Array.from(container.querySelectorAll(ARRAY_REMOVE_BUTTON_SELECTOR))
    .filter(button => false !== button.isConnected)
}
async function waitForSectionRemoved(container, previousCount, removeButton) {
  return await (0, _observer.waitForCondition)(
    () => countCompositeSections(container) < previousCount || false === removeButton.isConnected,
    { timeout: 2500, interval: 100, observeTarget: container }
  )
}
async function removeAllCompositeSections(container) {
  for (let i = 0; i < 30; i += 1) {
    let sectionCount = countCompositeSections(container);
    if (0 === sectionCount) return;
    let removeButtons = getRemoveButtons(container);
    if (0 === removeButtons.length) return;
    let lastRemoveButton = removeButtons[removeButtons.length - 1];
    lastRemoveButton.click();
    let isRemoved = await waitForSectionRemoved(container, sectionCount, lastRemoveButton);
    if (await (0, _delay.delay)(100),
      !isRemoved && countCompositeSections(container) >= sectionCount) return
  }
}
function clearFormControl(node) {
  let control = node;
  if (control.disabled) return;
  let tagName = control.tagName?.toLowerCase(),
    inputType = String(control.type || "").toLowerCase();
  if (!("input" === tagName && NON_CLEARABLE_INPUT_TYPES.has(inputType))) {
    if ("checkbox" === inputType || "radio" === inputType) {
      control.checked && (control.click?.(), dispatchInputEvents(control));
      return
    }
    if ("select" === tagName) {
      control.selectedIndex = 0,
        control.value = control.options?.[0]?.value ?? "",
        dispatchInputEvents(control);
      return
    }
    "value" in control && (setNativeValue(control, ""), dispatchInputEvents(control))
  }
}
function clearCompositeFields(container) {
  for (let fieldset of (0, _rules.getCompositeItemFieldsets)(container)) {
    let controls = Array.from(fieldset.querySelectorAll(FORM_CONTROL_SELECTOR));
    controls.forEach(clearFormControl)
  }
}
function getSkillsInput() {
  let skillsInput = document.querySelector('#skillObject\\.skills, textarea[id="skillObject.skills"], input[id="skillObject.skills"]');
  return skillsInput
    || ("function" != typeof document.querySelectorAll
      ? null
      : Array.from(document.querySelectorAll("textarea, input"))
          .find(input => {
            let descriptor = normalizeText([input.id, input.name, input.getAttribute("aria-label"), input.closest(".form-group")?.textContent].join(" "));
            return descriptor.includes("skillobject skills")
              || descriptor.includes("separate each skill with a comma")
              || descriptor.includes("skills")
          })
        ?? null)
}
function clearSkillsInput() {
  let skillsInput = getSkillsInput();
  skillsInput && (setNativeValue(skillsInput, ""),
    dispatchInputEvents(skillsInput))
}
async function resetCompositeSections() {
  let educationContainer = (0, _rules.getArrayContainer)(_enums.FIELD_TYPE.EDUCATION);
  educationContainer
    && (await removeAllCompositeSections(educationContainer),
      clearCompositeFields(educationContainer));
  let employmentContainer = (0, _rules.getArrayContainer)(_enums.FIELD_TYPE.EMPLOYMENT);
  employmentContainer
    && (await removeAllCompositeSections(employmentContainer),
      clearCompositeFields(employmentContainer)),
    clearSkillsInput()
}
async function ensureCompositeSections() {
  let educationContainer = (0, _rules.getArrayContainer)(_enums.FIELD_TYPE.EDUCATION);
  educationContainer
    && 0 === countCompositeSections(educationContainer)
    && await addCompositeSection(educationContainer);
  let employmentContainer = (0, _rules.getArrayContainer)(_enums.FIELD_TYPE.EMPLOYMENT);
  employmentContainer
    && 0 === countCompositeSections(employmentContainer)
    && await addCompositeSection(employmentContainer)
}
async function uncheckCurrentlyWorkHere() {
  let currentlyWorkHereCheckbox = document.querySelector('#experienceData\\[0\\]\\.fromTo\\.currentlyWorkHere, input[type="checkbox"][id*="experienceData[0].fromTo.currentlyWorkHere"]');
  currentlyWorkHereCheckbox?.checked
    && (currentlyWorkHereCheckbox.click(),
      currentlyWorkHereCheckbox.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _observer.waitForCondition)(
        () => {
          let endDateInput = document.querySelector("#experienceData\\[0\\]\\.fromTo\\.endDate");
          return !!endDateInput && !endDateInput.closest(".hidden,[hidden]")
        },
        { timeout: 2e3, interval: 100 }
      ))
}
function getContinueButton() {
  let formRoot = (0, _rules.getFormRoot)();
  return formRoot?.querySelector(_rules.CONTINUE_BUTTON_SELECTOR) ?? null
}
function getAdvanceButtonType(button) {
  let buttonText = normalizeText(button?.textContent || button?.getAttribute("value") || "");
  return buttonText.includes("submit") || buttonText.includes("apply") ? "submit" : "continue"
}
function getCiscoCoverLetterUploadPayload(payload) {
  return { ...payload, coverLetterName: CISCO_COVER_LETTER_NAME }
}
async function fillInputTextField(input, value) {
  input.focus(),
    setNativeValue(input, String(value ?? "")),
    dispatchInputEvents(input)
}
async function fillSearchField(input, value) {
  input.focus(),
    await typeText(input, value),
    simulateMouseClick(input),
    await (0, _delay.delay)(30),
    dispatchArrowDown(input);
  let listbox = await (0, _getTargetOrTimeoutDefault.default)(
    () => {
      let listboxId = input.getAttribute("aria-owns");
      if (listboxId) {
        let ownedListbox = document.getElementById(listboxId);
        if (ownedListbox && "listbox" === ownedListbox.getAttribute("role")) return ownedListbox
      }
      let typeahead = input.closest(".rbt");
      if (typeahead) {
        let menu = typeahead.querySelector('[role="listbox"], .rbt-menu');
        if (menu) return menu
      }
      return document.querySelector('[role="listbox"].show, .rbt-menu.dropdown-menu.show, [role="listbox"]')
    },
    () => false,
    25
  );
  if (!listbox) {
    input.blur(), clickDocumentBody();
    return
  }
  await (0, _delay.delay)(150);
  let options = Array.from(listbox.querySelectorAll('[role="option"], .dropdown-item'))
    .filter(option => normalizeText(option.textContent).length > 0);
  if (0 === options.length) {
    input.blur(), clickDocumentBody();
    return
  }
  let matchedOption = findSearchOption(options, value);
  if (!matchedOption) {
    input.blur(), clickDocumentBody();
    return
  }
  matchedOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(30),
    matchedOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window })),
    matchedOption.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(150),
    input.blur()
}
function isMonthYearDateInput(input, formatHint) {
  let dateFormat = extractDateFormat(formatHint);
  return "MM/YYYY" === dateFormat
    || "MM/DD/YYYY" !== dateFormat
      && (!!input.id.match(/\.fromTo\.(startDate|endDate)$/i) || !!input.closest("#educationData, #experienceData"))
}
function extractDateFormat(description) {
  if (!description) return;
  let text = String(description).trim(),
    formatMatch = text.match(/\b(?:YYYY\/MM\/DD|MM\/DD\/YYYY|MM\/YYYY)\b/);
  return formatMatch?.[0]
}
function formatDateValue(value, description, input) {
  let text = String(value ?? "").trim();
  if (!text) return "";
  if ("current" === normalizeText(text)) return "current";
  let dateFormat = extractDateFormat(description),
    isMonthYear = input ? isMonthYearDateInput(input, dateFormat) : "MM/YYYY" === dateFormat,
    isYearFirst = "YYYY/MM/DD" === dateFormat,
    parsedDate = (0, _dayjsDefault.default)(
      text,
      [
        "YYYY/MM/DD", "YYYY/M/D", "MM/YYYY", "M/YYYY", "YYYY-MM", "YYYY-MM-DD", "YYYY/M", "YYYY/MM",
        "MM/DD/YYYY", "M/D/YYYY", "MMM YYYY", "MMMM YYYY", "YYYY"
      ],
      true
    );
  return parsedDate.isValid()
    ? isMonthYear
      ? /^\d{4}$/.test(text) ? `01/${text}` : parsedDate.format("MM/YYYY")
      : isYearFirst
        ? /^\d{4}$/.test(text)
          ? `${text}/01/01`
          : /^\d{4}[-/]\d{1,2}$/.test(text) || (0, _dayjsDefault.default)(text, ["YYYY-MM", "YYYY/M", "YYYY/MM"], true).isValid()
            ? parsedDate.format("YYYY/MM/01")
            : parsedDate.format("YYYY/MM/DD")
        : /^\d{4}$/.test(text)
          ? `01/01/${text}`
          : /^\d{4}-\d{2}$/.test(text) ? parsedDate.format("MM/01/YYYY") : parsedDate.format("MM/DD/YYYY")
    : text
}
function toIsoDate(value) {
  let text = String(value ?? "").trim();
  if (!text || "current" === normalizeText(text)) return text;
  let parsedDate = (0, _dayjsDefault.default)(
    text,
    ["YYYY-MM-DD", "YYYY/MM/DD", "YYYY/M/D", "MM/DD/YYYY", "M/D/YYYY"],
    true
  );
  return parsedDate.isValid() ? parsedDate.format("YYYY-MM-DD") : text
}
async function fillDateField(input, value, description) {
  let formattedValue = formatDateValue(value, description, input);
  if (!formattedValue) return;
  let currentlyWorkHereCheckbox = input.closest("fieldset[id]")?.querySelector('input[type="checkbox"][id*="currentlyWorkHere"]');
  if ("current" === normalizeText(formattedValue)) {
    currentlyWorkHereCheckbox
      && !currentlyWorkHereCheckbox.checked
      && (currentlyWorkHereCheckbox.click(),
        currentlyWorkHereCheckbox.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(150)),
      await dismissDatePicker(input);
    return
  }
  currentlyWorkHereCheckbox
    && currentlyWorkHereCheckbox.checked
    && (currentlyWorkHereCheckbox.click(),
      currentlyWorkHereCheckbox.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(150));
  let inputValue = "date" === input.type ? toIsoDate(formattedValue) : formattedValue;
  await fillInputTextField(input, inputValue),
    await dismissDatePicker(input)
}
async function fillSelectField(rule, answer) {
  let select = rule.$input;
  if (!(select instanceof HTMLSelectElement)) return;
  let answerText = String(answer ?? "").trim();
  if (!answerText) return;
  let isCountryField = "country or region" === normalizeText(rule.label) || "country" === normalizeText(rule.label),
    options = Array.from(select.options),
    matchedOption = findCiscoSelectOption(options, answerText, rule.label)
      || (0, _select.findMatchOption)(options.filter(option => !!option.value), answerText)
      || options.find(option => normalizeText(option.textContent) === normalizeText(answerText)),
    foundOption = matchedOption;
  if (!foundOption) return;
  let targetOption = foundOption,
    targetIndex = options.findIndex(option => option === targetOption),
    placeholderIndex = options.findIndex(option => !option.value);
  if (isCountryField && placeholderIndex >= 0) {
    let placeholderOption = options[placeholderIndex];
    await selectNativeOption(select, placeholderOption, placeholderIndex),
      await (0, _delay.delay)(150)
  }
  if (await selectNativeOption(select, targetOption, targetIndex),
    isCountryField) {
    await waitForCountryChangeSettled(
      select,
      targetOption.value,
      targetOption.textContent?.trim() || answerText
    );
    return
  }
  await (0, _delay.delay)(100)
}
async function fillRadioGroupField(rule, answer) {
  let answerText = normalizeText(Array.isArray(answer) ? answer[0] : answer);
  if (!answerText || !rule.$radioParent) return;
  let radios = Array.from(rule.$radioParent.querySelectorAll('input[type="radio"]')),
    getRadioLabel = radio => {
      let label = radio.closest("label"),
        radioText = label?.querySelector("span.radio-text");
      return radioText?.textContent
        ? normalizeText(radioText.textContent)
        : normalizeText(label?.textContent) || normalizeText(radio.value) || normalizeText(radio.getAttribute("aria-label"))
    },
    isRadioChecked = radio => {
      let hasCheckedAttr = radio.hasAttribute("aria-checked") || radio.hasAttribute("ischecked");
      return hasCheckedAttr
        ? "true" === radio.getAttribute("aria-checked") || "true" === radio.getAttribute("ischecked")
        : radio.checked
    },
    targetRadio = (0, _choiceMatch.findExactChoice)(radios, answerText, getRadioLabel, radio => radio.value);
  if (!targetRadio || isRadioChecked(targetRadio)) return;
  let labelElement = targetRadio.closest("label"),
    radioWrapper = targetRadio.closest(".radio"),
    clickTarget = labelElement?.querySelector("span.radio-text") || labelElement?.querySelector("span.checkmark") || labelElement,
    waitForChecked = async() => {
      await (0, _observer.waitForCondition)(() => isRadioChecked(targetRadio), { timeout: 600, interval: 50 })
    };
  radioWrapper?.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(80),
    targetRadio.focus(),
    labelElement
      && (labelElement.click(),
        targetRadio.dispatchEvent(new Event("input", { bubbles: true })),
        targetRadio.dispatchEvent(new Event("change", { bubbles: true })),
        await waitForChecked()),
    !isRadioChecked(targetRadio)
      && clickTarget
      && (simulateMouseClick(clickTarget),
        targetRadio.dispatchEvent(new Event("input", { bubbles: true })),
        targetRadio.dispatchEvent(new Event("change", { bubbles: true })),
        await waitForChecked()),
    isRadioChecked(targetRadio)
      || (targetRadio.click(),
        targetRadio.dispatchEvent(new Event("input", { bubbles: true })),
        targetRadio.dispatchEvent(new Event("change", { bubbles: true })),
        await waitForChecked()),
    isRadioChecked(targetRadio)
      || (targetRadio.checked = true,
        targetRadio.dispatchEvent(new Event("input", { bubbles: true })),
        targetRadio.dispatchEvent(new Event("change", { bubbles: true })),
        targetRadio.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })),
        await waitForChecked()),
    await (0, _delay.delay)(100)
}
async function fillCheckboxField(rule, answer) {
  let checkboxes = (rule.$checkboxs || []).filter(checkbox => checkbox instanceof HTMLInputElement);
  if (0 === checkboxes.length) return;
  let answerTexts = (Array.isArray(answer) ? answer : [answer]).map(item => normalizeText(item)).filter(Boolean);
  if (1 === checkboxes.length) {
    let shouldCheck = answerTexts.some(answerText => ["yes", "true", "1", "agree", "accept", "send sms"].includes(answerText));
    checkboxes[0].checked !== shouldCheck
      && (checkboxes[0].click(),
        checkboxes[0].dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100));
    return
  }
  for (let checkbox of checkboxes) {
    let checkboxLabel = normalizeText(checkbox.closest("label")?.textContent || checkbox.value),
      shouldCheck = answerTexts.some(answerText => (0, _choiceMatch.isExactChoiceMatch)(checkboxLabel, answerText));
    checkbox.checked !== shouldCheck
      && (checkbox.click(),
        checkbox.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100))
  }
}
function countCompositeSections(container) {
  return (0, _rules.getCompositeItemFieldsets)(container).length
}
async function addCompositeSection(container) {
  let addButton = container.querySelector(".more-actions .array-button-add");
  if (!addButton) return;
  let previousCount = countCompositeSections(container);
  addButton.click();
  let attempts = 0;
  for (; attempts < 30;) {
    await (0, _delay.delay)(100);
    let currentCount = countCompositeSections(container);
    if (currentCount > previousCount) break;
    attempts += 1
  }
  await (0, _delay.delay)(200)
}
async function processCompositeBlocks(blocks, fieldType, operationConfig, taskQueue, options) {
  let container = (0, _rules.getArrayContainer)(fieldType);
  if (!container || 0 === blocks.length) return;
  let existingCount = countCompositeSections(container),
    sectionsToAdd = Math.max(0, blocks.length - existingCount);
  for (let i = 0; i < sectionsToAdd; i += 1) await addCompositeSection(container);
  let compositeRules = await (0, _rules.getCompositeRules)(fieldType);
  if (0 === compositeRules.length) return;
  (0, _dom.setSectionResultFocusRules)(
    fieldType === _enums.FIELD_TYPE.EDUCATION ? "education" : "employment",
    compositeRules
  );
  let operations = fieldType === _enums.FIELD_TYPE.EDUCATION
    ? (0, _answer.getEducationOperations)(
      compositeRules,
      blocks,
      operationConfig,
      undefined,
      options
    )
    : (0, _answer.getEmploymentOperations)(
      compositeRules,
      blocks,
      operationConfig,
      undefined,
      options
    );
  for (let operation of operations) taskQueue.add(operation);
  await taskQueue.run()
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeInput = document.querySelector(_rules.RESUME_FILE_INPUT_SELECTOR);
  if (!resumeInput || !updateFieldRequiredStatus || !updateFilledProgress) return false;
  let deleteButton = document.querySelector(_rules.RESUME_DELETE_SELECTOR);
  deleteButton
    && (deleteButton.click(),
      await (0, _getTargetOrTimeoutDefault.default)(
        () => {
          let uploadedLink = document.querySelector(_rules.RESUME_UPLOADED_LINK_SELECTOR);
          return uploadedLink ? null : deleteButton
        },
        () => false,
        20
      ),
      await (0, _delay.delay)(200));
  let resumeDataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
  if (!resumeInput.files) return false;
  updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
    await suppressCiscoResumeSuccessAlert(),
    resumeInput.files = resumeDataTransfer.files,
    resumeInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
  let uploadedLink = await (0, _getTargetOrTimeoutDefault.default)(
    () => document.querySelector(_rules.RESUME_UPLOADED_LINK_SELECTOR),
    () => false,
    40
  );
  return !!uploadedLink && (updateFilledProgress("Resume/CV"),
    await (0, _delay.delay)(200),
    true)
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  await waitForCoverLetterInput();
  let fileInput = getCoverLetterFileInputSync();
  if (!fileInput || !updateFieldRequiredStatus || !updateFilledProgress) return false;
  let previousState = getCoverLetterUploadState(),
    payload = getCiscoCoverLetterUploadPayload(coverLetter),
    coverLetterDataTransfer = await (0, _answer.fetchCoverLetterPdfAsBlob)(payload),
    fileName = getFirstFileName(coverLetterDataTransfer) || payload.coverLetterName;
  fileInput.focus(),
    await suppressCiscoResumeSuccessAlert(),
    await (0, _dom2.uploadFiles)(
      fileInput,
      coverLetterDataTransfer,
      () => undefined,
      () => undefined,
      "Cover Letter"
    ),
    fileInput.dispatchEvent(new Event("input", { bubbles: true })),
    fileInput.dispatchEvent(new Event("blur", { bubbles: true }));
  let isConfirmed = await (0, _observer.waitForCondition)(
      () => isCoverLetterUploaded(fileName, previousState),
      { timeout: 5e3, interval: 100, observeTarget: document.body }
    ),
    isUploaded = isConfirmed || isCoverLetterUploaded(fileName, previousState);
  return !!isUploaded
    && (updateFieldRequiredStatus({ label: "Cover Letter", required: false, type: "file" }),
      updateFilledProgress("Cover Letter"),
      await (0, _delay.delay)(200),
      true)
}
function submitHandler(autofillSnapshot, additionalAutofillData = {}, answer, rules, reportingFields) {
  let submitSnapshot = (0, _rules.getFormSnapshot)(),
    additionalSubmitData = (0, _rules.getAdditionalFormSnapshotData)(),
    falconData = buildCiscoFalconExtraData(
      (0,
        _autofillAnswerPairTracking.buildFalconAutofillAnswerPairData)(answer),
      autofillSnapshot,
      answer,
      rules
    );
  (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)({
    ...reportingFields ? { fields: reportingFields } : {},
    formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
    autofillSnapshot: autofillSnapshot,
    submitSnapshot: submitSnapshot,
    additionalAutofillData: additionalAutofillData,
    additionalSubmitData: additionalSubmitData,
    ...falconData ? { extraData: { falcon: falconData } } : {},
    source: "cisco"
  })
}
