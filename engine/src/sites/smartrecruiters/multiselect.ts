import { MULTISELECT_TAG_NAME, MULTISELECT_TRIGGER_SELECTOR, SELECTED_TAG_SELECTOR } from "../../constants/sites/smartrecruiters";
export function readSmartRecruitersCommittedMultiSelect(input) {
  const trigger = input?.closest(MULTISELECT_TRIGGER_SELECTOR);
  const shadowHost = input?.getRootNode?.()?.host;
  const multiselectHost = shadowHost?.localName === MULTISELECT_TAG_NAME ? shadowHost : input?.closest(MULTISELECT_TAG_NAME);
  const searchRoots = [trigger, trigger?.shadowRoot, multiselectHost, multiselectHost?.shadowRoot];
  const queryAllRoots = selector => searchRoots.flatMap(root => Array.from(root?.querySelectorAll(selector) ?? []));
  const tagsLists = [...new Set(queryAllRoots("spl-tags-list"))];
  const tagElements = tagsLists.length ? tagsLists.flatMap(tagsList => Array.from(tagsList.shadowRoot?.querySelectorAll("spl-tag") ?? [])) : queryAllRoots(SELECTED_TAG_SELECTOR).filter(candidate => !candidate.closest?.("spl-select-option"));
  return [...new Set(tagElements.map(tag => (tag.getAttribute?.("label") || tag.textContent || "").replace(/\s+/g, " ").replace(/\s*\u00d7\s*$/, "").trim()).filter(Boolean))];
}
