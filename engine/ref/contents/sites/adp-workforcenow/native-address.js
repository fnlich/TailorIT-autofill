var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "adpAddressFieldValue", () => adpAddressFieldValue),
  parcelHelpers.export(exports, "adpAddressCountryValue", () => adpAddressCountryValue),
  parcelHelpers.export(exports, "currentAdpAddressOwner", () => currentAdpAddressOwner),
  parcelHelpers.export(exports, "isAdpAddressFieldAccepted", () => isAdpAddressFieldAccepted),
  parcelHelpers.export(exports, "currentAdpAddressControl", () => currentAdpAddressControl),
  parcelHelpers.export(exports, "selectAdpNativeAddress", () => selectAdpNativeAddress);
var _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation"),
  _addressClientSearch = require("../address-client-search"),
  _address = require("./address"),
  _fieldValidation = require("./field-validation"),
  _operations = require("./operations"),
  _wfnDropdown = require("./wfn-dropdown");
function isVisible(element) {
  return element.isConnected && element.getClientRects().length > 0 && "visible" === getComputedStyle(element).visibility
}
function isEditableInput(input) {
  return isVisible(input) && !input.readOnly && !input.matches(":disabled, [aria-disabled=true], [aria-readonly=true]")
}
function adpAddressFieldValue(control) {
  if (!control.isConnected) return "";
  if ((0, _wfnDropdown.isAdpWfnDropdown)(control)) return (0, _wfnDropdown.readAdpWfnDropdownDisplay)(control);
  if ("SDF-SELECT-SIMPLE" === control.tagName)
    return (0, _operations.getAdpSdfCommittedTexts)(control).find(Boolean) || "";
  if (control instanceof HTMLTextAreaElement) return control.value.trim();
  if (control instanceof HTMLSelectElement) {
    let selectedOption = control.selectedOptions[0];
    return selectedOption?.value && !selectedOption.disabled ? selectedOption.text.trim() : ""
  }
  return control instanceof HTMLInputElement && "combobox" !== control.getAttribute("role")
    ? control.value.trim()
    : control.closest(".MDFSelectBox__control")?.querySelector(".MDFSelectBox__single-value")?.textContent?.trim()
      || ""
}
function adpAddressCountryValue(owner) {
  let countryLabel = Array.from(owner.querySelectorAll(".mdf-label label"))
      .find(label => /^country\s*\*?$/i.test(label.textContent?.trim() || "")),
    validatedField = countryLabel?.closest(".mdf-validated-field"),
    countryControl = countryLabel?.control
      || validatedField?.querySelector('wfn-dropdown-list, sdf-select-simple, select, [role="combobox"]');
  return countryControl instanceof HTMLElement && validatedField?.contains(countryControl)
    ? adpAddressFieldValue(countryControl)
    : ""
}
let ADDRESS_OWNER_SELECTOR = ".personal-step-container";
function currentAdpAddressOwner(owner, ownerParent, streetId) {
  if (owner.isConnected) return owner;
  if (!ownerParent?.isConnected || !streetId) return null;
  let streetInput = ownerParent.ownerDocument.getElementById(streetId),
    currentOwner = streetInput?.closest(ADDRESS_OWNER_SELECTOR);
  return streetInput instanceof HTMLInputElement
    && currentOwner?.parentElement === ownerParent
    && isVisible(streetInput)
    && (streetInput.classList.contains("pac-target-input") || "Enter a location" === streetInput.placeholder)
    ? currentOwner
    : null
}
function isAdpAddressFieldAccepted(control) {
  return "true" !== control.getAttribute("aria-invalid")
    && (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement)
      || control.validity.valid
        && (!(control instanceof HTMLInputElement)
          || (control.maxLength < 0 || control.value.length <= control.maxLength)
            && (0, _fieldValidation.isAdpInputAccepted)(control)))
}
function currentAdpAddressControl(control, owner) {
  if (control.isConnected && control.closest(ADDRESS_OWNER_SELECTOR) === owner) return control;
  let currentControl = control.id && control.ownerDocument.getElementById(control.id);
  return currentControl instanceof HTMLElement
    && currentControl.tagName === control.tagName
    && currentControl.closest(ADDRESS_OWNER_SELECTOR) === owner
    ? currentControl
    : null
}
function getEnabledPacItems(menu) {
  return Array.from(menu.querySelectorAll(".pac-item"))
    .filter(pacItem => isVisible(pacItem) && "true" !== pacItem.getAttribute("aria-disabled"))
}
function capturePacMenu(menu) {
  let rows = getEnabledPacItems(menu);
  return { menu: menu, rows: rows, text: rows.map(row => row.textContent ?? "") }
}
function isSamePacMenuSnapshot(snapshot, otherSnapshot) {
  return snapshot.menu === otherSnapshot?.menu
    && snapshot.rows.length === otherSnapshot.rows.length
    && snapshot.rows.every((row, rowIndex) => row === otherSnapshot.rows[rowIndex] && snapshot.text[rowIndex] === otherSnapshot.text[rowIndex])
}
function readPacCandidates(snapshot) {
  return snapshot.rows.slice(0, 25)
    .flatMap((row, index) => {
      let queryElement = row.querySelector(".pac-item-query"),
        street = queryElement?.textContent?.trim();
      if (!street) return [];
      let locality = Array
          .from(row.children)
          .filter(child => child !== queryElement && child.matches("span:not(.pac-icon)"))
          .map(span => span.textContent?.trim())
          .filter(Boolean)
          .join(", "),
        candidateText = [street, locality].filter(Boolean).join(", "),
        candidateKey = `adp-pac-${index + 1}`;
      if (candidateText.length > 512) return [];
      let option = {
        candidate_key: candidateKey,
        value: candidateText.length <= 256 ? candidateText : candidateKey,
        text: candidateText
      };
      return [{ row: row, index: index, street: street, locality: locality, option: option }]
    })
}
function dispatchKeyEvents(target, key, keyCode) {
  for (let eventType of ["keydown", "keypress", "keyup"]) {
    let keyboardEvent = new KeyboardEvent(eventType, {
      key: key,
      code: key,
      keyCode: keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true
    });
    Object.defineProperties(keyboardEvent, { keyCode: { get: () => keyCode }, which: { get: () => keyCode } }),
      target.dispatchEvent(keyboardEvent)
  }
}
async function selectAdpNativeAddress(streetInput, addressTarget, dependentRules, owner) {
  let commitRejection,
    typedQuery,
    readyMenuSnapshot,
    previousMenuSnapshot,
    readyQuery,
    retainedCandidateTexts;
  let ownerParent = owner.parentElement,
    streetId = streetInput.id,
    getCurrentOwner = () => currentAdpAddressOwner(owner, ownerParent, streetId),
    initialCountry = adpAddressCountryValue(owner);
  if (!(0, _address.isAdpAddressCountryCompatible)(initialCountry, addressTarget.country)) return "unconfirmed";
  let input = currentAdpAddressControl(streetInput, owner),
    addressLine = addressTarget.addressLine,
    searchQuery = [
        addressLine,
        addressTarget.city,
        [addressTarget.state, addressTarget.postalCode].filter(Boolean).join(" "),
        addressTarget.country
      ].filter(Boolean)
      .join(", ");
  if (!(input instanceof HTMLInputElement) || !addressLine || !isEditableInput(input)) return "unavailable";
  let ownerDocument = input.ownerDocument,
    getPacContainers = () => Array.from(ownerDocument.querySelectorAll(".pac-container")),
    originalValue = input.value,
    nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (!nativeValueSetter) return "unavailable";
  let readDependentValues = currentOwner => dependentRules.map(rule => {
      let currentControl = currentOwner && rule.$input instanceof HTMLElement && currentAdpAddressControl(rule.$input, currentOwner);
      return currentControl ? adpAddressFieldValue(currentControl) : ""
    }),
    isSelectionApplied = false,
    hasAttemptedSelection = false,
    isCommitted = false,
    wasInputFocusedAtSelection = false,
    hasUserEdited = false,
    initiallyVisibleMenus = new Set(getPacContainers().filter(isVisible)),
    baselineRowTexts = new Map,
    readyCandidateTexts = new Map,
    queryTypedAt = 0,
    usedCachedCandidate = false,
    hasRetainedSelection = false,
    focusLossCount = 0,
    handledFocusLossCount = 0,
    focusRestarts = 0,
    targetedRuleIndexes = dependentRules.flatMap((dependentRule, ruleIndex) => (0, _address.getAdpAddressTargetValue)(dependentRule.label, addressTarget) ? [ruleIndex] : []),
    isInputIntact = () => !hasUserEdited
      && currentAdpAddressControl(input, owner) === input
      && isEditableInput(input)
      && adpAddressCountryValue(owner) === initialCountry,
    hasExpectedInputValue = () => isInputIntact() && input.value === (typedQuery ?? originalValue),
    isInputFocusedWithQuery = () => ownerDocument.activeElement === input && hasExpectedInputValue(),
    isInputValueOwned = () => isInputIntact() && (input.value === originalValue || input.value === typedQuery),
    isPageFocused = () => !ownerDocument.hidden && ownerDocument.hasFocus(),
    hasLostFocus = () => handledFocusLossCount !== focusLossCount || !isPageFocused(),
    handleWindowBlur = () => {
      focusLossCount++
    },
    handleVisibilityChange = () => {
      ownerDocument.hidden && handleWindowBlur()
    },
    handleUserInput = event => {
      event.isTrusted && (hasUserEdited = true)
    },
    writeInputValue = value => {
      nativeValueSetter.call(input, value),
        input.dispatchEvent(new Event("input", { bubbles: true }))
    },
    restoreInputFocus = async() => {
      for (; isInputValueOwned() && !isPageFocused();) await (0, _cancellation.cancellableDelay)(80);
      if ((0, _cancellation.checkpoint)(), !isInputValueOwned()) return false;
      if (ownerDocument.activeElement !== input) {
        if (ownerDocument.activeElement !== ownerDocument.body) return false;
        input.focus()
      }
      return isInputValueOwned() && isPageFocused() && ownerDocument.activeElement === input
    },
    snapshotPacRowTexts = () => new Map(getPacContainers()
      .flatMap(container => Array.from(
        container.querySelectorAll(".pac-item"),
        pacItem => [pacItem, pacItem.textContent ?? ""]
      ))),
    readVisibleMenu = () => {
      let visibleMenus = getPacContainers().filter(isVisible);
      return 1 === visibleMenus.length ? capturePacMenu(visibleMenus[0]) : undefined
    },
    readCurrentCandidates = async() => {
      let deadline = Date.now() + 1500;
      for (; Date.now() < deadline;) {
        if (await (0, _cancellation.cancellableDelay)(80), hasLostFocus()) return { status: "failed", candidates: [] };
        if (!isInputFocusedWithQuery()) return { status: "permanent-error", candidates: [] };
        let menuSnapshot = readVisibleMenu(),
          isMenuStable = menuSnapshot && isSamePacMenuSnapshot(menuSnapshot, previousMenuSnapshot);
        if (previousMenuSnapshot = menuSnapshot, !isMenuStable) continue;
        let candidates = readPacCandidates(menuSnapshot),
          isFreshCandidate = ({ row: row, index: index }) => baselineRowTexts.get(row) !== menuSnapshot.text[index]
            || retainedCandidateTexts?.get(row) === menuSnapshot.text[index],
          matchesTarget = ({ street: street, locality: locality }) => (0, _address.matchesAdpNativeAddressOption)(street, locality, addressTarget),
          freshCandidates = candidates.filter(isFreshCandidate);
        if (!initiallyVisibleMenus.has(menuSnapshot.menu) && !freshCandidates.some(matchesTarget)) {
          let matchingCandidates = candidates.filter(matchesTarget);
          if (1 === matchingCandidates.length) {
            if (Date.now() - queryTypedAt < 600) continue;
            freshCandidates.push(matchingCandidates[0]),
              freshCandidates.sort((firstCandidate, secondCandidate) => firstCandidate.index - secondCandidate.index),
              usedCachedCandidate = true
          }
        }
        if (freshCandidates.length)
          return readyMenuSnapshot = menuSnapshot,
            readyQuery = typedQuery,
            readyCandidateTexts = new Map(freshCandidates.map(({ row: candidateRow, index: candidateIndex }) => [candidateRow, menuSnapshot.text[candidateIndex]])),
            {
              status: "ready",
              candidates: freshCandidates.map(({ option: option }) => option)
            }
      }
      return { status: "pending", candidates: [] }
    },
    restoreMenuAfterFocusLoss = async() => {
      let expectedSnapshot = readyMenuSnapshot;
      if (!expectedSnapshot || undefined === typedQuery || !await restoreInputFocus()) return false;
      let focusLossCountAtStart = focusLossCount,
        isStillValid = () => focusLossCountAtStart === focusLossCount && isPageFocused() && isInputFocusedWithQuery(),
        restoredSnapshot = readVisibleMenu();
      if (!restoredSnapshot && input.value === typedQuery) {
        if (await (0, _cancellation.cancellableDelay)(100),
          !isStillValid()) return false;
        restoredSnapshot = readVisibleMenu()
      }
      if (!restoredSnapshot || input.value !== typedQuery) {
        let previousSnapshot;
        writeInputValue(typedQuery);
        let deadline = Date.now() + 1500;
        for (restoredSnapshot = undefined; Date.now() < deadline && isStillValid();) {
          await (0, _cancellation.cancellableDelay)(80);
          let currentSnapshot = readVisibleMenu();
          if (currentSnapshot && isSamePacMenuSnapshot(currentSnapshot, previousSnapshot)) {
            restoredSnapshot = currentSnapshot;
            break
          }
          previousSnapshot = currentSnapshot
        }
      }
      return !!(isStillValid()
          && restoredSnapshot
          && restoredSnapshot.menu === expectedSnapshot.menu
          && restoredSnapshot.text.length === expectedSnapshot.text.length
          && restoredSnapshot.text.every((text, textIndex) => text === expectedSnapshot.text[textIndex]))
        && (readyMenuSnapshot = restoredSnapshot,
          handledFocusLossCount = focusLossCountAtStart,
          true)
    },
    commitCandidate = async selectedOption => {
      let rejectCommit = reason => (commitRejection = reason, false);
      if (hasLostFocus()) {
        if (!await restoreMenuAfterFocusLoss()) return rejectCommit("menu-changed-after-focus-loss");
        hasRetainedSelection = true
      }
      if (hasLostFocus()) return rejectCommit("page-focus-lost");
      if (!isInputFocusedWithQuery()) return rejectCommit("input-changed");
      let menuSnapshot = readVisibleMenu();
      if (!menuSnapshot || !isSamePacMenuSnapshot(menuSnapshot, readyMenuSnapshot)) return rejectCommit("menu-changed");
      let candidates = readPacCandidates(menuSnapshot),
        matchedCandidate = candidates.find(({ option: option }) => option.candidate_key === selectedOption.candidate_key
          && option.text === selectedOption.text
          && option.value === selectedOption.value);
      if (!matchedCandidate || 1 !== candidates.filter(({ option: option }) => option.text === selectedOption.text).length) return rejectCommit("candidate-mismatch");
      if (!(0, _address.matchesAdpNativeAddressOption)(
        matchedCandidate.street,
        matchedCandidate.locality,
        addressTarget
      ))
        return rejectCommit("address-mismatch");
      let{ row: row, index: rowIndex } = matchedCandidate,
        { menu: menu } = menuSnapshot,
        valuesBeforeSelection = readDependentValues(owner);
      if (hasAttemptedSelection = true,
        !menu.querySelector(".pac-item-selected")) for (let i = 0; i <= rowIndex; i++) dispatchKeyEvents(input, "ArrowDown", 40);
      if (row.classList.contains("pac-item-selected")) dispatchKeyEvents(input, "Enter", 13);
      else {
        let rowRect = row.getBoundingClientRect(),
          mouseEventInit = {
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window,
            clientX: rowRect.left + rowRect.width / 2,
            clientY: rowRect.top + rowRect.height / 2
          };
        for (let eventType of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
          if (!row.isConnected) break;
          let EventConstructor = eventType.startsWith("pointer") ? PointerEvent : MouseEvent;
          row.dispatchEvent(new EventConstructor(
            eventType,
            { ...mouseEventInit, button: 0, buttons: eventType.endsWith("down") ? 1 : 0 }
          ))
        }
      }
      isSelectionApplied = !isVisible(row)
        || input.value !== typedQuery
          && (0, _address.matchesAdpAddressTargetValue)("Address Line 1", input.value, addressTarget),
        wasInputFocusedAtSelection = ownerDocument.activeElement === input,
        input.blur();
      let deadline = Date.now() + 2300,
        lastSignature = "",
        lastChangeAt = Date.now();
      for (; Date.now() < deadline;) {
        await (0, _cancellation.cancellableDelay)(70);
        let liveOwner = getCurrentOwner(),
          liveInput = liveOwner && currentAdpAddressControl(input, liveOwner);
        if (hasUserEdited || !liveOwner || adpAddressCountryValue(liveOwner) !== initialCountry) break;
        let dependentValues = readDependentValues(liveOwner),
          signature = [liveInput instanceof HTMLInputElement ? liveInput.value : "", ...dependentValues].join("\x00");
        lastSignature !== signature && (lastSignature = signature, lastChangeAt = Date.now());
        let matchedIndexes = targetedRuleIndexes.filter(targetedIndex => (0, _address.matchesAdpAddressTargetValue)(
            dependentRules[targetedIndex].label,
            dependentValues[targetedIndex],
            addressTarget
          )),
          hasDependentChange = matchedIndexes.some(matchedIndex => dependentValues[matchedIndex] !== valuesBeforeSelection[matchedIndex]),
          isAddressCommitted = liveInput instanceof HTMLInputElement
            && (0, _address.matchesAdpAddressTargetValue)("Address Line 1", liveInput.value, addressTarget)
            && targetedRuleIndexes.every(targetIndex => !dependentValues[targetIndex] || matchedIndexes.includes(targetIndex))
            && (isSelectionApplied || hasDependentChange);
        if (isAddressCommitted && Date.now() - lastChangeAt >= 350) return true
      }
      return false
    },
    focusLostStepResult = { action: "RETRYABLE_FAILURE", retryable: false },
    ownerWindow = ownerDocument.defaultView;
  ownerWindow?.addEventListener("blur", handleWindowBlur),
    ownerDocument.addEventListener("visibilitychange", handleVisibilityChange),
    input.addEventListener("input", handleUserInput);
  try {
    for (; isInputValueOwned();) {
      if ((0, _cancellation.checkpoint)(), !isPageFocused()) {
        await (0, _cancellation.cancellableDelay)(150);
        continue
      }
      if (focusRestarts > 0 && ownerDocument.activeElement !== input && ownerDocument.activeElement !== ownerDocument.body) break;
      if (input.focus(),
        !isInputValueOwned() || ownerDocument.activeElement !== input) return focusRestarts > 0 ? "unconfirmed" : "unavailable";
      input.value === originalValue && (typedQuery = undefined),
        handledFocusLossCount = focusLossCount,
        commitRejection = undefined;
      let searchResult = await (0, _addressClientSearch.resolveAddressClientSearch)(searchQuery, { source: "adp-workforcenow", maxQueryLength: 256 }, {
        requestStep: async stepRequest => {
          if (hasLostFocus()) return focusLostStepResult;
          let responsePromise = (0, _messaging.sendToBackground)({ name: "resolveAutofillClientSearchStep", body: stepRequest });
          return "options" in stepRequest
            && console.debug(
              "[AdpWorkforceNowAddressDebug] resolve-dispatched",
              JSON.stringify({
                candidateCount: stepRequest.options.length,
                status: stepRequest.execution_status
              })
            ),
            responsePromise
        },
        capture: async query => {
          if (hasLostFocus()) {
            if (!await restoreInputFocus()) return { status: "failed", candidates: [] };
            input.value === originalValue && (typedQuery = undefined),
              handledFocusLossCount = focusLossCount
          }
          return isInputFocusedWithQuery()
            ? (baselineRowTexts = snapshotPacRowTexts(),
              previousMenuSnapshot = undefined,
              readyMenuSnapshot = undefined,
              retainedCandidateTexts = focusRestarts > 0 && readyQuery === query ? readyCandidateTexts : undefined,
              typedQuery = query,
              queryTypedAt = Date.now(),
              writeInputValue(typedQuery),
              readCurrentCandidates())
            : { status: "permanent-error", candidates: [] }
        },
        readCurrent: readCurrentCandidates,
        commit: commitCandidate
      });
      if (!searchResult.success && !hasAttemptedSelection && hasLostFocus()) {
        focusRestarts++;
        continue
      }
      if (console.info(
        "[AdpWorkforceNowAddressDebug] client-search",
        JSON.stringify({
          success: searchResult.success,
          rounds: searchResult.rounds,
          reason: "reason" in searchResult ? searchResult.reason : undefined,
          selectionAttempted: hasAttemptedSelection,
          commitRejection: commitRejection,
          focusRestarts: focusRestarts,
          usedCachedCandidate: usedCachedCandidate,
          retainedSelection: hasRetainedSelection
        })
      ),
        searchResult.success)
        return isCommitted = true, "committed";
      return hasAttemptedSelection || !isInputFocusedWithQuery() ? "unconfirmed" : "unavailable"
    }
    return "unconfirmed"
  } finally {
    ownerWindow?.removeEventListener("blur", handleWindowBlur),
      ownerDocument.removeEventListener("visibilitychange", handleVisibilityChange),
      input.removeEventListener("input", handleUserInput),
      !isCommitted
        && undefined !== typedQuery
        && (ownerDocument.activeElement === input
          || wasInputFocusedAtSelection && ownerDocument.activeElement === ownerDocument.body)
        && hasExpectedInputValue()
        && !(isSelectionApplied && (0, _address.matchesAdpAddressTargetValue)("Address Line 1", input.value, addressTarget))
        && (input.value !== originalValue
          && (isPageFocused() ? writeInputValue(originalValue) : nativeValueSetter.call(input, originalValue)),
          isPageFocused() && ownerDocument.activeElement === input && input.blur())
  }
}
