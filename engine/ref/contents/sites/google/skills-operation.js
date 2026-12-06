var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "GOOGLE_SKILLS_LABEL", () => GOOGLE_SKILLS_LABEL),
  parcelHelpers.export(exports, "findExactGoogleSkillOption", () => findExactGoogleSkillOption),
  parcelHelpers.export(exports, "readGoogleSkillChips", () => readGoogleSkillChips),
  parcelHelpers.export(
    exports,
    "fillGoogleSkillsAutocomplete",
    () => fillGoogleSkillsAutocomplete
  ),
  parcelHelpers.export(exports, "fillGoogleSkillItems", () => fillGoogleSkillItems);
var _cancellation = require("~contents/methods/cancellation"),
  _autocompleteListbox = require("~contents/methods/autocomplete-listbox");
let GOOGLE_SKILLS_LABEL = "What skills do you have? You can add up to 25 skills";
function toSkillKey(skill) {
  return normalizeText(skill)
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function readNormalizedText(element) {
  return normalizeText(element.textContent ?? "")
}
function readChipLabel(chipCell) {
  let chipClone = chipCell.cloneNode(true);
  for (let deleteButton of Array.from(chipClone.querySelectorAll('[data-mdc-deletable="true"]')))
    deleteButton.remove();
  return readNormalizedText(chipClone)
}
function findSkillsFieldContainer(input) {
  return input.closest(".rbgmcb")?.parentElement ?? input.closest(".Pmvvze") ?? input.parentElement
}
function findLiveSkillsInput(input, root) {
  let ariaLabel = input.getAttribute("aria-label") ?? GOOGLE_SKILLS_LABEL,
    fieldContainer = findSkillsFieldContainer(input),
    searchRoots = [fieldContainer, root].filter((candidateRoot, index, roots) => !!candidateRoot && candidateRoot.isConnected && roots.indexOf(candidateRoot) === index);
  for (let searchRoot of searchRoots) {
    let liveInput = Array.from(searchRoot.querySelectorAll('input[role="combobox"]'))
      .find(combobox => combobox.isConnected && (combobox.getAttribute("aria-label") ?? "") === ariaLabel);
    if (liveInput) return liveInput
  }
  return null
}
function findSkillsListbox(input, root) {
  return (0, _autocompleteListbox.findAutocompleteListbox)(input, root, input.closest(".Pmvvze"))
}
function describeListboxState(input, root) {
  let controlsId = input.getAttribute("aria-controls"),
    controlledTarget = controlsId ? root.getElementById(controlsId) : null,
    fieldScope = input.closest(".Pmvvze"),
    inputLabel = normalizeText(input.getAttribute("aria-label") ?? ""),
    scopedListboxes = fieldScope ? Array.from(fieldScope.querySelectorAll('[role="listbox"]')) : [];
  return {
    inputConnected: input.isConnected,
    inputExpanded: "true" === input.getAttribute("aria-expanded"),
    controlledTargetPresent: !!controlledTarget,
    controlledTargetRole: controlledTarget?.getAttribute("role") ?? null,
    scopedListboxCount: scopedListboxes.filter(listbox => listbox.isConnected).length,
    exactLabelListboxCount: scopedListboxes.filter(scopedListbox => scopedListbox.isConnected && normalizeText(scopedListbox.getAttribute("aria-label") ?? "") === inputLabel).length
  }
}
function logSkillsDebug(eventName, details) {
  console.log(`[GoogleSkillsDebug] ${eventName} ${JSON.stringify(details)}`)
}
function findExactGoogleSkillOption(listbox, skill) {
  let normalizedSkill = normalizeText(skill);
  return normalizedSkill
    ? Array.from(listbox.querySelectorAll('[role="option"]'))
        .find(option => readNormalizedText(option) === normalizedSkill)
      ?? null
    : null
}
function readGoogleSkillChips(input, root = document) {
  let fieldScope = input.closest(".Pmvvze"),
    searchRoot = fieldScope ?? findSkillsFieldContainer(input) ?? root,
    chipLabels = new Set,
    grids = Array.from(searchRoot.querySelectorAll('[role="grid"]'));
  for (let grid of grids)
    if (!(!grid.isConnected || grid.closest('[role="listbox"]')))
      for (let row of Array.from(grid.querySelectorAll('[role="row"]'))) {
        if (!row.isConnected) continue;
        let gridCell = row.querySelector('[role="gridcell"]'),
          isDeletable = "true" === row.getAttribute("data-mdc-deletable") || !!row.querySelector('[data-mdc-deletable="true"]'),
          chipLabel = gridCell && isDeletable ? readChipLabel(gridCell) : "";
        chipLabel && chipLabels.add(chipLabel)
      }
  return [...chipLabels]
}
function setNativeInputValue(input, value) {
  let valueDescriptor = "undefined" == typeof HTMLInputElement
    ? undefined
    : Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  try {
    valueDescriptor?.set?.call(input, value)
  } catch {}
  input.value !== value && (input.value = value)
}
function typeSkillQuery(input, query) {
  input.focus(),
    input.dispatchEvent(new Event("focusin", { bubbles: true })),
    setNativeInputValue(input, ""),
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
    setNativeInputValue(input, query),
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
  try {
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: query[0] || "a" }))
  } catch {
    input.dispatchEvent(new Event("keydown", { bubbles: true }))
  }
}
function dispatchPointerEvent(target, eventType, point) {
  let isPressEvent = "pointerdown" === eventType || "mousedown" === eventType;
  try {
    let event = eventType.startsWith("pointer") && "undefined" != typeof PointerEvent
      ? new PointerEvent(eventType, {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: window,
        button: 0,
        buttons: isPressEvent ? 1 : 0,
        clientX: point.x,
        clientY: point.y,
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
        pressure: isPressEvent ? .5 : 0
      })
      : "undefined" != typeof MouseEvent
        ? new MouseEvent(eventType, {
          bubbles: true,
          cancelable: true,
          composed: true,
          view: window,
          button: 0,
          buttons: isPressEvent ? 1 : 0,
          clientX: point.x,
          clientY: point.y,
          detail: 1
        })
        : new Event(eventType, { bubbles: true, cancelable: true });
    return target.dispatchEvent(event)
  } catch {
    return target.dispatchEvent(new Event(eventType, { bubbles: true, cancelable: true }))
  }
}
async function clickSkillOption(option) {
  let clickTarget = option.querySelector('[jsname="K4r5Ff"]') ?? option;
  try {
    option.scrollIntoView({ block: "nearest", inline: "nearest" })
  } catch {}
  try {
    option.focus({ preventScroll: true })
  } catch {}
  let rect = clickTarget.getBoundingClientRect?.(),
    center = { x: rect ? rect.left + rect.width / 2 : 0, y: rect ? rect.top + rect.height / 2 : 0 },
    dispatchResults = [];
  return dispatchResults.push(dispatchPointerEvent(clickTarget, "pointerdown", center)),
    dispatchResults.push(dispatchPointerEvent(clickTarget, "mousedown", center)),
    await new Promise(resolve => setTimeout(resolve, 50)),
    dispatchResults.push(dispatchPointerEvent(clickTarget, "pointerup", center)),
    dispatchResults.push(dispatchPointerEvent(clickTarget, "mouseup", center)),
    dispatchResults.push(dispatchPointerEvent(clickTarget, "click", center)),
    option.isConnected && option.click(),
    {
      targetTag: clickTarget.tagName?.toLowerCase() ?? null,
      targetJsname: clickTarget.getAttribute("jsname"),
      hasLayoutRect: !!rect && rect.width > 0 && rect.height > 0,
      dispatchAccepted: dispatchResults.every(Boolean)
    }
}
function clearSkillsInput(input) {
  setNativeInputValue(input, ""),
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true }))
}
function isInterruptionError(error) {
  return error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError
}
async function fillGoogleSkillsAutocomplete(input, skills, options = {}) {
  let root = options.root ?? document,
    wait = options.wait ?? _cancellation.cancellableDelay,
    attemptCount = 0,
    readCommittedItems = async() => {
      (0, _cancellation.checkpoint)();
      let liveInput = findLiveSkillsInput(input, root);
      return liveInput ? readGoogleSkillChips(liveInput, root) : []
    },
    adapter = {
      readCommittedItems: readCommittedItems,
      readCommittedItemsOnInterruption() {
        let connectedInput = findLiveSkillsInput(input, root);
        return connectedInput ? readGoogleSkillChips(connectedInput, root) : []
      },
      async attemptExactItem(skill) {
        (0, _cancellation.checkpoint)(), attemptCount += 1;
        let attempt = attemptCount,
          hasTypedQuery = false,
          committedCount = 0;
        try {
          let attemptInput = findLiveSkillsInput(input, root);
          if (!attemptInput) {
            logSkillsDebug("attempt:no-live-input", { attempt: attempt });
            return
          }
          logSkillsDebug(
            "attempt:start",
            { attempt: attempt, ...describeListboxState(attemptInput, root) }
          ),
            typeSkillQuery(attemptInput, skill),
            hasTypedQuery = true;
          let hasClickedOption = false,
            listboxState = describeListboxState(attemptInput, root);
          for (let poll = 0; poll < 20; poll += 1) {
            (0, _cancellation.checkpoint)();
            let currentInput = findLiveSkillsInput(input, root);
            if (!currentInput) break;
            let listbox = findSkillsListbox(currentInput, root);
            listboxState = describeListboxState(currentInput, root);
            let exactOption = listbox ? findExactGoogleSkillOption(listbox, skill) : null;
            if (exactOption) {
              (0, _cancellation.checkpoint)(),
                logSkillsDebug("attempt:exact-option-found", {
                  attempt: attempt,
                  poll: poll,
                  optionCount: listbox?.querySelectorAll('[role="option"]').length ?? 0,
                  listboxSource: listbox?.id && listbox.id === currentInput.getAttribute("aria-controls") ? "aria-controls" : "scoped-label"
                });
              let clickResult = await clickSkillOption(exactOption);
              hasClickedOption = true,
                logSkillsDebug("attempt:click-dispatched", {
                  attempt: attempt,
                  optionConnectedAfterClick: exactOption.isConnected,
                  ...clickResult
                });
              break
            }
            await wait(100)
          }
          if (!hasClickedOption) {
            logSkillsDebug("attempt:no-exact-option", { attempt: attempt, ...listboxState });
            return
          }
          let normalizedSkill = normalizeText(skill);
          for (let commitPoll = 0; commitPoll < 10; commitPoll += 1) {
            (0, _cancellation.checkpoint)();
            let committedItems = await readCommittedItems();
            if (committedCount = committedItems.length,
              committedItems.some(committedItem => normalizeText(committedItem) === normalizedSkill)) {
              logSkillsDebug(
                "attempt:chip-committed",
                { attempt: attempt, poll: commitPoll, committedCount: committedCount }
              );
              return
            }
            await wait(100)
          }
          logSkillsDebug(
            "attempt:click-not-committed",
            { attempt: attempt, committedCount: committedCount }
          )
        } finally {
          if (hasTypedQuery) try {
            let inputToClear = findLiveSkillsInput(input, root);
            inputToClear && clearSkillsInput(inputToClear)
          } catch {}
        }
      }
    };
  logSkillsDebug("fill:start", { requestedCount: skills.length });
  try {
    let result = await fillGoogleSkillItems(skills, adapter, {
      maxItems: 25,
      maxAttempts: 2,
      isInterruption: isInterruptionError,
      onInterruptedResult: options.onInterruptedResult
    });
    return logSkillsDebug("fill:complete", {
      status: result.status,
      requestedCount: result.requestedItems.length,
      succeededCount: result.succeededItems.length,
      failedCount: result.failedItems.length
    }),
      result
  } catch (error) {
    throw logSkillsDebug("fill:interrupted", {
      interruption: isInterruptionError(error),
      errorName: error instanceof Error ? error.name : typeof error
    }),
      error
  }
}
function dedupeSkillItems(items) {
  let seenKeys = new Set, uniqueItems = [];
  for (let item of items) {
    let display = item.trim(), key = toSkillKey(item);
    !display || seenKeys.has(key) || (seenKeys.add(key),
      uniqueItems.push({ display: display, key: key }))
  }
  return uniqueItems
}
function toSkillKeySet(items) {
  return new Set(items.map(toSkillKey).filter(Boolean))
}
function resolveFillStatus(requestedItems, succeededItems, failedItems) {
  return requestedItems.length > 0 && 0 === failedItems.length
    ? "filled"
    : succeededItems.length > 0 && failedItems.length > 0 ? "partial" : "missing"
}
function toNonNegativeInteger(value, fallback) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback
}
async function fillGoogleSkillItems(items, adapter, options = {}) {
  let uniqueItems = dedupeSkillItems(items),
    allRequestedItems = uniqueItems.map(({ display: display }) => display),
    succeededItems = [],
    failedItems = [],
    requestedItems = [],
    maxItems = toNonNegativeInteger(options.maxItems, 25),
    maxAttempts = Math.max(1, toNonNegativeInteger(options.maxAttempts, 2)),
    inFlightItem = null,
    buildProgressResult = () => ({
      status: succeededItems.length > 0 ? "partial" : "missing",
      requestedItems: [...requestedItems],
      succeededItems: [...succeededItems],
      failedItems: [...failedItems]
    }),
    buildInterruptedResult = committedItems => {
      let committedKeys = toSkillKeySet(committedItems),
        requestedKeys = new Set(requestedItems.map(toSkillKey)),
        relevantItems = uniqueItems.filter(candidate => requestedKeys.has(candidate.key) || inFlightItem?.key === candidate.key && committedKeys.has(candidate.key)),
        committedDisplays = [],
        uncommittedDisplays = [];
      for (let relevantItem of relevantItems)
        committedKeys.has(relevantItem.key)
          ? committedDisplays.push(relevantItem.display)
          : uncommittedDisplays.push(relevantItem.display);
      return {
        status: committedDisplays.length > 0 ? "partial" : "missing",
        requestedItems: relevantItems.map(({ display: display }) => display),
        succeededItems: committedDisplays,
        failedItems: uncommittedDisplays
      }
    },
    handleInterruption = async error => {
      if (!options.isInterruption?.(error)) return;
      let interruptedResult = buildProgressResult();
      if (adapter.readCommittedItemsOnInterruption)
        try {
          interruptedResult = buildInterruptedResult([...await adapter.readCommittedItemsOnInterruption()])
        } catch {}
      try {
        await options.onInterruptedResult?.(interruptedResult)
      } catch {}
      throw error
    },
    readCommittedKeys = async() => {
      try {
        let committedList = [...await adapter.readCommittedItems()];
        return { ok: true, keys: toSkillKeySet(committedList) }
      } catch (readError) {
        return await handleInterruption(readError), { ok: false }
      }
    },
    committedState = await readCommittedKeys(),
    settleRemainingItems = (startIndex, knownKeys) => {
      for (let remainingItem of uniqueItems.slice(startIndex))
        knownKeys.has(remainingItem.key)
          ? succeededItems.push(remainingItem.display)
          : failedItems.push(remainingItem.display),
          requestedItems.push(remainingItem.display)
    };
  for (let itemIndex = 0; itemIndex < uniqueItems.length; itemIndex += 1) {
    let item = uniqueItems[itemIndex],
      currentKeys = committedState.ok ? committedState.keys : new Set;
    if (committedState.ok && currentKeys.has(item.key)) {
      succeededItems.push(item.display),
        requestedItems.push(item.display);
      continue
    }
    if (committedState.ok && currentKeys.size >= maxItems) {
      settleRemainingItems(itemIndex, currentKeys);
      break
    }
    let isCommitted = false, isLimitReached = false;
    inFlightItem = item;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        await adapter.attemptExactItem(item.display)
      } catch (attemptError) {
        await handleInterruption(attemptError)
      }
      if (currentKeys = (committedState = await readCommittedKeys()).ok ? committedState.keys : new Set,
        committedState.ok && currentKeys.has(item.key)) {
        isCommitted = true;
        break
      }
      if (committedState.ok && currentKeys.size >= maxItems) {
        isLimitReached = true;
        break
      }
    }
    if (isCommitted) {
      succeededItems.push(item.display),
        requestedItems.push(item.display),
        inFlightItem = null;
      continue
    }
    if (isLimitReached) {
      settleRemainingItems(itemIndex, currentKeys),
        inFlightItem = null;
      break
    }
    failedItems.push(item.display),
      requestedItems.push(item.display),
      inFlightItem = null
  }
  let finalState = await readCommittedKeys(),
    finalKeys = finalState.ok ? finalState.keys : new Set,
    finalSucceededItems = finalState.ok
      ? uniqueItems.filter(({ key: key }) => finalKeys.has(key))
        .map(({ display: succeededDisplay }) => succeededDisplay)
      : [],
    finalFailedItems = finalState.ok
      ? uniqueItems.filter(({ key: itemKey }) => !finalKeys.has(itemKey))
        .map(({ display: failedDisplay }) => failedDisplay)
      : [...allRequestedItems];
  return {
    status: resolveFillStatus(allRequestedItems, finalSucceededItems, finalFailedItems),
    requestedItems: allRequestedItems,
    succeededItems: finalSucceededItems,
    failedItems: finalFailedItems
  }
}
