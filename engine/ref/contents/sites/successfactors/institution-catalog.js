var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsPagedInstitutionCatalogRule",
    () => isSuccessFactorsPagedInstitutionCatalogRule
  ),
  parcelHelpers.export(
    exports,
    "captureSuccessFactorsInstitutionCatalog",
    () => captureSuccessFactorsInstitutionCatalog
  ),
  parcelHelpers.export(
    exports,
    "commitSuccessFactorsInstitutionCatalogCandidate",
    () => commitSuccessFactorsInstitutionCatalogCandidate
  );
var _cancellation = require("~contents/methods/cancellation"),
  _delay = require("~utils/delay"),
  _fieldValidation = require("./field-validation"),
  _institutionRule = require("./institution-rule"),
  _selectOptions = require("./select-options");
let normalizeText = text => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase(),
  getLinkedListId = input => input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || "";
function hasJuicClickOnlyHandlers(input) {
  let handlerMatches = ["onclick", "onkeydown", "onkeyup"].map(attributeName => input.getAttribute(attributeName)
    ?.match(/^\s*juic\.fire\(\s*(["'])([^"']+)\1\s*,\s*(["'])_click\3\s*,\s*event\s*\)\s*;?\s*$/));
  return handlerMatches.every(Boolean)
    && handlerMatches.every(handlerMatch => handlerMatch[2] === handlerMatches[0][2])
    && input.id === `${handlerMatches[0][2]}_input`
    && !input.getAttribute("oninput")?.trim()
    && !input.getAttribute("onchange")?.trim()
}
function isSuccessFactorsPagedInstitutionCatalogRule(rule) {
  return ((0, _institutionRule.isSuccessFactorsLiteralSchoolNameRule)(rule)
      || /^post\s+secondary\s+education$/i.test(rule.label.trim()))
    && (0, _institutionRule.isSuccessFactorsInstitutionRule)(rule)
    && rule.$input?.tagName === "INPUT"
    && hasJuicClickOnlyHandlers(rule.$input)
}
function isElementVisible(element) {
  if (!element.isConnected || 0 === element.getClientRects().length) return false;
  for (let node = element; node; node = node.parentElement) {
    let style = node.ownerDocument.defaultView?.getComputedStyle(node);
    if (node.hasAttribute("hidden")
      || node.hasAttribute("inert")
      || "true" === node.getAttribute("aria-hidden")
      || style?.display === "none"
      || style?.visibility === "hidden"
      || style?.visibility === "collapse")
      return false
  }
  return true
}
function getCatalogInputBinding(input) {
  let doc = input.ownerDocument,
    picklistOwner = input.closest(".sfCascadingPicklist"),
    form = input.closest("form");
  if (!input.isConnected
    || "INPUT" !== input.tagName
    || "text" !== input.type
    || !input.id
    || !picklistOwner
    || !form
    || !picklistOwner.isConnected
    || !form.isConnected
    || picklistOwner.ownerDocument !== doc
    || form.ownerDocument !== doc
    || input.disabled
    || input.readOnly
    || input.matches(":disabled")
    || "combobox" !== input.getAttribute("role")
    || "true" === input.getAttribute("aria-disabled")
    || "true" === input.getAttribute("aria-readonly")
    || !getLinkedListId(input)
    || !hasJuicClickOnlyHandlers(input)
    || !isElementVisible(input)
    || doc.getElementById(input.id) !== input)
    return null;
  let elementsWithId = Array.from(doc.querySelectorAll("[id]"));
  if (1 !== elementsWithId.filter(element => element.id === input.id).length) return null;
  let ariaOwns = input.getAttribute("aria-owns"),
    ariaControls = input.getAttribute("aria-controls");
  return ariaOwns && ariaControls && ariaOwns !== ariaControls
    ? null
    : {
      input: input,
      doc: doc,
      href: doc.location.href,
      owner: picklistOwner,
      form: form,
      id: input.id,
      linked: getLinkedListId(input)
    }
}
function isCatalogBindingCurrent(binding) {
  let currentBinding = getCatalogInputBinding(binding.input);
  return !!currentBinding
    && currentBinding.doc === binding.doc
    && currentBinding.href === binding.href
    && currentBinding.owner === binding.owner
    && currentBinding.form === binding.form
    && currentBinding.id === binding.id
    && currentBinding.linked === binding.linked
}
let catalogSnapshots = new WeakMap,
  getComboboxItemsSignature = items => JSON.stringify(items.map(item => [item.id, (0, _selectOptions.getSuccessFactorsComboboxOptionText)(item)]));
function isCatalogSnapshotCurrent(snapshot) {
  if (!isCatalogBindingCurrent(snapshot.binding)
    || (0, _selectOptions.getSuccessFactorsOwnedComboboxList)(snapshot.binding.input) !== snapshot.list
    || snapshot.list.closest(".sf-combo-listselect") !== snapshot.menu
    || !snapshot.menu.isConnected)
    return false;
  let currentItems = (0, _selectOptions.getSuccessFactorsComboboxItems)(snapshot.list);
  return currentItems.length === snapshot.nodes.length
    && currentItems.every((item, index) => item === snapshot.nodes[index])
    && getComboboxItemsSignature(currentItems) === snapshot.signature
}
let INSTITUTION_STOP_WORDS = new Set([
    "the", "university", "universities", "college", "colleges", "school", "schools", "institute",
    "institution", "of", "at", "and", "for", "in", "a", "an"
  ]),
  tokenize = text => new Set(normalizeText(text).match(/[\p{L}\p{N}]+/gu) || []);
function rankCandidatesByTokens(candidates, query) {
  let queryTokens = [...tokenize(query)].filter(token => token.length > 1 && !INSTITUTION_STOP_WORDS.has(token));
  if (!queryTokens.length) return [];
  let indexedCandidates = candidates.map((candidate, index) => ({ option: candidate, index: index, tokens: tokenize(candidate.text) })),
    tokenWeights = new Map(queryTokens.map(token => [
      token,
      Math.log(1 + candidates.length / Math.max(1, indexedCandidates.filter(entry => entry.tokens.has(token)).length))
    ]));
  return indexedCandidates
    .map(entry => ({
      ...entry,
      score: queryTokens.reduce(
        (total, token) => total + (entry.tokens.has(token) ? tokenWeights.get(token) : 0),
        0
      )
    }))
    .filter(scoredEntry => scoredEntry.score > 0)
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .map(scoredEntry => scoredEntry.option)
}
function getCatalogCandidates(snapshot, query) {
  let allCandidates = snapshot.nodes.map((node, index) => ({
    candidate_key: `sf-school-catalog-${index}`,
    value: node.id,
    text: (0, _selectOptions.getSuccessFactorsComboboxOptionText)(node)
  }));
  if (undefined === query) return { status: "ready", candidates: allCandidates };
  let normalizedQuery = normalizeText(query);
  if (!normalizedQuery) return { status: "pending", candidates: [] };
  let exactMatches = allCandidates.filter(candidate => normalizeText(candidate.text) === normalizedQuery),
    partialMatches = exactMatches.length
      ? exactMatches
      : allCandidates.filter(candidate => normalizeText(candidate.text).includes(normalizedQuery)),
    matches = partialMatches.length ? partialMatches : rankCandidatesByTokens(allCandidates, query);
  return { status: matches.length ? "ready" : "no-results", candidates: matches }
}
async function captureSuccessFactorsInstitutionCatalog(input, query) {
  let binding = getCatalogInputBinding(input);
  if (!binding) return { status: "failed", candidates: [] };
  let cachedSnapshot = catalogSnapshots.get(input);
  if (cachedSnapshot && isCatalogSnapshotCurrent(cachedSnapshot)) return getCatalogCandidates(cachedSnapshot, query);
  catalogSnapshots.delete(input);
  let lockedList = null,
    lockedMenu = null,
    initialList = (0, _selectOptions.getSuccessFactorsOwnedComboboxList)(input),
    initialMenu = initialList?.closest(".sf-combo-listselect");
  "true" === input.getAttribute("aria-expanded") && initialMenu && isElementVisible(initialMenu)
    || "true" === input.getAttribute("aria-expanded")
    || input.click();
  let previousSignature = "",
    lastScrolledSignature = "",
    stableSignatureCount = 0,
    previousItems = [],
    attemptsSinceGrowth = 0,
    startedAt = Date.now(),
    lastGrowthAt = startedAt;
  for (let attempt = 0; attempt < 800
    && attemptsSinceGrowth < 100
    && ((0, _cancellation.checkpoint)(),
      !(Date.now() - startedAt >= 12e4 || Date.now() - lastGrowthAt >= 15e3)); attempt++) {
    if (attemptsSinceGrowth++, !isCatalogBindingCurrent(binding)) return { status: "failed", candidates: [] };
    let list = (0, _selectOptions.getSuccessFactorsOwnedComboboxList)(input),
      menu = list?.closest(".sf-combo-listselect") || null;
    if (!list || !menu || !isElementVisible(menu)) {
      await (0, _delay.delay)(150);
      continue
    }
    if (lockedList && (list !== lockedList || menu !== lockedMenu)) return { status: "failed", candidates: [] };
    lockedList = list, lockedMenu = menu;
    let pageListboxes = Array.from(lockedMenu.querySelectorAll('ul[role="listbox"]'))
        .filter(listbox => listbox.id === binding.linked),
      items = (0, _selectOptions.getSuccessFactorsComboboxItems)(lockedList),
      itemIds = items.map(item => item.id);
    if (!items.every(item => item.isConnected && item.ownerDocument === binding.doc && !!item.id)
      || new Set(itemIds).size !== itemIds.length
      || previousItems.some((previousItem, index) => items[index] !== previousItem))
      return { status: "failed", candidates: [] };
    items.length > previousItems.length && (lastGrowthAt = Date.now(), attemptsSinceGrowth = 0),
      previousItems = items;
    let signature = getComboboxItemsSignature(items);
    stableSignatureCount = signature === previousSignature ? stableSignatureCount + 1 : 0,
      previousSignature = signature;
    let pageItemCounts = pageListboxes.map(listbox => listbox.querySelectorAll("li").length),
      isLastPagePartial = pageItemCounts.length > 0
        && pageItemCounts.at(-1) > 0
        && 100 > pageItemCounts.at(-1)
        && pageItemCounts.slice(0, -1).every(itemCount => 100 === itemCount),
      isScrolledToBottom = lockedMenu.scrollTop + lockedMenu.clientHeight >= lockedMenu.scrollHeight - 2,
      isBusy = "true" === lockedMenu.getAttribute("aria-busy") || !!lockedMenu.querySelector('[aria-busy="true"]');
    if (isLastPagePartial && isScrolledToBottom && !isBusy && stableSignatureCount >= 5) {
      let snapshot = {
        binding: binding,
        list: lockedList,
        menu: lockedMenu,
        nodes: items,
        signature: signature
      };
      return catalogSnapshots.set(input, snapshot),
        getCatalogCandidates(snapshot, query)
    }
    signature === lastScrolledSignature && isScrolledToBottom
      || (lockedMenu.scrollTop = lockedMenu.scrollHeight,
        lockedMenu.dispatchEvent(new Event("scroll")),
        lastScrolledSignature = signature),
      await (0, _delay.delay)(150)
  }
  return { status: "pending", candidates: [] }
}
async function commitSuccessFactorsInstitutionCatalogCandidate(input, candidate, query) {
  let snapshot = catalogSnapshots.get(input);
  if (!snapshot
    || !isCatalogSnapshotCurrent(snapshot)
    || !getCatalogCandidates(snapshot, query).candidates.some(entry => entry.value === candidate.value && entry.text === candidate.text)) return false;
  let matchingNodes = snapshot.nodes.filter(node => node.id === candidate.value && (0, _selectOptions.getSuccessFactorsComboboxOptionText)(node) === candidate.text);
  if (1 !== matchingNodes.length
    || 1 !== snapshot.nodes.filter(node => normalizeText((0, _selectOptions.getSuccessFactorsComboboxOptionText)(node)) === normalizeText(candidate.text)).length)
    return false;
  let optionNode = matchingNodes[0];
  if ("true" !== input.getAttribute("aria-expanded") || !isElementVisible(snapshot.menu)) {
    if ("true" === input.getAttribute("aria-expanded")) return false;
    input.click(), await (0, _delay.delay)(250)
  }
  if (!isCatalogSnapshotCurrent(snapshot)
    || !isElementVisible(snapshot.menu)
    || (optionNode.scrollIntoView({ block: "nearest", inline: "nearest" }),
      await (0, _delay.delay)(150),
      !isCatalogSnapshotCurrent(snapshot)
        || !isElementVisible(optionNode)
        || "true" === optionNode.getAttribute("aria-disabled")
        || optionNode.hasAttribute("disabled")))
    return false;
  let optionLink = optionNode.querySelector("a");
  if (optionLink
    && (!isElementVisible(optionLink)
      || "true" === optionLink.getAttribute("aria-disabled")
      || optionLink.hasAttribute("disabled")))
    return false;
  (optionLink || optionNode).click(), input.blur();
  for (let attempt = 0; attempt < 8 && ((0, _cancellation.checkpoint)(),
    isCatalogBindingCurrent(snapshot.binding)); attempt++) {
    if (normalizeText(input.value) === normalizeText(candidate.text)
      && normalizeText(input.title) === normalizeText(candidate.text)
      && input.validity?.valid !== false
      && input.checkValidity()
      && !(0, _fieldValidation.hasSuccessFactorsFieldValidationError)(input))
      return true;
    await (0, _delay.delay)(150)
  }
  return false
}
