import { CancelledError, SkippedError, cancellableDelay, checkpoint } from "../../fill/methods/cancellation";
import { findAutocompleteListbox } from "../../fill/methods/autocomplete-listbox";
import { GOOGLE_SKILLS_LABEL } from "../../constants/sites/google";
export { GOOGLE_SKILLS_LABEL };
function toSkillKey(skill) {
  return normalizeText(skill);
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function readNormalizedText(element) {
  return normalizeText(element.textContent ?? "");
}
function readChipLabel(chipCell) {
  const chipClone = chipCell.cloneNode(true);
  for (const deleteButton of Array.from(chipClone.querySelectorAll('[data-mdc-deletable="true"]'))) deleteButton.remove();
  return readNormalizedText(chipClone);
}
function findSkillsFieldContainer(input) {
  return input.closest(".rbgmcb")?.parentElement ?? input.closest(".Pmvvze") ?? input.parentElement;
}
function findLiveSkillsInput(input, root) {
  const ariaLabel = input.getAttribute("aria-label") ?? GOOGLE_SKILLS_LABEL;
  const fieldContainer = findSkillsFieldContainer(input);
  const searchRoots = [fieldContainer, root].filter((candidateRoot, index, roots) => !!candidateRoot && candidateRoot.isConnected && roots.indexOf(candidateRoot) === index);
  for (const searchRoot of searchRoots) {
    const liveInput = Array.from(searchRoot.querySelectorAll('input[role="combobox"]')).find(combobox => combobox.isConnected && (combobox.getAttribute("aria-label") ?? "") === ariaLabel);
    if (liveInput) return liveInput;
  }
  return null;
}
function findSkillsListbox(input, root) {
  return findAutocompleteListbox(input, root, input.closest(".Pmvvze"));
}
function describeListboxState(input, root) {
  const controlsId = input.getAttribute("aria-controls");
  const controlledTarget = controlsId ? root.getElementById(controlsId) : null;
  const fieldScope = input.closest(".Pmvvze");
  const inputLabel = normalizeText(input.getAttribute("aria-label") ?? "");
  const scopedListboxes = fieldScope ? Array.from(fieldScope.querySelectorAll('[role="listbox"]')) : [];
  return {
    inputConnected: input.isConnected,
    inputExpanded: input.getAttribute("aria-expanded") === "true",
    controlledTargetPresent: !!controlledTarget,
    controlledTargetRole: controlledTarget?.getAttribute("role") ?? null,
    scopedListboxCount: scopedListboxes.filter(listbox => listbox.isConnected).length,
    exactLabelListboxCount: scopedListboxes.filter(scopedListbox => scopedListbox.isConnected && normalizeText(scopedListbox.getAttribute("aria-label") ?? "") === inputLabel).length
  };
}
function logSkillsDebug(eventName, details) {
  console.log(`[GoogleSkillsDebug] ${eventName} ${JSON.stringify(details)}`);
}
export function findExactGoogleSkillOption(listbox, skill) {
  const normalizedSkill = normalizeText(skill);
  return normalizedSkill ? Array.from(listbox.querySelectorAll('[role="option"]')).find(option => readNormalizedText(option) === normalizedSkill) ?? null : null;
}
export function readGoogleSkillChips(input, root = document) {
  const fieldScope = input.closest(".Pmvvze");
  const searchRoot = fieldScope ?? findSkillsFieldContainer(input) ?? root;
  const chipLabels = new Set();
  const grids = Array.from(searchRoot.querySelectorAll('[role="grid"]'));
  for (const grid of grids) if (!(!grid.isConnected || grid.closest('[role="listbox"]'))) for (const row of Array.from(grid.querySelectorAll('[role="row"]'))) {
    if (!row.isConnected) continue;
    const gridCell = row.querySelector('[role="gridcell"]');
    const isDeletable = row.getAttribute("data-mdc-deletable") === "true" || !!row.querySelector('[data-mdc-deletable="true"]');
    const chipLabel = gridCell && isDeletable ? readChipLabel(gridCell) : "";
    if (chipLabel) chipLabels.add(chipLabel);
  }
  return [...chipLabels];
}
function setNativeInputValue(input, value) {
  const valueDescriptor = typeof HTMLInputElement === "undefined" ? undefined : Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  try {
    valueDescriptor?.set?.call(input, value);
  } catch {}
  if (input.value !== value) input.value = value;
}
function typeSkillQuery(input, query) {
  input.focus();
  input.dispatchEvent(new Event("focusin", {
    bubbles: true
  }));
  setNativeInputValue(input, "");
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
  setNativeInputValue(input, query);
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
  try {
    input.dispatchEvent(new KeyboardEvent("keydown", {
      bubbles: true,
      key: query[0] || "a"
    }));
  } catch {
    input.dispatchEvent(new Event("keydown", {
      bubbles: true
    }));
  }
}
function dispatchPointerEvent(target, eventType, point) {
  const isPressEvent = eventType === "pointerdown" || eventType === "mousedown";
  try {
    const event = eventType.startsWith("pointer") && typeof PointerEvent !== "undefined" ? new PointerEvent(eventType, {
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
      pressure: isPressEvent ? 0.5 : 0
    }) : typeof MouseEvent !== "undefined" ? new MouseEvent(eventType, {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      button: 0,
      buttons: isPressEvent ? 1 : 0,
      clientX: point.x,
      clientY: point.y,
      detail: 1
    }) : new Event(eventType, {
      bubbles: true,
      cancelable: true
    });
    return target.dispatchEvent(event);
  } catch {
    return target.dispatchEvent(new Event(eventType, {
      bubbles: true,
      cancelable: true
    }));
  }
}
async function clickSkillOption(option) {
  const clickTarget = option.querySelector('[jsname="K4r5Ff"]') ?? option;
  try {
    option.scrollIntoView({
      block: "nearest",
      inline: "nearest"
    });
  } catch {}
  try {
    option.focus({
      preventScroll: true
    });
  } catch {}
  const rect = clickTarget.getBoundingClientRect?.();
  const center = {
    x: rect ? rect.left + rect.width / 2 : 0,
    y: rect ? rect.top + rect.height / 2 : 0
  };
  const dispatchResults = [];
  dispatchResults.push(dispatchPointerEvent(clickTarget, "pointerdown", center));
  dispatchResults.push(dispatchPointerEvent(clickTarget, "mousedown", center));
  await new Promise(resolve => setTimeout(resolve, 50));
  dispatchResults.push(dispatchPointerEvent(clickTarget, "pointerup", center));
  dispatchResults.push(dispatchPointerEvent(clickTarget, "mouseup", center));
  dispatchResults.push(dispatchPointerEvent(clickTarget, "click", center));
  if (option.isConnected) option.click();
  return {
    targetTag: clickTarget.tagName?.toLowerCase() ?? null,
    targetJsname: clickTarget.getAttribute("jsname"),
    hasLayoutRect: !!rect && rect.width > 0 && rect.height > 0,
    dispatchAccepted: dispatchResults.every(Boolean)
  };
}
function clearSkillsInput(input) {
  setNativeInputValue(input, "");
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
}
function isInterruptionError(error) {
  return error instanceof CancelledError || error instanceof SkippedError;
}
export async function fillGoogleSkillsAutocomplete(input, skills, options: Record<string, any> = {}) {
  const root = options.root ?? document;
  const wait = options.wait ?? cancellableDelay;
  let attemptCount = 0;
  const readCommittedItems = async () => {
    checkpoint();
    const liveInput = findLiveSkillsInput(input, root);
    return liveInput ? readGoogleSkillChips(liveInput, root) : [];
  };
  const adapter = {
    readCommittedItems,
    readCommittedItemsOnInterruption() {
      const connectedInput = findLiveSkillsInput(input, root);
      return connectedInput ? readGoogleSkillChips(connectedInput, root) : [];
    },
    async attemptExactItem(skill) {
      checkpoint();
      attemptCount += 1;
      const attempt = attemptCount;
      let hasTypedQuery = false;
      let committedCount = 0;
      try {
        const attemptInput = findLiveSkillsInput(input, root);
        if (!attemptInput) {
          logSkillsDebug("attempt:no-live-input", {
            attempt
          });
          return;
        }
        logSkillsDebug("attempt:start", {
          attempt,
          ...describeListboxState(attemptInput, root)
        });
        typeSkillQuery(attemptInput, skill);
        hasTypedQuery = true;
        let hasClickedOption = false;
        let listboxState = describeListboxState(attemptInput, root);
        for (let poll = 0; poll < 20; poll += 1) {
          checkpoint();
          const currentInput = findLiveSkillsInput(input, root);
          if (!currentInput) break;
          const listbox = findSkillsListbox(currentInput, root);
          listboxState = describeListboxState(currentInput, root);
          const exactOption = listbox ? findExactGoogleSkillOption(listbox, skill) : null;
          if (exactOption) {
            checkpoint();
            logSkillsDebug("attempt:exact-option-found", {
              attempt,
              poll,
              optionCount: listbox?.querySelectorAll('[role="option"]').length ?? 0,
              listboxSource: listbox?.id && listbox.id === currentInput.getAttribute("aria-controls") ? "aria-controls" : "scoped-label"
            });
            const clickResult = await clickSkillOption(exactOption);
            hasClickedOption = true;
            logSkillsDebug("attempt:click-dispatched", {
              attempt,
              optionConnectedAfterClick: exactOption.isConnected,
              ...clickResult
            });
            break;
          }
          await wait(100);
        }
        if (!hasClickedOption) {
          logSkillsDebug("attempt:no-exact-option", {
            attempt,
            ...listboxState
          });
          return;
        }
        const normalizedSkill = normalizeText(skill);
        for (let commitPoll = 0; commitPoll < 10; commitPoll += 1) {
          checkpoint();
          const committedItems = await readCommittedItems();
          committedCount = committedItems.length;
          if (committedItems.some(committedItem => normalizeText(committedItem) === normalizedSkill)) {
            logSkillsDebug("attempt:chip-committed", {
              attempt,
              poll: commitPoll,
              committedCount
            });
            return;
          }
          await wait(100);
        }
        logSkillsDebug("attempt:click-not-committed", {
          attempt,
          committedCount
        });
      } finally {
        if (hasTypedQuery) try {
          const inputToClear = findLiveSkillsInput(input, root);
          if (inputToClear) clearSkillsInput(inputToClear);
        } catch {}
      }
    }
  };
  logSkillsDebug("fill:start", {
    requestedCount: skills.length
  });
  try {
    const result = await fillGoogleSkillItems(skills, adapter, {
      maxItems: 25,
      maxAttempts: 2,
      isInterruption: isInterruptionError,
      onInterruptedResult: options.onInterruptedResult
    });
    logSkillsDebug("fill:complete", {
      status: result.status,
      requestedCount: result.requestedItems.length,
      succeededCount: result.succeededItems.length,
      failedCount: result.failedItems.length
    });
    return result;
  } catch (error) {
    logSkillsDebug("fill:interrupted", {
      interruption: isInterruptionError(error),
      errorName: error instanceof Error ? error.name : typeof error
    });
    throw error;
  }
}
function dedupeSkillItems(items) {
  const seenKeys = new Set();
  const uniqueItems = [];
  for (const item of items) {
    const display = item.trim();
    const key = toSkillKey(item);
    if (!(!display || seenKeys.has(key))) {
      seenKeys.add(key);
      uniqueItems.push({
        display,
        key
      });
    }
  }
  return uniqueItems;
}
function toSkillKeySet(items) {
  return new Set(items.map(toSkillKey).filter(Boolean));
}
function resolveFillStatus(requestedItems, succeededItems, failedItems) {
  return requestedItems.length > 0 && failedItems.length === 0 ? "filled" : succeededItems.length > 0 && failedItems.length > 0 ? "partial" : "missing";
}
function toNonNegativeInteger(value, fallback) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
}
export async function fillGoogleSkillItems(items, adapter, options: Record<string, any> = {}) {
  const uniqueItems = dedupeSkillItems(items);
  const allRequestedItems = uniqueItems.map(({
    display
  }) => display);
  const succeededItems = [];
  const failedItems = [];
  const requestedItems = [];
  const maxItems = toNonNegativeInteger(options.maxItems, 25);
  const maxAttempts = Math.max(1, toNonNegativeInteger(options.maxAttempts, 2));
  let inFlightItem = null;
  const buildProgressResult = () => ({
    status: succeededItems.length > 0 ? "partial" : "missing",
    requestedItems: [...requestedItems],
    succeededItems: [...succeededItems],
    failedItems: [...failedItems]
  });
  const buildInterruptedResult = committedItems => {
    const committedKeys = toSkillKeySet(committedItems);
    const requestedKeys = new Set(requestedItems.map(toSkillKey));
    const relevantItems = uniqueItems.filter(candidate => requestedKeys.has(candidate.key) || inFlightItem?.key === candidate.key && committedKeys.has(candidate.key));
    const committedDisplays = [];
    const uncommittedDisplays = [];
    for (const relevantItem of relevantItems) if (committedKeys.has(relevantItem.key)) committedDisplays.push(relevantItem.display);else uncommittedDisplays.push(relevantItem.display);
    return {
      status: committedDisplays.length > 0 ? "partial" : "missing",
      requestedItems: relevantItems.map(({
        display
      }) => display),
      succeededItems: committedDisplays,
      failedItems: uncommittedDisplays
    };
  };
  const handleInterruption = async error => {
    if (!options.isInterruption?.(error)) return;
    let interruptedResult = buildProgressResult();
    if (adapter.readCommittedItemsOnInterruption) try {
      interruptedResult = buildInterruptedResult([...(await adapter.readCommittedItemsOnInterruption())]);
    } catch {}
    try {
      await options.onInterruptedResult?.(interruptedResult);
    } catch {}
    throw error;
  };
  const readCommittedKeys = async () => {
    try {
      const committedList = [...(await adapter.readCommittedItems())];
      return {
        ok: true,
        keys: toSkillKeySet(committedList)
      };
    } catch (readError) {
      await handleInterruption(readError);
      return {
        ok: false
      };
    }
  };
  let committedState = await readCommittedKeys();
  const settleRemainingItems = (startIndex, knownKeys) => {
    for (const remainingItem of uniqueItems.slice(startIndex)) {
      if (knownKeys.has(remainingItem.key)) succeededItems.push(remainingItem.display);else failedItems.push(remainingItem.display);
      requestedItems.push(remainingItem.display);
    }
  };
  for (let itemIndex = 0; itemIndex < uniqueItems.length; itemIndex += 1) {
    const item = uniqueItems[itemIndex];
    let currentKeys = committedState.ok ? committedState.keys : new Set();
    if (committedState.ok && currentKeys.has(item.key)) {
      succeededItems.push(item.display);
      requestedItems.push(item.display);
      continue;
    }
    if (committedState.ok && currentKeys.size >= maxItems) {
      settleRemainingItems(itemIndex, currentKeys);
      break;
    }
    let isCommitted = false;
    let isLimitReached = false;
    inFlightItem = item;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        await adapter.attemptExactItem(item.display);
      } catch (attemptError) {
        await handleInterruption(attemptError);
      }
      currentKeys = (committedState = await readCommittedKeys()).ok ? committedState.keys : new Set();
      if (committedState.ok && currentKeys.has(item.key)) {
        isCommitted = true;
        break;
      }
      if (committedState.ok && currentKeys.size >= maxItems) {
        isLimitReached = true;
        break;
      }
    }
    if (isCommitted) {
      succeededItems.push(item.display);
      requestedItems.push(item.display);
      inFlightItem = null;
      continue;
    }
    if (isLimitReached) {
      settleRemainingItems(itemIndex, currentKeys);
      inFlightItem = null;
      break;
    }
    failedItems.push(item.display);
    requestedItems.push(item.display);
    inFlightItem = null;
  }
  const finalState = await readCommittedKeys();
  const finalKeys = finalState.ok ? finalState.keys : new Set();
  const finalSucceededItems = finalState.ok ? uniqueItems.filter(({
    key
  }) => finalKeys.has(key)).map(({
    display: succeededDisplay
  }) => succeededDisplay) : [];
  const finalFailedItems = finalState.ok ? uniqueItems.filter(({
    key: itemKey
  }) => !finalKeys.has(itemKey)).map(({
    display: failedDisplay
  }) => failedDisplay) : [...allRequestedItems];
  return {
    status: resolveFillStatus(allRequestedItems, finalSucceededItems, finalFailedItems),
    requestedItems: allRequestedItems,
    succeededItems: finalSucceededItems,
    failedItems: finalFailedItems
  };
}
