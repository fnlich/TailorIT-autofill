import { fillDefaultInputField } from "../fill/crawler/utils/input";
import { fetchPdfAsBlob } from "../fill/methods/answer";
import { isExactChoiceMatch, findExactChoice } from "../fill/methods/choice-match";
import { uploadFiles } from "../fill/methods/dom";
import { resolveAutofillCountry } from "../fill/shared/autofill-country";
import { FillError } from "../fill/shared/filler";
import { resolvePhoneCountrySource } from "../core/phone-country-code/index";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe, escapeXPath } from "../core/xpath";
import { delay } from "../utils/delay";
import getTargetOrTimeout from "../utils/get-target-or-timeout";
import { resolveEightfoldPhoneValue } from "./answer";
import { EIGHTFOLD_COUNTRY_LABELS, UPLOAD_ACTION_KEYWORDS, RESUME_FILE_EXTENSION_REGEX, STATE_LABELS as STATE_LABELS_2, DELETE_BUTTON_SELECTOR, MAX_DEPTH } from "../constants/sites/shared";
export async function preFillForm() {
  await delay(500);
}
function findStateFieldControl() {
  const fieldContainers = Array.from(document.querySelectorAll('[class*="field-"], #careers-apply-form .apply-item'));
  for (const fieldContainer of fieldContainers) {
    const labelElement = fieldContainer.querySelector('label[id*="_label"], legend[id*="_legend"], .apply-form-item-question-label, label, .question-label, legend');
    if (!STATE_LABELS_2.has(normalizeEightfoldFieldLabel(labelElement?.textContent))) continue;
    const control = fieldContainer.querySelector('input[role="combobox"], input[role="textbox"], select, input');
    if (control) return control;
  }
  return null;
}
function getControlStateSignature(control) {
  const listboxId = control.getAttribute("aria-controls") || "";
  const listbox = listboxId ? document.getElementById(listboxId) : null;
  const optionCount = control instanceof HTMLSelectElement ? control.options.length : listbox?.querySelectorAll('[role="option"]').length || 0;
  return [control.getAttribute("aria-disabled") || "", control.hasAttribute("disabled") ? "disabled" : "enabled", listboxId, optionCount].join("|");
}
export async function waitForCountryDependentFieldsToSettle() {
  let previousControl = null;
  let previousSignature = "";
  let stableCount = 0;
  let missingCount = 0;
  for (let attempt = 0; attempt < 10; attempt++) {
    await delay(150);
    const stateControl = findStateFieldControl();
    if (!stateControl) {
      previousControl = null;
      previousSignature = "";
      stableCount = 0;
      if ((missingCount += 1) >= 5) return;
      continue;
    }
    missingCount = 0;
    const signature = getControlStateSignature(stateControl);
    if (stateControl === previousControl && signature === previousSignature) {
      if ((stableCount += 1) >= 3) return;
    } else {
      previousControl = stateControl;
      previousSignature = signature;
      stableCount = 0;
    }
  }
}
function getCountryNameCandidates(country) {
  const trimmedCountry = country?.trim();
  if (!trimmedCountry) return [];
  const normalizedCountry = normalizeComparableText(trimmedCountry);
  return ["ca", "canada"].includes(normalizedCountry) ? ["Canada"] : ["us", "u s", "usa", "u s a", "united states", "united states of america"].includes(normalizedCountry) ? ["United States", "United States of America"] : ["gb", "uk", "u k", "great britain", "united kingdom"].includes(normalizedCountry) ? ["United Kingdom", "Great Britain"] : [trimmedCountry];
}
function normalizeComparableText(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
function getOptionLabel(option) {
  const labelSpan = getFirstOrderedNodeSafe('.//span[contains(@class, "label")]', option);
  return labelSpan?.textContent?.trim() || option.getAttribute("title")?.trim() || option.textContent?.trim() || "";
}
function normalizeLabelText(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
export function normalizeEightfoldFieldLabel(label) {
  return normalizeLabelText(label ?? "");
}
export function isEightfoldCountryLabel(label) {
  return EIGHTFOLD_COUNTRY_LABELS.has(normalizeEightfoldFieldLabel(label));
}
function isLabelWordMatch(optionLabel, targetLabel) {
  const normalizedOptionLabel = normalizeLabelText(optionLabel);
  const normalizedTargetLabel = normalizeLabelText(targetLabel);
  return !!normalizedOptionLabel && !!normalizedTargetLabel && (normalizedOptionLabel === normalizedTargetLabel || !(normalizedTargetLabel.length < 3) && normalizedOptionLabel.split(" ").join(" ").match(RegExp(`(^| )${normalizedTargetLabel}( |$)`)) !== null);
}
function findOptionByLabel(options, targetLabel) {
  const exactOption = options.find(option => normalizeLabelText(getOptionLabel(option)) === normalizeLabelText(targetLabel));
  return exactOption || options.find(option => isLabelWordMatch(getOptionLabel(option), targetLabel));
}
function isSameNormalizedLabel(actualValue, expectedValue) {
  const normalizedActual = normalizeLabelText(actualValue);
  const normalizedExpected = normalizeLabelText(expectedValue);
  return normalizedActual !== "" && normalizedExpected !== "" && normalizedActual === normalizedExpected;
}
function matchesAnyCountryCandidate(value, candidates) {
  return candidates.some(candidate => isCountryValueMatch(value, candidate));
}
function removeNumericTokens(text) {
  return normalizeComparableText(text).split(" ").filter(token => !/^\d+$/.test(token)).join(" ");
}
function isCountryValueMatch(value, candidate) {
  const normalizedValue = normalizeComparableText(value);
  const normalizedCandidate = normalizeComparableText(candidate);
  if (!normalizedValue || !normalizedCandidate) return false;
  if (normalizedValue === normalizedCandidate) return true;
  const valueWithoutDigits = removeNumericTokens(value);
  const candidateWithoutDigits = removeNumericTokens(candidate);
  if (valueWithoutDigits && candidateWithoutDigits) return valueWithoutDigits === candidateWithoutDigits;
  const valueDialCode = extractDialCode(value);
  const candidateDialCode = extractDialCode(candidate);
  return !candidateWithoutDigits && !!valueDialCode && !!candidateDialCode && valueDialCode === candidateDialCode;
}
function scoreOptionLabel(optionLabel, candidates) {
  const trimmedLabel = optionLabel.trim();
  const normalizedLabel = normalizeComparableText(optionLabel);
  let bestScore = -1;
  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    const normalizedCandidate = normalizeComparableText(candidate);
    if (trimmedLabel === candidate) bestScore = Math.max(bestScore, 300 - i);else if (normalizedLabel === normalizedCandidate) bestScore = Math.max(bestScore, 200 - i);else if (isCountryValueMatch(optionLabel, candidate)) bestScore = Math.max(bestScore, 100 - i);
  }
  return bestScore;
}
async function clickOption(option) {
  option.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true
  }));
  await delay(50);
  option.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true
  }));
  await delay(50);
  option.click();
  await delay(250);
}
async function selectBestMatchingOption(input, candidates) {
  const listbox = findOptionsListbox(input);
  if (!listbox) return "no-options";
  const options = getOrderedNodesSafe('.//*[@role="option"]', listbox);
  if (options.length === 0) return "no-options";
  let bestOption = null;
  let bestScore = -1;
  for (const option of options) {
    const score = scoreOptionLabel(getOptionLabel(option), candidates);
    if (score > bestScore) {
      bestScore = score;
      bestOption = option;
    }
  }
  return !bestOption || bestScore < 0 ? "no-match" : (await clickOption(bestOption), "selected");
}
async function typeAndSelectCountry(input, candidates) {
  for (const candidate of candidates) for (let attempt = 0; attempt < 2; attempt++) {
    input.value = "";
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(attempt === 0 ? 400 : 800);
    input.value = candidate;
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(attempt === 0 ? 500 : 1000);
    let listbox = findOptionsListbox(input);
    for (let waitAttempt = 0; waitAttempt < 15 && !listbox; waitAttempt++) {
      await delay(200);
      listbox = findOptionsListbox(input);
    }
    if (!listbox) continue;
    const selectionResult = await selectBestMatchingOption(input, candidates);
    if (selectionResult === "selected") return true;
  }
  return false;
}
function restoreInputValue(input, originalValue) {
  input.value = originalValue;
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
async function clickOptionAndVerifyCommit(input, option, expectedValue, label, originalValue) {
  const optionLabel = getOptionLabel(option);
  option.click();
  await delay(200);
  const committedValue = input.value || "";
  const isCommitted = isSameNormalizedLabel(committedValue, optionLabel) || isSameNormalizedLabel(committedValue, expectedValue);
  if (!isCommitted) {
    console.warn("[Eightfold][Select] option click did not commit", {
      label
    });
    restoreInputValue(input, originalValue);
    input.blur();
    await delay(100);
    throw new FillError(`(Select) Option did not commit: "${expectedValue}" for label: "${label}"`);
  }
  input.blur();
  await delay(100);
}
async function restoreTextCountryInput(input, originalValue) {
  await commitTextInputValue(input, originalValue, value => value === originalValue, "restore");
}
function isTextCountryControl(control) {
  const role = control.getAttribute("role");
  return role === "textbox" || role !== "combobox" && !control.getAttribute("aria-controls");
}
function resolveLiveCountryControl(control) {
  return control.isConnected !== false ? control : findCountryControl();
}
function setNativeInputValue(input, value) {
  const nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
}
async function commitTextInputValue(control, value, isValueAccepted, phase) {
  let currentControl = resolveLiveCountryControl(control);
  for (let attempt = 1; attempt <= 3 && currentControl; attempt++) {
    if (isValueAccepted(currentControl.value || "")) return true;
    currentControl.focus();
    setNativeInputValue(currentControl, value);
    currentControl.dispatchEvent(new Event("input", {
      bubbles: true,
      composed: true
    }));
    await delay(80);
    let liveControl = resolveLiveCountryControl(currentControl);
    const nodeReplaced = !!liveControl && liveControl !== currentControl;
    if (!liveControl) {
      console.warn("[Eightfold][Country] text input commit failed", {
        phase,
        attempt,
        reason: "control_missing_after_input"
      });
      break;
    }
    if (!isValueAccepted(liveControl.value || "")) {
      console.warn("[Eightfold][Country] text input readback mismatch", {
        phase,
        attempt,
        nodeReplaced
      });
      currentControl = liveControl;
      continue;
    }
    liveControl.dispatchEvent(new Event("change", {
      bubbles: true,
      composed: true
    }));
    liveControl.dispatchEvent(new FocusEvent("focusout", {
      bubbles: true,
      composed: true
    }));
    liveControl.blur();
    await delay(100);
    liveControl = resolveLiveCountryControl(liveControl);
    const committed = !!liveControl && isValueAccepted(liveControl.value || "");
    if (nodeReplaced || !committed) console.info("[Eightfold][Country] text input live readback", {
      phase,
      attempt,
      nodeReplaced,
      committed
    });
    if (committed) return true;
    currentControl = liveControl;
  }
  return false;
}
async function fillCountryControl(control, candidates) {
  if (candidates.length === 0) return false;
  if (isTextCountryControl(control)) {
    if (matchesAnyCountryCandidate(control.value || "", candidates)) return true;
    const originalTextValue = control.value || "";
    const textCommitted = await commitTextInputValue(control, candidates[0], value => matchesAnyCountryCandidate(value, candidates), "fill");
    return !!textCommitted || (await restoreTextCountryInput(control, originalTextValue), false);
  }
  if (matchesAnyCountryCandidate(control.value || "", candidates)) return true;
  const originalValue = control.value || "";
  control.focus();
  await delay(150);
  const isExpanded = control.getAttribute("aria-expanded") === "true";
  if (!isExpanded) {
    const selectWrapper = control.closest('[class*="select-input-wrapper"]') || control.closest('[class*="select-wrapper"]') || control.parentElement;
    const toggleButton = selectWrapper?.querySelector('button[role="presentation"], button[aria-hidden="true"], button');
    if (toggleButton) {
      toggleButton.click();
      await delay(300);
    }
  }
  let selectionResult = await selectBestMatchingOption(control, candidates);
  if (selectionResult === "no-options") {
    const typedSelected = await typeAndSelectCountry(control, candidates);
    selectionResult = typedSelected ? "selected" : "no-options";
  }
  const isCommitted = selectionResult === "selected" && matchesAnyCountryCandidate(control.value || "", candidates);
  return isCommitted ? (control.blur(), await delay(500), true) : (restoreInputValue(control, originalValue), control.blur(), await delay(100), false);
}
function findCountryControl() {
  const fieldContainers = getOrderedNodesSafe('//div[contains(@class, "field-")]');
  for (const fieldContainer of fieldContainers) {
    const fieldLabel = getFirstOrderedNodeSafe('.//label[contains(@id, "_label")]', fieldContainer);
    if (!isEightfoldCountryLabel(fieldLabel?.textContent)) continue;
    const fieldCountryInput = fieldContainer.querySelector('input[role="combobox"], input[role="textbox"], input[data-test-id="Contact_Information_Country"], input[id="Contact_Information_Country"]');
    if (fieldCountryInput) return fieldCountryInput;
  }
  const applyForm = document.getElementById?.("careers-apply-form") || document.querySelector("#careers-apply-form");
  const applyItems = Array.from(applyForm?.querySelectorAll(".apply-item") || []);
  for (const applyItem of applyItems) {
    const itemLabel = applyItem.querySelector(".apply-form-item-question-label, label, .question-label, legend");
    if (!isEightfoldCountryLabel(itemLabel?.textContent)) continue;
    const itemCountryInput = applyItem.querySelector('input[role="combobox"], input[role="textbox"]');
    if (itemCountryInput) return itemCountryInput;
  }
  return null;
}
function findOptionsListbox(input) {
  const listboxId = input.getAttribute("aria-controls");
  let listbox = null;
  if (listboxId) listbox = document.getElementById(listboxId);
  if (!listbox) {
    const selectWrapper = input.closest('[class*="select-wrapper"]');
    if (selectWrapper) listbox = selectWrapper.querySelector('[role="listbox"]');
  }
  if (!listbox) {
    const openDropdowns = document.querySelectorAll('[class*="dropdown-wrapper"][class*="open"], [class*="dropdown-overlay"][class*="open"]');
    for (const dropdown of Array.from(openDropdowns)) {
      const dropdownListbox = dropdown.querySelector('[role="listbox"]');
      if (dropdownListbox) {
        const dropdownListboxId = dropdownListbox.id;
        if (dropdownListboxId && dropdownListboxId === listboxId || !listboxId) {
          listbox = dropdownListbox;
          break;
        }
      }
    }
  }
  if (!(listbox || listboxId)) listbox = document.querySelector('[role="listbox"]');
  return listbox;
}
async function waitForOptionsListbox(input, maxAttempts = 8, intervalMs = 120) {
  let listbox = findOptionsListbox(input);
  for (let attempt = 0; attempt < maxAttempts && !listbox; attempt++) {
    await delay(intervalMs);
    listbox = findOptionsListbox(input);
  }
  return listbox;
}
export async function preFillCountry(autofillCountry) {
  const countryCandidates = getCountryNameCandidates(resolveAutofillCountry(autofillCountry));
  if (countryCandidates.length === 0) {
    console.warn("[Eightfold][Country] skipped: fresh AFI country is empty");
    return false;
  }
  const countryControl = findCountryControl();
  if (!countryControl) {
    console.warn("[Eightfold][Country] prefill control was not found");
    return false;
  }
  const committed = await fillCountryControl(countryControl, countryCandidates);
  console.info("[Eightfold][Country] prefill completed", {
    committed,
    controlKind: isTextCountryControl(countryControl) ? "text" : "combobox"
  });
  return committed;
}
export async function uploadResume(resumeUrl, updateProgress, updateFilledProgress) {
  let fileInput = null;
  if (fileInput = document.querySelector('input[type="file"][accept*=".pdf"]')) {
    await uploadFiles(fileInput, await fetchPdfAsBlob(resumeUrl), updateProgress, updateFilledProgress, "Resume/CV");
    const replaceButtonFound = await getTargetOrTimeout(() => {
      const dropzone = document.querySelector(".upload-resume-dropzone");
      if (dropzone) {
        const replaceButton = Array.from(dropzone.querySelectorAll("button")).find(button => button.textContent?.trim().toLowerCase().includes("replace") && !button.disabled);
        if (replaceButton) return replaceButton;
      }
      return null;
    }, () => false, 100);
    if (replaceButtonFound) await delay(200);
  }
}
export function isMicrosoftEightfoldHost() {
  return typeof location !== "undefined" && location.hostname.endsWith("careers.microsoft.com");
}
export function isUnfillableMicrosoftLabel(label) {
  const lowerLabel = label.toLowerCase();
  return lowerLabel.includes("where would you like to apply") || lowerLabel.startsWith("upload your resume");
}
function isNgcEightfoldHost() {
  return typeof location !== "undefined" && location.hostname === "ngc.eightfold.ai";
}
function findButtonByText(container, buttonText) {
  const lowerButtonText = buttonText.toLowerCase();
  return Array.from(container.querySelectorAll("button")).find(button => !button.disabled && (button.textContent || "").trim().toLowerCase() === lowerButtonText);
}
function findNgcPreviewButton(dropzone) {
  let ancestor = dropzone.parentElement;
  for (let depth = 0; ancestor && depth < 6; depth += 1) {
    if ((ancestor.getAttribute("class") || "").includes("resumeActionGroup")) {
      const actionGroupParent = ancestor.parentElement;
      if (!actionGroupParent) return null;
      const previewButton = findButtonByText(actionGroupParent, "Preview");
      const uploadNewButton = findButtonByText(actionGroupParent, "Upload new");
      return previewButton && uploadNewButton ? previewButton : null;
    }
    ancestor = ancestor.parentElement;
  }
  return null;
}
export function findUploadCompleteIndicator() {
  const dropzone = document.querySelector(".upload-resume-dropzone");
  if (!dropzone) return null;
  const buttons = Array.from(dropzone.querySelectorAll("button"));
  if (!isMicrosoftEightfoldHost()) {
    const replaceButton = buttons.find(button => !button.disabled && (button.textContent || "").trim().toLowerCase().includes("replace")) ?? null;
    return replaceButton || (isNgcEightfoldHost() ? findNgcPreviewButton(dropzone) : null);
  }
  const actionButton = buttons.find(button => {
    if (button.disabled) return false;
    const buttonText = (button.textContent || "").trim().toLowerCase();
    const ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
    return UPLOAD_ACTION_KEYWORDS.some(keyword => buttonText.includes(keyword) || ariaLabel.includes(keyword));
  });
  return actionButton || (RESUME_FILE_EXTENSION_REGEX.test((dropzone.textContent || "").toLowerCase()) ? dropzone : null);
}
export async function waitForUploadComplete() {
  const maxAttempts = isMicrosoftEightfoldHost() ? 30 : 100;
  const completionIndicator = await getTargetOrTimeout(findUploadCompleteIndicator, () => false, maxAttempts);
  return completionIndicator ? (console.info("[Eightfold][Resume] upload completion confirmed", {
    host: location.hostname,
    completionSignal: isNgcEightfoldHost() && (completionIndicator.textContent || "").trim().toLowerCase() === "preview" ? "ngc_preview_upload_new" : "standard"
  }), await delay(200), true) : (console.warn("[Eightfold][Resume] upload completion was not confirmed", {
    host: location.hostname,
    hasUploadDropzone: !!document.querySelector(".upload-resume-dropzone")
  }), false);
}
export async function removeResume() {
  const deleteButton = document.querySelector<HTMLButtonElement>(DELETE_BUTTON_SELECTOR);
  if (deleteButton && !deleteButton.disabled) {
    deleteButton.click();
    await getTargetOrTimeout(() => !document.querySelector(DELETE_BUTTON_SELECTOR), () => false, 30);
  }
}
function findPhoneCountryCodeCombobox(phoneInput) {
  const fieldId = phoneInput.getAttribute("data-test-id") || phoneInput.id || "";
  if (fieldId) {
    const countryCodeInput = document.querySelector(`[data-test-id="${fieldId}-country-code"] input[role="combobox"], [id="${fieldId}-country-code"] input[role="combobox"]`);
    if (countryCodeInput) return countryCodeInput;
  }
  let ancestor = phoneInput.parentElement;
  let depth = 0;
  while (ancestor && depth < MAX_DEPTH) {
    const comboboxes = Array.from(ancestor.querySelectorAll('input[role="combobox"]'));
    for (const combobox of comboboxes) {
      if (combobox === phoneInput) continue;
      const placeholder = (combobox.getAttribute("placeholder") || "").toLowerCase();
      if (placeholder.includes("country code")) return combobox;
    }
    ancestor = ancestor.parentElement;
    depth++;
    if (ancestor?.tagName === "FORM" || ancestor?.tagName === "BODY") break;
  }
  return null;
}
function extractDialCode(value) {
  const dialCodeMatch = (typeof value === "string" ? value : "").match(/\+?\s*(\d{1,4})\b/);
  return dialCodeMatch?.[1] || "";
}
function dedupeCandidates(values) {
  const seenKeys = new Set();
  const uniqueValues = [];
  for (const value of values) {
    const trimmedValue = value.trim();
    const key = trimmedValue.toLowerCase();
    if (!(!trimmedValue || seenKeys.has(key))) {
      seenKeys.add(key);
      uniqueValues.push(trimmedValue);
    }
  }
  return uniqueValues;
}
function buildCountryCodeCandidates(countryValue, useDialCodeInProbe) {
  const normalizedCountry = normalizeComparableText(countryValue || "");
  const dialCode = extractDialCode(countryValue);
  if (normalizedCountry === "canada" || normalizedCountry === "ca") return {
    candidates: useDialCodeInProbe ? ["(+1) Canada", "Canada"] : ["Canada"],
    selectedTokens: ["Canada"],
    failureLabel: "canada"
  };
  if (normalizedCountry === "united states" || normalizedCountry === "united states of america" || normalizedCountry === "us" || normalizedCountry === "usa") return {
    candidates: useDialCodeInProbe ? ["(+1) United States of America", "United States of America", "United States"] : ["United States of America", "United States"],
    selectedTokens: ["United States of America", "United States"],
    failureLabel: "united states"
  };
  const hasCountryName = !!removeNumericTokens(countryValue || "");
  const rawCandidates = dialCode ? hasCountryName ? [countryValue] : useDialCodeInProbe ? [countryValue, `(+${dialCode})`, `+${dialCode}`, dialCode] : [countryValue, `+${dialCode}`, dialCode] : [countryValue];
  return {
    candidates: dedupeCandidates(rawCandidates),
    selectedTokens: dedupeCandidates((hasCountryName ? [countryValue] : [dialCode, countryValue]).filter(Boolean)),
    failureLabel: countryValue
  };
}
export async function fillCountryCodeCombobox(combobox, countrySource) {
  const options = typeof countrySource === "object" && countrySource !== null ? countrySource : undefined;
  const countryValue = typeof countrySource === "string" ? countrySource.trim() : undefined;
  const useDialCodeInProbe = options?.useDialCodeInProbe !== false;
  if (!countryValue) return;
  const originalValue = combobox.value;
  const {
    candidates,
    selectedTokens,
    failureLabel
  } = buildCountryCodeCandidates(countryValue, useDialCodeInProbe);
  const typeQuery = async query => {
    combobox.value = "";
    combobox.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    combobox.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(80);
    combobox.value = query;
    combobox.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    combobox.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(250);
  };
  const hasSelectedToken = () => selectedTokens.some(token => isCountryValueMatch(combobox.value || "", token));
  if (hasSelectedToken()) return;
  let committed = false;
  const isSelectionCommitted = (typedQuery, selectedOption?) => {
    if (!hasSelectedToken()) return false;
    const isOptionSelected = selectedOption?.getAttribute("aria-selected") === "true";
    const isCollapsed = combobox.getAttribute("aria-expanded") === "false";
    const valueChanged = normalizeComparableText(combobox.value || "") !== normalizeComparableText(typedQuery);
    return isOptionSelected || isCollapsed || valueChanged;
  };
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      combobox.focus();
      await delay(120);
      const selectWrapper = combobox.closest('[class*="select-input-wrapper"]') || combobox.closest('[class*="select-wrapper"]') || combobox.parentElement;
      const toggleButton = selectWrapper?.querySelector('button[role="presentation"], button[aria-hidden="true"]');
      if (combobox.getAttribute("aria-expanded") !== "true") {
        if (toggleButton) toggleButton.click();else combobox.click();
        await delay(250);
      }
      const query = candidates[Math.min(attempt, candidates.length - 1)] || candidates[0];
      await typeQuery(query);
      const listbox = findOptionsListbox(combobox);
      if (listbox) {
        const options = getOrderedNodesSafe('.//*[@role="option"]', listbox);
        if (options.length > 0) {
          let bestOption = null;
          let bestScore = -1;
          for (const option of options) {
            const score = scoreOptionLabel(getOptionLabel(option), candidates);
            if (score > bestScore) {
              bestScore = score;
              bestOption = option;
            }
          }
          if (bestOption && bestScore >= 0) {
            await clickOption(bestOption);
            combobox.dispatchEvent(new Event("change", {
              bubbles: true
            }));
            await delay(180);
            if (isSelectionCommitted(query, bestOption)) {
              committed = true;
              combobox.blur();
              await delay(100);
              return;
            }
          } else {
            combobox.blur();
            break;
          }
        }
      }
      combobox.dispatchEvent(new KeyboardEvent("keydown", {
        key: "ArrowDown",
        bubbles: true
      }));
      await delay(120);
      combobox.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true
      }));
      combobox.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(220);
      if (isSelectionCommitted(query)) {
        committed = true;
        combobox.blur();
        await delay(100);
        return;
      }
    }
    throw new FillError(`(PhoneCountryCode) Could not select country code for "${failureLabel}"`);
  } finally {
    if (!committed) {
      await typeQuery(originalValue);
      combobox.blur();
    }
  }
}
async function pressEnterToCommit(input) {
  input.focus();
  await delay(80);
  const enterKeyInit = {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
    composed: true
  };
  input.dispatchEvent(new KeyboardEvent("keydown", enterKeyInit));
  input.dispatchEvent(new KeyboardEvent("keypress", enterKeyInit));
  input.dispatchEvent(new KeyboardEvent("keyup", enterKeyInit));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
  await delay(100);
  input.blur();
  await delay(50);
}
export async function fillInputTextField(input, value, label = "", phoneCountrySource = "", fallbackCountry?) {
  const fieldId = input.id || input.name || "";
  const testId = input.getAttribute("data-test-id") || "";
  const isPhoneField = fieldId.toLowerCase().includes("phone") || testId.toLowerCase().includes("phone") || label.toLowerCase().includes("phone");
  if (isPhoneField && !fieldId.toLowerCase().includes("country-code")) {
    const countryCodeCombobox = findPhoneCountryCodeCombobox(input);
    if (countryCodeCombobox) {
      const resolvedCountrySource = resolvePhoneCountrySource(value, phoneCountrySource, fallbackCountry);
      value = resolveEightfoldPhoneValue(value, phoneCountrySource, fallbackCountry);
      if (resolvedCountrySource) try {
        await fillCountryCodeCombobox(countryCodeCombobox, resolvedCountrySource);
      } catch {}
    }
  }
  input.focus();
  input.dispatchEvent(new FocusEvent("focusin", {
    bubbles: true
  }));
  await delay(100);
  const nativeValueSetter = Object.getOwnPropertyDescriptor(input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype, "value")?.set;
  if (nativeValueSetter) nativeValueSetter.call(input, "");else input.value = "";
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  await delay(50);
  if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keypress", {
    bubbles: true
  }));
  await delay(100);
  input.dispatchEvent(new FocusEvent("focusout", {
    bubbles: true
  }));
  await delay(100);
  input.blur();
  await delay(100);
  const currentValue = input.value;
  if (currentValue !== value) {
    if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(50);
    if (input.value !== value) {
      await fillDefaultInputField(input, value);
      await delay(50);
    }
  }
  const describedById = input.getAttribute("aria-describedby");
  const errorText = describedById ? (document.getElementById(describedById)?.textContent || "").trim().toLowerCase() : "";
  const isInvalid = input.getAttribute("aria-invalid") === "true";
  const hasRequiredError = errorText.includes("cannot be left blank") || errorText.includes("cannot be blank") || errorText.includes("required");
  if (String(value).trim() !== "" && isInvalid && hasRequiredError) {
    input.dispatchEvent(new Event("input", {
      bubbles: true,
      composed: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true,
      composed: true
    }));
    await delay(80);
    input.blur();
    await delay(80);
    const pageBody = document.body || document.documentElement;
    if (pageBody) {
      pageBody.dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true
      }));
      pageBody.dispatchEvent(new MouseEvent("mouseup", {
        bubbles: true
      }));
      pageBody.dispatchEvent(new MouseEvent("click", {
        bubbles: true
      }));
      await delay(100);
    }
  }
  if (input.isConnected === false || input.value !== value) throw new FillError(`(Text) Value did not commit for label: "${label}"`);
}
export function getEightfoldComboboxToggle(input) {
  return input.parentElement?.querySelector('button[role="presentation"], button[aria-hidden="true"]') || null;
}
export function clickEightfoldComboboxToggle(toggleButton) {
  if (typeof MouseEvent !== "undefined") {
    toggleButton.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      composed: true
    }));
    toggleButton.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      composed: true
    }));
  }
  toggleButton.click();
}
export async function fillSelectField(rule, answers, autofillCountry?) {
  const label = rule.label;
  const isCountryField = isEightfoldCountryLabel(label);
  const countryCandidates = isCountryField ? getCountryNameCandidates(autofillCountry) : [];
  if (isCountryField && countryCandidates.length === 0 || (isCountryField && (answers = [countryCandidates[0]]), !isCountryField && (!answers || answers.length === 0))) return;
  const targetValue = answers.find(answer => answer?.trim()) || "";
  const input = rule.$input;
  if (!input) throw new FillError(`(Select) Could not find field for label: "${label}"`);
  if (isCountryField && input instanceof HTMLInputElement) {
    const committed = await fillCountryControl(input, countryCandidates);
    if (!committed) throw new FillError(`(Select) Option not found: "${targetValue}" for label: "${label}"`);
    return;
  }
  if (isCountryField && input instanceof HTMLSelectElement) {
    const matchedSelectOption = getOrderedNodesSafe(".//option", input).find(option => countryCandidates.some(candidate => isCountryValueMatch(option.textContent || "", candidate) || isCountryValueMatch(option.value || "", candidate)));
    if (!matchedSelectOption) throw new FillError(`(Select) Option not found: "${targetValue}" for label: "${label}"`);
    input.value = matchedSelectOption.value;
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(100);
    input.blur();
    await delay(100);
    return;
  }
  if (input instanceof HTMLInputElement && input.getAttribute("role") === "combobox") {
    const ariaHasPopup = (input.getAttribute("aria-haspopup") || "").toLowerCase();
    const placeholder = (input.getAttribute("placeholder") || "").toLowerCase();
    const isDatePicker = ariaHasPopup === "dialog" || input.type === "date" || placeholder.includes("date");
    if (isDatePicker) {
      await fillInputTextField(input, targetValue, label);
      await pressEnterToCommit(input);
      return;
    }
    const currentValue = input.value || "";
    const originalValue = currentValue;
    const alreadySelected = isCountryField ? matchesAnyCountryCandidate(currentValue, countryCandidates) : isSameNormalizedLabel(currentValue, targetValue);
    if (alreadySelected) return;
    input.focus();
    await delay(100);
    const toggleButton = getEightfoldComboboxToggle(input);
    if (toggleButton && input.getAttribute("aria-expanded") !== "true" && !findOptionsListbox(input)) {
      clickEightfoldComboboxToggle(toggleButton);
      await delay(300);
    }
    const openListbox = findOptionsListbox(input);
    if (openListbox) {
      const initialOptions = getOrderedNodesSafe('.//*[@role="option"]', openListbox);
      const initialMatch = findOptionByLabel(initialOptions, targetValue);
      if (initialMatch) {
        await clickOptionAndVerifyCommit(input, initialMatch, targetValue, label, originalValue);
        return;
      }
    }
    input.value = "";
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(400);
    input.value = targetValue;
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(600);
    const listboxId = input.getAttribute("aria-controls");
    let dropdownListbox = null;
    if (listboxId) dropdownListbox = document.getElementById(listboxId);
    if (!(dropdownListbox || listboxId)) dropdownListbox = document.querySelector('[role="listbox"]');
    if (!(dropdownListbox || !toggleButton)) {
      clickEightfoldComboboxToggle(toggleButton);
      await delay(300);
      if (listboxId) dropdownListbox = document.getElementById(listboxId);
      if (!(dropdownListbox || listboxId)) dropdownListbox = document.querySelector('[role="listbox"]');
    }
    if (!dropdownListbox && isCountryField) dropdownListbox = await waitForOptionsListbox(input, 15, 200);
    if (!dropdownListbox && isCountryField) {
      for (const fallbackCountry of countryCandidates.slice(1)) {
        input.value = "";
        input.dispatchEvent(new Event("input", {
          bubbles: true
        }));
        input.dispatchEvent(new Event("change", {
          bubbles: true
        }));
        await delay(400);
        input.value = fallbackCountry;
        input.dispatchEvent(new Event("input", {
          bubbles: true
        }));
        input.dispatchEvent(new Event("change", {
          bubbles: true
        }));
        await delay(600);
        if (dropdownListbox = await waitForOptionsListbox(input, 15, 200)) break;
      }
    }
    if (!dropdownListbox) {
      restoreInputValue(input, originalValue);
      input.blur();
      throw new FillError(`(Select) Dropdown menu did not appear for label: "${label}"`);
    }
    await delay(200);
    const options = getOrderedNodesSafe('.//button[@role="option"]', dropdownListbox);
    if (options.length === 0) {
      if (isCountryField) {
        await delay(1000);
        const retriedOptions = getOrderedNodesSafe('.//button[@role="option"]', dropdownListbox);
        if (retriedOptions.length === 0) {
          restoreInputValue(input, originalValue);
          input.blur();
          throw new FillError(`(Select) No options found in dropdown for label: "${label}"`);
        }
        const retriedMatch = findOptionByLabel(retriedOptions, targetValue);
        if (retriedMatch) {
          retriedMatch.click();
          await delay(200);
        } else {
          restoreInputValue(input, originalValue);
          throw new FillError(`(Select) Exact option not found: "${targetValue}" for label: "${label}"`);
        }
        input.blur();
        await delay(100);
        return;
      }
      restoreInputValue(input, originalValue);
      input.blur();
      throw new FillError(`(Select) No options found in dropdown for label: "${label}"`);
    }
    const matchedOption = findOptionByLabel(options, targetValue);
    if (!matchedOption) {
      console.warn("[Eightfold][Select] exact option was not found", {
        label,
        optionCount: options.length
      });
      restoreInputValue(input, originalValue);
      input.blur();
      await delay(100);
      throw new FillError(`(Select) Option not found: "${targetValue}" for label: "${label}"`);
    }
    await clickOptionAndVerifyCommit(input, matchedOption, targetValue, label, originalValue);
    return;
  }
  if (input instanceof HTMLSelectElement) {
    input.focus();
    await delay(100);
    const nativeOption = getOrderedNodesSafe(".//option", input).find(option => option.textContent.trim().toLowerCase() === targetValue.toLowerCase() || option.value.toLowerCase() === targetValue.toLowerCase());
    if (nativeOption) {
      input.value = nativeOption.value;
      input.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      input.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(100);
      input.blur();
      await delay(100);
    } else throw new FillError(`(Select) Option not found: "${targetValue}" for label: "${label}"`);
  }
}
export async function fillCheckboxField(rule, answers) {
  if (!answers || answers.length === 0) return false;
  let anyChecked = false;
  for (const answer of answers) {
    const checkboxes = Array.from(rule.$checkboxs || []);
    const matchedCheckboxes = checkboxes.filter(checkbox => isCheckboxMatch(checkbox, answer));
    const targetCheckboxes = matchedCheckboxes.length > 0 ? matchedCheckboxes : checkboxes.length === 1 && isAffirmativeAnswer(answer) ? checkboxes : [];
    if (targetCheckboxes.length > 0) {
      for (const targetCheckbox of targetCheckboxes) {
        await ensureCheckboxChecked(targetCheckbox);
        anyChecked = isCheckboxChecked(targetCheckbox) || anyChecked;
      }
      continue;
    }
    let checkboxInput = null;
    const checkboxXPath = `.//input[@type='checkbox'][
      @value=${escapeXPath(answer)} or
      following-sibling::*[normalize-space()=${escapeXPath(answer)}] or
      parent::label[normalize-space()=${escapeXPath(answer)}]
    ]`;
    if ((checkboxInput = getFirstOrderedNodeSafe(checkboxXPath)) && !checkboxInput.checked) {
      checkboxInput.focus();
      await delay(50);
      checkboxInput.click();
      await delay(100);
      checkboxInput.blur();
      await delay(50);
    }
    anyChecked = !!checkboxInput?.checked || anyChecked;
  }
  return anyChecked;
}
function normalizeChoiceText(text) {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}
function isCheckboxMatch(checkbox, answer) {
  const normalizedAnswer = normalizeChoiceText(answer);
  if (!normalizedAnswer) return false;
  const inputElement = checkbox;
  const candidateTexts = [checkbox.getAttribute("aria-label") || "", checkbox.getAttribute("value") || "", inputElement.value || "", checkbox.textContent || ""];
  return candidateTexts.some(text => {
    const normalizedText = normalizeChoiceText(text);
    return normalizedText === normalizedAnswer || !!normalizedText && isExactChoiceMatch(normalizedText, normalizedAnswer);
  });
}
function isAffirmativeAnswer(answer) {
  const normalizedAnswer = normalizeChoiceText(answer);
  return !!normalizedAnswer && !["no", "false", "disagree", "decline", "0"].includes(normalizedAnswer);
}
function isCheckboxChecked(checkbox) {
  if (checkbox instanceof HTMLInputElement && checkbox.type === "checkbox") return checkbox.checked;
  const inputElement = checkbox;
  const className = checkbox.getAttribute("class") || "";
  return inputElement.checked || checkbox.getAttribute("aria-checked") === "true" || className.split(/\s+/).includes("fa-check") || className.split(/\s+/).includes("checked");
}
async function ensureCheckboxChecked(checkbox) {
  if (!isCheckboxChecked(checkbox)) {
    checkbox.focus();
    await delay(50);
    checkbox.click();
    await delay(100);
    checkbox.blur();
    await delay(50);
  }
}
export async function fillRadioGroupFiled(rule, answers) {
  const label = rule.label;
  const answer = answers?.[0];
  if (!answer) return;
  let radioInput = null;
  if (rule.$radioParent) {
    const radios = getOrderedNodesSafe('.//input[@type="radio"]', rule.$radioParent);
    radioInput = findExactChoice(radios, answer, radio => {
      const labelElement = getFirstOrderedNodeSafe(`//label[@for="${radio.id}"]`);
      const labelText = labelElement?.textContent?.trim() || radio.value || "";
      return labelText;
    }, radio => radio.value) || null;
  }
  if (!radioInput && !rule.$radioParent) {
    const radioXPath = `.//input[@type='radio'][
      @value=${escapeXPath(answer)} or
      following-sibling::*[normalize-space()=${escapeXPath(answer)}] or
      parent::label[normalize-space()=${escapeXPath(answer)}]
    ]`;
    radioInput = getFirstOrderedNodeSafe(radioXPath);
  }
  if (!radioInput) throw new FillError(`(Radio) No option "${answer}" found for label: "${label}"`);
  const isRadioUnavailable = () => radioInput.isConnected === false || radioInput.disabled || radioInput.matches(":disabled") || !!radioInput.closest('[inert], [aria-disabled="true"]');
  if (isRadioUnavailable()) throw new FillError(`(Radio) Option unavailable for label: "${label}"`);
  const radioIdentity = {
    name: radioInput.name,
    value: radioInput.value,
    form: radioInput.form
  };
  if (!radioInput.checked) {
    radioInput.focus();
    await delay(50);
    if (isRadioUnavailable()) throw new FillError(`(Radio) Option unavailable for label: "${label}"`);
    radioInput.click();
    await delay(100);
    radioInput.blur();
    await delay(50);
  }
  if (isRadioUnavailable() || !radioInput.checked || radioInput.name !== radioIdentity.name || radioInput.value !== radioIdentity.value || radioInput.form !== radioIdentity.form) throw new FillError(`(Radio) Option did not commit for label: "${label}"`);
}
export async function agreeDataPrivacyAgreement(button) {
  if (!button) throw Error("(Data Privacy Agreement) Button not found");
  const isDisabled = button.disabled;
  if (isDisabled) throw Error("(Data Privacy Agreement) Button is disabled");
  button.click();
}
