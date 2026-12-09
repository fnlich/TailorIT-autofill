import { cancellableDelay, checkpoint } from "../../fill/methods/cancellation";
function getFieldContainer(input) {
  const container = input.closest?.('[data-test-id="address"], .chakra-form-control');
  return input.isConnected && input.id === "info.address" && container ? container : null;
}
function getPopover(input) {
  return getFieldContainer(input)?.querySelector('section.chakra-popover__content[role="dialog"]') || null;
}
function isVisible(element) {
  if (!element?.isConnected) return false;
  const style = getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity || 1) > 0.1;
}
function setInputValue(input, value) {
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (!valueSetter) throw Error("Missing input setter");
  valueSetter.call(input, value);
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
export function clearKulaLocationSearch(input) {
  if (input.isConnected) {
    setInputValue(input, "");
    input.blur();
  }
}
function getOptionElements(popover) {
  return Array.from(popover.children).filter(child => {
    const text = child.textContent?.trim() || "";
    return child.tagName === "DIV" && !!text && text !== "Loading..." && !/^Add and select\b/i.test(text) && child.getAttribute("aria-disabled") !== "true";
  });
}
function getCandidateEntries(input, popover) {
  return getOptionElements(popover).map((optionElement, index) => {
    const text = optionElement.textContent.trim();
    return {
      element: optionElement,
      option: {
        candidate_key: `${input.name}:${index}`,
        value: text,
        text
      }
    };
  });
}
export async function captureKulaLocationCandidates(input, searchText) {
  const container = getFieldContainer(input);
  if (!container) return {
    status: "permanent-error",
    candidates: []
  };
  input.focus();
  let hasContainerChanged = false;
  let wasBusy = input.getAttribute("aria-busy") === "true";
  const observer = new MutationObserver(mutations => {
    for (const mutation of mutations) if (mutation.type === "attributes") wasBusy ||= input.getAttribute("aria-busy") === "true" || mutation.oldValue === "true";else if (mutation.target === container || container.contains(mutation.target)) hasContainerChanged = true;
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
    setInputValue(input, searchText);
    await cancellableDelay(600);
    let lastSnapshot = "";
    let stableCount = 0;
    for (let i = 0; i < 20; i++) {
      checkpoint();
      if (!input.isConnected || input.value !== searchText) return {
        status: "permanent-error",
        candidates: []
      };
      const popover = getPopover(input);
      if (input.getAttribute("aria-busy") === "true" || isVisible(popover) && popover.textContent?.trim() === "Loading...") return {
        status: "pending",
        candidates: []
      };
      if (isVisible(popover) && input.getAttribute("aria-busy") !== "true" && (hasContainerChanged || wasBusy)) {
        const candidates = getCandidateEntries(input, popover).map(entry => entry.option);
        const popoverText = popover.textContent?.trim() || "";
        const isNoResults = popoverText === "No options available" || popoverText.startsWith(`No options found for "${searchText}"`);
        const snapshot = JSON.stringify([candidates, isNoResults]);
        stableCount = snapshot === lastSnapshot ? stableCount + 1 : 0;
        lastSnapshot = snapshot;
        if (stableCount >= 2 && (candidates.length || isNoResults)) return {
          status: candidates.length ? "ready" : "no-results",
          candidates: candidates.slice(0, 25)
        };
      } else {
        stableCount = 0;
        lastSnapshot = "";
      }
      await cancellableDelay(200);
    }
    return {
      status: "failed",
      candidates: []
    };
  } finally {
    observer.disconnect();
  }
}
export async function readKulaLocationCandidates(input, searchText) {
  let lastSnapshot = "";
  let stableCount = 0;
  for (let i = 0; i < 8; i++) {
    checkpoint();
    if (!getFieldContainer(input) || input.value !== searchText) return {
      status: "permanent-error",
      candidates: []
    };
    const popover = getPopover(input);
    if (input.getAttribute("aria-busy") === "true" || isVisible(popover) && popover.textContent?.trim() === "Loading...") return {
      status: "pending",
      candidates: []
    };
    if (isVisible(popover)) {
      const candidates = getCandidateEntries(input, popover).map(entry => entry.option).slice(0, 25);
      const popoverText = popover.textContent?.trim() || "";
      const isNoResults = popoverText === "No options available" || popoverText.startsWith(`No options found for "${searchText}"`);
      const snapshot = JSON.stringify([candidates, isNoResults]);
      stableCount = snapshot === lastSnapshot ? stableCount + 1 : 0;
      lastSnapshot = snapshot;
      if (stableCount >= 2 && (candidates.length || isNoResults)) return {
        status: candidates.length ? "ready" : "no-results",
        candidates
      };
    } else {
      lastSnapshot = "";
      stableCount = 0;
    }
    await cancellableDelay(150);
  }
  return {
    status: "failed",
    candidates: []
  };
}
export async function commitKulaLocationCandidate(input, candidate) {
  const popover = getPopover(input);
  if (!isVisible(popover)) return false;
  const matchingEntries = getCandidateEntries(input, popover).filter(entry => entry.option.text === candidate.text);
  if (matchingEntries.length !== 1 || matchingEntries[0].option.candidate_key !== candidate.candidate_key) return false;
  const optionElement = matchingEntries[0].element;
  optionElement.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  optionElement.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  optionElement.click();
  await cancellableDelay(250);
  if (isVisible(getPopover(input)) || input.value !== candidate.text) return false;
  input.blur();
  await cancellableDelay(150);
  const container = getFieldContainer(input);
  return !!container && input.value === candidate.text && !isVisible(getPopover(input)) && input.getAttribute("aria-invalid") !== "true" && !container.hasAttribute("data-invalid") && !container.querySelector(".chakra-form__error-message");
}
