import { sendToBackground } from "../../platform/messaging";
import { triggerEvents } from "./utils";
import { checkpoint, cancellableDelay } from "../../fill/methods/cancellation";
import { OPEN_DROPDOWN_TIMEOUT_MS, SEARCH_SETTLE_TIMEOUT_MS, VISIBLE_OPTION_TIMEOUT_MS, COMMIT_READBACK_TIMEOUT_MS, POLL_INTERVAL_MS, STABLE_SIGNATURE_POLLS, SELECTED_VALUE_SELECTOR, EVENT_TYPES } from "../../constants/sites/icims";
import { MAX_CANDIDATES } from "../../constants/sites/shared";
export function getIcimsSearchDropdownTrigger(select) {
  const trigger = select?.nextElementSibling;
  return trigger?.id?.trim() ? trigger : null;
}
export function getIcimsSearchDropdownContainer(trigger) {
  const triggerId = trigger?.id?.trim();
  if (!triggerId) return null;
  const ownerDoc = trigger.ownerDocument ?? (typeof document === "undefined" ? null : document);
  const container = ownerDoc?.getElementById(`${triggerId}_ctnr`) ?? trigger.nextElementSibling;
  return container;
}
const searchGenerationBySelect = new WeakMap();
const generationListenersBySelect = new WeakMap();
function normalizeText(text) {
  return (text ?? "").replace(/\s+/g, " ").trim();
}
function beginSearchGeneration(select) {
  generationListenersBySelect.get(select)?.cleanup();
  generationListenersBySelect.delete(select);
  const nextToken = (searchGenerationBySelect.get(select) ?? 0) + 1;
  searchGenerationBySelect.set(select, nextToken);
  return nextToken;
}
function isCurrentSearchGeneration(select, token) {
  return searchGenerationBySelect.get(select) === token;
}
function releaseGenerationListeners(select, token) {
  const listenerEntry = generationListenersBySelect.get(select);
  if (listenerEntry?.token === token) {
    listenerEntry.cleanup();
    generationListenersBySelect.delete(select);
  }
}
function watchUserInteraction(generation, trigger) {
  const {
    select,
    container,
    input,
    token
  } = generation;
  const handleUserInteraction = event => {
    if (event.isTrusted) {
      generation.invalidated = true;
      releaseGenerationListeners(select, token);
    }
  };
  const targets = [select, trigger, container, input];
  for (const target of targets) for (const eventType of EVENT_TYPES) target.addEventListener(eventType, handleUserInteraction, true);
  generationListenersBySelect.set(select, {
    token,
    cleanup: () => {
      for (const listenedTarget of targets) for (const listenedEventType of EVENT_TYPES) listenedTarget.removeEventListener(listenedEventType, handleUserInteraction, true);
    }
  });
}
export function discardIcimsSearchGeneration(generation) {
  generation.invalidated = true;
  releaseGenerationListeners(generation.select, generation.token);
}
function invalidateSearchGeneration(select) {
  generationListenersBySelect.get(select)?.cleanup();
  generationListenersBySelect.delete(select);
  searchGenerationBySelect.set(select, (searchGenerationBySelect.get(select) ?? 0) + 1);
}
function uniqueItems(items) {
  return Array.from(new Set(items));
}
function getDropdownListItems(container) {
  return uniqueItems([...Array.from(container.querySelectorAll('[aria-live="polite"] ul li')), ...Array.from(container.querySelectorAll("ul > li"))]);
}
export function getIcimsSearchDropdownOptionItems(container) {
  return getDropdownListItems(container).filter(item => {
    const text = normalizeText(item.textContent);
    return !!text && text.toLowerCase() !== "no results";
  });
}
export function hasIcimsSearchDropdownNoResults(container) {
  return getDropdownListItems(container).some(item => normalizeText(item.textContent).toLowerCase() === "no results");
}
export function getIcimsSearchDropdownLoading(container) {
  return container.querySelector('[aria-live="polite"] .dropdown-loading') ?? container.querySelector(".dropdown-loading");
}
function isDropdownLoading(container) {
  const loadingIndicator = getIcimsSearchDropdownLoading(container);
  return !!loadingIndicator && !loadingIndicator.classList.contains("hide");
}
export async function openIcimsSearchDropdown(select) {
  checkpoint();
  const trigger = getIcimsSearchDropdownTrigger(select);
  if (!trigger) return {
    status: "unavailable"
  };
  triggerEvents(trigger, ["mousedown", "mouseup", "click"]);
  const deadline = Date.now() + OPEN_DROPDOWN_TIMEOUT_MS;
  while (Date.now() <= deadline) {
    const container = getIcimsSearchDropdownContainer(trigger);
    const input = container?.querySelector("input");
    if (container && input) return {
      status: "opened",
      context: {
        $container: container,
        $input: input,
        $trigger: trigger
      }
    };
    await cancellableDelay(POLL_INTERVAL_MS);
  }
  return {
    status: "unavailable"
  };
}
export function getIcimsSearchSelectIdentities(element) {
  return Array.from(new Set([element.getAttribute("data-value"), element.getAttribute("data-selected-value"), element.getAttribute("title"), element.textContent].map(identity => normalizeText(identity).toLowerCase()).filter(Boolean)));
}
function getOptionValue(option) {
  for (const attributeName of ["data-value", "data-selected-value", "dropdown-value", "value"]) {
    const attributeValue = normalizeText(option.getAttribute(attributeName));
    if (attributeValue) return attributeValue;
  }
  return "";
}
function readOptionCandidate(option) {
  const value = getOptionValue(option);
  const text = normalizeText(option.textContent);
  return value && text && text.toLowerCase() !== "no results" ? {
    value,
    text
  } : null;
}
function collectDropdownCandidates(container) {
  const candidates = [];
  const seenKeys = new Set();
  for (const item of getIcimsSearchDropdownOptionItems(container)) {
    const candidate = readOptionCandidate(item);
    if (!candidate) continue;
    const candidateKey = JSON.stringify([candidate.value, candidate.text]);
    if (!seenKeys.has(candidateKey) && (seenKeys.add(candidateKey), candidates.push(candidate), candidates.length >= MAX_CANDIDATES)) break;
  }
  return candidates;
}
function snapshotDropdown(container) {
  const nodes = getDropdownListItems(container);
  const signature = JSON.stringify({
    noResults: hasIcimsSearchDropdownNoResults(container),
    options: getIcimsSearchDropdownOptionItems(container).map(item => ({
      value: getOptionValue(item),
      text: normalizeText(item.textContent)
    }))
  });
  return {
    signature,
    nodes
  };
}
function hasDropdownSnapshotChanged(previousSnapshot, nextSnapshot) {
  return previousSnapshot.signature !== nextSnapshot.signature || previousSnapshot.nodes.length !== nextSnapshot.nodes.length || previousSnapshot.nodes.some((node, index) => node !== nextSnapshot.nodes[index]);
}
function getDropdownSignature(container) {
  return snapshotDropdown(container).signature;
}
function setNativeInputValue(input, value) {
  const prototype = Object.getPrototypeOf(input);
  const valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  if (valueDescriptor?.set) valueDescriptor.set.call(input, value);else input.value = value;
}
function typeIntoSearchInput(input, text) {
  input.focus();
  setNativeInputValue(input, "");
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  let typedText = "";
  for (const character of text) {
    input.dispatchEvent(new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: character
    }));
    setNativeInputValue(input, typedText += character);
    input.dispatchEvent(new Event("input", {
      bubbles: true,
      cancelable: true
    }));
    input.dispatchEvent(new KeyboardEvent("keyup", {
      bubbles: true,
      cancelable: true,
      key: character
    }));
  }
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
}
async function searchIcimsProfileOptions(request) {
  return await sendToBackground({
    name: "searchIcimsProfileOptions",
    body: request
  });
}
async function selectIcimsProfileOption(request) {
  return await sendToBackground({
    name: "selectIcimsProfileOption",
    body: request
  });
}
function sanitizeCandidates(rawCandidates) {
  if (!Array.isArray(rawCandidates) || rawCandidates.length > MAX_CANDIDATES) return null;
  const candidates = [];
  const seenKeys = new Set();
  for (const rawCandidate of rawCandidates) {
    if (!rawCandidate || typeof rawCandidate !== "object" || Array.isArray(rawCandidate)) return null;
    const candidateKeys = Object.keys(rawCandidate);
    if (candidateKeys.length !== 2 || !candidateKeys.includes("value") || !candidateKeys.includes("text")) return null;
    const rawValue = rawCandidate.value;
    const rawText = rawCandidate.text;
    if (typeof rawValue !== "string" || typeof rawText !== "string") return null;
    const value = normalizeText(rawValue);
    const text = normalizeText(rawText);
    if (!value || value.length > 256 || !text || text.length > 512) return null;
    const candidateKey = JSON.stringify([value, text]);
    if (!seenKeys.has(candidateKey)) {
      seenKeys.add(candidateKey);
      candidates.push({
        value,
        text
      });
    }
  }
  return candidates;
}
export async function captureIcimsProfileOptionsCandidates(select, searchText, searchOptions = searchIcimsProfileOptions) {
  let searchResponse;
  checkpoint();
  const searchInput = normalizeText(searchText);
  if (!select?.id || !searchInput) return {
    status: "unavailable"
  };
  const token = beginSearchGeneration(select);
  const trigger = getIcimsSearchDropdownTrigger(select);
  const container = trigger ? getIcimsSearchDropdownContainer(trigger) : null;
  const input = container?.querySelector("input");
  if (!trigger || !container || !input) return {
    status: "unavailable"
  };
  const generation = {
    token,
    select,
    container,
    input,
    searchInput,
    candidates: [],
    invalidated: false
  };
  watchUserInteraction(generation, trigger);
  try {
    searchResponse = await searchOptions({
      selectId: select.id,
      searchInput
    });
  } catch {
    releaseGenerationListeners(select, token);
    console.warn("[IcimsProfileOptions] search failed");
    return {
      status: "unavailable"
    };
  }
  checkpoint();
  if (!isCurrentSearchGeneration(select, token) || generation.invalidated) {
    generation.invalidated = true;
    releaseGenerationListeners(select, token);
    return {
      status: "invalidated"
    };
  }
  if (searchResponse?.status === "failure") {
    releaseGenerationListeners(select, token);
    console.warn("[IcimsProfileOptions] search failed", {
      reason: searchResponse.reason
    });
    return {
      status: "unavailable"
    };
  }
  const candidates = sanitizeCandidates(searchResponse?.candidates);
  return !candidates || searchResponse?.status === "ready" && candidates.length === 0 || searchResponse?.status === "no-results" && candidates.length > 0 ? (releaseGenerationListeners(select, token), console.warn("[IcimsProfileOptions] invalid candidate response"), {
    status: "unavailable"
  }) : (generation.candidates = candidates, console.info("[IcimsProfileOptions] search completed", {
    fieldType: select.id.endsWith("CandProfileFields.School") ? "school" : "major",
    candidateCount: candidates.length
  }), {
    status: searchResponse.status,
    generation
  });
}
export async function captureFreshIcimsSearchCandidates(select, searchText) {
  const searchInput = normalizeText(searchText);
  if (!select || !searchInput) return {
    status: "unavailable"
  };
  const token = beginSearchGeneration(select);
  const openResult = await openIcimsSearchDropdown(select);
  if (!isCurrentSearchGeneration(select, token)) return {
    status: "invalidated"
  };
  if (openResult.status === "unavailable") return openResult;
  const {
    $container: container,
    $input: input,
    $trigger: trigger
  } = openResult.context;
  const generation = {
    token,
    select,
    container,
    input,
    searchInput,
    candidates: [],
    invalidated: false
  };
  const initialSnapshot = snapshotDropdown(container);
  let isObserving = false;
  let hasResultsChanged = false;
  let sawLoadingStart = false;
  let wasLoading = isDropdownLoading(container);
  const updateObservedState = () => {
    if (!isObserving) return;
    const isLoadingNow = isDropdownLoading(container);
    if (isLoadingNow && !wasLoading) sawLoadingStart = true;
    wasLoading = isLoadingNow;
    if (hasDropdownSnapshotChanged(initialSnapshot, snapshotDropdown(container))) hasResultsChanged = true;
  };
  watchUserInteraction(generation, trigger);
  const observer = new MutationObserver(() => {
    updateObservedState();
  });
  observer.observe(container, {
    attributes: true,
    childList: true,
    characterData: true,
    subtree: true
  });
  let isCaptured = false;
  try {
    isObserving = true;
    typeIntoSearchInput(input, searchInput);
    const deadline = Date.now() + SEARCH_SETTLE_TIMEOUT_MS;
    let lastSignature = "";
    let stablePollCount = 0;
    while (Date.now() <= deadline) {
      if (!isCurrentSearchGeneration(select, token) || generation.invalidated) {
        generation.invalidated = true;
        return {
          status: "invalidated"
        };
      }
      updateObservedState();
      const isStillLoading = isDropdownLoading(container);
      if (!hasResultsChanged || isStillLoading) {
        stablePollCount = 0;
        await cancellableDelay(POLL_INTERVAL_MS);
        continue;
      }
      const hasNoResults = hasIcimsSearchDropdownNoResults(container);
      const optionItems = getIcimsSearchDropdownOptionItems(container);
      if (!hasNoResults && optionItems.length === 0) {
        stablePollCount = 0;
        await cancellableDelay(POLL_INTERVAL_MS);
        continue;
      }
      const signature = getDropdownSignature(container);
      if (signature === lastSignature) stablePollCount += 1;else {
        lastSignature = signature;
        stablePollCount = 1;
      }
      if (stablePollCount >= STABLE_SIGNATURE_POLLS) {
        generation.candidates = collectDropdownCandidates(container);
        isCaptured = true;
        return {
          status: hasNoResults && optionItems.length === 0 ? "no-results" : "ready",
          generation
        };
      }
      await cancellableDelay(POLL_INTERVAL_MS);
    }
    if (!isCurrentSearchGeneration(select, token) || generation.invalidated) return {
      status: "invalidated"
    };
    return hasResultsChanged || sawLoadingStart ? {
      status: "timeout"
    } : {
      status: "stale"
    };
  } finally {
    observer.disconnect();
    if (!isCaptured) releaseGenerationListeners(select, token);
  }
}
function isSameCandidate(candidate, otherCandidate) {
  return candidate.value === otherCandidate.value && candidate.text === otherCandidate.text;
}
function getSelectedValueNodes(root) {
  const nodes = [root, ...Array.from(root.querySelectorAll(SELECTED_VALUE_SELECTOR))];
  return Array.from(new Set(nodes));
}
function readSelectedCandidates(select) {
  const candidates = [];
  const selectedOptions = Array.from(select.selectedOptions ?? []);
  for (const option of selectedOptions) {
    const nativeCandidate = {
      value: normalizeText(option.value),
      text: normalizeText(option.text)
    };
    if (nativeCandidate.value && nativeCandidate.text) candidates.push(nativeCandidate);
  }
  const fakeSelected = select.id ? document.getElementById(`${select.id}_fakeSelected_icimsDropdown`) : null;
  const nextSibling = select.nextElementSibling;
  for (const displayRoot of [fakeSelected, nextSibling]) if (displayRoot) for (const node of getSelectedValueNodes(displayRoot)) {
    const displayCandidate = readOptionCandidate(node);
    if (displayCandidate) candidates.push(displayCandidate);
  }
  return candidates;
}
function hasVisibleSelectionText(select, expectedText) {
  const ownerDoc = select.ownerDocument ?? (typeof document === "undefined" ? null : document);
  const fakeSelected = select.id ? ownerDoc?.getElementById(`${select.id}_fakeSelected_icimsDropdown`) : null;
  const nextSibling = select.nextElementSibling;
  return [fakeSelected, nextSibling].some(displayElement => normalizeText(displayElement?.textContent) === expectedText);
}
function hasExactNativeSelection(select, candidate) {
  const selectedOptions = Array.from(select.selectedOptions ?? []);
  return selectedOptions.length === 1 && normalizeText(selectedOptions[0].value) === candidate.value && normalizeText(selectedOptions[0].text) === candidate.text;
}
function getCurrentDropdownContainer(generation) {
  const trigger = generation.select.nextElementSibling;
  return trigger?.id ? document.getElementById(`${trigger.id}_ctnr`) : null;
}
export async function commitExactIcimsSearchCandidate(generation, candidate) {
  try {
    if (generation.invalidated || !isCurrentSearchGeneration(generation.select, generation.token) || !generation.candidates.some(knownCandidate => isSameCandidate(knownCandidate, candidate))) return false;
    const container = getCurrentDropdownContainer(generation);
    if (!container || container !== generation.container) return false;
    const matchingItems = getIcimsSearchDropdownOptionItems(container).filter(item => {
      const itemCandidate = readOptionCandidate(item);
      return !!itemCandidate && isSameCandidate(itemCandidate, candidate);
    });
    if (matchingItems.length !== 1) return false;
    triggerEvents(matchingItems[0], ["focus", "mousedown", "mouseup", "click"]);
    const deadline = Date.now() + COMMIT_READBACK_TIMEOUT_MS;
    while (Date.now() <= deadline && !generation.invalidated && isCurrentSearchGeneration(generation.select, generation.token)) {
      if (readSelectedCandidates(generation.select).some(selectedCandidate => isSameCandidate(selectedCandidate, candidate))) return true;
      await cancellableDelay(POLL_INTERVAL_MS);
    }
    return false;
  } finally {
    releaseGenerationListeners(generation.select, generation.token);
  }
}
export async function commitExactIcimsProfileOptionCandidate(generation, candidate, selectOption = selectIcimsProfileOption) {
  const logCommitFailure = (reason, details = {}) => {
    console.info(`[IcimsProfileOptions] candidate commit failed ${JSON.stringify({
      fieldType: generation.select.id.endsWith("CandProfileFields.School") ? "school" : "major",
      reason,
      ...details
    })}`);
  };
  try {
    let selectResult;
    const {
      select,
      input
    } = generation;
    if (generation.invalidated || !isCurrentSearchGeneration(select, generation.token) || !generation.candidates.some(knownCandidate => isSameCandidate(knownCandidate, candidate))) {
      logCommitFailure("invalid-generation-or-candidate");
      return false;
    }
    const container = getCurrentDropdownContainer(generation);
    if (!container || container !== generation.container) {
      logCommitFailure("stale-container");
      return false;
    }
    const trigger = getIcimsSearchDropdownTrigger(select);
    if (!trigger) {
      logCommitFailure("missing-trigger");
      return false;
    }
    triggerEvents(trigger, ["mousedown", "mouseup", "click"]);
    typeIntoSearchInput(input, generation.searchInput);
    const searchDeadline = Date.now() + VISIBLE_OPTION_TIMEOUT_MS;
    let matchedOption = null;
    while (Date.now() <= searchDeadline) {
      if (generation.invalidated || !isCurrentSearchGeneration(select, generation.token)) return false;
      const matchingItems = getIcimsSearchDropdownOptionItems(container).filter(item => normalizeText(item.textContent) === candidate.text);
      if (matchingItems.length > 1) {
        logCommitFailure("ambiguous-visible-options", {
          matchingOptionCount: matchingItems.length
        });
        return false;
      }
      if (matchingItems.length === 1) {
        matchedOption = matchingItems[0];
        break;
      }
      await cancellableDelay(POLL_INTERVAL_MS);
    }
    if (!matchedOption) {
      logCommitFailure("missing-visible-option");
      return false;
    }
    try {
      selectResult = await selectOption({
        selectId: select.id,
        candidate
      });
    } catch {
      selectResult = {
        status: "failure",
        reason: "uncommitted"
      };
    }
    if (selectResult.status !== "selected") matchedOption.click();
    const readbackDeadline = Date.now() + COMMIT_READBACK_TIMEOUT_MS;
    while (Date.now() <= readbackDeadline) {
      if (generation.invalidated || !isCurrentSearchGeneration(select, generation.token)) return false;
      if (hasExactNativeSelection(select, candidate) && hasVisibleSelectionText(select, candidate.text)) return true;
      await cancellableDelay(POLL_INTERVAL_MS);
    }
    logCommitFailure("uncommitted-readback", {
      mainWorldStatus: selectResult.status,
      mainWorldReason: selectResult.status === "failure" ? selectResult.reason : undefined,
      nativeSelectionMatched: hasExactNativeSelection(select, candidate),
      visibleSelectionMatched: hasVisibleSelectionText(select, candidate.text)
    });
    return false;
  } finally {
    releaseGenerationListeners(generation.select, generation.token);
  }
}
function isPlaceholderSelection(text, value) {
  const normalizedText = normalizeText(text).toLowerCase();
  const normalizedValue = normalizeText(value);
  return !normalizedText && !normalizedValue || /^(?:[-\u2014\u2013]\s*)?(?:make a selection|please select(?: an option)?|select one|choose(?: an option)?)(?:\s*[-\u2014\u2013])?$/.test(normalizedText);
}
function hasNonPlaceholderSelection(root) {
  return getSelectedValueNodes(root).some(node => {
    const candidate = readOptionCandidate(node);
    return !!candidate && !isPlaceholderSelection(candidate.text, candidate.value);
  });
}
function isSelectionDisplayCleared(displayElement) {
  if (!displayElement) return true;
  if (hasNonPlaceholderSelection(displayElement)) return false;
  const text = normalizeText(displayElement.textContent);
  return !text || isPlaceholderSelection(text, "");
}
function isSearchSelectCleared(select) {
  const selectedOptions = Array.from(select.selectedOptions ?? []);
  if (selectedOptions.length !== 1 || !isPlaceholderSelection(selectedOptions[0].text, selectedOptions[0].value)) return false;
  const fakeSelected = select.id ? document.getElementById(`${select.id}_fakeSelected_icimsDropdown`) : null;
  const nextSibling = select.nextElementSibling;
  return isSelectionDisplayCleared(fakeSelected) && isSelectionDisplayCleared(nextSibling);
}
export async function clearIcimsSearchSelectAndVerify(select) {
  if (!select || select.multiple) return false;
  invalidateSearchGeneration(select);
  const options = Array.from(select.options ?? []);
  const placeholderIndex = options.findIndex(option => isPlaceholderSelection(option.text, option.value));
  if (placeholderIndex < 0) return false;
  options.forEach((currentOption, index) => {
    currentOption.selected = index === placeholderIndex;
  });
  select.selectedIndex = placeholderIndex;
  select.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  select.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  const deadline = Date.now() + COMMIT_READBACK_TIMEOUT_MS;
  while (Date.now() <= deadline) {
    if (isSearchSelectCleared(select)) return true;
    await cancellableDelay(POLL_INTERVAL_MS);
  }
  return false;
}
