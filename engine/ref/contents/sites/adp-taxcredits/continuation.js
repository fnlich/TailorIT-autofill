var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "watchNextPage", () => watchNextPage);
var _rules = require("./rules");
function watchNextPage(onNextPage, doc = document) {
  let debounceTimer, expiryTimer;
  let previousQuestionIds = new Set,
    isArmed = false,
    isStopped = false,
    initialUrl = doc.URL,
    stop = () => {
      isStopped = true,
        isArmed = false,
        clearTimeout(debounceTimer),
        clearTimeout(expiryTimer),
        observer.disconnect(),
        doc.removeEventListener("click", handleClick, true)
    },
    checkNextPage = () => {
      if (isStopped || !isArmed || doc.URL !== initialUrl) return;
      let rules = (0, _rules.extractRules)(doc);
      if (!(!rules.length || rules.some(rule => previousQuestionIds.has(rule.questionId)))) {
        if (rules.some(rule => rule.manualOnly)
          || !/\/screening\/?$/.test(new URL(doc.URL).pathname) && !(0, _rules.getContinueButton)(doc)) {
          stop();
          return
        }
        stop(),
          onNextPage().catch(() => {
            console.info("[AdpTaxCredits] continuation failed")
          })
      }
    },
    observer = new MutationObserver(() => {
      isArmed && (clearTimeout(debounceTimer),
        debounceTimer = setTimeout(checkNextPage, 800))
    }),
    handleClick = event => {
      let continueButton = (0, _rules.getContinueButton)(doc);
      continueButton
        && event.composedPath().includes(continueButton)
        && (previousQuestionIds = new Set((0, _rules.extractRules)(doc).map(rule => rule.questionId))).size
        && (isArmed = true,
          clearTimeout(expiryTimer),
          expiryTimer = setTimeout(stop, 6e5))
    };
  return observer.observe(doc.documentElement, { childList: true, subtree: true }),
    doc.addEventListener("click", handleClick, true),
    stop
}
