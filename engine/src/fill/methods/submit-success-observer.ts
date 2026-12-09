import { getOrderedNodesSafe } from "../../core/xpath";
import { DEFAULT_SUBMIT_SUCCESS_TIMEOUT, RECHECK_DELAY_MS } from "../../constants/fill/methods";
function isNodeVisible(node) {
  const element = node.nodeType === 1 ? node : node.parentElement;
  const view = element?.ownerDocument.defaultView;
  if (!element || !view || element.getClientRects().length === 0) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    const style = view.getComputedStyle(ancestor);
    if (ancestor.hasAttribute("hidden") || ancestor.getAttribute("aria-hidden") === "true" || style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") return false;
  }
  return true;
}
export function waitForSubmitSuccess(successXpaths, options = {}) {
  const {
    timeout = DEFAULT_SUBMIT_SUCCESS_TIMEOUT,
    signal,
    matchExisting = false
  } = (options as any);
  return new Promise(resolve => {
    if (!successXpaths || successXpaths.length === 0 || typeof document === "undefined" || !document.body || signal?.aborted) {
      resolve(false);
      return;
    }
    const existingNodes = new WeakSet();
    if (!matchExisting) for (const xpath of successXpaths) for (const node of getOrderedNodesSafe(xpath)) if (node && isNodeVisible(node)) existingNodes.add(node);
    let isSettled = false;
    let recheckTimer = null;
    let timeoutTimer = null;
    let observer = null;
    const cleanup = () => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (recheckTimer !== null) {
        clearTimeout(recheckTimer);
        recheckTimer = null;
      }
      if (timeoutTimer !== null) {
        clearTimeout(timeoutTimer);
        timeoutTimer = null;
      }
      if (signal) signal.removeEventListener("abort", onAbort);
    };
    const finish = isSuccess => {
      if (!isSettled) {
        isSettled = true;
        cleanup();
        resolve(isSuccess);
      }
    };
    const hasSuccessNode = () => {
      for (const xpath of successXpaths) {
        const nodes = getOrderedNodesSafe(xpath);
        for (const node of nodes) if (node && !existingNodes.has(node) && isNodeVisible(node)) return true;
      }
      return false;
    };
    const onAbort = () => finish(false);
    if (signal) signal.addEventListener("abort", onAbort, {
      once: true
    });
    if (matchExisting && hasSuccessNode()) {
      finish(true);
      return;
    }
    timeoutTimer = setTimeout(() => finish(false), timeout);
    observer = new MutationObserver(() => {
      if (hasSuccessNode()) {
        finish(true);
        return;
      }
      if (recheckTimer === null) recheckTimer = setTimeout(() => {
        recheckTimer = null;
        if (!isSettled && hasSuccessNode()) finish(true);
      }, RECHECK_DELAY_MS);
    });
    try {
      observer.observe(document.documentElement || document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true
      });
    } catch (error) {
      finish(false);
    }
  });
}
