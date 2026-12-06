var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function findPreAutofillElement(doc, selector, ElementClass = HTMLElement) {
  let element = doc.querySelector(selector);
  return element instanceof ElementClass ? element : null
}
function findPreAutofillButtonByText(doc, textPattern) {
  let buttons = Array.from(doc.querySelectorAll("button, a, [role='button']")),
    matchedButton = buttons.find(button => textPattern.test(button.textContent?.trim() ?? ""));
  return matchedButton instanceof HTMLElement ? matchedButton : null
}
function findPreAutofillInput(doc, selector) {
  return findPreAutofillElement(doc, selector, HTMLInputElement)
}
function resolveElementClass(doc, ElementClass) {
  return ElementClass
    || (doc.defaultView?.HTMLElement ? doc.defaultView.HTMLElement : "undefined" != typeof HTMLElement ? HTMLElement : null)
}
function isVisiblePreAutofillElement(element) {
  if (!element
    || element.hidden
    || element.getAttribute?.("aria-hidden") === "true"
    || element.closest?.("[hidden], [aria-hidden='true']"))
    return false;
  let view = element.ownerDocument?.defaultView,
    computedStyle = view?.getComputedStyle?.(element);
  return (!computedStyle
      || "none" !== computedStyle.display && "hidden" !== computedStyle.visibility && "0" !== computedStyle.opacity)
    && ("function" != typeof element.getClientRects || element.getClientRects().length > 0)
}
function findVisiblePreAutofillElements(doc, selector, ElementClass) {
  let ResolvedElementClass = resolveElementClass(doc, ElementClass),
    candidates = "function" == typeof doc.querySelectorAll
      ? Array.from(doc.querySelectorAll(selector))
      : [doc.querySelector(selector)].filter(Boolean);
  return candidates.filter(candidate => (!ResolvedElementClass || candidate instanceof ResolvedElementClass) && isVisiblePreAutofillElement(candidate))
    .map(visibleElement => visibleElement)
}
function findVisiblePreAutofillElement(doc, selector, ElementClass) {
  return findVisiblePreAutofillElements(doc, selector, ElementClass)[0] ?? null
}
async function waitForPreAutofillElement(doc, findElement, timeoutMs = 8e3, signal) {
  if (signal?.aborted) return null;
  let existingElement = findElement();
  return existingElement
    || new Promise(resolve => {
      let isSettled = false,
        settle = result => {
          isSettled || (isSettled = true,
            window.clearTimeout(timeoutId),
            observer.disconnect(),
            resolve(result))
        },
        timeoutId = window.setTimeout(() => {
          settle(null)
        }, timeoutMs),
        observer = new MutationObserver(() => {
          let foundElement = findElement();
          foundElement && settle(foundElement)
        });
      observer.observe(doc.documentElement, { childList: true, subtree: true }),
        signal?.addEventListener("abort", () => settle(null), { once: true })
    })
}
async function clickPreAutofillElement({ document: doc, findElement: findElement, signal: signal }) {
  let element = await waitForPreAutofillElement(doc, findElement, undefined, signal);
  return !signal.aborted && !!element && (element.click(), true)
}
function setNativeInputValue(input, value) {
  let nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  nativeValueSetter?.call(input, value),
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true }))
}
function isAcceptedPreAutofillInput(input) {
  if (!input.value || input.validity?.valid === false || input.getAttribute?.("aria-invalid") === "true") return false;
  for (let lengthAttribute of ["minlength", "maxlength"]) {
    let attributeValue = input.getAttribute?.(lengthAttribute);
    if (!attributeValue || !/^\d+$/.test(attributeValue)) continue;
    let lengthLimit = Number(attributeValue);
    if ("minlength" === lengthAttribute && input.value.length < lengthLimit
      || "maxlength" === lengthAttribute && input.value.length > lengthLimit) return false
  }
  let ownerDocument = input.ownerDocument;
  for (let ariaAttribute of ["aria-errormessage", "aria-describedby"]) {
    let referencedIds = input.getAttribute?.(ariaAttribute)?.trim().split(/\s+/) ?? [];
    for (let referencedId of referencedIds) {
      let messageElement = ownerDocument?.getElementById?.(referencedId);
      if (!messageElement || !messageElement.textContent?.trim()) continue;
      let isErrorMessage = "aria-errormessage" === ariaAttribute
        || messageElement.getAttribute?.("role") === "alert"
        || messageElement.getAttribute?.("data-automation-id") === "errorMessage";
      if (isErrorMessage && isVisiblePreAutofillElement(messageElement)) return false
    }
  }
  return true
}
async function fillPreAutofillInput({ document: doc, findInput: findInput, value: value, signal: signal }) {
  let input = await waitForPreAutofillElement(doc, findInput, undefined, signal);
  return !signal.aborted
    && !!input
    && !!value
    && (setNativeInputValue(input, value),
      input.value === value && isAcceptedPreAutofillInput(input))
}
async function fillPreAutofillInputs({ document: doc, findInputs: findInputs, value: value, signal: signal }) {
  if (!value) return false;
  let firstInput = await waitForPreAutofillElement(doc, () => findInputs()[0] ?? null, undefined, signal);
  if (signal.aborted || !firstInput) return false;
  let inputs = findInputs();
  if (!inputs.length) return false;
  for (let input of inputs) setNativeInputValue(input, value);
  return inputs.every(filledInput => filledInput.value === value && isAcceptedPreAutofillInput(filledInput))
}
function clearNativeInputValues(inputs) {
  let clearedInputs = new Set;
  for (let input of inputs)
    !input || clearedInputs.has(input) || (clearedInputs.add(input), setNativeInputValue(input, ""))
}
function setNativeInputValueIfEmpty(input, value) {
  return "" !== input.value
    ? isAcceptedPreAutofillInput(input)
    : !!value && (setNativeInputValue(input, value),
      input.value === value && isAcceptedPreAutofillInput(input))
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "findPreAutofillElement", () => findPreAutofillElement),
  parcelHelpers.export(
    exports,
    "findPreAutofillButtonByText",
    () => findPreAutofillButtonByText
  ),
  parcelHelpers.export(exports, "findPreAutofillInput", () => findPreAutofillInput),
  parcelHelpers.export(
    exports,
    "isVisiblePreAutofillElement",
    () => isVisiblePreAutofillElement
  ),
  parcelHelpers.export(
    exports,
    "findVisiblePreAutofillElements",
    () => findVisiblePreAutofillElements
  ),
  parcelHelpers.export(
    exports,
    "findVisiblePreAutofillElement",
    () => findVisiblePreAutofillElement
  ),
  parcelHelpers.export(exports, "waitForPreAutofillElement", () => waitForPreAutofillElement),
  parcelHelpers.export(exports, "clickPreAutofillElement", () => clickPreAutofillElement),
  parcelHelpers.export(exports, "setNativeInputValue", () => setNativeInputValue),
  parcelHelpers.export(exports, "isAcceptedPreAutofillInput", () => isAcceptedPreAutofillInput),
  parcelHelpers.export(exports, "fillPreAutofillInput", () => fillPreAutofillInput),
  parcelHelpers.export(exports, "fillPreAutofillInputs", () => fillPreAutofillInputs),
  parcelHelpers.export(exports, "clearNativeInputValues", () => clearNativeInputValues),
  parcelHelpers.export(exports, "setNativeInputValueIfEmpty", () => setNativeInputValueIfEmpty)
