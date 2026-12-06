var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getIcimsSearchDropdownTrigger",
    () => getIcimsSearchDropdownTrigger
  ),
  parcelHelpers.export(
    exports,
    "getIcimsSearchDropdownContainer",
    () => getIcimsSearchDropdownContainer
  ),
  parcelHelpers.export(
    exports,
    "discardIcimsSearchGeneration",
    () => discardIcimsSearchGeneration
  ),
  parcelHelpers.export(
    exports,
    "getIcimsSearchDropdownOptionItems",
    () => getIcimsSearchDropdownOptionItems
  ),
  parcelHelpers.export(
    exports,
    "hasIcimsSearchDropdownNoResults",
    () => hasIcimsSearchDropdownNoResults
  ),
  parcelHelpers.export(
    exports,
    "getIcimsSearchDropdownLoading",
    () => getIcimsSearchDropdownLoading
  ),
  parcelHelpers.export(exports, "openIcimsSearchDropdown", () => openIcimsSearchDropdown),
  parcelHelpers.export(
    exports,
    "getIcimsSearchSelectIdentities",
    () => getIcimsSearchSelectIdentities
  ),
  parcelHelpers.export(
    exports,
    "captureIcimsProfileOptionsCandidates",
    () => captureIcimsProfileOptionsCandidates
  ),
  parcelHelpers.export(
    exports,
    "captureFreshIcimsSearchCandidates",
    () => captureFreshIcimsSearchCandidates
  ),
  parcelHelpers.export(
    exports,
    "commitExactIcimsSearchCandidate",
    () => commitExactIcimsSearchCandidate
  ),
  parcelHelpers.export(
    exports,
    "commitExactIcimsProfileOptionCandidate",
    () => commitExactIcimsProfileOptionCandidate
  ),
  parcelHelpers.export(
    exports,
    "clearIcimsSearchSelectAndVerify",
    () => clearIcimsSearchSelectAndVerify
  );
var _messaging = require("@plasmohq/messaging"),
  _utils = require("./utils"),
  _cancellation = require("~contents/methods/cancellation");
function getIcimsSearchDropdownTrigger(select) {
  let trigger = select?.nextElementSibling;
  return trigger?.id?.trim() ? trigger : null
}
function getIcimsSearchDropdownContainer(trigger) {
  let triggerId = trigger?.id?.trim();
  if (!triggerId) return null;
  let ownerDoc = trigger.ownerDocument ?? ("undefined" == typeof document ? null : document),
    container = ownerDoc?.getElementById(`${triggerId}_ctnr`) ?? trigger.nextElementSibling;
  return container
}
let OPEN_DROPDOWN_TIMEOUT_MS = 500,
  SEARCH_SETTLE_TIMEOUT_MS = 650,
  VISIBLE_OPTION_TIMEOUT_MS = 5e3,
  COMMIT_READBACK_TIMEOUT_MS = 500,
  POLL_INTERVAL_MS = 20,
  STABLE_SIGNATURE_POLLS = 3,
  MAX_CANDIDATES = 25,
  SELECTED_VALUE_SELECTOR = ':scope > [data-value], [data-selected-value], [aria-selected="true"][data-value], [aria-selected="true"][data-selected-value]',
  searchGenerationBySelect = new WeakMap,
  generationListenersBySelect = new WeakMap;
function normalizeText(text) {
  return (text ?? "").replace(/\s+/g, " ").trim()
}
function beginSearchGeneration(select) {
  generationListenersBySelect.get(select)?.cleanup(),
    generationListenersBySelect.delete(select);
  let nextToken = (searchGenerationBySelect.get(select) ?? 0) + 1;
  return searchGenerationBySelect.set(select, nextToken), nextToken
}
function isCurrentSearchGeneration(select, token) {
  return searchGenerationBySelect.get(select) === token
}
function releaseGenerationListeners(select, token) {
  let listenerEntry = generationListenersBySelect.get(select);
  listenerEntry?.token === token && (listenerEntry.cleanup(),
    generationListenersBySelect.delete(select))
}
function watchUserInteraction(generation, trigger) {
  let{ select: select, container: container, input: input, token: token } = generation,
    handleUserInteraction = event => {
      event.isTrusted && (generation.invalidated = true,
        releaseGenerationListeners(select, token))
    },
    targets = [select, trigger, container, input],
    eventTypes = ["keydown", "input", "change", "click", "pointerdown", "pointerup"];
  for (let target of targets)
    for (let eventType of eventTypes)
      target.addEventListener(eventType, handleUserInteraction, true);
  generationListenersBySelect.set(select, {
    token: token,
    cleanup: () => {
      for (let listenedTarget of targets)
        for (let listenedEventType of eventTypes)
          listenedTarget.removeEventListener(listenedEventType, handleUserInteraction, true)
    }
  })
}
function discardIcimsSearchGeneration(generation) {
  generation.invalidated = true,
    releaseGenerationListeners(generation.select, generation.token)
}
function invalidateSearchGeneration(select) {
  generationListenersBySelect.get(select)?.cleanup(),
    generationListenersBySelect.delete(select),
    searchGenerationBySelect.set(select, (searchGenerationBySelect.get(select) ?? 0) + 1)
}
function uniqueItems(items) {
  return Array.from(new Set(items))
}
function getDropdownListItems(container) {
  return uniqueItems([
    ...Array.from(container.querySelectorAll('[aria-live="polite"] ul li')),
    ...Array.from(container.querySelectorAll("ul > li"))
  ])
}
function getIcimsSearchDropdownOptionItems(container) {
  return getDropdownListItems(container)
    .filter(item => {
      let text = normalizeText(item.textContent);
      return !!text && "no results" !== text.toLowerCase()
    })
}
function hasIcimsSearchDropdownNoResults(container) {
  return getDropdownListItems(container)
    .some(item => "no results" === normalizeText(item.textContent).toLowerCase())
}
function getIcimsSearchDropdownLoading(container) {
  return container.querySelector('[aria-live="polite"] .dropdown-loading')
    ?? container.querySelector(".dropdown-loading")
}
function isDropdownLoading(container) {
  let loadingIndicator = getIcimsSearchDropdownLoading(container);
  return !!loadingIndicator && !loadingIndicator.classList.contains("hide")
}
async function openIcimsSearchDropdown(select) {
  (0, _cancellation.checkpoint)();
  let trigger = getIcimsSearchDropdownTrigger(select);
  if (!trigger) return { status: "unavailable" };
  (0, _utils.triggerEvents)(trigger, ["mousedown", "mouseup", "click"]);
  let deadline = Date.now() + OPEN_DROPDOWN_TIMEOUT_MS;
  for (; Date.now() <= deadline;) {
    let container = getIcimsSearchDropdownContainer(trigger),
      input = container?.querySelector("input");
    if (container && input) return {
      status: "opened",
      context: { $container: container, $input: input, $trigger: trigger }
    };
    await (0, _cancellation.cancellableDelay)(POLL_INTERVAL_MS)
  }
  return { status: "unavailable" }
}
function getIcimsSearchSelectIdentities(element) {
  return Array.from(new Set([
      element.getAttribute("data-value"),
      element.getAttribute("data-selected-value"),
      element.getAttribute("title"),
      element.textContent
    ].map(identity => normalizeText(identity).toLowerCase())
    .filter(Boolean)))
}
function getOptionValue(option) {
  for (let attributeName of ["data-value", "data-selected-value", "dropdown-value", "value"]) {
    let attributeValue = normalizeText(option.getAttribute(attributeName));
    if (attributeValue) return attributeValue
  }
  return ""
}
function readOptionCandidate(option) {
  let value = getOptionValue(option),
    text = normalizeText(option.textContent);
  return value && text && "no results" !== text.toLowerCase() ? { value: value, text: text } : null
}
function collectDropdownCandidates(container) {
  let candidates = [], seenKeys = new Set;
  for (let item of getIcimsSearchDropdownOptionItems(container)) {
    let candidate = readOptionCandidate(item);
    if (!candidate) continue;
    let candidateKey = JSON.stringify([candidate.value, candidate.text]);
    if (!seenKeys.has(candidateKey)
      && (seenKeys.add(candidateKey),
        candidates.push(candidate),
        candidates.length >= MAX_CANDIDATES)) break
  }
  return candidates
}
function snapshotDropdown(container) {
  let nodes = getDropdownListItems(container),
    signature = JSON.stringify({
      noResults: hasIcimsSearchDropdownNoResults(container),
      options: getIcimsSearchDropdownOptionItems(container)
        .map(item => ({ value: getOptionValue(item), text: normalizeText(item.textContent) }))
    });
  return { signature: signature, nodes: nodes }
}
function hasDropdownSnapshotChanged(previousSnapshot, nextSnapshot) {
  return previousSnapshot.signature !== nextSnapshot.signature
    || previousSnapshot.nodes.length !== nextSnapshot.nodes.length
    || previousSnapshot.nodes.some((node, index) => node !== nextSnapshot.nodes[index])
}
function getDropdownSignature(container) {
  return snapshotDropdown(container).signature
}
function setNativeInputValue(input, value) {
  let prototype = Object.getPrototypeOf(input),
    valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  valueDescriptor?.set ? valueDescriptor.set.call(input, value) : input.value = value
}
function typeIntoSearchInput(input, text) {
  input.focus(),
    setNativeInputValue(input, ""),
    input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true }));
  let typedText = "";
  for (let character of text)
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: character })),
      setNativeInputValue(input, typedText += character),
      input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
      input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, cancelable: true, key: character }));
  input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }))
}
async function searchIcimsProfileOptions(request) {
  return await (0, _messaging.sendToBackground)({ name: "searchIcimsProfileOptions", body: request })
}
async function selectIcimsProfileOption(request) {
  return await (0, _messaging.sendToBackground)({ name: "selectIcimsProfileOption", body: request })
}
function sanitizeCandidates(rawCandidates) {
  if (!Array.isArray(rawCandidates) || rawCandidates.length > MAX_CANDIDATES) return null;
  let candidates = [], seenKeys = new Set;
  for (let rawCandidate of rawCandidates) {
    if (!rawCandidate || "object" != typeof rawCandidate || Array.isArray(rawCandidate)) return null;
    let candidateKeys = Object.keys(rawCandidate);
    if (2 !== candidateKeys.length || !candidateKeys.includes("value") || !candidateKeys.includes("text")) return null;
    let rawValue = rawCandidate.value, rawText = rawCandidate.text;
    if ("string" != typeof rawValue || "string" != typeof rawText) return null;
    let value = normalizeText(rawValue),
      text = normalizeText(rawText);
    if (!value || value.length > 256 || !text || text.length > 512) return null;
    let candidateKey = JSON.stringify([value, text]);
    seenKeys.has(candidateKey) || (seenKeys.add(candidateKey),
      candidates.push({ value: value, text: text }))
  }
  return candidates
}
async function captureIcimsProfileOptionsCandidates(select, searchText, searchOptions = searchIcimsProfileOptions) {
  let searchResponse;
  (0, _cancellation.checkpoint)();
  let searchInput = normalizeText(searchText);
  if (!select?.id || !searchInput) return { status: "unavailable" };
  let token = beginSearchGeneration(select),
    trigger = getIcimsSearchDropdownTrigger(select),
    container = trigger ? getIcimsSearchDropdownContainer(trigger) : null,
    input = container?.querySelector("input");
  if (!trigger || !container || !input) return { status: "unavailable" };
  let generation = {
    token: token,
    select: select,
    container: container,
    input: input,
    searchInput: searchInput,
    candidates: [],
    invalidated: false
  };
  watchUserInteraction(generation, trigger);
  try {
    searchResponse = await searchOptions({ selectId: select.id, searchInput: searchInput })
  } catch {
    return releaseGenerationListeners(select, token),
      console.warn("[IcimsProfileOptions] search failed"),
      { status: "unavailable" }
  }
  if ((0, _cancellation.checkpoint)(),
    !isCurrentSearchGeneration(select, token) || generation.invalidated)
    return generation.invalidated = true,
      releaseGenerationListeners(select, token),
      { status: "invalidated" };
  if (searchResponse?.status === "failure")
    return releaseGenerationListeners(select, token),
      console.warn("[IcimsProfileOptions] search failed", { reason: searchResponse.reason }),
      { status: "unavailable" };
  let candidates = sanitizeCandidates(searchResponse?.candidates);
  return !candidates
    || searchResponse?.status === "ready" && 0 === candidates.length
    || searchResponse?.status === "no-results" && candidates.length > 0
    ? (releaseGenerationListeners(select, token),
      console.warn("[IcimsProfileOptions] invalid candidate response"),
      { status: "unavailable" })
    : (generation.candidates = candidates,
      console.info("[IcimsProfileOptions] search completed", {
        fieldType: select.id.endsWith("CandProfileFields.School") ? "school" : "major",
        candidateCount: candidates.length
      }),
      { status: searchResponse.status, generation: generation })
}
async function captureFreshIcimsSearchCandidates(select, searchText) {
  let searchInput = normalizeText(searchText);
  if (!select || !searchInput) return { status: "unavailable" };
  let token = beginSearchGeneration(select),
    openResult = await openIcimsSearchDropdown(select);
  if (!isCurrentSearchGeneration(select, token)) return { status: "invalidated" };
  if ("unavailable" === openResult.status) return openResult;
  let{ $container: container, $input: input, $trigger: trigger } = openResult.context,
    generation = {
      token: token,
      select: select,
      container: container,
      input: input,
      searchInput: searchInput,
      candidates: [],
      invalidated: false
    },
    initialSnapshot = snapshotDropdown(container),
    isObserving = false,
    hasResultsChanged = false,
    sawLoadingStart = false,
    wasLoading = isDropdownLoading(container),
    updateObservedState = () => {
      if (!isObserving) return;
      let isLoadingNow = isDropdownLoading(container);
      isLoadingNow && !wasLoading && (sawLoadingStart = true),
        wasLoading = isLoadingNow,
        hasDropdownSnapshotChanged(initialSnapshot, snapshotDropdown(container)) && (hasResultsChanged = true)
    };
  watchUserInteraction(generation, trigger);
  let observer = new MutationObserver(() => {
    updateObservedState()
  });
  observer.observe(
    container,
    { attributes: true, childList: true, characterData: true, subtree: true }
  );
  let isCaptured = false;
  try {
    isObserving = true, typeIntoSearchInput(input, searchInput);
    let deadline = Date.now() + SEARCH_SETTLE_TIMEOUT_MS,
      lastSignature = "",
      stablePollCount = 0;
    for (; Date.now() <= deadline;) {
      if (!isCurrentSearchGeneration(select, token) || generation.invalidated) return generation.invalidated = true, { status: "invalidated" };
      updateObservedState();
      let isStillLoading = isDropdownLoading(container);
      if (!hasResultsChanged || isStillLoading) {
        stablePollCount = 0,
          await (0, _cancellation.cancellableDelay)(POLL_INTERVAL_MS);
        continue
      }
      let hasNoResults = hasIcimsSearchDropdownNoResults(container),
        optionItems = getIcimsSearchDropdownOptionItems(container);
      if (!hasNoResults && 0 === optionItems.length) {
        stablePollCount = 0,
          await (0, _cancellation.cancellableDelay)(POLL_INTERVAL_MS);
        continue
      }
      let signature = getDropdownSignature(container);
      if (signature === lastSignature ? stablePollCount += 1 : (lastSignature = signature, stablePollCount = 1),
        stablePollCount >= STABLE_SIGNATURE_POLLS)
        return generation.candidates = collectDropdownCandidates(container),
          isCaptured = true,
          {
            status: hasNoResults && 0 === optionItems.length ? "no-results" : "ready",
            generation: generation
          };
      await (0, _cancellation.cancellableDelay)(POLL_INTERVAL_MS)
    }
    if (!isCurrentSearchGeneration(select, token) || generation.invalidated) return { status: "invalidated" };
    return hasResultsChanged || sawLoadingStart ? { status: "timeout" } : { status: "stale" }
  } finally {
    observer.disconnect(),
      isCaptured || releaseGenerationListeners(select, token)
  }
}
function isSameCandidate(candidate, otherCandidate) {
  return candidate.value === otherCandidate.value && candidate.text === otherCandidate.text
}
function getSelectedValueNodes(root) {
  let nodes = [root, ...Array.from(root.querySelectorAll(SELECTED_VALUE_SELECTOR))];
  return Array.from(new Set(nodes))
}
function readSelectedCandidates(select) {
  let candidates = [],
    selectedOptions = Array.from(select.selectedOptions ?? []);
  for (let option of selectedOptions) {
    let nativeCandidate = { value: normalizeText(option.value), text: normalizeText(option.text) };
    nativeCandidate.value && nativeCandidate.text && candidates.push(nativeCandidate)
  }
  let fakeSelected = select.id ? document.getElementById(`${select.id}_fakeSelected_icimsDropdown`) : null,
    nextSibling = select.nextElementSibling;
  for (let displayRoot of [fakeSelected, nextSibling])
    if (displayRoot) for (let node of getSelectedValueNodes(displayRoot)) {
      let displayCandidate = readOptionCandidate(node);
      displayCandidate && candidates.push(displayCandidate)
    }
  return candidates
}
function hasVisibleSelectionText(select, expectedText) {
  let ownerDoc = select.ownerDocument ?? ("undefined" == typeof document ? null : document),
    fakeSelected = select.id ? ownerDoc?.getElementById(`${select.id}_fakeSelected_icimsDropdown`) : null,
    nextSibling = select.nextElementSibling;
  return [fakeSelected, nextSibling].some(displayElement => normalizeText(displayElement?.textContent) === expectedText)
}
function hasExactNativeSelection(select, candidate) {
  let selectedOptions = Array.from(select.selectedOptions ?? []);
  return 1 === selectedOptions.length
    && normalizeText(selectedOptions[0].value) === candidate.value
    && normalizeText(selectedOptions[0].text) === candidate.text
}
function getCurrentDropdownContainer(generation) {
  let trigger = generation.select.nextElementSibling;
  return trigger?.id ? document.getElementById(`${trigger.id}_ctnr`) : null
}
async function commitExactIcimsSearchCandidate(generation, candidate) {
  try {
    if (generation.invalidated
      || !isCurrentSearchGeneration(generation.select, generation.token)
      || !generation.candidates.some(knownCandidate => isSameCandidate(knownCandidate, candidate))) return false;
    let container = getCurrentDropdownContainer(generation);
    if (!container || container !== generation.container) return false;
    let matchingItems = getIcimsSearchDropdownOptionItems(container)
      .filter(item => {
        let itemCandidate = readOptionCandidate(item);
        return !!itemCandidate && isSameCandidate(itemCandidate, candidate)
      });
    if (1 !== matchingItems.length) return false;
    (0, _utils.triggerEvents)(matchingItems[0], ["focus", "mousedown", "mouseup", "click"]);
    let deadline = Date.now() + COMMIT_READBACK_TIMEOUT_MS;
    for (; Date.now() <= deadline && !generation.invalidated && isCurrentSearchGeneration(generation.select, generation.token);) {
      if (readSelectedCandidates(generation.select)
        .some(selectedCandidate => isSameCandidate(selectedCandidate, candidate))) return true;
      await (0, _cancellation.cancellableDelay)(POLL_INTERVAL_MS)
    }
    return false
  } finally {
    releaseGenerationListeners(generation.select, generation.token)
  }
}
async function commitExactIcimsProfileOptionCandidate(generation, candidate, selectOption = selectIcimsProfileOption) {
  let logCommitFailure = (reason, details = {}) => {
    console.info(`[IcimsProfileOptions] candidate commit failed ${JSON.stringify({
      fieldType: generation.select.id.endsWith("CandProfileFields.School") ? "school" : "major",
      reason: reason,
      ...details
    })}`)
  };
  try {
    let selectResult;
    let{ select: select, input: input } = generation;
    if (generation.invalidated
      || !isCurrentSearchGeneration(select, generation.token)
      || !generation.candidates.some(knownCandidate => isSameCandidate(knownCandidate, candidate)))
      return logCommitFailure("invalid-generation-or-candidate"), false;
    let container = getCurrentDropdownContainer(generation);
    if (!container || container !== generation.container) return logCommitFailure("stale-container"), false;
    let trigger = getIcimsSearchDropdownTrigger(select);
    if (!trigger) return logCommitFailure("missing-trigger"), false;
    (0, _utils.triggerEvents)(trigger, ["mousedown", "mouseup", "click"]),
      typeIntoSearchInput(input, generation.searchInput);
    let searchDeadline = Date.now() + VISIBLE_OPTION_TIMEOUT_MS,
      matchedOption = null;
    for (; Date.now() <= searchDeadline;) {
      if (generation.invalidated || !isCurrentSearchGeneration(select, generation.token)) return false;
      let matchingItems = getIcimsSearchDropdownOptionItems(container)
        .filter(item => normalizeText(item.textContent) === candidate.text);
      if (matchingItems.length > 1) return logCommitFailure("ambiguous-visible-options", { matchingOptionCount: matchingItems.length }),
        false;
      if (1 === matchingItems.length) {
        matchedOption = matchingItems[0];
        break
      }
      await (0, _cancellation.cancellableDelay)(POLL_INTERVAL_MS)
    }
    if (!matchedOption) return logCommitFailure("missing-visible-option"), false;
    try {
      selectResult = await selectOption({ selectId: select.id, candidate: candidate })
    } catch {
      selectResult = { status: "failure", reason: "uncommitted" }
    }
    "selected" !== selectResult.status && matchedOption.click();
    let readbackDeadline = Date.now() + COMMIT_READBACK_TIMEOUT_MS;
    for (; Date.now() <= readbackDeadline;) {
      if (generation.invalidated || !isCurrentSearchGeneration(select, generation.token)) return false;
      if (hasExactNativeSelection(select, candidate) && hasVisibleSelectionText(select, candidate.text)) return true;
      await (0, _cancellation.cancellableDelay)(POLL_INTERVAL_MS)
    }
    return logCommitFailure("uncommitted-readback", {
      mainWorldStatus: selectResult.status,
      mainWorldReason: "failure" === selectResult.status ? selectResult.reason : undefined,
      nativeSelectionMatched: hasExactNativeSelection(select, candidate),
      visibleSelectionMatched: hasVisibleSelectionText(select, candidate.text)
    }),
      false
  } finally {
    releaseGenerationListeners(generation.select, generation.token)
  }
}
function isPlaceholderSelection(text, value) {
  let normalizedText = normalizeText(text).toLowerCase(),
    normalizedValue = normalizeText(value);
  return !normalizedText && !normalizedValue
    || /^(?:[-\u2014\u2013]\s*)?(?:make a selection|please select(?: an option)?|select one|choose(?: an option)?)(?:\s*[-\u2014\u2013])?$/.test(normalizedText)
}
function hasNonPlaceholderSelection(root) {
  return getSelectedValueNodes(root)
    .some(node => {
      let candidate = readOptionCandidate(node);
      return !!candidate && !isPlaceholderSelection(candidate.text, candidate.value)
    })
}
function isSelectionDisplayCleared(displayElement) {
  if (!displayElement) return true;
  if (hasNonPlaceholderSelection(displayElement)) return false;
  let text = normalizeText(displayElement.textContent);
  return !text || isPlaceholderSelection(text, "")
}
function isSearchSelectCleared(select) {
  let selectedOptions = Array.from(select.selectedOptions ?? []);
  if (1 !== selectedOptions.length || !isPlaceholderSelection(selectedOptions[0].text, selectedOptions[0].value)) return false;
  let fakeSelected = select.id ? document.getElementById(`${select.id}_fakeSelected_icimsDropdown`) : null,
    nextSibling = select.nextElementSibling;
  return isSelectionDisplayCleared(fakeSelected) && isSelectionDisplayCleared(nextSibling)
}
async function clearIcimsSearchSelectAndVerify(select) {
  if (!select || select.multiple) return false;
  invalidateSearchGeneration(select);
  let options = Array.from(select.options ?? []),
    placeholderIndex = options.findIndex(option => isPlaceholderSelection(option.text, option.value));
  if (placeholderIndex < 0) return false;
  options.forEach((currentOption, index) => {
    currentOption.selected = index === placeholderIndex
  }),
    select.selectedIndex = placeholderIndex,
    select.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    select.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }));
  let deadline = Date.now() + COMMIT_READBACK_TIMEOUT_MS;
  for (; Date.now() <= deadline;) {
    if (isSearchSelectCleared(select)) return true;
    await (0, _cancellation.cancellableDelay)(POLL_INTERVAL_MS)
  }
  return false
}
