import { checkpoint } from "../../fill/methods/cancellation";
import { delay } from "../../utils/delay";
import { SOURCE_DEPENDENT_FIELDS, SOURCE_SELECT_SELECTOR } from "../../constants/sites/isolved";
export function isSourceDependentRule(rule) {
  const input = "$input" in rule ? rule.$input : null;
  return !!(input instanceof HTMLElement && (SOURCE_DEPENDENT_FIELDS.has(input.id) || SOURCE_DEPENDENT_FIELDS.has(input.getAttribute("name") || "")));
}
function isVisible(element) {
  const view = element.ownerDocument.defaultView;
  for (let node = element; node; node = node.parentElement) {
    if (node.hidden || node.getAttribute("aria-hidden") === "true") return false;
    const style = view?.getComputedStyle(node);
    if (style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false;
  }
  return true;
}
function isDisabled(element) {
  return element.disabled || element.matches(":disabled") || element.getAttribute("aria-disabled") === "true";
}
export function observeSourceCascade(sourceTypeSelect, options: Record<string, any> = {}) {
  const form = sourceTypeSelect.form;
  const ownerDocument = sourceTypeSelect.ownerDocument;
  const currentStep = ownerDocument.querySelector("#steps .step.current");
  const stepFile = currentStep?.getAttribute("data-file")?.trim().toLowerCase();
  const initialUrl = ownerDocument.URL;
  const initialSourceSelect = form?.querySelector(SOURCE_SELECT_SELECTOR);
  let selectedValue = sourceTypeSelect.value;
  let isDisposed = false;
  let isInvalidated = !!(!form || !initialSourceSelect || !sourceTypeSelect.isConnected || sourceTypeSelect.id !== "source_type_id" && sourceTypeSelect.name !== "source_type_id" || stepFile && stepFile !== "source" || !isVisible(sourceTypeSelect) || isDisabled(sourceTypeSelect));
  let changedAt = Date.now();
  let lastMutationAt = changedAt;
  let lastSnapshot = "";
  let lastSourceSelect = initialSourceSelect || null;
  let lastOtherInput = null;
  let changeCount = 0;
  let hasMutationAfterChange = false;
  const timeoutMs = options.timeoutMs ?? 5000;
  const quietMs = options.quietMs ?? 300;
  const minSettleMs = options.minSettleMs ?? 500;
  const pollMs = Math.max(1, options.pollMs ?? 50);
  const isCurrent = () => !isDisposed && !isInvalidated && !!(form?.isConnected && sourceTypeSelect.isConnected && sourceTypeSelect.form === form && sourceTypeSelect.value === selectedValue && ownerDocument.URL === initialUrl && ownerDocument.querySelector("#steps .step.current") === currentStep && currentStep?.getAttribute("data-file")?.trim().toLowerCase() === stepFile && isVisible(sourceTypeSelect) && !isDisabled(sourceTypeSelect));
  const containsSourceSelect = node => {
    if (node.nodeType !== 1) return false;
    const element = node;
    return element.matches(SOURCE_SELECT_SELECTOR) || !!element.querySelector(SOURCE_SELECT_SELECTOR);
  };
  const isRelevantMutation = mutation => {
    const currentSourceSelect = form?.querySelector(SOURCE_SELECT_SELECTOR);
    const targetElement = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
    const isInsideSource = !!(targetElement && (currentSourceSelect?.contains(targetElement) || lastSourceSelect?.contains(targetElement) || initialSourceSelect?.contains(targetElement)));
    return mutation.type === "childList" ? isInsideSource || [...mutation.addedNodes, ...mutation.removedNodes].some(containsSourceSelect) : mutation.type === "characterData" ? isInsideSource : isInsideSource && targetElement?.tagName === "OPTION" && ["value", "label", "disabled"].includes(mutation.attributeName || "");
  };
  const isSelectRemoved = mutations => mutations.some(mutation => mutation.type === "childList" && Array.from(mutation.removedNodes).some(removedNode => removedNode === sourceTypeSelect || removedNode.contains(sourceTypeSelect)));
  const MutationObserverCtor = ownerDocument.defaultView?.MutationObserver;
  const observer = !isInvalidated && form && MutationObserverCtor ? new MutationObserverCtor(mutations => {
    if (!isDisposed) {
      if (isSelectRemoved(mutations)) isInvalidated = true;
      if (mutations.some(isRelevantMutation)) {
        if (changeCount === 1) hasMutationAfterChange = true;
        lastMutationAt = Date.now();
      }
    }
  }) : null;
  if (!observer) isInvalidated = true;
  const handleChange = () => {
    if (isSelectRemoved(observer?.takeRecords() || [])) isInvalidated = true;
    if ((changeCount += 1) !== 1) isInvalidated = true;
    selectedValue = sourceTypeSelect.value;
    hasMutationAfterChange = false;
    changedAt = lastMutationAt = Date.now();
    lastSnapshot = "";
  };
  if (observer && form) {
    observer.observe(form, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["value", "label", "disabled", "style", "hidden", "aria-hidden", "aria-disabled", "aria-busy", "data-loading"]
    });
    sourceTypeSelect.addEventListener("change", handleChange, true);
  }
  const dispose = () => {
    isDisposed = true;
    observer?.disconnect();
    sourceTypeSelect.removeEventListener("change", handleChange, true);
  };
  const wait = async () => {
    checkpoint();
    if (!selectedValue.trim() || !isCurrent()) return false;
    const startedAt = Date.now();
    while (Date.now() - startedAt < timeoutMs) {
      checkpoint();
      if (!isCurrent() || !form) return false;
      const sourceSelect = form.querySelector(SOURCE_SELECT_SELECTOR);
      const otherInput = form.querySelector('input#source_other, input[name="source_other"]');
      const isSourceVisible = !!(sourceSelect && isVisible(sourceSelect));
      const isSourceDisabled = !!(sourceSelect && isDisabled(sourceSelect));
      const optionSnapshot = sourceSelect ? Array.from(sourceSelect.options).map(option => [option.value, option.textContent, option.disabled]) : [];
      const isBusy = Array.from(form.querySelectorAll('[aria-busy="true"], [data-loading="true"], .loading, .is-loading, #now_loading')).some(isVisible);
      const snapshot = JSON.stringify({
        sourceVisible: isSourceVisible,
        sourceDisabled: isSourceDisabled,
        options: optionSnapshot,
        otherVisible: !!(otherInput && isVisible(otherInput)),
        otherDisabled: !!(otherInput && isDisabled(otherInput)),
        busy: isBusy
      });
      if (snapshot !== lastSnapshot || sourceSelect !== lastSourceSelect || otherInput !== lastOtherInput) {
        lastSnapshot = snapshot;
        lastSourceSelect = sourceSelect;
        lastOtherInput = otherInput;
        lastMutationAt = Date.now();
      }
      const hasSelectableOptions = isSourceVisible && !isSourceDisabled && !!(sourceSelect && Array.from(sourceSelect.options).some(option => option.value.trim() && !option.disabled));
      if (!isBusy && hasSelectableOptions && (changeCount === 0 || hasMutationAfterChange) && Date.now() - changedAt >= minSettleMs && Date.now() - lastMutationAt >= quietMs) {
        checkpoint();
        return true;
      }
      await delay(pollMs);
    }
    checkpoint();
    return false;
  };
  return {
    wait,
    isCurrent,
    dispose
  };
}
export async function waitForSourceCascade(sourceTypeSelect, options) {
  const cascade = observeSourceCascade(sourceTypeSelect, options);
  try {
    return await cascade.wait();
  } finally {
    cascade.dispose();
  }
}
