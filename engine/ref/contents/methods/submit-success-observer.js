var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "waitForSubmitSuccess", () => waitForSubmitSuccess);
var _xpath = require("~core/xpath");
let DEFAULT_SUBMIT_SUCCESS_TIMEOUT = 3e4, RECHECK_DELAY_MS = 100;
function isNodeVisible(node) {
  let element = 1 === node.nodeType ? node : node.parentElement,
    view = element?.ownerDocument.defaultView;
  if (!element || !view || 0 === element.getClientRects().length) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    let style = view.getComputedStyle(ancestor);
    if (ancestor.hasAttribute("hidden")
      || "true" === ancestor.getAttribute("aria-hidden")
      || "none" === style.display
      || "hidden" === style.visibility
      || "collapse" === style.visibility)
      return false
  }
  return true
}
function waitForSubmitSuccess(successXpaths, options = {}) {
  let{
    timeout: timeout = DEFAULT_SUBMIT_SUCCESS_TIMEOUT,
    signal: signal,
    matchExisting: matchExisting = false
  } = options;
  return new Promise(resolve => {
    if (!successXpaths || 0 === successXpaths.length || "undefined" == typeof document || !document.body || signal?.aborted) {
      resolve(false);
      return
    }
    let existingNodes = new WeakSet;
    if (!matchExisting) for (let xpath of successXpaths)
      for (let node of (0, _xpath.getOrderedNodesSafe)(xpath))
        node && isNodeVisible(node) && existingNodes.add(node);
    let isSettled = false,
      recheckTimer = null,
      timeoutTimer = null,
      observer = null,
      cleanup = () => {
        observer && (observer.disconnect(), observer = null),
          null !== recheckTimer && (clearTimeout(recheckTimer), recheckTimer = null),
          null !== timeoutTimer && (clearTimeout(timeoutTimer), timeoutTimer = null),
          signal && signal.removeEventListener("abort", onAbort)
      },
      finish = isSuccess => {
        isSettled || (isSettled = true, cleanup(), resolve(isSuccess))
      },
      hasSuccessNode = () => {
        for (let xpath of successXpaths) {
          let nodes = (0, _xpath.getOrderedNodesSafe)(xpath);
          for (let node of nodes) if (node && !existingNodes.has(node) && isNodeVisible(node)) return true
        }
        return false
      },
      onAbort = () => finish(false);
    if (signal && signal.addEventListener("abort", onAbort, { once: true }),
      matchExisting && hasSuccessNode()) {
      finish(true);
      return
    }
    timeoutTimer = setTimeout(() => finish(false), timeout),
      observer = new MutationObserver(() => {
        if (hasSuccessNode()) {
          finish(true);
          return
        }
        null === recheckTimer
          && (recheckTimer = setTimeout(
            () => {
              recheckTimer = null, !isSettled && hasSuccessNode() && finish(true)
            },
            RECHECK_DELAY_MS
          ))
      });
    try {
      observer.observe(
        document.documentElement || document.body,
        { childList: true, subtree: true, attributes: true, characterData: true }
      )
    } catch (error) {
      finish(false)
    }
  })
}
