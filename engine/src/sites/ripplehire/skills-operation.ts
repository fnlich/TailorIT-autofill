import { cancellableDelay } from "../../fill/methods/cancellation";
import { KEY_CODE } from "../../constants/sites/ripplehire";
function normalizeSkillKey(text) {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}
export function normalizeRipplehireSkillItems(items) {
  const rawItems = Array.isArray(items) ? items : typeof items === "string" ? items.split(",") : [];
  const seenKeys = new Set();
  return rawItems.reduce((normalizedItems, item) => {
    if (typeof item !== "string") return normalizedItems;
    const cleanedItem = item.replace(/\s+/g, " ").trim();
    const itemKey = normalizeSkillKey(cleanedItem);
    if (cleanedItem && !seenKeys.has(itemKey)) {
      seenKeys.add(itemKey);
      normalizedItems.push(cleanedItem);
    }
    return normalizedItems;
  }, []);
}
function getFillStatus(requestedItems, succeededItems, failedItems) {
  return requestedItems.length > 0 && failedItems.length === 0 ? "filled" : succeededItems.length ? "partial" : "missing";
}
function toNonNegativeInt(value, fallback) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
}
export async function fillRipplehireSkillItems(items, adapter, options: Record<string, any> = {}) {
  const requestedItems = normalizeRipplehireSkillItems(items);
  const maxItems = Math.min(20, toNonNegativeInt(options.maxItems, 20));
  const maxAttempts = Math.min(2, Math.max(1, toNonNegativeInt(options.maxAttempts, 2)));
  const toKeySet = labels => new Set(labels.map(normalizeSkillKey).filter(Boolean));
  let readFailureCount = 0;
  const handleInterruption = async interruption => {
    let latestKeys = new Set();
    try {
      latestKeys = toKeySet([...(adapter.readCommittedItemsOnInterruption ? await adapter.readCommittedItemsOnInterruption() : await adapter.readCommittedItems())]);
    } catch {}
    const committedItems = requestedItems.filter(item => latestKeys.has(normalizeSkillKey(item)));
    const uncommittedItems = requestedItems.filter(item => !latestKeys.has(normalizeSkillKey(item)));
    const interruptedResult = {
      status: getFillStatus(requestedItems, committedItems, uncommittedItems),
      requestedItems,
      succeededItems: committedItems,
      failedItems: uncommittedItems
    };
    try {
      await options.onInterruptedResult?.(interruptedResult);
    } catch {}
    try {
      await adapter.clearTransientInput?.();
    } catch {}
    throw interruption;
  };
  const readCommittedKeys = async () => {
    try {
      return toKeySet([...(await adapter.readCommittedItems())]);
    } catch (error) {
      if (options.isInterruption?.(error)) await handleInterruption(error);
      readFailureCount += 1;
      logSkillsDebug("read-failed", {
        requestedCount: requestedItems.length,
        readFailureCount
      });
      return null;
    }
  };
  let committedKeys = await readCommittedKeys();
  const initialCommittedCount = committedKeys?.size ?? 0;
  logSkillsDebug("fill-start", {
    requestedCount: requestedItems.length,
    initialCommittedCount,
    maxItems,
    capacityRemaining: committedKeys ? Math.max(0, maxItems - committedKeys.size) : maxItems
  });
  let hasLoggedCapacity = false;
  for (const item of requestedItems) {
    const itemKey = normalizeSkillKey(item);
    if (!committedKeys?.has(itemKey)) {
      if (committedKeys && committedKeys.size >= maxItems) {
        if (!hasLoggedCapacity) {
          logSkillsDebug("capacity-reached", {
            requestedCount: requestedItems.length,
            committedCount: committedKeys.size,
            maxItems,
            capacityRemaining: 0
          });
          hasLoggedCapacity = true;
        }
        continue;
      }
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        try {
          await adapter.attemptExactItem(item);
        } catch (error) {
          if (options.isInterruption?.(error)) await handleInterruption(error);
        }
        committedKeys = await readCommittedKeys();
        if (committedKeys?.has(itemKey) || committedKeys && committedKeys.size >= maxItems) break;
      }
    }
  }
  const finalCommittedKeys = await readCommittedKeys();
  const succeededItems = finalCommittedKeys ? requestedItems.filter(item => finalCommittedKeys.has(normalizeSkillKey(item))) : [];
  const failedItems = finalCommittedKeys ? requestedItems.filter(item => !finalCommittedKeys.has(normalizeSkillKey(item))) : [...requestedItems];
  return {
    status: getFillStatus(requestedItems, succeededItems, failedItems),
    requestedItems,
    succeededItems,
    failedItems
  };
}
function getSkillsHiddenInput(field, root) {
  const element = field.id ? root.getElementById(field.id) : null;
  return element?.tagName?.toLowerCase() === "input" ? element : null;
}
function getTokenSearchInput(field, root) {
  const hiddenInput = getSkillsHiddenInput(field, root);
  const searchInput = hiddenInput ? root.getElementById(`token-input-${hiddenInput.id}`) : null;
  return searchInput?.tagName?.toLowerCase() === "input" ? searchInput : null;
}
function readCommittedTokenLabels(field, root) {
  const hiddenInput = getSkillsHiddenInput(field, root);
  const formGroup = hiddenInput?.closest(".form-group") ?? hiddenInput?.parentElement;
  return formGroup ? Array.from(formGroup.querySelectorAll("li.token-input-token-facebook > p")).map(tokenParagraph => tokenParagraph.textContent?.replace(/\s+/g, " ").trim() || "").filter(Boolean) : [];
}
function clearInputValue(input) {
  if (input) {
    input.value = "";
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  }
}
function dispatchEscapeKey(input) {
  if (!input) return;
  const escapeEvent = typeof KeyboardEvent === "undefined" ? new Event("keydown", {
    bubbles: true,
    cancelable: true
  }) : new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key: "Escape",
    code: "Escape",
    keyCode: 27,
    which: 27
  });
  for (const keyProp of ["keyCode", "which"]) if (escapeEvent[keyProp] !== 27) Object.defineProperty(escapeEvent, keyProp, {
    value: 27
  });
  input.dispatchEvent(escapeEvent);
}
function createLetterKeyEvent(eventType) {
  const eventInit = {
    bubbles: true,
    cancelable: true,
    key: "a",
    code: "KeyA",
    keyCode: KEY_CODE,
    which: KEY_CODE
  };
  const keyEvent = typeof KeyboardEvent === "undefined" ? new Event(eventType, eventInit) : new KeyboardEvent(eventType, eventInit);
  for (const keyProp of ["keyCode", "which"]) if (Number(keyEvent[keyProp]) !== KEY_CODE) try {
    Object.defineProperty(keyEvent, keyProp, {
      value: KEY_CODE
    });
  } catch {}
  return keyEvent;
}
function typeSearchQuery(input, query) {
  for (const eventType of (input.focus(), clearInputValue(input), input.value = query, input.dispatchEvent(new Event("input", {
    bubbles: true
  })), input.dispatchEvent(new Event("change", {
    bubbles: true
  })), ["keydown", "keyup"])) input.dispatchEvent(createLetterKeyEvent(eventType));
}
function buildSearchQueries(skill) {
  const normalizedSkill = skill.replace(/\s+/g, " ").trim();
  if (!normalizedSkill) return [];
  const queries = [normalizedSkill];
  const strippedSkill = normalizedSkill.replace(/\s+skills?$/i, "").trim();
  if (strippedSkill.length >= 3 && normalizeSkillKey(strippedSkill) !== normalizeSkillKey(normalizedSkill)) queries.push(strippedSkill);
  return queries;
}
function isElementVisible(element) {
  for (let current = element; current; current = current.parentElement) {
    if (!current.isConnected || current.hidden) return false;
    const computedStyle = current.ownerDocument?.defaultView?.getComputedStyle?.(current);
    const display = computedStyle?.display ?? current.style.display;
    const visibility = computedStyle?.visibility ?? current.style.visibility;
    if (display === "none" || visibility === "hidden" || visibility === "collapse") return false;
  }
  return true;
}
function logSkillsDebug(reason, details) {
  console.debug(`[RipplehireSkills] ${JSON.stringify({
    reason,
    ...details
  })}`);
}
export function createRipplehireSkillsDomAdapter(field, options: Record<string, any> = {}) {
  const root = options.root ?? document;
  const wait = options.wait ?? cancellableDelay;
  const dropdownWaitMs = Math.max(2000, toNonNegativeInt(options.dropdownWaitMs, 8000));
  const pollIntervalMs = Math.max(1, toNonNegativeInt(options.pollIntervalMs, 50));
  let attemptCount = 0;
  let captureCount = 0;
  const readCommittedItems = () => readCommittedTokenLabels(field, root);
  const clearTransientInput = () => {
    const searchInput = getTokenSearchInput(field, root);
    clearInputValue(searchInput);
    dispatchEscapeKey(searchInput);
  };
  const captureCandidateItems = async skill => {
    const captureId = ++captureCount;
    const candidates = [];
    const seenCandidateKeys = new Set();
    let queryCount = 0;
    for (const query of buildSearchQueries(skill)) {
      const searchInput = getTokenSearchInput(field, root);
      if (!searchInput || normalizeSkillKey(query).length < 3) break;
      queryCount += 1;
      try {
        const initialDropdowns = Array.from(root.querySelectorAll(".token-input-dropdown-facebook")).filter(isElementVisible);
        const initialDropdown = initialDropdowns.length === 1 ? initialDropdowns[0] : null;
        const initialDropdownText = initialDropdown ? normalizeSkillKey(initialDropdown.textContent || "") : "";
        let hasDropdownChanged = initialDropdowns.length === 0;
        typeSearchQuery(searchInput, query);
        for (let elapsedMs = 0; elapsedMs <= dropdownWaitMs; elapsedMs += pollIntervalMs) {
          const dropdowns = Array.from(root.querySelectorAll(".token-input-dropdown-facebook")).filter(isElementVisible);
          if (dropdowns.length > 1) break;
          if (dropdowns.length === 0) {
            hasDropdownChanged ||= initialDropdowns.length > 0;
            await wait(pollIntervalMs);
            continue;
          }
          if (dropdowns.length === 1) {
            const dropdownText = normalizeSkillKey(dropdowns[0].textContent || "");
            if (!(hasDropdownChanged ||= dropdowns[0] !== initialDropdown || dropdownText !== initialDropdownText)) {
              await wait(pollIntervalMs);
              continue;
            }
            const optionLabels = Array.from(dropdowns[0].querySelectorAll("li")).map(optionItem => optionItem.textContent?.replace(/\s+/g, " ").trim() || "").filter(Boolean);
            for (const optionLabel of optionLabels) {
              const optionKey = normalizeSkillKey(optionLabel);
              if (!seenCandidateKeys.has(optionKey) && candidates.length < 25) {
                seenCandidateKeys.add(optionKey);
                candidates.push(optionLabel);
              }
            }
            if (optionLabels.length > 0) break;
          }
          await wait(pollIntervalMs);
        }
      } finally {
        clearTransientInput();
      }
      if (candidates.length > 0) break;
    }
    logSkillsDebug("candidate-capture", {
      capture: captureId,
      queryCount,
      candidateCount: candidates.length
    });
    return candidates;
  };
  return {
    readCommittedItems,
    readCommittedItemsOnInterruption: readCommittedItems,
    captureCandidateItems,
    clearTransientInput,
    async attemptExactItem(skill) {
      const attemptId = ++attemptCount;
      const skillKey = normalizeSkillKey(skill);
      const searchInput = getTokenSearchInput(field, root);
      if (!searchInput || skillKey.length < 3) {
        clearInputValue(searchInput);
        logSkillsDebug(searchInput ? "below-min-chars" : "missing-search", {
          attempt: attemptId
        });
        return false;
      }
      try {
        for (const tokenInputId of ["token-input-primarySkills", "token-input-secondarySkills"]) dispatchEscapeKey(root.getElementById(tokenInputId));
        logSkillsDebug("search-start", {
          attempt: attemptId,
          waitBudgetMs: dropdownWaitMs
        });
        typeSearchQuery(searchInput, skill);
        let sawDropdown = false;
        let sawSearching = false;
        let maxObservedOptionCount = 0;
        for (let elapsedMs = 0; elapsedMs <= dropdownWaitMs; elapsedMs += pollIntervalMs) {
          const dropdowns = Array.from(root.querySelectorAll(".token-input-dropdown-facebook")).filter(isElementVisible);
          if (dropdowns.length > 1) {
            logSkillsDebug("ambiguous-dropdown", {
              attempt: attemptId,
              dropdownCount: dropdowns.length
            });
            return false;
          }
          if (dropdowns.length === 1) {
            sawDropdown = true;
            const listItems = Array.from(dropdowns[0].querySelectorAll("li"));
            const dropdownEntries = [...Array.from(dropdowns[0].querySelectorAll("p")), ...listItems];
            const isSearching = dropdownEntries.some(entry => normalizeSkillKey(entry.textContent || "").includes("searching"));
            const hasNoResults = dropdownEntries.some(entry => /^no (?:results|matches)(?: found)?[.!]?$/.test(normalizeSkillKey(entry.textContent || "")));
            if (hasNoResults && !isSearching) {
              logSkillsDebug("no-results", {
                attempt: attemptId,
                waitedMs: elapsedMs
              });
              return false;
            }
            const optionItems = listItems.filter(item => !normalizeSkillKey(item.textContent || "").includes("searching"));
            maxObservedOptionCount = Math.max(maxObservedOptionCount, optionItems.length);
            sawSearching ||= isSearching;
            const exactMatches = optionItems.filter(option => normalizeSkillKey(option.textContent || "") === skillKey);
            if (exactMatches.length !== 1) {
              if (exactMatches.length > 1) {
                logSkillsDebug("ambiguous-exact", {
                  attempt: attemptId,
                  exactCount: exactMatches.length
                });
                return false;
              }
              if (optionItems.length > 0 && !isSearching) {
                logSkillsDebug("no-exact-option", {
                  attempt: attemptId,
                  dropdownCount: 1,
                  observedOptionCount: maxObservedOptionCount,
                  waitedMs: elapsedMs
                });
                return false;
              }
              await wait(pollIntervalMs);
              continue;
            }
            try {
              exactMatches[0].dispatchEvent(typeof MouseEvent === "undefined" ? new Event("mousedown", {
                bubbles: true,
                cancelable: true
              }) : new MouseEvent("mousedown", {
                bubbles: true,
                cancelable: true,
                button: 0
              }));
            } catch {
              exactMatches[0].dispatchEvent(new Event("mousedown", {
                bubbles: true,
                cancelable: true
              }));
            }
            for (let pollIndex = 0; pollIndex < 10; pollIndex += 1) {
              const committedLabels = readCommittedItems();
              if (committedLabels.some(label => normalizeSkillKey(label) === skillKey)) {
                logSkillsDebug("committed", {
                  attempt: attemptId,
                  dropdownCount: 1,
                  committedCount: committedLabels.length
                });
                return true;
              }
              await wait(pollIntervalMs);
            }
            logSkillsDebug("not-committed", {
              attempt: attemptId,
              dropdownCount: 1
            });
            return false;
          }
          await wait(pollIntervalMs);
        }
        const failureReason = sawSearching && maxObservedOptionCount === 0 ? "loading-timeout" : sawDropdown ? "no-exact-option" : "missing-dropdown";
        logSkillsDebug(failureReason, {
          attempt: attemptId,
          dropdownCount: sawDropdown ? 1 : 0,
          observedOptionCount: maxObservedOptionCount,
          waitedMs: dropdownWaitMs
        });
        return false;
      } finally {
        clearTransientInput();
      }
    }
  };
}
