import { checkpoint } from "../../fill/methods/cancellation";
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { simulateTyping } from "./operations";
import { captureSuccessFactorsInstitutionCatalog, commitSuccessFactorsInstitutionCatalogCandidate } from "./institution-catalog";
export { isSuccessFactorsPagedInstitutionCatalogRule } from "./institution-catalog";
import { isSuccessFactorsInstitutionRule, prepareSuccessFactorsInstitutionRule } from "./institution-rule";
import { getSuccessFactorsComboboxItems, getSuccessFactorsComboboxOptionText } from "./select-options";
const normalizeText = text => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
const isEditableInput = input => input.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled") && input.getAttribute("aria-disabled") !== "true" && input.getAttribute("aria-readonly") !== "true" && input.getClientRects().length > 0;
const getListboxId = input => input.getAttribute("aria-owns") || input.getAttribute("aria-controls");
const getEnabledComboboxItems = input => getSuccessFactorsComboboxItems(input.ownerDocument.getElementById(getListboxId(input) || "")).filter(item => item.getAttribute("aria-disabled") !== "true" && !item.hasAttribute("disabled"));
async function captureComboboxCandidates(input, query?) {
  if (!isEditableInput(input) || input.getAttribute("role") !== "combobox" || !getListboxId(input)) return {
    status: "failed",
    candidates: []
  };
  const picklist = input.closest(".sfCascadingPicklist");
  const form = input.closest("form");
  if (!picklist || !form) return {
    status: "failed",
    candidates: []
  };
  let lastSignature = "";
  let stableCount = 0;
  let hasListMutated = query === undefined;
  const autocompleteStatus = input.ownerDocument.getElementById(input.id.replace(/_input$/, "_autocompleteStatus"));
  const observer = new MutationObserver(mutations => {
    if (mutations.some(mutation => {
      const targetElement = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement;
      return !!targetElement && (targetElement.closest(`[id="${getListboxId(input)}"]`) || targetElement === autocompleteStatus || autocompleteStatus?.contains(targetElement) || [...Array.from(mutation.addedNodes), ...Array.from(mutation.removedNodes)].some(node => node instanceof Element && (node.id === getListboxId(input) || !!node.querySelector(`[id="${getListboxId(input)}"]`))));
    })) hasListMutated = true;
  });
  try {
    input.click();
    observer.observe(input.ownerDocument.body, {
      subtree: true,
      childList: true,
      characterData: true
    });
    if (query !== undefined) simulateTyping(input, query);
    for (let attempt = 0; attempt < 24; attempt++) {
      checkpoint();
      await delay(250);
      if (!isEditableInput(input) || input.closest(".sfCascadingPicklist") !== picklist || input.closest("form") !== form) return {
        status: "failed",
        candidates: []
      };
      const items = getEnabledComboboxItems(input);
      const signature = JSON.stringify(items.map(item => ({
        id: item.id,
        text: getSuccessFactorsComboboxOptionText(item)
      })));
      stableCount = signature === lastSignature ? stableCount + 1 : 0;
      lastSignature = signature;
      const isQueryApplied = query === undefined || input.value === query;
      if (hasListMutated && isQueryApplied && items.length > 0 && stableCount >= 2) {
        const candidates = items.filter(item => query === undefined || !/^(?:other|0ther)\b|not found/i.test(getSuccessFactorsComboboxOptionText(item))).slice(0, query === undefined ? items.length : 25).map((item, index) => ({
          candidate_key: `sf-school-${index}`,
          value: item.id || getSuccessFactorsComboboxOptionText(item),
          text: getSuccessFactorsComboboxOptionText(item)
        }));
        return {
          status: candidates.length ? "ready" : "no-results",
          candidates
        };
      }
      const statusText = autocompleteStatus?.textContent || "";
      if (hasListMutated && isQueryApplied && items.length === 0 && stableCount >= 2 && /no results|zero results|0 results/i.test(statusText)) return {
        status: "no-results",
        candidates: []
      };
    }
    return {
      status: "pending",
      candidates: []
    };
  } finally {
    observer.disconnect();
  }
}
export async function refreshSuccessFactorsEducationRule(rule) {
  const input = rule.$input;
  if (!input || !input.isConnected) return null;
  if (input.tagName !== "INPUT" || !input.closest(".sfCascadingPicklist") || !getListboxId(input)) return rule;
  for (let attempt = 0; attempt < 12 && (input.disabled || input.getAttribute("role") !== "combobox"); attempt++) {
    checkpoint();
    await delay(200);
  }
  if (!isEditableInput(input) || input.getAttribute("role") !== "combobox") return null;
  if (isSuccessFactorsInstitutionRule(rule)) return prepareSuccessFactorsInstitutionRule({
    ...rule,
    type: FIELD_TYPE.SELECT
  });
  const capture = await captureComboboxCandidates(input);
  if (capture.status !== "ready") return null;
  const options = capture.candidates.map(candidate => candidate.text);
  input.blur();
  const selectRule = {
    ...rule,
    type: FIELD_TYPE.SELECT,
    options
  };
  return isSuccessFactorsInstitutionRule(selectRule) ? prepareSuccessFactorsInstitutionRule(selectRule) : selectRule;
}
const normalizeDashes = text => text.replace(/[\u2010-\u2015\u2212\uff0d]/g, "-"); // \uff0d = full-width -
export async function captureSuccessFactorsInstitutionCandidates(input, query, options?) {
  return options?.pagedCatalog ? captureSuccessFactorsInstitutionCatalog(input, query === undefined ? undefined : normalizeDashes(query)) : captureComboboxCandidates(input, query === undefined ? undefined : normalizeDashes(query));
}
export function hasSuccessFactorsCommittedChoice(input, expectedText) {
  return isEditableInput(input) && input.getAttribute("aria-invalid") !== "true" && input.checkValidity() && !!expectedText.trim() && normalizeText(input.value) === normalizeText(expectedText) && normalizeText(input.title) === normalizeText(expectedText);
}
export async function getSuccessFactorsExistingNotListedInstitution(input) {
  const currentValue = input.value;
  if (!/^(?:other|0ther)\s*\(\s*not\s+found\s*\)$/i.test(currentValue.trim()) || !hasSuccessFactorsCommittedChoice(input, currentValue)) return null;
  const picklist = input.closest(".sfCascadingPicklist");
  const listboxId = getListboxId(input);
  try {
    const capture = await captureComboboxCandidates(input);
    if (capture.status !== "ready" || capture.candidates.length !== 1) return null;
    await delay(750);
    checkpoint();
    const items = getEnabledComboboxItems(input);
    const candidate = capture.candidates[0];
    if (input.closest(".sfCascadingPicklist") !== picklist || getListboxId(input) !== listboxId || !hasSuccessFactorsCommittedChoice(input, currentValue) || items.length !== 1 || getSuccessFactorsComboboxOptionText(items[0]) !== candidate.text || normalizeText(candidate.text) !== normalizeText(currentValue)) return null;
    return candidate;
  } finally {
    if (input.isConnected) input.blur();
  }
}
export async function commitSuccessFactorsInstitutionCandidate(input, candidate, query, options) {
  if (options?.pagedCatalog) return commitSuccessFactorsInstitutionCatalogCandidate(input, candidate, normalizeDashes(query));
  const capture = await captureSuccessFactorsInstitutionCandidates(input, query);
  if (capture.status !== "ready") return false;
  const matchingItems = getEnabledComboboxItems(input).filter(item => getSuccessFactorsComboboxOptionText(item) === candidate.text && (item.id || getSuccessFactorsComboboxOptionText(item)) === candidate.value);
  return matchingItems.length === 1 && ((matchingItems[0].querySelector("a") || matchingItems[0]).click(), input.blur(), await delay(750), hasSuccessFactorsCommittedChoice(input, candidate.text));
}
