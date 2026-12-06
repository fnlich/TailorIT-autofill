let lastPaginationSnapshot;
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isElementVisible(element) {
  for (let node = element; node; node = node.parentElement) {
    if (node.hasAttribute("hidden") || "true" === node.getAttribute("aria-hidden")) return false;
    let computedStyle = window.getComputedStyle(node);
    if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false
  }
  return true
}
function getZohoPaginationState(root = document) {
  let assessmentForms = Array.from(root.querySelectorAll('portal-assessment rec-form-component[cx-prop-zcqa="assessment"]'));
  if (assessmentForms.some(assessmentForm => isElementVisible(assessmentForm)
    && Array.from(assessmentForm.querySelectorAll(".crc-form-row"))
      .some(formRow => isElementVisible(formRow) && !!formRow.querySelector("input:not([type='hidden']), textarea, select"))))
    return "assessment";
  let applicationForms = Array.from(root.querySelectorAll('rec-form-component:not([cx-prop-zcqa="assessment"])'));
  return applicationForms.some(applicationForm => isElementVisible(applicationForm)
    && Array.from(applicationForm.querySelectorAll(".crc-form-row")).some(isElementVisible))
    ? "application"
    : null
}
function runZohoPaginationCheck(previousState, currentState, onPageChange, shouldReport) {
  return currentState
    ? ("application" === previousState
      && "assessment" === currentState
      && shouldReport
      && onPageChange({ delay: 200, page_number: 2, page_title: "assessment" }),
      currentState)
    : previousState
}
function observeZohoPagination(onPageChange, shouldReport) {
  let mutationObserver, pollInterval, debounceTimer;
  let checkPagination = () => {
      let currentPath = window.location.pathname;
      if (!lastPaginationSnapshot || lastPaginationSnapshot.root !== document || lastPaginationSnapshot.path !== currentPath) {
        lastPaginationSnapshot = { root: document, path: currentPath, state: getZohoPaginationState() };
        return
      }
      lastPaginationSnapshot.state = runZohoPaginationCheck(
        lastPaginationSnapshot.state,
        getZohoPaginationState(),
        onPageChange,
        shouldReport
      )
    },
    startObserving = () => {
      checkPagination(),
        (mutationObserver = new MutationObserver(() => {
          clearTimeout(debounceTimer),
            debounceTimer = setTimeout(checkPagination, 80)
        })).observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["class", "style", "hidden", "aria-hidden"]
        }),
        pollInterval = setInterval(checkPagination, 500)
    };
  return [
    startObserving,
    () => {
      mutationObserver?.disconnect(),
        clearTimeout(debounceTimer),
        clearInterval(pollInterval)
    }
  ]
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getZohoPaginationState", () => getZohoPaginationState),
  parcelHelpers.export(exports, "runZohoPaginationCheck", () => runZohoPaginationCheck),
  parcelHelpers.export(exports, "observeZohoPagination", () => observeZohoPagination)
