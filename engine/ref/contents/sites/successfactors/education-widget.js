var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsPagedInstitutionCatalogRule",
    () => _institutionCatalog.isSuccessFactorsPagedInstitutionCatalogRule
  ),
  parcelHelpers.export(
    exports,
    "refreshSuccessFactorsEducationRule",
    () => refreshSuccessFactorsEducationRule
  ),
  parcelHelpers.export(
    exports,
    "captureSuccessFactorsInstitutionCandidates",
    () => captureSuccessFactorsInstitutionCandidates
  ),
  parcelHelpers.export(
    exports,
    "hasSuccessFactorsCommittedChoice",
    () => hasSuccessFactorsCommittedChoice
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsExistingNotListedInstitution",
    () => getSuccessFactorsExistingNotListedInstitution
  ),
  parcelHelpers.export(
    exports,
    "commitSuccessFactorsInstitutionCandidate",
    () => commitSuccessFactorsInstitutionCandidate
  );
var _cancellation = require("~contents/methods/cancellation"),
  _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _operations = require("./operations"),
  _institutionCatalog = require("./institution-catalog"),
  _institutionRule = require("./institution-rule"),
  _selectOptions = require("./select-options");
let normalizeText = text => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase(),
  isEditableInput = input => input.isConnected
    && !input.disabled
    && !input.readOnly
    && !input.matches(":disabled")
    && "true" !== input.getAttribute("aria-disabled")
    && "true" !== input.getAttribute("aria-readonly")
    && input.getClientRects().length > 0,
  getListboxId = input => input.getAttribute("aria-owns") || input.getAttribute("aria-controls"),
  getEnabledComboboxItems = input => (0, _selectOptions.getSuccessFactorsComboboxItems)(input.ownerDocument.getElementById(getListboxId(input) || ""))
    .filter(item => "true" !== item.getAttribute("aria-disabled") && !item.hasAttribute("disabled"));
async function captureComboboxCandidates(input, query) {
  if (!isEditableInput(input) || "combobox" !== input.getAttribute("role") || !getListboxId(input))
    return { status: "failed", candidates: [] };
  let picklist = input.closest(".sfCascadingPicklist"),
    form = input.closest("form");
  if (!picklist || !form) return { status: "failed", candidates: [] };
  let lastSignature = "",
    stableCount = 0,
    hasListMutated = undefined === query,
    autocompleteStatus = input.ownerDocument.getElementById(input.id.replace(/_input$/, "_autocompleteStatus")),
    observer = new MutationObserver(mutations => {
      mutations.some(mutation => {
          let targetElement = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement;
          return !!targetElement
            && (targetElement.closest(`[id="${getListboxId(input)}"]`)
              || targetElement === autocompleteStatus
              || autocompleteStatus?.contains(targetElement)
              || [...Array.from(mutation.addedNodes), ...Array.from(mutation.removedNodes)].some(node => node instanceof Element
                && (node.id === getListboxId(input) || !!node.querySelector(`[id="${getListboxId(input)}"]`))))
        })
        && (hasListMutated = true)
    });
  try {
    input.click(),
      observer.observe(
        input.ownerDocument.body,
        { subtree: true, childList: true, characterData: true }
      ),
      undefined !== query && (0, _operations.simulateTyping)(input, query);
    for (let attempt = 0; attempt < 24; attempt++) {
      if ((0, _cancellation.checkpoint)(),
        await (0, _delay.delay)(250),
        !isEditableInput(input) || input.closest(".sfCascadingPicklist") !== picklist || input.closest("form") !== form)
        return { status: "failed", candidates: [] };
      let items = getEnabledComboboxItems(input),
        signature = JSON.stringify(items.map(item => ({
          id: item.id,
          text: (0, _selectOptions.getSuccessFactorsComboboxOptionText)(item)
        })));
      stableCount = signature === lastSignature ? stableCount + 1 : 0,
        lastSignature = signature;
      let isQueryApplied = undefined === query || input.value === query;
      if (hasListMutated && isQueryApplied && items.length > 0 && stableCount >= 2) {
        let candidates = items
          .filter(item => undefined === query
            || !/^(?:other|0ther)\b|not found/i.test((0, _selectOptions.getSuccessFactorsComboboxOptionText)(item)))
          .slice(
            0,
            undefined === query ? items.length : 25
          )
          .map((item, index) => ({
            candidate_key: `sf-school-${index}`,
            value: item.id || (0, _selectOptions.getSuccessFactorsComboboxOptionText)(item),
            text: (0, _selectOptions.getSuccessFactorsComboboxOptionText)(item)
          }));
        return { status: candidates.length ? "ready" : "no-results", candidates: candidates }
      }
      let statusText = autocompleteStatus?.textContent || "";
      if (hasListMutated
        && isQueryApplied
        && 0 === items.length
        && stableCount >= 2
        && /no results|zero results|0 results/i.test(statusText))
        return { status: "no-results", candidates: [] }
    }
    return { status: "pending", candidates: [] }
  } finally {
    observer.disconnect()
  }
}
async function refreshSuccessFactorsEducationRule(rule) {
  let input = rule.$input;
  if (!input || !input.isConnected) return null;
  if ("INPUT" !== input.tagName || !input.closest(".sfCascadingPicklist") || !getListboxId(input)) return rule;
  for (let attempt = 0; attempt < 12 && (input.disabled || "combobox" !== input.getAttribute("role")); attempt++)
    (0, _cancellation.checkpoint)(), await (0, _delay.delay)(200);
  if (!isEditableInput(input) || "combobox" !== input.getAttribute("role")) return null;
  if ((0, _institutionRule.isSuccessFactorsInstitutionRule)(rule))
    return (0, _institutionRule.prepareSuccessFactorsInstitutionRule)({ ...rule, type: _enums.FIELD_TYPE.SELECT });
  let capture = await captureComboboxCandidates(input);
  if ("ready" !== capture.status) return null;
  let options = capture.candidates.map(candidate => candidate.text);
  input.blur();
  let selectRule = { ...rule, type: _enums.FIELD_TYPE.SELECT, options: options };
  return (0, _institutionRule.isSuccessFactorsInstitutionRule)(selectRule)
    ? (0, _institutionRule.prepareSuccessFactorsInstitutionRule)(selectRule)
    : selectRule
}
let normalizeDashes = text => text.replace(/[\u2010-\u2015\u2212\uff0d]/g, "-");  // \uff0d = full-width -
async function captureSuccessFactorsInstitutionCandidates(input, query, options) {
  return options?.pagedCatalog
    ? (0,
      _institutionCatalog.captureSuccessFactorsInstitutionCatalog)(
      input,
      undefined === query ? undefined : normalizeDashes(query)
    )
    : captureComboboxCandidates(input, undefined === query ? undefined : normalizeDashes(query))
}
function hasSuccessFactorsCommittedChoice(input, expectedText) {
  return isEditableInput(input)
    && "true" !== input.getAttribute("aria-invalid")
    && input.checkValidity()
    && !!expectedText.trim()
    && normalizeText(input.value) === normalizeText(expectedText)
    && normalizeText(input.title) === normalizeText(expectedText)
}
async function getSuccessFactorsExistingNotListedInstitution(input) {
  let currentValue = input.value;
  if (!/^(?:other|0ther)\s*\(\s*not\s+found\s*\)$/i.test(currentValue.trim())
    || !hasSuccessFactorsCommittedChoice(input, currentValue)) return null;
  let picklist = input.closest(".sfCascadingPicklist"),
    listboxId = getListboxId(input);
  try {
    let capture = await captureComboboxCandidates(input);
    if ("ready" !== capture.status || 1 !== capture.candidates.length) return null;
    await (0, _delay.delay)(750), (0, _cancellation.checkpoint)();
    let items = getEnabledComboboxItems(input),
      candidate = capture.candidates[0];
    if (input.closest(".sfCascadingPicklist") !== picklist
      || getListboxId(input) !== listboxId
      || !hasSuccessFactorsCommittedChoice(input, currentValue)
      || 1 !== items.length
      || (0, _selectOptions.getSuccessFactorsComboboxOptionText)(items[0]) !== candidate.text
      || normalizeText(candidate.text) !== normalizeText(currentValue))
      return null;
    return candidate
  } finally {
    input.isConnected && input.blur()
  }
}
async function commitSuccessFactorsInstitutionCandidate(input, candidate, query, options) {
  if (options?.pagedCatalog) return (0,
    _institutionCatalog.commitSuccessFactorsInstitutionCatalogCandidate)(
    input,
    candidate,
    normalizeDashes(query)
  );
  let capture = await captureSuccessFactorsInstitutionCandidates(input, query);
  if ("ready" !== capture.status) return false;
  let matchingItems = getEnabledComboboxItems(input)
    .filter(item => (0, _selectOptions.getSuccessFactorsComboboxOptionText)(item) === candidate.text
      && (item.id || (0, _selectOptions.getSuccessFactorsComboboxOptionText)(item)) === candidate.value);
  return 1 === matchingItems.length
    && ((matchingItems[0].querySelector("a") || matchingItems[0]).click(),
      input.blur(),
      await (0, _delay.delay)(750),
      hasSuccessFactorsCommittedChoice(input, candidate.text))
}
