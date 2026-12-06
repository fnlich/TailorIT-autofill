var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "captureRipplehireLocationCandidates",
    () => captureRipplehireLocationCandidates
  ),
  parcelHelpers.export(
    exports,
    "commitRipplehireLocationCandidate",
    () => commitRipplehireLocationCandidate
  ),
  parcelHelpers.export(
    exports,
    "clearRipplehireLocationTemporaryValue",
    () => clearRipplehireLocationTemporaryValue
  );
var _cancellation = require("../../methods/cancellation");
let BOOTSTRAP_MENU_SELECTOR = "ul.typeahead.dropdown-menu[role=listbox]",
  PAC_CONTAINER_SELECTOR = ".pac-container",
  PAC_INPUT_SELECTOR = "#currentLocation[name=currentLocation].pac-target-input",
  NO_RESULTS_SELECTOR = ".no-results, [data-no-results=true]",
  LOADING_SELECTOR = ".loading, .typeahead-loading, [data-loading=true]",
  MAX_CANDIDATES = 25,
  POLL_INTERVAL_MS = 10,
  SEARCH_TIMEOUT_MS = 3e3,
  COMMIT_TIMEOUT_MS = 1e3,
  SETTLE_DELAY_MS = 100,
  generationByInput = new WeakMap,
  sessionByInput = new WeakMap;
function isCancellationError(error) {
  return error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError
}
function emptyResult(status) {
  return { status: status, candidates: [] }
}
function normalizeText(text) {
  return "string" == typeof text ? text.normalize("NFKC").replace(/\s+/g, " ").trim() : ""
}
function normalizeKey(text) {
  return normalizeText(text).toLowerCase()
}
function getLocationHead(text) {
  return normalizeKey(text).split(",", 1)[0]?.trim() || ""
}
function hasMatchingRow(rows, searchText) {
  let searchHead = getLocationHead(searchText);
  return !!searchHead && rows.some(row => getLocationHead(row.text).startsWith(searchHead))
}
function startSession(input, searchInput) {
  let generation = (generationByInput.get(input) || 0) + 1;
  return generationByInput.set(input, generation),
    sessionByInput.set(
      input,
      { generation: generation, searchInput: searchInput, ownedValues: new Set }
    ),
    generation
}
function endSession(input) {
  generationByInput.set(input, (generationByInput.get(input) || 0) + 1),
    sessionByInput.delete(input)
}
function recordOwnedValue(input, generation, value) {
  let session = sessionByInput.get(input);
  session?.generation === generation && session.ownedValues.add(value)
}
function isSessionCurrent(input, generation, expectedValue) {
  try {
    return generationByInput.get(input) === generation
      && input.ownerDocument.activeElement === input
      && input.value === expectedValue
  } catch {
    return false
  }
}
function getInputWindow(element) {
  return element.ownerDocument?.defaultView || null
}
function isVisible(element) {
  try {
    if (element.hidden || element.getAttribute?.("aria-hidden") === "true") return false;
    let view = element.ownerDocument?.defaultView,
      style = view?.getComputedStyle?.(element);
    if (style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false;
    if ("function" == typeof element.getClientRects) return element.getClientRects().length > 0;
    return true
  } catch {
    return false
  }
}
function isDisabled(element) {
  try {
    return element.getAttribute?.("aria-disabled") === "true"
      || element.getAttribute?.("disabled") !== null
      || element.classList?.contains("disabled") === true
      || element.matches?.(":disabled") === true
  } catch {
    return true
  }
}
function isInteractable(element) {
  try {
    return element.isConnected && isVisible(element) && !isDisabled(element)
  } catch {
    return false
  }
}
function getTypeaheadKind(input) {
  try {
    if (input.matches(PAC_INPUT_SELECTOR)) return "pac";
    if (input.matches("#indiaLocation[name=indiaLocation]")) return "bootstrap"
  } catch {}
  return null
}
function findMenus(doc, kind) {
  let selector = "pac" === kind ? PAC_CONTAINER_SELECTOR : BOOTSTRAP_MENU_SELECTOR;
  return Array.from(doc.querySelectorAll(selector))
}
function observeMenuMutations(doc, kind) {
  let versions = new WeakMap;
  try {
    let MutationObserverCtor = doc.defaultView?.MutationObserver;
    if (!MutationObserverCtor || !doc.documentElement) return { version: () => 0, disconnect: () => undefined };
    let observer = new MutationObserverCtor(mutations => {
      let menus = findMenus(doc, kind);
      for (let mutation of mutations) {
        let target = mutation.target;
        for (let menu of menus)
          (menu === target || menu.contains(target)) && versions.set(menu, (versions.get(menu) || 0) + 1)
      }
    });
    return observer.observe(
      doc.documentElement,
      { attributes: true, childList: true, characterData: true, subtree: true }
    ),
      {
        version: trackedMenu => versions.get(trackedMenu) || 0,
        disconnect: () => observer.disconnect()
      }
  } catch {
    return { version: () => 0, disconnect: () => undefined }
  }
}
function getMenuRowElements(menu, kind) {
  if ("pac" === kind) return Array.from(menu.querySelectorAll?.(".pac-item") || []);
  let listItems = Array.from(menu.querySelectorAll?.("li") || []);
  if (listItems.length > 0) return listItems;
  let options = Array.from(menu.querySelectorAll?.("[role=option]") || []);
  return options.length > 0 ? options : Array.from(menu.querySelectorAll?.("a, button") || [])
}
function getPacItemText(item) {
  try {
    let queryText = normalizeText(item.querySelector?.(".pac-item-query")?.textContent);
    if (!queryText) return normalizeText(item.textContent);
    let parts = [queryText];
    for (let child of Array.from(item.children || [])) {
      if (!child.matches?.("span") || child.matches?.(".pac-icon") || child.matches?.(".pac-item-query"))
        continue;
      let childText = normalizeText(child.textContent);
      childText && !parts.includes(childText) && parts.push(childText)
    }
    return parts.join(", ")
  } catch {
    return ""
  }
}
function getClickTarget(row) {
  try {
    return row.querySelector?.("a, button, [role=option]") || row
  } catch {
    return row
  }
}
function matchSelfOrDescendant(element, selector) {
  return element.matches(selector) ? element : element.querySelector(selector)
}
function isNoResultsText(text) {
  let normalizedText = normalizeText(text);
  return /^(no results?|no matches?)( found| available)?[.!]?$/i.test(normalizedText)
}
function readMenuRows(menu, kind) {
  let rows = [];
  for (let rowElement of getMenuRowElements(menu, kind)) {
    let clickTarget = getClickTarget(rowElement),
      rawText = "string" == typeof rowElement.textContent ? rowElement.textContent : "",
      noResultElement = matchSelfOrDescendant(rowElement, NO_RESULTS_SELECTOR),
      loadingElement = matchSelfOrDescendant(rowElement, LOADING_SELECTOR),
      isNoResultMarker = !!noResultElement && isNoResultsText(noResultElement.textContent),
      isLoadingMarker = !!loadingElement;
    rows.push({
      element: rowElement,
      clickTarget: clickTarget,
      rawText: rawText,
      text: "pac" === kind ? getPacItemText(rowElement) : normalizeText(rawText),
      isNoResultMarker: isNoResultMarker,
      isLoadingMarker: isLoadingMarker,
      eligible: isVisible(rowElement)
        && isVisible(clickTarget)
        && !isDisabled(rowElement)
        && !isDisabled(clickTarget)
        && !isNoResultMarker
        && !isLoadingMarker
    })
  }
  return rows
}
function filterEligibleRows(rows) {
  return rows.filter(row => row.eligible && !!row.text)
}
function snapshotMenu(menu, kind) {
  let allRows = readMenuRows(menu, kind),
    rows = filterEligibleRows(allRows),
    noResultMarkers = Array.from(menu.querySelectorAll(NO_RESULTS_SELECTOR)),
    loadingMarkers = Array.from(menu.querySelectorAll(LOADING_SELECTOR)),
    hasVisibleNoResultMarker = noResultMarkers.some(marker => isVisible(marker) && isNoResultsText(marker.textContent)),
    isLoading = menu.getAttribute?.("aria-busy") === "true" || loadingMarkers.some(isVisible);
  return {
    allRows: allRows,
    rows: rows,
    hasVisibleNoResultMarker: hasVisibleNoResultMarker,
    loading: isLoading,
    fingerprint: JSON.stringify({
      hidden: !isVisible(menu),
      hasVisibleNoResultMarker: hasVisibleNoResultMarker,
      loading: isLoading,
      rows: allRows.map(row => [row.rawText, row.text, row.eligible, row.isNoResultMarker, row.isLoadingMarker])
    })
  }
}
function setNativeInputValue(input, value) {
  try {
    let view = getInputWindow(input),
      InputElementCtor = view?.HTMLInputElement,
      valueSetter = InputElementCtor ? Object.getOwnPropertyDescriptor(InputElementCtor.prototype, "value")?.set : undefined;
    if ("function" != typeof valueSetter) return false;
    return valueSetter.call(input, value), input.value === value
  } catch {
    return false
  }
}
function createEvent(element, eventClassName, eventType, eventInit) {
  try {
    let view = getInputWindow(element),
      EventCtor = view?.[eventClassName] || view?.Event;
    return EventCtor ? new EventCtor(eventType, eventInit) : null
  } catch {
    return null
  }
}
function typeSearchText(input, text) {
  try {
    if (input.focus(), input.ownerDocument.activeElement !== input) return false;
    let keydownEvent = createEvent(
      input,
      "KeyboardEvent",
      "keydown",
      { bubbles: true, key: text.at(-1) || "Unidentified" }
    );
    if (keydownEvent && input.dispatchEvent(keydownEvent),
      !setNativeInputValue(input, text)) return false;
    let inputEvent = createEvent(
      input,
      "InputEvent",
      "input",
      { bubbles: true, composed: true, data: text, inputType: "insertText" }
    );
    if (!inputEvent) return false;
    input.dispatchEvent(inputEvent);
    let keyupEvent = createEvent(input, "KeyboardEvent", "keyup", { bubbles: true, key: text.at(-1) || "Unidentified" });
    return keyupEvent && input.dispatchEvent(keyupEvent),
      input.ownerDocument.activeElement === input
  } catch {
    return false
  }
}
async function waitForCandidateMenu(input, searchText) {
  (0, _cancellation.checkpoint)();
  let previousGeneration = generationByInput.get(input),
    previousSession = sessionByInput.get(input),
    generation = startSession(input, searchText);
  try {
    let doc = input.ownerDocument;
    if (!doc || "string" != typeof searchText) return { status: "failed" };
    let kind = getTypeaheadKind(input);
    if (!kind) return { status: "failed" };
    let initialMenus = findMenus(doc, kind).filter(isVisible),
      initialFingerprints = new Map(initialMenus.map(menu => [menu, snapshotMenu(menu, kind).fingerprint])),
      previousMenu = previousSession
        && previousSession.generation === previousGeneration
        && previousSession.menu
        && initialMenus.includes(previousSession.menu)
        && previousSession.menuFingerprint === initialFingerprints.get(previousSession.menu)
        ? previousSession.menu
        : null,
      mutationTracker = observeMenuMutations(doc, kind);
    try {
      if ((0, _cancellation.checkpoint)(),
        !typeSearchText(input, searchText)
          || (recordOwnedValue(input, generation, searchText),
            (0, _cancellation.checkpoint)(),
            !isSessionCurrent(input, generation, searchText)))
        return { status: "failed" };
      let stableMenu = null,
        stableFingerprint = "",
        stableSince = 0,
        hiddenSince = 0,
        hasMenuChanged = false,
        startTime = Date.now(),
        deadline = startTime + SEARCH_TIMEOUT_MS,
        settleDeadline = deadline + SETTLE_DELAY_MS;
      for (; Date.now() <= settleDeadline + POLL_INTERVAL_MS
        && ((0, _cancellation.checkpoint)(),
          !(!isSessionCurrent(input, generation, searchText) || !hasMenuChanged && Date.now() > deadline));) {
        let visibleMenus = findMenus(doc, kind).filter(isVisible);
        if (visibleMenus.length > 1) break;
        if (1 === visibleMenus.length) {
          hiddenSince = 0;
          let currentMenu = visibleMenus[0],
            snapshot = snapshotMenu(currentMenu, kind),
            fingerprint = snapshot.fingerprint,
            mutationVersion = mutationTracker.version(currentMenu),
            initialFingerprint = initialFingerprints.get(currentMenu),
            hasChanged = undefined === initialFingerprint || initialFingerprint !== fingerprint || mutationVersion > 0;
          if (hasChanged) {
            if (hasMenuChanged = true,
              (currentMenu !== stableMenu || fingerprint !== stableFingerprint)
                && (stableMenu = currentMenu,
                  stableFingerprint = fingerprint,
                  stableSince = Date.now()),
              Date.now() - stableSince >= SETTLE_DELAY_MS && !snapshot.loading) {
              if (snapshot.hasVisibleNoResultMarker && snapshot.rows.length > 0) return (0, _cancellation.checkpoint)(), { status: "failed" };
              if (snapshot.rows.length > 0
                && hasMatchingRow(snapshot.rows, searchText)
                && isSessionCurrent(input, generation, searchText)) {
                (0, _cancellation.checkpoint)();
                let session = sessionByInput.get(input);
                return session?.generation === generation && (session.menu = currentMenu,
                  session.menuFingerprint = snapshot.fingerprint),
                  {
                    status: "ready",
                    menu: currentMenu,
                    rows: snapshot.rows,
                    allRows: snapshot.allRows,
                    generation: generation
                  }
              }
              if (snapshot.hasVisibleNoResultMarker && Date.now() >= settleDeadline && isSessionCurrent(input, generation, searchText))
                return (0, _cancellation.checkpoint)(), { status: "no-results" }
            }
          } else stableMenu = null, stableFingerprint = "", stableSince = 0
        } else {
          stableMenu = null, stableFingerprint = "", stableSince = 0;
          let isPreviousMenuClosed = "bootstrap" === kind && previousMenu && mutationTracker.version(previousMenu) > 0 && !isVisible(previousMenu);
          if (isPreviousMenuClosed) {
            if (hasMenuChanged = true,
              hiddenSince ||= Date.now(),
              Date.now() - hiddenSince >= SETTLE_DELAY_MS) return (0, _cancellation.checkpoint)(), { status: "no-results" }
          } else hiddenSince = 0
        }
        await (0, _cancellation.cancellableDelay)(POLL_INTERVAL_MS)
      }
    } finally {
      mutationTracker.disconnect()
    }
  } catch (error) {
    if (isCancellationError(error)) throw error
  }
  return { status: "failed" }
}
function getCachedReadyMenu(input, searchText) {
  try {
    let session = sessionByInput.get(input),
      kind = getTypeaheadKind(input);
    if (!kind
      || !session?.menu
      || session.generation !== generationByInput.get(input)
      || session.searchInput !== searchText
      || !isSessionCurrent(input, session.generation, searchText))
      return null;
    let visibleMenus = findMenus(input.ownerDocument, kind).filter(isVisible);
    if (1 !== visibleMenus.length || visibleMenus[0] !== session.menu) return null;
    let snapshot = snapshotMenu(session.menu, kind);
    if (snapshot.fingerprint !== session.menuFingerprint
      || snapshot.loading
      || snapshot.hasVisibleNoResultMarker
      || 0 === snapshot.rows.length
      || !hasMatchingRow(snapshot.rows, searchText))
      return null;
    return {
      status: "ready",
      menu: session.menu,
      rows: snapshot.rows,
      allRows: snapshot.allRows,
      generation: session.generation
    }
  } catch {
    return null
  }
}
async function captureRipplehireLocationCandidates(input, searchText) {
  (0, _cancellation.checkpoint)();
  let result = await waitForCandidateMenu(input, searchText);
  if ((0, _cancellation.checkpoint)(), "ready" !== result.status) return emptyResult(result.status);
  let seenTexts = new Set;
  for (let row of result.rows) {
    if ((0, _cancellation.checkpoint)(), seenTexts.has(row.text)) return emptyResult("failed");
    seenTexts.add(row.text)
  }
  return (0, _cancellation.checkpoint)(),
    {
      status: "ready",
      candidates: result.rows.slice(0, MAX_CANDIDATES)
        .map((row, index) => ({ candidate_key: `candidate-${index + 1}`, value: row.text, text: row.text }))
    }
}
function dispatchClickSequence(input, target) {
  let eventSequence = [
    ["PointerEvent", "pointerdown"],
    ["MouseEvent", "mousedown"],
    ["PointerEvent", "pointerup"],
    ["MouseEvent", "mouseup"],
    ["MouseEvent", "click"]
  ];
  try {
    for (let[eventClassName, eventType]of eventSequence) {
      (0, _cancellation.checkpoint)();
      let event = createEvent(input, eventClassName, eventType, {
        bubbles: true,
        cancelable: true,
        composed: true,
        button: 0,
        buttons: eventType.endsWith("down") ? 1 : 0
      });
      if (!event) return false;
      (0, _cancellation.checkpoint)(), target.dispatchEvent(event)
    }
    return true
  } catch (error) {
    if (isCancellationError(error)) throw error;
    return false
  }
}
function selectWithKeyboard(input, rowIndex) {
  let keys = [
    ...Array.from({ length: rowIndex + 1 }, () => ({ key: "ArrowDown", code: "ArrowDown", keyCode: 40 })),
    { key: "Enter", code: "Enter", keyCode: 13 }
  ];
  try {
    for (let{ key: key, code: code, keyCode: keyCode }of keys)
      for (let eventType of ["keydown", "keypress", "keyup"]) {
        (0, _cancellation.checkpoint)();
        let event = createEvent(input, "KeyboardEvent", eventType, {
          bubbles: true,
          cancelable: true,
          composed: true,
          key: key,
          code: code,
          keyCode: keyCode,
          which: keyCode
        });
        if (!event) return false;
        try {
          Object.defineProperty(event, "keyCode", { get: () => keyCode }),
            Object.defineProperty(event, "which", { get: () => keyCode })
        } catch {}
        input.dispatchEvent(event)
      }
    return true
  } catch (error) {
    if (isCancellationError(error)) throw error;
    return false
  }
}
async function commitRipplehireLocationCandidate(input, candidate, searchText) {
  (0, _cancellation.checkpoint)();
  try {
    if ("string" != typeof candidate?.text || !candidate.text || candidate.value !== candidate.text) return false;
    let session = sessionByInput.get(input);
    if (session
      && (session.generation !== generationByInput.get(input)
        || session.searchInput !== searchText
        || !isSessionCurrent(input, session.generation, session.searchInput)))
      return false;
    let menuResult = getCachedReadyMenu(input, searchText) || await waitForCandidateMenu(input, searchText);
    if ((0, _cancellation.checkpoint)(), "ready" !== menuResult.status) return false;
    let matchingRows = menuResult.allRows.filter(row => row.text === candidate.text);
    if (1 !== matchingRows.length
      || !matchingRows[0].eligible
      || !isSessionCurrent(input, menuResult.generation, searchText)
      || ((0, _cancellation.checkpoint)(),
        recordOwnedValue(input, menuResult.generation, candidate.text),
        !dispatchClickSequence(input, matchingRows[0].clickTarget)))
      return false;
    (0, _cancellation.checkpoint)();
    let kind = getTypeaheadKind(input);
    if (!kind) return false;
    let isSelectionCommitted = () => {
      let openMenus = findMenus(input.ownerDocument, kind).filter(isVisible);
      return normalizeText(input.value) === normalizeText(candidate.text) && 0 === openMenus.length
    };
    if ("pac" === kind && !isSelectionCommitted()) {
      let rowIndex = menuResult.rows.indexOf(matchingRows[0]);
      if (rowIndex < 0) return false;
      for (let row of menuResult.rows) recordOwnedValue(input, menuResult.generation, row.text);
      if (!selectWithKeyboard(input, rowIndex)) return false;
      (0, _cancellation.checkpoint)()
    }
    let deadline = Date.now() + COMMIT_TIMEOUT_MS;
    for (; Date.now() <= deadline
      && ((0, _cancellation.checkpoint)(),
        isInteractable(input) && generationByInput.get(input) === menuResult.generation);) {
      if (isSelectionCommitted()) return (0, _cancellation.checkpoint)(),
        isInteractable(input) && generationByInput.get(input) === menuResult.generation;
      await (0, _cancellation.cancellableDelay)(POLL_INTERVAL_MS)
    }
  } catch (error) {
    if (isCancellationError(error)) throw error
  }
  return false
}
async function clearRipplehireLocationTemporaryValue(input, restoreValue = "", signal) {
  let session = sessionByInput.get(input),
    isOwnedValue = !session || session.generation === generationByInput.get(input) && session.ownedValues.has(input.value);
  if (endSession(input),
    signal?.aborted || !isOwnedValue || !setNativeInputValue(input, restoreValue) || signal?.aborted) return;
  let inputEvent = createEvent(input, "InputEvent", "input", {
    bubbles: true,
    composed: true,
    data: restoreValue,
    inputType: "insertReplacementText"
  });
  if (!inputEvent || signal?.aborted || (input.dispatchEvent(inputEvent), signal?.aborted)) return;
  let changeEvent = createEvent(input, "Event", "change", { bubbles: true, composed: true });
  if (!changeEvent || signal?.aborted || (input.dispatchEvent(changeEvent), signal?.aborted)) return;
  let escapeKeydown = createEvent(input, "KeyboardEvent", "keydown", { bubbles: true, key: "Escape" });
  if (escapeKeydown && !signal?.aborted && input.dispatchEvent(escapeKeydown),
    signal?.aborted) return;
  let escapeKeyup = createEvent(input, "KeyboardEvent", "keyup", { bubbles: true, key: "Escape" });
  escapeKeyup && !signal?.aborted && input.dispatchEvent(escapeKeyup),
    signal?.aborted || input.blur()
}
