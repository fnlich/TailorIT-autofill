import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { FillError } from "../../fill/shared/filler";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { checkpoint } from "../../fill/methods/cancellation";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { normalizeSmartRecruitersDate } from "./answer";
import { isSmartRecruitersTextCommitted } from "./text-input";
import { readSmartRecruitersCommittedMultiSelect } from "./multiselect";
import { isSmartRecruitersSectionRequired, SMARTRECRUITERS_PHONE_COUNTRY_CODE_LABEL } from "./rules";
import { getSmartRecruitersCityInputSequence, getSmartRecruitersCityBootstrapQuery, findSmartRecruitersCityRequestUrl, buildSmartRecruitersCityFallbackRequestUrl, findExactSmartRecruitersCityOption, isSmartRecruitersCityCommitted } from "./location-operation";
import { isSmartRecruitersInstitutionOptionAvailable, isSmartRecruitersInstitutionModelEmpty, isSmartRecruitersInstitutionCommitted, getSmartRecruitersInstitutionSearchSequence, findExactSmartRecruitersInstitutionOption } from "./education-operation";
import { TRACKED_EVENT_TYPES } from "../../constants/sites/smartrecruiters";
const getSectionTags = isExperience => ({
  sectionTag: isExperience ? "oc-experience" : "oc-education",
  containerTag: isExperience ? "oc-experience-entry" : "oc-education-entry"
});
const getResumeUploadOwner = () => {
  const resumeUploads = document.querySelectorAll("oc-resume-upload");
  return resumeUploads.length === 1 ? resumeUploads[0] : null;
};
const findResumeFileInput = owner => {
  const fileInputs = new Set();
  const collectFileInputs = root => {
    for (const element of Array.from(root.querySelectorAll("*"))) {
      if (element.matches('input[type="file"]')) fileInputs.add(element);
      if (element.shadowRoot) collectFileInputs(element.shadowRoot);
    }
  };
  collectFileInputs(owner);
  if (owner.shadowRoot) collectFileInputs(owner.shadowRoot);
  if (fileInputs.size !== 1) return null;
  const [fileInput] = fileInputs;
  return !fileInput.isConnected || fileInput.disabled || fileInput.matches(":disabled") || fileInput.getAttribute("aria-disabled") === "true" ? null : fileInput;
};
const clickSmartRecruitersOption = async option => {
  const dropdownItem = option.shadowRoot?.querySelector("spl-dropdown-item");
  const clickTarget = dropdownItem?.shadowRoot?.querySelector(".c-spl-dropdown-item") || dropdownItem || option;
  if (clickTarget instanceof HTMLElement && clickTarget.isConnected && !clickTarget.matches(":disabled") && !option.hasAttribute("disabled") && option.getAttribute("aria-disabled") !== "true") clickTarget.click();
};
const clickInstitutionOption = option => {
  if (!isSmartRecruitersInstitutionOptionAvailable(option)) return;
  const dropdownItem = option.shadowRoot?.querySelector("spl-dropdown-item");
  const dropdownItemInner = dropdownItem?.shadowRoot?.querySelector(".c-spl-dropdown-item");
  const clickTarget = dropdownItemInner || dropdownItem || option;
  if (isSmartRecruitersInstitutionOptionAvailable(clickTarget)) clickTarget.click();
};
const normalizeText = value => String(value || "").replace(/\s+/g, " ").trim().toLowerCase();
const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const containsWholePhrase = (text, phrase) => {
  const normalizedText = normalizeText(text);
  const normalizedPhrase = normalizeText(phrase);
  if (!normalizedText || !normalizedPhrase) return false;
  const phrasePattern = RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizedPhrase)}($|[^a-z0-9])`, "i");
  return phrasePattern.test(normalizedText);
};
const findMatchingOption = (options, answer) => {
  const normalizedAnswer = normalizeText(answer);
  if (!normalizedAnswer) return null;
  const optionEntries = options.map(option => ({
    option,
    text: option.textContent?.trim() || "",
    normalizedText: normalizeText(option.textContent?.trim() || "")
  }));
  const enabledEntries = optionEntries.filter(({
    option
  }) => !option.hasAttribute("disabled") && option.getAttribute("aria-disabled") !== "true");
  const exactMatches = enabledEntries.filter(({
    normalizedText
  }) => normalizedText === normalizedAnswer);
  if (exactMatches.length) return exactMatches.length === 1 ? exactMatches[0].option : null;
  const phraseMatches = enabledEntries.filter(({
    text
  }) => containsWholePhrase(text, answer));
  return phraseMatches.length === 1 ? phraseMatches[0].option : null;
};
const matchesOrContains = (element, selector) => element.matches(selector) || element.querySelector(selector) !== null;
const isBusy = element => matchesOrContains(element, '[aria-busy="true"]');
export function getSmartRecruitersResumeSlot() {
  const owner = getResumeUploadOwner();
  return owner ? {
    owner,
    required: isSmartRecruitersSectionRequired(owner)
  } : null;
}
export async function uploadResume(resume, {
  owner,
  required
}) {
  if (getResumeUploadOwner() !== owner) return "unconfirmed";
  const fileInput = findResumeFileInput(owner);
  if (!fileInput || isBusy(owner)) return "unconfirmed";
  const initialFiles = Array.from(fileInput.files ?? []);
  const initialName = fileInput.name;
  const initialForm = fileInput.form;
  let hasUserInteraction = false;
  const handleTrustedEvent = event => {
    if (event.isTrusted) hasUserInteraction = true;
  };
  owner.addEventListener("click", handleTrustedEvent, true);
  owner.addEventListener("change", handleTrustedEvent, true);
  try {
    let dataTransfer;
    try {
      dataTransfer = await fetchPdfAsBlob(resume);
    } catch {
      checkpoint();
      return "rejected";
    }
    checkpoint();
    const [resumeFile, extraFile] = Array.from(dataTransfer.files);
    if (!resumeFile?.size || extraFile) return "rejected";
    const currentFiles = Array.from(fileInput.files ?? []);
    if (hasUserInteraction || getResumeUploadOwner() !== owner || findResumeFileInput(owner) !== fileInput || fileInput.name !== initialName || fileInput.form !== initialForm || isBusy(owner) || currentFiles.length !== initialFiles.length || currentFiles.some((file, index) => file !== initialFiles[index])) return "unconfirmed";
    const uploadResult = await uploadFiles(fileInput, dataTransfer, () => {}, () => {}, "Resume/CV", required);
    if (uploadResult.status === "assigned" && (hasUserInteraction || getResumeUploadOwner() !== owner || matchesOrContains(owner, '[aria-invalid="true"]'))) return "unconfirmed";
    return uploadResult.status;
  } finally {
    owner.removeEventListener("click", handleTrustedEvent, true);
    owner.removeEventListener("change", handleTrustedEvent, true);
  }
}
const simulateTyping = async (input, text) => {
  const eventInit = {
    bubbles: true,
    cancelable: true,
    composed: true
  };
  input.focus();
  input.dispatchEvent(new FocusEvent("focusin", eventInit));
  setNativeInputValue(input, "");
  input.dispatchEvent(new InputEvent("input", {
    ...eventInit,
    data: null,
    inputType: "deleteContentBackward"
  }));
  await delay(50);
  if (text) for (const partialText of getSmartRecruitersCityInputSequence(text)) {
    const lastCharacter = Array.from(partialText).at(-1) || "";
    input.dispatchEvent(new KeyboardEvent("keydown", {
      ...eventInit,
      key: lastCharacter
    }));
    input.dispatchEvent(new InputEvent("beforeinput", {
      ...eventInit,
      data: lastCharacter,
      inputType: "insertText"
    }));
    setNativeInputValue(input, partialText);
    input.dispatchEvent(new InputEvent("input", {
      ...eventInit,
      data: lastCharacter,
      inputType: "insertText"
    }));
    input.dispatchEvent(new KeyboardEvent("keyup", {
      ...eventInit,
      key: lastCharacter
    }));
    await delay(20);
  }
};
export const clearSmartRecruitersCityField = async input => {
  await simulateTyping(input, "");
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
  input.blur();
};
export const clearSmartRecruitersInstitutionField = async input => {
  await simulateTyping(input, "");
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
  input.blur();
};
export const captureSmartRecruitersCityRequest = async (input, locationValue, maxAttempts = 30) => {
  const bootstrapQuery = getSmartRecruitersCityBootstrapQuery(locationValue);
  if (!bootstrapQuery) return "";
  const performanceApi = input.ownerDocument.defaultView?.performance ?? performance;
  const startTime = performanceApi.now();
  await simulateTyping(input, bootstrapQuery);
  let requestUrl = "";
  let resourceEntries = [];
  for (let attempt = 0; attempt < maxAttempts && !requestUrl; attempt += 1) {
    await delay(100);
    resourceEntries = performanceApi.getEntriesByType("resource");
    requestUrl = findSmartRecruitersCityRequestUrl(resourceEntries, bootstrapQuery, startTime);
  }
  const captureSource = requestUrl ? "resource-timing" : "validated-fallback";
  if (!requestUrl) requestUrl = buildSmartRecruitersCityFallbackRequestUrl({
    pageUrl: input.ownerDocument.location.href,
    query: bootstrapQuery,
    language: input.ownerDocument.documentElement.lang
  });
  console.info("[SmartRecruiters][City] autocomplete-capture", {
    captured: !!requestUrl,
    captureSource,
    probeLength: bootstrapQuery.length,
    resourceCount: resourceEntries.length
  });
  await clearSmartRecruitersCityField(input);
  return requestUrl;
};
const findControlledListbox = input => {
  const listboxId = input.getAttribute("aria-controls");
  if (!listboxId) return null;
  let currentNode = input;
  const visitedNodes = new Set();
  while (currentNode && !visitedNodes.has(currentNode)) {
    visitedNodes.add(currentNode);
    const rootNode = currentNode.getRootNode();
    const listbox = rootNode.querySelector?.(`[id="${listboxId}"]`);
    if (listbox instanceof HTMLElement) return listbox;
    currentNode = currentNode.parentElement || rootNode.host || null;
  }
  return null;
};
const findAutocompleteHost = input => {
  let currentNode = input;
  const visitedNodes = new Set();
  while (currentNode && !visitedNodes.has(currentNode)) {
    visitedNodes.add(currentNode);
    if (currentNode.tagName?.toLowerCase() === "spl-autocomplete") return currentNode;
    const rootNode = currentNode.getRootNode();
    currentNode = currentNode.parentElement || rootNode.host || null;
  }
  return null;
};
const getAutocompleteValue = autocomplete => autocomplete.value ?? autocomplete.getAttribute("value");
const normalizeWhitespace = value => String(value ?? "").replace(/\s+/g, " ").trim();
export function getSmartRecruitersInstitutionCandidate(option, index) {
  if (!isSmartRecruitersInstitutionOptionAvailable(option)) return null;
  const optionValue = option.getAttribute("value")?.trim() || "";
  if (!optionValue || optionValue === "#spl-custom-option") return null;
  const optionText = normalizeWhitespace(option.querySelector?.("spl-typography-body")?.textContent) || normalizeWhitespace(option.shadowRoot?.querySelector?.("spl-truncate")?.textContent) || normalizeWhitespace(option.getAttribute("label")) || optionValue;
  return optionText ? {
    candidate_key: `smartrecruiters-institution-${index + 1}`,
    value: optionValue,
    text: optionText
  } : null;
}
const getSelectOptions = listbox => Array.from(listbox?.querySelectorAll?.("spl-select-option") || []);
const readInstitutionCandidates = listbox => {
  const candidates = getSelectOptions(listbox).map((option, index) => getSmartRecruitersInstitutionCandidate(option, index)).filter(candidate => !!candidate);
  return {
    candidates,
    signature: JSON.stringify(candidates.map(candidate => [candidate.value, candidate.text]))
  };
};
export async function captureSmartRecruitersInstitutionQuery(input, query) {
  const trimmedQuery = query.trim();
  const autocomplete = findAutocompleteHost(input);
  if (!trimmedQuery || !autocomplete) return {
    status: "failed",
    candidates: []
  };
  let hasLoaded = false;
  const handleLoaded = event => {
    const detail = event.detail;
    if (event.target === autocomplete && detail?.queryLength === trimmedQuery.length && detail?.nextPage !== true && input.value === trimmedQuery) hasLoaded = true;
  };
  autocomplete.addEventListener("spl-loaded", handleLoaded);
  try {
    await simulateTyping(input, trimmedQuery);
    let previousSignature = "";
    let stableCount = 0;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      await delay(100);
      const listbox = findControlledListbox(input);
      if (!hasLoaded || !listbox || input.value !== trimmedQuery || autocomplete.isLoading === true) {
        stableCount = 0;
        continue;
      }
      const snapshot = readInstitutionCandidates(listbox);
      stableCount = snapshot.signature === previousSignature ? stableCount + 1 : 1;
      previousSignature = snapshot.signature;
      if (!(stableCount < 2)) return {
        status: snapshot.candidates.length > 0 ? "ready" : "no-results",
        candidates: snapshot.candidates.slice(0, 25),
        searchInput: trimmedQuery
      };
    }
    return {
      status: "failed",
      candidates: []
    };
  } finally {
    autocomplete.removeEventListener("spl-loaded", handleLoaded);
  }
}
export async function fillSmartRecruitersInstitutionCustomValue(input, customValue) {
  const trimmedValue = customValue.trim();
  const autocomplete = findAutocompleteHost(input);
  const listbox = findControlledListbox(input);
  const customOptions = getSelectOptions(listbox).filter(option => option.getAttribute("value") === "#spl-custom-option" && isSmartRecruitersInstitutionOptionAvailable(option) && normalizeWhitespace(option.textContent) === normalizeWhitespace(trimmedValue));
  if (!trimmedValue || !autocomplete || input.value !== trimmedValue || input.readOnly || !isSmartRecruitersInstitutionOptionAvailable(input) || autocomplete.isLoading === true || readInstitutionCandidates(listbox).candidates.length !== 0 || customOptions.length !== 1 || !isSmartRecruitersInstitutionModelEmpty(getAutocompleteValue(autocomplete))) {
    await clearSmartRecruitersInstitutionField(input);
    return false;
  }
  clickInstitutionOption(customOptions[0]);
  for (let attempt = 0; attempt < 10; attempt += 1) {
    await delay(100);
    const isCommitted = () => isSmartRecruitersInstitutionCommitted({
      inputValue: input.value,
      resolvedValue: trimmedValue,
      expanded: input.getAttribute("aria-expanded"),
      autocompleteValue: getAutocompleteValue(autocomplete)
    }) && getAutocompleteValue(autocomplete) === trimmedValue;
    if (isCommitted()) {
      input.blur();
      await delay(50);
      if (isCommitted()) return true;
      break;
    }
  }
  await clearSmartRecruitersInstitutionField(input);
  return false;
}
export async function fillSmartRecruitersInstitutionOriginalValue(input, originalValue) {
  const trimmedValue = originalValue.trim();
  const captureResult = await captureSmartRecruitersInstitutionQuery(input, trimmedValue);
  return captureResult.status === "ready" && captureResult.candidates.length > 0 ? fillSmartRecruitersInstitutionCandidate(input, captureResult.candidates[0], trimmedValue) : captureResult.status === "no-results" && captureResult.candidates.length === 0 ? fillSmartRecruitersInstitutionCustomValue(input, trimmedValue) : (await clearSmartRecruitersInstitutionField(input), false);
}
export async function captureSmartRecruitersInstitutionCandidates(input, institutionName) {
  const searchSequence = getSmartRecruitersInstitutionSearchSequence(institutionName);
  if (searchSequence.length === 0) return {
    status: "no-results",
    candidates: []
  };
  let lastResult = {
    status: "no-results",
    candidates: []
  };
  for (const [attemptIndex, searchInput] of searchSequence.entries()) {
    if ((lastResult = await captureSmartRecruitersInstitutionQuery(input, searchInput)).status === "ready") return {
      ...lastResult,
      searchInput
    };
    if (lastResult.status === "failed") return lastResult;
    if (attemptIndex < searchSequence.length - 1) console.info("[SmartRecruiters][Institution] retrying shorter query", {
      attempt: attemptIndex + 2,
      totalAttempts: searchSequence.length,
      reason: "empty-results"
    });
  }
  return {
    ...lastResult,
    searchInput: searchSequence.at(-1)
  };
}
export async function fillSmartRecruitersInstitutionCandidate(input, candidate, searchText) {
  const candidateValue = candidate.value.trim();
  const searchQuery = (searchText || candidate.text).trim();
  if (!candidateValue || !searchQuery) {
    await clearSmartRecruitersInstitutionField(input);
    return false;
  }
  const autocomplete = findAutocompleteHost(input);
  if (!autocomplete) {
    await clearSmartRecruitersInstitutionField(input);
    return false;
  }
  if (isSmartRecruitersInstitutionCommitted({
    inputValue: input.value,
    resolvedValue: candidateValue,
    expanded: input.getAttribute("aria-expanded"),
    autocompleteValue: getAutocompleteValue(autocomplete)
  })) return true;
  await clearSmartRecruitersInstitutionField(input);
  for (let clearAttempt = 0; clearAttempt < 10 && (await delay(100), !isSmartRecruitersInstitutionModelEmpty(getAutocompleteValue(autocomplete))); clearAttempt += 1) if (clearAttempt === 9) return false;
  await simulateTyping(input, searchQuery);
  let matchedOption = null;
  for (let searchAttempt = 0; searchAttempt < 30 && !matchedOption; searchAttempt += 1) {
    await delay(100);
    const options = getSelectOptions(findControlledListbox(input));
    matchedOption = findExactSmartRecruitersInstitutionOption(options, candidateValue);
  }
  if (!matchedOption) {
    await clearSmartRecruitersInstitutionField(input);
    return false;
  }
  clickInstitutionOption(matchedOption);
  for (let commitAttempt = 0; commitAttempt < 10; commitAttempt += 1) {
    await delay(100);
    if (isSmartRecruitersInstitutionCommitted({
      inputValue: input.value,
      resolvedValue: candidateValue,
      expanded: input.getAttribute("aria-expanded"),
      autocompleteValue: getAutocompleteValue(autocomplete)
    })) {
      input.blur();
      return true;
    }
  }
  await clearSmartRecruitersInstitutionField(input);
  return false;
}
export const fillResolvedSmartRecruitersCityField = async (input, cityValue) => {
  await simulateTyping(input, cityValue);
  let matchedOption = null;
  for (let searchAttempt = 0; searchAttempt < 30 && !matchedOption; searchAttempt += 1) {
    await delay(100);
    const options = Array.from(findControlledListbox(input)?.querySelectorAll("spl-select-option") || []);
    matchedOption = findExactSmartRecruitersCityOption(options, cityValue);
  }
  if (!matchedOption) {
    await clearSmartRecruitersCityField(input);
    return false;
  }
  await clickSmartRecruitersOption(matchedOption);
  for (let commitAttempt = 0; commitAttempt < 10; commitAttempt += 1) {
    await delay(100);
    const autocomplete = findAutocompleteHost(input);
    if (isSmartRecruitersCityCommitted({
      inputValue: input.value,
      resolvedValue: cityValue,
      expanded: input.getAttribute("aria-expanded"),
      autocompleteValue: autocomplete?.value ?? autocomplete?.getAttribute("value")
    })) {
      input.blur();
      return true;
    }
  }
  await clearSmartRecruitersCityField(input);
  return false;
};
export const fillResolvedSmartRecruitersInstitutionField = async (input, institutionValue) => {
  if (!institutionValue.trim()) {
    await clearSmartRecruitersInstitutionField(input);
    return false;
  }
  const autocomplete = findAutocompleteHost(input);
  await clearSmartRecruitersInstitutionField(input);
  if (!autocomplete) {
    await clearSmartRecruitersInstitutionField(input);
    return false;
  }
  let isModelEmpty = false;
  for (let clearAttempt = 0; clearAttempt < 10 && !isModelEmpty; clearAttempt += 1) {
    await delay(100);
    isModelEmpty = isSmartRecruitersInstitutionModelEmpty(getAutocompleteValue(autocomplete));
  }
  if (!isModelEmpty) {
    await clearSmartRecruitersInstitutionField(input);
    return false;
  }
  await simulateTyping(input, institutionValue);
  let matchedOption = null;
  for (let searchAttempt = 0; searchAttempt < 30 && !matchedOption; searchAttempt += 1) {
    await delay(100);
    const options = Array.from(findControlledListbox(input)?.querySelectorAll("spl-select-option") || []);
    matchedOption = findExactSmartRecruitersInstitutionOption(options, institutionValue);
  }
  if (!matchedOption || !isSmartRecruitersInstitutionModelEmpty(getAutocompleteValue(autocomplete))) {
    await clearSmartRecruitersInstitutionField(input);
    return false;
  }
  clickInstitutionOption(matchedOption);
  for (let commitAttempt = 0; commitAttempt < 10; commitAttempt += 1) {
    await delay(100);
    if (isSmartRecruitersInstitutionCommitted({
      inputValue: input.value,
      resolvedValue: institutionValue,
      expanded: input.getAttribute("aria-expanded"),
      autocompleteValue: getAutocompleteValue(autocomplete)
    })) {
      input.blur();
      return true;
    }
  }
  await clearSmartRecruitersInstitutionField(input);
  return false;
};
export const fillInputTextField = async (input, value) => {
  if (isSmartRecruitersDateInput(input)) return fillSmartRecruitersDateField(input, value);
  const eventInit = {
    bubbles: true,
    composed: true
  };
  const rootNode = input.getRootNode();
  const shadowHost = rootNode.host;
  if (/^(text|email|url|search|password|textarea)$/.test(input.type) && !shadowHost?.closest('div[slot*="trigger"]') && !findAutocompleteHost(input) && !input.matches('[role="combobox"], [aria-autocomplete="list"], [aria-autocomplete="both"]')) {
    const {
      name: initialName,
      form: initialForm,
      type: initialType
    } = input;
    const isStillWritable = () => input.isConnected && !input.readOnly && !input.matches(":disabled") && input.getRootNode() === rootNode && input.name === initialName && input.form === initialForm && input.type === initialType;
    checkpoint();
    return !!isStillWritable() && (input.focus(), !!isStillWritable() && (input.value = value, input.dispatchEvent(new Event("input", eventInit)), !!isStillWritable() && (input.dispatchEvent(new Event("change", eventInit)), !!isStillWritable() && (input.blur(), isStillWritable() && input.validity.valid && input.getAttribute("aria-invalid") !== "true" && shadowHost?.getAttribute("aria-invalid") !== "true" && isSmartRecruitersTextCommitted(input, value)))));
  }
  input.focus();
  input.dispatchEvent(new FocusEvent("focusin", {
    bubbles: true
  }));
  await delay(100);
  input.value = "";
  input.dispatchEvent(new Event("input", eventInit));
  input.dispatchEvent(new Event("change", eventInit));
  await delay(100);
  input.click();
  input.value = value;
  input.dispatchEvent(new Event("input", eventInit));
  const lastCharacter = value.charAt(value.length - 1) || " ";
  input.dispatchEvent(new KeyboardEvent("keydown", {
    ...eventInit,
    key: lastCharacter
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    ...eventInit,
    key: lastCharacter
  }));
  await delay(500);
  let dropdownPanel = null;
  const triggerHost = input.getRootNode()?.host;
  if (triggerHost?.closest('div[slot*="trigger"]')) dropdownPanel = await getTargetOrTimeout(() => triggerHost.closest('div[slot*="trigger"]')?.nextElementSibling, () => false, 30);
  if (dropdownPanel) {
    let dropdownItem = null;
    if (dropdownItem = await getTargetOrTimeout(() => dropdownPanel?.querySelector("spl-select-option:not([value='goToManualLocationMode'])")?.shadowRoot?.querySelector("spl-dropdown-item")?.shadowRoot?.querySelector("div[class*='c-spl-dropdown-item']"), () => false, 30)) {
      dropdownItem.dispatchEvent(new MouseEvent("mouseenter", eventInit));
      dropdownItem.dispatchEvent(new MouseEvent("mousedown", eventInit));
      dropdownItem.click();
      dropdownItem.dispatchEvent(new MouseEvent("mouseup", eventInit));
      dropdownItem.blur();
    }
  }
  input.dispatchEvent(new Event("change", eventInit));
  input.blur();
  await delay(100);
  const autocomplete = findAutocompleteHost(input);
  if (autocomplete) {
    const autocompleteValue = getAutocompleteValue(autocomplete);
    return !!input.value.trim() && autocompleteValue != null && autocompleteValue !== "" && input.getAttribute("aria-expanded") !== "true";
  }
  return isSmartRecruitersTextCommitted(input, value);
};
export function isSmartRecruitersDateInput(input) {
  if (!(input instanceof HTMLInputElement)) return false;
  const ariaLabel = input.getAttribute("aria-label") || "";
  const placeholder = input.getAttribute("placeholder") || "";
  const host = (input.getRootNode() as ShadowRoot)?.host;
  return (ariaLabel === "From" || ariaLabel === "To") && placeholder === "Pick a date" && host?.tagName?.toLowerCase() === "spl-date-picker";
}
export const fillSmartRecruitersDateField = async (input, value) => {
  const isWritable = () => input.isConnected && !input.matches(":disabled");
  if (!isWritable()) return false;
  const normalizedDate = normalizeSmartRecruitersDate(value);
  if (!normalizedDate || !parseIsoDate(normalizedDate)) return false;
  if (await selectSmartRecruitersMonthYearDate(input, normalizedDate)) return isWritable();
  if (!isWritable()) return false;
  const eventInit = {
    bubbles: true,
    composed: true
  };
  input.focus();
  input.dispatchEvent(new FocusEvent("focusin", eventInit));
  await delay(50);
  return !!isWritable() && (setNativeInputValue(input, ""), input.dispatchEvent(new Event("input", eventInit)), input.dispatchEvent(new Event("change", eventInit)), await delay(50), !!isWritable() && (setNativeInputValue(input, normalizedDate), input.dispatchEvent(new InputEvent("beforeinput", {
    ...eventInit,
    data: normalizedDate,
    inputType: "insertText"
  })), input.dispatchEvent(new InputEvent("input", {
    ...eventInit,
    data: normalizedDate,
    inputType: "insertText"
  })), input.dispatchEvent(new Event("change", eventInit)), input.dispatchEvent(new KeyboardEvent("keydown", {
    ...eventInit,
    key: "Enter"
  })), input.dispatchEvent(new KeyboardEvent("keyup", {
    ...eventInit,
    key: "Enter"
  })), input.blur(), input.dispatchEvent(new FocusEvent("focusout", eventInit)), await delay(200), isWritable() && input.value === normalizedDate));
};
export async function selectSmartRecruitersMonthYearDate(input, dateValue) {
  if (!input.isConnected || input.matches(":disabled")) return false;
  const parsedDate = parseIsoDate(dateValue);
  if (!parsedDate) return false;
  const datePicker = getShadowHost(input);
  const datePickerHost = datePicker ? getParentHost(datePicker) : null;
  const pickerType = datePicker?.getAttribute?.("type") || datePickerHost?.getAttribute?.("type") || "";
  if (pickerType !== "month-year") return false;
  const pickerShadowRoot = datePicker?.shadowRoot;
  const yearInput = pickerShadowRoot?.querySelector("input.cur-year");
  const prevMonthButton = pickerShadowRoot?.querySelector(".flatpickr-prev-month");
  const nextMonthButton = pickerShadowRoot?.querySelector(".flatpickr-next-month");
  const monthCells = Array.from(pickerShadowRoot?.querySelectorAll(".flatpickr-monthSelect-month") || []);
  const targetMonthCell = monthCells[parsedDate.month - 1];
  if (!yearInput || !targetMonthCell || (input.focus(), input.click(), await delay(50), !input.isConnected || input.matches(":disabled"))) return false;
  const currentYear = Number(yearInput.value || yearInput.textContent || "");
  if (!Number.isFinite(currentYear)) return false;
  const yearDelta = parsedDate.year - currentYear;
  const navigationButton = yearDelta < 0 ? prevMonthButton : nextMonthButton;
  if (yearDelta !== 0 && !navigationButton) return false;
  for (let step = 0; step < Math.abs(yearDelta); step++) {
    if (!input.isConnected || input.matches(":disabled")) return false;
    clickElement(navigationButton);
    await delay(10);
  }
  return !(!input.isConnected || input.matches(":disabled")) && (clickElement(targetMonthCell), await delay(150), !(!input.isConnected || input.matches(":disabled")) && isMonthYearDateCommitted(input, datePickerHost, dateValue));
}
function parseIsoDate(dateString) {
  const match = dateString.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(0);
  return (date.setUTCFullYear(year, month - 1, day), date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) ? null : {
    year,
    month,
    day
  };
}
function clickElement(element) {
  if (element) element.click();
}
function isMonthYearDateCommitted(input, datePickerHost, expectedDate) {
  if (input.value !== expectedDate) return false;
  const hostValue = datePickerHost?.getAttribute?.("value") || datePickerHost?.value || "";
  return !!isSameYearMonth(hostValue, expectedDate);
}
function isSameYearMonth(actualValue, expectedDate) {
  if (actualValue === expectedDate) return true;
  const parsedExpected = parseIsoDate(expectedDate);
  if (!parsedExpected) return false;
  const actualDate = new Date(actualValue);
  return !Number.isNaN(actualDate.getTime()) && actualDate.getFullYear() === parsedExpected.year && actualDate.getMonth() + 1 === parsedExpected.month;
}
function getShadowHost(input) {
  return input.getRootNode()?.host || null;
}
function getParentHost(element) {
  return element.getRootNode()?.host || null;
}
function setNativeInputValue(input, value) {
  const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
}
export const fillRadioGroupFiled = async (rule, values) => {
  const label = rule.label;
  const answer = values?.[0];
  if (!answer) {
    console.warn("[fillRadioGroupFiled] No value provided");
    return;
  }
  let matchedLabel = null;
  if (rule.$radioParent) {
    const radios = [...rule.$radioParent.querySelectorAll("spl-radio")];
    let radioLabels = [];
    for (const radioLabel of (radios.length > 0 && (radioLabels = radios.map(radio => {
      const labelWrapper = radio.shadowRoot.querySelector('span[class*="c-spl-form-field-label-wrapper"]');
      return labelWrapper;
    })), radioLabels)) {
      const labelText = radioLabel?.textContent?.trim() || "";
      const isMatch = isExactChoiceMatch(labelText, answer);
      if (isMatch) {
        matchedLabel = radioLabel;
        break;
      }
    }
  }
  if (matchedLabel) {
    const radioHost = matchedLabel.getRootNode().host;
    const radioInput = radioHost?.shadowRoot?.querySelector("input[type='radio']");
    return !(!matchedLabel.isConnected || !radioHost || radioHost.hasAttribute("disabled") || radioHost.getAttribute("aria-disabled") === "true" || radioInput?.matches(":disabled")) && (matchedLabel.focus(), await delay(50), matchedLabel.click(), await delay(100), matchedLabel.blur(), await delay(50), !(!matchedLabel.isConnected || radioHost.hasAttribute("disabled") || radioHost.getAttribute("aria-disabled") === "true" || radioInput?.matches(":disabled")) && (radioInput ? radioInput.checked : radioHost?.checked === true || radioHost?.getAttribute("aria-checked") === "true"));
  }
  if (!matchedLabel) {
    console.error(`[fillRadioGroupFiled] ❌ No radio found for: "${answer}"`);
    throw new FillError(`(Radio) No option "${answer}" found for label: "${label}"`);
  }
};
export const fillSelectField = async (rule, values) => {
  if (!values || values.length === 0) return false;
  const answer = Array.isArray(values) ? values[0] : values;
  if (isPhoneCountryCodeRule(rule)) {
    const isFilled = await fillPhoneCountryCodeField(rule, answer);
    if (!isFilled) throw new FillError(`(Select) Could not find phone country code: "${answer}"`);
    return true;
  }
  let input = null;
  if (!(input = rule.$input)) throw new FillError(`(Select) Could not find field for label: "${rule.label}"`);
  if (input instanceof HTMLInputElement) {
    if (!input.isConnected || input.matches(":disabled")) return false;
    input.focus();
    input.click();
    await delay(150);
    const options = [...Array.from((input.getRootNode() as ShadowRoot)?.host?.closest('div[class*="c-spl-autocomplete-trigger"]')?.nextElementSibling?.querySelectorAll("spl-select-option") || [])];
    const matchedOption = findMatchingOption(options, answer);
    if (matchedOption && matchedOption instanceof HTMLElement) {
      await clickSmartRecruitersOption(matchedOption);
      await delay(100);
      return input.isConnected && !input.matches(":disabled") && isExactChoiceMatch(input.value, matchedOption.textContent || "");
    }
  }
  return false;
};
export const isPhoneCountryCodeRule = rule => rule.label === SMARTRECRUITERS_PHONE_COUNTRY_CODE_LABEL && rule.$input?.tagName?.toLowerCase() === "spl-select";
export const fillPhoneCountryCodeField = async (rule, answer) => {
  const select = rule.$input;
  const options = getPhoneCountryCodeOptionElements(select);
  if (!select || options.length === 0) return false;
  const matchedOption = findPhoneCountryCodeOption(options, answer);
  if (!matchedOption || !select.isConnected || select.hasAttribute("disabled") || select.getAttribute("aria-disabled") === "true") return false;
  const optionValue = matchedOption.getAttribute("value") || matchedOption.value;
  if (typeof optionValue !== "string" || !optionValue.trim()) return false;
  const isSelected = () => {
    const currentValue = select.value;
    const selectedValue = typeof currentValue === "string" ? currentValue : select.getAttribute("value");
    return select.isConnected && !select.hasAttribute("disabled") && select.getAttribute("aria-disabled") !== "true" && selectedValue === optionValue;
  };
  if (isSelected()) return true;
  select.shadowRoot?.querySelector("button[aria-label='Country code'], button")?.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    composed: true
  }));
  await delay(100);
  const dropdownItem = matchedOption.shadowRoot?.querySelector("spl-dropdown-item");
  const clickTarget = dropdownItem?.shadowRoot?.querySelector(".c-spl-dropdown-item") || dropdownItem || matchedOption;
  if (!(clickTarget instanceof HTMLElement) || !clickTarget.isConnected || clickTarget.matches(":disabled") || matchedOption.hasAttribute("disabled") || matchedOption.getAttribute("aria-disabled") === "true") return false;
  clickTarget.click();
  for (let attempt = 0; attempt < 10; attempt++) {
    await delay(100);
    if (isSelected()) return true;
  }
  return false;
};
export function getPhoneCountryCodeOptionElements(select) {
  if (!select) return [];
  const lightOptions = Array.from(select.querySelectorAll("spl-select-option"));
  return lightOptions.length > 0 ? lightOptions : Array.from(select.shadowRoot?.querySelectorAll("spl-select-option") || []);
}
export function findPhoneCountryCodeOption(options, answer) {
  const normalizedAnswer = normalizeOptionText(answer);
  if (!normalizedAnswer) return null;
  const optionEntries = options.map(option => ({
    option,
    text: normalizeOptionText(option.textContent || "")
  }));
  const exactMatches = optionEntries.filter(({
    text
  }) => text === normalizedAnswer);
  if (exactMatches.length) return exactMatches.length === 1 ? exactMatches[0].option : null;
  const nameMatches = optionEntries.filter(({
    text
  }) => text.replace(/\s+\+\d+$/, "") === normalizedAnswer);
  if (nameMatches.length) return nameMatches.length === 1 ? nameMatches[0].option : null;
  const dialCodeMatches = optionEntries.filter(({
    text
  }) => /^(?:\+|00)\d+$/.test(normalizedAnswer) && text.match(/\+(\d+)$/)?.[1] === normalizedAnswer.replace(/^(?:\+|00)/, ""));
  return dialCodeMatches.length === 1 ? dialCodeMatches[0].option : null;
}
function normalizeOptionText(value) {
  return String(value || "").replace(/\s+/g, " ").trim().toLowerCase();
}
export const fillCheckboxField = async (rule, values) => {
  const rawValue = values?.[0];
  const normalizedValue = typeof rawValue === "string" ? rawValue.trim().toLowerCase() : rawValue;
  const shouldCheck = normalizedValue === true || normalizedValue === "true" || normalizedValue === "yes" || normalizedValue !== false && normalizedValue !== "false" && normalizedValue !== "no" && null;
  const checkbox = rule.$checkboxs[0];
  return !(shouldCheck === null || !checkbox || !checkbox.isConnected || checkbox.matches(":disabled")) && (checkbox.checked !== shouldCheck && (checkbox.focus(), checkbox.click(), await delay(100), checkbox.blur()), checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.checked === shouldCheck);
};
export const fillMultiSelectField = async (rule, values) => {
  const input = rule.$input;
  if (!Array.isArray(values) || !values.length || !input?.isConnected || input.matches(":disabled")) return false;
  for (const value of values) {
    if (readSmartRecruitersCommittedMultiSelect(input).some(committedValue => isExactChoiceMatch(committedValue, value))) continue;
    input.focus();
    input.click();
    await delay(500);
    const dropdownPanel = input.closest('div[class*="c-spl-multiselect-autocomplete-trigger"]')?.nextElementSibling;
    const options = Array.from(dropdownPanel?.querySelectorAll("spl-select-option") || []);
    const matchedOption = findMatchingOption(options, value);
    if (!matchedOption || (await clickSmartRecruitersOption(matchedOption), input.blur(), await delay(100), !input.isConnected || input.matches(":disabled"))) return false;
  }
  const committedValues = readSmartRecruitersCommittedMultiSelect(input);
  return values.every(expectedValue => committedValues.some(committedValue => isExactChoiceMatch(committedValue, expectedValue)));
};
const getEntryButton = (entry, index) => entry.querySelectorAll("oc-button")[index]?.querySelector("spl-button")?.shadowRoot?.querySelector("button") ?? null;
function isTrustedUserEvent(event) {
  if (!event.isTrusted) return false;
  if (event.type === "input" || event.type === "change") {
    const target = event.composedPath?.()[0];
    if (target?.tagName === "INPUT" && target.type === "checkbox") return false;
  }
  return true;
}
async function waitForNewEntry(section, containerSelector, addButton, existingEntries) {
  let hasInterference = false;
  const handleEvent = event => {
    if (isTrustedUserEvent(event)) hasInterference = true;
  };
  for (const eventType of TRACKED_EVENT_TYPES) section.addEventListener(eventType, handleEvent, true);
  try {
    addButton.click();
    return await getTargetOrTimeout(() => {
      const entries = Array.from(section.querySelectorAll(containerSelector));
      const [newEntry, extraEntry] = entries.filter(entry => !existingEntries.includes(entry));
      if (extraEntry || !existingEntries.every(entry => entries.includes(entry))) {
        hasInterference = true;
        return null;
      }
      if (!newEntry) return null;
      const cancelButton = getEntryButton(newEntry, 0);
      const saveButton = getEntryButton(newEntry, 1);
      return cancelButton && saveButton ? {
        entry: newEntry,
        cancelButton,
        saveButton,
        entries
      } : null;
    }, () => hasInterference || !section.isConnected, 6);
  } finally {
    for (const eventType of TRACKED_EVENT_TYPES) section.removeEventListener(eventType, handleEvent, true);
  }
}
export async function clickAddButton(isExperience, count) {
  const {
    sectionTag,
    containerTag
  } = getSectionTags(isExperience);
  const section = document.querySelector(sectionTag);
  if (!section) return [];
  const addedEntries = [];
  try {
    let knownEntries = Array.from(section.querySelectorAll(containerTag));
    for (let i = 0; i < count; i++) {
      const [addSplButton, extraButton] = Array.from(section.querySelectorAll("spl-button")).filter(button => !button.closest(containerTag));
      const addButton = addSplButton?.shadowRoot?.querySelector("button");
      if (!addButton || extraButton || addButton.matches(':disabled, [aria-disabled="true"]')) break;
      const currentEntries = Array.from(section.querySelectorAll(containerTag));
      if (currentEntries.length !== knownEntries.length || !currentEntries.every(entry => knownEntries.includes(entry))) break;
      const newEntryResult = await waitForNewEntry(section, containerTag, addButton, currentEntries);
      if (!newEntryResult) break;
      const {
        entry,
        cancelButton,
        saveButton,
        entries
      } = newEntryResult;
      knownEntries = entries;
      let hasInterference = false;
      let isSaveRequested = false;
      const handleEvent = event => {
        if (isTrustedUserEvent(event)) hasInterference = true;
      };
      for (const eventType of TRACKED_EVENT_TYPES) entry.addEventListener(eventType, handleEvent, true);
      const isWritable = () => !hasInterference && section.isConnected && section.contains(entry) && getEntryButton(entry, 0) === cancelButton && getEntryButton(entry, 1) === saveButton;
      const isClickable = button => !button.matches(':disabled, [aria-disabled="true"]') && button.getClientRects().length > 0;
      addedEntries.push({
        entry,
        isWritable,
        save: async () => !!(isWritable() && isClickable(saveButton)) && (isSaveRequested = true, saveButton.click(), !!(await getTargetOrTimeout(() => getEntryButton(entry, 1) !== saveButton || !saveButton.getClientRects().length, () => !section.contains(entry) || hasInterference, 6))),
        cancel: () => {
          if (!isSaveRequested && isWritable() && !isSmartRecruitersSectionRequired(section) && isClickable(cancelButton)) cancelButton.click();
        },
        dispose: () => {
          for (const eventType of TRACKED_EVENT_TYPES) entry.removeEventListener(eventType, handleEvent, true);
        }
      });
      if (i + 1 < count) await delay(50);
    }
  } catch (error) {
    for (const addedEntry of addedEntries.reverse()) {
      addedEntry.cancel();
      addedEntry.dispose();
    }
    throw error;
  }
  return addedEntries;
}
export async function clickSaveButton(entries) {
  let allSaved = true;
  for (const entry of entries) if (!(await entry.save())) allSaved = false;
  return allSaved;
}
