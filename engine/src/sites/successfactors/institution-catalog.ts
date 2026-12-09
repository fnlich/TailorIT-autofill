import { checkpoint } from "../../fill/methods/cancellation";
import { delay } from "../../utils/delay";
import { hasSuccessFactorsFieldValidationError } from "./field-validation";
import { isSuccessFactorsLiteralSchoolNameRule, isSuccessFactorsInstitutionRule } from "./institution-rule";
import { getSuccessFactorsComboboxOptionText, getSuccessFactorsOwnedComboboxList, getSuccessFactorsComboboxItems } from "./select-options";
import { INSTITUTION_STOP_WORDS } from "../../constants/sites/successfactors";
const normalizeText = text => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
const getLinkedListId = input => input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || "";
function hasJuicClickOnlyHandlers(input) {
  const handlerMatches = ["onclick", "onkeydown", "onkeyup"].map(attributeName => input.getAttribute(attributeName)?.match(/^\s*juic\.fire\(\s*(["'])([^"']+)\1\s*,\s*(["'])_click\3\s*,\s*event\s*\)\s*;?\s*$/));
  return handlerMatches.every(Boolean) && handlerMatches.every(handlerMatch => handlerMatch[2] === handlerMatches[0][2]) && input.id === `${handlerMatches[0][2]}_input` && !input.getAttribute("oninput")?.trim() && !input.getAttribute("onchange")?.trim();
}
export function isSuccessFactorsPagedInstitutionCatalogRule(rule) {
  return (isSuccessFactorsLiteralSchoolNameRule(rule) || /^post\s+secondary\s+education$/i.test(rule.label.trim())) && isSuccessFactorsInstitutionRule(rule) && rule.$input?.tagName === "INPUT" && hasJuicClickOnlyHandlers(rule.$input);
}
function isElementVisible(element) {
  if (!element.isConnected || element.getClientRects().length === 0) return false;
  for (let node = element; node; node = node.parentElement) {
    const style = node.ownerDocument.defaultView?.getComputedStyle(node);
    if (node.hasAttribute("hidden") || node.hasAttribute("inert") || node.getAttribute("aria-hidden") === "true" || style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false;
  }
  return true;
}
function getCatalogInputBinding(input) {
  const doc = input.ownerDocument;
  const picklistOwner = input.closest(".sfCascadingPicklist");
  const form = input.closest("form");
  if (!input.isConnected || input.tagName !== "INPUT" || input.type !== "text" || !input.id || !picklistOwner || !form || !picklistOwner.isConnected || !form.isConnected || picklistOwner.ownerDocument !== doc || form.ownerDocument !== doc || input.disabled || input.readOnly || input.matches(":disabled") || input.getAttribute("role") !== "combobox" || input.getAttribute("aria-disabled") === "true" || input.getAttribute("aria-readonly") === "true" || !getLinkedListId(input) || !hasJuicClickOnlyHandlers(input) || !isElementVisible(input) || doc.getElementById(input.id) !== input) return null;
  const elementsWithId = Array.from(doc.querySelectorAll("[id]"));
  if (elementsWithId.filter(element => element.id === input.id).length !== 1) return null;
  const ariaOwns = input.getAttribute("aria-owns");
  const ariaControls = input.getAttribute("aria-controls");
  return ariaOwns && ariaControls && ariaOwns !== ariaControls ? null : {
    input,
    doc,
    href: doc.location.href,
    owner: picklistOwner,
    form,
    id: input.id,
    linked: getLinkedListId(input)
  };
}
function isCatalogBindingCurrent(binding) {
  const currentBinding = getCatalogInputBinding(binding.input);
  return !!currentBinding && currentBinding.doc === binding.doc && currentBinding.href === binding.href && currentBinding.owner === binding.owner && currentBinding.form === binding.form && currentBinding.id === binding.id && currentBinding.linked === binding.linked;
}
const catalogSnapshots = new WeakMap();
const getComboboxItemsSignature = items => JSON.stringify(items.map(item => [item.id, getSuccessFactorsComboboxOptionText(item)]));
function isCatalogSnapshotCurrent(snapshot) {
  if (!isCatalogBindingCurrent(snapshot.binding) || getSuccessFactorsOwnedComboboxList(snapshot.binding.input) !== snapshot.list || snapshot.list.closest(".sf-combo-listselect") !== snapshot.menu || !snapshot.menu.isConnected) return false;
  const currentItems = getSuccessFactorsComboboxItems(snapshot.list);
  return currentItems.length === snapshot.nodes.length && currentItems.every((item, index) => item === snapshot.nodes[index]) && getComboboxItemsSignature(currentItems) === snapshot.signature;
}
const tokenize = text => new Set(normalizeText(text).match(/[\p{L}\p{N}]+/gu) || []);
function rankCandidatesByTokens(candidates, query) {
  const queryTokens = [...tokenize(query)].filter(token => token.length > 1 && !INSTITUTION_STOP_WORDS.has(token));
  if (!queryTokens.length) return [];
  const indexedCandidates = candidates.map((candidate, index) => ({
    option: candidate,
    index,
    tokens: tokenize(candidate.text)
  }));
  const tokenWeights = new Map(queryTokens.map(token => [token, Math.log(1 + candidates.length / Math.max(1, indexedCandidates.filter(entry => entry.tokens.has(token)).length))]));
  return indexedCandidates.map(entry => ({
    ...entry,
    score: queryTokens.reduce((total, token) => total + (entry.tokens.has(token) ? tokenWeights.get(token) : 0), 0)
  })).filter(scoredEntry => scoredEntry.score > 0).sort((left, right) => right.score - left.score || left.index - right.index).map(scoredEntry => scoredEntry.option);
}
function getCatalogCandidates(snapshot, query) {
  const allCandidates = snapshot.nodes.map((node, index) => ({
    candidate_key: `sf-school-catalog-${index}`,
    value: node.id,
    text: getSuccessFactorsComboboxOptionText(node)
  }));
  if (query === undefined) return {
    status: "ready",
    candidates: allCandidates
  };
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) return {
    status: "pending",
    candidates: []
  };
  const exactMatches = allCandidates.filter(candidate => normalizeText(candidate.text) === normalizedQuery);
  const partialMatches = exactMatches.length ? exactMatches : allCandidates.filter(candidate => normalizeText(candidate.text).includes(normalizedQuery));
  const matches = partialMatches.length ? partialMatches : rankCandidatesByTokens(allCandidates, query);
  return {
    status: matches.length ? "ready" : "no-results",
    candidates: matches
  };
}
export async function captureSuccessFactorsInstitutionCatalog(input, query) {
  const binding = getCatalogInputBinding(input);
  if (!binding) return {
    status: "failed",
    candidates: []
  };
  const cachedSnapshot = catalogSnapshots.get(input);
  if (cachedSnapshot && isCatalogSnapshotCurrent(cachedSnapshot)) return getCatalogCandidates(cachedSnapshot, query);
  catalogSnapshots.delete(input);
  let lockedList = null;
  let lockedMenu = null;
  const initialList = getSuccessFactorsOwnedComboboxList(input);
  const initialMenu = initialList?.closest(".sf-combo-listselect");
  if (!(input.getAttribute("aria-expanded") === "true" && initialMenu && isElementVisible(initialMenu) || input.getAttribute("aria-expanded") === "true")) input.click();
  let previousSignature = "";
  let lastScrolledSignature = "";
  let stableSignatureCount = 0;
  let previousItems = [];
  let attemptsSinceGrowth = 0;
  const startedAt = Date.now();
  let lastGrowthAt = startedAt;
  for (let attempt = 0; attempt < 800 && attemptsSinceGrowth < 100 && (checkpoint(), !(Date.now() - startedAt >= 120000 || Date.now() - lastGrowthAt >= 15000)); attempt++) {
    attemptsSinceGrowth++;
    if (!isCatalogBindingCurrent(binding)) return {
      status: "failed",
      candidates: []
    };
    const list = getSuccessFactorsOwnedComboboxList(input);
    const menu = list?.closest(".sf-combo-listselect") || null;
    if (!list || !menu || !isElementVisible(menu)) {
      await delay(150);
      continue;
    }
    if (lockedList && (list !== lockedList || menu !== lockedMenu)) return {
      status: "failed",
      candidates: []
    };
    lockedList = list;
    lockedMenu = menu;
    const pageListboxes = Array.from(lockedMenu.querySelectorAll('ul[role="listbox"]')).filter(listbox => listbox.id === binding.linked);
    const items = getSuccessFactorsComboboxItems(lockedList);
    const itemIds = items.map(item => item.id);
    if (!items.every(item => item.isConnected && item.ownerDocument === binding.doc && !!item.id) || new Set(itemIds).size !== itemIds.length || previousItems.some((previousItem, index) => items[index] !== previousItem)) return {
      status: "failed",
      candidates: []
    };
    if (items.length > previousItems.length) {
      lastGrowthAt = Date.now();
      attemptsSinceGrowth = 0;
    }
    previousItems = items;
    const signature = getComboboxItemsSignature(items);
    stableSignatureCount = signature === previousSignature ? stableSignatureCount + 1 : 0;
    previousSignature = signature;
    const pageItemCounts = pageListboxes.map(listbox => listbox.querySelectorAll("li").length);
    const isLastPagePartial = pageItemCounts.length > 0 && pageItemCounts.at(-1) > 0 && pageItemCounts.at(-1) < 100 && pageItemCounts.slice(0, -1).every(itemCount => itemCount === 100);
    const isScrolledToBottom = lockedMenu.scrollTop + lockedMenu.clientHeight >= lockedMenu.scrollHeight - 2;
    const isBusy = lockedMenu.getAttribute("aria-busy") === "true" || !!lockedMenu.querySelector('[aria-busy="true"]');
    if (isLastPagePartial && isScrolledToBottom && !isBusy && stableSignatureCount >= 5) {
      const snapshot = {
        binding,
        list: lockedList,
        menu: lockedMenu,
        nodes: items,
        signature
      };
      catalogSnapshots.set(input, snapshot);
      return getCatalogCandidates(snapshot, query);
    }
    if (!(signature === lastScrolledSignature && isScrolledToBottom)) {
      lockedMenu.scrollTop = lockedMenu.scrollHeight;
      lockedMenu.dispatchEvent(new Event("scroll"));
      lastScrolledSignature = signature;
    }
    await delay(150);
  }
  return {
    status: "pending",
    candidates: []
  };
}
export async function commitSuccessFactorsInstitutionCatalogCandidate(input, candidate, query) {
  const snapshot = catalogSnapshots.get(input);
  if (!snapshot || !isCatalogSnapshotCurrent(snapshot) || !getCatalogCandidates(snapshot, query).candidates.some(entry => entry.value === candidate.value && entry.text === candidate.text)) return false;
  const matchingNodes = snapshot.nodes.filter(node => node.id === candidate.value && getSuccessFactorsComboboxOptionText(node) === candidate.text);
  if (matchingNodes.length !== 1 || snapshot.nodes.filter(node => normalizeText(getSuccessFactorsComboboxOptionText(node)) === normalizeText(candidate.text)).length !== 1) return false;
  const optionNode = matchingNodes[0];
  if (input.getAttribute("aria-expanded") !== "true" || !isElementVisible(snapshot.menu)) {
    if (input.getAttribute("aria-expanded") === "true") return false;
    input.click();
    await delay(250);
  }
  if (!isCatalogSnapshotCurrent(snapshot) || !isElementVisible(snapshot.menu) || (optionNode.scrollIntoView({
    block: "nearest",
    inline: "nearest"
  }), await delay(150), !isCatalogSnapshotCurrent(snapshot) || !isElementVisible(optionNode) || optionNode.getAttribute("aria-disabled") === "true" || optionNode.hasAttribute("disabled"))) return false;
  const optionLink = optionNode.querySelector("a");
  if (optionLink && (!isElementVisible(optionLink) || optionLink.getAttribute("aria-disabled") === "true" || optionLink.hasAttribute("disabled"))) return false;
  (optionLink || optionNode).click();
  input.blur();
  for (let attempt = 0; attempt < 8 && (checkpoint(), isCatalogBindingCurrent(snapshot.binding)); attempt++) {
    if (normalizeText(input.value) === normalizeText(candidate.text) && normalizeText(input.title) === normalizeText(candidate.text) && input.validity?.valid !== false && input.checkValidity() && !hasSuccessFactorsFieldValidationError(input)) return true;
    await delay(150);
  }
  return false;
}
