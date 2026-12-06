var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(
    exports,
    "waitForCountryDependentFieldsToSettle",
    () => waitForCountryDependentFieldsToSettle
  ),
  parcelHelpers.export(
    exports,
    "normalizeEightfoldFieldLabel",
    () => normalizeEightfoldFieldLabel
  ),
  parcelHelpers.export(exports, "isEightfoldCountryLabel", () => isEightfoldCountryLabel),
  parcelHelpers.export(exports, "preFillCountry", () => preFillCountry),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "isMicrosoftEightfoldHost", () => isMicrosoftEightfoldHost),
  parcelHelpers.export(exports, "isUnfillableMicrosoftLabel", () => isUnfillableMicrosoftLabel),
  parcelHelpers.export(
    exports,
    "findUploadCompleteIndicator",
    () => findUploadCompleteIndicator
  ),
  parcelHelpers.export(exports, "waitForUploadComplete", () => waitForUploadComplete),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "fillCountryCodeCombobox", () => fillCountryCodeCombobox),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "getEightfoldComboboxToggle", () => getEightfoldComboboxToggle),
  parcelHelpers.export(
    exports,
    "clickEightfoldComboboxToggle",
    () => clickEightfoldComboboxToggle
  ),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "agreeDataPrivacyAgreement", () => agreeDataPrivacyAgreement);
var _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _choiceMatch = require("~contents/methods/choice-match"),
  _dom = require("~contents/methods/dom"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _filler = require("~contents/shared/filler"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _answer2 = require("./answer");
async function preFillForm() {
  await (0, _delay.delay)(500)
}
function findStateFieldControl() {
  let STATE_LABELS = new Set(["state", "state province", "province", "region"]),
    fieldContainers = Array.from(document.querySelectorAll('[class*="field-"], #careers-apply-form .apply-item'));
  for (let fieldContainer of fieldContainers) {
    let labelElement = fieldContainer.querySelector('label[id*="_label"], legend[id*="_legend"], .apply-form-item-question-label, label, .question-label, legend');
    if (!STATE_LABELS.has(normalizeEightfoldFieldLabel(labelElement?.textContent))) continue;
    let control = fieldContainer.querySelector('input[role="combobox"], input[role="textbox"], select, input');
    if (control) return control
  }
  return null
}
function getControlStateSignature(control) {
  let listboxId = control.getAttribute("aria-controls") || "",
    listbox = listboxId ? document.getElementById(listboxId) : null,
    optionCount = control instanceof HTMLSelectElement
      ? control.options.length
      : listbox?.querySelectorAll('[role="option"]').length || 0;
  return [
    control.getAttribute("aria-disabled") || "",
    control.hasAttribute("disabled") ? "disabled" : "enabled",
    listboxId,
    optionCount
  ].join("|")
}
async function waitForCountryDependentFieldsToSettle() {
  let previousControl = null,
    previousSignature = "",
    stableCount = 0,
    missingCount = 0;
  for (let attempt = 0; attempt < 10; attempt++) {
    await (0, _delay.delay)(150);
    let stateControl = findStateFieldControl();
    if (!stateControl) {
      if (previousControl = null,
        previousSignature = "",
        stableCount = 0,
        (missingCount += 1) >= 5) return;
      continue
    }
    missingCount = 0;
    let signature = getControlStateSignature(stateControl);
    if (stateControl === previousControl && signature === previousSignature) {
      if ((stableCount += 1) >= 3) return
    } else previousControl = stateControl,
      previousSignature = signature,
      stableCount = 0
  }
}
function getCountryNameCandidates(country) {
  let trimmedCountry = country?.trim();
  if (!trimmedCountry) return [];
  let normalizedCountry = normalizeComparableText(trimmedCountry);
  return ["ca", "canada"].includes(normalizedCountry)
    ? ["Canada"]
    : ["us", "u s", "usa", "u s a", "united states", "united states of america"].includes(normalizedCountry)
      ? ["United States", "United States of America"]
      : ["gb", "uk", "u k", "great britain", "united kingdom"].includes(normalizedCountry)
        ? ["United Kingdom", "Great Britain"]
        : [trimmedCountry]
}
function normalizeComparableText(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim()
}
function getOptionLabel(option) {
  let labelSpan = (0, _xpath.getFirstOrderedNodeSafe)('.//span[contains(@class, "label")]', option);
  return labelSpan?.textContent?.trim() || option.getAttribute("title")?.trim() || option.textContent?.trim() || ""
}
function normalizeLabelText(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim()
}
function normalizeEightfoldFieldLabel(label) {
  return normalizeLabelText(label ?? "")
}
let EIGHTFOLD_COUNTRY_LABELS = new Set(["country", "country region of residence"]);
function isEightfoldCountryLabel(label) {
  return EIGHTFOLD_COUNTRY_LABELS.has(normalizeEightfoldFieldLabel(label))
}
function isLabelWordMatch(optionLabel, targetLabel) {
  let normalizedOptionLabel = normalizeLabelText(optionLabel),
    normalizedTargetLabel = normalizeLabelText(targetLabel);
  return !!normalizedOptionLabel
    && !!normalizedTargetLabel
    && (normalizedOptionLabel === normalizedTargetLabel
      || !(normalizedTargetLabel.length < 3)
        && null !== normalizedOptionLabel.split(" ").join(" ").match(RegExp(`(^| )${normalizedTargetLabel}( |$)`)))
}
function findOptionByLabel(options, targetLabel) {
  let exactOption = options.find(option => normalizeLabelText(getOptionLabel(option)) === normalizeLabelText(targetLabel));
  return exactOption || options.find(option => isLabelWordMatch(getOptionLabel(option), targetLabel))
}
function isSameNormalizedLabel(actualValue, expectedValue) {
  let normalizedActual = normalizeLabelText(actualValue),
    normalizedExpected = normalizeLabelText(expectedValue);
  return "" !== normalizedActual && "" !== normalizedExpected && normalizedActual === normalizedExpected
}
function matchesAnyCountryCandidate(value, candidates) {
  return candidates.some(candidate => isCountryValueMatch(value, candidate))
}
function removeNumericTokens(text) {
  return normalizeComparableText(text).split(" ").filter(token => !/^\d+$/.test(token)).join(" ")
}
function isCountryValueMatch(value, candidate) {
  let normalizedValue = normalizeComparableText(value),
    normalizedCandidate = normalizeComparableText(candidate);
  if (!normalizedValue || !normalizedCandidate) return false;
  if (normalizedValue === normalizedCandidate) return true;
  let valueWithoutDigits = removeNumericTokens(value),
    candidateWithoutDigits = removeNumericTokens(candidate);
  if (valueWithoutDigits && candidateWithoutDigits) return valueWithoutDigits === candidateWithoutDigits;
  let valueDialCode = extractDialCode(value),
    candidateDialCode = extractDialCode(candidate);
  return !candidateWithoutDigits && !!valueDialCode && !!candidateDialCode && valueDialCode === candidateDialCode
}
function scoreOptionLabel(optionLabel, candidates) {
  let trimmedLabel = optionLabel.trim(),
    normalizedLabel = normalizeComparableText(optionLabel),
    bestScore = -1;
  for (let i = 0; i < candidates.length; i++) {
    let candidate = candidates[i],
      normalizedCandidate = normalizeComparableText(candidate);
    trimmedLabel === candidate
      ? bestScore = Math.max(bestScore, 300 - i)
      : normalizedLabel === normalizedCandidate
        ? bestScore = Math.max(bestScore, 200 - i)
        : isCountryValueMatch(optionLabel, candidate) && (bestScore = Math.max(bestScore, 100 - i))
  }
  return bestScore
}
async function clickOption(option) {
  option.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
    await (0, _delay.delay)(50),
    option.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
    await (0, _delay.delay)(50),
    option.click(),
    await (0, _delay.delay)(250)
}
async function selectBestMatchingOption(input, candidates) {
  let listbox = findOptionsListbox(input);
  if (!listbox) return "no-options";
  let options = (0, _xpath.getOrderedNodesSafe)('.//*[@role="option"]', listbox);
  if (0 === options.length) return "no-options";
  let bestOption = null, bestScore = -1;
  for (let option of options) {
    let score = scoreOptionLabel(getOptionLabel(option), candidates);
    score > bestScore && (bestScore = score, bestOption = option)
  }
  return !bestOption || bestScore < 0 ? "no-match" : (await clickOption(bestOption), "selected")
}
async function typeAndSelectCountry(input, candidates) {
  for (let candidate of candidates)
    for (let attempt = 0; attempt < 2; attempt++) {
      input.value = "",
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(0 === attempt ? 400 : 800),
        input.value = candidate,
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(0 === attempt ? 500 : 1e3);
      let listbox = findOptionsListbox(input);
      for (let waitAttempt = 0; waitAttempt < 15 && !listbox; waitAttempt++)
        await (0, _delay.delay)(200),
          listbox = findOptionsListbox(input);
      if (!listbox) continue;
      let selectionResult = await selectBestMatchingOption(input, candidates);
      if ("selected" === selectionResult) return true
    }
  return false
}
function restoreInputValue(input, originalValue) {
  input.value = originalValue,
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true }))
}
async function clickOptionAndVerifyCommit(input, option, expectedValue, label, originalValue) {
  let optionLabel = getOptionLabel(option);
  option.click(), await (0, _delay.delay)(200);
  let committedValue = input.value || "",
    isCommitted = isSameNormalizedLabel(committedValue, optionLabel) || isSameNormalizedLabel(committedValue, expectedValue);
  if (!isCommitted)
    throw console.warn("[Eightfold][Select] option click did not commit", { label: label }),
      restoreInputValue(input, originalValue),
      input.blur(),
      await (0, _delay.delay)(100),
      new _filler.FillError(`(Select) Option did not commit: "${expectedValue}" for label: "${label}"`);
  input.blur(), await (0, _delay.delay)(100)
}
async function restoreTextCountryInput(input, originalValue) {
  await commitTextInputValue(input, originalValue, value => value === originalValue, "restore")
}
function isTextCountryControl(control) {
  let role = control.getAttribute("role");
  return "textbox" === role || "combobox" !== role && !control.getAttribute("aria-controls")
}
function resolveLiveCountryControl(control) {
  return false !== control.isConnected ? control : findCountryControl()
}
function setNativeInputValue(input, value) {
  let nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value
}
async function commitTextInputValue(control, value, isValueAccepted, phase) {
  let currentControl = resolveLiveCountryControl(control);
  for (let attempt = 1; attempt <= 3 && currentControl; attempt++) {
    if (isValueAccepted(currentControl.value || "")) return true;
    currentControl.focus(),
      setNativeInputValue(currentControl, value),
      currentControl.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
      await (0, _delay.delay)(80);
    let liveControl = resolveLiveCountryControl(currentControl),
      nodeReplaced = !!liveControl && liveControl !== currentControl;
    if (!liveControl) {
      console.warn(
        "[Eightfold][Country] text input commit failed",
        { phase: phase, attempt: attempt, reason: "control_missing_after_input" }
      );
      break
    }
    if (!isValueAccepted(liveControl.value || "")) {
      console.warn(
        "[Eightfold][Country] text input readback mismatch",
        { phase: phase, attempt: attempt, nodeReplaced: nodeReplaced }
      ),
        currentControl = liveControl;
      continue
    }
    liveControl.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
      liveControl.dispatchEvent(new FocusEvent("focusout", { bubbles: true, composed: true })),
      liveControl.blur(),
      await (0, _delay.delay)(100),
      liveControl = resolveLiveCountryControl(liveControl);
    let committed = !!liveControl && isValueAccepted(liveControl.value || "");
    if ((nodeReplaced || !committed)
      && console.info("[Eightfold][Country] text input live readback", {
        phase: phase,
        attempt: attempt,
        nodeReplaced: nodeReplaced,
        committed: committed
      }),
      committed)
      return true;
    currentControl = liveControl
  }
  return false
}
async function fillCountryControl(control, candidates) {
  if (0 === candidates.length) return false;
  if (isTextCountryControl(control)) {
    if (matchesAnyCountryCandidate(control.value || "", candidates)) return true;
    let originalTextValue = control.value || "",
      textCommitted = await commitTextInputValue(
        control,
        candidates[0],
        value => matchesAnyCountryCandidate(value, candidates),
        "fill"
      );
    return !!textCommitted || (await restoreTextCountryInput(control, originalTextValue),
      false)
  }
  if (matchesAnyCountryCandidate(control.value || "", candidates)) return true;
  let originalValue = control.value || "";
  control.focus(), await (0, _delay.delay)(150);
  let isExpanded = "true" === control.getAttribute("aria-expanded");
  if (!isExpanded) {
    let selectWrapper = control.closest('[class*="select-input-wrapper"]')
        || control.closest('[class*="select-wrapper"]')
        || control.parentElement,
      toggleButton = selectWrapper?.querySelector('button[role="presentation"], button[aria-hidden="true"], button');
    toggleButton && (toggleButton.click(), await (0, _delay.delay)(300))
  }
  let selectionResult = await selectBestMatchingOption(control, candidates);
  if ("no-options" === selectionResult) {
    let typedSelected = await typeAndSelectCountry(control, candidates);
    selectionResult = typedSelected ? "selected" : "no-options"
  }
  let isCommitted = "selected" === selectionResult && matchesAnyCountryCandidate(control.value || "", candidates);
  return isCommitted
    ? (control.blur(), await (0, _delay.delay)(500), true)
    : (restoreInputValue(control, originalValue),
      control.blur(),
      await (0, _delay.delay)(100),
      false)
}
function findCountryControl() {
  let fieldContainers = (0, _xpath.getOrderedNodesSafe)('//div[contains(@class, "field-")]');
  for (let fieldContainer of fieldContainers) {
    let fieldLabel = (0, _xpath.getFirstOrderedNodeSafe)('.//label[contains(@id, "_label")]', fieldContainer);
    if (!isEightfoldCountryLabel(fieldLabel?.textContent)) continue;
    let fieldCountryInput = fieldContainer.querySelector('input[role="combobox"], input[role="textbox"], input[data-test-id="Contact_Information_Country"], input[id="Contact_Information_Country"]');
    if (fieldCountryInput) return fieldCountryInput
  }
  let applyForm = document.getElementById?.("careers-apply-form") || document.querySelector("#careers-apply-form"),
    applyItems = Array.from(applyForm?.querySelectorAll(".apply-item") || []);
  for (let applyItem of applyItems) {
    let itemLabel = applyItem.querySelector(".apply-form-item-question-label, label, .question-label, legend");
    if (!isEightfoldCountryLabel(itemLabel?.textContent)) continue;
    let itemCountryInput = applyItem.querySelector('input[role="combobox"], input[role="textbox"]');
    if (itemCountryInput) return itemCountryInput
  }
  return null
}
function findOptionsListbox(input) {
  let listboxId = input.getAttribute("aria-controls"),
    listbox = null;
  if (listboxId && (listbox = document.getElementById(listboxId)),
    !listbox) {
    let selectWrapper = input.closest('[class*="select-wrapper"]');
    selectWrapper && (listbox = selectWrapper.querySelector('[role="listbox"]'))
  }
  if (!listbox) {
    let openDropdowns = document.querySelectorAll('[class*="dropdown-wrapper"][class*="open"], [class*="dropdown-overlay"][class*="open"]');
    for (let dropdown of Array.from(openDropdowns)) {
      let dropdownListbox = dropdown.querySelector('[role="listbox"]');
      if (dropdownListbox) {
        let dropdownListboxId = dropdownListbox.id;
        if (dropdownListboxId && dropdownListboxId === listboxId || !listboxId) {
          listbox = dropdownListbox;
          break
        }
      }
    }
  }
  return listbox || listboxId || (listbox = document.querySelector('[role="listbox"]')),
    listbox
}
async function waitForOptionsListbox(input, maxAttempts = 8, intervalMs = 120) {
  let listbox = findOptionsListbox(input);
  for (let attempt = 0; attempt < maxAttempts && !listbox; attempt++)
    await (0, _delay.delay)(intervalMs),
      listbox = findOptionsListbox(input);
  return listbox
}
async function preFillCountry(autofillCountry) {
  let countryCandidates = getCountryNameCandidates((0, _autofillCountry.resolveAutofillCountry)(autofillCountry));
  if (0 === countryCandidates.length)
    return console.warn("[Eightfold][Country] skipped: fresh AFI country is empty"),
      false;
  let countryControl = findCountryControl();
  if (!countryControl) return console.warn("[Eightfold][Country] prefill control was not found"),
    false;
  let committed = await fillCountryControl(countryControl, countryCandidates);
  return console.info("[Eightfold][Country] prefill completed", {
    committed: committed,
    controlKind: isTextCountryControl(countryControl) ? "text" : "combobox"
  }),
    committed
}
async function uploadResume(resumeUrl, updateProgress, updateFilledProgress) {
  let fileInput = null;
  if (fileInput = document.querySelector('input[type="file"][accept*=".pdf"]')) {
    await (0, _dom.uploadFiles)(
      fileInput,
      await (0, _answer.fetchPdfAsBlob)(resumeUrl),
      updateProgress,
      updateFilledProgress,
      "Resume/CV"
    );
    let replaceButtonFound = await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        let dropzone = document.querySelector(".upload-resume-dropzone");
        if (dropzone) {
          let replaceButton = Array.from(dropzone.querySelectorAll("button"))
            .find(button => button.textContent?.trim().toLowerCase().includes("replace") && !button.disabled);
          if (replaceButton) return replaceButton
        }
        return null
      },
      () => false,
      100
    );
    replaceButtonFound && await (0, _delay.delay)(200)
  }
}
function isMicrosoftEightfoldHost() {
  return "undefined" != typeof location && location.hostname.endsWith("careers.microsoft.com")
}
function isUnfillableMicrosoftLabel(label) {
  let lowerLabel = label.toLowerCase();
  return lowerLabel.includes("where would you like to apply") || lowerLabel.startsWith("upload your resume")
}
let UPLOAD_ACTION_KEYWORDS = ["replace", "remove", "delete", "re-upload", "reupload", "change"],
  RESUME_FILE_EXTENSION_REGEX = /\.(pdf|docx?|rtf)\b/;
function isNgcEightfoldHost() {
  return "undefined" != typeof location && "ngc.eightfold.ai" === location.hostname
}
function findButtonByText(container, buttonText) {
  let lowerButtonText = buttonText.toLowerCase();
  return Array.from(container.querySelectorAll("button"))
    .find(button => !button.disabled && (button.textContent || "").trim().toLowerCase() === lowerButtonText)
}
function findNgcPreviewButton(dropzone) {
  let ancestor = dropzone.parentElement;
  for (let depth = 0; ancestor && depth < 6; depth += 1) {
    if ((ancestor.getAttribute("class") || "").includes("resumeActionGroup")) {
      let actionGroupParent = ancestor.parentElement;
      if (!actionGroupParent) return null;
      let previewButton = findButtonByText(actionGroupParent, "Preview"),
        uploadNewButton = findButtonByText(actionGroupParent, "Upload new");
      return previewButton && uploadNewButton ? previewButton : null
    }
    ancestor = ancestor.parentElement
  }
  return null
}
function findUploadCompleteIndicator() {
  let dropzone = document.querySelector(".upload-resume-dropzone");
  if (!dropzone) return null;
  let buttons = Array.from(dropzone.querySelectorAll("button"));
  if (!isMicrosoftEightfoldHost()) {
    let replaceButton = buttons.find(button => !button.disabled && (button.textContent || "").trim().toLowerCase().includes("replace"))
      ?? null;
    return replaceButton || (isNgcEightfoldHost() ? findNgcPreviewButton(dropzone) : null)
  }
  let actionButton = buttons.find(button => {
    if (button.disabled) return false;
    let buttonText = (button.textContent || "").trim().toLowerCase(),
      ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
    return UPLOAD_ACTION_KEYWORDS.some(keyword => buttonText.includes(keyword) || ariaLabel.includes(keyword))
  });
  return actionButton || (RESUME_FILE_EXTENSION_REGEX.test((dropzone.textContent || "").toLowerCase()) ? dropzone : null)
}
async function waitForUploadComplete() {
  let maxAttempts = isMicrosoftEightfoldHost() ? 30 : 100,
    completionIndicator = await (0, _getTargetOrTimeoutDefault.default)(findUploadCompleteIndicator, () => false, maxAttempts);
  return completionIndicator
    ? (console.info("[Eightfold][Resume] upload completion confirmed", {
      host: location.hostname,
      completionSignal: isNgcEightfoldHost() && "preview" === (completionIndicator.textContent || "").trim().toLowerCase()
        ? "ngc_preview_upload_new"
        : "standard"
    }),
      await (0, _delay.delay)(200),
      true)
    : (console.warn("[Eightfold][Resume] upload completion was not confirmed", {
      host: location.hostname,
      hasUploadDropzone: !!document.querySelector(".upload-resume-dropzone")
    }),
      false)
}
async function removeResume() {
  let deleteButtonSelector = '.upload-resume-dropzone button[aria-label="Delete"], .upload-resume-dropzone button[aria-label^="Delete file "]',
    deleteButton = document.querySelector(deleteButtonSelector);
  deleteButton
    && !deleteButton.disabled
    && (deleteButton.click(),
      await (0, _getTargetOrTimeoutDefault.default)(
        () => !document.querySelector(deleteButtonSelector),
        () => false,
        30
      ))
}
function findPhoneCountryCodeCombobox(phoneInput) {
  let fieldId = phoneInput.getAttribute("data-test-id") || phoneInput.id || "";
  if (fieldId) {
    let countryCodeInput = document.querySelector(`[data-test-id="${fieldId}-country-code"] input[role="combobox"], [id="${fieldId}-country-code"] input[role="combobox"]`);
    if (countryCodeInput) return countryCodeInput
  }
  let ancestor = phoneInput.parentElement, maxDepth = 8, depth = 0;
  for (; ancestor && depth < maxDepth;) {
    let comboboxes = Array.from(ancestor.querySelectorAll('input[role="combobox"]'));
    for (let combobox of comboboxes) {
      if (combobox === phoneInput) continue;
      let placeholder = (combobox.getAttribute("placeholder") || "").toLowerCase();
      if (placeholder.includes("country code")) return combobox
    }
    if (ancestor = ancestor.parentElement,
      depth++,
      ancestor?.tagName === "FORM" || ancestor?.tagName === "BODY") break
  }
  return null
}
function extractDialCode(value) {
  let dialCodeMatch = ("string" == typeof value ? value : "").match(/\+?\s*(\d{1,4})\b/);
  return dialCodeMatch?.[1] || ""
}
function dedupeCandidates(values) {
  let seenKeys = new Set, uniqueValues = [];
  for (let value of values) {
    let trimmedValue = value.trim(),
      key = trimmedValue.toLowerCase();
    !trimmedValue || seenKeys.has(key) || (seenKeys.add(key), uniqueValues.push(trimmedValue))
  }
  return uniqueValues
}
function buildCountryCodeCandidates(countryValue, useDialCodeInProbe) {
  let normalizedCountry = normalizeComparableText(countryValue || ""),
    dialCode = extractDialCode(countryValue);
  if ("canada" === normalizedCountry || "ca" === normalizedCountry)
    return {
      candidates: useDialCodeInProbe ? ["(+1) Canada", "Canada"] : ["Canada"],
      selectedTokens: ["Canada"],
      failureLabel: "canada"
    };
  if ("united states" === normalizedCountry
    || "united states of america" === normalizedCountry
    || "us" === normalizedCountry
    || "usa" === normalizedCountry)
    return {
      candidates: useDialCodeInProbe
        ? ["(+1) United States of America", "United States of America", "United States"]
        : ["United States of America", "United States"],
      selectedTokens: ["United States of America", "United States"],
      failureLabel: "united states"
    };
  let hasCountryName = !!removeNumericTokens(countryValue || ""),
    rawCandidates = dialCode
      ? hasCountryName
        ? [countryValue]
        : useDialCodeInProbe
          ? [countryValue,`(+${dialCode})`,`+${dialCode}`, dialCode]
          : [countryValue,`+${dialCode}`, dialCode]
      : [countryValue];
  return {
    candidates: dedupeCandidates(rawCandidates),
    selectedTokens: dedupeCandidates((hasCountryName ? [countryValue] : [dialCode, countryValue]).filter(Boolean)),
    failureLabel: countryValue
  }
}
async function fillCountryCodeCombobox(combobox, countrySource) {
  let options = "object" == typeof countrySource && null !== countrySource ? countrySource : undefined,
    countryValue = "string" == typeof countrySource ? countrySource.trim() : undefined,
    useDialCodeInProbe = options?.useDialCodeInProbe !== false;
  if (!countryValue) return;
  let originalValue = combobox.value,
    { candidates: candidates, selectedTokens: selectedTokens, failureLabel: failureLabel } = buildCountryCodeCandidates(countryValue, useDialCodeInProbe),
    typeQuery = async query => {
      combobox.value = "",
        combobox.dispatchEvent(new Event("input", { bubbles: true })),
        combobox.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(80),
        combobox.value = query,
        combobox.dispatchEvent(new Event("input", { bubbles: true })),
        combobox.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(250)
    },
    hasSelectedToken = () => selectedTokens.some(token => isCountryValueMatch(combobox.value || "", token));
  if (hasSelectedToken()) return;
  let committed = false,
    isSelectionCommitted = (typedQuery, selectedOption) => {
      if (!hasSelectedToken()) return false;
      let isOptionSelected = selectedOption?.getAttribute("aria-selected") === "true",
        isCollapsed = "false" === combobox.getAttribute("aria-expanded"),
        valueChanged = normalizeComparableText(combobox.value || "") !== normalizeComparableText(typedQuery);
      return isOptionSelected || isCollapsed || valueChanged
    };
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      combobox.focus(), await (0, _delay.delay)(120);
      let selectWrapper = combobox.closest('[class*="select-input-wrapper"]')
          || combobox.closest('[class*="select-wrapper"]')
          || combobox.parentElement,
        toggleButton = selectWrapper?.querySelector('button[role="presentation"], button[aria-hidden="true"]');
      "true" !== combobox.getAttribute("aria-expanded")
        && (toggleButton ? toggleButton.click() : combobox.click(),
          await (0, _delay.delay)(250));
      let query = candidates[Math.min(attempt, candidates.length - 1)] || candidates[0];
      await typeQuery(query);
      let listbox = findOptionsListbox(combobox);
      if (listbox) {
        let options = (0, _xpath.getOrderedNodesSafe)('.//*[@role="option"]', listbox);
        if (options.length > 0) {
          let bestOption = null, bestScore = -1;
          for (let option of options) {
            let score = scoreOptionLabel(getOptionLabel(option), candidates);
            score > bestScore && (bestScore = score, bestOption = option)
          }
          if (bestOption && bestScore >= 0) {
            if (await clickOption(bestOption),
              combobox.dispatchEvent(new Event("change", { bubbles: true })),
              await (0, _delay.delay)(180),
              isSelectionCommitted(query, bestOption)) {
              committed = true, combobox.blur(), await (0, _delay.delay)(100);
              return
            }
          } else {
            combobox.blur();
            break
          }
        }
      }
      if (combobox.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })),
        await (0, _delay.delay)(120),
        combobox.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })),
        combobox.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(220),
        isSelectionCommitted(query)) {
        committed = true, combobox.blur(), await (0, _delay.delay)(100);
        return
      }
    }
    throw new _filler.FillError(`(PhoneCountryCode) Could not select country code for "${failureLabel}"`)
  } finally {
    committed || (await typeQuery(originalValue), combobox.blur())
  }
}
async function pressEnterToCommit(input) {
  input.focus(), await (0, _delay.delay)(80);
  let enterKeyInit = {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
    composed: true
  };
  input.dispatchEvent(new KeyboardEvent("keydown", enterKeyInit)),
    input.dispatchEvent(new KeyboardEvent("keypress", enterKeyInit)),
    input.dispatchEvent(new KeyboardEvent("keyup", enterKeyInit)),
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
    await (0, _delay.delay)(100),
    input.blur(),
    await (0, _delay.delay)(50)
}
async function fillInputTextField(input, value, label = "", phoneCountrySource = "", fallbackCountry) {
  let fieldId = input.id || input.name || "",
    testId = input.getAttribute("data-test-id") || "",
    isPhoneField = fieldId.toLowerCase().includes("phone")
      || testId.toLowerCase().includes("phone")
      || label.toLowerCase().includes("phone");
  if (isPhoneField && !fieldId.toLowerCase().includes("country-code")) {
    let countryCodeCombobox = findPhoneCountryCodeCombobox(input);
    if (countryCodeCombobox) {
      let resolvedCountrySource = (0, _phoneCountryCode.resolvePhoneCountrySource)(value, phoneCountrySource, fallbackCountry);
      if (value = (0, _answer2.resolveEightfoldPhoneValue)(value, phoneCountrySource, fallbackCountry),
        resolvedCountrySource) try {
        await fillCountryCodeCombobox(countryCodeCombobox, resolvedCountrySource)
      } catch {}
    }
  }
  input.focus(),
    input.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
    await (0, _delay.delay)(100);
  let nativeValueSetter = Object.getOwnPropertyDescriptor(
    input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype,
    "value"
  )?.set;
  nativeValueSetter ? nativeValueSetter.call(input, "") : input.value = "",
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    await (0, _delay.delay)(50),
    nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keypress", { bubbles: true })),
    await (0, _delay.delay)(100),
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
    await (0, _delay.delay)(100),
    input.blur(),
    await (0, _delay.delay)(100);
  let currentValue = input.value;
  currentValue !== value
    && (nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value,
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(50),
      input.value !== value && (await (0, _input.fillDefaultInputField)(input, value),
        await (0, _delay.delay)(50)));
  let describedById = input.getAttribute("aria-describedby"),
    errorText = describedById ? (document.getElementById(describedById)?.textContent || "").trim().toLowerCase() : "",
    isInvalid = "true" === input.getAttribute("aria-invalid"),
    hasRequiredError = errorText.includes("cannot be left blank")
      || errorText.includes("cannot be blank")
      || errorText.includes("required");
  if ("" !== String(value).trim() && isInvalid && hasRequiredError) {
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
      input.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
      await (0, _delay.delay)(80),
      input.blur(),
      await (0, _delay.delay)(80);
    let pageBody = document.body || document.documentElement;
    pageBody
      && (pageBody.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
        pageBody.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
        pageBody.dispatchEvent(new MouseEvent("click", { bubbles: true })),
        await (0, _delay.delay)(100))
  }
  if (false === input.isConnected || input.value !== value)
    throw new _filler.FillError(`(Text) Value did not commit for label: "${label}"`)
}
function getEightfoldComboboxToggle(input) {
  return input.parentElement?.querySelector('button[role="presentation"], button[aria-hidden="true"]') || null
}
function clickEightfoldComboboxToggle(toggleButton) {
  "undefined" != typeof MouseEvent
    && (toggleButton.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, composed: true })),
      toggleButton.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, composed: true }))),
    toggleButton.click()
}
async function fillSelectField(rule, answers, autofillCountry) {
  let label = rule.label,
    isCountryField = isEightfoldCountryLabel(label),
    countryCandidates = isCountryField ? getCountryNameCandidates(autofillCountry) : [];
  if (isCountryField && 0 === countryCandidates.length
    || (isCountryField && (answers = [countryCandidates[0]]),
      !isCountryField && (!answers || 0 === answers.length))) return;
  let targetValue = answers.find(answer => answer?.trim()) || "",
    input = rule.$input;
  if (!input) throw new _filler.FillError(`(Select) Could not find field for label: "${label}"`);
  if (isCountryField && input instanceof HTMLInputElement) {
    let committed = await fillCountryControl(input, countryCandidates);
    if (!committed) throw new _filler.FillError(`(Select) Option not found: "${targetValue}" for label: "${label}"`);
    return
  }
  if (isCountryField && input instanceof HTMLSelectElement) {
    let matchedSelectOption = (0, _xpath.getOrderedNodesSafe)(".//option", input)
      .find(option => countryCandidates.some(candidate => isCountryValueMatch(option.textContent || "", candidate) || isCountryValueMatch(option.value || "", candidate)));
    if (!matchedSelectOption) throw new _filler.FillError(`(Select) Option not found: "${targetValue}" for label: "${label}"`);
    input.value = matchedSelectOption.value,
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(100),
      input.blur(),
      await (0, _delay.delay)(100);
    return
  }
  if (input instanceof HTMLInputElement && "combobox" === input.getAttribute("role")) {
    let ariaHasPopup = (input.getAttribute("aria-haspopup") || "").toLowerCase(),
      placeholder = (input.getAttribute("placeholder") || "").toLowerCase(),
      isDatePicker = "dialog" === ariaHasPopup || "date" === input.type || placeholder.includes("date");
    if (isDatePicker) {
      await fillInputTextField(input, targetValue, label),
        await pressEnterToCommit(input);
      return
    }
    let currentValue = input.value || "",
      originalValue = currentValue,
      alreadySelected = isCountryField
        ? matchesAnyCountryCandidate(currentValue, countryCandidates)
        : isSameNormalizedLabel(currentValue, targetValue);
    if (alreadySelected) return;
    input.focus(), await (0, _delay.delay)(100);
    let toggleButton = getEightfoldComboboxToggle(input);
    toggleButton
      && "true" !== input.getAttribute("aria-expanded")
      && !findOptionsListbox(input)
      && (clickEightfoldComboboxToggle(toggleButton),
        await (0, _delay.delay)(300));
    let openListbox = findOptionsListbox(input);
    if (openListbox) {
      let initialOptions = (0, _xpath.getOrderedNodesSafe)('.//*[@role="option"]', openListbox),
        initialMatch = findOptionByLabel(initialOptions, targetValue);
      if (initialMatch) {
        await clickOptionAndVerifyCommit(input, initialMatch, targetValue, label, originalValue);
        return
      }
    }
    input.value = "",
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(400),
      input.value = targetValue,
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(600);
    let listboxId = input.getAttribute("aria-controls"),
      dropdownListbox = null;
    if (listboxId && (dropdownListbox = document.getElementById(listboxId)),
      dropdownListbox || listboxId || (dropdownListbox = document.querySelector('[role="listbox"]')),
      dropdownListbox
        || !toggleButton
        || (clickEightfoldComboboxToggle(toggleButton),
          await (0, _delay.delay)(300),
          listboxId && (dropdownListbox = document.getElementById(listboxId)),
          dropdownListbox || listboxId || (dropdownListbox = document.querySelector('[role="listbox"]'))),
      !dropdownListbox && isCountryField && (dropdownListbox = await waitForOptionsListbox(input, 15, 200)),
      !dropdownListbox && isCountryField) {
      for (let fallbackCountry of countryCandidates.slice(1))
        if (input.value = "",
          input.dispatchEvent(new Event("input", { bubbles: true })),
          input.dispatchEvent(new Event("change", { bubbles: true })),
          await (0, _delay.delay)(400),
          input.value = fallbackCountry,
          input.dispatchEvent(new Event("input", { bubbles: true })),
          input.dispatchEvent(new Event("change", { bubbles: true })),
          await (0, _delay.delay)(600),
          dropdownListbox = await waitForOptionsListbox(input, 15, 200))
          break
    }
    if (!dropdownListbox)
      throw restoreInputValue(input, originalValue),
        input.blur(),
        new _filler.FillError(`(Select) Dropdown menu did not appear for label: "${label}"`);
    await (0, _delay.delay)(200);
    let options = (0, _xpath.getOrderedNodesSafe)('.//button[@role="option"]', dropdownListbox);
    if (0 === options.length) {
      if (isCountryField) {
        await (0, _delay.delay)(1e3);
        let retriedOptions = (0, _xpath.getOrderedNodesSafe)('.//button[@role="option"]', dropdownListbox);
        if (0 === retriedOptions.length)
          throw restoreInputValue(input, originalValue),
            input.blur(),
            new _filler.FillError(`(Select) No options found in dropdown for label: "${label}"`);
        let retriedMatch = findOptionByLabel(retriedOptions, targetValue);
        if (retriedMatch) retriedMatch.click(), await (0, _delay.delay)(200);
        else
          throw restoreInputValue(input, originalValue),
            new _filler.FillError(`(Select) Exact option not found: "${targetValue}" for label: "${label}"`);
        input.blur(), await (0, _delay.delay)(100);
        return
      }
      throw restoreInputValue(input, originalValue),
        input.blur(),
        new _filler.FillError(`(Select) No options found in dropdown for label: "${label}"`)
    }
    let matchedOption = findOptionByLabel(options, targetValue);
    if (!matchedOption)
      throw console.warn(
        "[Eightfold][Select] exact option was not found",
        { label: label, optionCount: options.length }
      ),
        restoreInputValue(input, originalValue),
        input.blur(),
        await (0, _delay.delay)(100),
        new _filler.FillError(`(Select) Option not found: "${targetValue}" for label: "${label}"`);
    await clickOptionAndVerifyCommit(input, matchedOption, targetValue, label, originalValue);
    return
  }
  if (input instanceof HTMLSelectElement) {
    input.focus(), await (0, _delay.delay)(100);
    let nativeOption = (0, _xpath.getOrderedNodesSafe)(".//option", input)
      .find(option => option.textContent.trim().toLowerCase() === targetValue.toLowerCase()
        || option.value.toLowerCase() === targetValue.toLowerCase());
    if (nativeOption)
      input.value = nativeOption.value,
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100),
        input.blur(),
        await (0, _delay.delay)(100);
    else
      throw new _filler.FillError(`(Select) Option not found: "${targetValue}" for label: "${label}"`)
  }
}
async function fillCheckboxField(rule, answers) {
  if (!answers || 0 === answers.length) return false;
  let anyChecked = false;
  for (let answer of answers) {
    let checkboxes = Array.from(rule.$checkboxs || []),
      matchedCheckboxes = checkboxes.filter(checkbox => isCheckboxMatch(checkbox, answer)),
      targetCheckboxes = matchedCheckboxes.length > 0 ? matchedCheckboxes : 1 === checkboxes.length && isAffirmativeAnswer(answer) ? checkboxes : [];
    if (targetCheckboxes.length > 0) {
      for (let targetCheckbox of targetCheckboxes)
        await ensureCheckboxChecked(targetCheckbox),
          anyChecked = isCheckboxChecked(targetCheckbox) || anyChecked;
      continue
    }
    let checkboxInput = null,
      checkboxXPath = `.//input[@type='checkbox'][
      @value=${(0, _xpath.escapeXPath)(answer)} or
      following-sibling::*[normalize-space()=${(0, _xpath.escapeXPath)(answer)}] or
      parent::label[normalize-space()=${(0, _xpath.escapeXPath)(answer)}]
    ]`;
    (checkboxInput = (0, _xpath.getFirstOrderedNodeSafe)(checkboxXPath))
      && !checkboxInput.checked
      && (checkboxInput.focus(),
        await (0, _delay.delay)(50),
        checkboxInput.click(),
        await (0, _delay.delay)(100),
        checkboxInput.blur(),
        await (0, _delay.delay)(50)),
      anyChecked = !!checkboxInput?.checked || anyChecked
  }
  return anyChecked
}
function normalizeChoiceText(text) {
  return text.toLowerCase().replace(/\s+/g, " ").trim()
}
function isCheckboxMatch(checkbox, answer) {
  let normalizedAnswer = normalizeChoiceText(answer);
  if (!normalizedAnswer) return false;
  let inputElement = checkbox,
    candidateTexts = [
      checkbox.getAttribute("aria-label") || "",
      checkbox.getAttribute("value") || "",
      inputElement.value || "",
      checkbox.textContent || ""
    ];
  return candidateTexts.some(text => {
    let normalizedText = normalizeChoiceText(text);
    return normalizedText === normalizedAnswer
      || !!normalizedText && (0, _choiceMatch.isExactChoiceMatch)(normalizedText, normalizedAnswer)
  })
}
function isAffirmativeAnswer(answer) {
  let normalizedAnswer = normalizeChoiceText(answer);
  return !!normalizedAnswer && !["no", "false", "disagree", "decline", "0"].includes(normalizedAnswer)
}
function isCheckboxChecked(checkbox) {
  if (checkbox instanceof HTMLInputElement && "checkbox" === checkbox.type) return checkbox.checked;
  let inputElement = checkbox,
    className = checkbox.getAttribute("class") || "";
  return inputElement.checked
    || "true" === checkbox.getAttribute("aria-checked")
    || className.split(/\s+/).includes("fa-check")
    || className.split(/\s+/).includes("checked")
}
async function ensureCheckboxChecked(checkbox) {
  isCheckboxChecked(checkbox)
    || (checkbox.focus(),
      await (0, _delay.delay)(50),
      checkbox.click(),
      await (0, _delay.delay)(100),
      checkbox.blur(),
      await (0, _delay.delay)(50))
}
async function fillRadioGroupFiled(rule, answers) {
  let label = rule.label, answer = answers?.[0];
  if (!answer) return;
  let radioInput = null;
  if (rule.$radioParent) {
    let radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', rule.$radioParent);
    radioInput = (0, _choiceMatch.findExactChoice)(
        radios,
        answer,
        radio => {
          let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(`//label[@for="${radio.id}"]`),
            labelText = labelElement?.textContent?.trim() || radio.value || "";
          return labelText
        },
        radio => radio.value
      )
      || null
  }
  if (!radioInput && !rule.$radioParent) {
    let radioXPath = `.//input[@type='radio'][
      @value=${(0, _xpath.escapeXPath)(answer)} or
      following-sibling::*[normalize-space()=${(0, _xpath.escapeXPath)(answer)}] or
      parent::label[normalize-space()=${(0, _xpath.escapeXPath)(answer)}]
    ]`;
    radioInput = (0, _xpath.getFirstOrderedNodeSafe)(radioXPath)
  }
  if (!radioInput) throw new _filler.FillError(`(Radio) No option "${answer}" found for label: "${label}"`);
  let isRadioUnavailable = () => false === radioInput.isConnected
    || radioInput.disabled
    || radioInput.matches(":disabled")
    || !!radioInput.closest('[inert], [aria-disabled="true"]');
  if (isRadioUnavailable()) throw new _filler.FillError(`(Radio) Option unavailable for label: "${label}"`);
  let radioIdentity = { name: radioInput.name, value: radioInput.value, form: radioInput.form };
  if (!radioInput.checked) {
    if (radioInput.focus(),
      await (0, _delay.delay)(50),
      isRadioUnavailable())
      throw new _filler.FillError(`(Radio) Option unavailable for label: "${label}"`);
    radioInput.click(),
      await (0, _delay.delay)(100),
      radioInput.blur(),
      await (0, _delay.delay)(50)
  }
  if (isRadioUnavailable()
    || !radioInput.checked
    || radioInput.name !== radioIdentity.name
    || radioInput.value !== radioIdentity.value
    || radioInput.form !== radioIdentity.form)
    throw new _filler.FillError(`(Radio) Option did not commit for label: "${label}"`)
}
async function agreeDataPrivacyAgreement(button) {
  if (!button) throw Error("(Data Privacy Agreement) Button not found");
  let isDisabled = button.disabled;
  if (isDisabled) throw Error("(Data Privacy Agreement) Button is disabled");
  button.click()
}
