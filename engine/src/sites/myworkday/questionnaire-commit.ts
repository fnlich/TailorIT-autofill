import { checkpoint } from "../../fill/methods/cancellation";
import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { delay } from "./delay";
import { getWorkdaySelectOptionsViaFiber } from "./fiber-options";
import { pageText, placeholders, listboxDropdown } from "./rules-contract";
export function isQuestionnaireListbox(rule) {
  const listboxButton = rule.$input;
  return rule.type === "listbox" && !!listboxButton && (listboxButton.id || "").includes(pageText.questionnaireIdMark()) && listboxButton.isConnected !== false && listboxButton.getAttribute("aria-haspopup") === "listbox" && !listboxButton.disabled;
}
export function getWorkdayQuestionnaireSchema() {
  return JSON.stringify(Array.from(document.querySelectorAll(pageText.questionnaireControlsCss()), control => [control.id, control.tagName, control.type, control.disabled, control.required, control.getAttribute("aria-required")]));
}
export async function prepareQuestionnaireCommit(rule, answers, selectOption) {
  if (!isQuestionnaireListbox(rule)) return null;
  const targetAnswer = answers[0];
  const matchingOptions = rule.options.filter(option => isExactChoiceMatch(option, targetAnswer));
  if (matchingOptions.length !== 1) return null;
  checkpoint();
  const fiberOptions = (await getWorkdaySelectOptionsViaFiber(rule.$input)).filter(fiberOption => !isExactChoiceMatch(fiberOption, placeholders.selectOneText()));
  checkpoint();
  if (fiberOptions.length !== rule.options.length || fiberOptions.some((fiberOption, index) => !isExactChoiceMatch(fiberOption, rule.options[index]))) return null;
  const listboxButton = rule.$input;
  const initialSchema = getWorkdayQuestionnaireSchema();
  if (!(await selectOption(listboxButton, [matchingOptions[0]]))) return null;
  checkpoint();
  const committedValue = listboxButton.value;
  const isSelectionIntact = () => listboxButton.isConnected !== false && document.getElementById(listboxButton.id) === listboxButton && !listboxButton.disabled && !!committedValue && listboxButton.value === committedValue && isExactChoiceMatch(listboxButton.textContent, matchingOptions[0]);
  if (!isSelectionIntact()) return null;
  const commitStartedAt = performance.now();
  const stableWaitMs = listboxDropdown.stableCommitWaitMs();
  let hasMutated = false;
  let isDisposed = false;
  const mutationObserver = new MutationObserver((mutations = []) => {
    if (mutations.length > 0 || !isSelectionIntact()) hasMutated = true;
  });
  mutationObserver.observe(listboxButton, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["value", "disabled", "aria-disabled"],
    characterData: true
  });
  return {
    async verify(verifiedAnswers) {
      checkpoint();
      if (isDisposed || hasMutated || !isExactChoiceMatch(verifiedAnswers[0], targetAnswer) || !isSelectionIntact() || getWorkdayQuestionnaireSchema() !== initialSchema) return false;
      const remainingWaitMs = Math.max(0, stableWaitMs - (performance.now() - commitStartedAt));
      if (remainingWaitMs > 0) await delay(remainingWaitMs);
      checkpoint();
      return !isDisposed && !hasMutated && isSelectionIntact() && getWorkdayQuestionnaireSchema() === initialSchema;
    },
    dispose() {
      isDisposed = true;
      mutationObserver.disconnect();
    }
  };
}
