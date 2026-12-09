let lastPaginationSnapshot;
function isElementVisible(element) {
  for (let node = element; node; node = node.parentElement) {
    if (node.hasAttribute("hidden") || node.getAttribute("aria-hidden") === "true") return false;
    const computedStyle = window.getComputedStyle(node);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return false;
  }
  return true;
}
export function getZohoPaginationState(root = document) {
  const assessmentForms = Array.from(root.querySelectorAll('portal-assessment rec-form-component[cx-prop-zcqa="assessment"]'));
  if (assessmentForms.some(assessmentForm => isElementVisible(assessmentForm) && Array.from(assessmentForm.querySelectorAll(".crc-form-row")).some(formRow => isElementVisible(formRow) && !!formRow.querySelector("input:not([type='hidden']), textarea, select")))) return "assessment";
  const applicationForms = Array.from(root.querySelectorAll('rec-form-component:not([cx-prop-zcqa="assessment"])'));
  return applicationForms.some(applicationForm => isElementVisible(applicationForm) && Array.from(applicationForm.querySelectorAll(".crc-form-row")).some(isElementVisible)) ? "application" : null;
}
export function runZohoPaginationCheck(previousState, currentState, onPageChange, shouldReport) {
  return currentState ? (previousState === "application" && currentState === "assessment" && shouldReport && onPageChange({
    delay: 200,
    page_number: 2,
    page_title: "assessment"
  }), currentState) : previousState;
}
export function observeZohoPagination(onPageChange, shouldReport) {
  let mutationObserver;
  let pollInterval;
  let debounceTimer;
  const checkPagination = () => {
    const currentPath = window.location.pathname;
    if (!lastPaginationSnapshot || lastPaginationSnapshot.root !== document || lastPaginationSnapshot.path !== currentPath) {
      lastPaginationSnapshot = {
        root: document,
        path: currentPath,
        state: getZohoPaginationState()
      };
      return;
    }
    lastPaginationSnapshot.state = runZohoPaginationCheck(lastPaginationSnapshot.state, getZohoPaginationState(), onPageChange, shouldReport);
  };
  const startObserving = () => {
    checkPagination();
    (mutationObserver = new MutationObserver(() => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(checkPagination, 80);
    })).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden", "aria-hidden"]
    });
    pollInterval = setInterval(checkPagination, 500);
  };
  return [startObserving, () => {
    mutationObserver?.disconnect();
    clearTimeout(debounceTimer);
    clearInterval(pollInterval);
  }];
}
