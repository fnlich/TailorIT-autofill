import { STATE_MAP } from "../../constants/general";
import { getIcimsParagraphCheckboxGroup } from "./paragraph-checkbox";
import { getRadioCheckText } from "../../fill/methods/checkbox-label";
import { getIcimsSignatureControls } from "./signature-progress";
import { normalizeIcimsOptionText } from "./option-text";
import { findUniqueIcimsCountryOption, matchesIcimsCountry, resolveIcimsCountryIdentity } from "./country-option";
import { hasIcimsCommittedSelect } from "./committed-progress";
import { normalizeIcimsStateOption } from "./portal-location";
import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { fillCheckbox } from "../../fill/crawler/utils/checkbox";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { findMatchOption } from "../../fill/crawler/utils/select";
import { fetchPdfAsBlob, parseDateParts } from "../../fill/methods/answer";
import { uploadFiles, fillCheckBoxesField } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { PHONE_COUNTRY_CODE_ANSWER_LABELS, parsePhoneCountryOptionLabel, getCountryByIso2, findPhoneCountryOption, resolveIso2FromCountryName } from "../../core/phone-country-code/index";
import { getFirstOrderedNode, getOrderedNodes } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { ICIMS_AUTO_CHECK_CHECKBOX_LABELS, ICIMS_AUTO_CHECK_CHECKBOX_SIGNAL_GROUPS, ICIMS_AUTO_ACCEPT_AGREEMENT_TITLES, ICIMS_AUTO_ACCEPT_AGREEMENT_SIGNAL_GROUPS } from "./answer";
import { getIcimsSearchDropdownOptionItems, getIcimsSearchSelectIdentities, hasIcimsSearchDropdownNoResults, getIcimsSearchDropdownLoading, openIcimsSearchDropdown, getIcimsSearchDropdownTrigger, getIcimsSearchDropdownContainer } from "./client-search-widget";
import { readChoiceText, getIcimsEmailPhoneCountryWidget, getEducationSectionSnapshots, getExperienceSectionSnapshots, getEducationSectionContainer, EDUCATION_ADD_BUTTON_XPATH, EDUCATION_REMOVE_BUTTON_XPATH, getEmploymentSectionContainer, EMPLOYMENT_ADD_BUTTON_XPATH, EMPLOYMENT_REMOVE_BUTTON_XPATH } from "./rules";
import { getMonthNumber, normalizeIcimsWhitespace, isExactIcimsChoiceMatch, triggerEvents, isVisibleIcimsElement, getIcimsDateControls, isIcimsPlaceholderSelectOptionText } from "./utils";
import { SELECTION_WAIT_TIMEOUT, SELECTION_POLL_INTERVAL, MONTH_PATTERN } from "../../constants/sites/icims";
export async function uploadResume(resumeUrl, onFieldFilled, onLabelFilled, onUploadStatus) {
  let navigationSignal;
  const reportStatus = status => {
    try {
      onUploadStatus?.(status);
    } catch {}
  };
  if (hasUploadedResume()) {
    const resumeButton = document.getElementById("PortalProfileFields.Resume_Button");
    if (resumeButton && resumeButton.offsetParent !== null) {
      resumeButton.click();
      await delay(300);
    }
  }
  const fileInput = getFirstOrderedNode('//input[@type="file" and @id="PortalProfileFields.Resume_File"]') as HTMLInputElement;
  if (!fileInput) {
    reportStatus("failed");
    return false;
  }
  const resumeDataTransfer = await fetchPdfAsBlob(resumeUrl);
  const resumeFiles = Array.from(resumeDataTransfer.files);
  if (!resumeFiles.length) {
    reportStatus("failed");
    return false;
  }
  const ownerDocument = fileInput.ownerDocument;
  const ownerWindow = ownerDocument.defaultView;
  const ownerForm = fileInput.form;
  const inputName = fileInput.name;
  const pageUrl = ownerWindow?.location.href;
  const isSameFileInput = () => fileInput.ownerDocument === ownerDocument && fileInput.form === ownerForm && fileInput.name === inputName && fileInput.type === "file";
  const hasSameFiles = expectedFiles => fileInput.files?.length === expectedFiles.length && Array.from(fileInput.files).every((file, index) => file === expectedFiles[index]);
  let uploadedFiles = null;
  let uploadedField = null;
  let hasSeenResumeAbsent = !hasUploadedResume();
  let hasInputChanged = false;
  let isNavigating = false;
  let isNavigationPending = false;
  let hasNavigationFailed = false;
  let resolveNavigation: (...args: any[]) => any = () => {};
  const navigationPromise = new Promise(resolve => {
    resolveNavigation = resolve;
  });
  const handleInputChange = changeEvent => {
    if (changeEvent.target === fileInput && isSameFileInput()) hasInputChanged = true;
  };
  const isUploadFormSubmission = () => {
    if (!hasInputChanged || !isSameFileInput() || !(hasSameFiles(resumeFiles) || uploadedFiles && hasSameFiles(uploadedFiles))) return false;
    try {
      const actionUrl = new URL(ownerForm?.action || "", pageUrl);
      const currentUrl = new URL(pageUrl || "");
      const uploadResumeFlags = actionUrl.searchParams.getAll("uploadResume");
      return ownerForm?.method.toLowerCase() === "post" && actionUrl.origin === currentUrl.origin && actionUrl.pathname === currentUrl.pathname && uploadResumeFlags.length > 0 && uploadResumeFlags.every(flag => flag === "1");
    } catch {
      return false;
    }
  };
  const isUploadInvalid = () => !isSameFileInput() || !hasSameFiles(uploadedFiles || resumeFiles) || fileInput.getAttribute("aria-invalid") === "true";
  const isUploadCommitted = () => {
    if (!hasUploadedResume()) hasSeenResumeAbsent = true;
    return hasSeenResumeAbsent && hasUploadedResume() && uploadedFiles !== null && !isUploadInvalid() && fileInput.isConnected && !fileInput.disabled && !fileInput.matches(":disabled") && fileInput.getAttribute("aria-disabled") !== "true";
  };
  const handleBeforeUnload = unloadEvent => {
    if (!(unloadEvent.isTrusted !== true || !isUploadFormSubmission() || isUploadInvalid())) {
      isNavigationPending = true;
      reportStatus("navigation-pending");
    }
  };
  const handlePageHide = pageHideEvent => {
    if (pageHideEvent.isTrusted === true && isUploadFormSubmission()) {
      isNavigating = true;
      reportStatus("navigating");
      resolveNavigation(true);
    }
  };
  const handleNavigationAbort = () => {
    if (isNavigationPending && !isNavigating && isSameFileInput()) {
      hasNavigationFailed = true;
      isNavigationPending = false;
      reportStatus("failed");
      resolveNavigation(false);
    }
  };
  const handleNavigateError = errorEvent => {
    if (errorEvent.isTrusted === true) handleNavigationAbort();
  };
  const handleNavigate = event => {
    const navigateEvent = event;
    if (!(!navigateEvent.isTrusted || !isUploadFormSubmission() || isUploadInvalid()) && navigateEvent.formData?.has(inputName) && navigateEvent.signal) {
      try {
        if (new URL(navigateEvent.destination?.url || "", pageUrl).href !== new URL(ownerForm?.action || "", pageUrl).href) return;
      } catch {
        return;
      }
      isNavigationPending = true;
      reportStatus("navigation-pending");
      navigationSignal?.removeEventListener("abort", handleNavigationAbort);
      navigationSignal = navigateEvent.signal;
      navigationSignal.addEventListener("abort", handleNavigationAbort, {
        once: true
      });
      if (navigationSignal.aborted) handleNavigationAbort();
    }
  };
  const navigation = ownerWindow?.navigation;
  fileInput.addEventListener("change", handleInputChange, true);
  ownerWindow?.addEventListener("pagehide", handlePageHide);
  ownerWindow?.addEventListener("beforeunload", handleBeforeUnload);
  navigation?.addEventListener("navigateerror", handleNavigateError);
  navigation?.addEventListener("navigate", handleNavigate);
  try {
    await uploadFiles(fileInput, resumeDataTransfer, fieldInfo => {
      uploadedField = fieldInfo;
    }, () => {
      uploadedFiles = Array.from(fileInput.files || []);
    }, "Resume/CV");
    if (!isNavigating && (!hasInputChanged || isUploadInvalid())) {
      reportStatus("failed");
      return false;
    }
    if (!(isNavigating || isUploadCommitted())) await Promise.race([waitForCondition(() => isNavigating || hasNavigationFailed || isUploadCommitted() || isUploadInvalid(), {
      timeout: 10000,
      interval: 200
    }), navigationPromise]);
    if (!(!onUploadStatus || !isNavigationPending || isNavigating || hasNavigationFailed || isUploadInvalid())) await Promise.race([waitForCondition(() => isNavigating || hasNavigationFailed || isUploadInvalid(), {
      timeout: 15000,
      interval: 200
    }), navigationPromise]);
    if (isNavigating) {
      reportStatus("navigating");
      return true;
    }
    if (hasNavigationFailed || isUploadInvalid()) {
      reportStatus("failed");
      return false;
    }
    if (isNavigationPending) {
      reportStatus("navigation-pending");
      return false;
    }
    if (isUploadCommitted()) {
      onFieldFilled(uploadedField || {
        label: "Resume/CV",
        required: true
      });
      onLabelFilled("Resume/CV");
      reportStatus("committed");
      return true;
    }
    reportStatus("failed");
    return false;
  } finally {
    fileInput.removeEventListener("change", handleInputChange, true);
    ownerWindow?.removeEventListener("pagehide", handlePageHide);
    ownerWindow?.removeEventListener("beforeunload", handleBeforeUnload);
    navigation?.removeEventListener("navigateerror", handleNavigateError);
    navigation?.removeEventListener("navigate", handleNavigate);
    navigationSignal?.removeEventListener("abort", handleNavigationAbort);
  }
}
export function hasResumeSection() {
  const resumeLabel = document.getElementById("label_PortalProfileFields.Resume_File");
  return resumeLabel !== null && resumeLabel.offsetParent !== null;
}
export function hasUploadedResume() {
  const deleteButtonSpan = document.getElementById("PortalProfileFields.Resume_DeleteButtonSpan");
  return deleteButtonSpan !== null && deleteButtonSpan.offsetParent !== null && !deleteButtonSpan.classList.contains("iCIMS_NoDisplay");
}
export function hasUploadedResumeQueryFlag() {
  return window.location.href.includes("uploadResume=1") || window.location.href.includes("resumeSubmitted=1");
}
function normalizeDateToIso(dateText) {
  let dateParts;
  const trimmedText = dateText.trim();
  const isoMatch = trimmedText.match(/^(\d{4})\s*([/.-])\s*(\d{1,2})\s*\2\s*(\d{1,2})$/);
  const monthDelimitedMatch = trimmedText.match(RegExp(`^(${MONTH_PATTERN})\\s*([/.-])\\s*(\\d{1,2})\\s*\\2\\s*(\\d{4})$`, "i"));
  const monthDayYearMatch = trimmedText.match(RegExp(`^(${MONTH_PATTERN})\\s+(\\d{1,2})(?:,\\s*|\\s+)(\\d{4})$`, "i"));
  const dayMonthYearMatch = trimmedText.match(RegExp(`^(\\d{1,2})\\s+(${MONTH_PATTERN})(?:,\\s*|\\s+)(\\d{4})$`, "i"));
  if (isoMatch) dateParts = [isoMatch[1], isoMatch[3], isoMatch[4]];else if (monthDelimitedMatch) dateParts = [monthDelimitedMatch[4], getMonthNumber(monthDelimitedMatch[1]), monthDelimitedMatch[3]];else if (monthDayYearMatch) dateParts = [monthDayYearMatch[3], getMonthNumber(monthDayYearMatch[1]), monthDayYearMatch[2]];else {
    if (!dayMonthYearMatch) return null;
    dateParts = [dayMonthYearMatch[3], getMonthNumber(dayMonthYearMatch[2]), dayMonthYearMatch[1]];
  }
  const [year, month, day] = dateParts;
  if (Number(year) < 1 || Number(month) < 1 || Number(month) > 12 || Number(day) < 1) return null;
  const date = new Date(0);
  return (date.setUTCFullYear(Number(year), Number(month) - 1, Number(day)), date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) ? null : `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}
export async function fillInputTextField(input, value) {
  if (!input || !value || input.isConnected === false || input.disabled || input.matches?.(":disabled") || input.readOnly) return false;
  if (input.classList.contains("iCIMS_Forms_NumberField")) {
    const trimmedValue = value.trim();
    if (!/^-?\d+$/.test(trimmedValue) || Number(trimmedValue) < -2147483648 || Number(trimmedValue) > 2147483647) return false;
    value = trimmedValue;
  }
  const maxLengthAttr = input.getAttribute?.("maxlength");
  const maxLength = maxLengthAttr != null && /^\d+$/.test(maxLengthAttr.trim()) ? Number(maxLengthAttr) : null;
  if (maxLength !== null && Number.isSafeInteger(maxLength) && value.length > maxLength) {
    const isoDate = normalizeDateToIso(value);
    if (!isoDate || isoDate.length > maxLength) return false;
    value = isoDate;
  }
  if (isAddressStreetInput(input)) await fillAddressStreetInput(input, value);else await fillDefaultInputField(input, value);
  await delay(100);
  const currentInput = isAddressStreetInput(input) && input.id ? document.getElementById(input.id) : input;
  return !!currentInput && currentInput.isConnected !== false && !currentInput.disabled && !currentInput.matches?.(":disabled") && !currentInput.readOnly && currentInput.validity?.valid !== false && currentInput.value === value;
}
export async function clearInputField(input) {
  if (input) await fillDefaultInputField(input, "");
}
function normalizeChoiceText(text) {
  return normalizeIcimsWhitespace(text).toLowerCase().replace(/[\u2019']/g, "'");
}
function humanizeChoiceValue(value) {
  return normalizeIcimsWhitespace(value).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ");
}
function isAffirmativeAnswer(answer) {
  const normalizedAnswer = normalizeChoiceText(answer);
  return normalizedAnswer === "true" || normalizedAnswer === "yes" || normalizedAnswer === "y" || normalizedAnswer === "1" || normalizedAnswer === "checked";
}
function matchesChoiceInput(answer, choiceInput, fieldLabel, choiceType) {
  const normalizedAnswer = normalizeChoiceText(answer);
  if (!normalizedAnswer) return false;
  const choiceText = readChoiceText(choiceInput, choiceType);
  const candidates = [choiceText, choiceInput.value, humanizeChoiceValue(choiceInput.value), choiceInput.id, fieldLabel];
  if (choiceType === "radio") return isExactIcimsChoiceMatch(answer, candidates);
  for (const candidate of candidates.map(candidateText => normalizeChoiceText(candidateText))) if (candidate && isExactChoiceMatch(candidate, normalizedAnswer)) return true;
  return false;
}
function matchesOptionText(optionText, answer) {
  return isExactIcimsChoiceMatch(answer, [optionText]);
}
export async function fillCheckboxField(rule, answers) {
  const checkboxes = (rule.$checkboxs ?? []).filter(checkboxNode => checkboxNode instanceof HTMLInputElement);
  if (checkboxes.length === 0) return false;
  if (checkboxes.length > 1) {
    const paragraphGroup = getIcimsParagraphCheckboxGroup(checkboxes[0]);
    const optionTexts = paragraphGroup && paragraphGroup.inputs.length === checkboxes.length && paragraphGroup.inputs.every((groupInput, inputIndex) => groupInput === checkboxes[inputIndex]) ? paragraphGroup.options : rule.options;
    if (optionTexts?.length === checkboxes.length) {
      const checkTexts = [];
      for (const answer of answers) {
        const matchedOptions = optionTexts.map((text, index) => ({
          text,
          index
        })).filter(option => isExactChoiceMatch(option.text, answer));
        if (matchedOptions.length !== 1) return false;
        checkTexts.push(getRadioCheckText(checkboxes[matchedOptions[0].index]));
      }
      return fillCheckBoxesField(rule, checkTexts);
    }
    return fillCheckBoxesField(rule, answers);
  }
  const checkbox = checkboxes[0];
  if (!checkbox.isConnected || checkbox.matches(":disabled")) return false;
  const firstAnswer = Array.isArray(answers) ? answers[0] : answers;
  if (!firstAnswer) return false;
  const shouldCheck = isAffirmativeAnswer(String(firstAnswer)) || matchesChoiceInput(String(firstAnswer), checkbox, rule.label, "checkbox");
  return !!shouldCheck && (await fillCheckbox(checkbox, true), await delay(100), checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.checked);
}
export async function fillSignatureCheckboxes() {
  const queryAll = selectors => selectors.flatMap(selector => Array.from(document.querySelectorAll(selector)));
  const signatureControls = getIcimsSignatureControls().filter((control: any) => control.offsetParent !== null && !control.disabled && !control.checked);
  for (const signatureControl of signatureControls) await fillCheckbox(signatureControl, true);
  const autoCheckCheckboxes = queryAll(['.iCIMS_TableRow input[type="checkbox"]', 'table.iCIMS_dependentGroupTable input[type="checkbox"]']).filter(node => {
    const checkbox = node;
    if (checkbox.offsetParent === null || checkbox.disabled || checkbox.checked) return false;
    const labelText = normalizeIcimsWhitespace(readChoiceText(checkbox, "checkbox")).replace(/\s*\*\s*/g, " ").replace(/[\u2019']/g, "'").trim();
    const lowerLabelText = labelText.toLowerCase();
    return ICIMS_AUTO_CHECK_CHECKBOX_LABELS.includes(labelText) || ICIMS_AUTO_CHECK_CHECKBOX_SIGNAL_GROUPS.some(signalGroup => signalGroup.every(signal => lowerLabelText.includes(signal)));
  });
  for (const autoCheckCheckbox of autoCheckCheckboxes) await fillCheckbox(autoCheckCheckbox, true);
  const agreementSelects = Array.from(document.querySelectorAll(".iCIMS_TableRow select")).filter(selectNode => {
    const select = selectNode as HTMLSelectElement;
    if (select.offsetParent === null || select.disabled) return false;
    const optionTexts = Array.from(select.options).map(option => normalizeIcimsWhitespace(option.text).toLowerCase()).filter(Boolean);
    const selectableTexts = optionTexts.filter(optionText => optionText !== "— make a selection —" && optionText !== "- make a selection -");
    const hasAgreeOption = selectableTexts.some(selectableText => selectableText === "i agree.");
    if (!hasAgreeOption || selectableTexts.length !== 1) return false;
    const tableRow = select.closest(".iCIMS_TableRow");
    const rowText = normalizeIcimsWhitespace(tableRow?.querySelector(".iCIMS_InfoField")?.textContent ?? tableRow?.textContent).replace(/\s*\*\s*/g, " ").replace(/[\u2019']/g, "'").toLowerCase();
    const hasAgreementTitle = ICIMS_AUTO_ACCEPT_AGREEMENT_TITLES.some(title => rowText.startsWith(title));
    return !!hasAgreementTitle && ICIMS_AUTO_ACCEPT_AGREEMENT_SIGNAL_GROUPS.some(agreementSignalGroup => agreementSignalGroup.every(agreementSignal => rowText.includes(agreementSignal)));
  });
  for (const agreementSelect of agreementSelects) fillOriginSelectField(agreementSelect, "I agree.");
}
export async function fillRadioGroupField(rule, answers) {
  const firstAnswer = answers?.[0];
  if (!firstAnswer) return false;
  const radioParent = rule.$radioParent;
  if (!radioParent) return false;
  if (radioParent.getBoundingClientRect().top < 0 || radioParent.getBoundingClientRect().bottom > window.innerHeight) {
    radioParent.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
    await delay(100);
  }
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  const ruleInput = rule.$input;
  if (ruleInput instanceof HTMLInputElement && ruleInput.name) radios = radios.filter(radioInput => radioInput.name === ruleInput.name);
  const answerText = String(firstAnswer);
  let matchedRadio = null;
  for (const [index, radio] of radios.entries()) {
    if (radio.disabled) continue;
    const optionText = rule.options?.[index];
    if (matchesOptionText(optionText, answerText) || matchesChoiceInput(answerText, radio, rule.label, "radio")) {
      matchedRadio = radio;
      break;
    }
  }
  if (!matchedRadio && radios.length === 1 && isAffirmativeAnswer(answerText)) matchedRadio = radios[0];
  return !!matchedRadio && (matchedRadio.checked || (matchedRadio.focus(), matchedRadio.click(), await delay(50), matchedRadio.blur()), matchedRadio.checked && radios.every(otherRadio => otherRadio === matchedRadio || !otherRadio.checked));
}
function isPhoneCountryCodeLabel(label) {
  return PHONE_COUNTRY_CODE_ANSWER_LABELS.some(answerLabel => answerLabel.toLowerCase() === normalizeIcimsWhitespace(label).toLowerCase());
}
function findPhoneCountryOptionElement(optionElements, answer) {
  const parsedOptions = optionElements.filter(optionNode => optionNode.getAttribute("aria-disabled") !== "true" && !optionNode.classList.contains("result-unselectable")).map(optionElement => {
    const parsedLabel = parsePhoneCountryOptionLabel(optionElement.getAttribute("title") || optionElement.textContent, optionElement);
    const optionValue = optionElement.getAttribute("dropdown-result") || optionElement.getAttribute("data-value") || "";
    const country = getCountryByIso2(optionValue);
    return {
      ...parsedLabel,
      ...(country ? {
        iso2: country.iso2
      } : {})
    };
  });
  const matchedOptions = parsedOptions.filter(parsedOption => findPhoneCountryOption(answer, [parsedOption], {
    bareDialPolicy: "reject-shared"
  }) === parsedOption);
  return matchedOptions.length === 1 ? matchedOptions[0].element ?? null : null;
}
function getPhoneCountrySearchText(answer) {
  const parsedLabel = parsePhoneCountryOptionLabel(answer);
  const countryName = parsedLabel.countryName;
  const country = /^[a-z]{2,3}$/i.test(countryName) ? getCountryByIso2(countryName) || getCountryByIso2(resolveIso2FromCountryName(countryName)) : undefined;
  return country?.name || countryName || parsedLabel.dialCode || answer;
}
function setSearchInputValue(input, value) {
  const isEditable = () => input.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled") && input.getAttribute("aria-disabled") !== "true";
  if (!isEditable()) return false;
  const valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  return !!valueSetter && (input.focus(), !!isEditable() && (valueSetter.call(input, value), input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  })), !!isEditable() && (input.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true,
    cancelable: true,
    key: "Unidentified",
    keyCode: 0
  })), isEditable() && input.value === value)));
}
function isSelectCommittedToIdentities(select, identities) {
  if (!select.isConnected || select.disabled || select.matches(":disabled")) return false;
  const selectedOptions = Array.from(select.selectedOptions);
  if (selectedOptions.length !== 1 || !normalizeIcimsWhitespace(select.value)) return false;
  const selectedOption = selectedOptions[0];
  if (selectedOption.disabled || selectedOption.value !== select.value) return false;
  const matchesNativeOption = [selectedOption.text, selectedOption.title].some(optionText => identities.includes(normalizeIcimsWhitespace(optionText).toLowerCase()));
  const fakeSelected = document.getElementById(`${select.id}_fakeSelected_icimsDropdown`) || select.nextElementSibling;
  const matchesFakeSelected = identities.includes(normalizeIcimsWhitespace(fakeSelected?.textContent).toLowerCase());
  return matchesNativeOption && matchesFakeSelected;
}
function isAddressStreetInput(field) {
  return field.tagName?.toLowerCase() === "input" && [field.id, field.name].some(identifier => identifier.includes("PersonProfileFields.AddressStreet1"));
}
function isAddressStreetSelect(field) {
  return field.tagName?.toLowerCase() === "select" && [field.id, field.name].some(identifier => identifier.includes("PersonProfileFields.AddressStreet1"));
}
async function chooseEnterManuallyOption(fieldId, openDropdown) {
  const manualOptionId = `result-selectable_${fieldId}_-2`;
  openDropdown();
  for (let attempt = 0; attempt < 20; attempt++) {
    await delay(200);
    const manualOption = document.getElementById(manualOptionId);
    const optionText = normalizeIcimsWhitespace(manualOption?.getAttribute("title") || manualOption?.textContent);
    if (manualOption && /enter manually/i.test(optionText)) {
      triggerEvents(manualOption, ["focus", "mousedown", "mouseup", "click"]);
      return true;
    }
  }
  return false;
}
async function fillManualAddressInput(inputId, value) {
  for (let attempt = 0; attempt < 20; attempt++) {
    await delay(100);
    const input = document.getElementById(inputId) as HTMLInputElement;
    if (input?.tagName?.toLowerCase() === "input" && !input.disabled) {
      await fillDefaultInputField(input, value);
      const normalizedValue = normalizeIcimsWhitespace(value).toLowerCase();
      let stableSince = 0;
      return waitForCondition(() => {
        const currentInput = document.getElementById(inputId) as HTMLInputElement;
        const hasValue = currentInput?.tagName?.toLowerCase() === "input" && normalizeIcimsWhitespace(currentInput.value).toLowerCase() === normalizedValue;
        return hasValue ? (stableSince === 0 && (stableSince = Date.now()), Date.now() - stableSince >= 50) : (stableSince = 0, false);
      }, {
        timeout: SELECTION_WAIT_TIMEOUT,
        interval: SELECTION_POLL_INTERVAL
      });
    }
  }
  return false;
}
async function fillAddressStreetInput(input, value) {
  if (!input.id) {
    await fillDefaultInputField(input, value);
    return;
  }
  const didChooseManual = await chooseEnterManuallyOption(input.id, () => {
    input.focus();
    triggerEvents(input, ["mousedown", "mouseup", "click"]);
  });
  if (!didChooseManual) {
    await fillDefaultInputField(input, value);
    return;
  }
  const isFilled = await fillManualAddressInput(input.id, value);
  if (!isFilled) await fillDefaultInputField(input, value);
}
async function fillAddressStreetSelect(select, value) {
  if (!select.id) return false;
  const dropdownTrigger = document.getElementById(`${select.id}_icimsDropdown`) ?? select.nextElementSibling;
  if (!dropdownTrigger) return false;
  const didChooseManual = await chooseEnterManuallyOption(select.id, () => {
    select.focus();
    triggerEvents(dropdownTrigger, ["mousedown", "mouseup", "click"]);
  });
  return !!didChooseManual && fillManualAddressInput(select.id, value);
}
export function resolveIcimsSchoolCompanionInput(select) {
  const tableRow = select.closest(".iCIMS_TableRow[data-collection][data-index]");
  if (!tableRow) return null;
  const collection = tableRow.getAttribute("data-collection");
  const rowIndex = tableRow.getAttribute("data-index");
  if (!collection || !rowIndex) return null;
  const siblingRows = document.querySelectorAll(`.iCIMS_TableRow[data-collection="${collection}"][data-index="${rowIndex}"]`);
  const companionInputs = new Set();
  for (const row of siblingRows) {
    if (!(row instanceof HTMLElement) || row === tableRow) continue;
    const infoField = row.querySelector(".iCIMS_InfoField");
    const labelText = normalizeIcimsWhitespace(infoField?.textContent).toLowerCase();
    const isOtherSchoolLabel = labelText.includes("other") && (labelText.includes("school") || labelText.includes("institution"));
    for (const textInput of row.querySelectorAll<HTMLInputElement>('input[type="text"]')) {
      if (!textInput.isConnected || !isVisibleIcimsElement(textInput)) continue;
      const inputIdentifier = `${textInput.name}${textInput.id}`.toLowerCase();
      if (inputIdentifier.includes("otherschool") || isOtherSchoolLabel) companionInputs.add(textInput);
    }
  }
  return companionInputs.size === 1 ? companionInputs.values().next().value ?? null : null;
}
const SEARCH_SELECT_FALLBACK_RULES = [{
  match: label => /^please select the university\b/i.test(label) && /if your university is not listed,?\s*please select\s*[\u201c"']other[\u201d"']/i.test(label),
  fallbackValue: "Other",
  resolveCompanionInput: resolveIcimsSchoolCompanionInput,
  allowWithoutCompanion: true
}, {
  match: label => /school|university|college|institution/i.test(label) && !/major|field of study|degree|graduat|date|program|country|state|city/i.test(label),
  fallbackValue: "Other",
  resolveCompanionInput: resolveIcimsSchoolCompanionInput
}];
function findSearchSelectFallbackRule(label) {
  return SEARCH_SELECT_FALLBACK_RULES.find(fallbackRule => fallbackRule.match(label));
}
export const getSearchDropdownOptionItems = getIcimsSearchDropdownOptionItems;
function isSelectShowingIdentities(select, identities) {
  const normalizedIdentities = identities.map(identity => normalizeIcimsWhitespace(identity).toLowerCase()).filter(Boolean);
  if (normalizedIdentities.length === 0) return false;
  const selectedOptions = Array.from(select.selectedOptions ?? []);
  if (selectedOptions.length === 0) {
    const selectedOption = select.options?.[select.selectedIndex];
    if (selectedOption) selectedOptions.push(selectedOption);
  }
  const fakeSelected = select.id ? document.getElementById(`${select.id}_fakeSelected_icimsDropdown`) : null;
  const nextSibling = select.nextElementSibling;
  const displayElements = [fakeSelected, nextSibling].filter(element => !!element);
  const selectedValueElements = displayElements.flatMap(displayElement => Array.from(displayElement.querySelectorAll(':scope > [data-value], [data-selected-value], [aria-selected="true"][data-value]')));
  const selectedIdentities = [...selectedOptions.flatMap(option => [option.text, option.title, option.value].map(text => normalizeIcimsWhitespace(text).toLowerCase()).filter(Boolean)), ...selectedValueElements.flatMap(getIcimsSearchSelectIdentities), ...displayElements.map(displayNode => normalizeIcimsWhitespace(displayNode.textContent).toLowerCase()).filter(Boolean)];
  return normalizedIdentities.some(normalizedIdentity => selectedIdentities.includes(normalizedIdentity));
}
function waitForSelectIdentities(select, identities) {
  return waitForCondition(() => isSelectShowingIdentities(select, identities), {
    timeout: SELECTION_WAIT_TIMEOUT,
    interval: SELECTION_POLL_INTERVAL
  });
}
function findDuplicateStateOption(optionItems, answer, select) {
  if (!select?.id.endsWith("PersonProfileFields.AddressState") || select.getAttribute("icimsdropdown-enabled") !== "1" || select.getAttribute("icimsdropdown-search") !== "1") return null;
  const countrySelect = select.ownerDocument.getElementById(select.id.replace(/AddressState$/, "AddressCountry"));
  if (countrySelect?.tagName !== "SELECT" || countrySelect.disabled || !Array.from(countrySelect.selectedOptions).some(option => isExactChoiceMatch(option.text, "United States")) || !Object.values(STATE_MAP).some(stateName => isExactChoiceMatch(stateName, answer))) return null;
  const matchedItems = optionItems.filter(item => isVisibleIcimsElement(item) && item.getAttribute("aria-disabled") !== "true" && !item.classList.contains("result-unselectable") && isExactChoiceMatch(item.textContent, answer));
  return matchedItems.length > 1 ? matchedItems[0] : null;
}
async function searchAndPickOption(dropdownContext, answer, isPhoneCountryCode = false, useNativeSetter = false, select?) {
  if (isPhoneCountryCode || useNativeSetter) {
    const searchText = isPhoneCountryCode ? getPhoneCountrySearchText(answer) : answer;
    if (!setSearchInputValue(dropdownContext.$input, searchText)) return null;
  } else await fillDefaultInputField(dropdownContext.$input, answer);
  await delay(500);
  if (dropdownContext.$input.classList.contains("dropdown-invisible")) console.info(`[IcimsSelectDebug] ${JSON.stringify({
    stage: "hidden-search-input",
    optionCount: getSearchDropdownOptionItems(dropdownContext.$container).length,
    noResults: hasIcimsSearchDropdownNoResults(dropdownContext.$container)
  })}`);
  let attempts = 0;
  let loadingChecks = 0;
  while (attempts < 15 && !hasIcimsSearchDropdownNoResults(dropdownContext.$container)) {
    const loadingIndicator = getIcimsSearchDropdownLoading(dropdownContext.$container);
    if (loadingIndicator && !loadingIndicator.classList.contains("hide")) {
      if (++loadingChecks > 30) return null;
      await delay(100);
      attempts = 1;
      continue;
    }
    const optionItems = getSearchDropdownOptionItems(dropdownContext.$container);
    const matchedOption = isPhoneCountryCode ? findPhoneCountryOptionElement(optionItems.filter(isVisibleIcimsElement), answer) : findMatchOption(optionItems, answer) ?? findDuplicateStateOption(optionItems, answer, select);
    if (matchedOption) {
      const identities = getIcimsSearchSelectIdentities(matchedOption);
      if (identities.length === 0) return null;
      triggerEvents(matchedOption, ["focus", "click"]);
      return {
        identities
      };
    }
    await delay(100);
    attempts += 1;
  }
  return null;
}
function waitForDropdownReady(dropdownContext) {
  return waitForCondition(() => dropdownContext.$trigger.isConnected && dropdownContext.$container.isConnected && dropdownContext.$input.isConnected && !dropdownContext.$input.disabled && !dropdownContext.$input.readOnly && dropdownContext.$trigger.getAttribute("aria-expanded") === "true" && isVisibleIcimsElement(dropdownContext.$container) && isVisibleIcimsElement(dropdownContext.$input), {
    timeout: SELECTION_WAIT_TIMEOUT,
    interval: SELECTION_POLL_INTERVAL
  });
}
async function fillEmailPhoneCountryWidget(select, answer, answerCount) {
  const widget = getIcimsEmailPhoneCountryWidget(select);
  if (!widget) return null;
  if (answerCount !== 1 || !select.isConnected || widget.input.disabled || widget.input.readOnly || widget.input.matches(":disabled") || widget.trigger.getAttribute("aria-disabled") === "true" || !isVisibleIcimsElement(widget.trigger)) return false;
  const optionElement = findPhoneCountryOptionElement(widget.options, answer);
  if (!optionElement) return false;
  const optionValue = optionElement.getAttribute("dropdown-result");
  const optionText = normalizeIcimsWhitespace(optionElement.textContent);
  if (widget.trigger.getAttribute("aria-expanded") !== "true" || !isVisibleIcimsElement(widget.container)) {
    const openResult = await openIcimsSearchDropdown(select);
    if (openResult.status === "unavailable" || openResult.context.$container !== widget.container) return false;
  }
  const isReady = await waitForDropdownReady({
    $trigger: widget.trigger,
    $container: widget.container,
    $input: widget.searchInput
  });
  if (!isReady || !setSearchInputValue(widget.searchInput, parsePhoneCountryOptionLabel(optionText).countryName)) return false;
  const refreshedWidget = getIcimsEmailPhoneCountryWidget(select);
  if (!refreshedWidget || refreshedWidget.container !== widget.container) return false;
  const matchingOptions = refreshedWidget.options.filter(option => option.getAttribute("dropdown-result") === optionValue && normalizeIcimsWhitespace(option.textContent) === optionText && isVisibleIcimsElement(option));
  return matchingOptions.length === 1 && (triggerEvents(matchingOptions[0], ["focus", "mousedown", "mouseup"]), (matchingOptions[0] as HTMLElement).click(), waitForCondition(() => widget.input.isConnected && widget.trigger.isConnected && !widget.input.disabled && !widget.input.readOnly && !widget.input.matches(":disabled") && widget.input.value === optionValue && normalizeIcimsWhitespace(widget.trigger.textContent) === optionText, {
    timeout: SELECTION_WAIT_TIMEOUT,
    interval: SELECTION_POLL_INTERVAL
  }));
}
export async function fillSearchSelectField(select, answer, label) {
  if (!select) return false;
  const answers = Array.isArray(answer) ? answer : [answer];
  if (answers.length === 0 || !answers[0]) return false;
  const firstAnswer = String(answers[0]);
  if (select.getAttribute("icimsdropdown-search") === "0") console.info(`[IcimsSelectDebug] ${JSON.stringify({
    stage: "static-widget-start",
    nativeOptionCount: select.options.length,
    requestedValueCount: answers.length
  })}`);
  const phoneWidgetResult = await fillEmailPhoneCountryWidget(select, firstAnswer, answers.length);
  if (phoneWidgetResult !== null) return phoneWidgetResult;
  const isPhoneCountryCode = isPhoneCountryCodeLabel(label);
  if (isPhoneCountryCode && answers.length !== 1) return false;
  if (isAddressStreetSelect(select) && (await fillAddressStreetSelect(select, firstAnswer))) return answers.length === 1;
  if (select.getAttribute("icimsdropdown-enabled") === "1" && select.getAttribute("icimsdropdown-search") === "0") return answers.length === 1 && fillStaticDropdownWidget(select, firstAnswer);
  const isNativelyFilled = !isPhoneCountryCode && (await fillNativeSelectOption(select, firstAnswer));
  if (isNativelyFilled && !isSelectShowingIdentities(select, [firstAnswer])) return false;
  if (isNativelyFilled && answers.length === 1) return true;
  const trigger = isPhoneCountryCode ? getIcimsSearchDropdownTrigger(select) : null;
  const container = trigger ? getIcimsSearchDropdownContainer(trigger) : null;
  const searchInput = container?.querySelector("input.dropdown-search");
  const openContext = trigger && container && searchInput && trigger.getAttribute("aria-expanded") === "true" && isVisibleIcimsElement(container) ? {
    $trigger: trigger,
    $container: container,
    $input: searchInput
  } : null;
  const openResult = openContext ? {
    status: "opened",
    context: openContext
  } : await openIcimsSearchDropdown(select);
  if (openResult.status === "unavailable") return false;
  const dropdownContext = openResult.context;
  if (isPhoneCountryCode && !(await waitForDropdownReady(dropdownContext))) return false;
  const isSearchableDropdown = select.getAttribute?.("icimsdropdown-enabled") === "1" && select.getAttribute?.("icimsdropdown-search") === "1" && dropdownContext.$input.matches?.("input.dropdown-search") === true;
  const startIndex = isNativelyFilled ? 1 : 0;
  const committedIdentities = isNativelyFilled ? [[firstAnswer]] : [];
  for (let i = startIndex; i < answers.length; i++) {
    const answerText = String(answers[i]);
    const pickResult = await searchAndPickOption(dropdownContext, answerText, isPhoneCountryCode, isSearchableDropdown, select);
    if (!pickResult) {
      if (i > 0 || answers.length > 1 || !label) return false;
      const fallbackRule = findSearchSelectFallbackRule(label);
      if (!fallbackRule) return false;
      const fallbackResult = await searchAndPickOption(dropdownContext, fallbackRule.fallbackValue, false, isSearchableDropdown);
      if (!fallbackResult || !(await waitForSelectIdentities(select, fallbackResult.identities))) return false;
      const companionInput = fallbackRule.resolveCompanionInput(select);
      if (!companionInput) return fallbackRule.allowWithoutCompanion === true;
      await fillDefaultInputField(companionInput, firstAnswer);
      return companionInput.value === firstAnswer;
    }
    if (!(await waitForSelectIdentities(select, pickResult.identities)) || isPhoneCountryCode && !(await waitForCondition(() => isSelectCommittedToIdentities(select, pickResult.identities), {
      timeout: SELECTION_WAIT_TIMEOUT,
      interval: SELECTION_POLL_INTERVAL
    })) || (committedIdentities.push(pickResult.identities), !committedIdentities.every(identities => isSelectShowingIdentities(select, identities)))) return false;
  }
  return committedIdentities.every(identityGroup => isSelectShowingIdentities(select, identityGroup));
}
function selectNativeOption(select, optionText, {
  includeTitle = false,
  includeValue = false,
  caseInsensitive = false
} = {}) {
  if (!select || select.isConnected === false || select.disabled || select.matches?.(":disabled")) return false;
  const options = select.options;
  if (!options) return false;
  const targetText = optionText.trim();
  if (!targetText) return false;
  const matchedOptions = Array.from(options).filter(option => {
    if (option.disabled || option.parentElement?.matches?.("optgroup:disabled")) return false;
    const candidates = [option.text?.trim()];
    if (includeTitle) candidates.push(option.title?.trim());
    if (includeValue) candidates.push(option.value?.trim());
    return candidates.some(candidate => candidate && (caseInsensitive ? candidate.toLowerCase() === targetText.toLowerCase() : candidate === targetText));
  });
  if (!matchedOptions.length || matchedOptions.length > 1 && (select.multiple || matchedOptions.some(matchedOption => matchedOption.value !== matchedOptions[0].value || matchedOption.text.trim() !== matchedOptions[0].text.trim()))) return false;
  const targetOption = matchedOptions[0];
  targetOption.selected = true;
  select.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  select.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  return select.isConnected !== false && !select.disabled && !select.matches?.(":disabled") && select.validity?.valid !== false && Array.from(select.options).includes(targetOption) && targetOption.selected && !targetOption.disabled && !targetOption.parentElement?.matches?.("optgroup:disabled");
}
export function fillOriginSelectField(select, value) {
  return selectNativeOption(select, normalizeIcimsStateOption(select, value), {
    includeTitle: true,
    includeValue: true
  });
}
export function autoSelectCertifyField() {
  const certifySelect = document.querySelector<HTMLSelectElement>('form.iCIMS_FormMainStyle select#icims_f_Certify[name="icims_f_Certify"]');
  if (!certifySelect || certifySelect.disabled || !isVisibleIcimsElement(certifySelect)) return null;
  const label = normalizeIcimsWhitespace(certifySelect.getAttribute("aria-label") || certifySelect.getAttribute("data-label")).toLowerCase();
  if (label !== "certify") return null;
  const selectedText = normalizeIcimsWhitespace(certifySelect.selectedOptions?.[0]?.text);
  const hasSelection = !!certifySelect.value && certifySelect.value !== "0" && !/make a selection/i.test(selectedText);
  const isFilled = !!hasSelection || fillOriginSelectField(certifySelect, "Yes");
  return {
    label: "Certify",
    required: certifySelect.getAttribute("aria-required") === "true" || certifySelect.getAttribute("i_required") === "true",
    options: ["Yes"],
    type: "select",
    filled: isFilled
  };
}
export function clearSelectField(select, skipPerformActions = false) {
  if (skipPerformActions && /\bperformActions\s*\(/.test(select.getAttribute("onchange") ?? "")) return;
  const options = select.options;
  if (!options || options.length === 0) return;
  if (select.getAttribute("icimsdropdown-enabled") === "1" && select.id) {
    const dropdownTrigger = document.getElementById(`${select.id}_icimsDropdown`);
    const placeholderResult = (document.getElementById(`${select.id}_dropdown-results`)?.querySelector('li.dropdown-result[dropdown-index="-1"]') ?? null) as HTMLElement;
    if (dropdownTrigger && placeholderResult) {
      dropdownTrigger.click();
      placeholderResult.click();
      return;
    }
  }
  if (select.multiple) {
    Array.from(options).forEach(option => {
      option.selected = false;
    });
    select.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: true
    }));
    return;
  }
  const placeholderIndex = Array.from(options).findIndex(candidateOption => {
    const optionText = candidateOption.text?.trim() ?? "";
    return candidateOption.value === "0" || /make a selection/i.test(optionText);
  });
  const targetIndex = placeholderIndex >= 0 ? placeholderIndex : 0;
  select.selectedIndex = targetIndex;
  select.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
}
async function fillNativeSelectOption(select, value) {
  const focusEvent = new FocusEvent("focus", {
    bubbles: true,
    cancelable: true,
    view: window
  });
  select.dispatchEvent(focusEvent);
  select.focus();
  const isSelected = selectNativeOption(select, String(value), {
    caseInsensitive: true
  });
  return isSelected ? (select.blur(), true) : (select.blur(), false);
}
export async function clearDateFieldValue(dateField) {
  if (!dateField) return;
  const dateControls = getIcimsDateControls(dateField);
  if (dateControls) {
    for (const select of [dateControls.monthSelect, dateControls.daySelect]) if (select) clearSelectField(select);
    await clearInputField(dateControls.yearInput);
  }
}
export async function fillDateField(dateField, dateValue) {
  if (!dateField || dateField.isConnected === false || !dateValue) return false;
  const normalizedDate = dateValue.trim().replace(/[/.]/g, "-");
  let isoDate = normalizedDate;
  const monthNameMatch = dateValue.trim().replace(/,\s*/g, " ").toLowerCase().match(/^([a-z]+)(?:\s+(\d{1,2}))?\s+(\d{4})$/);
  if (monthNameMatch) {
    const monthNumber = getMonthNumber(monthNameMatch[1]);
    if (monthNumber) isoDate = `${monthNameMatch[3]}-${monthNumber}${monthNameMatch[2] ? `-${monthNameMatch[2].padStart(2, "0")}` : ""}`;
  } else {
    const monthYearMatch = normalizedDate.match(/^(\d{1,2})-(\d{4})$/);
    if (monthYearMatch) isoDate = `${monthYearMatch[2]}-${monthYearMatch[1].padStart(2, "0")}`;
  }
  if (!/^\d{4}(?:-\d{1,2}(?:-\d{1,2})?)?$/.test(isoDate)) return false;
  const {
    year,
    month,
    day
  } = parseDateParts(isoDate);
  const yearValue = /^\d{4}$/.test(normalizedDate) ? normalizedDate : year;
  const dayValue = !day && yearValue && month ? "1" : day;
  if (!yearValue && !month && !dayValue) return false;
  if (month) {
    const monthIndex = getMonthNumber(month);
    if (!/^\d{4}$/.test(yearValue) || !/^\d{1,2}$/.test(dayValue || "")) return false;
    const date = new Date(0);
    date.setUTCFullYear(Number(yearValue), Number(monthIndex) - 1, Number(dayValue));
    if (date.getUTCFullYear() !== Number(yearValue) || date.getUTCMonth() !== Number(monthIndex) - 1 || date.getUTCDate() !== Number(dayValue)) return false;
  } else if (!/^\d{4}$/.test(normalizedDate)) return false;
  const dateControls = getIcimsDateControls(dateField);
  if (!dateControls) return false;
  const {
    monthSelect,
    daySelect,
    yearInput
  } = dateControls;
  if ([monthSelect, daySelect, yearInput].some(control => control && (control.isConnected === false || control.disabled || control.matches?.(':disabled, [aria-disabled="true"]') || "readOnly" in control && control.readOnly)) || monthSelect && !month || daySelect && !dayValue || !yearValue) return false;
  const filledControls = [];
  for (const [select, partValue] of [[monthSelect, month], [daySelect, dayValue]]) if (select) {
    if (!partValue || select.isConnected === false || select.disabled || select.matches?.(":disabled") || !fillOriginSelectField(select, partValue)) return false;
    filledControls.push({
      input: select,
      value: select.value
    });
    await delay(100);
  }
  if (yearInput) {
    if (!yearValue || yearInput.isConnected === false || yearInput.disabled || yearInput.matches?.(":disabled") || yearInput.readOnly) return false;
    await fillInputTextField(yearInput, yearValue);
    filledControls.push({
      input: yearInput,
      value: yearValue
    });
  }
  await delay(100);
  return filledControls.length > 0 && filledControls.every(({
    input,
    value
  }) => input.isConnected !== false && !input.disabled && !input.matches?.(":disabled") && (!("readOnly" in input) || !input.readOnly) && input.validity?.valid !== false && input.value === value && value !== "");
}
function getVisibleEducationSnapshots() {
  return getEducationSectionSnapshots().filter(isVisibleIcimsElement);
}
function getVisibleEmploymentSnapshots() {
  return getExperienceSectionSnapshots().filter(isVisibleIcimsElement);
}
function findLastVisibleNode(container, xpath) {
  return getOrderedNodes(xpath, container).reverse().find(isVisibleIcimsElement) ?? null;
}
function hasVisibleButton(container, xpath) {
  const button = findLastVisibleNode(container, xpath);
  return !!button && button.offsetParent !== null;
}
const EDUCATION_SECTION_CONFIG = {
  getContainer: getEducationSectionContainer,
  getSnapshots: getVisibleEducationSnapshots,
  addButtonXpath: EDUCATION_ADD_BUTTON_XPATH,
  removeButtonXpath: EDUCATION_REMOVE_BUTTON_XPATH
};
const EMPLOYMENT_SECTION_CONFIG = {
  getContainer: getEmploymentSectionContainer,
  getSnapshots: getVisibleEmploymentSnapshots,
  addButtonXpath: EMPLOYMENT_ADD_BUTTON_XPATH,
  removeButtonXpath: EMPLOYMENT_REMOVE_BUTTON_XPATH
};
async function addSections(config, targetCount) {
  if (targetCount <= 0) return;
  const container = config.getContainer();
  if (container) while (config.getSnapshots().length < targetCount) {
    const addButton = findLastVisibleNode(container, config.addButtonXpath);
    if (!addButton) break;
    const previousCount = config.getSnapshots().length;
    addButton.click();
    await waitForCondition(() => config.getSnapshots().length > previousCount, {
      timeout: 5000,
      interval: 100
    });
    if (config.getSnapshots().length <= previousCount) break;
  }
}
async function removeSections(config, targetCount) {
  if (targetCount < 0) return;
  const container = config.getContainer();
  if (!container) return;
  let snapshots = config.getSnapshots();
  while (snapshots.length > targetCount) {
    const removeButton = findLastVisibleNode(container, config.removeButtonXpath);
    if (!removeButton || removeButton.offsetParent === null) break;
    const previousCount = snapshots.length;
    removeButton.click();
    await waitForCondition(() => config.getSnapshots().length < previousCount, {
      timeout: 5000,
      interval: 100
    });
    await delay(300);
    if ((snapshots = config.getSnapshots()).length >= previousCount) break;
  }
}
async function syncSections(config, targetCount) {
  const container = config.getContainer();
  if (!container) return 0;
  const canEditSections = hasVisibleButton(container, config.addButtonXpath) || hasVisibleButton(container, config.removeButtonXpath);
  if (canEditSections) {
    await removeSections(config, targetCount);
    await addSections(config, targetCount);
    await waitForCondition(() => config.getSnapshots().length === targetCount, {
      timeout: 3000,
      interval: 100
    });
  }
  return config.getSnapshots().length;
}
export function getVisibleEducationSectionCount() {
  return getVisibleEducationSnapshots().length;
}
export function getVisibleEmploymentSectionCount() {
  return getVisibleEmploymentSnapshots().length;
}
export const syncEducationSections = targetCount => syncSections(EDUCATION_SECTION_CONFIG, targetCount);
export const syncEmploymentSections = targetCount => syncSections(EMPLOYMENT_SECTION_CONFIG, targetCount);
function logCountryDebug(stage, details) {
  console.info(`[IcimsCountryDebug] ${stage} ${JSON.stringify(details)}`);
}
export function getSelectedIcimsCountryText(preferredSelect?) {
  const countrySelect = preferredSelect ?? getFirstOrderedNode('//select[@data-label="Country"]');
  return countrySelect ? normalizeIcimsWhitespace(document.getElementById(`${countrySelect.id}_fakeSelected_icimsDropdown`)?.textContent) || normalizeIcimsWhitespace(countrySelect.selectedOptions?.[0]?.text) : "";
}
function isSearchableIcimsDropdown(select) {
  return select.getAttribute("icimsdropdown-enabled") === "1" && select.getAttribute("icimsdropdown-search") === "1";
}
function findDropdownResultByText(listbox, text) {
  return listbox ? Array.from(listbox.querySelectorAll("li.dropdown-result")).find(result => {
    const resultText = normalizeIcimsOptionText(result.getAttribute("title") || result.textContent);
    return resultText === normalizeIcimsOptionText(text);
  }) ?? null : null;
}
async function fillStaticDropdownWidget(select, answer) {
  const dropdownTrigger = document.getElementById(`${select.id}_icimsDropdown`);
  const getListbox = () => document.getElementById(`${select.id}_dropdown-results`);
  const logResult = (reason, filled = false) => console.info(`[IcimsSelectDebug] ${JSON.stringify({
    stage: "static-widget-result",
    reason,
    filled
  })}`);
  if (!dropdownTrigger || !answer.trim()) {
    logResult("control-or-answer-missing");
    return false;
  }
  const listbox = getListbox();
  const realResults = Array.from(listbox?.querySelectorAll("li.dropdown-result") ?? []).filter(result => !isIcimsPlaceholderSelectOptionText(result.textContent) && normalizeIcimsWhitespace(result.textContent).toLowerCase() !== "no results");
  if (realResults.length && !findDropdownResultByText(listbox, answer)) {
    logResult("exact-option-missing");
    return false;
  }
  triggerEvents(dropdownTrigger, ["mousedown", "mouseup", "click"]);
  const hasOption = await waitForCondition(() => !!findDropdownResultByText(getListbox(), answer), {
    timeout: 1500,
    interval: SELECTION_POLL_INTERVAL
  });
  const targetResult = hasOption ? findDropdownResultByText(getListbox(), answer) : null;
  if (!targetResult) {
    logResult("exact-option-missing-after-open");
    return false;
  }
  triggerEvents(targetResult, ["focus", "click"]);
  const isCommitted = await waitForCondition(() => Array.from(select.selectedOptions ?? []).some(option => !!option.value && !isIcimsPlaceholderSelectOptionText(option.text) && [option.text, option.title].some(text => normalizeIcimsOptionText(text) === normalizeIcimsOptionText(answer))), {
    timeout: SELECTION_WAIT_TIMEOUT,
    interval: SELECTION_POLL_INTERVAL
  });
  logResult(isCommitted ? "native-selection-committed" : "native-selection-not-committed", isCommitted);
  return isCommitted;
}
function findCountryDropdownResult(listbox, countryName) {
  return findUniqueIcimsCountryOption(Array.from(listbox?.querySelectorAll("li.dropdown-result") ?? []).filter(result => result.getAttribute("aria-disabled") !== "true" && !result.matches(".disabled,[disabled]")), countryName, resultItem => [resultItem.getAttribute("title"), resultItem.textContent]);
}
function isCountryCommitted(select, countryName) {
  if (!hasIcimsCommittedSelect(select) || select.selectedOptions.length !== 1) return false;
  const selectedOption = select.selectedOptions[0];
  if (!matchesIcimsCountry([selectedOption.text, selectedOption.title], countryName)) return false;
  const dropdownTrigger = document.getElementById(`${select.id}_icimsDropdown`);
  return !dropdownTrigger || matchesIcimsCountry([getSelectedIcimsCountryText(select)], countryName);
}
async function fillSearchableCountry(select, countryName) {
  const openResult = await openIcimsSearchDropdown(select);
  if (openResult.status === "unavailable") return false;
  const dropdownContext = openResult.context;
  if (!setSearchInputValue(dropdownContext.$input, countryName)) return false;
  const getListbox = () => document.getElementById(`${select.id}_dropdown-results`) ?? dropdownContext.$container;
  let lastMatch = null;
  let lastChangeTime = 0;
  const isStable = await waitForCondition(() => {
    const match = findCountryDropdownResult(getListbox(), countryName);
    if (match !== lastMatch) {
      lastMatch = match;
      lastChangeTime = Date.now();
    }
    return !!match && Date.now() - lastChangeTime >= 75;
  }, {
    timeout: 1500,
    interval: SELECTION_POLL_INTERVAL
  });
  if (!isStable || !select.isConnected || select.disabled || select.matches(":disabled") || !dropdownContext.$container.isConnected || !dropdownContext.$input.isConnected || dropdownContext.$input.value !== countryName) return false;
  const targetResult = findCountryDropdownResult(getListbox(), countryName);
  return !!targetResult && (triggerEvents(targetResult, ["focus", "click"]), waitForCondition(() => isCountryCommitted(select, countryName), {
    timeout: SELECTION_WAIT_TIMEOUT,
    interval: SELECTION_POLL_INTERVAL
  }));
}
export async function fillCountry(country, preferredSelect?) {
  const countrySelect = preferredSelect ?? getFirstOrderedNode('//select[@data-label="Country"]');
  if (!countrySelect || !countrySelect.id) {
    logCountryDebug("control-missing", {
      preferredControlProvided: !!preferredSelect
    });
    return false;
  }
  const countryIso2 = resolveIcimsCountryIdentity(String(country ?? ""));
  const countryName = getCountryByIso2(countryIso2)?.name;
  if (!countryName || !countrySelect.isConnected || countrySelect.disabled || countrySelect.matches(":disabled")) {
    logCountryDebug("country-or-control-unavailable", {});
    return false;
  }
  const dropdownTrigger = document.getElementById(`${countrySelect.id}_icimsDropdown`);
  const listbox = document.getElementById(`${countrySelect.id}_dropdown-results`);
  const renderedOptionCount = listbox?.querySelectorAll("li.dropdown-result").length ?? 0;
  const isSearchable = isSearchableIcimsDropdown(countrySelect);
  logCountryDebug("attempt", {
    countryProvided: !!String(country ?? "").trim(),
    normalizedToDefault: false,
    hasDropdownTrigger: !!dropdownTrigger,
    searchable: isSearchable,
    nativeOptionCount: countrySelect.options.length,
    renderedOptionCount
  });
  if (isCountryCommitted(countrySelect, countryName)) return true;
  if (!dropdownTrigger) {
    const nativeOption = findUniqueIcimsCountryOption(Array.from(countrySelect.options).filter(option => !!option.value.trim() && !option.disabled && !option.parentElement?.matches("optgroup:disabled")), countryName, candidateOption => [candidateOption.text, candidateOption.title]);
    if (!nativeOption) return false;
    const isNativeFilled = fillOriginSelectField(countrySelect, nativeOption.text) && isCountryCommitted(countrySelect, countryName);
    logCountryDebug("native-result", {
      filled: isNativeFilled
    });
    return isNativeFilled;
  }
  if (isSearchable) {
    const isSearchFilled = await fillSearchableCountry(countrySelect, countryName);
    logCountryDebug("search-result", {
      filled: isSearchFilled,
      renderedOptionCount: document.getElementById(`${countrySelect.id}_dropdown-results`)?.querySelectorAll("li.dropdown-result").length ?? 0
    });
    return isSearchFilled;
  }
  const preOpenResult = findCountryDropdownResult(listbox, countryName);
  if (!isSearchable && renderedOptionCount > 0 && !preOpenResult) {
    logCountryDebug("exact-option-missing", {
      renderedOptionCount
    });
    return false;
  }
  triggerEvents(dropdownTrigger, ["mousedown", "mouseup", "click"]);
  await delay(50);
  const openedListbox = document.getElementById(`${countrySelect.id}_dropdown-results`);
  if (!openedListbox) {
    logCountryDebug("listbox-missing", {});
    return false;
  }
  const targetResult = findCountryDropdownResult(openedListbox, countryName);
  if (!targetResult) {
    logCountryDebug("exact-option-missing", {
      renderedOptionCount: openedListbox.querySelectorAll("li.dropdown-result").length
    });
    return false;
  }
  if (!countrySelect.isConnected || countrySelect.disabled || countrySelect.matches(":disabled")) return false;
  triggerEvents(targetResult, ["focus", "click"]);
  await delay(100);
  const isCommitted = await waitForCondition(() => isCountryCommitted(countrySelect, countryName), {
    timeout: SELECTION_WAIT_TIMEOUT,
    interval: SELECTION_POLL_INTERVAL
  });
  logCountryDebug("visible-option-result", {
    filled: isCommitted
  });
  return isCommitted;
}
