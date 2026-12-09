import { CancelledError, SkippedError, checkpoint, cancellableDelay } from "../../fill/methods/cancellation";
import { BOOTSTRAP_MENU_SELECTOR, PAC_CONTAINER_SELECTOR, PAC_INPUT_SELECTOR, NO_RESULTS_SELECTOR, LOADING_SELECTOR, POLL_INTERVAL_MS, SEARCH_TIMEOUT_MS, COMMIT_TIMEOUT_MS } from "../../constants/sites/ripplehire";
import { MAX_CANDIDATES, SETTLE_DELAY_MS } from "../../constants/sites/shared";
const generationByInput = new WeakMap();
const sessionByInput = new WeakMap();
function isCancellationError(error) {
  return error instanceof CancelledError || error instanceof SkippedError;
}
function emptyResult(status) {
  return {
    status,
    candidates: []
  };
}
function normalizeText(text) {
  return typeof text === "string" ? text.normalize("NFKC").replace(/\s+/g, " ").trim() : "";
}
function normalizeKey(text) {
  return normalizeText(text).toLowerCase();
}
function getLocationHead(text) {
  return normalizeKey(text).split(",", 1)[0]?.trim() || "";
}
function hasMatchingRow(rows, searchText) {
  const searchHead = getLocationHead(searchText);
  return !!searchHead && rows.some(row => getLocationHead(row.text).startsWith(searchHead));
}
function startSession(input, searchInput) {
  const generation = (generationByInput.get(input) || 0) + 1;
  generationByInput.set(input, generation);
  sessionByInput.set(input, {
    generation,
    searchInput,
    ownedValues: new Set()
  });
  return generation;
}
function endSession(input) {
  generationByInput.set(input, (generationByInput.get(input) || 0) + 1);
  sessionByInput.delete(input);
}
function recordOwnedValue(input, generation, value) {
  const session = sessionByInput.get(input);
  if (session?.generation === generation) session.ownedValues.add(value);
}
function isSessionCurrent(input, generation, expectedValue) {
  try {
    return generationByInput.get(input) === generation && input.ownerDocument.activeElement === input && input.value === expectedValue;
  } catch {
    return false;
  }
}
function getInputWindow(element) {
  return element.ownerDocument?.defaultView || null;
}
function isVisible(element) {
  try {
    if (element.hidden || element.getAttribute?.("aria-hidden") === "true") return false;
    const view = element.ownerDocument?.defaultView;
    const style = view?.getComputedStyle?.(element);
    if (style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false;
    if (typeof element.getClientRects === "function") return element.getClientRects().length > 0;
    return true;
  } catch {
    return false;
  }
}
function isDisabled(element) {
  try {
    return element.getAttribute?.("aria-disabled") === "true" || element.getAttribute?.("disabled") !== null || element.classList?.contains("disabled") === true || element.matches?.(":disabled") === true;
  } catch {
    return true;
  }
}
function isInteractable(element) {
  try {
    return element.isConnected && isVisible(element) && !isDisabled(element);
  } catch {
    return false;
  }
}
function getTypeaheadKind(input) {
  try {
    if (input.matches(PAC_INPUT_SELECTOR)) return "pac";
    if (input.matches("#indiaLocation[name=indiaLocation]")) return "bootstrap";
  } catch {}
  return null;
}
function findMenus(doc, kind) {
  const selector = kind === "pac" ? PAC_CONTAINER_SELECTOR : BOOTSTRAP_MENU_SELECTOR;
  return Array.from(doc.querySelectorAll(selector));
}
function observeMenuMutations(doc, kind) {
  const versions = new WeakMap();
  try {
    const MutationObserverCtor = doc.defaultView?.MutationObserver;
    if (!MutationObserverCtor || !doc.documentElement) return {
      version: () => 0,
      disconnect: () => undefined
    };
    const observer = new MutationObserverCtor(mutations => {
      const menus = findMenus(doc, kind);
      for (const mutation of mutations) {
        const target = mutation.target;
        for (const menu of menus) if (menu === target || menu.contains(target)) versions.set(menu, (versions.get(menu) || 0) + 1);
      }
    });
    observer.observe(doc.documentElement, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true
    });
    return {
      version: trackedMenu => versions.get(trackedMenu) || 0,
      disconnect: () => observer.disconnect()
    };
  } catch {
    return {
      version: () => 0,
      disconnect: () => undefined
    };
  }
}
function getMenuRowElements(menu, kind) {
  if (kind === "pac") return Array.from(menu.querySelectorAll?.(".pac-item") || []);
  const listItems = Array.from(menu.querySelectorAll?.("li") || []);
  if (listItems.length > 0) return listItems;
  const options = Array.from(menu.querySelectorAll?.("[role=option]") || []);
  return options.length > 0 ? options : Array.from(menu.querySelectorAll?.("a, button") || []);
}
function getPacItemText(item) {
  try {
    const queryText = normalizeText(item.querySelector?.(".pac-item-query")?.textContent);
    if (!queryText) return normalizeText(item.textContent);
    const parts = [queryText];
    for (const child of Array.from(item.children || [])) {
      if (!child.matches?.("span") || child.matches?.(".pac-icon") || child.matches?.(".pac-item-query")) continue;
      const childText = normalizeText(child.textContent);
      if (childText && !parts.includes(childText)) parts.push(childText);
    }
    return parts.join(", ");
  } catch {
    return "";
  }
}
function getClickTarget(row) {
  try {
    return row.querySelector?.("a, button, [role=option]") || row;
  } catch {
    return row;
  }
}
function matchSelfOrDescendant(element, selector) {
  return element.matches(selector) ? element : element.querySelector(selector);
}
function isNoResultsText(text) {
  const normalizedText = normalizeText(text);
  return /^(no results?|no matches?)( found| available)?[.!]?$/i.test(normalizedText);
}
function readMenuRows(menu, kind) {
  const rows = [];
  for (const rowElement of getMenuRowElements(menu, kind)) {
    const clickTarget = getClickTarget(rowElement);
    const rawText = typeof rowElement.textContent === "string" ? rowElement.textContent : "";
    const noResultElement = matchSelfOrDescendant(rowElement, NO_RESULTS_SELECTOR);
    const loadingElement = matchSelfOrDescendant(rowElement, LOADING_SELECTOR);
    const isNoResultMarker = !!noResultElement && isNoResultsText(noResultElement.textContent);
    const isLoadingMarker = !!loadingElement;
    rows.push({
      element: rowElement,
      clickTarget,
      rawText,
      text: kind === "pac" ? getPacItemText(rowElement) : normalizeText(rawText),
      isNoResultMarker,
      isLoadingMarker,
      eligible: isVisible(rowElement) && isVisible(clickTarget) && !isDisabled(rowElement) && !isDisabled(clickTarget) && !isNoResultMarker && !isLoadingMarker
    });
  }
  return rows;
}
function filterEligibleRows(rows) {
  return rows.filter(row => row.eligible && !!row.text);
}
function snapshotMenu(menu, kind) {
  const allRows = readMenuRows(menu, kind);
  const rows = filterEligibleRows(allRows);
  const noResultMarkers = Array.from(menu.querySelectorAll(NO_RESULTS_SELECTOR));
  const loadingMarkers = Array.from(menu.querySelectorAll(LOADING_SELECTOR));
  const hasVisibleNoResultMarker = noResultMarkers.some(marker => isVisible(marker) && isNoResultsText(marker.textContent));
  const isLoading = menu.getAttribute?.("aria-busy") === "true" || loadingMarkers.some(isVisible);
  return {
    allRows,
    rows,
    hasVisibleNoResultMarker,
    loading: isLoading,
    fingerprint: JSON.stringify({
      hidden: !isVisible(menu),
      hasVisibleNoResultMarker,
      loading: isLoading,
      rows: allRows.map(row => [row.rawText, row.text, row.eligible, row.isNoResultMarker, row.isLoadingMarker])
    })
  };
}
function setNativeInputValue(input, value) {
  try {
    const view = getInputWindow(input);
    const InputElementCtor = view?.HTMLInputElement;
    const valueSetter = InputElementCtor ? Object.getOwnPropertyDescriptor(InputElementCtor.prototype, "value")?.set : undefined;
    if (typeof valueSetter !== "function") return false;
    valueSetter.call(input, value);
    return input.value === value;
  } catch {
    return false;
  }
}
function createEvent(element, eventClassName, eventType, eventInit) {
  try {
    const view = getInputWindow(element);
    const EventCtor = view?.[eventClassName] || view?.Event;
    return EventCtor ? new EventCtor(eventType, eventInit) : null;
  } catch {
    return null;
  }
}
function typeSearchText(input, text) {
  try {
    input.focus();
    if (input.ownerDocument.activeElement !== input) return false;
    const keydownEvent = createEvent(input, "KeyboardEvent", "keydown", {
      bubbles: true,
      key: text.at(-1) || "Unidentified"
    });
    if (keydownEvent) input.dispatchEvent(keydownEvent);
    if (!setNativeInputValue(input, text)) return false;
    const inputEvent = createEvent(input, "InputEvent", "input", {
      bubbles: true,
      composed: true,
      data: text,
      inputType: "insertText"
    });
    if (!inputEvent) return false;
    input.dispatchEvent(inputEvent);
    const keyupEvent = createEvent(input, "KeyboardEvent", "keyup", {
      bubbles: true,
      key: text.at(-1) || "Unidentified"
    });
    if (keyupEvent) input.dispatchEvent(keyupEvent);
    return input.ownerDocument.activeElement === input;
  } catch {
    return false;
  }
}
async function waitForCandidateMenu(input, searchText) {
  checkpoint();
  const previousGeneration = generationByInput.get(input);
  const previousSession = sessionByInput.get(input);
  const generation = startSession(input, searchText);
  try {
    const doc = input.ownerDocument;
    if (!doc || typeof searchText !== "string") return {
      status: "failed"
    };
    const kind = getTypeaheadKind(input);
    if (!kind) return {
      status: "failed"
    };
    const initialMenus = findMenus(doc, kind).filter(isVisible);
    const initialFingerprints = new Map(initialMenus.map(menu => [menu, snapshotMenu(menu, kind).fingerprint]));
    const previousMenu = previousSession && previousSession.generation === previousGeneration && previousSession.menu && initialMenus.includes(previousSession.menu) && previousSession.menuFingerprint === initialFingerprints.get(previousSession.menu) ? previousSession.menu : null;
    const mutationTracker = observeMenuMutations(doc, kind);
    try {
      checkpoint();
      if (!typeSearchText(input, searchText) || (recordOwnedValue(input, generation, searchText), checkpoint(), !isSessionCurrent(input, generation, searchText))) return {
        status: "failed"
      };
      let stableMenu = null;
      let stableFingerprint = "";
      let stableSince = 0;
      let hiddenSince = 0;
      let hasMenuChanged = false;
      const startTime = Date.now();
      const deadline = startTime + SEARCH_TIMEOUT_MS;
      const settleDeadline = deadline + SETTLE_DELAY_MS;
      while (Date.now() <= settleDeadline + POLL_INTERVAL_MS && (checkpoint(), !(!isSessionCurrent(input, generation, searchText) || !hasMenuChanged && Date.now() > deadline))) {
        const visibleMenus = findMenus(doc, kind).filter(isVisible);
        if (visibleMenus.length > 1) break;
        if (visibleMenus.length === 1) {
          hiddenSince = 0;
          const currentMenu = visibleMenus[0];
          const snapshot = snapshotMenu(currentMenu, kind);
          const fingerprint = snapshot.fingerprint;
          const mutationVersion = mutationTracker.version(currentMenu);
          const initialFingerprint = initialFingerprints.get(currentMenu);
          const hasChanged = initialFingerprint === undefined || initialFingerprint !== fingerprint || mutationVersion > 0;
          if (hasChanged) {
            hasMenuChanged = true;
            if (currentMenu !== stableMenu || fingerprint !== stableFingerprint) {
              stableMenu = currentMenu;
              stableFingerprint = fingerprint;
              stableSince = Date.now();
            }
            if (Date.now() - stableSince >= SETTLE_DELAY_MS && !snapshot.loading) {
              if (snapshot.hasVisibleNoResultMarker && snapshot.rows.length > 0) {
                checkpoint();
                return {
                  status: "failed"
                };
              }
              if (snapshot.rows.length > 0 && hasMatchingRow(snapshot.rows, searchText) && isSessionCurrent(input, generation, searchText)) {
                checkpoint();
                const session = sessionByInput.get(input);
                if (session?.generation === generation) {
                  session.menu = currentMenu;
                  session.menuFingerprint = snapshot.fingerprint;
                }
                return {
                  status: "ready",
                  menu: currentMenu,
                  rows: snapshot.rows,
                  allRows: snapshot.allRows,
                  generation
                };
              }
              if (snapshot.hasVisibleNoResultMarker && Date.now() >= settleDeadline && isSessionCurrent(input, generation, searchText)) {
                checkpoint();
                return {
                  status: "no-results"
                };
              }
            }
          } else {
            stableMenu = null;
            stableFingerprint = "";
            stableSince = 0;
          }
        } else {
          stableMenu = null;
          stableFingerprint = "";
          stableSince = 0;
          const isPreviousMenuClosed = kind === "bootstrap" && previousMenu && mutationTracker.version(previousMenu) > 0 && !isVisible(previousMenu);
          if (isPreviousMenuClosed) {
            hasMenuChanged = true;
            hiddenSince ||= Date.now();
            if (Date.now() - hiddenSince >= SETTLE_DELAY_MS) {
              checkpoint();
              return {
                status: "no-results"
              };
            }
          } else hiddenSince = 0;
        }
        await cancellableDelay(POLL_INTERVAL_MS);
      }
    } finally {
      mutationTracker.disconnect();
    }
  } catch (error) {
    if (isCancellationError(error)) throw error;
  }
  return {
    status: "failed"
  };
}
function getCachedReadyMenu(input, searchText) {
  try {
    const session = sessionByInput.get(input);
    const kind = getTypeaheadKind(input);
    if (!kind || !session?.menu || session.generation !== generationByInput.get(input) || session.searchInput !== searchText || !isSessionCurrent(input, session.generation, searchText)) return null;
    const visibleMenus = findMenus(input.ownerDocument, kind).filter(isVisible);
    if (visibleMenus.length !== 1 || visibleMenus[0] !== session.menu) return null;
    const snapshot = snapshotMenu(session.menu, kind);
    if (snapshot.fingerprint !== session.menuFingerprint || snapshot.loading || snapshot.hasVisibleNoResultMarker || snapshot.rows.length === 0 || !hasMatchingRow(snapshot.rows, searchText)) return null;
    return {
      status: "ready",
      menu: session.menu,
      rows: snapshot.rows,
      allRows: snapshot.allRows,
      generation: session.generation
    };
  } catch {
    return null;
  }
}
export async function captureRipplehireLocationCandidates(input, searchText) {
  checkpoint();
  const result = await waitForCandidateMenu(input, searchText);
  checkpoint();
  if (result.status !== "ready") return emptyResult(result.status);
  const seenTexts = new Set();
  for (const row of result.rows) {
    checkpoint();
    if (seenTexts.has(row.text)) return emptyResult("failed");
    seenTexts.add(row.text);
  }
  checkpoint();
  return {
    status: "ready",
    candidates: result.rows.slice(0, MAX_CANDIDATES).map((row, index) => ({
      candidate_key: `candidate-${index + 1}`,
      value: row.text,
      text: row.text
    }))
  };
}
function dispatchClickSequence(input, target) {
  const eventSequence = [["PointerEvent", "pointerdown"], ["MouseEvent", "mousedown"], ["PointerEvent", "pointerup"], ["MouseEvent", "mouseup"], ["MouseEvent", "click"]];
  try {
    for (const [eventClassName, eventType] of eventSequence) {
      checkpoint();
      const event = createEvent(input, eventClassName, eventType, {
        bubbles: true,
        cancelable: true,
        composed: true,
        button: 0,
        buttons: eventType.endsWith("down") ? 1 : 0
      });
      if (!event) return false;
      checkpoint();
      target.dispatchEvent(event);
    }
    return true;
  } catch (error) {
    if (isCancellationError(error)) throw error;
    return false;
  }
}
function selectWithKeyboard(input, rowIndex) {
  const keys = [...Array.from({
    length: rowIndex + 1
  }, () => ({
    key: "ArrowDown",
    code: "ArrowDown",
    keyCode: 40
  })), {
    key: "Enter",
    code: "Enter",
    keyCode: 13
  }];
  try {
    for (const {
      key,
      code,
      keyCode
    } of keys) for (const eventType of ["keydown", "keypress", "keyup"]) {
      checkpoint();
      const event = createEvent(input, "KeyboardEvent", eventType, {
        bubbles: true,
        cancelable: true,
        composed: true,
        key,
        code,
        keyCode,
        which: keyCode
      });
      if (!event) return false;
      try {
        Object.defineProperty(event, "keyCode", {
          get: () => keyCode
        });
        Object.defineProperty(event, "which", {
          get: () => keyCode
        });
      } catch {}
      input.dispatchEvent(event);
    }
    return true;
  } catch (error) {
    if (isCancellationError(error)) throw error;
    return false;
  }
}
export async function commitRipplehireLocationCandidate(input, candidate, searchText) {
  checkpoint();
  try {
    if (typeof candidate?.text !== "string" || !candidate.text || candidate.value !== candidate.text) return false;
    const session = sessionByInput.get(input);
    if (session && (session.generation !== generationByInput.get(input) || session.searchInput !== searchText || !isSessionCurrent(input, session.generation, session.searchInput))) return false;
    const menuResult = getCachedReadyMenu(input, searchText) || (await waitForCandidateMenu(input, searchText));
    checkpoint();
    if (menuResult.status !== "ready") return false;
    const matchingRows = menuResult.allRows.filter(row => row.text === candidate.text);
    if (matchingRows.length !== 1 || !matchingRows[0].eligible || !isSessionCurrent(input, menuResult.generation, searchText) || (checkpoint(), recordOwnedValue(input, menuResult.generation, candidate.text), !dispatchClickSequence(input, matchingRows[0].clickTarget))) return false;
    checkpoint();
    const kind = getTypeaheadKind(input);
    if (!kind) return false;
    const isSelectionCommitted = () => {
      const openMenus = findMenus(input.ownerDocument, kind).filter(isVisible);
      return normalizeText(input.value) === normalizeText(candidate.text) && openMenus.length === 0;
    };
    if (kind === "pac" && !isSelectionCommitted()) {
      const rowIndex = menuResult.rows.indexOf(matchingRows[0]);
      if (rowIndex < 0) return false;
      for (const row of menuResult.rows) recordOwnedValue(input, menuResult.generation, row.text);
      if (!selectWithKeyboard(input, rowIndex)) return false;
      checkpoint();
    }
    const deadline = Date.now() + COMMIT_TIMEOUT_MS;
    while (Date.now() <= deadline && (checkpoint(), isInteractable(input) && generationByInput.get(input) === menuResult.generation)) {
      if (isSelectionCommitted()) {
        checkpoint();
        return isInteractable(input) && generationByInput.get(input) === menuResult.generation;
      }
      await cancellableDelay(POLL_INTERVAL_MS);
    }
  } catch (error) {
    if (isCancellationError(error)) throw error;
  }
  return false;
}
export async function clearRipplehireLocationTemporaryValue(input, restoreValue = "", signal) {
  const session = sessionByInput.get(input);
  const isOwnedValue = !session || session.generation === generationByInput.get(input) && session.ownedValues.has(input.value);
  endSession(input);
  if (signal?.aborted || !isOwnedValue || !setNativeInputValue(input, restoreValue) || signal?.aborted) return;
  const inputEvent = createEvent(input, "InputEvent", "input", {
    bubbles: true,
    composed: true,
    data: restoreValue,
    inputType: "insertReplacementText"
  });
  if (!inputEvent || signal?.aborted || (input.dispatchEvent(inputEvent), signal?.aborted)) return;
  const changeEvent = createEvent(input, "Event", "change", {
    bubbles: true,
    composed: true
  });
  if (!changeEvent || signal?.aborted || (input.dispatchEvent(changeEvent), signal?.aborted)) return;
  const escapeKeydown = createEvent(input, "KeyboardEvent", "keydown", {
    bubbles: true,
    key: "Escape"
  });
  if (escapeKeydown && !signal?.aborted) input.dispatchEvent(escapeKeydown);
  if (signal?.aborted) return;
  const escapeKeyup = createEvent(input, "KeyboardEvent", "keyup", {
    bubbles: true,
    key: "Escape"
  });
  if (escapeKeyup && !signal?.aborted) input.dispatchEvent(escapeKeyup);
  if (!signal?.aborted) input.blur();
}
