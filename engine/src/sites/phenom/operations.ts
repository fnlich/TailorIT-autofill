import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { sendToBackground } from "../../platform/messaging";
import { findMatchOption } from "../../fill/crawler/utils/select";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob, findValueInRecord, getEmploymentOperations, getEducationOperations } from "../../fill/methods/answer";
import { checkpoint, withSkip, SkippedError } from "../../fill/methods/cancellation";
import { uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getCountryByIso2, resolveIso2FromCountryName } from "../../core/phone-country-code/index";
import { setSectionResultFocusRules } from "../../core/dom";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { getPhenomCoverLetterField } from "./attachment-field";
import { isPhenomEmploymentDescriptionLabel, getPhenomEmploymentDescription } from "./answer";
import { isActuallyVisible, isInitialApplicationStep, getStepInfo, getFormRoot, getArrayContainer, getCompositeItemFieldsets, CONTINUE_BUTTON_SELECTOR, FORM_SELECTOR, isPhenomEmploymentDescriptionRule, getPhenomEmploymentDescriptionRule, getCompositeRules } from "./rules";
import { UPLOAD_ALERT_PATCH_MARKER_ATTR, UPLOAD_ALERT_SUPPRESSOR_STATE_KEY, UPLOAD_SUCCESS_ALERT_PATTERN, COVER_LETTER_FILE_PREFIX, CISCO_PARSER_START_TIMEOUT_MS, CISCO_PARSER_SETTLE_TIMEOUT_MS, CISCO_PARSER_QUIET_MS, CISCO_PARSER_POLL_INTERVAL_MS, EMPLOYMENT_DESCRIPTION_WAIT_MS, EMPLOYMENT_DESCRIPTION_PROBE_MS, LOADING_TEXT_PATTERN, NO_RESULTS_TEXT_PATTERN, TYPE_TO_SEARCH_PATTERN, STABLE_SAMPLE_THRESHOLD, PROBE_CAPTURE_POLL_ATTEMPTS, CANDIDATE_SETTLE_ATTEMPTS, CAPTURE_POLL_ATTEMPTS, EVIDENCE_MATCH_ATTEMPTS, MOBILE_ALIASES, LISTBOX_SELECTOR } from "../../constants/sites/phenom";
dayjs.extend(customParseFormat);
export function recordPhenomDateDebug(step, details) {
  console.info(`[phenom][date-debug] ${step} ${JSON.stringify(details)}`);
}
export function getPhenomCoverLetterUploadPayload(payload) {
  return {
    ...payload,
    coverLetterName: buildCoverLetterFileName(payload.coverLetterName)
  };
}
function sanitizeFileBaseName(fileName) {
  return fileName.replace(/\.[^/.]+$/, "").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
}
function buildCoverLetterFileName(coverLetterName) {
  const baseName = sanitizeFileBaseName(coverLetterName);
  const prefixedNameMatch = baseName.match(/^Cover_Letter_([^_]+)/i);
  const existingSuffix = sanitizeFileBaseName(prefixedNameMatch?.[1] || "");
  if (existingSuffix) return `${COVER_LETTER_FILE_PREFIX}_${existingSuffix}`;
  const shortName = baseName.replace(/\bcover\s+letter\b/gi, " ").replace(/\s+/g, " ").trim().split(/\s+/).slice(0, 2).join(" ");
  return shortName ? `${COVER_LETTER_FILE_PREFIX}_${shortName}` : COVER_LETTER_FILE_PREFIX;
}
export function shouldSuppressPhenomUploadAlertMessage(message) {
  return UPLOAD_SUCCESS_ALERT_PATTERN.test(String(message ?? ""));
}
export async function installPhenomUploadAlertSuppressor() {
  if (document.documentElement?.getAttribute(UPLOAD_ALERT_PATCH_MARKER_ATTR) === "true") return true;
  const response = await sendToBackground({
    name: "installMainWorldAlertSuppressor",
    body: {
      markerAttr: UPLOAD_ALERT_PATCH_MARKER_ATTR,
      patternFlags: UPLOAD_SUCCESS_ALERT_PATTERN.flags,
      patternSource: UPLOAD_SUCCESS_ALERT_PATTERN.source,
      stateKey: UPLOAD_ALERT_SUPPRESSOR_STATE_KEY
    }
  });
  return response?.success === true;
}
export async function suppressPhenomUploadSuccessAlert() {
  const isInstalled = await installPhenomUploadAlertSuppressor();
  if (!isInstalled) console.warn("[phenom] upload alert suppressor is not installed");
  return isInstalled;
}
function dispatchValueEvents(element) {
  element.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  element.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  element.dispatchEvent(new Event("blur", {
    bubbles: true
  }));
}
function blurElement(element) {
  element?.blur();
}
function dispatchBubblingEvent(element, eventType) {
  element.dispatchEvent(new Event(eventType, {
    bubbles: true,
    cancelable: true,
    composed: true
  }));
}
function dispatchMouseEvent(element, eventType) {
  element.dispatchEvent(new MouseEvent(eventType, {
    bubbles: true,
    cancelable: true,
    view: window
  }));
}
function simulateClick(element) {
  dispatchMouseEvent(element, "mousedown");
  dispatchMouseEvent(element, "mouseup");
  dispatchMouseEvent(element, "click");
}
function setNativeInputValue(input, value) {
  const prototype = Object.getPrototypeOf(input);
  const valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  valueDescriptor?.set?.call(input, value);
  if (!valueDescriptor?.set) input.value = value;
}
function setNativeSelectValue(select, value) {
  const valueDescriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value") || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(select), "value");
  valueDescriptor?.set?.call(select, value);
  if (!valueDescriptor?.set) select.value = value;
}
function normalizeText(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}
function compactText(text) {
  return normalizeText(text).replace(/[^a-z0-9]/g, "");
}
function digitsOnly(text) {
  return String(text ?? "").replace(/\D/g, "");
}
function isValueMatch(actual, expected) {
  const normalizedActual = normalizeText(actual);
  const normalizedExpected = normalizeText(expected);
  if (!normalizedActual || !normalizedExpected) return false;
  if (normalizedActual === normalizedExpected) return true;
  const compactActual = compactText(actual);
  const compactExpected = compactText(expected);
  if (compactActual && compactActual === compactExpected) return true;
  const actualDigits = digitsOnly(actual);
  const expectedDigits = digitsOnly(expected);
  return !!actualDigits && !!expectedDigits && actualDigits.replace(/^1(?=\d{10}$)/, "") === expectedDigits.replace(/^1(?=\d{10}$)/, "") || normalizedActual.includes(normalizedExpected) || normalizedExpected.includes(normalizedActual);
}
function hasMeaningfulValue(value) {
  return Array.isArray(value) ? value.some(item => hasMeaningfulValue(item)) : typeof value === "string" ? value.trim().length > 0 : value != null;
}
function hasRegularAnswer(label, regularAnswers) {
  const labelKey = compactText(label);
  return !!labelKey && Object.entries(regularAnswers || {}).some(([answerLabel, answerValue]) => compactText(answerLabel) === labelKey && hasMeaningfulValue(answerValue));
}
function isCountryOrPhoneCodeLabel(label) {
  const labelKey = compactText(label);
  return labelKey === "country" || labelKey === "countryregion" || labelKey === "countryorregion" || labelKey === "placeofresidencecountry" || labelKey.includes("phonecountrycode") || labelKey.includes("countryphonecode") || labelKey.includes("countryregionphonecode") || labelKey.includes("country") && labelKey.includes("phone") && labelKey.includes("code");
}
function hasCountryAnswer(record) {
  if (hasMeaningfulValue(record?.country)) return true;
  const regularAnswers = record?.regular || {};
  return ["Country", "Country/Region", "Country or Region", "Place of Residence - Country"].some(countryLabel => hasMeaningfulValue(regularAnswers[countryLabel]));
}
function hasEmptyFillDataEntry(label, record) {
  const labelKey = compactText(label);
  const fillDataList = record?.fillDataList || record?.fill_data_list || [];
  return Array.isArray(fillDataList) && fillDataList.some(entry => compactText(entry?.name) === labelKey && !hasMeaningfulValue(entry?.value));
}
export function hasPhenomAnswerForSnapshotField(label, record, currentSelection) {
  return !!(label.trim() && (!currentSelection || isCountrySelectionConsistent(label, record, currentSelection))) && (!!hasRegularAnswer(label, record?.regular || {}) || isCountryOrPhoneCodeLabel(label) && hasEmptyFillDataEntry(label, record) && hasCountryAnswer(record));
}
function resolveCountryIso2(countryName) {
  return typeof countryName === "string" && countryName.trim() ? getCountryByIso2(countryName)?.iso2 || resolveIso2FromCountryName(countryName) : "";
}
function isCountrySelectionConsistent(label, record, currentSelection) {
  const labelKey = compactText(label);
  if (!["country", "countryregion", "countryorregion", "placeofresidencecountry"].includes(labelKey)) return true;
  const matchingCountryAnswer = Object.entries(record?.regular || {}).find(([answerLabel, answerValue]) => compactText(answerLabel) === labelKey && hasMeaningfulValue(answerValue))?.[1];
  const countryAnswer = matchingCountryAnswer ?? (hasMeaningfulValue(record?.country) ? record?.country : undefined) ?? Object.entries(record?.regular || {}).find(([answerLabel, answerValue]) => ["country", "countryregion", "countryorregion", "placeofresidencecountry"].includes(compactText(answerLabel)) && hasMeaningfulValue(answerValue))?.[1];
  const countryIso2List = (Array.isArray(countryAnswer) ? countryAnswer : [countryAnswer]).filter(country => typeof country === "string" && country.trim()).map(resolveCountryIso2);
  const uniqueIso2Codes = new Set(countryIso2List);
  if (uniqueIso2Codes.size !== 1 || uniqueIso2Codes.has("") || typeof currentSelection.value !== "string" || !currentSelection.value.trim()) return false;
  const valueIso2 = resolveCountryIso2(currentSelection.value);
  const textIso2 = resolveCountryIso2(currentSelection.text);
  return valueIso2 ? uniqueIso2Codes.has(valueIso2) && (!currentSelection.text || uniqueIso2Codes.has(textIso2)) : !!(textIso2 && uniqueIso2Codes.has(textIso2));
}
export function isPhenomBlockingLoaderVisible() {
  const overlay = document.querySelector(".overlaybg");
  const widgetLoader = document.querySelector(".widget-loader");
  return isActuallyVisible(overlay) || isActuallyVisible(widgetLoader);
}
async function waitForLoaderHidden(timeoutMs = 12000) {
  return await waitForCondition(() => !isPhenomBlockingLoaderVisible(), {
    timeout: timeoutMs,
    interval: 50,
    observeTarget: document.body
  });
}
export async function waitForPhenomLoaderIdle(settleMs = 0) {
  const isLoaderHidden = await waitForLoaderHidden();
  if (!isLoaderHidden) {
    console.warn("[phenom] loader did not become hidden before timeout");
    return false;
  }
  if (settleMs <= 0) return true;
  const deadline = Date.now() + settleMs;
  while (Date.now() < deadline) {
    if (isPhenomBlockingLoaderVisible()) {
      const isLoaderSettled = await waitForLoaderHidden();
      if (!isLoaderSettled) {
        console.warn("[phenom] loader did not settle before timeout");
        return false;
      }
    }
    await delay(50);
  }
  return true;
}
function isCiscoInitialApplicationStep() {
  return window.location.hostname === "careers.cisco.com" && isInitialApplicationStep(getStepInfo()) && !!getFormRoot();
}
function isTrackableParserField(field: any) {
  if (!(field instanceof HTMLElement) || !field.isConnected || (field as any).disabled || !isActuallyVisible(field) || field.closest(".resume-upload-wrapper")) return false;
  const tagName = field.tagName.toLowerCase();
  if (!["input", "textarea", "select"].includes(tagName)) return false;
  const inputType = tagName === "input" ? (field.getAttribute("type") || "text").toLowerCase() : "";
  if (["file", "hidden", "checkbox", "radio"].includes(inputType)) return false;
  const idAndName = `${field.getAttribute("id") || ""} ${field.getAttribute("name") || ""}`.toLowerCase();
  return !/(resumepath|resumename|resumefilesize|resumebucketid|resumerelativepath|isresume)/.test(idAndName);
}
function captureFormFieldSnapshot() {
  const fields = Array.from(getFormRoot()?.querySelectorAll("input, textarea, select") ?? []).filter(isTrackableParserField);
  return {
    fieldCount: fields.length,
    fieldSignature: fields.map((field: any, index) => [index, field.tagName, field.getAttribute("id") || "", field.getAttribute("name") || "", field.value || ""].join(":")).join("|")
  };
}
export function captureCiscoPhenomResumeParserBaseline() {
  return isCiscoInitialApplicationStep() ? captureFormFieldSnapshot() : null;
}
export async function waitForCiscoPhenomResumeParserToSettle(baseline, options: Record<string, any> = {}) {
  const startTimeoutMs = options.startTimeoutMs ?? CISCO_PARSER_START_TIMEOUT_MS;
  const settleTimeoutMs = options.settleTimeoutMs ?? CISCO_PARSER_SETTLE_TIMEOUT_MS;
  const quietMs = options.quietMs ?? CISCO_PARSER_QUIET_MS;
  const intervalMs = options.intervalMs ?? CISCO_PARSER_POLL_INTERVAL_MS;
  const observeTarget = document.documentElement || document.body;
  let lastSnapshot = baseline;
  let lastActivityAt = Date.now();
  let sawLoader = false;
  let sawFieldRewrite = false;
  const checkFieldRewrite = () => {
    const snapshot = captureFormFieldSnapshot();
    if (snapshot.fieldSignature !== lastSnapshot.fieldSignature) {
      lastSnapshot = snapshot;
      lastActivityAt = Date.now();
      sawFieldRewrite = true;
    }
  };
  const sawActivity = await waitForCondition(() => isPhenomBlockingLoaderVisible() ? (sawLoader = true, lastActivityAt = Date.now(), true) : (checkFieldRewrite(), sawFieldRewrite), {
    timeout: startTimeoutMs,
    interval: intervalMs,
    observeTarget
  });
  if (!sawActivity) {
    console.warn("[phenom] Cisco resume parser did not show activity after upload", {
      fieldCount: lastSnapshot.fieldCount,
      sawFieldRewrite
    });
    return false;
  }
  const isSettled = await waitForCondition(() => isPhenomBlockingLoaderVisible() ? (sawLoader = true, lastActivityAt = Date.now(), false) : (checkFieldRewrite(), Date.now() - lastActivityAt >= quietMs), {
    timeout: settleTimeoutMs,
    interval: intervalMs,
    observeTarget
  });
  return isSettled ? (console.log("[phenom] Cisco resume parser settled", {
    fieldCount: lastSnapshot.fieldCount,
    sawLoader,
    sawFieldRewrite
  }), true) : (console.warn("[phenom] Cisco resume parser did not settle after upload", {
    fieldCount: lastSnapshot.fieldCount,
    sawLoader,
    sawFieldRewrite
  }), false);
}
function isTruthyAnswer(value) {
  return ["true", "yes", "1", "checked", "agree", "agreed", "current"].includes(normalizeText(value));
}
function isFalsyAnswer(value) {
  return ["false", "no", "0", "unchecked", "disagree", "decline"].includes(normalizeText(value));
}
function getCleanLabelText(labelElement) {
  if (!labelElement) return "";
  const clone = labelElement.cloneNode(true);
  clone.querySelectorAll("input, .check, .checkmark, .required, [aria-hidden='true']").forEach(node => {
    node.remove();
  });
  return clone.textContent?.replace(/\s+/g, " ").trim() || "";
}
function getInputLabelText(input) {
  const label = input.id ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`) : null;
  return getCleanLabelText(label || input.closest("label") || input.parentElement);
}
function getCheckboxLabelText(checkbox) {
  const label = checkbox.closest("label");
  const dateRangeCheckbox = checkbox.closest(".daterangepicker-checkbox");
  const labelText = getCleanLabelText(label?.querySelector(".checkboxText")) || getCleanLabelText(label) || getCleanLabelText(dateRangeCheckbox?.querySelector(".checkboxText")) || getCleanLabelText(dateRangeCheckbox) || getInputLabelText(checkbox);
  return labelText.replace(/\*/g, " ").replace(/\s+/g, " ").trim();
}
function escapeCssIdentifier(value) {
  return typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(value) : value.replace(/["\\]/g, "\\$&");
}
function getFieldLabelText(field) {
  const label = field.id ? document.querySelector(`label[for="${escapeCssIdentifier(field.id)}"]`) : null;
  return (label?.textContent || field.closest(".form-group.field")?.querySelector("label.control-label, legend, label")?.textContent || "").replace(/\*/g, " ").replace(/\s+/g, " ").trim();
}
function resolveSelectElement(field, fallbackSelect) {
  const input = field.$input;
  const inputId = input?.id;
  if (inputId) {
    const selectById = document.getElementById(inputId);
    if (selectById instanceof HTMLSelectElement) return selectById;
  }
  const labelFor = field.$label?.getAttribute?.("for");
  if (labelFor) {
    const selectByLabelFor = document.getElementById(labelFor);
    if (selectByLabelFor instanceof HTMLSelectElement) return selectByLabelFor;
  }
  const inputName = input?.name;
  if (inputName) {
    const selectByName = Array.from(document.querySelectorAll("select")).find(select => select.name === inputName);
    if (selectByName) return selectByName;
  }
  const normalizedLabel = normalizeText(field.label);
  return normalizedLabel ? Array.from(document.querySelectorAll("select")).find(select => normalizeText(getFieldLabelText(select)) === normalizedLabel) || (fallbackSelect?.isConnected ? fallbackSelect : null) || (input?.isConnected ? input : null) : null;
}
function isPlaceholderOption(option) {
  const optionText = normalizeText(option.textContent);
  return !option.value && (optionText === "" || optionText === "select" || optionText === "please select" || optionText === "please select...");
}
function isPhoneCountryCodeLabel(label) {
  const labelKey = compactText(label);
  return labelKey.includes("phonecountrycode") || labelKey.includes("countryphonecode") || labelKey.includes("countryregionphonecode") || labelKey.includes("country") && labelKey.includes("phone") && labelKey.includes("code");
}
function isUnitedStatesValue(value) {
  return ["united states", "united states of america", "usa", "us"].includes(normalizeText(value));
}
function isUnitedStatesOption(option) {
  const optionText = normalizeText(option.textContent);
  const optionValue = normalizeText(option.value);
  return ["usa", "us"].includes(optionValue) || ["usa", "united states", "united states of america"].includes(optionText) || optionText.startsWith("usa (") || optionText.startsWith("united states (") || optionText.startsWith("united states of america (");
}
function firstNonEmptyString(value) {
  const values = Array.isArray(value) ? value : [value];
  for (const item of values) {
    const text = String(item ?? "").trim();
    if (text) return text;
  }
  return "";
}
function getPhoneCountryCodeAnswer(regularAnswers) {
  const entries = Object.entries(regularAnswers || {});
  const phoneCodeEntry = entries.find(([label]) => isPhoneCountryCodeLabel(label));
  if (phoneCodeEntry) return firstNonEmptyString(phoneCodeEntry[1]);
  const countryCodeEntry = entries.find(([label]) => compactText(label) === "countrycode");
  return countryCodeEntry ? firstNonEmptyString(countryCodeEntry[1]) : "";
}
function hasDialCodeOptions(select) {
  return Array.from(select.options).some(option => /\(\s*\+\s*\d/.test(option.textContent || ""));
}
function isPhoneCountryCodeSelect(select) {
  const descriptor = [getFieldLabelText(select), select.id, select.name, select.getAttribute("aria-label"), select.getAttribute("aria-labelledby")].join(" ");
  const descriptorKey = compactText(descriptor);
  const looksLikePhoneCode = isPhoneCountryCodeLabel(descriptor) || descriptorKey.includes("countrycode") && descriptorKey.includes("phone");
  return looksLikePhoneCode && hasDialCodeOptions(select);
}
function isRequiredSelect(select, fieldGroup) {
  return !select.disabled && (select.required || select.getAttribute("aria-required") === "true" || !!fieldGroup?.querySelector(".required") || !!fieldGroup?.querySelector(".error-detail, [role='alert'], .text-danger"));
}
function isSelectVisibleOrRequired(select) {
  const fieldGroup = select.closest(".form-group.field");
  return isActuallyVisible(select) || isRequiredSelect(select, fieldGroup);
}
function buildSelectFieldRule(select) {
  const fieldGroup = select.closest(".form-group.field");
  const label = getFieldLabelText(select) || select.getAttribute("aria-label") || select.id || "Country/Region Phone Code";
  return {
    label,
    required: select.required || select.getAttribute("aria-required") === "true" || !!fieldGroup?.querySelector(".required, .error-detail, [role='alert']"),
    type: FIELD_TYPE.SELECT,
    options: Array.from(select.options).map(option => option.textContent?.replace(/\s+/g, " ").trim() || "").filter(Boolean),
    $label: (select.id ? document.querySelector(`label[for="${escapeCssIdentifier(select.id)}"]`) : null) || fieldGroup || select,
    $input: select
  };
}
export async function fillPhoneCountryCodeSelectsFromRecord(regularAnswers) {
  const countryCode = getPhoneCountryCodeAnswer(regularAnswers);
  if (!countryCode) return [];
  const filledLabels = [];
  const formRoot = getFormRoot() ?? document;
  const phoneCodeSelects = Array.from(formRoot.querySelectorAll("select")).filter(select => !select.disabled && isSelectVisibleOrRequired(select) && isPhoneCountryCodeSelect(select));
  for (const select of phoneCodeSelects) {
    const selectedOption = select.selectedOptions?.[0];
    if (select.value && selectedOption && !isPlaceholderOption(selectedOption)) continue;
    const rule = buildSelectFieldRule(select);
    const isFilled = await fillSelectField(rule, countryCode);
    if (isFilled) filledLabels.push(rule.label);
  }
  return filledLabels;
}
export function findBestNativeSelectOption(options, value, label) {
  const targetValue = String(value ?? "").trim();
  if (!targetValue) return null;
  const normalizedTarget = normalizeText(targetValue);
  const enabledOptions = options.filter(option => !option.disabled && !option.closest?.("optgroup[disabled]") && !isPlaceholderOption(option));
  const exactMatches = enabledOptions.filter(option => {
    const optionText = normalizeText(option.textContent);
    const optionValue = normalizeText(option.value);
    return optionText === normalizedTarget || optionValue === normalizedTarget;
  });
  if (exactMatches.length > 1) return null;
  if (exactMatches.length === 1) return exactMatches[0];
  const isPhoneCodeField = isPhoneCountryCodeLabel(label);
  const isCountryField = normalizeText(label).includes("country") && !isPhoneCodeField;
  if ((isCountryField || isPhoneCodeField) && isUnitedStatesValue(targetValue)) {
    const usOption = enabledOptions.find(isUnitedStatesOption);
    if (usOption) return usOption;
  }
  const isPhoneField = normalizeText(label).includes("phone");
  if (isPhoneField) {
    if (MOBILE_ALIASES.includes(normalizedTarget)) {
      const mobileOption = enabledOptions.find(option => isExactChoiceMatch(option.textContent || option.value, "mobile"));
      if (mobileOption) return mobileOption;
    }
  }
  return findMatchOption(enabledOptions, targetValue) || null;
}
function isSelectValueCommitted(select, option) {
  if (!select?.isConnected) return false;
  const currentValue = normalizeText(select.value);
  const expectedValue = normalizeText(option.value);
  return !!currentValue && !!expectedValue && (select.value === option.value || currentValue === expectedValue);
}
async function selectNativeOption(select, option) {
  const options = Array.from(select.options);
  const optionIndex = options.findIndex(candidate => candidate === option);
  for (const currentOption of (select.focus(), simulateClick(select), optionIndex >= 0 && (select.selectedIndex = optionIndex), setNativeSelectValue(select, option.value), options)) currentOption.selected = currentOption === option;
  option.selected = true;
  select.setAttribute("value", option.value);
  dispatchBubblingEvent(select, "change");
  dispatchBubblingEvent(select, "input");
  dispatchBubblingEvent(select, "blur");
  dispatchBubblingEvent(select, "focusout");
  blurElement(select);
  await delay(160);
}
async function waitForSelectCommit(field, select, option) {
  const isCommitted = await waitForCondition(() => {
    const currentSelect = resolveSelectElement(field, select);
    return isSelectValueCommitted(currentSelect, option);
  }, {
    timeout: 900,
    interval: 50,
    observeTarget: document.body
  });
  return !!isCommitted && (await delay(150), isSelectValueCommitted(resolveSelectElement(field, select), option));
}
function getRadioLabelText(radio) {
  const label = radio.closest("label");
  const radioText = label?.querySelector(".radio-text");
  const text = getCleanLabelText(radioText);
  if (text) return text;
  const labelFor = radio.id ? document.querySelector(`label[for="${escapeCssIdentifier(radio.id)}"]`) : null;
  return getCleanLabelText(labelFor || label || radio.parentElement);
}
function getRadioClickTarget(radio) {
  return radio.closest("label") || (radio.id ? document.querySelector(`label[for="${escapeCssIdentifier(radio.id)}"]`) : null) || radio;
}
function resolveRadioInput(radio) {
  if (radio.isConnected) return radio;
  if (radio.id) {
    const radioById = document.getElementById(radio.id);
    if (radioById instanceof HTMLInputElement && radioById.type === "radio") return radioById;
  }
  const radios = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
  if (radio.name) {
    const radioByName = radios.find(candidate => candidate.name === radio.name && candidate.value === radio.value);
    if (radioByName) return radioByName;
  }
  const radioLabel = normalizeText(getRadioLabelText(radio));
  return radios.find(candidate => normalizeText(getRadioLabelText(candidate)) === radioLabel && normalizeText(candidate.value) === normalizeText(radio.value)) || null;
}
function getRadioGroupInputs(radio) {
  const groupRoot = radio.closest(".field-radio-group, .form-group.field") ?? document;
  const radios = Array.from(groupRoot.querySelectorAll('input[type="radio"]'));
  if (!radio.name) return radios;
  const sameNameRadios = radios.filter(candidate => candidate.name === radio.name);
  return sameNameRadios.length > 0 ? sameNameRadios : radios;
}
function isRadioChecked(radio) {
  if (!radio?.isConnected || !radio.checked || radio.disabled || radio.matches?.(":disabled") || radio.getAttribute("aria-disabled") === "true") return false;
  const isCheckedAttr = radio.getAttribute("ischecked");
  if (isCheckedAttr === "true") return true;
  if (isCheckedAttr === "false") return false;
  const ariaChecked = radio.getAttribute("aria-checked");
  return ariaChecked === "true" || ariaChecked !== "false" && radio.checked;
}
function isRadioOptionMatch(radio, value) {
  const normalizedValue = normalizeText(value);
  if (!normalizedValue) return false;
  const radioLabel = normalizeText(getRadioLabelText(radio));
  const radioValue = normalizeText(radio.value);
  const ariaLabel = normalizeText(radio.getAttribute("aria-label"));
  const candidates = [radioLabel, radioValue, ariaLabel].filter(Boolean);
  const compactValue = compactText(normalizedValue);
  return !!(candidates.some(candidate => candidate === normalizedValue) || compactValue && candidates.some(candidate => compactText(candidate) === compactValue) || isTruthyAnswer(normalizedValue) && (radioLabel === "yes" || radioValue === "true" || ariaLabel === "true") || isFalsyAnswer(normalizedValue) && (radioLabel === "no" || radioValue === "false" || ariaLabel === "false"));
}
async function clickRadio(radio) {
  if (radio.disabled || radio.matches?.(":disabled") || radio.getAttribute("aria-disabled") === "true") return;
  const clickTarget = getRadioClickTarget(radio);
  radio.focus();
  simulateClick(clickTarget);
  clickTarget.click();
  await delay(80);
  if (isRadioChecked(radio)) {
    blurElement(radio);
    return;
  }
  if (!(radio.disabled || radio.matches?.(":disabled")) && radio.getAttribute("aria-disabled") !== "true") {
    for (const groupRadio of getRadioGroupInputs(radio)) {
      groupRadio.checked = groupRadio === radio;
      groupRadio.setAttribute("aria-checked", groupRadio === radio ? "true" : "false");
      groupRadio.setAttribute("ischecked", groupRadio === radio ? "true" : "false");
    }
    dispatchBubblingEvent(radio, "input");
    dispatchBubblingEvent(radio, "change");
    dispatchBubblingEvent(radio, "click");
    getRadioClickTarget(radio).click();
    blurElement(radio);
    await delay(120);
  }
}
async function waitForRadioCommit(radio) {
  const isCommitted = await waitForCondition(() => isRadioChecked(resolveRadioInput(radio)), {
    timeout: 900,
    interval: 50,
    observeTarget: document.body
  });
  return !!isCommitted && (await delay(150), isRadioChecked(resolveRadioInput(radio)));
}
function resolveTextInput(input, context: Record<string, any> = {}) {
  if (input.isConnected && isActuallyVisible(input)) return input;
  if (input.id) {
    const inputById = document.getElementById(input.id);
    if ((inputById instanceof HTMLInputElement || inputById instanceof HTMLTextAreaElement) && inputById.tagName === input.tagName) return inputById;
  }
  if (input.name) {
    const inputByName = Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea")).find(candidate => candidate.name === input.name && candidate.tagName === input.tagName);
    if (inputByName) return inputByName;
  }
  const normalizedLabel = normalizeText(context.label);
  if (normalizedLabel) {
    const inputByLabel = Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea")).find(candidate => {
      if (candidate.type === "hidden" || candidate.type === "radio" || candidate.type === "checkbox" || candidate.disabled || candidate.tagName !== input.tagName || !isActuallyVisible(candidate)) return false;
      const fieldGroup = candidate.closest(".form-group.field");
      const candidateLabel = fieldGroup?.querySelector("label.control-label, legend, label")?.textContent?.replace(/\*/g, " ").replace(/\s+/g, " ").trim() || candidate.getAttribute("aria-label") || candidate.getAttribute("label") || "";
      return normalizeText(candidateLabel) === normalizedLabel;
    });
    if (inputByLabel) return inputByLabel;
  }
  return null;
}
async function waitForTextCommit(input, value, context = {}) {
  const isCommitted = await waitForCondition(() => {
    const currentInput = resolveTextInput(input, context);
    return isValueMatch(currentInput?.value, value);
  }, {
    timeout: 900,
    interval: 50,
    observeTarget: document.body
  });
  return !!isCommitted && (await delay(100), isValueMatch(resolveTextInput(input, context)?.value, value));
}
function getTypeaheadDisplayValue(input) {
  const inputValue = input.value.trim();
  if (inputValue) return inputValue;
  const container = input.closest(".rbt, .async-typeahead-v3, .form-group.field") ?? input.parentElement;
  return container?.querySelector(".rbt-token, .rbt-token-label, .rbt-input-main, [class*='token'], [class*='selected']")?.textContent?.replace(/\s+/g, " ").trim() || "";
}
function isTypeaheadInput(input) {
  return input.getAttribute("role") === "combobox" || input.getAttribute("aria-autocomplete") === "list" || input.getAttribute("data-attribute") === "asyncTypeahead" || !!input.closest(".rbt, .async-typeahead-v3");
}
async function waitForTypeaheadCommit(input, value, matchedOptionText?) {
  const expectedValues = [matchedOptionText, value].filter(candidate => !!candidate && candidate.trim().length > 0);
  const isCommitted = () => {
    const currentInput = resolveTextInput(input);
    if (!currentInput) return false;
    const displayedValue = getTypeaheadDisplayValue(currentInput);
    return expectedValues.some(expected => isValueMatch(displayedValue, expected));
  };
  const hasCommitted = await waitForCondition(isCommitted, {
    timeout: 900,
    interval: 50,
    observeTarget: document.body
  });
  return !!hasCommitted && (await delay(100), isCommitted());
}
function getCheckboxClickTarget(checkbox) {
  return checkbox.closest("label") || (checkbox.id ? document.querySelector(`label[for="${escapeCssIdentifier(checkbox.id)}"]`) : null) || checkbox.closest(".daterangepicker-checkbox") || checkbox;
}
function getCheckboxClickTargets(checkbox) {
  return [getCheckboxClickTarget(checkbox), checkbox.closest("label"), checkbox.id ? document.querySelector(`label[for="${escapeCssIdentifier(checkbox.id)}"]`) : null, checkbox.closest(".checkbox, .daterangepicker-checkbox"), checkbox].filter((target, index, targets) => !!target && targets.indexOf(target) === index);
}
function resolveCheckboxInput(checkbox, context: Record<string, any> = {}) {
  if (checkbox.isConnected) return checkbox;
  if (checkbox.id) {
    const checkboxById = document.getElementById(checkbox.id);
    if (checkboxById instanceof HTMLInputElement && checkboxById.type === "checkbox") return checkboxById;
  }
  const checkboxes = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
  if (checkbox.name) {
    const sameNameCheckboxes = checkboxes.filter(candidate => candidate.name === checkbox.name);
    const normalizedValue = normalizeText(checkbox.value);
    const matchingCheckbox = sameNameCheckboxes.find(candidate => normalizeText(candidate.value) === normalizedValue);
    if (matchingCheckbox) return matchingCheckbox;
    if (sameNameCheckboxes.length === 1) return sameNameCheckboxes[0];
  }
  const labelCandidates = [getCheckboxLabelText(checkbox), context.label].map(label => normalizeText(label)).filter(Boolean);
  return checkboxes.find(candidate => labelCandidates.includes(normalizeText(getCheckboxLabelText(candidate)))) || null;
}
function isCheckboxChecked(checkbox) {
  if (!checkbox) return false;
  const stateValues = [checkbox.getAttribute("ischecked"), checkbox.getAttribute("aria-checked"), checkbox.getAttribute("value")].map(attributeValue => normalizeText(attributeValue));
  const hasTrueState = stateValues.includes("true");
  const hasFalseState = stateValues.includes("false");
  if (checkbox.checked && hasTrueState) return true;
  if (!checkbox.checked && hasFalseState) return false;
  const isCheckedAttribute = normalizeText(checkbox.getAttribute("ischecked"));
  const ariaChecked = normalizeText(checkbox.getAttribute("aria-checked"));
  return isCheckedAttribute && isCheckedAttribute === ariaChecked ? isCheckedAttribute === "true" : isCheckedAttribute === "true" || isCheckedAttribute !== "false" && (ariaChecked === "true" || ariaChecked !== "false" && checkbox.checked);
}
function hasCheckboxState(checkbox, expectedChecked) {
  return isCheckboxChecked(checkbox) === expectedChecked;
}
function hasCheckboxStateMismatch(checkbox) {
  return ["ischecked", "aria-checked"].some(attributeName => {
    const attributeValue = normalizeText(checkbox.getAttribute(attributeName));
    return (attributeValue === "true" || attributeValue === "false") && attributeValue === "true" !== checkbox.checked;
  });
}
function isCheckboxStateCommitted(checkbox, expectedChecked) {
  return checkbox.checked === expectedChecked && !hasCheckboxStateMismatch(checkbox) && hasCheckboxState(checkbox, expectedChecked);
}
function isRequiredInput(input) {
  return input.required === true || input.getAttribute("required") != null || input.getAttribute("aria-required") === "true";
}
function getVisibleCheckboxContainer(checkbox) {
  const candidates = [checkbox, checkbox.closest("label"), checkbox.closest(".checkbox"), checkbox.closest(".form-group.field"), checkbox.closest("fieldset")].filter(candidate => !!candidate);
  return candidates.find(candidate => isActuallyVisible(candidate)) ?? null;
}
function isConsentCheckbox(checkbox) {
  const descriptorText = normalizeText([checkbox.id, checkbox.name, checkbox.getAttribute("aria-describedby"), checkbox.closest(".form-group.field")?.textContent, checkbox.closest("fieldset")?.id].join(" "));
  return descriptorText.includes("consent") || descriptorText.includes("agreement") || descriptorText.includes("optin") || descriptorText.includes("opt-in") || descriptorText.includes("opt in") || descriptorText.includes("privacy") || descriptorText.includes("applicantcertification") || descriptorText.includes("usconsentobject");
}
function getConsentCheckboxLabel(checkbox) {
  return getCheckboxLabelText(checkbox) || checkbox.getAttribute("aria-label") || checkbox.id || checkbox.name || "Required Consent";
}
async function setCheckboxChecked(checkbox, shouldBeChecked, options: Record<string, any> = {}) {
  const liveCheckbox = resolveCheckboxInput(checkbox, options);
  if (!liveCheckbox) return false;
  const clickTargetCount = getCheckboxClickTargets(liveCheckbox).length;
  for (let targetIndex = 0; targetIndex < clickTargetCount; targetIndex += 1) {
    const currentCheckbox = resolveCheckboxInput(liveCheckbox, options);
    if (!currentCheckbox) return false;
    if (options.consent) {
      if (isCheckboxStateCommitted(currentCheckbox, shouldBeChecked)) return true;
      if (currentCheckbox.checked === shouldBeChecked || shouldBeChecked && hasCheckboxStateMismatch(currentCheckbox)) return false;
    }
    const clickTarget = getCheckboxClickTargets(currentCheckbox)[targetIndex];
    if (!clickTarget) continue;
    clickTarget.scrollIntoView?.({
      block: "center",
      inline: "nearest"
    });
    currentCheckbox.focus();
    dispatchMouseEvent(clickTarget, "mousedown");
    dispatchMouseEvent(clickTarget, "mouseup");
    clickTarget.click();
    const isCommitted = await waitForCondition(() => {
      const refreshedCheckbox = resolveCheckboxInput(currentCheckbox, options);
      return !!refreshedCheckbox && (options.consent ? isCheckboxStateCommitted(refreshedCheckbox, shouldBeChecked) : hasCheckboxState(refreshedCheckbox, shouldBeChecked));
    }, {
      timeout: 450,
      interval: 50,
      observeTarget: currentCheckbox.closest(".form-group.field") || document.body
    });
    if (isCommitted) {
      blurElement(resolveCheckboxInput(currentCheckbox, options));
      return true;
    }
  }
  blurElement(resolveCheckboxInput(liveCheckbox, options));
  return false;
}
export async function fillRequiredConsentCheckboxes() {
  const consentCheckboxes = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).filter(checkbox => !checkbox.disabled && isRequiredInput(checkbox) && isConsentCheckbox(checkbox) && !!getVisibleCheckboxContainer(checkbox) && !isCheckboxStateCommitted(checkbox, true));
  const checkedLabels = [];
  for (const checkbox of consentCheckboxes) {
    const label = getConsentCheckboxLabel(checkbox);
    const isChecked = await setCheckboxChecked(checkbox, true, {
      label,
      consent: true
    });
    if (isChecked) checkedLabels.push(label);else console.warn("[phenom] required consent checkbox did not commit", {
      id: checkbox.id,
      label
    });
  }
  return checkedLabels;
}
function getResumeFileInput() {
  const uploadWrapper = document.querySelector(".resume-upload-wrapper");
  const wrapperFileInput = (uploadWrapper?.querySelector('input[type="file"]') ?? null) as HTMLInputElement;
  if (wrapperFileInput?.isConnected && !wrapperFileInput.disabled) return wrapperFileInput;
  const fileInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="file"]')).filter(input => input.isConnected && !input.disabled);
  return fileInputs.find(input => !!input.closest(".resume-upload-wrapper") && isActuallyVisible(input.closest(".resume-upload-wrapper"))) || fileInputs.find(input => isActuallyVisible(input)) || fileInputs[0] || null;
}
export async function waitForResumeFileInput() {
  return await getTargetOrTimeout(() => getResumeFileInput(), () => false, 25);
}
function getResumeUploadWrapper() {
  return document.querySelector(".resume-upload-wrapper");
}
function getCoverLetterFilesContainer() {
  return getPhenomCoverLetterField()?.container.querySelector("#cover-letter-files-div, .attachment-files") ?? null;
}
export function getCoverLetterFileInputSync() {
  return getPhenomCoverLetterField()?.input ?? null;
}
function getCoverLetterDeleteButton() {
  return getCoverLetterFilesContainer()?.querySelector(".delete-text, .icon-delete, .glyphicon-trash") ?? null;
}
function getCoverLetterDownloadLink() {
  return getCoverLetterFilesContainer()?.querySelector("a.download-link") ?? null;
}
function normalizeFileNameSignature(fileName) {
  return String(fileName ?? "").replace(/\.(pdf|docx?|rtf|txt)\b/gi, "").replace(/\s+/g, " ").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}
function getCoverLetterAttachmentText() {
  const downloadLink = getCoverLetterDownloadLink();
  const filesContainer = getCoverLetterFilesContainer();
  return [downloadLink?.textContent, downloadLink?.getAttribute("title"), downloadLink?.getAttribute("aria-label"), filesContainer?.textContent].filter(text => !!text && text.trim().length > 0).join(" ");
}
function getCoverLetterAttachmentState() {
  const hasControls = !!(getCoverLetterFilesContainer() && (getCoverLetterDownloadLink() || getCoverLetterDeleteButton()));
  return {
    hasControls,
    signature: normalizeFileNameSignature(getCoverLetterAttachmentText())
  };
}
function hasCoverLetterUploadUpdated(fileName, previousState) {
  const currentState = getCoverLetterAttachmentState();
  if (!currentState.hasControls) return false;
  if (!previousState.hasControls) return true;
  const normalizedFileName = normalizeFileNameSignature(fileName);
  return !!(normalizedFileName && currentState.signature.includes(normalizedFileName)) || currentState.signature !== previousState.signature;
}
function getSelectedFileName(fileInput) {
  const file = fileInput.files?.[0];
  return typeof file?.name === "string" ? file.name : "";
}
export function hasCoverLetterFieldPresence() {
  return !!getCoverLetterFileInputSync();
}
export function getCoverLetterFieldStatus() {
  const coverLetterField = getPhenomCoverLetterField();
  return coverLetterField ? coverLetterField.required ? "required" : "optional" : "";
}
async function waitForCoverLetterFileInput() {
  return await waitForCondition(() => !!getCoverLetterFileInputSync(), {
    timeout: 4000,
    interval: 100,
    observeTarget: document.body
  });
}
function getResumeUploadButton() {
  return document.querySelector('.resume-upload-wrapper button.upload-resume-btn[atm-id="resume-button"]');
}
function getResumeDeleteButton() {
  return document.querySelector(".has-resume.resume-info .deleteFile, .has-resume.resume-info a[aria-label='Delete']");
}
function getResumeDownloadLink() {
  return document.querySelector(".has-resume.resume-info .downloadFile, .has-resume.resume-info a[atm-id='uploadedresume-link']");
}
function getResumeInfoContainer() {
  return document.querySelector(".has-resume.resume-info");
}
function hasUploadedResume() {
  return !!(getResumeInfoContainer() && (getResumeDownloadLink() || getResumeDeleteButton()));
}
export function hasResumeFieldPresence() {
  return !!(getResumeUploadWrapper() && isActuallyVisible(getResumeUploadWrapper()) || getResumeUploadButton() && isActuallyVisible(getResumeUploadButton()));
}
async function waitForResumeUploadControls() {
  return await waitForCondition(() => !!getResumeUploadWrapper() && !!getResumeFileInput() && !!getResumeUploadButton(), {
    timeout: 4000,
    interval: 100,
    observeTarget: document.body
  });
}
async function deleteExistingResume() {
  let deleteButton: any = getResumeDeleteButton();
  let attempts = 0;
  while (deleteButton && attempts < 5) {
    deleteButton.click();
    const isDeleted = await waitForCondition(() => !getResumeDeleteButton(), {
      timeout: 2000,
      interval: 100,
      observeTarget: document.body
    });
    if (!isDeleted) break;
    await waitForCondition(() => !!getResumeFileInput(), {
      timeout: 2000,
      interval: 100,
      observeTarget: document.body
    });
    await delay(150);
    deleteButton = getResumeDeleteButton();
    attempts += 1;
  }
}
function getArrayRemoveButtons(arrayContainer) {
  return Array.from(arrayContainer.querySelectorAll('button[id*="array-button-remove-"], input[id*="array-button-remove-"], [role="button"][id*="array-button-remove-"]')).filter(button => isActuallyVisible(button)).sort((buttonA, buttonB) => {
    const indexA = Number(buttonA.id.match(/(\d+)$/)?.[1] || "-1");
    const indexB = Number(buttonB.id.match(/(\d+)$/)?.[1] || "-1");
    return indexB - indexA;
  });
}
async function removeExtraCompositeSections(fieldType) {
  let arrayContainer = getArrayContainer(fieldType);
  if (!arrayContainer) return;
  let sectionCount = getCompositeItemFieldsets(arrayContainer).length;
  while (sectionCount > 1) {
    const removeButton = getArrayRemoveButtons(arrayContainer)[0];
    if (!removeButton) break;
    removeButton.click();
    const isRemoved = await waitForCondition(() => {
      const currentContainer = getArrayContainer(fieldType);
      return !!currentContainer && countCompositeSections(currentContainer) < sectionCount;
    }, {
      timeout: 1500,
      interval: 100,
      observeTarget: document.body
    });
    if (!isRemoved || !(arrayContainer = getArrayContainer(fieldType))) break;
    sectionCount = countCompositeSections(arrayContainer);
    await delay(150);
  }
}
function findEndDateField(fieldset) {
  return fieldset ? Array.from(fieldset.querySelectorAll(".form-group.field")).find(field => {
    const labelText = field.querySelector("label.control-label, legend")?.textContent?.replace(/\s+/g, " ").trim().toLowerCase() || "";
    return labelText.includes("end date") && isActuallyVisible(field);
  }) ?? null : null;
}
async function uncheckCurrentlyWorkHere() {
  const employmentContainer = getArrayContainer(FIELD_TYPE.EMPLOYMENT);
  const firstEmploymentFieldset = employmentContainer ? getCompositeItemFieldsets(employmentContainer)[0] ?? null : null;
  if (!firstEmploymentFieldset) return;
  const currentlyWorkHereCheckbox = firstEmploymentFieldset.querySelector('input[type="checkbox"][id*="currentlyWorkHere"], input[type="checkbox"][name*="currentlyWorkHere"], input[type="checkbox"][aria-describedby*="currentlyWorkHere"]');
  if (currentlyWorkHereCheckbox) {
    if (isCheckboxChecked(currentlyWorkHereCheckbox)) {
      await setCheckboxChecked(currentlyWorkHereCheckbox, false);
      await waitForCondition(() => !isCheckboxChecked(currentlyWorkHereCheckbox), {
        timeout: 1000,
        interval: 50,
        observeTarget: firstEmploymentFieldset
      });
    }
    blurElement(currentlyWorkHereCheckbox);
    await waitForCondition(() => !!findEndDateField(firstEmploymentFieldset), {
      timeout: 1500,
      interval: 100,
      observeTarget: firstEmploymentFieldset
    });
  }
}
export async function preFillForm() {
  const stepInfo = getStepInfo();
  console.log("[phenom] preFillForm entry", {
    step: stepInfo.step,
    stepName: stepInfo.stepName
  });
  const hasFormRoot = await waitForCondition(() => !!getFormRoot(), {
    timeout: 3000,
    interval: 100,
    observeTarget: document.body
  });
  if (hasFormRoot) {
    if (isInitialApplicationStep(stepInfo)) {
      console.log("[phenom] preFillForm initial-step cleanup start");
      await waitForResumeUploadControls();
      await deleteExistingResume();
    }
    await ensureInitialCompositeSection(FIELD_TYPE.EDUCATION);
    await ensureInitialCompositeSection(FIELD_TYPE.EMPLOYMENT);
    await removeExtraCompositeSections(FIELD_TYPE.EDUCATION);
    await removeExtraCompositeSections(FIELD_TYPE.EMPLOYMENT);
    await uncheckCurrentlyWorkHere();
  }
}
function isEditableInput(input) {
  return !!input && input.isConnected && isActuallyVisible(input) && !input.disabled && !input.readOnly && !input.matches(":disabled") && input.getAttribute("aria-disabled") !== "true";
}
function isValueValidForInput(input, value) {
  if (!value || input.maxLength >= 0 && value.length > input.maxLength) return false;
  const probeInput = input.cloneNode(false);
  probeInput.value = value;
  return probeInput.validity.valid;
}
function isInputValueValid(input) {
  return isEditableInput(input) && input.validity.valid && input.getAttribute("aria-invalid") !== "true" && (input.maxLength < 0 || input.value.length <= input.maxLength);
}
export async function fillPhenomRegularTextField(input, value, label) {
  if (input.type === "tel" || /^(?:(?:primary|secondary|alternate|home|work|contact)\s+)?(?:phone|mobile(?:\s+phone)?|cell(?:\s+phone)?|telephone)(?:\s+number)?[\s:*]*$/i.test(label)) return await fillInputTextField(input, value, label);
  const textValue = String(value ?? "").trim();
  const resolveOptions = {
    label
  };
  const liveInput = resolveTextInput(input, resolveOptions);
  if (!isEditableInput(liveInput) || !isValueValidForInput(liveInput, textValue)) return false;
  const isFilled = await fillInputTextField(liveInput, textValue, label);
  const currentInput = resolveTextInput(liveInput, resolveOptions);
  return isFilled && isInputValueValid(currentInput) && normalizeText(currentInput.value) === normalizeText(textValue);
}
export async function fillInputTextField(input, value, label?) {
  const textValue = String(value ?? "").trim();
  if (!textValue) return false;
  const resolveOptions = {
    label
  };
  let liveInput = resolveTextInput(input, resolveOptions) || input;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt > 0) {
      await delay(250);
      liveInput = resolveTextInput(liveInput, resolveOptions) || liveInput;
    }
    liveInput.focus();
    setNativeInputValue(liveInput, textValue);
    dispatchValueEvents(liveInput);
    blurElement(liveInput);
    const isCommitted = await waitForTextCommit(liveInput, textValue, resolveOptions);
    if (isCommitted) return true;
  }
  const currentInput = resolveTextInput(liveInput, resolveOptions);
  console.warn("[phenom] text input did not commit", {
    label,
    value: textValue,
    inputId: input.id,
    currentInputId: currentInput?.id || "",
    currentValue: currentInput?.value || ""
  });
  return false;
}
function isAborted(signal) {
  return signal?.aborted === true;
}
function getLiveSearchInput(input) {
  return resolveTextInput(input);
}
function findSearchListbox(input) {
  if (input.getAttribute("aria-expanded") === "false") return null;
  const isVisibleListbox = element => {
    if (!(element instanceof HTMLElement)) return false;
    const isListbox = element.getAttribute("role") === "listbox" || element.classList?.contains("rbt-menu");
    return isListbox && element.isConnected && !element.hidden && element.getAttribute("aria-hidden") !== "true" && isActuallyVisible(element);
  };
  const controlledIds = [input.getAttribute("aria-controls"), input.getAttribute("aria-owns")].flatMap(attributeValue => String(attributeValue ?? "").split(/\s+/)).filter((id, index, ids) => id && ids.indexOf(id) === index);
  if (controlledIds.length > 0) {
    const controlledListboxes = Array.from(new Set(controlledIds.map(id => document.getElementById(id)).filter(isVisibleListbox)));
    return controlledListboxes.length === 1 ? controlledListboxes[0] : null;
  }
  const typeaheadContainer = input.closest(".rbt, .async-typeahead-v3");
  const localListboxes = Array.from(new Set(Array.from(typeaheadContainer?.querySelectorAll(LISTBOX_SELECTOR) || []).filter(isVisibleListbox)));
  if (localListboxes.length === 1) return localListboxes[0];
  if (localListboxes.length > 1) return null;
  const globalListboxes = Array.from(new Set(Array.from(document.querySelectorAll(LISTBOX_SELECTOR)).filter(isVisibleListbox)));
  return globalListboxes.length === 1 ? globalListboxes[0] : null;
}
function getOptionText(option) {
  return String(option.textContent ?? "").replace(/\s+/g, " ").trim();
}
function getVisibleListboxOptions(listbox) {
  return Array.from(listbox.querySelectorAll('[role="option"], .dropdown-item')).filter(option => option.isConnected && !option.hidden && option.getAttribute("aria-hidden") !== "true" && isActuallyVisible(option) && getOptionText(option).length > 0);
}
function isListboxLoading(listbox, options) {
  if (listbox.getAttribute("aria-busy") === "true") return true;
  const loadingIndicator = typeof listbox.querySelector === "function" ? listbox.querySelector('[aria-busy="true"], [aria-label*="loading" i], .loading, .loader, .spinner') : null;
  return !!(loadingIndicator && isActuallyVisible(loadingIndicator)) || options.some(option => {
    const optionText = getOptionText(option);
    const className = String(option.className ?? "");
    return LOADING_TEXT_PATTERN.test(optionText) || /\b(?:loading|loader|spinner)\b/iu.test(className);
  });
}
function isNoResultsOption(option) {
  return NO_RESULTS_TEXT_PATTERN.test(getOptionText(option));
}
function isCustomOption(option) {
  const optionText = getOptionText(option);
  return /\brbt-menu-custom-option\b/iu.test(String(option.className ?? "")) || /^add\s+new\s*:/iu.test(optionText) || /^other$/iu.test(optionText);
}
function getSelectableOptions(listbox) {
  const options = getVisibleListboxOptions(listbox);
  return options.filter(option => {
    const optionText = getOptionText(option);
    const className = String(option.className ?? "");
    return !LOADING_TEXT_PATTERN.test(optionText) && !NO_RESULTS_TEXT_PATTERN.test(optionText) && !TYPE_TO_SEARCH_PATTERN.test(optionText) && !isCustomOption(option) && !/\b(?:loading|loader|spinner)\b/iu.test(className);
  });
}
function getOptionValue(option, fallbackText) {
  const optionValue = option.getAttribute("data-value") || option.getAttribute("value") || option.getAttribute("data-id") || fallbackText;
  return optionValue.trim();
}
function snapshotListboxCandidates(listbox) {
  const options = getVisibleListboxOptions(listbox);
  if (isListboxLoading(listbox, options)) return {
    status: "loading",
    candidates: []
  };
  const candidates = [];
  const seenKeys = new Set();
  for (const option of getSelectableOptions(listbox)) {
    const text = getOptionText(option);
    const value = getOptionValue(option, text);
    const dedupeKey = `${normalizeText(text)}\u0000${normalizeText(value)}`;
    if (!(!text || !value || seenKeys.has(dedupeKey)) && (seenKeys.add(dedupeKey), candidates.push({
      candidate_key: `phenom-school-${candidates.length + 1}`,
      value,
      text
    }), candidates.length === 25)) break;
  }
  return candidates.length > 0 ? {
    status: "ready",
    candidates
  } : {
    status: options.some(isNoResultsOption) ? "no-results" : "empty",
    candidates: []
  };
}
function getSnapshotSignature(snapshot) {
  return JSON.stringify([snapshot.status, snapshot.candidates.map(candidate => [candidate.value, candidate.text])]);
}
async function prepareSchoolResponseCapture(expectedValue) {
  try {
    const response = await sendToBackground({
      name: "preparePhenomSchoolCapture",
      body: {
        captureResponse: true,
        expectedValue
      }
    });
    return typeof response?.captureId === "string" ? response.captureId : "";
  } catch {
    console.warn("[Phenom][SchoolSearch] response capture unavailable", {
      stage: "prepare"
    });
    return "";
  }
}
async function inspectSchoolResponseCapture(captureId, maxAttempts = CAPTURE_POLL_ATTEMPTS) {
  if (!captureId) return {
    captureStatus: "unavailable",
    responseEvidence: null
  };
  let lastCaptureStatus = "pending";
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    let response = null;
    try {
      response = await sendToBackground({
        name: "waitForPhenomSchoolCapture",
        body: {
          captureId,
          responseMode: "peek"
        }
      });
    } catch {
      console.warn("[Phenom][SchoolSearch] response capture unavailable", {
        stage: "inspect"
      });
      return {
        captureStatus: "inspect-unavailable",
        responseEvidence: null
      };
    }
    const captureStatus = response?.captureStatus ?? "failed";
    lastCaptureStatus = captureStatus;
    if (response?.responseEvidence) return {
      captureStatus,
      responseEvidence: response.responseEvidence
    };
    if (captureStatus !== "idle" && captureStatus !== "pending") return {
      captureStatus,
      responseEvidence: null
    };
    await delay(100);
  }
  return {
    captureStatus: lastCaptureStatus,
    responseEvidence: null
  };
}
async function matchEvidenceCandidates(input, responseEvidence) {
  if (responseEvidence.status === "failed") return {
    status: "failed",
    candidates: []
  };
  if (responseEvidence.status === "no-results") return {
    status: "no-results",
    candidates: []
  };
  const evidenceTexts = new Set(responseEvidence.candidateTexts.map(text => normalizeText(text)));
  const matchResult = await getTargetOrTimeout(() => {
    const liveInput = getLiveSearchInput(input);
    const listbox = liveInput ? findSearchListbox(liveInput) : null;
    if (!listbox) return null;
    const snapshot = snapshotListboxCandidates(listbox);
    if (snapshot.status !== "ready" || snapshot.candidates.length === 0) return null;
    const matchedCandidates = snapshot.candidates.filter(candidate => evidenceTexts.has(normalizeText(candidate.text)));
    return matchedCandidates.length === 0 ? null : {
      status: "ready",
      candidates: matchedCandidates
    };
  }, () => false, EVIDENCE_MATCH_ATTEMPTS);
  return matchResult ?? {
    status: "failed",
    candidates: []
  };
}
function findExactOptions(listbox, normalizedText, expectedValue = "") {
  return getSelectableOptions(listbox).filter(option => normalizeText(option.textContent) === normalizedText && (!expectedValue || normalizeText(getOptionValue(option, getOptionText(option))) === normalizeText(expectedValue)));
}
export async function capturePhenomSchoolCandidates(input, probeText) {
  const captureId = await prepareSchoolResponseCapture(probeText);
  const initialListbox = findSearchListbox(input);
  const initialSnapshot = initialListbox ? snapshotListboxCandidates(initialListbox) : null;
  const initialSignature = initialSnapshot?.status === "ready" || initialSnapshot?.status === "no-results" ? getSnapshotSignature(initialSnapshot) : "";
  const initialStatus = initialSnapshot?.status ?? "listbox-not-found";
  const isProbeTyped = await typePhenomSchoolProbe(input, probeText);
  if (!isProbeTyped) {
    console.warn("[Phenom][SchoolSearch] probe did not commit", {
      reason: "input-not-confirmed"
    });
    return {
      status: "failed",
      candidates: []
    };
  }
  const probeCapture = await inspectSchoolResponseCapture(captureId, PROBE_CAPTURE_POLL_ATTEMPTS);
  if (probeCapture.captureStatus === "idle" && !probeCapture.responseEvidence) {
    console.warn("[Phenom][SchoolSearch] request did not start; retrying probe " + JSON.stringify({
      inputId: getLiveSearchInput(input)?.id || input.id || "",
      responseCaptureStatus: probeCapture.captureStatus
    }));
    const isRetryTyped = await typePhenomSchoolProbe(input, probeText);
    if (!isRetryTyped) return {
      status: "failed",
      candidates: []
    };
  }
  let freshResultTransitionObserved = !initialSignature && initialSnapshot?.status !== "loading";
  let loadingCycleStarted = false;
  let lastListboxId = initialListbox?.id ?? "";
  let lastSnapshotStatus = initialStatus;
  let lastSignature = "";
  let stableSamples = 0;
  const settledResult = await getTargetOrTimeout(() => {
    const currentInput = getLiveSearchInput(input);
    const currentListbox = currentInput ? findSearchListbox(currentInput) : null;
    if (!currentListbox) {
      lastListboxId = "";
      lastSnapshotStatus = "listbox-not-found";
      lastSignature = "";
      stableSamples = 0;
      return null;
    }
    const snapshot = snapshotListboxCandidates(currentListbox);
    lastListboxId = currentListbox.id || "";
    lastSnapshotStatus = snapshot.status;
    if (snapshot.status === "loading") {
      loadingCycleStarted = true;
      lastSignature = "";
      stableSamples = 0;
      return null;
    }
    if (loadingCycleStarted) freshResultTransitionObserved = true;
    const signature = getSnapshotSignature(snapshot);
    return (snapshot.status !== "empty" && initialSignature && signature !== initialSignature && (freshResultTransitionObserved = true), snapshot.status !== "empty" && freshResultTransitionObserved) ? (signature === lastSignature ? stableSamples += 1 : (lastSignature = signature, stableSamples = 1), stableSamples < STABLE_SAMPLE_THRESHOLD) ? null : {
      status: snapshot.status,
      candidates: snapshot.candidates
    } : (lastSignature = "", stableSamples = 0, null);
  }, () => false, CANDIDATE_SETTLE_ATTEMPTS);
  const captureResult = probeCapture.responseEvidence ? probeCapture : await inspectSchoolResponseCapture(captureId);
  const responseEvidence = captureResult.responseEvidence;
  const evidenceResult = responseEvidence ? await matchEvidenceCandidates(input, responseEvidence) : null;
  if (evidenceResult && (settledResult || evidenceResult.status !== "failed")) {
    console.info("[Phenom][SchoolSearch] response evidence " + JSON.stringify({
      captureStatus: responseEvidence?.status,
      responseCandidateCount: responseEvidence?.candidateTexts.length,
      resultStatus: evidenceResult.status,
      resultCandidateCount: evidenceResult.candidates.length
    }));
    return evidenceResult;
  }
  if (!settledResult) {
    const failedInput = getLiveSearchInput(input);
    console.warn("[Phenom][SchoolSearch] candidates did not settle " + JSON.stringify({
      reason: "loading-or-empty-results",
      inputId: failedInput?.id || input.id || "",
      ariaExpanded: failedInput?.getAttribute("aria-expanded") ?? null,
      ariaControls: failedInput?.getAttribute("aria-controls") ?? null,
      ariaOwns: failedInput?.getAttribute("aria-owns") ?? null,
      initialSnapshotStatus: initialStatus,
      lastSnapshotStatus,
      lastListboxId,
      freshResultTransitionObserved,
      loadingCycleStarted,
      stableSamples,
      responseCaptureStatus: captureResult.captureStatus,
      responseHttpStatus: responseEvidence?.httpStatus ?? null,
      responseCandidateCount: responseEvidence?.candidateTexts.length ?? 0,
      evidenceResultStatus: evidenceResult?.status ?? null,
      evidenceResultCandidateCount: evidenceResult?.candidates.length ?? 0
    }));
    return {
      status: "failed",
      candidates: []
    };
  }
  if (captureResult.captureStatus !== "unavailable" && captureResult.captureStatus !== "inspect-unavailable" && captureResult.captureStatus !== "idle") return {
    status: "failed",
    candidates: []
  };
  const finalInput = getLiveSearchInput(input);
  const finalListbox = finalInput ? findSearchListbox(finalInput) : null;
  console.warn("[Phenom][SchoolSearch] candidates captured " + JSON.stringify({
    source: "visible-dom-listbox",
    inputId: finalInput?.id || "",
    listboxId: finalListbox?.id || "",
    candidateCount: settledResult.candidates.length,
    status: settledResult.status,
    stableSamples,
    loadingCycleStarted,
    responseCaptureStatus: captureResult.captureStatus
  }));
  return settledResult;
}
async function restoreSearchInputValue(input, value, signal?) {
  let currentInput = input;
  const dispatchedInputs = new WeakSet();
  const result = await getTargetOrTimeout(() => {
    if (isAborted(signal)) return null;
    const liveInput = getLiveSearchInput(currentInput);
    if (!liveInput) return null;
    currentInput = liveInput;
    if (!dispatchedInputs.has(liveInput) || liveInput.value !== value) {
      if (isAborted(signal) || (setNativeInputValue(liveInput, value), isAborted(signal)) || (liveInput.dispatchEvent(new Event("input", {
        bubbles: true
      })), isAborted(signal))) return null;
      liveInput.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      dispatchedInputs.add(liveInput);
    }
    const refreshedInput = getLiveSearchInput(liveInput);
    return refreshedInput && dispatchedInputs.has(refreshedInput) ? (currentInput = refreshedInput, refreshedInput.value === value || null) : null;
  }, () => isAborted(signal), 10);
  return result === true;
}
export async function typePhenomSchoolProbe(input, probeText, signal?) {
  const text = String(probeText ?? "");
  if (!normalizeText(text)) return false;
  let liveInput = getLiveSearchInput(input);
  if (!liveInput || isAborted(signal) || isAborted(signal)) return false;
  liveInput.focus();
  if (liveInput.value !== "") {
    const isCleared = await clearPhenomSchoolProbe(liveInput, signal);
    if (!isCleared || isAborted(signal) || !(liveInput = getLiveSearchInput(liveInput))) return false;
  }
  return !isAborted(signal) && (setNativeInputValue(liveInput, text), !isAborted(signal) && (liveInput.dispatchEvent(new Event("input", {
    bubbles: true
  })), !isAborted(signal) && (liveInput.dispatchEvent(new Event("change", {
    bubbles: true
  })), await delay(150), !isAborted(signal) && normalizeText(getLiveSearchInput(liveInput)?.value) === normalizeText(text))));
}
export async function clearPhenomSchoolProbe(input, signal) {
  let currentInput = input;
  for (let attempt = 0; attempt < 3 && !isAborted(signal); attempt += 1) {
    const liveInput = getLiveSearchInput(currentInput);
    if (!liveInput) break;
    currentInput = liveInput;
    if (liveInput.value !== "") {
      if (isAborted(signal) || (setNativeInputValue(liveInput, ""), isAborted(signal)) || (liveInput.dispatchEvent(new Event("input", {
        bubbles: true
      })), isAborted(signal))) return false;
      liveInput.dispatchEvent(new Event("change", {
        bubbles: true
      }));
    }
    await delay(50);
    if (isAborted(signal)) break;
    const refreshedInput = getLiveSearchInput(currentInput);
    if (refreshedInput?.value === "") return true;
  }
  return false;
}
export async function fillResolvedPhenomSchoolField(input, value, searchText = "", expectedValue = "") {
  const targetText = String(value ?? "");
  const normalizedTarget = normalizeText(targetText);
  if (!normalizedTarget) return false;
  const liveInput = getLiveSearchInput(input);
  if (!liveInput) {
    console.warn("[phenom] resolved school fill failed", {
      stage: "type",
      reason: "live-input-missing"
    });
    return false;
  }
  const originalValue = liveInput.value;
  const restoreAndFail = async (stage, reason, optionCount = 0) => {
    const isRestored = await restoreSearchInputValue(liveInput, originalValue);
    console.warn("[Phenom][SchoolSearch] exact commit failed " + JSON.stringify({
      stage,
      optionCount,
      reason,
      restored: isRestored
    }));
    return false;
  };
  if (normalizeText(liveInput.value) === normalizedTarget) return true;
  const commitOption = async (match, shouldClearInput = false) => {
    if (shouldClearInput) setNativeInputValue(match.input, "");
    simulateClick(match.option);
    const committedInput = await getTargetOrTimeout(() => {
      const currentInput = getLiveSearchInput(match.input);
      return currentInput && normalizeText(getTypeaheadDisplayValue(currentInput)) === normalizedTarget ? currentInput : null;
    }, () => false, 10);
    return committedInput !== null;
  };
  const currentListbox = findSearchListbox(liveInput);
  if (currentListbox && normalizeText(liveInput.value)) {
    const exactOptions = findExactOptions(currentListbox, normalizedTarget, expectedValue);
    console.info("[Phenom][SchoolSearch] exact commit candidate " + JSON.stringify({
      source: "current-search-listbox",
      inputId: liveInput.id || "",
      listboxId: currentListbox.id || "",
      optionCount: getSelectableOptions(currentListbox).length,
      exactOptionCount: exactOptions.length,
      valueCheck: !!expectedValue
    }));
    if (exactOptions.length === 1) {
      const isListboxCommitted = await commitOption({
        input: liveInput,
        option: exactOptions[0]
      });
      return !!isListboxCommitted || (await restoreAndFail("commit", "exact-value-not-committed", getSelectableOptions(currentListbox).length));
    }
  }
  const searchTerms = [targetText, searchText].map(term => String(term ?? "").trim()).filter((term, index, terms) => term.length > 0 && terms.indexOf(term) === index);
  let lastOptionCount = 0;
  for (const searchTerm of searchTerms) {
    const searchInput = getLiveSearchInput(liveInput);
    if (!searchInput) continue;
    const searchSource = normalizeText(searchTerm) === normalizedTarget ? "selected-value" : "selected-round-search";
    console.info("[Phenom][SchoolSearch] exact commit search " + JSON.stringify({
      source: searchSource,
      inputId: searchInput.id || ""
    }));
    searchInput.focus();
    setNativeInputValue(searchInput, searchTerm);
    searchInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    searchInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(150);
    const searchMatch = await getTargetOrTimeout(() => {
      const currentInput = getLiveSearchInput(searchInput);
      if (!currentInput) return null;
      const listbox = findSearchListbox(currentInput);
      if (!listbox) return null;
      const selectableOptions = getSelectableOptions(listbox);
      lastOptionCount = selectableOptions.length;
      const matchingOptions = findExactOptions(listbox, normalizedTarget, expectedValue);
      return matchingOptions.length === 1 ? {
        input: currentInput,
        option: matchingOptions[0],
        optionCount: selectableOptions.length
      } : null;
    }, () => false, 25);
    if (!searchMatch) {
      console.info("[Phenom][SchoolSearch] exact commit search result " + JSON.stringify({
        source: searchSource,
        inputId: searchInput.id || "",
        optionCount: lastOptionCount,
        exactOptionCount: 0
      }));
      continue;
    }
    console.info("[Phenom][SchoolSearch] exact commit search result " + JSON.stringify({
      source: searchSource,
      inputId: searchMatch.input.id || "",
      optionCount: searchMatch.optionCount,
      exactOptionCount: 1
    }));
    const isSearchCommitted = await commitOption(searchMatch, true);
    if (isSearchCommitted) return true;
    return await restoreAndFail("commit", "exact-value-not-committed", searchMatch.optionCount);
  }
  return await restoreAndFail("options", "unique-exact-missing", lastOptionCount);
}
export async function fillSearchField(input, value, options?) {
  const textValue = String(value ?? "").trim();
  if (!textValue) return false;
  const logFailure = (message, details, redactedDetails) => {
    console.warn(message, options?.redactValues === true ? redactedDetails : details);
  };
  input.focus();
  setNativeInputValue(input, textValue);
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  const listbox = await getTargetOrTimeout(() => {
    const ownedListboxId = input.getAttribute("aria-owns");
    if (ownedListboxId) {
      const ownedListbox = document.getElementById(ownedListboxId);
      if (ownedListbox && ownedListbox.getAttribute("role") === "listbox") return ownedListbox;
    }
    const typeaheadRoot = input.closest(".rbt");
    if (typeaheadRoot) {
      const menu = typeaheadRoot.querySelector('[role="listbox"], .rbt-menu');
      if (menu) return menu;
    }
    return document.querySelector('[role="listbox"].show, .rbt-menu.dropdown-menu.show, [role="listbox"]');
  }, () => false, 25);
  if (!listbox) {
    blurElement(input);
    if (isTypeaheadInput(input)) {
      logFailure("[phenom] search input listbox not found", {
        value: textValue,
        currentValue: getTypeaheadDisplayValue(input)
      }, {
        stage: "options",
        reason: "listbox-not-found",
        optionCount: 0
      });
      return false;
    }
    const isCommittedWithoutListbox = await waitForTypeaheadCommit(input, textValue);
    if (!isCommittedWithoutListbox) logFailure("[phenom] search input did not commit without listbox", {
      value: textValue,
      currentValue: getTypeaheadDisplayValue(input)
    }, {
      stage: "commit",
      reason: "value-not-committed",
      optionCount: 0
    });
    return isCommittedWithoutListbox;
  }
  await delay(150);
  const optionElements = Array.from(listbox.querySelectorAll('[role="option"], .dropdown-item')).filter(option => normalizeText(option.textContent).length > 0);
  if (optionElements.length === 0) {
    logFailure("[phenom] search input has no options", {
      value: textValue
    }, {
      stage: "options",
      reason: "no-options",
      optionCount: 0
    });
    return false;
  }
  const matchedOption = findExactChoice(optionElements, textValue, option => option.textContent);
  if (!matchedOption) {
    logFailure("[phenom] search option not matched", {
      value: textValue,
      options: optionElements.map(option => option.textContent?.trim() || "")
    }, {
      stage: "options",
      reason: "option-not-matched",
      optionCount: optionElements.length
    });
    return false;
  }
  const matchedText = matchedOption.textContent?.trim() || "";
  matchedOption.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(30);
  matchedOption.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  matchedOption.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(150);
  blurElement(input);
  const isCommitted = await waitForTypeaheadCommit(input, textValue, matchedText);
  if (!isCommitted) logFailure("[phenom] search option did not commit", {
    value: textValue,
    matchedOption: matchedText,
    currentValue: getTypeaheadDisplayValue(input)
  }, {
    stage: "commit",
    reason: "option-not-committed",
    optionCount: optionElements.length
  });
  return isCommitted;
}
function detectDateFormatToken(formatText) {
  if (!formatText) return;
  const formatMatch = formatText.match(/\b(?:YYYY-MM-DD|YYYY\/MM\/DD|MM\/DD\/YYYY|MM\/YYYY|YYYY)\b/i);
  return formatMatch?.[0]?.toUpperCase();
}
function isMonthYearFormat(formatText) {
  return detectDateFormatToken(formatText) === "MM/YYYY";
}
function isYearOnlyFormat(formatText) {
  return detectDateFormatToken(formatText) === "YYYY";
}
function parseDateValue(rawValue) {
  const trimmedValue = String(rawValue ?? "").trim();
  if (!trimmedValue) return null;
  const parsedDate = dayjs(trimmedValue, ["YYYY-MM-DD", "YYYY/MM/DD", "YYYY/M/D", "MM/DD/YYYY", "M/D/YYYY", "MM/YYYY", "M/YYYY", "YYYY-MM", "YYYY/M", "YYYY/MM", "MMM YYYY", "MMMM YYYY", "YYYY"], true);
  return parsedDate.isValid() ? parsedDate : null;
}
function normalizeDateValue(rawValue, preferredFormat) {
  const trimmedValue = String(rawValue ?? "").trim();
  if (!trimmedValue) return "";
  if (normalizeText(trimmedValue) === "current") return "current";
  const parsedDate = parseDateValue(trimmedValue);
  return parsedDate ? isMonthYearFormat(preferredFormat) ? /^\d{4}$/.test(trimmedValue) ? `01/${trimmedValue}` : parsedDate.format("MM/YYYY") : detectDateFormatToken(preferredFormat) === "MM/DD/YYYY" ? /^\d{4}$/.test(trimmedValue) ? `01/01/${trimmedValue}` : parsedDate.format("MM/DD/YYYY") : isYearOnlyFormat(preferredFormat) ? parsedDate.format("YYYY") : /^\d{4}$/.test(trimmedValue) ? `${trimmedValue}-01-01` : /^\d{4}-\d{2}$/.test(trimmedValue) ? `${trimmedValue}-01` : parsedDate.format("YYYY-MM-DD") : trimmedValue;
}
function getDateValueDebugInfo(rawValue) {
  const trimmedValue = String(rawValue ?? "").trim();
  const parsedDate = parseDateValue(trimmedValue);
  return {
    present: trimmedValue !== "",
    length: trimmedValue.length,
    parsed: parsedDate ? {
      year: parsedDate.year(),
      month: parsedDate.month() + 1,
      day: parsedDate.date()
    } : null
  };
}
function getDateInputDebugInfo(input) {
  const currentInput = resolveTextInput(input);
  return {
    inputId: input.id,
    inputName: input.name,
    connected: input.isConnected,
    currentInputId: currentInput?.id || "",
    currentInputName: currentInput?.name || "",
    currentValue: getDateValueDebugInfo(currentInput?.value)
  };
}
async function openDatePickerPopper(input) {
  input.focus();
  input.click();
  return await getTargetOrTimeout(() => {
    const currentInput = resolveTextInput(input);
    if (!currentInput) return null;
    const calendarWidget = currentInput.closest(".calendar-widget") || currentInput.closest(".react-datepicker-wrapper")?.parentElement;
    return calendarWidget ? calendarWidget.querySelector(".react-datepicker-popper") : document.querySelector(".react-datepicker-popper");
  }, () => false, 25);
}
function getRangeSelect(popper) {
  return popper.querySelector(".range-select, .react-datepicker__year-select");
}
function getYearSelect(popper) {
  return popper.querySelector(".react-datepicker__year-select") || Array.from(popper.querySelectorAll(".range-select")).find(select => Array.from(select.options).some(option => /^\d{4}$/.test(option.value))) || null;
}
function getMonthSelect(popper) {
  return popper.querySelector(".react-datepicker__month-select") || Array.from(popper.querySelectorAll(".range-select")).find(select => Array.from(select.options).some(option => /^(january|february|march|april|may|june|july|august|september|october|november|december)$/i.test(option.value))) || null;
}
function selectNativeOptionByValue(select, optionValue) {
  const matchedOption = Array.from(select.options).find(option => option.value === optionValue);
  return !!matchedOption && (select.value = matchedOption.value, matchedOption.selected = true, select.dispatchEvent(new Event("input", {
    bubbles: true
  })), select.dispatchEvent(new Event("change", {
    bubbles: true
  })), true);
}
function getSelectYearRange(select) {
  const years = Array.from(select.options).map(option => Number(option.value)).filter(year => Number.isFinite(year));
  return years.length === 0 ? null : {
    minYear: Math.min(...years),
    maxYear: Math.max(...years)
  };
}
async function clickPopperNavigationButton(popper, direction) {
  const labelPattern = direction === "previous" ? /previous/i : /next/i;
  const navigationButton = Array.from(popper.querySelectorAll("button")).filter(button => !button.disabled).find(candidateButton => labelPattern.test(candidateButton.getAttribute("aria-label") || ""));
  return !!navigationButton && (simulateClick(navigationButton), navigationButton.click(), await delay(150), true);
}
async function selectYearInRangeSelect(popper, yearText) {
  const targetYear = Number(yearText);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const rangeSelect = getRangeSelect(popper);
    if (!rangeSelect) return true;
    const matchedOption = Array.from(rangeSelect.options).find(option => option.value === yearText);
    if (matchedOption) {
      rangeSelect.value = yearText;
      matchedOption.selected = true;
      rangeSelect.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      rangeSelect.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(150);
      return true;
    }
    const yearRange = getSelectYearRange(rangeSelect);
    if (!yearRange || !Number.isFinite(targetYear)) break;
    const navigated = targetYear < yearRange.minYear ? await clickPopperNavigationButton(popper, "previous") : targetYear > yearRange.maxYear && (await clickPopperNavigationButton(popper, "next"));
    if (!navigated) break;
  }
  return false;
}
async function waitForMonthYearCommit(input, targetDate) {
  const isCommitted = () => {
    const currentValue = String(resolveTextInput(input)?.value ?? "").trim();
    if (!currentValue || /^\d{4}$/.test(currentValue)) return false;
    const parsedValue = parseDateValue(currentValue);
    return !!parsedValue && parsedValue.isSame(targetDate, "month");
  };
  const conditionMet = await waitForCondition(isCommitted, {
    timeout: 900,
    interval: 50,
    observeTarget: document.body
  });
  return !!conditionMet && (await delay(100), isCommitted());
}
async function typeMonthYearValue(input, dateText, targetDate) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt > 0) await delay(250);
    const currentInput = resolveTextInput(input);
    if (!currentInput) break;
    currentInput.focus();
    setNativeInputValue(currentInput, dateText);
    dispatchValueEvents(currentInput);
    blurElement(resolveTextInput(currentInput));
    if (await waitForMonthYearCommit(input, targetDate)) return true;
  }
  return false;
}
async function fillMonthYearDatePicker(input, dateText) {
  const targetDate = parseDateValue(dateText);
  if (!targetDate) {
    console.warn("[phenom][date-debug] month-year parse failed", {
      ...getDateInputDebugInfo(input),
      target: getDateValueDebugInfo(dateText)
    });
    return false;
  }
  const popper = await openDatePickerPopper(input);
  if (!popper) {
    console.warn("[phenom][date-debug] month-year popper missing", {
      ...getDateInputDebugInfo(input),
      target: getDateValueDebugInfo(dateText)
    });
    return await typeMonthYearValue(input, dateText, targetDate);
  }
  const targetYear = String(targetDate.year());
  const monthIndex = targetDate.month();
  const monthName = targetDate.format("MMMM");
  const monthShortName = targetDate.format("MMM");
  recordPhenomDateDebug("month-year picker opened", {
    ...getDateInputDebugInfo(input),
    target: getDateValueDebugInfo(dateText),
    popperInSameWidget: input.closest(".calendar-widget")?.contains(popper) === true
  });
  const yearSelected = await selectYearInRangeSelect(popper, targetYear);
  if (!yearSelected) {
    const yearSelect = getRangeSelect(popper);
    console.warn("[phenom] month-year datepicker year not available", {
      value: dateText,
      year: targetYear,
      years: yearSelect ? Array.from(yearSelect.options).map(option => option.value) : []
    });
    return await typeMonthYearValue(input, dateText, targetDate);
  }
  const monthOption = await getTargetOrTimeout(() => {
    const monthByClass = popper.querySelector(`.react-datepicker__month-text.react-datepicker__month-${monthIndex}:not(.react-datepicker__month-text--disabled)`);
    return monthByClass || Array.from(popper.querySelectorAll(".react-datepicker__month-text")).find(monthCell => {
      const cellText = normalizeText(monthCell.textContent);
      const cellAriaLabel = normalizeText(monthCell.getAttribute("aria-label"));
      return (cellText === normalizeText(monthShortName) || cellText === normalizeText(monthName)) && (!cellAriaLabel || cellAriaLabel.includes(targetYear));
    }) || null;
  }, () => false, 20);
  if (!monthOption) {
    console.warn("[phenom][date-debug] month option missing", {
      ...getDateInputDebugInfo(input),
      target: getDateValueDebugInfo(dateText),
      monthIndex,
      monthName
    });
    return await typeMonthYearValue(input, dateText, targetDate);
  }
  simulateClick(monthOption);
  monthOption.click();
  await delay(180);
  blurElement(resolveTextInput(input));
  const committed = await waitForMonthYearCommit(input, targetDate);
  recordPhenomDateDebug("month-year selection readback", {
    ...getDateInputDebugInfo(input),
    target: getDateValueDebugInfo(dateText),
    committed
  });
  return !!committed || (await typeMonthYearValue(input, dateText, targetDate));
}
function getEnabledYearCells(popper) {
  return Array.from(popper.querySelectorAll(".react-datepicker__year-text")).filter(cell => !cell.classList.contains("react-datepicker__year-text--disabled"));
}
function getVisibleYearRange(popper) {
  const years = getEnabledYearCells(popper).map(cell => Number(normalizeText(cell.textContent))).filter(year => Number.isFinite(year));
  return years.length === 0 ? null : {
    minYear: Math.min(...years),
    maxYear: Math.max(...years)
  };
}
async function navigateYearPickerPage(popper, direction) {
  const labelPattern = direction === "previous" ? /previous year/i : /next year/i;
  const navigationButton = Array.from(popper.querySelectorAll("button")).filter(button => !button.disabled).find(candidateButton => labelPattern.test(candidateButton.getAttribute("aria-label") || ""));
  if (!navigationButton) return false;
  const previousRange = getVisibleYearRange(popper);
  return !!previousRange && (navigationButton.click(), await waitForCondition(() => {
    const currentRange = getVisibleYearRange(popper);
    return currentRange != null && (currentRange.minYear !== previousRange.minYear || currentRange.maxYear !== previousRange.maxYear);
  }, {
    timeout: 450,
    interval: 20,
    observeTarget: popper
  }));
}
async function findYearPickerCell(popper, targetYearText) {
  const targetYear = Number(targetYearText);
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const yearCell = getEnabledYearCells(popper).find(cell => normalizeText(cell.textContent) === targetYearText);
    if (yearCell) return yearCell;
    const visibleRange = getVisibleYearRange(popper);
    if (!visibleRange || !Number.isFinite(targetYear)) break;
    const direction = targetYear < visibleRange.minYear ? "previous" : targetYear > visibleRange.maxYear ? "next" : null;
    if (!direction) break;
    const moved = await navigateYearPickerPage(popper, direction);
    recordPhenomDateDebug("year range navigation", {
      targetYear: targetYearText,
      direction,
      attempt: attempt + 1,
      visibleRange,
      moved
    });
    if (!moved) break;
  }
  return null;
}
async function fillYearDatePicker(input, dateText) {
  const parsedDate = parseDateValue(dateText);
  if (!parsedDate) return await fillInputTextField(input, dateText);
  const targetYear = String(parsedDate.year());
  const popper = await openDatePickerPopper(input);
  if (!popper) return await fillInputTextField(input, targetYear);
  recordPhenomDateDebug("year picker opened", {
    ...getDateInputDebugInfo(input),
    target: getDateValueDebugInfo(targetYear),
    popperInSameWidget: input.closest(".calendar-widget")?.contains(popper) === true
  });
  const yearCell = await findYearPickerCell(popper, targetYear);
  if (!yearCell) {
    const visibleYears = Array.from(popper.querySelectorAll(".react-datepicker__year-text")).map(cell => normalizeText(cell.textContent));
    recordPhenomDateDebug("year option missing", {
      ...getDateInputDebugInfo(input),
      targetYear,
      visibleYears,
      previousButtonPresent: Array.from(popper.querySelectorAll("button")).some(button => /previous year/i.test(button.getAttribute("aria-label") || "")),
      nextButtonPresent: Array.from(popper.querySelectorAll("button")).some(candidateButton => /next year/i.test(candidateButton.getAttribute("aria-label") || ""))
    });
    return await fillInputTextField(input, targetYear);
  }
  simulateClick(yearCell);
  yearCell.click();
  blurElement(input);
  const committed = await waitForCondition(() => normalizeText(resolveTextInput(input)?.value) === targetYear, {
    timeout: 900,
    interval: 50,
    observeTarget: document.body
  });
  recordPhenomDateDebug("year selection readback", {
    ...getDateInputDebugInfo(input),
    target: getDateValueDebugInfo(targetYear),
    committed
  });
  return !!committed || (await fillInputTextField(input, targetYear));
}
export async function fillDateField(input, rawValue, preferredFormat) {
  const originalInput = input;
  const currentInput = resolveTextInput(originalInput);
  if (!currentInput) {
    console.warn("[phenom][date-debug] current date input missing", {
      inputId: originalInput.id,
      inputName: originalInput.name,
      previousInputConnected: originalInput.isConnected
    });
    return false;
  }
  input = currentInput;
  const normalizedValue = normalizeDateValue(rawValue, preferredFormat);
  recordPhenomDateDebug("fill start", {
    ...getDateInputDebugInfo(input),
    inputReacquired: input !== originalInput,
    previousInputConnected: originalInput.isConnected,
    preferredFormat,
    mode: isMonthYearFormat(preferredFormat) ? "month-year" : isYearOnlyFormat(preferredFormat) ? "year" : "date",
    source: getDateValueDebugInfo(rawValue),
    target: getDateValueDebugInfo(normalizedValue)
  });
  if (!normalizedValue) {
    console.warn("[phenom][date-debug] normalized value empty", {
      ...getDateInputDebugInfo(input),
      preferredFormat
    });
    return false;
  }
  if (normalizeText(normalizedValue) === "current") {
    const fieldset = input.closest("fieldset[id]");
    const currentlyWorkHereCheckbox = fieldset?.querySelector('input[type="checkbox"][id*="currentlyWorkHere"]');
    return !!currentlyWorkHereCheckbox && (await setCheckboxChecked(currentlyWorkHereCheckbox, true), await waitForCondition(() => isCheckboxChecked(currentlyWorkHereCheckbox), {
      timeout: 900,
      interval: 50,
      observeTarget: fieldset || document.body
    }));
  }
  if (isMonthYearFormat(preferredFormat)) return await fillMonthYearDatePicker(input, normalizedValue);
  if (isYearOnlyFormat(preferredFormat)) return await fillYearDatePicker(input, normalizedValue);
  const targetDate = parseDateValue(normalizedValue);
  if (!targetDate) return await fillInputTextField(input, normalizedValue);
  const targetYear = String(targetDate.year());
  const monthIndex = targetDate.month();
  const dayOfMonth = targetDate.date();
  const popper = await openDatePickerPopper(input);
  if (!popper) return await fillInputTextField(input, normalizedValue);
  const yearSelect = getYearSelect(popper);
  if (yearSelect) {
    const yearSelected = selectNativeOptionByValue(yearSelect, targetYear);
    if (!yearSelected) return await fillInputTextField(input, normalizedValue);
    await delay(120);
  }
  const monthSelect = getMonthSelect(popper);
  if (monthSelect) {
    const monthValue = monthSelect.querySelector(`option[value="${monthIndex}"]`) != null ? String(monthIndex) : targetDate.format("MMMM");
    const monthSelected = selectNativeOptionByValue(monthSelect, monthValue);
    if (!monthSelected) return await fillInputTextField(input, normalizedValue);
    await delay(120);
  }
  const dayClassName = `react-datepicker__day--${String(dayOfMonth).padStart(3, "0")}`;
  const dayCell = await getTargetOrTimeout(() => popper.querySelector(`.${dayClassName}:not(.react-datepicker__day--outside-month):not(.react-datepicker__day--disabled)`), () => false, 20);
  if (dayCell) {
    dayCell.click();
    await delay(150);
    input.blur();
    const isDayCommitted = () => {
      const currentValue = resolveTextInput(input)?.value;
      const parsedValue = currentValue ? parseDateValue(currentValue) : null;
      return !!parsedValue && parsedValue.isSame(targetDate, "day");
    };
    const conditionMet = await waitForCondition(isDayCommitted, {
      timeout: 900,
      interval: 50,
      observeTarget: document.body
    });
    if (conditionMet && (await delay(100), isDayCommitted())) return true;
  }
  return await fillInputTextField(input, normalizedValue);
}
export async function fillSelectField(rule, answer) {
  const answerText = String(answer ?? "").trim();
  if (!answerText) return false;
  const selectElement = resolveSelectElement(rule, null);
  if (!selectElement) return false;
  const matchedOption = findBestNativeSelectOption(Array.from(selectElement.options), answerText, rule.label);
  if (!matchedOption) {
    console.warn("[phenom] select option not matched", {
      label: rule.label,
      value: answerText,
      options: Array.from(selectElement.options).map(option => ({
        value: option.value,
        text: option.textContent?.trim() || ""
      }))
    });
    return false;
  }
  await selectNativeOption(selectElement, matchedOption);
  let committed = await waitForSelectCommit(rule, selectElement, matchedOption);
  if (!committed) {
    const refreshedSelect = resolveSelectElement(rule, selectElement);
    if (refreshedSelect) {
      const retryOption = findBestNativeSelectOption(Array.from(refreshedSelect.options), answerText, rule.label);
      if (retryOption) {
        await selectNativeOption(refreshedSelect, retryOption);
        committed = await waitForSelectCommit(rule, refreshedSelect, retryOption);
      }
    }
  }
  if (!committed) console.warn("[phenom] select option did not commit", {
    label: rule.label,
    value: answerText,
    matchedOption: {
      value: matchedOption.value,
      text: matchedOption.textContent?.trim() || ""
    },
    currentValue: resolveSelectElement(rule, selectElement)?.value || ""
  });
  return committed;
}
export async function fillRadioGroupField(rule, answer) {
  const radioParent = rule.$radioParent;
  if (!radioParent) return false;
  const answerText = String(answer ?? "").trim();
  if (!answerText) return false;
  const matchedRadio = Array.from(radioParent.querySelectorAll('input[type="radio"]')).find(radio => !radio.disabled && !radio.matches?.(":disabled") && radio.getAttribute("aria-disabled") !== "true" && isRadioOptionMatch(radio, answerText));
  if (!matchedRadio) {
    console.warn("[phenom] radio option not matched", {
      label: rule.label,
      value: answerText,
      options: Array.from(radioParent.querySelectorAll('input[type="radio"]')).map(radioInput => ({
        label: getRadioLabelText(radioInput),
        value: radioInput.value,
        ariaLabel: radioInput.getAttribute("aria-label") || ""
      }))
    });
    return false;
  }
  await clickRadio(matchedRadio);
  let committed = await waitForRadioCommit(matchedRadio);
  if (!committed) {
    const reacquiredRadio = resolveRadioInput(matchedRadio);
    if (reacquiredRadio) {
      await clickRadio(reacquiredRadio);
      committed = await waitForRadioCommit(reacquiredRadio);
    }
  }
  if (!committed) console.warn("[phenom] radio option did not commit", {
    label: rule.label,
    value: answerText,
    matchedOption: {
      label: getRadioLabelText(matchedRadio),
      value: matchedRadio.value,
      ariaLabel: matchedRadio.getAttribute("aria-label") || ""
    }
  });
  return committed;
}
export async function fillCheckboxField(rule, answers) {
  const normalizedAnswers = new Set(answers.map(answer => normalizeText(answer)));
  const checkboxes = rule.$checkboxs?.filter(checkboxNode => checkboxNode instanceof HTMLInputElement) ?? Array.from((rule.$input ?? document).querySelectorAll('input[type="checkbox"]'));
  if (checkboxes.length === 0 || normalizedAnswers.size === 0) return false;
  const hasTruthyAnswer = answers.some(answerItem => isTruthyAnswer(answerItem));
  const hasFalsyAnswer = answers.some(answerEntry => isFalsyAnswer(answerEntry));
  const singleCheckbox = checkboxes.length === 1 ? checkboxes[0] : null;
  if (singleCheckbox) {
    const checkboxContext = {
      label: rule.label,
      consent: isConsentCheckbox(singleCheckbox)
    };
    const optionLabel = normalizeText(getCheckboxLabelText(singleCheckbox));
    const ruleLabel = normalizeText(rule.label);
    const labelMatched = Array.from(normalizedAnswers).some(normalizedAnswer => {
      if (!normalizedAnswer) return false;
      const labelCandidates = [optionLabel, ruleLabel].filter(Boolean);
      return labelCandidates.some(labelCandidate => normalizedAnswer === labelCandidate || isExactChoiceMatch(labelCandidate, normalizedAnswer));
    });
    const explicitState = !!hasTruthyAnswer || !hasFalsyAnswer && null;
    const desiredChecked = explicitState ?? (!!labelMatched || null);
    if (desiredChecked === null) {
      console.warn("[phenom] single checkbox value not matched", {
        label: rule.label,
        value: answers,
        option: optionLabel || ruleLabel
      });
      return false;
    }
    const resolvedCheckbox = resolveCheckboxInput(singleCheckbox, checkboxContext);
    if (!resolvedCheckbox) return false;
    const isInDesiredState = targetCheckbox => checkboxContext.consent ? isCheckboxStateCommitted(targetCheckbox, desiredChecked) : hasCheckboxState(targetCheckbox, desiredChecked);
    if (!isInDesiredState(resolvedCheckbox)) await setCheckboxChecked(resolvedCheckbox, desiredChecked, checkboxContext);
    const checkboxCommitted = await waitForCondition(() => {
      const refreshedCheckbox = resolveCheckboxInput(resolvedCheckbox, checkboxContext);
      return !!refreshedCheckbox && isInDesiredState(refreshedCheckbox);
    }, {
      timeout: 900,
      interval: 50,
      observeTarget: document.body
    });
    if (!checkboxCommitted) console.warn("[phenom] single checkbox did not commit", {
      label: rule.label,
      value: answers,
      checked: isCheckboxChecked(resolveCheckboxInput(resolvedCheckbox, checkboxContext))
    });
    return checkboxCommitted;
  }
  for (const expectedAnswer of normalizedAnswers) {
    if (!expectedAnswer) return false;
    const matchingCheckboxes = checkboxes.filter(checkboxInput => {
      if (checkboxInput.disabled || checkboxInput.matches?.(":disabled") || checkboxInput.getAttribute("aria-disabled") === "true") return false;
      const checkboxTexts = [getCheckboxLabelText(checkboxInput), checkboxInput.value, checkboxInput.getAttribute("aria-label")].map(normalizeText).filter(Boolean);
      return checkboxTexts.some(checkboxText => isExactChoiceMatch(checkboxText, expectedAnswer));
    });
    if (matchingCheckboxes.length !== 1) return false;
  }
  let matchedCount = 0;
  const matchedCheckboxes = [];
  for (const checkbox of checkboxes) {
    const checkboxLabel = normalizeText(getCheckboxLabelText(checkbox));
    const lookupContext = {
      label: checkboxLabel,
      consent: isConsentCheckbox(checkbox)
    };
    const checkboxValue = normalizeText(checkbox.value);
    const checkboxAriaLabel = normalizeText(checkbox.getAttribute("aria-label"));
    const checkboxCandidates = [checkboxLabel, checkboxValue, checkboxAriaLabel].filter(Boolean);
    const isMatched = checkboxCandidates.some(candidateText => normalizedAnswers.has(candidateText)) || Array.from(normalizedAnswers).some(expected => checkboxCandidates.some(candidateValue => isExactChoiceMatch(candidateValue, expected)));
    if (isMatched) {
      matchedCount += 1;
      matchedCheckboxes.push(checkbox);
      const liveCheckbox = resolveCheckboxInput(checkbox, lookupContext);
      if (!(!liveCheckbox || (lookupContext.consent ? isCheckboxStateCommitted(liveCheckbox, true) : isCheckboxChecked(liveCheckbox)))) await setCheckboxChecked(liveCheckbox, true, lookupContext);
    }
    blurElement(resolveCheckboxInput(checkbox, lookupContext));
  }
  if (matchedCount === 0) {
    console.warn("[phenom] checkbox options not matched", {
      label: rule.label,
      value: answers,
      options: checkboxes.map(optionCheckbox => ({
        label: getCheckboxLabelText(optionCheckbox),
        value: optionCheckbox.value,
        ariaLabel: optionCheckbox.getAttribute("aria-label") || ""
      }))
    });
    return false;
  }
  const allCommitted = await waitForCondition(() => matchedCheckboxes.every(selectedCheckbox => {
    const liveSelected = resolveCheckboxInput(selectedCheckbox, {
      label: getCheckboxLabelText(selectedCheckbox)
    });
    return !!liveSelected && (isConsentCheckbox(liveSelected) ? isCheckboxStateCommitted(liveSelected, true) : isCheckboxChecked(liveSelected));
  }), {
    timeout: 900,
    interval: 50,
    observeTarget: document.body
  });
  if (!allCommitted) console.warn("[phenom] checkbox options did not commit", {
    label: rule.label,
    value: answers,
    selected: matchedCheckboxes.map(selectedItem => resolveCheckboxInput(selectedItem, {
      label: getCheckboxLabelText(selectedItem)
    })).filter(resolvedItem => !!resolvedItem && isCheckboxChecked(resolvedItem)).map(checkedItem => getCheckboxLabelText(checkedItem))
  });
  return allCommitted;
}
export function getContinueButton() {
  const formRoot = getFormRoot();
  if (!formRoot) return null;
  const candidateButtons = Array.from(formRoot.querySelectorAll<HTMLButtonElement>(CONTINUE_BUTTON_SELECTOR));
  return candidateButtons.find(button => {
    if (!(button instanceof HTMLElement) || button.closest("#tailorit-helper-id") || button.disabled || !isActuallyVisible(button)) return false;
    const buttonText = normalizeText(button.textContent || button.getAttribute("value") || "");
    const ariaLabel = normalizeText(button.getAttribute("aria-label") || "");
    const buttonId = normalizeText(button.getAttribute("id") || "");
    return buttonId === "next" || ariaLabel === "continue" || buttonText === "next" || buttonText === "continue" || buttonText === "submit" || buttonText === "apply";
  }) ?? null;
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  await waitForResumeUploadControls();
  await deleteExistingResume();
  const fileInput = await waitForResumeFileInput();
  if (!fileInput || !updateFieldRequiredStatus || !updateFilledProgress) {
    console.log("[phenom] resume upload aborted: missing input or callbacks", {
      hasFileInput: !!fileInput,
      hasUpdateFieldRequiredStatus: !!updateFieldRequiredStatus,
      hasUpdateFilledProgress: !!updateFilledProgress
    });
    return {
      uploaded: false,
      parserReady: false
    };
  }
  const parserBaseline = captureCiscoPhenomResumeParserBaseline();
  console.log("[phenom] resume upload start", {
    inputConnected: fileInput.isConnected,
    inputDisabled: fileInput.disabled,
    inputDisplay: window.getComputedStyle(fileInput).display,
    hasUploadedStateBefore: hasUploadedResume(),
    triggerButtonClick: false
  });
  fileInput.focus();
  await suppressPhenomUploadSuccessAlert();
  await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
  fileInput.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  fileInput.dispatchEvent(new Event("blur", {
    bubbles: true
  }));
  blurElement(fileInput);
  const uploadSettled = await waitForCondition(() => hasUploadedResume() || !!(fileInput.files && fileInput.files.length > 0), {
    timeout: 5000,
    interval: 100,
    observeTarget: document.body
  });
  const hasSelectedFile = !!(fileInput.files && fileInput.files.length > 0);
  const uploadSucceeded = hasUploadedResume() || hasSelectedFile;
  console.log("[phenom] resume upload settled", {
    uploadSettled,
    uploadSucceeded,
    hasWrapper: !!getResumeUploadWrapper(),
    hasButton: !!getResumeUploadButton(),
    hasInput: !!fileInput,
    inputFileCount: fileInput.files?.length ?? 0,
    hasSelectedFile,
    hasUploadedLink: !!getResumeDownloadLink(),
    hasDeleteButton: !!getResumeDeleteButton()
  });
  if (!uploadSucceeded) {
    console.log("[phenom] resume upload did not reach uploaded DOM state");
    return {
      uploaded: false,
      parserReady: false
    };
  }
  const parserReady = !parserBaseline || (await waitForCiscoPhenomResumeParserToSettle(parserBaseline));
  if (!parserReady) console.warn("[phenom] resume upload completed before Cisco parser was ready");
  return {
    uploaded: true,
    parserReady
  };
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  await waitForCoverLetterFileInput();
  const fileInput = getCoverLetterFileInputSync() as HTMLInputElement;
  if (!fileInput || !updateFieldRequiredStatus || !updateFilledProgress) {
    console.log("[phenom] cover letter upload aborted: missing input or callbacks", {
      hasFileInput: !!fileInput,
      hasUpdateFieldRequiredStatus: !!updateFieldRequiredStatus,
      hasUpdateFilledProgress: !!updateFilledProgress
    });
    return false;
  }
  const stateBeforeUpload = getCoverLetterAttachmentState();
  const uploadPayload = getPhenomCoverLetterUploadPayload(coverLetter);
  const coverLetterDataTransfer = await fetchCoverLetterPdfAsBlob(uploadPayload);
  const uploadedFileName = getSelectedFileName(coverLetterDataTransfer) || uploadPayload.coverLetterName;
  fileInput.focus();
  await suppressPhenomUploadSuccessAlert();
  await uploadFiles(fileInput, coverLetterDataTransfer, () => undefined, () => undefined, "Cover Letter");
  fileInput.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  fileInput.dispatchEvent(new Event("blur", {
    bubbles: true
  }));
  blurElement(fileInput);
  const uploadSettled = await waitForCondition(() => hasCoverLetterUploadUpdated(uploadedFileName, stateBeforeUpload), {
    timeout: 5000,
    interval: 100,
    observeTarget: document.body
  });
  const hasSelectedFile = !!(fileInput.files && fileInput.files.length > 0);
  const uploadSucceeded = hasCoverLetterUploadUpdated(uploadedFileName, stateBeforeUpload);
  return (console.log("[phenom] cover letter upload settled", {
    uploadSettled,
    uploadSucceeded,
    hasInput: !!fileInput,
    inputFileCount: fileInput.files?.length ?? 0,
    hasSelectedFile,
    hasUploadedLink: !!getCoverLetterDownloadLink(),
    hasDeleteButton: !!getCoverLetterDeleteButton()
  }), uploadSucceeded) ? (updateFieldRequiredStatus({
    label: "Cover Letter",
    required: getCoverLetterFieldStatus() === "required",
    type: "file"
  }), updateFilledProgress("Cover Letter"), await delay(200), true) : (console.log("[phenom] cover letter upload did not reach uploaded DOM state"), false);
}
export function countCompositeSections(container) {
  return getCompositeItemFieldsets(container).length;
}
export async function ensureInitialCompositeSection(fieldType) {
  const arrayContainer = getArrayContainer(fieldType);
  if (!arrayContainer || countCompositeSections(arrayContainer) > 0) return;
  const addButton = arrayContainer.querySelector(".more-actions .array-button-add");
  if (addButton) await addCompositeSection(arrayContainer);
}
export async function addCompositeSection(container) {
  const getContainer = () => container.isConnected !== false ? container : container.id ? document.getElementById(container.id) : null;
  const currentContainer = getContainer();
  if (!currentContainer) return;
  const addButton = currentContainer.querySelector(".more-actions .array-button-add");
  if (!addButton || addButton.disabled) return;
  const sectionCountBefore = countCompositeSections(currentContainer);
  addButton.click();
  await waitForCondition(() => {
    const refreshedContainer = getContainer();
    return !!refreshedContainer && countCompositeSections(refreshedContainer) > sectionCountBefore;
  }, {
    timeout: 3000,
    interval: 100,
    observeTarget: document.body
  });
  await delay(200);
}
function reorderMonthYearRangeRules(sectionRules, records) {
  return sectionRules.map((sectionRule, sectionIndex) => {
    let startDate;
    let endDate;
    const children = sectionRule.children;
    if (!Array.isArray(children)) return sectionRule;
    const findRangeChildIndex = rangeKey => children.findIndex(child => child.type === FIELD_TYPE.DATE && isMonthYearFormat(child.description) && String(child.$input?.id || "").endsWith(`.fromTo.${rangeKey}`));
    const startIndex = findRangeChildIndex("startDate");
    const endIndex = findRangeChildIndex("endDate");
    if (startIndex < 0 || endIndex <= startIndex) return sectionRule;
    const startRule = children[startIndex];
    const endRule = children[endIndex];
    const currentEndDate = parseDateValue(resolveTextInput(endRule.$input)?.value || "");
    if (!currentEndDate) return sectionRule;
    const getRecordDate = dateRule => {
      const recordValue = findValueInRecord(dateRule.label, records[sectionIndex] ?? {});
      return parseDateValue(String(Array.isArray(recordValue) ? recordValue[0] : recordValue ?? ""));
    };
    try {
      startDate = getRecordDate(startRule);
      endDate = getRecordDate(endRule);
    } catch {
      return sectionRule;
    }
    if (!startDate || !endDate || startDate.isAfter(endDate, "month") || !startDate.isAfter(currentEndDate, "month")) return sectionRule;
    const reorderedChildren = [...children];
    reorderedChildren[startIndex] = endRule;
    reorderedChildren[endIndex] = startRule;
    return {
      ...sectionRule,
      children: reorderedChildren
    };
  });
}
function getRowIdentityInputs(sectionRule, record) {
  return (sectionRule.children ?? []).flatMap(childRule => {
    if (childRule.type !== FIELD_TYPE.TEXT && childRule.type !== FIELD_TYPE.SEARCH || !("$input" in childRule)) return [];
    const input = childRule.$input;
    if (!(input instanceof HTMLInputElement) || !(input.id || input.name)) return [];
    const isIdentityField = [childRule.label, (input.id || input.name).split(".").pop()].some(identifier => /^(?:jobtitle|title|position|role|company(?:name)?|employer(?:name)?|organization)$/.test(compactText(identifier)));
    if (!isIdentityField) return [];
    let expectedValue = "";
    try {
      const recordValue = findValueInRecord(childRule.label, record);
      expectedValue = normalizeText(Array.isArray(recordValue) ? recordValue[0] : recordValue);
    } catch {}
    return [{
      input,
      expected: expectedValue
    }];
  });
}
function rebindIdentityInputs(fieldset, identityInputs) {
  const fieldsetInputs = Array.from(fieldset.querySelectorAll("input"));
  const reboundInputs = [];
  for (const {
    input: trackedInput,
    expected: expectedValue
  } of identityInputs) {
    const matchingInputs = fieldsetInputs.filter(fieldsetInput => trackedInput.id ? fieldsetInput.id === trackedInput.id : fieldsetInput.name === trackedInput.name);
    if (matchingInputs.length > 1) return;
    const matchedInput = matchingInputs[0];
    const trackedValue = normalizeText(trackedInput.value);
    const matchedValue = normalizeText(matchedInput?.value);
    if (matchedValue !== trackedValue && (!matchedValue || matchedValue !== expectedValue)) return;
    reboundInputs.push({
      input: matchedInput ?? trackedInput,
      expected: expectedValue
    });
  }
  return reboundInputs;
}
function createEmploymentRowTracker(initialFieldsets, sectionRules, records) {
  const formElement = initialFieldsets[0].closest(FORM_SELECTOR);
  const identityInputsByRow = sectionRules.map((sectionRule, sectionIndex) => getRowIdentityInputs(sectionRule, records[sectionIndex] ?? {}));
  let knownFieldsets = initialFieldsets;
  let isInvalidated = false;
  const unresolvedRows = new Set();
  const getRow = requestedIndex => {
    if (isInvalidated) return;
    const arrayContainer = getArrayContainer(FIELD_TYPE.EMPLOYMENT);
    if (!arrayContainer?.isConnected) return;
    const currentForm = arrayContainer.closest(FORM_SELECTOR);
    const currentFieldsets = getCompositeItemFieldsets(arrayContainer);
    if (!formElement || currentForm !== formElement || document.querySelectorAll("form.rjsf fieldset#experienceData").length !== 1 || currentFieldsets.length !== knownFieldsets.length || currentFieldsets.some((candidateFieldset, candidateIndex) => candidateFieldset.id !== `experienceData[${candidateIndex}]` || knownFieldsets[candidateIndex].isConnected && knownFieldsets[candidateIndex] !== candidateFieldset || initialFieldsets[candidateIndex].isConnected && initialFieldsets[candidateIndex] !== candidateFieldset)) {
      isInvalidated = true;
      return;
    }
    for (const [rowIndex, rowFieldset] of currentFieldsets.entries()) {
      if (knownFieldsets[rowIndex] === rowFieldset || unresolvedRows.has(rowIndex)) continue;
      const reboundInputs = rebindIdentityInputs(rowFieldset, identityInputsByRow[rowIndex]);
      if (reboundInputs) identityInputsByRow[rowIndex] = reboundInputs;else unresolvedRows.add(rowIndex);
    }
    knownFieldsets = currentFieldsets;
    return unresolvedRows.has(requestedIndex) ? undefined : currentFieldsets[requestedIndex];
  };
  return {
    getRow,
    async track(operation) {
      const mutationObserver = new MutationObserver(() => {
        getRow(0);
      });
      if (formElement) mutationObserver.observe(formElement, {
        childList: true,
        subtree: true
      });
      try {
        await operation();
      } finally {
        mutationObserver.disconnect();
      }
    }
  };
}
function isDescriptionCommitted(descriptionRule, expectedText) {
  const textarea = descriptionRule?.$input;
  return isInputValueValid(textarea) && textarea.value.trim() === expectedText.replace(/\r\n?/g, "\n");
}
async function writeEmploymentDescription(getDescriptionRule, descriptionText) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    checkpoint();
    const textarea = getDescriptionRule()?.$input;
    if (!isEditableInput(textarea) || !isValueValidForInput(textarea, descriptionText)) break;
    textarea.focus();
    const currentTextarea = getDescriptionRule()?.$input;
    if (!isEditableInput(currentTextarea) || !isValueValidForInput(currentTextarea, descriptionText)) break;
    for (const eventType of (setNativeInputValue(currentTextarea, descriptionText), ["input", "change", "blur"])) {
      if (getDescriptionRule()?.$input !== currentTextarea) break;
      currentTextarea.dispatchEvent(new Event(eventType, {
        bubbles: true
      }));
    }
    if (getDescriptionRule()?.$input === currentTextarea) blurElement(currentTextarea);
    const conditionMet = await waitForCondition(() => isDescriptionCommitted(getDescriptionRule(), descriptionText), {
      timeout: 900,
      observeTarget: document.body
    });
    await delay(conditionMet ? 100 : 250);
    if (isDescriptionCommitted(getDescriptionRule(), descriptionText)) return true;
  }
  return false;
}
function getEmploymentOperationsWithDescriptions(sectionRules, {
  getRow
}, records, operationConfig, callbacks) {
  const employmentRules = sectionRules;
  const descriptionRules = employmentRules.map(sectionRule => sectionRule.children?.find(isPhenomEmploymentDescriptionRule));
  let fallbackDescriptionRule = descriptionRules.find(Boolean);
  let canWaitForUnknownDescription = true;
  const rulesWithoutDescription = employmentRules.map(rowRule => ({
    ...rowRule,
    children: rowRule.children?.filter(childRule => !isPhenomEmploymentDescriptionRule(childRule))
  }));
  const focusRules = [...rulesWithoutDescription];
  const employmentHooks = {
    afterRow: async (rowIndex, record, updateField) => {
      const getLiveDescriptionRule = () => {
        const rowFieldset = getRow(rowIndex);
        return rowFieldset && getPhenomEmploymentDescriptionRule(rowFieldset);
      };
      let liveDescriptionRule = getLiveDescriptionRule();
      const initialDescriptionRule = descriptionRules[rowIndex];
      const recordDescriptionLabel = Object.keys(record).find(recordKey => recordKey !== "jobDescriptions" && isPhenomEmploymentDescriptionLabel(recordKey));
      let descriptionRule = liveDescriptionRule ?? initialDescriptionRule ?? fallbackDescriptionRule;
      let descriptionLabel = descriptionRule?.label ?? recordDescriptionLabel;
      let descriptionText = descriptionLabel && getPhenomEmploymentDescription(descriptionLabel, record);
      let getVerifiedDescriptionRule = getLiveDescriptionRule;
      let loaderIdle = false;
      let descriptionFilled = false;
      try {
        if (descriptionText) descriptionFilled = await withSkip(async () => {
          if (!(await waitForPhenomLoaderIdle())) return false;
          checkpoint();
          if (!(liveDescriptionRule = getLiveDescriptionRule()) && getRow(rowIndex) && (descriptionRule || canWaitForUnknownDescription)) {
            const waitTimeout = descriptionRule ? EMPLOYMENT_DESCRIPTION_WAIT_MS : EMPLOYMENT_DESCRIPTION_PROBE_MS;
            if (!descriptionRule) canWaitForUnknownDescription = false;
            await waitForCondition(() => !!getLiveDescriptionRule(), {
              timeout: waitTimeout,
              observeTarget: document.body
            });
            liveDescriptionRule = getLiveDescriptionRule();
          }
          if (!liveDescriptionRule) return false;
          descriptionRule = liveDescriptionRule;
          descriptionLabel = liveDescriptionRule.label;
          descriptionText = getPhenomEmploymentDescription(descriptionLabel, record);
          const {
            id: inputId,
            name: inputName
          } = liveDescriptionRule.$input;
          getVerifiedDescriptionRule = () => {
            const currentRule = getLiveDescriptionRule();
            if (currentRule && (!inputId || currentRule.$input.id === inputId) && (inputId || !inputName || currentRule.$input.name === inputName) && getPhenomEmploymentDescription(currentRule.label, record) === descriptionText) return currentRule;
          };
          if (!descriptionText) return false;
          const wrote = await writeEmploymentDescription(getVerifiedDescriptionRule, descriptionText);
          loaderIdle = await waitForPhenomLoaderIdle(200);
          checkpoint();
          return wrote && loaderIdle && isDescriptionCommitted(getVerifiedDescriptionRule(), descriptionText);
        });
      } catch (error) {
        if (error instanceof SkippedError && descriptionLabel) updateField(descriptionLabel, descriptionText, "skipped", descriptionRule?.required);
        throw error;
      }
      if (liveDescriptionRule) fallbackDescriptionRule ??= liveDescriptionRule;
      if ((liveDescriptionRule || initialDescriptionRule || fallbackDescriptionRule) && descriptionLabel) updateField(descriptionLabel, descriptionText, descriptionFilled ? "filled" : "missed", descriptionRule?.required);
      return () => {
        const finalRule = getVerifiedDescriptionRule();
        if (finalRule) {
          focusRules[rowIndex] = {
            ...rulesWithoutDescription[rowIndex],
            children: [...(rulesWithoutDescription[rowIndex].children ?? []), finalRule]
          };
          setSectionResultFocusRules(FIELD_TYPE.EMPLOYMENT, focusRules);
        }
        if (descriptionLabel && descriptionRule && descriptionText) {
          const isFilledNow = loaderIdle && !isPhenomBlockingLoaderVisible() && isDescriptionCommitted(finalRule, descriptionText);
          if (descriptionFilled !== isFilledNow) updateField(descriptionLabel, descriptionText, isFilledNow ? "filled" : "missed", descriptionRule.required);
        } else if (!descriptionRule && (finalRule || fallbackDescriptionRule)) {
          const reportRule = finalRule ?? fallbackDescriptionRule;
          if (reportRule) updateField(reportRule.label, getPhenomEmploymentDescription(reportRule.label, record), "missed", reportRule.required);
        }
      };
    }
  };
  return getEmploymentOperations(rulesWithoutDescription, records, operationConfig, undefined, callbacks, employmentHooks);
}
export async function processCompositeBlocks(records, fieldType, operationConfig, taskQueue, resolveRecordForRule, callbacks) {
  const arrayContainer = getArrayContainer(fieldType);
  if (!arrayContainer || records.length === 0) return;
  const existingSectionCount = countCompositeSections(arrayContainer);
  const missingSectionCount = Math.max(0, records.length - existingSectionCount);
  for (let addAttempt = 0; addAttempt < missingSectionCount; addAttempt += 1) {
    const container = getArrayContainer(fieldType);
    if (!container) break;
    const countBefore = countCompositeSections(container);
    await addCompositeSection(container);
    const refreshedContainer = getArrayContainer(fieldType);
    if (!refreshedContainer || countCompositeSections(refreshedContainer) <= countBefore) break;
  }
  const fieldsets = [];
  const compositeRules = reorderMonthYearRangeRules(await getCompositeRules(fieldType, fieldsets), records);
  const rowTracker = fieldsets.length > 0 ? createEmploymentRowTracker(fieldsets, compositeRules, records) : undefined;
  setSectionResultFocusRules(fieldType, compositeRules);
  if (compositeRules.length === 0) return;
  const currentJobCheckboxRules = fieldType === FIELD_TYPE.EMPLOYMENT ? compositeRules.map((sectionRule, sectionIndex) => ({
    ...sectionRule,
    children: (sectionRule.children || []).filter(childRule => {
      if (childRule.type !== FIELD_TYPE.CHECKBOX || !childRule.$checkboxs?.some(checkbox => checkbox.id?.includes("currentlyWorkHere"))) return false;
      try {
        return !!findValueInRecord(childRule.label, records[sectionIndex] ?? {});
      } catch {
        return false;
      }
    })
  })) : [];
  if (currentJobCheckboxRules.some(checkboxSection => checkboxSection.children.length > 0)) {
    const runEmploymentOperations = async () => {
      let wasSkipped = false;
      if (currentJobCheckboxRules.some(pendingSection => pendingSection.children.length > 0)) for (const checkboxOperation of getEmploymentOperations(currentJobCheckboxRules, records, operationConfig, undefined, {
        onSkipped: () => {
          wasSkipped = true;
          callbacks?.onSkipped?.();
        }
      })) await checkboxOperation();
      if (wasSkipped) return;
      const refreshedRules = reorderMonthYearRangeRules(await getCompositeRules(fieldType), records);
      setSectionResultFocusRules(fieldType, refreshedRules);
      const employmentOperations = rowTracker ? getEmploymentOperationsWithDescriptions(refreshedRules, rowTracker, records, operationConfig, callbacks) : getEmploymentOperations(refreshedRules, records, operationConfig, undefined, callbacks);
      for (const employmentOperation of employmentOperations) await employmentOperation();
    };
    taskQueue.add(rowTracker ? () => rowTracker.track(runEmploymentOperations) : runEmploymentOperations);
    await taskQueue.run();
    return;
  }
  const operations = fieldType === FIELD_TYPE.EDUCATION ? getEducationOperations(compositeRules, records, operationConfig, resolveRecordForRule, callbacks, resolveRecordForRule ? {
    wrapTransformedFieldWithSkip: true
  } : undefined) : rowTracker ? getEmploymentOperationsWithDescriptions(compositeRules, rowTracker, records, operationConfig, callbacks) : getEmploymentOperations(compositeRules, records, operationConfig, undefined, callbacks);
  for (const sectionOperation of operations) taskQueue.add(rowTracker ? () => rowTracker.track(sectionOperation) : sectionOperation);
  await taskQueue.run();
}
