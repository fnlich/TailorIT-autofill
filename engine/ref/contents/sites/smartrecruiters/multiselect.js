var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readSmartRecruitersCommittedMultiSelect",
    () => readSmartRecruitersCommittedMultiSelect
  );
let MULTISELECT_TAG_NAME = "spl-multiselect-autocomplete",
  MULTISELECT_TRIGGER_SELECTOR = 'div[class*="c-spl-multiselect-autocomplete-trigger"]',
  SELECTED_TAG_SELECTOR = 'spl-tag, spl-chip, [class*="tag"], [class*="chip"], [class*="pill"], [class*="selected-value"], [class*="selected-option"]';
function readSmartRecruitersCommittedMultiSelect(input) {
  let trigger = input?.closest(MULTISELECT_TRIGGER_SELECTOR),
    shadowHost = input?.getRootNode?.()?.host,
    multiselectHost = shadowHost?.localName === MULTISELECT_TAG_NAME ? shadowHost : input?.closest(MULTISELECT_TAG_NAME),
    searchRoots = [trigger, trigger?.shadowRoot, multiselectHost, multiselectHost?.shadowRoot],
    queryAllRoots = selector => searchRoots.flatMap(root => Array.from(root?.querySelectorAll(selector) ?? [])),
    tagsLists = [...new Set(queryAllRoots("spl-tags-list"))],
    tagElements = tagsLists.length
      ? tagsLists.flatMap(tagsList => Array.from(tagsList.shadowRoot?.querySelectorAll("spl-tag") ?? []))
      : queryAllRoots(SELECTED_TAG_SELECTOR).filter(candidate => !candidate.closest?.("spl-select-option"));
  return [
    ...new Set(tagElements.map(tag => (tag.getAttribute?.("label") || tag.textContent || "")
        .replace(/\s+/g, " ")
        .replace(
          /\s*\u00d7\s*$/,
          ""
        )
        .trim())
      .filter(Boolean))
  ]
}
