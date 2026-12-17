import { sendToBackground } from "../../platform/messaging";
import { checkpoint, cancellableDelay } from "../../fill/methods/cancellation";
import { delay } from "../../utils/delay";
import { PAYLOCITY_LOCATION_MAX_LENGTH, resolvePaylocityAddress, getPaylocityAddressOriginal, getPaylocityAddressParts, matchesPaylocityAddressCandidate } from "./address-client-search";
const addressSearchStates = new WeakMap();
const getAddressInput = () => document.getElementById("public-site-address-address-1");
const normalizeText = text => text.trim().toLowerCase().replace(/\s+/g, " ");
export function hasUnselectedPaylocityAddressSearch(input) {
  const searchState = addressSearchStates.get(input);
  return !!searchState && searchState.value === input.value && !searchState.selected;
}
function setNativeInputValue(input, value) {
  input.focus();
  const previousValue = input.value;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
  input._valueTracker?.setValue?.(previousValue);
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
}
function getVisibleOptions(input) {
  const listboxId = input.getAttribute("aria-controls");
  const listbox = listboxId ? document.getElementById(listboxId) : null;
  return input.getAttribute("aria-expanded") === "true" && listbox?.isConnected ? Array.from(listbox.querySelectorAll('[role="option"], li')).filter(optionElement => optionElement.getAttribute("aria-disabled") !== "true" && optionElement.getClientRects().length > 0).map((optionElement, index) => {
    const text = optionElement.getAttribute("title")?.trim() || optionElement.textContent?.trim() || "";
    return {
      element: optionElement,
      option: {
        candidate_key: `${input.id}:${index}`,
        value: text,
        text
      }
    };
  }).filter(entry => entry.option.text) : [];
}
function hasLookupResponse(query, sinceTime) {
  return performance.getEntriesByType("resource").some((entry: PerformanceResourceTiming) => {
    if (entry.startTime < sinceTime || entry.responseEnd <= 0) return false;
    try {
      const url = new URL(entry.name);
      return url.searchParams.get("search") === query && /\/lookup$/.test(url.pathname);
    } catch {
      return false;
    }
  });
}
async function checkPriorLookupResult(query, beforeTime) {
  const lookupEntry = performance.getEntriesByType("resource").filter(entry => {
    if (entry.startTime >= beforeTime) return false;
    try {
      const url = new URL(entry.name);
      return url.origin === "https://us-autocomplete-pro.api.smartystreets.com" && url.pathname === "/lookup" && url.searchParams.get("search") === query;
    } catch {
      return false;
    }
  }).pop();
  if (!lookupEntry) return null;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2000);
  try {
    const response = await fetch(lookupEntry.name, {
      credentials: "omit",
      cache: "no-store",
      signal: controller.signal
    });
    if (!response.ok) return {
      status: "transient-error",
      candidates: []
    };
    const data = await response.json();
    return Array.isArray(data?.suggestions) && data.suggestions.length === 0 ? {
      status: "no-results",
      candidates: []
    } : {
      status: "pending",
      candidates: []
    };
  } catch {
    return {
      status: "transient-error",
      candidates: []
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
export function parsePaylocityAddressCandidate(text) {
  const match = text.match(/^(.+),\s*([^,]+),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/);
  if (!match) return null;
  const street = match[1].split(",")[0].trim();
  const city = match[2].trim();
  return street.length > PAYLOCITY_LOCATION_MAX_LENGTH || city.length > PAYLOCITY_LOCATION_MAX_LENGTH ? null : {
    street,
    city,
    state: match[3],
    zip: match[4]
  };
}
export function isPaylocityAddressCandidateCommitted(candidate, readField) {
  const parsed = parsePaylocityAddressCandidate(candidate.text);
  return !!parsed && Object.entries(parsed).every(([field, expected]) => {
    const actual = normalizeText(readField(field));
    return actual === normalizeText(expected) || field === "zip" && /^\d{5}$/.test(expected) && /^\d{5}-\d{4}$/.test(actual) && actual.startsWith(`${expected}-`);
  });
}
export async function fillPaylocityAddressWithClientSearch(input, street, record) {
  const initialInput = input;
  const originalValue = input.value;
  let capturedQuery = null;
  let searchStartTime = 0;
  let baselineOptions = "";
  let hasListboxMutation = false;
  let observer = null;
  let isAborted = false;
  let isCommitted = false;
  // 2026-12-16 (TailorIT, engine/README.md "Changes since v4.0"): the person's address, whose suggestions alone the
  // worker is offered (matchesPaylocityAddressCandidate), and whose street and city it searches first.
  const target = getPaylocityAddressParts(street, record);
  addressSearchStates.set(input, {
    value: input.value,
    selected: false
  });
  const readCurrent = async query => {
    let lastSnapshot = "";
    let stableCount = 0;
    for (let attempt = 0; attempt < 25; attempt++) {
      checkpoint();
      const addressInput = getAddressInput() as HTMLInputElement;
      if (!addressInput?.isConnected || addressInput.disabled || addressInput.readOnly) return {
        status: "permanent-error",
        candidates: []
      };
      if (addressInput.value !== query) {
        isAborted = true;
        return {
          status: "permanent-error",
          candidates: []
        };
      }
      const options = getVisibleOptions(addressInput).map(entry => entry.option);
      const snapshot = JSON.stringify(options);
      stableCount = snapshot === lastSnapshot ? stableCount + 1 : 0;
      lastSnapshot = snapshot;
      const hasFreshOptions = options.length > 0 && (snapshot !== baselineOptions || hasListboxMutation);
      // 2026-12-16 (TailorIT): the list is read whole, as before; the worker is offered only the suggestions that are
      // the person's address. A list without it is read with nothing offered, and the worker names its next search.
      if ((hasLookupResponse(query, searchStartTime) || hasFreshOptions) && stableCount >= 2) return {
        status: options.length ? "ready" : "no-results",
        candidates: options.filter(option => matchesPaylocityAddressCandidate(option.text, target))
      };
      if (stableCount >= 2 && !options.length) {
        const lookupResult = await checkPriorLookupResult(query, searchStartTime);
        checkpoint();
        if ((getAddressInput() as HTMLInputElement)?.value !== query) {
          isAborted = true;
          return {
            status: "permanent-error",
            candidates: []
          };
        }
        if (lookupResult) return lookupResult;
      }
      await cancellableDelay(200);
    }
    return {
      status: "pending",
      candidates: []
    };
  };
  try {
    const result = await resolvePaylocityAddress(getPaylocityAddressOriginal(street, record), {
      requestStep: async stepBody => await sendToBackground({
        name: "resolveAutofillClientSearchStep",
        body: stepBody
      }),
      capture: async query => {
        const previousInput = getAddressInput() as HTMLInputElement;
        if (!previousInput?.isConnected || capturedQuery !== null && previousInput.value !== capturedQuery) {
          isAborted = true;
          return {
            status: "permanent-error",
            candidates: []
          };
        }
        capturedQuery = query;
        if (previousInput.value) {
          setNativeInputValue(previousInput, "");
          await cancellableDelay(350);
        }
        const addressInput = getAddressInput();
        if (!addressInput?.isConnected) return {
          status: "permanent-error",
          candidates: []
        };
        baselineOptions = JSON.stringify(getVisibleOptions(addressInput).map(entry => entry.option));
        hasListboxMutation = false;
        observer?.disconnect();
        const listboxId = addressInput.getAttribute("aria-controls");
        const observeRoot = addressInput.closest('[data-automation-id="public-site-address"]') || addressInput.parentElement;
        (observer = new MutationObserver(mutations => {
          const touchesListbox = node => node instanceof Element && (node.id === listboxId || !!node.closest(`[id="${listboxId}"]`) || !!node.querySelector(`[id="${listboxId}"]`));
          hasListboxMutation ||= mutations.some(mutation => touchesListbox(mutation.target) || Array.from(mutation.addedNodes).some(touchesListbox) || Array.from(mutation.removedNodes).some(touchesListbox));
        })).observe(observeRoot, {
          childList: true,
          subtree: true,
          characterData: true
        });
        searchStartTime = performance.now();
        setNativeInputValue(addressInput, query);
        await cancellableDelay(350);
        return await readCurrent(query);
      },
      readCurrent,
      commit: async candidate => {
        const addressInput = getAddressInput() as HTMLInputElement;
        if (!addressInput || addressInput.value !== capturedQuery) {
          isAborted = true;
          return false;
        }
        const matchingOptions = getVisibleOptions(addressInput).filter(entry => entry.option.candidate_key === candidate.candidate_key && entry.option.text === candidate.text && entry.option.value === candidate.value);
        if (matchingOptions.length !== 1 || !parsePaylocityAddressCandidate(candidate.text)) return false;
        const optionElement = matchingOptions[0].element as HTMLElement;
        optionElement.dispatchEvent(new MouseEvent("mousedown", {
          bubbles: true,
          cancelable: true
        }));
        optionElement.dispatchEvent(new MouseEvent("mouseup", {
          bubbles: true,
          cancelable: true
        }));
        optionElement.click();
        await cancellableDelay(1000);
        getAddressInput()?.blur();
        await cancellableDelay(300);
        const committedInput = getAddressInput() as HTMLInputElement;
        if (!committedInput?.isConnected || !committedInput.validity.valid || committedInput.getAttribute("aria-invalid") === "true" || committedInput.getAttribute("aria-expanded") === "true") return false;
        const readField = field => field === "street" ? committedInput.value : field === "state" ? document.querySelector("#public-site-address-us-state-select-wrapper .input-select-input-single-value")?.textContent || "" : (document.getElementById(`public-site-address-${field}`) as any)?.value || "";
        return isCommitted = isPaylocityAddressCandidateCommitted(candidate, readField);
      }
    }, {
      street: target.street,
      city: target.city
    });
    console.info("[Paylocity][PersonalAddress] client-search result", {
      success: result.success,
      rounds: result.rounds,
      reason: "reason" in result ? result.reason : undefined
    });
    return result.success;
  } finally {
    observer?.disconnect();
    const currentInput = getAddressInput() as HTMLInputElement;
    if (!isCommitted && currentInput?.isConnected && !isAborted && capturedQuery !== null && currentInput.value === capturedQuery && currentInput.value !== originalValue) {
      setNativeInputValue(currentInput, originalValue);
      await delay(350);
      getAddressInput()?.blur();
      await delay(300);
    }
    const finalInput = getAddressInput() || initialInput;
    if (!isAborted) addressSearchStates.set(finalInput, {
      value: finalInput.value,
      selected: isCommitted
    });
  }
}
