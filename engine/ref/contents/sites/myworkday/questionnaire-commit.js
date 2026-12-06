var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isQuestionnaireListbox", () => isQuestionnaireListbox),
  parcelHelpers.export(
    exports,
    "getWorkdayQuestionnaireSchema",
    () => getWorkdayQuestionnaireSchema
  ),
  parcelHelpers.export(exports, "prepareQuestionnaireCommit", () => prepareQuestionnaireCommit);
var _cancellation = require("~contents/methods/cancellation"),
  _choiceMatch = require("~contents/methods/choice-match"),
  _delay = require("./delay"),
  _fiberOptions = require("./fiber-options"),
  _rulesContract = require("./rules-contract");
function isQuestionnaireListbox(rule) {
  let listboxButton = rule.$input;
  return "listbox" === rule.type
    && !!listboxButton
    && (listboxButton.id || "").includes((0, _rulesContract.pageText).questionnaireIdMark())
    && false !== listboxButton.isConnected
    && "listbox" === listboxButton.getAttribute("aria-haspopup")
    && !listboxButton.disabled
}
function getWorkdayQuestionnaireSchema() {
  return JSON.stringify(Array.from(
    document.querySelectorAll((0, _rulesContract.pageText).questionnaireControlsCss()),
    control => [
      control.id,
      control.tagName,
      control.type,
      control.disabled,
      control.required,
      control.getAttribute("aria-required")
    ]
  ))
}
async function prepareQuestionnaireCommit(rule, answers, selectOption) {
  if (!isQuestionnaireListbox(rule)) return null;
  let targetAnswer = answers[0],
    matchingOptions = rule.options.filter(option => (0, _choiceMatch.isExactChoiceMatch)(option, targetAnswer));
  if (1 !== matchingOptions.length) return null;
  (0, _cancellation.checkpoint)();
  let fiberOptions = (await (0, _fiberOptions.getWorkdaySelectOptionsViaFiber)(rule.$input)).filter(fiberOption => !(0, _choiceMatch.isExactChoiceMatch)(
    fiberOption,
    (0, _rulesContract.placeholders).selectOneText()
  ));
  if ((0, _cancellation.checkpoint)(),
    fiberOptions.length !== rule.options.length
      || fiberOptions.some((fiberOption, index) => !(0, _choiceMatch.isExactChoiceMatch)(fiberOption, rule.options[index])))
    return null;
  let listboxButton = rule.$input,
    initialSchema = getWorkdayQuestionnaireSchema();
  if (!await selectOption(listboxButton, [matchingOptions[0]])) return null;
  (0, _cancellation.checkpoint)();
  let committedValue = listboxButton.value,
    isSelectionIntact = () => false !== listboxButton.isConnected
      && document.getElementById(listboxButton.id) === listboxButton
      && !listboxButton.disabled
      && !!committedValue
      && listboxButton.value === committedValue
      && (0, _choiceMatch.isExactChoiceMatch)(listboxButton.textContent, matchingOptions[0]);
  if (!isSelectionIntact()) return null;
  let commitStartedAt = performance.now(),
    stableWaitMs = (0, _rulesContract.listboxDropdown).stableCommitWaitMs(),
    hasMutated = false,
    isDisposed = false,
    mutationObserver = new MutationObserver((mutations = []) => {
      (mutations.length > 0 || !isSelectionIntact()) && (hasMutated = true)
    });
  return mutationObserver.observe(listboxButton, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["value", "disabled", "aria-disabled"],
    characterData: true
  }),
    {
      async verify(verifiedAnswers) {
        if ((0, _cancellation.checkpoint)(),
          isDisposed
            || hasMutated
            || !(0, _choiceMatch.isExactChoiceMatch)(verifiedAnswers[0], targetAnswer)
            || !isSelectionIntact()
            || getWorkdayQuestionnaireSchema() !== initialSchema) return false;
        let remainingWaitMs = Math.max(0, stableWaitMs - (performance.now() - commitStartedAt));
        return remainingWaitMs > 0 && await (0, _delay.delay)(remainingWaitMs),
          (0, _cancellation.checkpoint)(),
          !isDisposed && !hasMutated && isSelectionIntact() && getWorkdayQuestionnaireSchema() === initialSchema
      },
      dispose() {
        isDisposed = true, mutationObserver.disconnect()
      }
    }
}
