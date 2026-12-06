var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "hasUnselectedPaylocityAddressSearch",
    () => hasUnselectedPaylocityAddressSearch
  ),
  parcelHelpers.export(
    exports,
    "parsePaylocityAddressCandidate",
    () => parsePaylocityAddressCandidate
  ),
  parcelHelpers.export(
    exports,
    "isPaylocityAddressCandidateCommitted",
    () => isPaylocityAddressCandidateCommitted
  ),
  parcelHelpers.export(
    exports,
    "fillPaylocityAddressWithClientSearch",
    () => fillPaylocityAddressWithClientSearch
  );
var _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation"),
  _delay = require("~utils/delay"),
  _addressClientSearch = require("./address-client-search");
let addressSearchStates = new WeakMap,
  getAddressInput = () => document.getElementById("public-site-address-address-1"),
  normalizeText = text => text.trim().toLowerCase().replace(/\s+/g, " ");
function hasUnselectedPaylocityAddressSearch(input) {
  let searchState = addressSearchStates.get(input);
  return !!searchState && searchState.value === input.value && !searchState.selected
}
function setNativeInputValue(input, value) {
  input.focus();
  let previousValue = input.value;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value),
    input._valueTracker?.setValue?.(previousValue),
    input.dispatchEvent(new Event("input", { bubbles: true }))
}
function getVisibleOptions(input) {
  let listboxId = input.getAttribute("aria-controls"),
    listbox = listboxId ? document.getElementById(listboxId) : null;
  return "true" === input.getAttribute("aria-expanded") && listbox?.isConnected
    ? Array
      .from(listbox.querySelectorAll('[role="option"], li'))
      .filter(optionElement => "true" !== optionElement.getAttribute("aria-disabled") && optionElement.getClientRects().length > 0)
      .map((optionElement, index) => {
        let text = optionElement.getAttribute("title")?.trim() || optionElement.textContent?.trim() || "";
        return {
          element: optionElement,
          option: { candidate_key: `${input.id}:${index}`, value: text, text: text }
        }
      })
      .filter(entry => entry.option.text)
    : []
}
function hasLookupResponse(query, sinceTime) {
  return performance.getEntriesByType("resource")
    .some(entry => {
      if (entry.startTime < sinceTime || entry.responseEnd <= 0) return false;
      try {
        let url = new URL(entry.name);
        return url.searchParams.get("search") === query && /\/lookup$/.test(url.pathname)
      } catch {
        return false
      }
    })
}
async function checkPriorLookupResult(query, beforeTime) {
  let lookupEntry = performance
    .getEntriesByType("resource")
    .filter(entry => {
      if (entry.startTime >= beforeTime) return false;
      try {
        let url = new URL(entry.name);
        return "https://us-autocomplete-pro.api.smartystreets.com" === url.origin
          && "/lookup" === url.pathname
          && url.searchParams.get("search") === query
      } catch {
        return false
      }
    })
    .pop();
  if (!lookupEntry) return null;
  let controller = new AbortController,
    timeoutId = setTimeout(() => controller.abort(), 2e3);
  try {
    let response = await fetch(lookupEntry.name, { credentials: "omit", cache: "no-store", signal: controller.signal });
    if (!response.ok) return { status: "transient-error", candidates: [] };
    let data = await response.json();
    return Array.isArray(data?.suggestions) && 0 === data.suggestions.length
      ? { status: "no-results", candidates: [] }
      : { status: "pending", candidates: [] }
  } catch {
    return { status: "transient-error", candidates: [] }
  } finally {
    clearTimeout(timeoutId)
  }
}
function parsePaylocityAddressCandidate(text) {
  let match = text.match(/^(.+),\s*([^,]+),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/);
  if (!match) return null;
  let street = match[1].split(",")[0].trim(),
    city = match[2].trim();
  return street.length > _addressClientSearch.PAYLOCITY_LOCATION_MAX_LENGTH
    || city.length > _addressClientSearch.PAYLOCITY_LOCATION_MAX_LENGTH
    ? null
    : { street: street, city: city, state: match[3], zip: match[4] }
}
function isPaylocityAddressCandidateCommitted(candidate, readField) {
  let parsed = parsePaylocityAddressCandidate(candidate.text);
  return !!parsed
    && Object.entries(parsed)
      .every(([field, expected]) => {
        let actual = normalizeText(readField(field));
        return actual === normalizeText(expected)
          || "zip" === field && /^\d{5}$/.test(expected) && /^\d{5}-\d{4}$/.test(actual) && actual.startsWith(`${expected}-`)
      })
}
async function fillPaylocityAddressWithClientSearch(input, street, record) {
  let initialInput = input,
    originalValue = input.value,
    capturedQuery = null,
    searchStartTime = 0,
    baselineOptions = "",
    hasListboxMutation = false,
    observer = null,
    isAborted = false,
    isCommitted = false;
  addressSearchStates.set(input, { value: input.value, selected: false });
  let readCurrent = async query => {
    let lastSnapshot = "", stableCount = 0;
    for (let attempt = 0; attempt < 25; attempt++) {
      (0, _cancellation.checkpoint)();
      let addressInput = getAddressInput();
      if (!addressInput?.isConnected || addressInput.disabled || addressInput.readOnly) return { status: "permanent-error", candidates: [] };
      if (addressInput.value !== query) return isAborted = true, { status: "permanent-error", candidates: [] };
      let options = getVisibleOptions(addressInput).map(entry => entry.option),
        snapshot = JSON.stringify(options);
      stableCount = snapshot === lastSnapshot ? stableCount + 1 : 0,
        lastSnapshot = snapshot;
      let hasFreshOptions = options.length > 0 && (snapshot !== baselineOptions || hasListboxMutation);
      if ((hasLookupResponse(query, searchStartTime) || hasFreshOptions) && stableCount >= 2) return { status: options.length ? "ready" : "no-results", candidates: options };
      if (stableCount >= 2 && !options.length) {
        let lookupResult = await checkPriorLookupResult(query, searchStartTime);
        if ((0, _cancellation.checkpoint)(),
          getAddressInput()?.value !== query) return isAborted = true, { status: "permanent-error", candidates: [] };
        if (lookupResult) return lookupResult
      }
      await (0, _cancellation.cancellableDelay)(200)
    }
    return { status: "pending", candidates: [] }
  };
  try {
    let result = await (0, _addressClientSearch.resolvePaylocityAddress)((0, _addressClientSearch.getPaylocityAddressOriginal)(street, record), {
      requestStep: async stepBody => await (0, _messaging.sendToBackground)({ name: "resolveAutofillClientSearchStep", body: stepBody }),
      capture: async query => {
        let previousInput = getAddressInput();
        if (!previousInput?.isConnected || null !== capturedQuery && previousInput.value !== capturedQuery)
          return isAborted = true, { status: "permanent-error", candidates: [] };
        capturedQuery = query,
          previousInput.value && (setNativeInputValue(previousInput, ""),
            await (0, _cancellation.cancellableDelay)(350));
        let addressInput = getAddressInput();
        if (!addressInput?.isConnected) return { status: "permanent-error", candidates: [] };
        baselineOptions = JSON.stringify(getVisibleOptions(addressInput).map(entry => entry.option)),
          hasListboxMutation = false,
          observer?.disconnect();
        let listboxId = addressInput.getAttribute("aria-controls"),
          observeRoot = addressInput.closest('[data-automation-id="public-site-address"]') || addressInput.parentElement;
        return (observer = new MutationObserver(mutations => {
          let touchesListbox = node => node instanceof Element
            && (node.id === listboxId || !!node.closest(`[id="${listboxId}"]`) || !!node.querySelector(`[id="${listboxId}"]`));
          hasListboxMutation ||= mutations.some(mutation => touchesListbox(mutation.target)
            || Array.from(mutation.addedNodes).some(touchesListbox)
            || Array.from(mutation.removedNodes).some(touchesListbox))
        })).observe(
          observeRoot,
          { childList: true, subtree: true, characterData: true }
        ),
          searchStartTime = performance.now(),
          setNativeInputValue(addressInput, query),
          await (0, _cancellation.cancellableDelay)(350),
          await readCurrent(query)
      },
      readCurrent: readCurrent,
      commit: async candidate => {
        let addressInput = getAddressInput();
        if (!addressInput || addressInput.value !== capturedQuery) return isAborted = true, false;
        let matchingOptions = getVisibleOptions(addressInput)
          .filter(entry => entry.option.candidate_key === candidate.candidate_key
            && entry.option.text === candidate.text
            && entry.option.value === candidate.value);
        if (1 !== matchingOptions.length || !parsePaylocityAddressCandidate(candidate.text)) return false;
        let optionElement = matchingOptions[0].element;
        optionElement.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
          optionElement.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
          optionElement.click(),
          await (0, _cancellation.cancellableDelay)(1e3),
          getAddressInput()?.blur(),
          await (0, _cancellation.cancellableDelay)(300);
        let committedInput = getAddressInput();
        if (!committedInput?.isConnected
          || !committedInput.validity.valid
          || "true" === committedInput.getAttribute("aria-invalid")
          || "true" === committedInput.getAttribute("aria-expanded"))
          return false;
        let readField = field => "street" === field
          ? committedInput.value
          : "state" === field
            ? document.querySelector("#public-site-address-us-state-select-wrapper .input-select-input-single-value")?.textContent
              || ""
            : document.getElementById(`public-site-address-${field}`)?.value || "";
        return isCommitted = isPaylocityAddressCandidateCommitted(candidate, readField)
      }
    });
    return console.info("[Paylocity][PersonalAddress] client-search result", {
      success: result.success,
      rounds: result.rounds,
      reason: "reason" in result ? result.reason : undefined
    }),
      result.success
  } finally {
    observer?.disconnect();
    let currentInput = getAddressInput();
    !isCommitted
      && currentInput?.isConnected
      && !isAborted
      && null !== capturedQuery
      && currentInput.value === capturedQuery
      && currentInput.value !== originalValue
      && (setNativeInputValue(currentInput, originalValue),
        await (0, _delay.delay)(350),
        getAddressInput()?.blur(),
        await (0, _delay.delay)(300));
    let finalInput = getAddressInput() || initialInput;
    isAborted || addressSearchStates.set(finalInput, { value: finalInput.value, selected: isCommitted })
  }
}
