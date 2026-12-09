export function findPreAutofillElement(doc, selector, ElementClass = HTMLElement) {
  const element = doc.querySelector(selector);
  return element instanceof ElementClass ? element : null;
}
export function findPreAutofillButtonByText(doc, textPattern) {
  const buttons = Array.from(doc.querySelectorAll("button, a, [role='button']"));
  const matchedButton = buttons.find(button => textPattern.test(button.textContent?.trim() ?? ""));
  return matchedButton instanceof HTMLElement ? matchedButton : null;
}
export function findPreAutofillInput(doc, selector) {
  return findPreAutofillElement(doc, selector, HTMLInputElement);
}
function resolveElementClass(doc, ElementClass) {
  return ElementClass || (doc.defaultView?.HTMLElement ? doc.defaultView.HTMLElement : typeof HTMLElement !== "undefined" ? HTMLElement : null);
}
export function isVisiblePreAutofillElement(element) {
  if (!element || element.hidden || element.getAttribute?.("aria-hidden") === "true" || element.closest?.("[hidden], [aria-hidden='true']")) return false;
  const view = element.ownerDocument?.defaultView;
  const computedStyle = view?.getComputedStyle?.(element);
  return (!computedStyle || computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && computedStyle.opacity !== "0") && (typeof element.getClientRects !== "function" || element.getClientRects().length > 0);
}
export function findVisiblePreAutofillElements(doc, selector, ElementClass) {
  const ResolvedElementClass = resolveElementClass(doc, ElementClass);
  const candidates = typeof doc.querySelectorAll === "function" ? Array.from(doc.querySelectorAll(selector)) : [doc.querySelector(selector)].filter(Boolean);
  return candidates.filter(candidate => (!ResolvedElementClass || candidate instanceof ResolvedElementClass) && isVisiblePreAutofillElement(candidate)).map(visibleElement => visibleElement);
}
export function findVisiblePreAutofillElement(doc, selector, ElementClass?) {
  return findVisiblePreAutofillElements(doc, selector, ElementClass)[0] ?? null;
}
export async function waitForPreAutofillElement(doc, findElement, timeoutMs = 8000, signal) {
  if (signal?.aborted) return null;
  const existingElement = findElement();
  return existingElement || new Promise(resolve => {
    let isSettled = false;
    const settle = result => {
      if (!isSettled) {
        isSettled = true;
        window.clearTimeout(timeoutId);
        observer.disconnect();
        resolve(result);
      }
    };
    const timeoutId = window.setTimeout(() => {
      settle(null);
    }, timeoutMs);
    const observer = new MutationObserver(() => {
      const foundElement = findElement();
      if (foundElement) settle(foundElement);
    });
    observer.observe(doc.documentElement, {
      childList: true,
      subtree: true
    });
    signal?.addEventListener("abort", () => settle(null), {
      once: true
    });
  });
}
export async function clickPreAutofillElement({
  document: doc,
  findElement,
  signal
}) {
  const element = await waitForPreAutofillElement(doc, findElement, undefined, signal);
  return !signal.aborted && !!element && (element.click(), true);
}
export function setNativeInputValue(input, value) {
  const nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  nativeValueSetter?.call(input, value);
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
export function isAcceptedPreAutofillInput(input) {
  if (!input.value || input.validity?.valid === false || input.getAttribute?.("aria-invalid") === "true") return false;
  for (const lengthAttribute of ["minlength", "maxlength"]) {
    const attributeValue = input.getAttribute?.(lengthAttribute);
    if (!attributeValue || !/^\d+$/.test(attributeValue)) continue;
    const lengthLimit = Number(attributeValue);
    if (lengthAttribute === "minlength" && input.value.length < lengthLimit || lengthAttribute === "maxlength" && input.value.length > lengthLimit) return false;
  }
  const ownerDocument = input.ownerDocument;
  for (const ariaAttribute of ["aria-errormessage", "aria-describedby"]) {
    const referencedIds = input.getAttribute?.(ariaAttribute)?.trim().split(/\s+/) ?? [];
    for (const referencedId of referencedIds) {
      const messageElement = ownerDocument?.getElementById?.(referencedId);
      if (!messageElement || !messageElement.textContent?.trim()) continue;
      const isErrorMessage = ariaAttribute === "aria-errormessage" || messageElement.getAttribute?.("role") === "alert" || messageElement.getAttribute?.("data-automation-id") === "errorMessage";
      if (isErrorMessage && isVisiblePreAutofillElement(messageElement)) return false;
    }
  }
  return true;
}
export async function fillPreAutofillInput({
  document: doc,
  findInput,
  value,
  signal
}) {
  const input = await waitForPreAutofillElement(doc, findInput, undefined, signal);
  return !signal.aborted && !!input && !!value && (setNativeInputValue(input, value), input.value === value && isAcceptedPreAutofillInput(input));
}
export async function fillPreAutofillInputs({
  document: doc,
  findInputs,
  value,
  signal
}) {
  if (!value) return false;
  const firstInput = await waitForPreAutofillElement(doc, () => findInputs()[0] ?? null, undefined, signal);
  if (signal.aborted || !firstInput) return false;
  const inputs = findInputs();
  if (!inputs.length) return false;
  for (const input of inputs) setNativeInputValue(input, value);
  return inputs.every(filledInput => filledInput.value === value && isAcceptedPreAutofillInput(filledInput));
}
export function clearNativeInputValues(inputs) {
  const clearedInputs = new Set();
  for (const input of inputs) if (!(!input || clearedInputs.has(input))) {
    clearedInputs.add(input);
    setNativeInputValue(input, "");
  }
}
export function setNativeInputValueIfEmpty(input, value) {
  return input.value !== "" ? isAcceptedPreAutofillInput(input) : !!value && (setNativeInputValue(input, value), input.value === value && isAcceptedPreAutofillInput(input));
}
