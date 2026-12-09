import { extractRules, getContinueButton } from "./rules";
export function watchNextPage(onNextPage, doc = document) {
  let debounceTimer;
  let expiryTimer;
  let previousQuestionIds = new Set();
  let isArmed = false;
  let isStopped = false;
  const initialUrl = doc.URL;
  const stop = () => {
    isStopped = true;
    isArmed = false;
    clearTimeout(debounceTimer);
    clearTimeout(expiryTimer);
    observer.disconnect();
    doc.removeEventListener("click", handleClick, true);
  };
  const checkNextPage = () => {
    if (isStopped || !isArmed || doc.URL !== initialUrl) return;
    const rules = extractRules(doc);
    if (!(!rules.length || rules.some(rule => previousQuestionIds.has(rule.questionId)))) {
      if (rules.some(rule => rule.manualOnly) || !/\/screening\/?$/.test(new URL(doc.URL).pathname) && !getContinueButton(doc)) {
        stop();
        return;
      }
      stop();
      onNextPage().catch(() => {
        console.info("[AdpTaxCredits] continuation failed");
      });
    }
  };
  const observer = new MutationObserver(() => {
    if (isArmed) {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(checkNextPage, 800);
    }
  });
  const handleClick = event => {
    const continueButton = getContinueButton(doc);
    if (continueButton && event.composedPath().includes(continueButton) && (previousQuestionIds = new Set(extractRules(doc).map(rule => rule.questionId))).size) {
      isArmed = true;
      clearTimeout(expiryTimer);
      expiryTimer = setTimeout(stop, 600000);
    }
  };
  observer.observe(doc.documentElement, {
    childList: true,
    subtree: true
  });
  doc.addEventListener("click", handleClick, true);
  return stop;
}
