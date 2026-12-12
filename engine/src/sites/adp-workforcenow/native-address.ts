import { sendToBackground } from "../../platform/messaging";
import { cancellableDelay, checkpoint } from "../../fill/methods/cancellation";
import { waitForCondition } from "../../fill/methods/observer";
import { resolveAddressClientSearch } from "../address-client-search";
import { isAdpAddressCountryCompatible, getAdpAddressSearchText, getAdpAddressTargetValue, matchesAdpNativeAddressOption, matchesAdpAddressTargetValue } from "./address";
import { isAdpInputAccepted } from "./field-validation";
import { getAdpSdfCommittedTexts } from "./operations";
import { isAdpWfnDropdown, readAdpWfnDropdownDisplay } from "./wfn-dropdown";
import { ADDRESS_FOCUS_WAIT_MS, ADDRESS_LINE1_ID, ADDRESS_LOOKUP_START_WAIT_MS, ADDRESS_LOOKUP_STARTING_PLACEHOLDER, ADDRESS_OWNER_SELECTOR } from "../../constants/sites/adp-workforcenow";
function isVisible(element) {
  return element.isConnected && element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible";
}
function isEditableInput(input) {
  return isVisible(input) && !input.readOnly && !input.matches(":disabled, [aria-disabled=true], [aria-readonly=true]");
}
export function adpAddressFieldValue(control) {
  if (!control.isConnected) return "";
  if (isAdpWfnDropdown(control)) return readAdpWfnDropdownDisplay(control);
  if (control.tagName === "SDF-SELECT-SIMPLE") return getAdpSdfCommittedTexts(control).find(Boolean) || "";
  if (control instanceof HTMLTextAreaElement) return control.value.trim();
  if (control instanceof HTMLSelectElement) {
    const selectedOption = control.selectedOptions[0];
    return selectedOption?.value && !selectedOption.disabled ? selectedOption.text.trim() : "";
  }
  return control instanceof HTMLInputElement && control.getAttribute("role") !== "combobox" ? control.value.trim() : control.closest(".MDFSelectBox__control")?.querySelector(".MDFSelectBox__single-value")?.textContent?.trim() || "";
}
export function adpAddressCountryValue(owner) {
  const countryLabel = Array.from(owner.querySelectorAll(".mdf-label label")).find(label => /^country\s*\*?$/i.test(label.textContent?.trim() || ""));
  const validatedField = countryLabel?.closest(".mdf-validated-field");
  const countryControl = countryLabel?.control || validatedField?.querySelector('wfn-dropdown-list, sdf-select-simple, select, [role="combobox"]');
  return countryControl instanceof HTMLElement && validatedField?.contains(countryControl) ? adpAddressFieldValue(countryControl) : "";
}
export function currentAdpAddressOwner(owner, ownerParent, streetId) {
  if (owner.isConnected) return owner;
  if (!ownerParent?.isConnected || !streetId) return null;
  const streetInput = ownerParent.ownerDocument.getElementById(streetId);
  const currentOwner = streetInput?.closest(ADDRESS_OWNER_SELECTOR);
  return streetInput instanceof HTMLInputElement && currentOwner?.parentElement === ownerParent && isVisible(streetInput) && (streetInput.classList.contains("pac-target-input") || streetInput.placeholder === "Enter a location") ? currentOwner : null;
}
export function isAdpAddressFieldAccepted(control) {
  return control.getAttribute("aria-invalid") !== "true" && (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement) || control.validity.valid && (!(control instanceof HTMLInputElement) || (control.maxLength < 0 || control.value.length <= control.maxLength) && isAdpInputAccepted(control)));
}
export function currentAdpAddressControl(control, owner) {
  if (control.isConnected && control.closest(ADDRESS_OWNER_SELECTOR) === owner) return control;
  const currentControl = control.id && control.ownerDocument.getElementById(control.id);
  return currentControl instanceof HTMLElement && currentControl.tagName === control.tagName && currentControl.closest(ADDRESS_OWNER_SELECTOR) === owner ? currentControl : null;
}
// 2026-12-11 (TailorIT, engine/README.md "Changes since v4.0"): ADP draws Address Line 1 read-only, "Initializing...",
// while its address lookup starts, which it does once a country is chosen (fixtures/adp/jr7-adp1-personal-blank as
// loaded; jr7-adp1-personal-filled, the country chosen: "pac-target-input", "Enter a location"), and the rules skip a
// read-only box (rules.ts extractTextRule). Read as soon as runPreFillForm had chosen the country, the street was no
// rule, so the lookup never ran (index.ts prepareAddressRules) and a later round typed the street plainly. With a
// country chosen, the rules' first reading now waits at most ADDRESS_LOOKUP_START_WAIT_MS for the box to open; with
// none, or past that, it reads the page as it is, as the reference did. Whether the box is open.
export async function waitForAdpAddressLookup(doc = document) {
  const isStarting = () => {
    const streetInput = doc.getElementById(ADDRESS_LINE1_ID);
    return streetInput instanceof HTMLInputElement && streetInput.readOnly && streetInput.placeholder === ADDRESS_LOOKUP_STARTING_PLACEHOLDER;
  };
  const owner = doc.getElementById(ADDRESS_LINE1_ID)?.closest(ADDRESS_OWNER_SELECTOR);
  if (!isStarting() || !owner || !adpAddressCountryValue(owner)) return !isStarting();
  return waitForCondition(() => !isStarting(), {
    timeout: ADDRESS_LOOKUP_START_WAIT_MS,
    interval: 100,
    observeTarget: owner
  });
}
function getEnabledPacItems(menu) {
  return Array.from(menu.querySelectorAll(".pac-item")).filter(pacItem => isVisible(pacItem) && pacItem.getAttribute("aria-disabled") !== "true");
}
function capturePacMenu(menu) {
  const rows = getEnabledPacItems(menu);
  return {
    menu,
    rows,
    text: rows.map(row => row.textContent ?? "")
  };
}
function isSamePacMenuSnapshot(snapshot, otherSnapshot) {
  return snapshot.menu === otherSnapshot?.menu && snapshot.rows.length === otherSnapshot.rows.length && snapshot.rows.every((row, rowIndex) => row === otherSnapshot.rows[rowIndex] && snapshot.text[rowIndex] === otherSnapshot.text[rowIndex]);
}
function readPacCandidates(snapshot) {
  return snapshot.rows.slice(0, 25).flatMap((row, index) => {
    const queryElement = row.querySelector(".pac-item-query");
    const street = queryElement?.textContent?.trim();
    if (!street) return [];
    const locality = Array.from(row.children).filter(child => child !== queryElement && child.matches("span:not(.pac-icon)")).map(span => span.textContent?.trim()).filter(Boolean).join(", ");
    const candidateText = [street, locality].filter(Boolean).join(", ");
    const candidateKey = `adp-pac-${index + 1}`;
    if (candidateText.length > 512) return [];
    const option = {
      candidate_key: candidateKey,
      value: candidateText.length <= 256 ? candidateText : candidateKey,
      text: candidateText
    };
    return [{
      row,
      index,
      street,
      locality,
      option
    }];
  });
}
function dispatchKeyEvents(target, key, keyCode) {
  for (const eventType of ["keydown", "keypress", "keyup"]) {
    const keyboardEvent = new KeyboardEvent(eventType, {
      key,
      code: key,
      keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true
    });
    Object.defineProperties(keyboardEvent, {
      keyCode: {
        get: () => keyCode
      },
      which: {
        get: () => keyCode
      }
    });
    target.dispatchEvent(keyboardEvent);
  }
}
export async function selectAdpNativeAddress(streetInput, addressTarget, dependentRules, owner) {
  let commitRejection;
  let typedQuery;
  let readyMenuSnapshot;
  let previousMenuSnapshot;
  let readyQuery;
  let retainedCandidateTexts;
  const ownerParent = owner.parentElement;
  const streetId = streetInput.id;
  const getCurrentOwner = () => currentAdpAddressOwner(owner, ownerParent, streetId);
  const initialCountry = adpAddressCountryValue(owner);
  if (!isAdpAddressCountryCompatible(initialCountry, addressTarget.country)) return "unconfirmed";
  const input = currentAdpAddressControl(streetInput, owner);
  const addressLine = addressTarget.addressLine;
  // 2026-12-11 (TailorIT, engine/README.md "Changes since v4.0"; the owner: "write whole address on Address Line1, and
  // select"): the whole address as the profile holds it, street, city and state (address.ts getAdpAddressSearchText),
  // is what the worker types first. The reference handed its backend "street, city, state postal code, country" for its
  // AI to rephrase; the worker types an answer as it is, and ADP's State / Territory option made that "4417
  // Quillfeather Lane, Austin, TX - Texas 78701, United States".
  const searchQuery = getAdpAddressSearchText(addressTarget);
  if (!(input instanceof HTMLInputElement) || !addressLine || !isEditableInput(input)) return "unavailable";
  const ownerDocument = input.ownerDocument;
  const getPacContainers = () => Array.from(ownerDocument.querySelectorAll(".pac-container"));
  const originalValue = input.value;
  const nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (!nativeValueSetter) return "unavailable";
  const readDependentValues = currentOwner => dependentRules.map(rule => {
    const currentControl = currentOwner && rule.$input instanceof HTMLElement && currentAdpAddressControl(rule.$input, currentOwner);
    return currentControl ? adpAddressFieldValue(currentControl) : "";
  });
  let isSelectionApplied = false;
  let hasAttemptedSelection = false;
  let isCommitted = false;
  let wasInputFocusedAtSelection = false;
  let hasUserEdited = false;
  const initiallyVisibleMenus = new Set(getPacContainers().filter(isVisible));
  let baselineRowTexts = new Map();
  let readyCandidateTexts = new Map();
  let queryTypedAt = 0;
  let usedCachedCandidate = false;
  let hasRetainedSelection = false;
  let focusLossCount = 0;
  let handledFocusLossCount = 0;
  let focusRestarts = 0;
  const targetedRuleIndexes = dependentRules.flatMap((dependentRule, ruleIndex) => getAdpAddressTargetValue(dependentRule.label, addressTarget) ? [ruleIndex] : []);
  const isInputIntact = () => !hasUserEdited && currentAdpAddressControl(input, owner) === input && isEditableInput(input) && adpAddressCountryValue(owner) === initialCountry;
  const hasExpectedInputValue = () => isInputIntact() && input.value === (typedQuery ?? originalValue);
  const isInputFocusedWithQuery = () => ownerDocument.activeElement === input && hasExpectedInputValue();
  const isInputValueOwned = () => isInputIntact() && (input.value === originalValue || input.value === typedQuery);
  const isPageFocused = () => !ownerDocument.hidden && ownerDocument.hasFocus();
  // 2026-12-09 (TailorIT, engine/README.md "Changes since v4.0"; the owner: "every element filled and the application
  // completed end to end with no human, in every case, including background tabs and unfocused windows"): the waits for
  // the page's focus share ADDRESS_FOCUS_WAIT_MS, on the clock. The reference waited as long as the run let it (its step
  // cap, six minutes), and a background tab or a window behind another application's gets no focus; past it the address
  // is typed plainly ("unavailable", as where the lookup's box cannot be focused).
  let unfocusedWaitMs = 0;
  const waitForPageFocus = async pauseMs => {
    if (unfocusedWaitMs >= ADDRESS_FOCUS_WAIT_MS) return false;
    const pausedAt = Date.now();
    await cancellableDelay(pauseMs);
    unfocusedWaitMs += Date.now() - pausedAt;
    return true;
  };
  const hasLostFocus = () => handledFocusLossCount !== focusLossCount || !isPageFocused();
  const handleWindowBlur = () => {
    focusLossCount++;
  };
  const handleVisibilityChange = () => {
    if (ownerDocument.hidden) handleWindowBlur();
  };
  const handleUserInput = event => {
    if (event.isTrusted) hasUserEdited = true;
  };
  const writeInputValue = value => {
    nativeValueSetter.call(input, value);
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
  };
  const restoreInputFocus = async () => {
    // 2026-12-09 (TailorIT): at most ADDRESS_FOCUS_WAIT_MS in all (waitForPageFocus).
    while (isInputValueOwned() && !isPageFocused()) if (!(await waitForPageFocus(80))) return false;
    checkpoint();
    if (!isInputValueOwned()) return false;
    if (ownerDocument.activeElement !== input) {
      if (ownerDocument.activeElement !== ownerDocument.body) return false;
      input.focus();
    }
    return isInputValueOwned() && isPageFocused() && ownerDocument.activeElement === input;
  };
  const snapshotPacRowTexts = () => new Map(getPacContainers().flatMap(container => Array.from(container.querySelectorAll(".pac-item"), pacItem => [pacItem, pacItem.textContent ?? ""])));
  const readVisibleMenu = () => {
    const visibleMenus = getPacContainers().filter(isVisible);
    return visibleMenus.length === 1 ? capturePacMenu(visibleMenus[0]) : undefined;
  };
  const readCurrentCandidates = async () => {
    const deadline = Date.now() + 1500;
    while (Date.now() < deadline) {
      await cancellableDelay(80);
      if (hasLostFocus()) return {
        status: "failed",
        candidates: []
      };
      if (!isInputFocusedWithQuery()) return {
        status: "permanent-error",
        candidates: []
      };
      const menuSnapshot = readVisibleMenu();
      const isMenuStable = menuSnapshot && isSamePacMenuSnapshot(menuSnapshot, previousMenuSnapshot);
      previousMenuSnapshot = menuSnapshot;
      if (!isMenuStable) continue;
      const candidates = readPacCandidates(menuSnapshot);
      const isFreshCandidate = ({
        row,
        index
      }) => baselineRowTexts.get(row) !== menuSnapshot.text[index] || retainedCandidateTexts?.get(row) === menuSnapshot.text[index];
      const matchesTarget = ({
        street,
        locality
      }) => matchesAdpNativeAddressOption(street, locality, addressTarget);
      const freshCandidates = candidates.filter(isFreshCandidate);
      if (!initiallyVisibleMenus.has(menuSnapshot.menu) && !freshCandidates.some(matchesTarget)) {
        const matchingCandidates = candidates.filter(matchesTarget);
        if (matchingCandidates.length === 1) {
          if (Date.now() - queryTypedAt < 600) continue;
          freshCandidates.push(matchingCandidates[0]);
          freshCandidates.sort((firstCandidate, secondCandidate) => firstCandidate.index - secondCandidate.index);
          usedCachedCandidate = true;
        }
      }
      if (freshCandidates.length) {
        readyMenuSnapshot = menuSnapshot;
        readyQuery = typedQuery;
        readyCandidateTexts = new Map(freshCandidates.map(({
          row: candidateRow,
          index: candidateIndex
        }) => [candidateRow, menuSnapshot.text[candidateIndex]]));
        // 2026-12-11 (TailorIT, engine/README.md "Changes since v4.0"): only the suggestions that are the person's
        // address (matchesAdpNativeAddressOption, as commitCandidate checks it) are offered. The reference's backend
        // chose among them with an AI; the worker chooses by their words (src/background/engine/match.ts bestPlace),
        // and one it chose that the check refused (the street without the house's number, another town's street of that
        // number) ended the lookup (address-client-search.ts: commit-failed), so the address was typed plainly. A list
        // without the address is read with nothing offered, and the worker names its next search.
        return {
          status: "ready",
          candidates: freshCandidates.filter(matchesTarget).map(({
            option
          }) => option)
        };
      }
    }
    return {
      status: "pending",
      candidates: []
    };
  };
  const restoreMenuAfterFocusLoss = async () => {
    const expectedSnapshot = readyMenuSnapshot;
    if (!expectedSnapshot || typedQuery === undefined || !(await restoreInputFocus())) return false;
    const focusLossCountAtStart = focusLossCount;
    const isStillValid = () => focusLossCountAtStart === focusLossCount && isPageFocused() && isInputFocusedWithQuery();
    let restoredSnapshot = readVisibleMenu();
    if (!restoredSnapshot && input.value === typedQuery) {
      await cancellableDelay(100);
      if (!isStillValid()) return false;
      restoredSnapshot = readVisibleMenu();
    }
    if (!restoredSnapshot || input.value !== typedQuery) {
      let previousSnapshot;
      writeInputValue(typedQuery);
      const deadline = Date.now() + 1500;
      restoredSnapshot = undefined;
      while (Date.now() < deadline && isStillValid()) {
        await cancellableDelay(80);
        const currentSnapshot = readVisibleMenu();
        if (currentSnapshot && isSamePacMenuSnapshot(currentSnapshot, previousSnapshot)) {
          restoredSnapshot = currentSnapshot;
          break;
        }
        previousSnapshot = currentSnapshot;
      }
    }
    return !!(isStillValid() && restoredSnapshot && restoredSnapshot.menu === expectedSnapshot.menu && restoredSnapshot.text.length === expectedSnapshot.text.length && restoredSnapshot.text.every((text, textIndex) => text === expectedSnapshot.text[textIndex])) && (readyMenuSnapshot = restoredSnapshot, handledFocusLossCount = focusLossCountAtStart, true);
  };
  const commitCandidate = async selectedOption => {
    const rejectCommit = reason => {
      commitRejection = reason;
      return false;
    };
    if (hasLostFocus()) {
      if (!(await restoreMenuAfterFocusLoss())) return rejectCommit("menu-changed-after-focus-loss");
      hasRetainedSelection = true;
    }
    if (hasLostFocus()) return rejectCommit("page-focus-lost");
    if (!isInputFocusedWithQuery()) return rejectCommit("input-changed");
    const menuSnapshot = readVisibleMenu();
    if (!menuSnapshot || !isSamePacMenuSnapshot(menuSnapshot, readyMenuSnapshot)) return rejectCommit("menu-changed");
    const candidates = readPacCandidates(menuSnapshot);
    const matchedCandidate = candidates.find(({
      option
    }) => option.candidate_key === selectedOption.candidate_key && option.text === selectedOption.text && option.value === selectedOption.value);
    if (!matchedCandidate || candidates.filter(({
      option
    }) => option.text === selectedOption.text).length !== 1) return rejectCommit("candidate-mismatch");
    if (!matchesAdpNativeAddressOption(matchedCandidate.street, matchedCandidate.locality, addressTarget)) return rejectCommit("address-mismatch");
    const {
      row,
      index: rowIndex
    } = matchedCandidate;
    const {
      menu
    } = menuSnapshot;
    const valuesBeforeSelection = readDependentValues(owner);
    hasAttemptedSelection = true;
    if (!menu.querySelector(".pac-item-selected")) for (let i = 0; i <= rowIndex; i++) dispatchKeyEvents(input, "ArrowDown", 40);
    if (row.classList.contains("pac-item-selected")) dispatchKeyEvents(input, "Enter", 13);else {
      const rowRect = row.getBoundingClientRect();
      const mouseEventInit = {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: window,
        clientX: rowRect.left + rowRect.width / 2,
        clientY: rowRect.top + rowRect.height / 2
      };
      for (const eventType of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
        if (!row.isConnected) break;
        const EventConstructor = eventType.startsWith("pointer") ? PointerEvent : MouseEvent;
        row.dispatchEvent(new EventConstructor(eventType, {
          ...mouseEventInit,
          button: 0,
          buttons: eventType.endsWith("down") ? 1 : 0
        }));
      }
    }
    isSelectionApplied = !isVisible(row) || input.value !== typedQuery && matchesAdpAddressTargetValue("Address Line 1", input.value, addressTarget);
    wasInputFocusedAtSelection = ownerDocument.activeElement === input;
    input.blur();
    const deadline = Date.now() + 2300;
    let lastSignature = "";
    let lastChangeAt = Date.now();
    while (Date.now() < deadline) {
      await cancellableDelay(70);
      const liveOwner = getCurrentOwner();
      const liveInput = liveOwner && currentAdpAddressControl(input, liveOwner);
      if (hasUserEdited || !liveOwner || adpAddressCountryValue(liveOwner) !== initialCountry) break;
      const dependentValues = readDependentValues(liveOwner);
      const signature = [liveInput instanceof HTMLInputElement ? liveInput.value : "", ...dependentValues].join("\x00");
      if (lastSignature !== signature) {
        lastSignature = signature;
        lastChangeAt = Date.now();
      }
      const matchedIndexes = targetedRuleIndexes.filter(targetedIndex => matchesAdpAddressTargetValue(dependentRules[targetedIndex].label, dependentValues[targetedIndex], addressTarget));
      const hasDependentChange = matchedIndexes.some(matchedIndex => dependentValues[matchedIndex] !== valuesBeforeSelection[matchedIndex]);
      const isAddressCommitted = liveInput instanceof HTMLInputElement && matchesAdpAddressTargetValue("Address Line 1", liveInput.value, addressTarget) && targetedRuleIndexes.every(targetIndex => !dependentValues[targetIndex] || matchedIndexes.includes(targetIndex)) && (isSelectionApplied || hasDependentChange);
      if (isAddressCommitted && Date.now() - lastChangeAt >= 350) return true;
    }
    return false;
  };
  const focusLostStepResult = {
    action: "RETRYABLE_FAILURE",
    retryable: false
  };
  const ownerWindow = ownerDocument.defaultView;
  ownerWindow?.addEventListener("blur", handleWindowBlur);
  ownerDocument.addEventListener("visibilitychange", handleVisibilityChange);
  input.addEventListener("input", handleUserInput);
  try {
    while (isInputValueOwned()) {
      checkpoint();
      if (!isPageFocused()) {
        // 2026-12-09 (TailorIT): at most ADDRESS_FOCUS_WAIT_MS in all (waitForPageFocus), then the address is typed
        // plainly. No selection was tried yet here (a search that tried one ends the call below).
        if (!(await waitForPageFocus(150))) return "unavailable";
        continue;
      }
      if (focusRestarts > 0 && ownerDocument.activeElement !== input && ownerDocument.activeElement !== ownerDocument.body) break;
      input.focus();
      if (!isInputValueOwned() || ownerDocument.activeElement !== input) return focusRestarts > 0 ? "unconfirmed" : "unavailable";
      if (input.value === originalValue) typedQuery = undefined;
      handledFocusLossCount = focusLossCount;
      commitRejection = undefined;
      const searchResult = await resolveAddressClientSearch(searchQuery, {
        source: "adp-workforcenow",
        maxQueryLength: 256
      }, {
        requestStep: async stepRequest => {
          if (hasLostFocus()) return focusLostStepResult;
          const responsePromise = sendToBackground({
            name: "resolveAutofillClientSearchStep",
            body: stepRequest
          });
          if ("options" in stepRequest) console.debug("[AdpWorkforceNowAddressDebug] resolve-dispatched", JSON.stringify({
            candidateCount: stepRequest.options.length,
            status: stepRequest.execution_status
          }));
          return responsePromise;
        },
        capture: async query => {
          if (hasLostFocus()) {
            if (!(await restoreInputFocus())) return {
              status: "failed",
              candidates: []
            };
            if (input.value === originalValue) typedQuery = undefined;
            handledFocusLossCount = focusLossCount;
          }
          return isInputFocusedWithQuery() ? (baselineRowTexts = snapshotPacRowTexts(), previousMenuSnapshot = undefined, readyMenuSnapshot = undefined, retainedCandidateTexts = focusRestarts > 0 && readyQuery === query ? readyCandidateTexts : undefined, typedQuery = query, queryTypedAt = Date.now(), writeInputValue(typedQuery), readCurrentCandidates()) : {
            status: "permanent-error",
            candidates: []
          };
        },
        readCurrent: readCurrentCandidates,
        commit: commitCandidate
      });
      if (!searchResult.success && !hasAttemptedSelection && hasLostFocus()) {
        focusRestarts++;
        continue;
      }
      console.info("[AdpWorkforceNowAddressDebug] client-search", JSON.stringify({
        success: searchResult.success,
        rounds: searchResult.rounds,
        reason: "reason" in searchResult ? searchResult.reason : undefined,
        selectionAttempted: hasAttemptedSelection,
        commitRejection,
        focusRestarts,
        usedCachedCandidate,
        retainedSelection: hasRetainedSelection
      }));
      if (searchResult.success) {
        isCommitted = true;
        return "committed";
      }
      return hasAttemptedSelection || !isInputFocusedWithQuery() ? "unconfirmed" : "unavailable";
    }
    return "unconfirmed";
  } finally {
    ownerWindow?.removeEventListener("blur", handleWindowBlur);
    ownerDocument.removeEventListener("visibilitychange", handleVisibilityChange);
    input.removeEventListener("input", handleUserInput);
    if (!isCommitted && typedQuery !== undefined && (ownerDocument.activeElement === input || wasInputFocusedAtSelection && ownerDocument.activeElement === ownerDocument.body) && hasExpectedInputValue() && !(isSelectionApplied && matchesAdpAddressTargetValue("Address Line 1", input.value, addressTarget))) {
      if (input.value !== originalValue) if (isPageFocused()) writeInputValue(originalValue);else nativeValueSetter.call(input, originalValue);
      if (isPageFocused() && ownerDocument.activeElement === input) input.blur();
    }
  }
}
