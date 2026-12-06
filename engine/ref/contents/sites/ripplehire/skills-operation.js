var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizeRipplehireSkillItems",
    () => normalizeRipplehireSkillItems
  ),
  parcelHelpers.export(exports, "fillRipplehireSkillItems", () => fillRipplehireSkillItems),
  parcelHelpers.export(
    exports,
    "createRipplehireSkillsDomAdapter",
    () => createRipplehireSkillsDomAdapter
  );
var _cancellation = require("~contents/methods/cancellation");
function normalizeSkillKey(text) {
  return text.replace(/\s+/g, " ").trim().toLowerCase()
}
function normalizeRipplehireSkillItems(items) {
  let rawItems = Array.isArray(items) ? items : "string" == typeof items ? items.split(",") : [],
    seenKeys = new Set;
  return rawItems.reduce(
    (normalizedItems, item) => {
      if ("string" != typeof item) return normalizedItems;
      let cleanedItem = item.replace(/\s+/g, " ").trim(),
        itemKey = normalizeSkillKey(cleanedItem);
      return cleanedItem && !seenKeys.has(itemKey) && (seenKeys.add(itemKey), normalizedItems.push(cleanedItem)),
        normalizedItems
    },
    []
  )
}
function getFillStatus(requestedItems, succeededItems, failedItems) {
  return requestedItems.length > 0 && 0 === failedItems.length ? "filled" : succeededItems.length ? "partial" : "missing"
}
function toNonNegativeInt(value, fallback) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback
}
async function fillRipplehireSkillItems(items, adapter, options = {}) {
  let requestedItems = normalizeRipplehireSkillItems(items),
    maxItems = Math.min(20, toNonNegativeInt(options.maxItems, 20)),
    maxAttempts = Math.min(2, Math.max(1, toNonNegativeInt(options.maxAttempts, 2))),
    toKeySet = labels => new Set(labels.map(normalizeSkillKey).filter(Boolean)),
    readFailureCount = 0,
    handleInterruption = async interruption => {
      let latestKeys = new Set;
      try {
        latestKeys = toKeySet([
          ...adapter.readCommittedItemsOnInterruption
            ? await adapter.readCommittedItemsOnInterruption()
            : await adapter.readCommittedItems()
        ])
      } catch {}
      let committedItems = requestedItems.filter(item => latestKeys.has(normalizeSkillKey(item))),
        uncommittedItems = requestedItems.filter(item => !latestKeys.has(normalizeSkillKey(item))),
        interruptedResult = {
          status: getFillStatus(requestedItems, committedItems, uncommittedItems),
          requestedItems: requestedItems,
          succeededItems: committedItems,
          failedItems: uncommittedItems
        };
      try {
        await options.onInterruptedResult?.(interruptedResult)
      } catch {}
      try {
        await adapter.clearTransientInput?.()
      } catch {}
      throw interruption
    },
    readCommittedKeys = async() => {
      try {
        return toKeySet([...await adapter.readCommittedItems()])
      } catch (error) {
        return options.isInterruption?.(error) && await handleInterruption(error),
          readFailureCount += 1,
          logSkillsDebug(
            "read-failed",
            { requestedCount: requestedItems.length, readFailureCount: readFailureCount }
          ),
          null
      }
    },
    committedKeys = await readCommittedKeys(),
    initialCommittedCount = committedKeys?.size ?? 0;
  logSkillsDebug("fill-start", {
    requestedCount: requestedItems.length,
    initialCommittedCount: initialCommittedCount,
    maxItems: maxItems,
    capacityRemaining: committedKeys ? Math.max(0, maxItems - committedKeys.size) : maxItems
  });
  let hasLoggedCapacity = false;
  for (let item of requestedItems) {
    let itemKey = normalizeSkillKey(item);
    if (!committedKeys?.has(itemKey)) {
      if (committedKeys && committedKeys.size >= maxItems) {
        hasLoggedCapacity
          || (logSkillsDebug("capacity-reached", {
            requestedCount: requestedItems.length,
            committedCount: committedKeys.size,
            maxItems: maxItems,
            capacityRemaining: 0
          }),
            hasLoggedCapacity = true);
        continue
      }
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        try {
          await adapter.attemptExactItem(item)
        } catch (error) {
          options.isInterruption?.(error) && await handleInterruption(error)
        }
        if (committedKeys = await readCommittedKeys(),
          committedKeys?.has(itemKey) || committedKeys && committedKeys.size >= maxItems) break
      }
    }
  }
  let finalCommittedKeys = await readCommittedKeys(),
    succeededItems = finalCommittedKeys ? requestedItems.filter(item => finalCommittedKeys.has(normalizeSkillKey(item))) : [],
    failedItems = finalCommittedKeys
      ? requestedItems.filter(item => !finalCommittedKeys.has(normalizeSkillKey(item)))
      : [...requestedItems];
  return {
    status: getFillStatus(requestedItems, succeededItems, failedItems),
    requestedItems: requestedItems,
    succeededItems: succeededItems,
    failedItems: failedItems
  }
}
function getSkillsHiddenInput(field, root) {
  let element = field.id ? root.getElementById(field.id) : null;
  return element?.tagName?.toLowerCase() === "input" ? element : null
}
function getTokenSearchInput(field, root) {
  let hiddenInput = getSkillsHiddenInput(field, root),
    searchInput = hiddenInput ? root.getElementById(`token-input-${hiddenInput.id}`) : null;
  return searchInput?.tagName?.toLowerCase() === "input" ? searchInput : null
}
function readCommittedTokenLabels(field, root) {
  let hiddenInput = getSkillsHiddenInput(field, root),
    formGroup = hiddenInput?.closest(".form-group") ?? hiddenInput?.parentElement;
  return formGroup
    ? Array
      .from(formGroup.querySelectorAll("li.token-input-token-facebook > p"))
      .map(tokenParagraph => tokenParagraph.textContent?.replace(/\s+/g, " ").trim() || "")
      .filter(Boolean)
    : []
}
function clearInputValue(input) {
  input
    && (input.value = "",
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })))
}
function dispatchEscapeKey(input) {
  if (!input) return;
  let escapeEvent = "undefined" == typeof KeyboardEvent
    ? new Event("keydown", { bubbles: true, cancelable: true })
    : new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "Escape",
      code: "Escape",
      keyCode: 27,
      which: 27
    });
  for (let keyProp of ["keyCode", "which"])
    27 !== escapeEvent[keyProp] && Object.defineProperty(escapeEvent, keyProp, { value: 27 });
  input.dispatchEvent(escapeEvent)
}
function createLetterKeyEvent(eventType) {
  let keyCode = 65,
    eventInit = {
      bubbles: true,
      cancelable: true,
      key: "a",
      code: "KeyA",
      keyCode: keyCode,
      which: keyCode
    },
    keyEvent = "undefined" == typeof KeyboardEvent ? new Event(eventType, eventInit) : new KeyboardEvent(eventType, eventInit);
  for (let keyProp of ["keyCode", "which"])
    if (Number(keyEvent[keyProp]) !== keyCode) try {
      Object.defineProperty(keyEvent, keyProp, { value: keyCode })
    } catch {}
  return keyEvent
}
function typeSearchQuery(input, query) {
  for (let eventType of (input.focus(),
    clearInputValue(input),
    input.value = query,
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    ["keydown", "keyup"]))
    input.dispatchEvent(createLetterKeyEvent(eventType))
}
function buildSearchQueries(skill) {
  let normalizedSkill = skill.replace(/\s+/g, " ").trim();
  if (!normalizedSkill) return [];
  let queries = [normalizedSkill],
    strippedSkill = normalizedSkill.replace(/\s+skills?$/i, "").trim();
  return strippedSkill.length >= 3
    && normalizeSkillKey(strippedSkill) !== normalizeSkillKey(normalizedSkill)
    && queries.push(strippedSkill),
    queries
}
function isElementVisible(element) {
  for (let current = element; current; current = current.parentElement) {
    if (!current.isConnected || current.hidden) return false;
    let computedStyle = current.ownerDocument?.defaultView?.getComputedStyle?.(current),
      display = computedStyle?.display ?? current.style.display,
      visibility = computedStyle?.visibility ?? current.style.visibility;
    if ("none" === display || "hidden" === visibility || "collapse" === visibility) return false
  }
  return true
}
function logSkillsDebug(reason, details) {
  console.debug(`[RipplehireSkills] ${JSON.stringify({ reason: reason, ...details })}`)
}
function createRipplehireSkillsDomAdapter(field, options = {}) {
  let root = options.root ?? document,
    wait = options.wait ?? _cancellation.cancellableDelay,
    dropdownWaitMs = Math.max(2e3, toNonNegativeInt(options.dropdownWaitMs, 8e3)),
    pollIntervalMs = Math.max(1, toNonNegativeInt(options.pollIntervalMs, 50)),
    attemptCount = 0,
    captureCount = 0,
    readCommittedItems = () => readCommittedTokenLabels(field, root),
    clearTransientInput = () => {
      let searchInput = getTokenSearchInput(field, root);
      clearInputValue(searchInput), dispatchEscapeKey(searchInput)
    },
    captureCandidateItems = async skill => {
      let captureId = ++captureCount,
        candidates = [],
        seenCandidateKeys = new Set,
        queryCount = 0;
      for (let query of buildSearchQueries(skill)) {
        let searchInput = getTokenSearchInput(field, root);
        if (!searchInput || normalizeSkillKey(query).length < 3) break;
        queryCount += 1;
        try {
          let initialDropdowns = Array.from(root.querySelectorAll(".token-input-dropdown-facebook")).filter(isElementVisible),
            initialDropdown = 1 === initialDropdowns.length ? initialDropdowns[0] : null,
            initialDropdownText = initialDropdown ? normalizeSkillKey(initialDropdown.textContent || "") : "",
            hasDropdownChanged = 0 === initialDropdowns.length;
          typeSearchQuery(searchInput, query);
          for (let elapsedMs = 0; elapsedMs <= dropdownWaitMs; elapsedMs += pollIntervalMs) {
            let dropdowns = Array.from(root.querySelectorAll(".token-input-dropdown-facebook")).filter(isElementVisible);
            if (dropdowns.length > 1) break;
            if (0 === dropdowns.length) {
              hasDropdownChanged ||= initialDropdowns.length > 0,
                await wait(pollIntervalMs);
              continue
            }
            if (1 === dropdowns.length) {
              let dropdownText = normalizeSkillKey(dropdowns[0].textContent || "");
              if (!(hasDropdownChanged ||= dropdowns[0] !== initialDropdown || dropdownText !== initialDropdownText)) {
                await wait(pollIntervalMs);
                continue
              }
              let optionLabels = Array
                .from(dropdowns[0].querySelectorAll("li"))
                .map(optionItem => optionItem.textContent?.replace(/\s+/g, " ").trim() || "")
                .filter(Boolean);
              for (let optionLabel of optionLabels) {
                let optionKey = normalizeSkillKey(optionLabel);
                !seenCandidateKeys.has(optionKey)
                  && candidates.length < 25
                  && (seenCandidateKeys.add(optionKey),
                    candidates.push(optionLabel))
              }
              if (optionLabels.length > 0) break
            }
            await wait(pollIntervalMs)
          }
        } finally {
          clearTransientInput()
        }
        if (candidates.length > 0) break
      }
      return logSkillsDebug("candidate-capture", {
        capture: captureId,
        queryCount: queryCount,
        candidateCount: candidates.length
      }),
        candidates
    };
  return {
    readCommittedItems: readCommittedItems,
    readCommittedItemsOnInterruption: readCommittedItems,
    captureCandidateItems: captureCandidateItems,
    clearTransientInput: clearTransientInput,
    async attemptExactItem(skill) {
      let attemptId = ++attemptCount,
        skillKey = normalizeSkillKey(skill),
        searchInput = getTokenSearchInput(field, root);
      if (!searchInput || skillKey.length < 3) return clearInputValue(searchInput),
        logSkillsDebug(searchInput ? "below-min-chars" : "missing-search", { attempt: attemptId }),
        false;
      try {
        for (let tokenInputId of ["token-input-primarySkills", "token-input-secondarySkills"])
          dispatchEscapeKey(root.getElementById(tokenInputId));
        logSkillsDebug("search-start", { attempt: attemptId, waitBudgetMs: dropdownWaitMs }),
          typeSearchQuery(searchInput, skill);
        let sawDropdown = false,
          sawSearching = false,
          maxObservedOptionCount = 0;
        for (let elapsedMs = 0; elapsedMs <= dropdownWaitMs; elapsedMs += pollIntervalMs) {
          let dropdowns = Array.from(root.querySelectorAll(".token-input-dropdown-facebook")).filter(isElementVisible);
          if (dropdowns.length > 1) return logSkillsDebug("ambiguous-dropdown", { attempt: attemptId, dropdownCount: dropdowns.length }),
            false;
          if (1 === dropdowns.length) {
            sawDropdown = true;
            let listItems = Array.from(dropdowns[0].querySelectorAll("li")),
              dropdownEntries = [...Array.from(dropdowns[0].querySelectorAll("p")), ...listItems],
              isSearching = dropdownEntries.some(entry => normalizeSkillKey(entry.textContent || "").includes("searching")),
              hasNoResults = dropdownEntries.some(entry => /^no (?:results|matches)(?: found)?[.!]?$/.test(normalizeSkillKey(entry.textContent || "")));
            if (hasNoResults && !isSearching) return logSkillsDebug("no-results", { attempt: attemptId, waitedMs: elapsedMs }),
              false;
            let optionItems = listItems.filter(item => !normalizeSkillKey(item.textContent || "").includes("searching"));
            maxObservedOptionCount = Math.max(maxObservedOptionCount, optionItems.length),
              sawSearching ||= isSearching;
            let exactMatches = optionItems.filter(option => normalizeSkillKey(option.textContent || "") === skillKey);
            if (1 !== exactMatches.length) {
              if (exactMatches.length > 1) return logSkillsDebug("ambiguous-exact", { attempt: attemptId, exactCount: exactMatches.length }),
                false;
              if (optionItems.length > 0 && !isSearching)
                return logSkillsDebug("no-exact-option", {
                  attempt: attemptId,
                  dropdownCount: 1,
                  observedOptionCount: maxObservedOptionCount,
                  waitedMs: elapsedMs
                }),
                  false;
              await wait(pollIntervalMs);
              continue
            }
            try {
              exactMatches[0].dispatchEvent("undefined" == typeof MouseEvent
                ? new Event("mousedown", { bubbles: true, cancelable: true })
                : new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }))
            } catch {
              exactMatches[0].dispatchEvent(new Event("mousedown", { bubbles: true, cancelable: true }))
            }
            for (let pollIndex = 0; pollIndex < 10; pollIndex += 1) {
              let committedLabels = readCommittedItems();
              if (committedLabels.some(label => normalizeSkillKey(label) === skillKey))
                return logSkillsDebug("committed", {
                  attempt: attemptId,
                  dropdownCount: 1,
                  committedCount: committedLabels.length
                }),
                  true;
              await wait(pollIntervalMs)
            }
            return logSkillsDebug("not-committed", { attempt: attemptId, dropdownCount: 1 }),
              false
          }
          await wait(pollIntervalMs)
        }
        let failureReason = sawSearching && 0 === maxObservedOptionCount ? "loading-timeout" : sawDropdown ? "no-exact-option" : "missing-dropdown";
        return logSkillsDebug(failureReason, {
          attempt: attemptId,
          dropdownCount: sawDropdown ? 1 : 0,
          observedOptionCount: maxObservedOptionCount,
          waitedMs: dropdownWaitMs
        }),
          false
      } finally {
        clearTransientInput()
      }
    }
  }
}
