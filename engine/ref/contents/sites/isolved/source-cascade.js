var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isSourceDependentRule", () => isSourceDependentRule),
  parcelHelpers.export(exports, "observeSourceCascade", () => observeSourceCascade),
  parcelHelpers.export(exports, "waitForSourceCascade", () => waitForSourceCascade);
var _cancellation = require("~contents/methods/cancellation"),
  _delay = require("~utils/delay");
let SOURCE_DEPENDENT_FIELDS = new Set(["source_id", "source_other"]);
function isSourceDependentRule(rule) {
  let input = "$input" in rule ? rule.$input : null;
  return !!(input instanceof HTMLElement
    && (SOURCE_DEPENDENT_FIELDS.has(input.id) || SOURCE_DEPENDENT_FIELDS.has(input.getAttribute("name") || "")))
}
function isVisible(element) {
  let view = element.ownerDocument.defaultView;
  for (let node = element; node; node = node.parentElement) {
    if (node.hidden || "true" === node.getAttribute("aria-hidden")) return false;
    let style = view?.getComputedStyle(node);
    if (style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false
  }
  return true
}
function isDisabled(element) {
  return element.disabled || element.matches(":disabled") || "true" === element.getAttribute("aria-disabled")
}
function observeSourceCascade(sourceTypeSelect, options = {}) {
  let form = sourceTypeSelect.form,
    ownerDocument = sourceTypeSelect.ownerDocument,
    currentStep = ownerDocument.querySelector("#steps .step.current"),
    stepFile = currentStep?.getAttribute("data-file")?.trim().toLowerCase(),
    initialUrl = ownerDocument.URL,
    sourceSelectSelector = 'select#source_id, select[name="source_id"]',
    initialSourceSelect = form?.querySelector(sourceSelectSelector),
    selectedValue = sourceTypeSelect.value,
    isDisposed = false,
    isInvalidated = !!(!form
      || !initialSourceSelect
      || !sourceTypeSelect.isConnected
      || "source_type_id" !== sourceTypeSelect.id && "source_type_id" !== sourceTypeSelect.name
      || stepFile && "source" !== stepFile
      || !isVisible(sourceTypeSelect)
      || isDisabled(sourceTypeSelect)),
    changedAt = Date.now(),
    lastMutationAt = changedAt,
    lastSnapshot = "",
    lastSourceSelect = initialSourceSelect || null,
    lastOtherInput = null,
    changeCount = 0,
    hasMutationAfterChange = false,
    timeoutMs = options.timeoutMs ?? 5e3,
    quietMs = options.quietMs ?? 300,
    minSettleMs = options.minSettleMs ?? 500,
    pollMs = Math.max(1, options.pollMs ?? 50),
    isCurrent = () => !isDisposed
      && !isInvalidated
      && !!(form?.isConnected
        && sourceTypeSelect.isConnected
        && sourceTypeSelect.form === form
        && sourceTypeSelect.value === selectedValue
        && ownerDocument.URL === initialUrl
        && ownerDocument.querySelector("#steps .step.current") === currentStep
        && currentStep?.getAttribute("data-file")?.trim().toLowerCase() === stepFile
        && isVisible(sourceTypeSelect)
        && !isDisabled(sourceTypeSelect)),
    containsSourceSelect = node => {
      if (1 !== node.nodeType) return false;
      let element = node;
      return element.matches(sourceSelectSelector) || !!element.querySelector(sourceSelectSelector)
    },
    isRelevantMutation = mutation => {
      let currentSourceSelect = form?.querySelector(sourceSelectSelector),
        targetElement = 1 === mutation.target.nodeType ? mutation.target : mutation.target.parentElement,
        isInsideSource = !!(targetElement
          && (currentSourceSelect?.contains(targetElement)
            || lastSourceSelect?.contains(targetElement)
            || initialSourceSelect?.contains(targetElement)));
      return "childList" === mutation.type
        ? isInsideSource || [...mutation.addedNodes, ...mutation.removedNodes].some(containsSourceSelect)
        : "characterData" === mutation.type
          ? isInsideSource
          : isInsideSource
            && targetElement?.tagName === "OPTION"
            && ["value", "label", "disabled"].includes(mutation.attributeName || "")
    },
    isSelectRemoved = mutations => mutations.some(mutation => "childList" === mutation.type
      && Array.from(mutation.removedNodes)
        .some(removedNode => removedNode === sourceTypeSelect || removedNode.contains(sourceTypeSelect))),
    MutationObserverCtor = ownerDocument.defaultView?.MutationObserver,
    observer = !isInvalidated && form && MutationObserverCtor
      ? new MutationObserverCtor(mutations => {
        !isDisposed
          && (isSelectRemoved(mutations) && (isInvalidated = true),
            mutations.some(isRelevantMutation) && (1 === changeCount && (hasMutationAfterChange = true),
              lastMutationAt = Date.now()))
      })
      : null;
  observer || (isInvalidated = true);
  let handleChange = () => {
    isSelectRemoved(observer?.takeRecords() || []) && (isInvalidated = true),
      1 !== (changeCount += 1) && (isInvalidated = true),
      selectedValue = sourceTypeSelect.value,
      hasMutationAfterChange = false,
      changedAt = lastMutationAt = Date.now(),
      lastSnapshot = ""
  };
  observer
    && form
    && (observer.observe(form, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [
        "value", "label", "disabled", "style", "hidden", "aria-hidden", "aria-disabled", "aria-busy",
        "data-loading"
      ]
    }),
      sourceTypeSelect.addEventListener("change", handleChange, true));
  let dispose = () => {
      isDisposed = true,
        observer?.disconnect(),
        sourceTypeSelect.removeEventListener("change", handleChange, true)
    },
    wait = async() => {
      if ((0, _cancellation.checkpoint)(),
        !selectedValue.trim() || !isCurrent()) return false;
      let startedAt = Date.now();
      for (; Date.now() - startedAt < timeoutMs;) {
        if ((0, _cancellation.checkpoint)(), !isCurrent() || !form) return false;
        let sourceSelect = form.querySelector(sourceSelectSelector),
          otherInput = form.querySelector('input#source_other, input[name="source_other"]'),
          isSourceVisible = !!(sourceSelect && isVisible(sourceSelect)),
          isSourceDisabled = !!(sourceSelect && isDisabled(sourceSelect)),
          optionSnapshot = sourceSelect
            ? Array.from(sourceSelect.options).map(option => [option.value, option.textContent, option.disabled])
            : [],
          isBusy = Array.from(form.querySelectorAll('[aria-busy="true"], [data-loading="true"], .loading, .is-loading, #now_loading'))
            .some(isVisible),
          snapshot = JSON.stringify({
            sourceVisible: isSourceVisible,
            sourceDisabled: isSourceDisabled,
            options: optionSnapshot,
            otherVisible: !!(otherInput && isVisible(otherInput)),
            otherDisabled: !!(otherInput && isDisabled(otherInput)),
            busy: isBusy
          });
        (snapshot !== lastSnapshot || sourceSelect !== lastSourceSelect || otherInput !== lastOtherInput)
          && (lastSnapshot = snapshot,
            lastSourceSelect = sourceSelect,
            lastOtherInput = otherInput,
            lastMutationAt = Date.now());
        let hasSelectableOptions = isSourceVisible
          && !isSourceDisabled
          && !!(sourceSelect && Array.from(sourceSelect.options).some(option => option.value.trim() && !option.disabled));
        if (!isBusy
          && hasSelectableOptions
          && (0 === changeCount || hasMutationAfterChange)
          && Date.now() - changedAt >= minSettleMs
          && Date.now() - lastMutationAt >= quietMs) return (0, _cancellation.checkpoint)(), true;
        await (0, _delay.delay)(pollMs)
      }
      return (0, _cancellation.checkpoint)(), false
    };
  return { wait: wait, isCurrent: isCurrent, dispose: dispose }
}
async function waitForSourceCascade(sourceTypeSelect, options) {
  let cascade = observeSourceCascade(sourceTypeSelect, options);
  try {
    return await cascade.wait()
  } finally {
    cascade.dispose()
  }
}
