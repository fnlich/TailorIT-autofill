var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "clearKulaEducationSearch", () => clearKulaEducationSearch),
  parcelHelpers.export(
    exports,
    "captureKulaEducationCandidates",
    () => captureKulaEducationCandidates
  ),
  parcelHelpers.export(
    exports,
    "readKulaEducationCandidates",
    () => readKulaEducationCandidates
  ),
  parcelHelpers.export(
    exports,
    "commitKulaEducationCandidate",
    () => commitKulaEducationCandidate
  );
var _cancellation = require("~contents/methods/cancellation");
function getFieldContainer(input) {
  let container = input.closest('[data-test-id="degree"], [data-test-id="discipline"]');
  return input.isConnected && container?.closest('[data-test-id="education"]') ? container : null
}
function getPopover(input) {
  return getFieldContainer(input)?.querySelector('section.chakra-popover__content[role="dialog"]') || null
}
function isVisible(element) {
  if (!element?.isConnected) return false;
  let style = getComputedStyle(element);
  return "none" !== style.display && "hidden" !== style.visibility && Number(style.opacity || 1) > .1
}
function setInputValue(input, value) {
  let valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (!valueSetter) throw Error("Missing input setter");
  valueSetter.call(input, value),
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true }))
}
function clearKulaEducationSearch(input) {
  input.isConnected && (setInputValue(input, ""), input.blur())
}
function getOptionElements(popover) {
  return Array.from(popover.children)
    .filter(child => {
      let text = child.textContent?.trim() || "";
      return "DIV" === child.tagName
        && !!child.querySelector("p")
        && !!text
        && "Loading..." !== text
        && !/^Add and select\b/i.test(text)
        && "true" !== child.getAttribute("aria-disabled")
    })
}
function getCandidateEntries(input, popover) {
  return getOptionElements(popover)
    .map((optionElement, index) => {
      let text = optionElement.textContent.trim();
      return {
        element: optionElement,
        option: { candidate_key: `${input.name}:${index}`, value: text, text: text }
      }
    })
}
async function captureKulaEducationCandidates(input, searchText) {
  if (!getFieldContainer(input)) return { status: "permanent-error", candidates: [] };
  input.focus();
  let container = getFieldContainer(input),
    hasPopoverChanged = false,
    wasBusy = "true" === input.getAttribute("aria-busy"),
    observer = new MutationObserver(mutations => {
      for (let mutation of mutations)
        if ("attributes" === mutation.type) wasBusy ||= "true" === input.getAttribute("aria-busy") || "true" === mutation.oldValue;
        else {
          let popover = getPopover(input);
          popover
            && (mutation.target === popover
              || popover.contains(mutation.target)
              || Array.from(mutation.addedNodes).some(node => node === popover || node.contains(popover)))
            && (hasPopoverChanged = true)
        }
    });
  observer.observe(container, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["aria-busy"],
    attributeOldValue: true
  });
  try {
    setInputValue(input, searchText),
      await (0, _cancellation.cancellableDelay)(600);
    let lastSnapshot = "", stableCount = 0;
    for (let i = 0; i < 20; i++) {
      if ((0, _cancellation.checkpoint)(),
        !input.isConnected || input.value !== searchText)
        return { status: "permanent-error", candidates: [] };
      let popover = getPopover(input);
      if ("true" === input.getAttribute("aria-busy") || isVisible(popover) && popover.textContent?.trim() === "Loading...")
        return { status: "pending", candidates: [] };
      if (isVisible(popover) && "true" !== input.getAttribute("aria-busy") && (hasPopoverChanged || wasBusy)) {
        let candidates = getCandidateEntries(input, popover).map(entry => entry.option),
          popoverText = popover.textContent?.trim() || "",
          isNoResults = "No options available" === popoverText || popoverText.startsWith(`No options found for "${searchText}"`),
          snapshot = JSON.stringify([candidates, isNoResults]);
        if (stableCount = snapshot === lastSnapshot ? stableCount + 1 : 0,
          lastSnapshot = snapshot,
          stableCount >= 2 && (candidates.length || isNoResults))
          return {
            status: candidates.length ? "ready" : "no-results",
            candidates: candidates.slice(0, 25)
          }
      } else stableCount = 0, lastSnapshot = "";
      await (0, _cancellation.cancellableDelay)(200)
    }
    return { status: "failed", candidates: [] }
  } finally {
    observer.disconnect()
  }
}
async function readKulaEducationCandidates(input, searchText) {
  let lastSnapshot = "", stableCount = 0;
  for (let i = 0; i < 8; i++) {
    if ((0, _cancellation.checkpoint)(),
      !getFieldContainer(input) || input.value !== searchText) return { status: "permanent-error", candidates: [] };
    let popover = getPopover(input);
    if ("true" === input.getAttribute("aria-busy") || isVisible(popover) && popover.textContent?.trim() === "Loading...")
      return { status: "pending", candidates: [] };
    if (isVisible(popover)) {
      let candidates = getCandidateEntries(input, popover).map(entry => entry.option).slice(0, 25),
        popoverText = popover.textContent?.trim() || "",
        isNoResults = "No options available" === popoverText || popoverText.startsWith(`No options found for "${searchText}"`),
        snapshot = JSON.stringify([candidates, isNoResults]);
      if (stableCount = snapshot === lastSnapshot ? stableCount + 1 : 0,
        lastSnapshot = snapshot,
        stableCount >= 2 && (candidates.length || isNoResults))
        return { status: candidates.length ? "ready" : "no-results", candidates: candidates }
    } else lastSnapshot = "", stableCount = 0;
    await (0, _cancellation.cancellableDelay)(150)
  }
  return { status: "failed", candidates: [] }
}
async function commitKulaEducationCandidate(input, candidate) {
  let popover = getPopover(input);
  if (!isVisible(popover)) return false;
  let matchingEntries = getCandidateEntries(input, popover).filter(entry => entry.option.text === candidate.text);
  if (1 !== matchingEntries.length || matchingEntries[0].option.candidate_key !== candidate.candidate_key) return false;
  let optionElement = matchingEntries[0].element;
  if (optionElement.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    optionElement.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    optionElement.click(),
    await (0, _cancellation.cancellableDelay)(250),
    isVisible(getPopover(input)) || input.value !== candidate.text)
    return false;
  input.blur(), await (0, _cancellation.cancellableDelay)(150);
  let container = getFieldContainer(input);
  return !!container
    && input.value === candidate.text
    && !isVisible(getPopover(input))
    && "true" !== input.getAttribute("aria-invalid")
    && !container.hasAttribute("data-invalid")
    && !container.querySelector(".chakra-form__error-message")
}
