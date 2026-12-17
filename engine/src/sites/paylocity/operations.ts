import dayjs from "dayjs";
import { hasUnselectedPaylocityAddressSearch, fillPaylocityAddressWithClientSearch } from "./address-search-dom";
import { getPaylocityAddressParts, isPaylocityHomePlaceText } from "./address-client-search";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { isMatched, fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { checkpoint } from "../../fill/methods/cancellation";
import { triggerEvents, uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { buildFalconAutofillAnswerPairData, sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { useUrlStore } from "../../store/url";
import { delay } from "../../utils/delay";
import { getFormSnapshot } from "./rules";
import { useProfileStore } from "../../store/profile";
import { inferPaylocityDateFormat, formatPaylocityDateValue, summarizePaylocityDateValue } from "./date";
import { PAYLOCITY_PERSONAL_ADDRESS_SETTLE_DELAY_MS, PERSONAL_COUNTRY_CONTROL_IDS, PERSONAL_ADDRESS_CONTROL_ORDER, PERSONAL_ADDRESS_TEXT_INPUT_IDS, PERSONAL_STATE_CONTROL_IDS, PERSONAL_ADDRESS_LABEL_ALIASES, COUNTRY_SEARCH_POLL_ATTEMPTS, COUNTRY_COMMIT_POLL_ATTEMPTS, COUNTRY_POLL_INTERVAL_MS, COUNTRY_OPEN_ATTEMPTS, COUNTRY_SEARCH_RECOVERY_LIMIT, SKILL_COMMIT_ATTEMPTS, SKILL_READBACK_POLL_ATTEMPTS, SKILL_READBACK_POLL_INTERVAL_MS } from "../../constants/sites/paylocity";
export async function dispatchClickSequence(element, stepDelay = 30, afterDelay = 100) {
  element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(stepDelay);
  element.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(stepDelay);
  element.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(afterDelay);
}
export async function dispatchMousedown(element, afterDelay = 100) {
  element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(afterDelay);
}
const waitForSelector = async (root, selector, maxAttempts = 10, interval = 100) => {
  let element = root.querySelector(selector);
  let attempt = 0;
  while (!element && attempt < maxAttempts) {
    await delay(interval);
    element = root.querySelector(selector);
    attempt++;
  }
  return element;
};
export { PAYLOCITY_PERSONAL_ADDRESS_SETTLE_DELAY_MS };
export function isPaylocityPersonalStateControlId(controlId) {
  return PERSONAL_STATE_CONTROL_IDS.has(controlId);
}
export function isPaylocityPersonalAddressInput(input) {
  return !!input && PERSONAL_ADDRESS_TEXT_INPUT_IDS.has(input.id);
}
export function getPaylocityPersonalAddressInputMode(input) {
  return input.getAttribute("aria-autocomplete") === "list" ? "list" : "text";
}
function getRuleControlId(rule) {
  const input = rule?.$input;
  return input && (input.id || input.querySelector("input")?.id) || "";
}
function getPersonalAddressAnswerValue(rule, record) {
  const controlId = getRuleControlId(rule);
  const labels = [rule.label, ...(PERSONAL_ADDRESS_LABEL_ALIASES[controlId] ?? [])];
  for (const label of labels) {
    const matchedKey = Object.keys(record).find(key => isMatched(label, key));
    if (!matchedKey) continue;
    const answerValue = record[matchedKey];
    if (Array.isArray(answerValue)) {
      const firstNonEmpty = answerValue.find(item => String(item ?? "").trim());
      if (firstNonEmpty !== undefined) return firstNonEmpty;
      continue;
    }
    if (String(answerValue ?? "").trim()) return answerValue;
  }
}
function getLiveAddressRule(rule) {
  const controlId = getRuleControlId(rule);
  const liveInput = controlId && typeof document !== "undefined" ? document.getElementById(controlId) : null;
  return liveInput ? {
    ...rule,
    $input: liveInput
  } : rule.$input && rule.$input.isConnected !== false ? rule : null;
}
function readLiveRuleValue(rule) {
  const input = rule.$input;
  if (!input) return "";
  if (typeof HTMLInputElement !== "undefined" && input instanceof HTMLInputElement) return input.value.trim();
  const committedValue = readSelectCommittedValue(input);
  const controlId = getRuleControlId(rule);
  return (PERSONAL_COUNTRY_CONTROL_IDS.has(controlId) || isPaylocityPersonalStateControlId(controlId)) && committedValue.source === "input" ? "" : committedValue.value.trim();
}
function isEmptyOrPlaceholderValue(rule, value) {
  const trimmedValue = value.trim();
  if (!trimmedValue) return true;
  const controlId = getRuleControlId(rule);
  return (isPaylocityPersonalStateControlId(controlId) || PERSONAL_COUNTRY_CONTROL_IDS.has(controlId)) && /^(select|choose|please select|--)/i.test(trimmedValue);
}
export function getPaylocityPersonalLocationProgress(rules, options: Record<string, any> = {}) {
  const getLiveRule = options.getLiveRule ?? getLiveAddressRule;
  const readLiveValue = options.readLiveValue ?? readLiveRuleValue;
  const filledControlIds = [];
  const missingControlIds = [];
  for (const rule of rules) {
    const controlId = getRuleControlId(rule);
    if (!isPaylocityPersonalAddressRule(rule) && !PERSONAL_COUNTRY_CONTROL_IDS.has(controlId)) continue;
    const liveRule = getLiveRule(rule);
    if (!liveRule) continue;
    const input = liveRule.$input;
    const isValidControl = input?.isConnected === true && !input.disabled && input.matches?.(":disabled") !== true && input.getAttribute?.("aria-disabled") !== "true" && input.getAttribute?.("aria-invalid") !== "true" && input.validity?.valid !== false && !hasUnselectedPaylocityAddressSearch(input) && !input.querySelector?.('[aria-invalid="true"]');
    const hasValue = !isEmptyOrPlaceholderValue(liveRule, readLiveValue(liveRule));
    (isValidControl && hasValue ? filledControlIds : missingControlIds).push(controlId);
  }
  return {
    filledControlIds,
    missingControlIds
  };
}
function findLiveStateControl(controlId) {
  if (typeof document === "undefined") return null;
  const element = document.getElementById(controlId);
  return element ? controlId.endsWith("-select-wrapper") ? element : element.closest('[id*="-select-wrapper"]') || element : null;
}
function getOwnedListbox(control) {
  if (typeof document === "undefined") return null;
  const innerControl = control.querySelector("input, button");
  const listboxId = control.getAttribute("aria-controls") || control.getAttribute("aria-owns") || innerControl?.getAttribute("aria-controls") || innerControl?.getAttribute("aria-owns");
  return listboxId ? document.getElementById(listboxId) : null;
}
function getListboxOptions(listbox) {
  const titledOptions = Array.from(listbox.querySelectorAll("div[title]"));
  return titledOptions.length > 0 ? titledOptions : Array.from(listbox.querySelectorAll("li[role='option'], li, div[role='option']"));
}
async function waitForPersonalAddressCondition(condition) {
  if (condition()) return true;
  const addressSection = document.querySelector('[data-automation-id="public-site-address"]');
  if (!addressSection) return false;
  const deadline = Date.now() + 1500;
  while (Date.now() < deadline) {
    await waitForPaylocityPersonalAddressQuiet(addressSection, {
      quietMs: 100,
      timeoutMs: Math.min(500, deadline - Date.now())
    });
    if (condition()) return true;
  }
  return false;
}
export async function fillPaylocityPersonalStateField(controlId, values, options: Record<string, any> = {}) {
  if (!isPaylocityPersonalStateControlId(controlId)) return false;
  const candidateValues = values.map(value => String(value).trim()).filter(Boolean);
  if (candidateValues.length === 0) return false;
  const findLiveControl = options.findLiveControl ?? findLiveStateControl;
  const getListbox = options.getOwnedListbox ?? getOwnedListbox;
  const getOptions = options.getOptions ?? getListboxOptions;
  const readCommittedValue = options.readCommittedValue ?? (controlElement => readSelectCommittedValue(controlElement).value);
  const waitForReady = options.waitForReady ?? waitForPersonalAddressCondition;
  const waitForCommitted = options.waitForCommitted ?? waitForPersonalAddressCondition;
  const openControl = options.openControl ?? (async stateControl => {
    const trigger = stateControl.querySelector("input, button") || stateControl;
    await dispatchClickSequence(trigger, 50, 0);
  });
  const clickOption = options.clickOption ?? (async option => {
    option.scrollIntoView({
      block: "center"
    });
    await dispatchClickSequence(option, 50, 0);
  });
  const control = findLiveControl(controlId);
  if (!control) return false;
  if (matchesAnyCandidate(readCommittedValue(control), candidateValues)) return true;
  await openControl(control);
  const findTargetOption = () => {
    const liveControl = findLiveControl(controlId);
    if (!liveControl) return null;
    const listbox = getListbox(liveControl);
    if (!listbox) return null;
    const matchingOptions = getOptions(listbox).filter(optionElement => matchesAnyCandidate(optionElement.getAttribute?.("title")?.trim() || optionElement.textContent?.trim() || "", candidateValues));
    return matchingOptions.length === 1 ? matchingOptions[0] : null;
  };
  const isReady = await waitForReady(() => !!findTargetOption());
  const targetOption = isReady ? findTargetOption() : null;
  if (!targetOption) {
    console.warn("[Paylocity][PersonalAddress][State] fill failed", {
      controlId,
      reason: "owned_option_not_ready"
    });
    return false;
  }
  await clickOption(targetOption);
  const isCommitted = await waitForCommitted(() => {
    const committedControl = findLiveControl(controlId);
    return !!(committedControl && matchesAnyCandidate(readCommittedValue(committedControl), candidateValues));
  });
  console.info("[Paylocity][PersonalAddress][State] committed readback", {
    controlId,
    committed: isCommitted
  });
  return isCommitted;
}
export function getPaylocityMissingPersonalAddressRules(rules, record, options: Record<string, any> = {}) {
  const getAnswerValue = options.getAnswerValue ?? getPersonalAddressAnswerValue;
  const readLiveValue = options.readLiveValue ?? readLiveRuleValue;
  const getLiveRule = options.getLiveRule ?? getLiveAddressRule;
  return orderPaylocityPersonalAddressRules(rules.filter(isPaylocityPersonalAddressRule)).filter(rule => {
    const liveRule = getLiveRule(rule);
    if (!liveRule) return false;
    const answerValue = getAnswerValue(liveRule, record);
    return String(answerValue ?? "").trim() !== "" && isEmptyOrPlaceholderValue(liveRule, readLiveValue(liveRule));
  });
}
export async function reconcilePaylocityPersonalAddress(params) {
  const getLiveRule = params.getLiveRule ?? getLiveAddressRule;
  const readLiveValue = params.readLiveValue ?? readLiveRuleValue;
  const missingRuleOptions = {
    getAnswerValue: params.getAnswerValue,
    getLiveRule,
    readLiveValue
  };
  const attemptedControlIds = [];
  const filledControlIds = [];
  const fillRuleAndVerify = async rule => {
    const liveRule = getLiveRule(rule);
    if (!liveRule) return false;
    const controlId = getRuleControlId(liveRule);
    const getAnswerValue = params.getAnswerValue ?? getPersonalAddressAnswerValue;
    const answerValue = getAnswerValue(liveRule, params.record);
    attemptedControlIds.push(controlId);
    await params.fillRule(liveRule, answerValue);
    const refreshedRule = getLiveRule(rule);
    const isFilled = !!(refreshedRule && !isEmptyOrPlaceholderValue(refreshedRule, readLiveValue(refreshedRule)));
    if (isFilled) filledControlIds.push(controlId);
    return isFilled;
  };
  const addressLine1Rule = getPaylocityMissingPersonalAddressRules(params.rules, params.record, missingRuleOptions).find(candidateRule => getRuleControlId(candidateRule) === "public-site-address-address-1");
  if (addressLine1Rule) {
    const liveAddressRule = getLiveRule(addressLine1Rule);
    const usesAutocomplete = !!liveAddressRule?.$input && getPaylocityPersonalAddressInputMode(liveAddressRule.$input) === "list";
    const addressFilled = await fillRuleAndVerify(addressLine1Rule);
    if (addressFilled && usesAutocomplete) await params.waitForQuiet();
  }
  const visitedControlIds = new Set(attemptedControlIds);
  for (let i = 0; i < params.rules.length; i++) {
    const nextRule = getPaylocityMissingPersonalAddressRules(params.rules, params.record, missingRuleOptions).find(missingRule => {
      const candidateControlId = getRuleControlId(missingRule);
      return candidateControlId !== "public-site-address-address-1" && !visitedControlIds.has(candidateControlId);
    });
    if (!nextRule) break;
    const nextControlId = getRuleControlId(nextRule);
    visitedControlIds.add(nextControlId);
    await fillRuleAndVerify(nextRule);
  }
  const missingControlIds = getPaylocityMissingPersonalAddressRules(params.rules, params.record, missingRuleOptions).map(getRuleControlId);
  return {
    attemptedControlIds,
    filledControlIds,
    missingControlIds
  };
}
export function isPaylocityPersonalAddressRule(rule) {
  const controlId = getRuleControlId(rule);
  return PERSONAL_ADDRESS_CONTROL_ORDER.includes(controlId);
}
export function orderPaylocityPersonalAddressRules(rules) {
  return rules.map((rule, index) => ({
    rule,
    originalIndex: index
  })).sort((left, right) => {
    const leftIndex = PERSONAL_ADDRESS_CONTROL_ORDER.indexOf(getRuleControlId(left.rule));
    const rightIndex = PERSONAL_ADDRESS_CONTROL_ORDER.indexOf(getRuleControlId(right.rule));
    const leftRank = leftIndex === -1 ? Number.MAX_SAFE_INTEGER : leftIndex;
    const rightRank = rightIndex === -1 ? Number.MAX_SAFE_INTEGER : rightIndex;
    return leftRank - rightRank || left.originalIndex - right.originalIndex;
  }).map(({
    rule: sortedRule
  }) => sortedRule);
}
export function createPaylocitySingleFlight(task) {
  let pendingPromise = null;
  return (...args) => {
    if (pendingPromise) {
      console.info("[Paylocity] coalesced duplicate Autofill start");
      return pendingPromise;
    }
    const promise = task(...args);
    pendingPromise = promise;
    const releasePending = () => {
      if (pendingPromise === promise) pendingPromise = null;
    };
    promise.then(releasePending, releasePending);
    return promise;
  };
}
export function waitForPaylocityPersonalAddressQuiet(target, options: Record<string, any> = {}) {
  const quietMs = options.quietMs ?? 150;
  const timeoutMs = options.timeoutMs ?? 1500;
  const observe = options.observe ?? ((observeTarget, onMutation) => {
    if (typeof MutationObserver !== "function") return () => {};
    const observer = new MutationObserver(onMutation);
    observer.observe(observeTarget, {
      attributes: true,
      childList: true,
      subtree: true
    });
    return () => observer.disconnect();
  });
  return new Promise(resolve => {
    let quietTimer;
    let timeoutTimer;
    let isSettled = false;
    let stopObserving = () => {};
    const settle = isQuiet => {
      if (!isSettled) {
        isSettled = true;
        clearTimeout(quietTimer);
        clearTimeout(timeoutTimer);
        stopObserving();
        resolve(isQuiet);
      }
    };
    const resetQuietTimer = () => {
      clearTimeout(quietTimer);
      quietTimer = setTimeout(() => settle(true), quietMs);
    };
    stopObserving = observe(target, resetQuietTimer);
    timeoutTimer = setTimeout(() => settle(false), timeoutMs);
    resetQuietTimer();
  });
}
function findLiveAddressInput(controlId) {
  const element = document.getElementById(controlId);
  return element instanceof HTMLInputElement && element.isConnected ? element : null;
}
function isAddressInputCommitted(input, expectedValue) {
  return !!(input?.isConnected && !input.disabled && !input.readOnly && input.validity.valid && input.getAttribute("aria-invalid") !== "true" && input.value.trim() === expectedValue);
}
export async function fillPaylocityPersonalAddressField(input, value, options: Record<string, any> = {}) {
  if (!isPaylocityPersonalAddressInput(input) || !value.trim()) return false;
  const findLiveInput = options.findLiveInput ?? findLiveAddressInput;
  const wait = options.wait ?? delay;
  const trimmedValue = value.trim();
  const liveInput = findLiveInput(input.id);
  if (!liveInput || !liveInput.isConnected || liveInput.disabled || liveInput.readOnly) return false;
  const mode = getPaylocityPersonalAddressInputMode(liveInput);
  console.info("[Paylocity][PersonalAddress] fill start", {
    controlId: liveInput.id,
    mode,
    valueLength: trimmedValue.length
  });
  if (mode === "text") {
    const writeText = options.writeText ?? fillDefaultInputField;
    await writeText(liveInput, trimmedValue);
    await wait(PAYLOCITY_PERSONAL_ADDRESS_SETTLE_DELAY_MS);
    const refreshedInput = findLiveInput(input.id);
    const isCommitted = isAddressInputCommitted(refreshedInput, trimmedValue);
    console.info("[Paylocity][PersonalAddress] fill readback", {
      controlId: input.id,
      mode,
      committed: isCommitted
    });
    return isCommitted;
  }
  return await (options.resolveAddress ?? fillPaylocityAddressWithClientSearch)(liveInput, trimmedValue, options.record ?? {});
}
// 2026-12-16 (TailorIT, engine/README.md "Changes since v4.0"; the owner, on Paylocity's personal address with "Austin,
// TX" in Address Line 2: "my profile has Address1, and Address2 is empty. But as you can see the screenshot. it is not
// exactly filled ... Fix it"): an Address Line 2 that holds nothing but the person's home place (its city, state,
// postal code or country: address-client-search.ts isPaylocityHomePlaceText), left by Paylocity's reading of the résumé
// or an application before, is emptied when the profile holds no second line (the worker answered none: `record` has no
// Address Line 2). Its words are no second line of any address, and the filler, which writes only what the profile
// holds, left them: the address read "<city>, <state>" twice. Any other text in it ("Unit 9") is the person's and kept.
// True when it was emptied.
export async function clearPaylocityStrayAddressLine2(record, options: Record<string, any> = {}) {
  const parts = getPaylocityAddressParts("", record);
  if (parts.line2) return false;
  const input = (options.findLiveInput ?? findLiveAddressInput)("public-site-address-address-2");
  if (!input || input.disabled || input.readOnly || !isPaylocityHomePlaceText(input.value, parts)) return false;
  const previousValue = input.value;
  input.focus();
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, "");
  input._valueTracker?.setValue?.(previousValue);
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.blur();
  await (options.wait ?? delay)(PAYLOCITY_PERSONAL_ADDRESS_SETTLE_DELAY_MS);
  const emptied = (options.findLiveInput ?? findLiveAddressInput)("public-site-address-address-2")?.value === "";
  console.info("[Paylocity][PersonalAddress] stray Address Line 2", {
    emptied
  });
  return emptied;
}
function findSectionByLabel(matchLabel) {
  const labels = Array.from(document.querySelectorAll("label"));
  const matchedLabel = labels.find(label => matchLabel(label.textContent?.trim().toLowerCase() || ""));
  return matchedLabel?.closest(".section-wrapper");
}
function getCoverLetterElements() {
  const section = findSectionByLabel(labelText => labelText.includes("cover letter")) || document.getElementById("btn-coverLetter")?.closest(".section-wrapper");
  const fileInput = section?.querySelector('input[type="file"]#btn-coverLetter') || document.querySelector('input[type="file"]#btn-coverLetter');
  const triggerButton = section?.querySelector('button[data-automation-id="btn-coverLetter"]') || document.querySelector('button[data-automation-id="btn-coverLetter"]');
  const uploadedFileName = section?.querySelector("tbody tr td span.color-blue") || null;
  const removeButton = (section?.querySelector("a.button.secondary.icon, button.button.secondary.icon") ?? section?.querySelector('[aria-label="Remove File"]')?.closest("a,button")) || null;
  return {
    section,
    input: fileInput,
    triggerButton,
    uploadedFileName,
    removeButton
  };
}
function findResumeFileInput() {
  const resumeSection = findSectionByLabel(labelText => labelText.includes("resume") || labelText.includes("curriculum vitae") || labelText.includes("cv"));
  const sectionInput = isContainerVisible(resumeSection) && resumeSection?.querySelector('input[type="file"]') || null;
  if (sectionInput) return sectionInput;
  const forceUploadModal = document.getElementById("forceUploadResumeModal");
  if (isContainerVisible(forceUploadModal)) {
    const modalInput = forceUploadModal.querySelector('input[type="file"]#btn-forceResume, input[type="file"][id*="resume" i]');
    if (modalInput) return modalInput;
  }
  const resumeInput = Array.from(document.querySelectorAll('input[type="file"]#btn-resume, input[type="file"][id*="resume" i]')).find(isInVisibleContainer);
  return resumeInput || Array.from(document.querySelectorAll('input[type="file"]:not(#btn-coverLetter)')).find(fileInput => isInVisibleContainer(fileInput) && looksLikeResumeInput(fileInput)) || null;
}
function isInVisibleContainer(input) {
  const container = input.closest(".section-wrapper, #forceUploadResumeModal, .modal");
  return container ? isContainerVisible(container) : isElementVisible(input);
}
function looksLikeResumeInput(input) {
  const container = input.closest(".section-wrapper, #forceUploadResumeModal, .modal");
  const descriptor = [input.id, input.name, input.getAttribute("data-automation-id"), container?.textContent].filter(Boolean).join(" ").toLowerCase();
  return descriptor.includes("resume") || descriptor.includes("curriculum vitae") || /\bcv\b/.test(descriptor);
}
function isContainerVisible(element) {
  return isElementVisible(element);
}
function isElementVisible(element) {
  if (!element || element.hasAttribute("hidden") || element.getAttribute("aria-hidden") === "true") return false;
  const view = element.ownerDocument?.defaultView || (typeof window !== "undefined" ? window : null);
  const style = view?.getComputedStyle?.(element);
  return (!style || style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0") && (typeof element.getClientRects !== "function" || element.getClientRects().length > 0);
}
export function hasPaylocityCoverLetterSlot() {
  const {
    section,
    input,
    triggerButton
  } = getCoverLetterElements();
  return !!section && !!input && !!triggerButton;
}
export function hasPaylocityCoverLetterUploadCapability() {
  const coverLetter = getCoverLetterElements();
  if (!coverLetter.section || !coverLetter.input || !coverLetter.triggerButton) return false;
  const hasUploadedFile = !!coverLetter.uploadedFileName?.textContent?.trim();
  return !hasUploadedFile || !!coverLetter.removeButton;
}
export function hasUploadedPaylocityCoverLetter() {
  const {
    uploadedFileName,
    removeButton
  } = getCoverLetterElements();
  return !!uploadedFileName?.textContent?.trim() && !!removeButton;
}
export async function getPaylocityCoverLetterStatus() {
  await waitPageClean();
  await waitForCondition(() => hasPaylocityCoverLetterUploadCapability(), {
    timeout: 5000,
    interval: 100,
    observeTarget: document.body
  });
  return hasPaylocityCoverLetterUploadCapability() ? "required" : "";
}
async function clearUploadedCoverLetter() {
  const {
    section,
    uploadedFileName,
    removeButton
  } = getCoverLetterElements();
  return !uploadedFileName?.textContent?.trim() || !!removeButton && (await dispatchClickSequence(removeButton), await waitForCondition(() => {
    const coverLetter = getCoverLetterElements();
    return !coverLetter.uploadedFileName?.textContent?.trim() && !(coverLetter.triggerButton as HTMLButtonElement)?.disabled;
  }, {
    timeout: 4000,
    interval: 100,
    observeTarget: section || document.body
  }));
}
export function normalizePaylocityCountry(country) {
  if (typeof country === "string") {
    const trimmedCountry = country.trim();
    const lowerCountry = trimmedCountry.toLowerCase();
    return lowerCountry === "ca" || lowerCountry === "canada" ? "Canada" : lowerCountry === "us" || lowerCountry === "usa" || lowerCountry === "united states" || lowerCountry === "united states of america" ? "United States" : lowerCountry === "uk" || lowerCountry === "gb" || lowerCountry === "gbr" || lowerCountry === "great britain" || lowerCountry === "united kingdom" ? "United Kingdom" : trimmedCountry;
  }
  return "";
}
function getCountryCandidateValues(country) {
  const normalizedCountry = normalizePaylocityCountry(country);
  return normalizedCountry === "Canada" ? ["Canada", "CANADA"] : normalizedCountry === "United States" ? ["United States", "United States of America", "USA", "UNITED STATES"] : normalizedCountry ? [normalizedCountry] : [];
}
function findCountryControl() {
  const wrapper = document.getElementById("public-site-address-country-select-wrapper");
  if (wrapper) return wrapper;
  const countryInput = document.getElementById("public-site-address-country");
  const container = countryInput?.closest('[id*="-select-wrapper"], .pcty-input-select-full-container, [role="combobox"]');
  return container || document.querySelector('[id*="address-country"][id*="-select-wrapper"], [data-automation-id*="country"][id*="-select-wrapper"]');
}
function readCountryDisplayValue(control) {
  return control.querySelector(".input-select-input-single-value")?.textContent?.trim() || "";
}
function stringifyForLog(value) {
  return JSON.stringify(value);
}
async function simulateTyping(input, text) {
  const prototype = Object.getPrototypeOf(input);
  const nativeValueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  const setValue = (nextValue, previousValue) => {
    if (nativeValueSetter) nativeValueSetter.call(input, nextValue);else input.value = nextValue;
    const valueTracker = input._valueTracker;
    valueTracker?.setValue?.(previousValue);
  };
  setValue("", input.value);
  input.dispatchEvent(typeof InputEvent === "function" ? new InputEvent("input", {
    bubbles: true,
    inputType: "deleteContentBackward",
    data: null
  }) : new Event("input", {
    bubbles: true
  }));
  let typedValue = "";
  for (const character of text) {
    input.dispatchEvent(typeof KeyboardEvent === "function" ? new KeyboardEvent("keydown", {
      key: character,
      bubbles: true,
      cancelable: true
    }) : new Event("keydown", {
      bubbles: true,
      cancelable: true
    }));
    if (typeof InputEvent === "function") input.dispatchEvent(new InputEvent("beforeinput", {
      data: character,
      inputType: "insertText",
      bubbles: true,
      cancelable: true
    }));
    const updatedValue = `${typedValue}${character}`;
    setValue(updatedValue, typedValue);
    input.dispatchEvent(typeof InputEvent === "function" ? new InputEvent("input", {
      data: character,
      inputType: "insertText",
      bubbles: true
    }) : new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(typeof KeyboardEvent === "function" ? new KeyboardEvent("keyup", {
      key: character,
      bubbles: true,
      cancelable: true
    }) : new Event("keyup", {
      bubbles: true,
      cancelable: true
    }));
    typedValue = updatedValue;
    await delay(10);
  }
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
function findExpandedListbox(control, input) {
  if (control.getAttribute("aria-expanded") !== "true") return null;
  const listboxId = input.getAttribute("aria-controls") || input.getAttribute("aria-owns") || control.getAttribute("aria-controls") || control.getAttribute("aria-owns");
  if (listboxId) {
    const listbox = document.getElementById(listboxId);
    if (listbox) return listbox;
  }
  const baseId = (control.id || input.id || "").replace(/\./g, "-").replace(/-select-wrapper$/, "");
  if (baseId) {
    const dropdownContainer = document.querySelector(`[id*="${baseId}"][id*="dropdown-list-container"]`);
    if (dropdownContainer) return dropdownContainer;
  }
  return null;
}
function getCountrySearchState(fallbackControl) {
  const control = findCountryControl() || fallbackControl;
  const input = control.querySelector("input");
  return input && input.isConnected !== false ? {
    control,
    input,
    listbox: findExpandedListbox(control, input)
  } : null;
}
async function openCountrySearch(fallbackControl, phase) {
  let reason = "missing_search_input";
  for (let attempt = 0; attempt < COUNTRY_OPEN_ATTEMPTS; attempt++) {
    const searchState = getCountrySearchState(fallbackControl);
    if (!searchState) {
      reason = "missing_search_input";
      await delay(COUNTRY_POLL_INTERVAL_MS);
      continue;
    }
    if (searchState.listbox) return searchState;
    if (searchState.control.getAttribute("aria-expanded") !== "true") await dispatchClickSequence(searchState.input, 50, 100);
    for (let pollIndex = 0; pollIndex < COUNTRY_SEARCH_POLL_ATTEMPTS; pollIndex++) {
      const polledState = getCountrySearchState(fallbackControl);
      if (polledState) {
        if (polledState.listbox) return polledState;
        if (polledState.control.getAttribute("aria-expanded") !== "true") {
          reason = "not_expanded";
          break;
        }
        reason = "missing_owned_listbox";
      } else reason = "missing_search_input";
      await delay(COUNTRY_POLL_INTERVAL_MS);
    }
  }
  console.warn(`[Paylocity][Country] search unavailable phase=${phase} reason=${reason}`);
  return null;
}
function getCountryOptions(listbox) {
  const menuList = listbox.querySelector(".pcty-input-select__menu-list") || listbox;
  const titledOptions = Array.from(menuList.querySelectorAll("div[title]"));
  return titledOptions.length > 0 ? titledOptions : Array.from(menuList.querySelectorAll("li, [role='option'], .pcty-input-select__option"));
}
function getOptionLabel(option) {
  return option.getAttribute("title")?.trim() || option.textContent?.trim() || "";
}
function findUniqueMatchingOption(options, candidateValues) {
  const matches = options.filter(option => matchesAnyCandidate(getOptionLabel(option), candidateValues));
  return matches.length === 1 ? matches[0] : null;
}
async function closeCountrySearch(fallbackControl) {
  const control = findCountryControl() || fallbackControl;
  const input = control.querySelector("input");
  if (input) {
    await simulateTyping(input, "");
    if (control.getAttribute("aria-expanded") === "true") await dispatchClickSequence(input);
    input.blur();
  }
}
async function selectCountryOption(control, candidateValues) {
  const currentValue = readCountryDisplayValue(control);
  if (matchesAnyCandidate(currentValue, candidateValues)) {
    console.info(`[Paylocity][Country] already committed currentValue=${stringifyForLog(currentValue)} candidateValues=${stringifyForLog(candidateValues)}`);
    return true;
  }
  let input = control.querySelector("input");
  if (!input) {
    console.warn(`[Paylocity][Country] fill failed reason=missing_search_input currentValue=${stringifyForLog(currentValue)} candidateValues=${stringifyForLog(candidateValues)}`);
    return false;
  }
  const searchState = await openCountrySearch(control, "initial");
  if (!searchState) {
    console.warn(`[Paylocity][Country] fill failed reason=search_unavailable phase=initial currentValue=${stringifyForLog(currentValue)} candidateValues=${stringifyForLog(candidateValues)}`);
    return false;
  }
  (input = searchState.input).focus();
  await simulateTyping(input, candidateValues[0]);
  let matchedOption = null;
  let mountedOptionValues = [];
  let recoveryAttempts = 0;
  for (let i = 0; i < COUNTRY_SEARCH_POLL_ATTEMPTS; i++) {
    let currentState = getCountrySearchState(control);
    const isNotExpanded = !currentState || currentState.control.getAttribute("aria-expanded") !== "true";
    const isInputReplaced = !!(currentState && currentState.input !== input);
    if (isNotExpanded || isInputReplaced || input.isConnected === false) {
      if (recoveryAttempts >= COUNTRY_SEARCH_RECOVERY_LIMIT || (recoveryAttempts++, console.info(`[Paylocity][Country] search recovery attempt=${recoveryAttempts} reason=${isNotExpanded ? "not_expanded" : isInputReplaced ? "input_replaced" : "input_disconnected"}`), !(currentState = await openCountrySearch(control, "recovery")))) break;
      (input = currentState.input).focus();
      await simulateTyping(input, candidateValues[0]);
    }
    const listbox = currentState?.listbox;
    if (listbox) {
      const options = getCountryOptions(listbox);
      mountedOptionValues = options.map(getOptionLabel).filter(Boolean).slice(0, 20);
      if (matchedOption = findUniqueMatchingOption(options, candidateValues)) break;
    }
    await delay(COUNTRY_POLL_INTERVAL_MS);
  }
  if (!matchedOption) {
    console.warn(`[Paylocity][Country] fill failed reason=no_unique_exact_option searchTerm=${stringifyForLog(candidateValues[0])} candidateValues=${stringifyForLog(candidateValues)} mountedOptionValues=${stringifyForLog(mountedOptionValues)}`);
    await closeCountrySearch(control);
    return false;
  }
  matchedOption.scrollIntoView({
    block: "center"
  });
  await dispatchClickSequence(matchedOption);
  const settledControl = findCountryControl() || control;
  settledControl.querySelector("input")?.blur();
  for (let attempt = 0; attempt < COUNTRY_COMMIT_POLL_ATTEMPTS; attempt++) {
    const liveControl = findCountryControl() || control;
    if (matchesAnyCandidate(readCountryDisplayValue(liveControl), candidateValues)) {
      console.info(`[Paylocity][Country] committed committedValue=${stringifyForLog(readCountryDisplayValue(liveControl))} candidateValues=${stringifyForLog(candidateValues)}`);
      return true;
    }
    await delay(COUNTRY_POLL_INTERVAL_MS);
  }
  console.warn(`[Paylocity][Country] fill failed reason=commit_readback_mismatch committedValue=${stringifyForLog(readCountryDisplayValue(findCountryControl() || control))} candidateValues=${stringifyForLog(candidateValues)}`);
  await closeCountrySearch(control);
  return false;
}
async function waitForCountryCleared(control) {
  for (let attempt = 0; attempt < COUNTRY_COMMIT_POLL_ATTEMPTS; attempt++) {
    const liveControl = findCountryControl() || control;
    if (!readCountryDisplayValue(liveControl)) return true;
    await delay(COUNTRY_POLL_INTERVAL_MS);
  }
  return false;
}
async function restoreCountryValue(control, previousValue) {
  if (previousValue) return await selectCountryOption(control, [previousValue]);
  await closeCountrySearch(control);
  const liveControl = findCountryControl() || control;
  if (!readCountryDisplayValue(liveControl)) return true;
  const clearButton = liveControl.querySelector(".css-b40bim") || liveControl.querySelector("[aria-label='delete']")?.closest("[tabindex]");
  return !!clearButton && (await dispatchClickSequence(clearButton), await waitForCountryCleared(liveControl));
}
async function fillCountryWithRollback(control, candidateValues) {
  const previousValue = readCountryDisplayValue(control);
  if (await selectCountryOption(control, candidateValues)) return true;
  const liveControl = findCountryControl() || control;
  const currentValue = readCountryDisplayValue(liveControl);
  const isUnchanged = previousValue ? matchesAnyCandidate(currentValue, [previousValue]) : !currentValue;
  if (isUnchanged) {
    await closeCountrySearch(liveControl);
    return false;
  }
  const isRestored = await restoreCountryValue(liveControl, previousValue);
  if (!isRestored) console.warn("[Paylocity][Country] rollback failed", {
    reason: "not_restored"
  });
  await closeCountrySearch(liveControl);
  return false;
}
export async function fillCountry(country) {
  const candidateValues = getCountryCandidateValues(resolveAutofillCountry(country));
  if (candidateValues.length === 0) {
    console.warn("[Paylocity][Country] fill skipped reason=empty_source_country");
    return false;
  }
  const countryControl = findCountryControl();
  return countryControl ? (console.info(`[Paylocity][Country] fill start sourceCountry=${stringifyForLog(normalizePaylocityCountry(country))} candidateValues=${stringifyForLog(candidateValues)} currentValue=${stringifyForLog(readCountryDisplayValue(countryControl))}`), await fillCountryWithRollback(countryControl, candidateValues)) : (console.warn(`[Paylocity][Country] fill failed reason=missing_country_control sourceCountry=${stringifyForLog(normalizePaylocityCountry(country))} candidateValues=${stringifyForLog(candidateValues)}`), false);
}
function normalizeOptionText(text) {
  return String(text ?? "").normalize("NFKD").replace(/\p{M}+/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function matchesAnyCandidate(value, candidates) {
  const normalizedValue = normalizeOptionText(value);
  return normalizedValue !== "" && candidates.some(candidate => normalizeOptionText(candidate) === normalizedValue);
}
function readSelectCommittedValue(control) {
  const displayValue = Array.from(control.querySelectorAll(".input-select-input-single-value, .rw-input")).map(element => element.textContent?.trim() || "").find(Boolean);
  if (displayValue) return {
    source: "display",
    value: displayValue
  };
  const inputValue = control.querySelector("input")?.value?.trim();
  if (inputValue) return {
    source: "input",
    value: inputValue
  };
  const tagValue = Array.from(control.querySelectorAll("button[aria-label]")).map(button => button.getAttribute("aria-label")?.trim() || "").map(ariaLabel => ariaLabel.match(/^(.+?)\s+Dismiss$/i)?.[1]?.trim() || "").find(Boolean);
  return tagValue ? {
    source: "tag",
    value: tagValue
  } : {
    source: "none",
    value: ""
  };
}
export async function fillPaylocitySmsConsentDefault(dropdown, defaultValue) {
  const isFillable = () => {
    const displayInput = dropdown.querySelector(".rw-input");
    const displayText = displayInput?.textContent?.trim();
    return dropdown.isConnected && dropdown.getClientRects().length > 0 && !dropdown.closest('[hidden], [inert], [aria-disabled="true"], fieldset:disabled') && dropdown.getAttribute("aria-readonly") !== "true" && dropdown.getAttribute("aria-busy") !== "true" && !!displayInput && (displayText === "" || displayText === "--");
  };
  const isExpanded = () => dropdown.getAttribute("aria-expanded") === "true";
  if (!isFillable() || dropdown.getAttribute("aria-expanded") !== "false") return;
  const findTargetOption = () => {
    if (!isFillable() || !isExpanded()) return null;
    const listbox = getOwnedListbox(dropdown);
    if (!listbox) return null;
    const matchingOptions = getListboxOptions(listbox).filter(option => !option.closest('[aria-disabled="true"], [disabled], [hidden], [inert]') && matchesAnyCandidate(getOptionLabel(option), [defaultValue]));
    return matchingOptions.length === 1 ? matchingOptions[0] : null;
  };
  try {
    dropdown.click();
    await waitForCondition(() => !isFillable() || !!findTargetOption(), {
      timeout: 500,
      observeTarget: dropdown.ownerDocument.body
    });
    checkpoint();
    const targetOption = findTargetOption();
    if (!targetOption) return;
    targetOption.click();
    await waitForCondition(() => !isFillable() || !isExpanded(), {
      timeout: 500,
      observeTarget: dropdown
    });
  } finally {
    if (isFillable() && isExpanded()) dropdown.click();
  }
}
export async function fillListboxSelectButtonField(control, values, useExactMatch = false) {
  if (!control || !Array.isArray(values) || values.length !== 1 || !String(values[0] ?? "").trim()) return false;
  const initialReadback = readSelectCommittedValue(control);
  const currentValue = initialReadback.value;
  const isPlaceholder = /^(select|choose|please select|--)/i.test(currentValue) || currentValue === "";
  console.info("[Paylocity][Select] committed readback", {
    controlId: control.id || "unknown",
    stage: "before_fill",
    source: initialReadback.source,
    hasCommittedValue: !!currentValue,
    isPlaceholder
  });
  if (!isPlaceholder && values.length > 0) {
    const firstValue = String(values[0]).trim();
    if (useExactMatch ? matchesAnyCandidate(currentValue, values) : isMatched(currentValue, firstValue)) return true;
  }
  const input = control.querySelector("input") || null;
  const trigger = input || control;
  await dispatchClickSequence(trigger, 50, 300);
  let listbox = null;
  const listboxId = control.getAttribute("aria-controls");
  if (listboxId) listbox = document.getElementById(listboxId);
  if (!listbox) {
    const ownedId = control.getAttribute("aria-owns") || trigger.getAttribute("aria-owns");
    if (ownedId) listbox = document.getElementById(ownedId);
  }
  if (!listbox) {
    const controlId = control.id || trigger.id || "";
    if (controlId) {
      const baseId = controlId.replace(/\./g, "-").replace(/-select-wrapper$/, "");
      const containerSelector = `[id*="${baseId}"][id*="dropdown-list-container"]`;
      const dropdownContainer = document.querySelector<HTMLElement>(containerSelector);
      if (dropdownContainer && dropdownContainer.offsetParent !== null) listbox = dropdownContainer;
    }
  }
  if (!listbox) {
    const popupContainers = document.querySelectorAll(".rw-popup-container");
    if (popupContainers.length > 0) listbox = popupContainers[popupContainers.length - 1];
  }
  if (!listbox) {
    await dispatchClickSequence(trigger);
    return false;
  }
  const menuList = listbox.querySelector(".pcty-input-select__menu-list") || listbox;
  let options = [];
  const titledOptions = menuList.querySelectorAll("div[title]");
  if (titledOptions.length > 0) options = Array.from(titledOptions);else {
    const ownedListId = control.getAttribute("aria-owns");
    if (ownedListId) {
      const ownedList = document.getElementById(ownedListId);
      if (ownedList) options = Array.from(ownedList.querySelectorAll("li"));
    }
    if (options.length === 0) options = Array.from(menuList.querySelectorAll("ul li, div[role='option']"));
  }
  const optionLabels = options.map(option => option.getAttribute("title")?.trim() || option.textContent?.trim() || "");
  let matchedIndex = -1;
  if (values.length > 0) for (const candidateValue of values) {
    const matchingIndices = optionLabels.flatMap((label, index) => {
      const optionElement = options[index];
      const isDisabled = optionElement.hasAttribute("disabled") || optionElement.getAttribute("aria-disabled") === "true" || !!optionElement.closest('[aria-disabled="true"], [hidden]');
      return isDisabled ? [] : (useExactMatch ? matchesAnyCandidate(label, [candidateValue]) : isMatched(label, candidateValue)) ? [index] : [];
    });
    if ((matchedIndex = matchingIndices.length === 1 ? matchingIndices[0] : -1) !== -1) break;
  }
  if (matchedIndex === -1) {
    await dispatchClickSequence(trigger);
    return false;
  }
  {
    const selectedOption = options[matchedIndex];
    selectedOption.scrollIntoView({
      block: "center"
    });
    await delay(50);
    await dispatchClickSequence(selectedOption);
    await delay(100);
    const finalReadback = readSelectCommittedValue(control);
    const committedValue = finalReadback.value;
    const isCommitted = !!(committedValue && (useExactMatch ? matchesAnyCandidate(committedValue, values) : values.some(expectedValue => isMatched(committedValue, expectedValue))));
    console.info("[Paylocity][Select] committed readback", {
      controlId: control.id || "unknown",
      stage: "after_selection",
      source: finalReadback.source,
      hasCommittedValue: !!committedValue,
      committed: isCommitted
    });
    return isCommitted;
  }
}
export async function fillPaylocityEducationDegreeObtained(section, values) {
  if (!section) return false;
  const dropdownTrigger = await waitForSelector(section, 'div[data-for*="Obtained"]');
  if (!dropdownTrigger) return false;
  dropdownTrigger.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(100);
  const degreeList = await waitForSelector(section, 'ul[id*="educationHistory.degreeId"]');
  if (!degreeList) return false;
  const options = Array.from(degreeList.querySelectorAll("li"));
  if (options.length === 0) return false;
  const candidateValues = (values ?? []).map(value => String(value).trim()).filter(Boolean);
  let matchedOption = null;
  for (const candidate of candidateValues) {
    const matchIndex = options.findIndex(option => isMatched(option.textContent?.trim() || "", candidate));
    if (matchIndex !== -1) {
      matchedOption = options[matchIndex];
      break;
    }
  }
  return !!matchedOption && (matchedOption.click(), await delay(100), true);
}
export async function fillPaylocityEducationGraduationDate(section, dateValue) {
  if (!section) return false;
  const dateInput = await waitForSelector(section, 'input[id*="txt-educationHistory-graduationDate"]');
  return !!dateInput && (await fillPaylocityDateField(dateInput, dateValue));
}
export async function fillSearchBoxInputField(input, values, allowMultiple = false) {
  if (!input || !values || values.length === 0) return;
  const candidateValues = values.map(value => String(value).trim()).filter(Boolean);
  for (const candidate of candidateValues) {
    input.focus();
    await delay(50);
    input.value = candidate;
    triggerEvents(input, ["input", "change"]);
    await delay(100);
    const popup = document.querySelector('.rw-popup-container, [role="listbox"]');
    if (popup) {
      const options = Array.from(popup.querySelectorAll('li, [role="option"]'));
      const matchedOption = options.find(option => isMatched(option.textContent?.trim() || "", candidate));
      if (matchedOption) await dispatchClickSequence(matchedOption);else {
        input.dispatchEvent(new KeyboardEvent("keydown", {
          key: "Enter",
          keyCode: 13,
          bubbles: true
        }));
        await delay(100);
      }
    }
    if (!allowMultiple) break;
  }
  input.blur();
  await delay(100);
}
export async function fillListboxButtonField(button, values) {
  if (!button || !values || values.length === 0) return;
  button.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(200);
  const listbox = document.querySelector('[role="listbox"]');
  if (!listbox) return;
  const options = Array.from(listbox.querySelectorAll('[role="option"]'));
  let isSelected = false;
  for (const value of values) {
    const matchedOption = options.find(option => isMatched(option.textContent?.trim() || "", value));
    if (matchedOption) {
      await dispatchClickSequence(matchedOption);
      isSelected = true;
      break;
    }
  }
  await dispatchClickSequence(button);
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const fileInput = findResumeFileInput();
  if (!fileInput) return;
  const dataTransfer = await fetchPdfAsBlob(resumeInfo);
  if (dataTransfer) {
    await uploadFiles(fileInput, dataTransfer, updateFieldRequiredStatus, updateFilledProgress);
    await delay(500);
  }
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const coverLetterSlot = getCoverLetterElements();
  if (!coverLetterSlot.input || !coverLetterSlot.triggerButton) return false;
  const isCleared = await clearUploadedCoverLetter();
  if (!isCleared) return false;
  await uploadFiles(coverLetterSlot.input, await fetchCoverLetterPdfAsBlob(coverLetter), updateFieldRequiredStatus, updateFilledProgress, "Cover Letter");
  const expectedFileName = `${coverLetter.coverLetterName}.pdf`.toLowerCase();
  return await waitForCondition(() => {
    const currentSlot = getCoverLetterElements();
    const uploadedName = currentSlot.uploadedFileName?.textContent?.trim().toLowerCase() || "";
    return uploadedName.includes(expectedFileName) || !!uploadedName && !!currentSlot.removeButton;
  }, {
    timeout: 5000,
    interval: 100,
    observeTarget: coverLetterSlot.section || document.body
  });
}
function normalizeSkill(value) {
  return `${value ?? ""}`.trim().toLowerCase();
}
function getSkillsInput() {
  return document.getElementById("info.skills");
}
function getSkillsTagsContainer(input) {
  return input.closest(".react-tagsinput");
}
function readSkillTags(container) {
  return Array.from(container.querySelectorAll(".react-tagsinput-tag")).map(tag => {
    const removeText = tag.querySelector(".react-tagsinput-remove")?.textContent || "";
    const tagText = tag.textContent || "";
    return removeText && tagText.endsWith(removeText) ? tagText.slice(0, -removeText.length).trim() : tagText.trim();
  }).filter(Boolean);
}
function setNativeInputValue(input, value) {
  const inputPrototype = input.ownerDocument?.defaultView?.HTMLInputElement?.prototype || (typeof HTMLInputElement !== "undefined" ? HTMLInputElement.prototype : undefined);
  const nativeValueSetter = inputPrototype ? Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set : undefined;
  const previousValue = input.value;
  if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
  const valueTracker = input._valueTracker;
  valueTracker?.setValue?.(previousValue);
}
function enterSkillTag(input, skill) {
  input.focus();
  input.dispatchEvent(new Event("focusin", {
    bubbles: true,
    composed: true
  }));
  setNativeInputValue(input, skill);
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
  const enterKeyInit = {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
    cancelable: true,
    composed: true
  };
  for (const eventType of ["keydown", "keypress", "keyup"]) input.dispatchEvent(typeof KeyboardEvent === "function" ? new KeyboardEvent(eventType, enterKeyInit) : new Event(eventType, {
    bubbles: true,
    cancelable: true
  }));
}
async function waitForSkillCommitted(skill) {
  const normalizedSkill = normalizeSkill(skill);
  for (let attempt = 0; attempt < SKILL_READBACK_POLL_ATTEMPTS; attempt += 1) {
    const input = getSkillsInput();
    const container = input ? getSkillsTagsContainer(input) : null;
    if (container && readSkillTags(container).some(tag => normalizeSkill(tag) === normalizedSkill)) return true;
    await delay(SKILL_READBACK_POLL_INTERVAL_MS);
  }
  return false;
}
export async function fillSkills(skills) {
  const uniqueSkills = Array.from(new Map((skills ?? []).flatMap(skillEntry => `${skillEntry ?? ""}`.split(",")).map(part => part.trim()).filter(Boolean).map(skill => [normalizeSkill(skill), skill])).values());
  const input = getSkillsInput();
  const container = input ? getSkillsTagsContainer(input) : null;
  if (!input || !container) {
    console.warn("[Paylocity][Skills] fill failed", {
      reason: input ? "container_not_found" : "input_not_found",
      requestedCount: uniqueSkills.length
    });
    return false;
  }
  if (uniqueSkills.length === 0) {
    console.info("[Paylocity][Skills] fill skipped", {
      reason: "empty_skill_list"
    });
    return false;
  }
  console.info("[Paylocity][Skills] fill start", {
    requestedCount: uniqueSkills.length,
    existingCount: readSkillTags(container).length
  });
  let committedCount = 0;
  for (const [itemIndex, skillName] of uniqueSkills.entries()) {
    const liveInput = getSkillsInput();
    const liveContainer = liveInput ? getSkillsTagsContainer(liveInput) : null;
    const alreadyPresent = !!liveContainer && readSkillTags(liveContainer).some(tag => normalizeSkill(tag) === normalizeSkill(skillName));
    if (alreadyPresent) {
      committedCount += 1;
      continue;
    }
    let isCommitted = false;
    for (let attempt = 1; attempt <= SKILL_COMMIT_ATTEMPTS; attempt += 1) {
      const attemptInput = getSkillsInput();
      const attemptContainer = attemptInput ? getSkillsTagsContainer(attemptInput) : null;
      if (!attemptInput || !attemptContainer) {
        console.warn("[Paylocity][Skills] item failed", {
          reason: attemptInput ? "container_replaced" : "input_replaced",
          itemIndex,
          requestedCount: uniqueSkills.length,
          attempt
        });
        break;
      }
      attemptContainer.click();
      enterSkillTag(attemptInput, skillName);
      if (isCommitted = await waitForSkillCommitted(skillName)) {
        committedCount += 1;
        break;
      }
      setNativeInputValue(attemptInput, "");
      attemptInput.dispatchEvent(new Event("input", {
        bubbles: true,
        composed: true
      }));
      console.warn("[Paylocity][Skills] commit readback failed", {
        itemIndex,
        requestedCount: uniqueSkills.length,
        attempt
      });
    }
  }
  const isComplete = committedCount === uniqueSkills.length;
  console.info("[Paylocity][Skills] fill complete", {
    requestedCount: uniqueSkills.length,
    committedCount,
    missingCount: uniqueSkills.length - committedCount,
    complete: isComplete
  });
  return isComplete;
}
export async function preclickAddButtons() {
  const addWorkHistoryButton = getFirstOrderedNodeSafe("//div[contains(@class, 'section-wrapper')]//button[contains(@data-automation-id, 'AddWorkHistory')]") as HTMLButtonElement;
  const workHistorySection = addWorkHistoryButton?.closest(".section-wrapper");
  const addEducationButton = getFirstOrderedNodeSafe("//div[contains(@class, 'section-wrapper')]//button[contains(@data-automation-id, 'AddEducation')]") as HTMLButtonElement;
  const educationSection = addEducationButton?.closest(".section-wrapper");
  if (workHistorySection) {
    await deleteAllWorkHistorySections();
    await delay(100);
    let workHistoryCount = countWorkHistorySections();
    if (workHistoryCount === 0) {
      await addWorkHistorySection();
      await delay(150);
      workHistoryCount = countWorkHistorySections();
      await waitForCondition(isLoadingCleared, {
        timeout: 500,
        observeTarget: document.body
      });
    } else console.warn(`Failed to delete all employment sections, remaining: ${workHistoryCount}`);
  }
  if (educationSection) {
    const profileEducationCount = useProfileStore.getState().userProfile?.profile?.education?.length || 0;
    await deleteAllEducationSections();
    await delay(100);
    let educationCount = countEducationSections();
    if (educationCount === 0 && profileEducationCount > 0) {
      await addEducationSection();
      await delay(150);
      educationCount = countEducationSections();
      await waitForCondition(isLoadingCleared, {
        timeout: 500,
        observeTarget: document.body
      });
    } else if (educationCount > profileEducationCount) console.warn(`Failed to delete all education sections, remaining: ${educationCount}`);
  }
}
async function deleteAllWorkHistorySections() {
  await deleteSectionsUntilEmpty(countWorkHistorySections, findDeleteWorkHistoryButton);
}
function findDeleteWorkHistoryButton() {
  return getFirstOrderedNodeSafe("//button[contains(@data-automation-id, 'btn-delete-workhistory') or contains(@data-automationid, 'btn-delete-workhistory') or contains(normalize-space(.), 'Delete This Work History') or contains(normalize-space(.), 'Delete This Employment History')]");
}
async function deleteAllEducationSections() {
  await deleteSectionsUntilEmpty(countEducationSections, findDeleteEducationButton);
}
async function deleteSectionsUntilEmpty(getCount, findDeleteButton) {
  let currentCount = getCount();
  let deleteButton = findDeleteButton();
  while (deleteButton && currentCount > 0) {
    deleteButton.click();
    await waitForCondition(() => getCount() < currentCount, {
      timeout: 1000,
      observeTarget: document.body
    });
    const nextCount = getCount();
    if (nextCount >= currentCount) break;
    currentCount = nextCount;
    deleteButton = findDeleteButton();
  }
}
function findDeleteEducationButton() {
  return getFirstOrderedNodeSafe("//button[contains(@data-automation-id, 'btn-delete-educationhistory') or contains(normalize-space(.), 'Delete This Education History')]");
}
async function addWorkHistorySection() {
  const addButton = getFirstOrderedNodeSafe("//div[contains(@class, 'section-wrapper')]//button[contains(@data-automation-id, 'AddWorkHistory')]") as HTMLButtonElement;
  if (addButton) {
    addButton.click();
    await delay(200);
  }
}
async function addEducationSection() {
  const addButton = getFirstOrderedNodeSafe("//div[contains(@class, 'section-wrapper')]//button[contains(@data-automation-id, 'AddEducation')]") as HTMLButtonElement;
  if (addButton) {
    addButton.click();
    await delay(200);
  }
}
function countWorkHistorySections() {
  return getOrderedNodesSafe("//div[contains(@class, 'work-history-group')]").length;
}
function countEducationSections() {
  return getOrderedNodesSafe("//div[contains(@class, 'education-history-group')]").length;
}
export async function expandFormFromProfile(options = {}) {
  const {
    expandEducation = true,
    expandEmployment = true
  } = (options as any);
  const profile = useProfileStore.getState().userProfile?.profile;
  if (profile) {
    await expandSectionsToTarget({
      getCurrentCount: countEducationSections,
      getTargetCount: () => profile.education?.length || 0,
      addSection: addEducationSection,
      enabled: expandEducation,
      settleDelay: 150,
      waitTimeout: 500
    });
    await expandSectionsToTarget({
      getCurrentCount: countWorkHistorySections,
      getTargetCount: () => profile.workExperience?.length || 0,
      addSection: addWorkHistorySection,
      enabled: expandEmployment,
      settleDelay: 150,
      waitTimeout: 500
    });
  }
}
export async function expandForm(profile) {
  await expandSectionsToTarget({
    getCurrentCount: countEducationSections,
    getTargetCount: () => profile.education?.length || 0,
    addSection: addEducationSection,
    settleDelay: 200,
    waitTimeout: 1500
  });
  await expandSectionsToTarget({
    getCurrentCount: countWorkHistorySections,
    getTargetCount: () => profile.workExperience?.length || 0,
    addSection: addWorkHistorySection,
    settleDelay: 200,
    waitTimeout: 1500
  });
}
async function expandSectionsToTarget({
  getCurrentCount,
  getTargetCount,
  addSection,
  enabled = true,
  settleDelay,
  waitTimeout
}) {
  if (!enabled) return;
  const targetCount = getTargetCount();
  let currentCount = getCurrentCount();
  while (currentCount < targetCount) {
    await addSection();
    await delay(settleDelay);
    await waitForCondition(isLoadingCleared, {
      timeout: waitTimeout,
      observeTarget: document.body
    });
    await delay(100);
    const nextCount = getCurrentCount();
    if (nextCount === currentCount) break;
    currentCount = nextCount;
  }
}
export async function blurPage() {
  const mainElement = document.querySelector("main") || document.body;
  mainElement.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(100);
}
async function typeCharacters(input, text, initialValue = "") {
  let typedValue = initialValue;
  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    const keyCode = character.charCodeAt(0);
    input.dispatchEvent(new KeyboardEvent("keydown", {
      key: character,
      keyCode,
      code: `Digit${character}`,
      bubbles: true,
      cancelable: true
    }));
    typedValue += character;
    if (i === text.length - 1 || !/^(?:date|datetime-local|month|time|week)$/i.test(input.type)) input.value = typedValue;
    input.dispatchEvent(new KeyboardEvent("keyup", {
      key: character,
      keyCode,
      code: `Digit${character}`,
      bubbles: true,
      cancelable: true
    }));
    await delay(200);
  }
}
export async function fillAvailableToStartField(input, dateValue) {
  if (!input) return;
  const date = dayjs(dateValue);
  if (!date.isValid()) return;
  const formattedDate = date.format("YYYY-MM-DD");
  input.click();
  await delay(200);
  input.focus();
  await delay(200);
  input.value = "";
  input.select();
  await delay(200);
  await typeCharacters(input, formattedDate, "");
  triggerEvents(input, ["change"]);
  await delay(200);
  input.blur();
  await delay(200);
  await blurPage();
}
export async function fillPaylocityDateField(input, dateValue) {
  if (input instanceof HTMLInputElement) {
    const dateFormat = inferPaylocityDateFormat(input);
    if (!dateFormat) {
      console.warn("[Paylocity][Date] fill skipped: unsupported format", {
        controlId: input.id,
        controlType: input.getAttribute("type") || input.type || null,
        placeholder: input.getAttribute("placeholder") || input.placeholder || null
      });
      return false;
    }
    const formattedValue = formatPaylocityDateValue(dateValue, dateFormat);
    if (!formattedValue) {
      console.warn("[Paylocity][Date] fill skipped: invalid source date", {
        controlId: input.id,
        dateFormat,
        source: summarizePaylocityDateValue(dateValue)
      });
      return false;
    }
    console.info("[Paylocity][Date] fill start", {
      controlId: input.id,
      controlType: input.getAttribute("type") || input.type || null,
      placeholder: input.getAttribute("placeholder") || input.placeholder || null,
      dateFormat,
      source: summarizePaylocityDateValue(dateValue),
      target: summarizePaylocityDateValue(formattedValue)
    });
    await fillDefaultInputField(input, formattedValue);
    await delay(50);
    const readbackValue = input.value?.trim() || "";
    const isCommitted = readbackValue === formattedValue && input.isConnected !== false && !input.matches(":disabled") && !input.readOnly && input.getAttribute("aria-invalid") !== "true" && input.checkValidity();
    console.info("[Paylocity][Date] fill readback", {
      controlId: input.id,
      dateFormat,
      committed: isCommitted,
      value: summarizePaylocityDateValue(readbackValue)
    });
    return isCommitted;
  }
  console.warn("[Paylocity][Date] fill skipped: target is not an input");
  return false;
}
export function isLoadingCleared() {
  const loadingIndicators = document.querySelectorAll('[data-automation-id*="loading"], .loading, .spinner, [aria-busy="true"]');
  return loadingIndicators.length === 0;
}
export async function waitPageClean() {
  await waitForCondition(isLoadingCleared, {
    timeout: 3000,
    observeTarget: document.body
  });
  await delay(200);
}
export function submitHandler(autofillSnapshot, rules = [], answer) {
  const submitSnapshot = getFormSnapshot(rules);
  const falconData = buildFalconAutofillAnswerPairData(answer);
  const {
    education: submitEducation,
    employment: submitEmployment,
    ...submitRest
  } = submitSnapshot;
  const {
    education: autofillEducation,
    employment: autofillEmployment,
    ...autofillRest
  } = autofillSnapshot;
  sendAutofillAnswerPairEvent({
    formUrl: useUrlStore.getState().currentTabUrl,
    autofillSnapshot: autofillRest,
    submitSnapshot: submitRest,
    additionalAutofillData: {
      education: autofillEducation,
      employment: autofillEmployment
    },
    additionalSubmitData: {
      education: submitEducation,
      employment: submitEmployment
    },
    ...(falconData ? {
      extraData: {
        falcon: falconData
      }
    } : {}),
    source: "paylocity"
  });
}
