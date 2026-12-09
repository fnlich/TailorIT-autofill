import { getIcimsParagraphCheckboxGroup } from "./paragraph-checkbox";
import { scopeIcimsReferenceLabel } from "./reference-fields";
import { excludeIcimsSsnRules } from "./ssn";
import { scopeIcimsPortalLocationLabel } from "./portal-location";
import { isEmpty } from "lodash-es";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getXpathContainsText, getOrderedNodes, getFirstOrderedNode } from "../../core/xpath";
import { getEducationTraceForRow, EDUCATION_TRACE_KEY } from "../education-item-trace";
import { isIcimsPacketSemanticTitle, resolveIcimsPacketLabel, normalizeLegacySectionLabel, ICIMS_PACKET_VETERAN_LABEL } from "./answer";
import { excludeIcimsCreateLoginCredentialRules } from "./create-login";
import { applyIcimsUSStateCandidates } from "./state-candidates";
import { ICIMS_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE, ICIMS_EDUCATION_TRACE_ATTRIBUTES, ICIMS_EDUCATION_SNAPSHOT_INDEX_KEY } from "./snapshot-alignment";
import { normalizeIcimsWhitespace, isVisibleIcimsElement, buildIcimsRepeatableSectionOptions, getIcimsDateControls, isIcimsTextLikeInputType, normalizeIcimsAddressTypeLabel, extractIcimsSelectOptions, normalizeIcimsRuleLabel, buildIcimsSectionOptionSummary, isIcimsPlaceholderSelectOptionText, getMonthNumber, padDatePart } from "./utils";
import { ICIMS_PAGE_TYPE, PAGE_TYPE_SELECTORS, EMPLOYMENT_CONTAINER_XPATH, SECTION_SNAPSHOT_XPATH, LEGACY_SECTION_SNAPSHOT_XPATH, GROUP_LOOP_NAME_ALIASES, PACKET_FORM_SELECTOR, DEPENDENT_GROUP_TABLE_SELECTOR, LEGACY_EDUCATION_SECTION_XPATH, NON_CONTENT_TAGS, REQUIRED_ASTERISK_PATTERN, VETERAN_FIELD_NAMES } from "../../constants/sites/icims";
import { UPPERCASE_ALPHABET, LOWERCASE_ALPHABET } from "../../constants/sites/shared";
export { ICIMS_PAGE_TYPE as IcimsPageType };
export function detectIcimsPageType() {
  for (const [pageType, selector] of PAGE_TYPE_SELECTORS) if (document.querySelector(selector)) return pageType;
  return null;
}
const PAGE_TYPE_RULE_EXTRACTORS = {
  [ICIMS_PAGE_TYPE.EMAIL_ENTRY]: getEmailEntryRules,
  [ICIMS_PAGE_TYPE.PACKET]: getPacketPageRules,
  [ICIMS_PAGE_TYPE.PROFILE]: getProfilePageRules,
  [ICIMS_PAGE_TYPE.QUESTION]: getQuestionPageRules,
  [ICIMS_PAGE_TYPE.LEGACY]: getLegacyPageRules
};
const EDUCATION_ADD_MORE_PREDICATE = `@role="button" and ${getXpathContainsText("add more")} and ${getXpathContainsText("education")}`;
export const EDUCATION_CONTAINER_XPATH = `//div[@role="group" and child::h2[
  contains(
    translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
    'education'
  )
  and not(
    contains(
      translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
      'skills'
    )
  )
]] | //a[${EDUCATION_ADD_MORE_PREDICATE}]/ancestor::div[contains(@class, 'iCIMS_CollectionContainer')][1]/parent::*`;
export { EMPLOYMENT_CONTAINER_XPATH };
export { SECTION_SNAPSHOT_XPATH };
export { LEGACY_SECTION_SNAPSHOT_XPATH };
function buildGroupLoopNameCondition(expression, aliasKey) {
  const normalizedExpression = `translate(normalize-space(${expression}), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ_- ', 'abcdefghijklmnopqrstuvwxyz')`;
  return GROUP_LOOP_NAME_ALIASES[aliasKey].map(alias => `${normalizedExpression}='${alias.replace(/[_ -]/g, "")}'`).join(" or ");
}
const EDUCATION_GROUP_LOOP_CONDITION = buildGroupLoopNameCondition("@data-group-loop", "Education");
const WORK_EXPERIENCE_GROUP_LOOP_CONDITION = buildGroupLoopNameCondition("@data-group-loop", "WorkExperience");
export const EDUCATION_ADD_BUTTON_XPATH = `.//a[${EDUCATION_ADD_MORE_PREDICATE}] | .//input[@type='submit' and (${EDUCATION_GROUP_LOOP_CONDITION}) and contains(@class, 'group-loop-add')]`;
export const EMPLOYMENT_ADD_BUTTON_XPATH = `.//a[@role="button" and contains(text(), "Add More")] | .//input[@type='submit' and (${WORK_EXPERIENCE_GROUP_LOOP_CONDITION}) and contains(@class, 'group-loop-add')]`;
export const EDUCATION_REMOVE_BUTTON_XPATH = `.//div[contains(@class, 'RemoveButton')]//a[@role='button'] | .//input[@type='submit' and (${EDUCATION_GROUP_LOOP_CONDITION}) and contains(@class, 'group-loop-remove')]`;
export const EMPLOYMENT_REMOVE_BUTTON_XPATH = `.//div[contains(@class, 'RemoveButton')]//a[@role='button'] | .//input[@type='submit' and (${WORK_EXPERIENCE_GROUP_LOOP_CONDITION}) and contains(@class, 'group-loop-remove')]`;
const LEGACY_EMPLOYMENT_SECTION_XPATH = `//table[
  contains(@class, 'iCIMS_groupLoopTable')
  and (
    contains(translate(@id, '${UPPERCASE_ALPHABET}', '${LOWERCASE_ALPHABET}'), 'workexperience')
    or contains(translate(@id, '${UPPERCASE_ALPHABET}', '${LOWERCASE_ALPHABET}'), 'employment')
    or contains(translate(@id, '${UPPERCASE_ALPHABET}', '${LOWERCASE_ALPHABET}'), 'workhistory')
    or translate(@id, '${UPPERCASE_ALPHABET}', '${LOWERCASE_ALPHABET}') = 'tablecontainer_employer'
    or starts-with(translate(@id, '${UPPERCASE_ALPHABET}', '${LOWERCASE_ALPHABET}'), 'tablecontainer_employer_')
  )
] | //div[
  contains(@class, 'icims_group_loop')
  and (
    ${buildGroupLoopNameCondition("@data-group-loop-name", "WorkExperience")}
  )
]`;
export const normalizeWhitespace = normalizeIcimsWhitespace;
function hasInlineHiddenStyle(element) {
  const inlineStyle = element.getAttribute("style") ?? "";
  if (/display\s*:\s*none/i.test(inlineStyle) || /visibility\s*:\s*hidden/i.test(inlineStyle)) return true;
  const style = element.style;
  return style?.display === "none" || style?.visibility === "hidden";
}
function isHiddenElement(element) {
  const tagName = element.tagName?.toUpperCase();
  if (tagName && NON_CONTENT_TAGS.has(tagName)) return true;
  const hasHiddenAttribute = typeof element.hasAttribute === "function" && element.hasAttribute("hidden");
  return hasHiddenAttribute || element.getAttribute("aria-hidden") === "true" || element.classList.contains("iCIMS_NoDisplay") || hasInlineHiddenStyle(element);
}
function removeHiddenElements(root) {
  Array.from(root.querySelectorAll("*")).forEach(element => {
    if (element instanceof HTMLElement && isHiddenElement(element)) element.remove();
  });
}
function getVisibleText(node, excludeSelector = "") {
  if (!node) return "";
  if (typeof node.cloneNode !== "function") return normalizeWhitespace(node.textContent);
  const clone = node.cloneNode(true);
  removeHiddenElements(clone);
  if (excludeSelector) clone.querySelectorAll(excludeSelector).forEach(excludedElement => {
    excludedElement.remove();
  });
  return normalizeWhitespace(clone.textContent);
}
function getNodeVisibleText(node) {
  if (!node) return "";
  if (node.nodeType === Node.TEXT_NODE) return normalizeWhitespace(node.textContent);
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const element = node;
  return isHiddenElement(element) ? "" : getVisibleText(element);
}
function isEducationSectionTitle(title) {
  const normalizedTitle = normalizeWhitespace(title).toLowerCase();
  return !!normalizedTitle && /^(?:(?:your|previous|prior)\s+)?education(?:al)?\b/.test(normalizedTitle) && !normalizedTitle.includes("skills");
}
function isEmploymentSectionTitle(title) {
  const normalizedTitle = normalizeWhitespace(title).toLowerCase();
  return !(!normalizedTitle || normalizedTitle.includes("preference") || /additional\s+information/.test(normalizedTitle)) && /(professional|work|employment)?\s*(experience|history)/i.test(normalizedTitle);
}
const EDUCATION_SECTION_CONFIG = {
  key: "education",
  label: "Education",
  fieldType: FIELD_TYPE.EDUCATION,
  containerXpath: EDUCATION_CONTAINER_XPATH,
  legacySectionXpath: LEGACY_EDUCATION_SECTION_XPATH,
  legacyGroupLoopName: "Education",
  addButtonXpath: EDUCATION_ADD_BUTTON_XPATH,
  removeButtonXpath: EDUCATION_REMOVE_BUTTON_XPATH,
  matchesTitle: isEducationSectionTitle
};
const EMPLOYMENT_SECTION_CONFIG = {
  key: "employment",
  label: "Employment",
  fieldType: FIELD_TYPE.EMPLOYMENT,
  containerXpath: EMPLOYMENT_CONTAINER_XPATH,
  legacySectionXpath: LEGACY_EMPLOYMENT_SECTION_XPATH,
  legacyGroupLoopName: "WorkExperience",
  addButtonXpath: EMPLOYMENT_ADD_BUTTON_XPATH,
  removeButtonXpath: EMPLOYMENT_REMOVE_BUTTON_XPATH,
  matchesTitle: isEmploymentSectionTitle
};
const isVisibleElement = isVisibleIcimsElement;
function getPacketForm() {
  const form = document.querySelector(PACKET_FORM_SELECTOR);
  if (!form) return null;
  const templateInput = form.querySelector('input[name="form"][value*="template"]');
  const packetFlagInput = form.querySelector('input[name="isPacket"][value="1"]');
  const hasPacketFields = form.querySelector('input[name="form"]') && form.querySelector('[id^="icims_f_"]');
  return templateInput || packetFlagInput || hasPacketFields ? form : null;
}
function getPacketFormName(form) {
  const formInput = form.querySelector('input[name="form"]');
  const selectedInput = form.querySelector('input[name="selected"]');
  return normalizeWhitespace(formInput?.value || selectedInput?.value).toLowerCase();
}
function humanizeFieldName(fieldName) {
  const words = normalizeWhitespace(fieldName).replace(/^icims_f_/i, "").replace(/[_-]+/g, " ");
  return words ? words.replace(/\b\w/g, firstLetter => firstLetter.toUpperCase()) : "";
}
function getPacketFormTitle(form) {
  const headings = Array.from(form.querySelectorAll('p[align="center"] strong')).map(heading => normalizeWhitespace(heading.textContent)).filter(Boolean);
  const semanticTitle = headings.find(headingText => isIcimsPacketSemanticTitle(headingText));
  return semanticTitle || headings.at(-1) || "";
}
function resolvePacketLabel(formName, formTitle, groupName = "") {
  return resolveIcimsPacketLabel(formName, formTitle, groupName) || formTitle || humanizeFieldName(groupName);
}
function getCellColumnRange(row, targetCell) {
  let columnIndex = 0;
  for (const cell of Array.from(row.cells)) {
    const span = cell.colSpan || 1;
    const start = columnIndex;
    const end = columnIndex + span - 1;
    if (cell === targetCell) return {
      start,
      end
    };
    columnIndex = end + 1;
  }
  return null;
}
function getCellAtColumn(row, columnIndex) {
  let currentColumn = 0;
  for (const cell of Array.from(row.cells)) {
    const span = cell.colSpan || 1;
    const start = currentColumn;
    const end = currentColumn + span - 1;
    if (columnIndex >= start && columnIndex <= end) return cell;
    currentColumn = end + 1;
  }
  return null;
}
function getColumnHeaderLabel(element) {
  const cell = element.closest("td, th");
  const row = cell?.parentElement;
  if (!cell || !row) return "";
  const columnRange = getCellColumnRange(row, cell);
  if (!columnRange) return "";
  let previousRow = row.previousElementSibling;
  while (previousRow) {
    const headerCell = getCellAtColumn(previousRow, columnRange.start);
    const headerText = getVisibleText(headerCell);
    if (headerText) return headerText;
    previousRow = previousRow.previousElementSibling;
  }
  return "";
}
function getCellPromptText(element) {
  const cell = element.closest("td, th");
  return cell ? getVisibleText(cell, "input, select, textarea, button, .iCIMS_Forms_DateOnlyField, table.iCIMS_dependentGroupTable").replace(/[:\uff1a]\s*$/,
  // \uff1a = full-width :
  "") : "";
}
export function getSectionSnapshots(container) {
  if (!container) return [];
  const snapshots = getOrderedNodes(SECTION_SNAPSHOT_XPATH, container);
  return snapshots.length > 0 ? snapshots : getOrderedNodes(LEGACY_SECTION_SNAPSHOT_XPATH, container);
}
function filterSnapshotsWithRules(snapshots) {
  return snapshots.filter(snapshot => extractSectionRules(snapshot).length > 0);
}
function getInnermostRuleSnapshots(snapshots) {
  const snapshotsWithRules = filterSnapshotsWithRules(snapshots);
  return snapshotsWithRules.length === 0 ? snapshots : snapshotsWithRules.filter(snapshot => !snapshotsWithRules.some(otherSnapshot => otherSnapshot !== snapshot && snapshot.contains(otherSnapshot)));
}
function getCollectionName(container) {
  const collectionElement = container.querySelector("[data-collection]");
  const collectionName = collectionElement?.dataset.collection?.trim();
  if (collectionName) return collectionName;
  const className = String(container.className || "");
  const classMatch = className.match(/\b([A-Za-z0-9]+)-\d+-Container\b/);
  return classMatch?.[1] ?? "";
}
function getEducationCollectionName() {
  const addMoreButton = getFirstOrderedNode(`//a[${EDUCATION_ADD_MORE_PREDICATE}]`, document) as HTMLAnchorElement;
  const collectionContainer = addMoreButton?.closest(".iCIMS_CollectionContainer");
  return collectionContainer ? getCollectionName(collectionContainer) : "";
}
function getCollectionSnapshots(collectionName) {
  if (!collectionName) return [];
  const containers = Array.from(document.querySelectorAll(".iCIMS_CollectionContainer"));
  return containers.filter(container => getCollectionName(container) === collectionName).flatMap(matchingContainer => getSectionSnapshots(matchingContainer));
}
function getDocumentNodesByXpath(xpath) {
  return getOrderedNodes(xpath, document);
}
function isExcludedCollectionTitle(title) {
  const normalizedTitle = normalizeWhitespace(title).toLowerCase();
  return !!normalizedTitle && (/^volunteer work\b/.test(normalizedTitle) || /\bvolunteer experience\b/.test(normalizedTitle) || /^licen[cs]es?\/certifications?\b/.test(normalizedTitle) || /^shipping address\b/.test(normalizedTitle));
}
function isExcludedCollectionGroup(element) {
  return !!(element instanceof HTMLElement && element.matches("fieldset.iCIMS_CollectionGroup")) && isExcludedCollectionTitle(element.querySelector("legend")?.textContent);
}
function isInExcludedCollectionGroup(element) {
  return isExcludedCollectionGroup(element.closest("fieldset.iCIMS_CollectionGroup"));
}
function isRepeatableCollectionGroup(element, sectionConfig?) {
  if (!(element instanceof HTMLElement) || !element.matches("fieldset.iCIMS_CollectionGroup")) return false;
  const sectionConfigs = sectionConfig ? [sectionConfig] : [EDUCATION_SECTION_CONFIG, EMPLOYMENT_SECTION_CONFIG];
  return sectionConfigs.some(config => config.matchesTitle(element.querySelector("legend")?.textContent)) || sectionConfigs.some(candidateConfig => candidateConfig.matchesTitle(getCollectionName(element)));
}
function getRepeatableCollectionGroups(sectionConfig) {
  return Array.from(document.querySelectorAll("fieldset.iCIMS_CollectionGroup")).filter(fieldset => !isExcludedCollectionGroup(fieldset) && isRepeatableCollectionGroup(fieldset, sectionConfig));
}
function isInRepeatableCollectionGroup(element) {
  return isRepeatableCollectionGroup(element.closest("fieldset.iCIMS_CollectionGroup"));
}
function isInRepeatableGroupLoop(element) {
  const groupLoop = element.closest(".icims_group_loop[data-group-loop-name]");
  if (!groupLoop) return false;
  const groupLoopName = groupLoop.getAttribute("data-group-loop-name");
  return [EDUCATION_SECTION_CONFIG, EMPLOYMENT_SECTION_CONFIG].some(config => matchesGroupLoopName(groupLoopName, config.legacyGroupLoopName));
}
function isInRepeatableSection(element) {
  return isInRepeatableCollectionGroup(element) || isInRepeatableGroupLoopTable(element) || isInRepeatableGroupLoop(element);
}
function isGroupLoopButton(element, groupLoopName?) {
  if (!(element instanceof HTMLInputElement)) return false;
  const inputType = (element.getAttribute("type") || element.type || "").toLowerCase().trim();
  return inputType === "submit" && (!groupLoopName || !!matchesGroupLoopName(element.getAttribute("data-group-loop"), groupLoopName)) && (element.classList.contains("group-loop-add") || element.classList.contains("group-loop-remove"));
}
function matchesGroupLoopName(value, aliasKey) {
  const normalizedValue = normalizeWhitespace(value).toLowerCase().replace(/[_ -]/g, "");
  return GROUP_LOOP_NAME_ALIASES[aliasKey].some(alias => alias.replace(/[_ -]/g, "") === normalizedValue);
}
function findGroupLoopButton(groupLoopName) {
  const form = document.querySelector(PACKET_FORM_SELECTOR);
  const root = form ?? document;
  const buttons = Array.from(root.querySelectorAll('input[type="submit"][data-group-loop]'));
  return buttons.find(button => isGroupLoopButton(button, groupLoopName)) ?? null;
}
function getGroupLoopButtonContainer(groupLoopName) {
  const button = findGroupLoopButton(groupLoopName);
  return button ? button.closest(PACKET_FORM_SELECTOR) ?? button.parentElement : null;
}
function containsGroupLoopButton(element) {
  return Array.from(element.querySelectorAll('input[type="submit"][data-group-loop]')).some(button => isGroupLoopButton(button));
}
function isFillableControl(element) {
  if (element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) return true;
  if (!(element instanceof HTMLInputElement)) return false;
  const inputType = (element.getAttribute("type") || element.type || "text").toLowerCase().trim();
  return !["hidden", "submit", "button", "file"].includes(inputType);
}
function hasVisibleFillableControl(element) {
  return Array.from(element.querySelectorAll("input, select, textarea")).some(control => control instanceof HTMLElement && isFillableControl(control) && isVisibleElement(control));
}
function isGroupLoopEntryCandidate(element) {
  const tagName = element.tagName.toLowerCase();
  return !(tagName !== "table" && !element.classList.contains("icims_group_loop") || element.classList.contains("iCIMS_MainTable") || containsGroupLoopButton(element)) && hasVisibleFillableControl(element);
}
function getGroupLoopElements(groupLoopName) {
  return Array.from(document.querySelectorAll(".icims_group_loop[data-group-loop-name]")).filter(groupLoop => groupLoop instanceof HTMLElement && matchesGroupLoopName(groupLoop.getAttribute("data-group-loop-name"), groupLoopName));
}
function getGroupLoopEntriesBeforeButton(groupLoopName) {
  const button = findGroupLoopButton(groupLoopName);
  const buttonTable = button?.closest("table");
  const anchor = buttonTable ?? button?.parentElement ?? null;
  if (!anchor) return [];
  const entries = [];
  let sibling = anchor.previousElementSibling;
  while (sibling && !containsGroupLoopButton(sibling)) {
    if (isGroupLoopEntryCandidate(sibling)) entries.unshift(sibling);else if (entries.length > 0) break;
    sibling = sibling.previousElementSibling;
  }
  return entries;
}
function getGroupLoopSnapshots(groupLoopName) {
  const groupLoops = getGroupLoopElements(groupLoopName);
  const snapshotsWithRules = filterSnapshotsWithRules(groupLoops);
  return snapshotsWithRules.length > 0 ? snapshotsWithRules : getGroupLoopEntriesBeforeButton(groupLoopName);
}
function findSectionContainer(containerXpath, legacySectionXpath, addButtonXpath, groupLoopName) {
  const container = getFirstOrderedNode(containerXpath);
  if (container) return container;
  const legacySection = getFirstOrderedNode(legacySectionXpath, document);
  if (!legacySection) return getGroupLoopButtonContainer(groupLoopName);
  let ancestor = legacySection.parentElement;
  while (ancestor) {
    if (getFirstOrderedNode(addButtonXpath, ancestor)) return ancestor;
    ancestor = ancestor.parentElement;
  }
  return legacySection.parentElement ?? null;
}
function getSectionContainer(config) {
  return findSectionContainer(config.containerXpath, config.legacySectionXpath, config.addButtonXpath, config.legacyGroupLoopName);
}
function getRepeatableSectionSnapshots(config) {
  if (config.key === "education") {
    const collectionSnapshots = getCollectionSnapshots(getEducationCollectionName());
    if (collectionSnapshots.length > 0) return getInnermostRuleSnapshots(collectionSnapshots);
  }
  const container = getFirstOrderedNode(config.containerXpath);
  if (container) return getInnermostRuleSnapshots(getSectionSnapshots(container));
  const legacySnapshots = getDocumentNodesByXpath(config.legacySectionXpath);
  if (legacySnapshots.length > 0) return getInnermostRuleSnapshots(legacySnapshots);
  const groupLoopSnapshots = getInnermostRuleSnapshots(getGroupLoopSnapshots(config.legacyGroupLoopName));
  if (groupLoopSnapshots.length > 0) return groupLoopSnapshots;
  const collectionGroups = getInnermostRuleSnapshots(getRepeatableCollectionGroups(config));
  return collectionGroups.length > 0 ? collectionGroups : [];
}
function buildSectionRule(config, children, snapshot) {
  return {
    type: config.fieldType,
    label: config.label,
    required: true,
    ...(snapshot ? {
      $input: snapshot
    } : {}),
    children,
    options: buildIcimsRepeatableSectionOptions(children)
  };
}
function getRepeatableSectionRules() {
  return [...getEducationRules(), ...getExperienceRules()];
}
function getRuleElements(rule) {
  const ruleWithElements = rule;
  const elements = [ruleWithElements.$input, ruleWithElements.$label, ruleWithElements.$radioParent, ...(Array.isArray(ruleWithElements.$checkboxs) ? ruleWithElements.$checkboxs : [])];
  return elements.filter(element => element instanceof HTMLElement);
}
function isElementInSection(element, sectionElement) {
  return !!(element === sectionElement || sectionElement.contains(element)) || element.contains(sectionElement) && isInRepeatableSection(element);
}
function ruleOverlapsSection(rule, sectionElements) {
  const ruleElements = getRuleElements(rule);
  return ruleElements.length !== 0 && sectionElements.length !== 0 && ruleElements.some(ruleElement => sectionElements.some(sectionElement => isElementInSection(ruleElement, sectionElement)));
}
function mergeRepeatableSectionRules(rules) {
  const sectionRules = getRepeatableSectionRules();
  const sectionElements = sectionRules.flatMap(sectionRule => (sectionRule.children ?? []).flatMap(getRuleElements));
  const remainingRules = rules.filter(rule => !ruleOverlapsSection(rule, sectionElements));
  return [...remainingRules, ...sectionRules];
}
function getSectionRules(config) {
  const sectionRules = [];
  const snapshots = getRepeatableSectionSnapshots(config);
  if (snapshots.length > 0) {
    snapshots.forEach(snapshot => {
      const snapshotRules = excludeIcimsDisabledRules(extractSectionRules(snapshot));
      if (snapshotRules.length > 0) sectionRules.push(buildSectionRule(config, snapshotRules, snapshot));
    });
    return sectionRules;
  }
  const groups = getOrderedNodes("//*[@role='group']", document);
  for (const group of groups) {
    const heading = getFirstOrderedNode(".//h2[contains(@class, 'iCIMS_SubHeader') or @id=\"iCIMS_BasicProfilePane_Title\"]", group);
    if (!heading) continue;
    const headingText = heading?.textContent?.trim();
    if (!config.matchesTitle(headingText)) continue;
    const groupRules = excludeIcimsDisabledRules(extractSectionRules(group));
    if (groupRules.length > 0) sectionRules.push(buildSectionRule(config, groupRules, group));
  }
  return sectionRules;
}
export function getEducationSectionContainer() {
  return getSectionContainer(EDUCATION_SECTION_CONFIG);
}
export function getEmploymentSectionContainer() {
  return getSectionContainer(EMPLOYMENT_SECTION_CONFIG);
}
export function getEducationSectionSnapshots() {
  return getRepeatableSectionSnapshots(EDUCATION_SECTION_CONFIG);
}
export function getExperienceSectionSnapshots() {
  return getRepeatableSectionSnapshots(EMPLOYMENT_SECTION_CONFIG);
}
function isInRepeatableGroupLoopTable(element) {
  const table = element.closest("table.iCIMS_groupLoopTable");
  if (!table) return false;
  const tableName = normalizeWhitespace(table.id || table.className).toLowerCase();
  return tableName.includes("education") || tableName.includes("school") || tableName.includes("workexperience") || tableName.includes("employment") || tableName.includes("workhistory") || /^tablecontainer_employer(?:_|$)/.test(tableName);
}
function getAssociatedLabelText(input) {
  const element = input;
  if (element.id) {
    const forLabel = document.querySelector(`label[for="${element.id}"]`);
    const forLabelText = getVisibleText(forLabel);
    if (forLabelText) return forLabelText;
  }
  const wrappingLabel = input.closest("label");
  return wrappingLabel ? getVisibleText(wrappingLabel, "input, select, textarea") : "";
}
function scopeGroupLoopLabel(input, label) {
  const employerMatch = /^icims_f_Emp(\d+)(?:JobTitle|Phone|Addr|City|ST|Zip|Supervisor|SupPhone|Work|Reason)?$/.exec(input.id);
  if (employerMatch && input.closest("form.iCIMS_FormMainStyle")?.querySelector(`#icims_f_Emp${employerMatch[1]}`)) return `Employer ${employerMatch[1]} - ${label}`;
  const groupLoop = input.closest(".icims_group_loop[data-group-loop-name]");
  if (!groupLoop || isInRepeatableSection(input)) return label;
  const groupLoopName = groupLoop.getAttribute("data-group-loop-name") || "";
  const groupLabel = humanizeFieldName(groupLoopName.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([A-Za-z])(\d)/g, "$1 $2"));
  if (!groupLabel) return label;
  const groupLoops = Array.from((input.closest("form") || document).querySelectorAll(".icims_group_loop[data-group-loop-name]")).filter(loop => loop.getAttribute("data-group-loop-name") === groupLoopName && isVisibleIcimsElement(loop));
  const indexSuffix = groupLoops.length > 1 ? ` (${groupLoops.indexOf(groupLoop) + 1})` : "";
  return `${groupLabel}${indexSuffix} - ${label}`;
}
function getParagraphInlineLabel(input) {
  const paragraph = input.closest("p");
  if (!paragraph || input.closest("td, th")) return "";
  const controls = Array.from(paragraph.querySelectorAll("input:not([type='hidden']), select, textarea")).filter(isVisibleIcimsElement);
  if (!controls.includes(input)) return "";
  let leadingText = "";
  let reachedInput = false;
  const collectLeadingText = node => {
    if (!reachedInput) {
      if (node === input) {
        reachedInput = true;
        return;
      }
      if (node instanceof Element && node.matches("input, select, textarea, button, script, style")) {
        if (controls.includes(node)) leadingText = "";
        return;
      }
      if (node.nodeType === Node.TEXT_NODE) leadingText += node.textContent || "";else node.childNodes.forEach(collectLeadingText);
    }
  };
  collectLeadingText(paragraph);
  const inlineLabel = normalizeWhitespace(leadingText).replace(/[:\uff1a]\s*$/, "");
  let
  // \uff1a = full-width :
  previousBlock = paragraph.previousElementSibling;
  for (let i = 0; previousBlock && i < 3 && !(!previousBlock.matches("p, h1, h2, h3, h4") || previousBlock.querySelector("input, select, textarea, button")); i++, previousBlock = previousBlock.previousElementSibling) {
    const blockText = getVisibleText(previousBlock).replace(/[:\uff1a]\s*$/, ""); // \uff1a = full-width :
    if (blockText) {
      if (controls.length > 1) return /^(?:from|to)$/i.test(inlineLabel) ? `${blockText} - ${inlineLabel}` : "";
      return inlineLabel || blockText;
    }
  }
  return controls.length === 1 ? inlineLabel : "";
}
function getPreviousCellLabel(input) {
  const inputCell = input.closest("td, th");
  const row = inputCell?.parentElement;
  if (!inputCell || !row || row.tagName !== "TR") return "";
  const rowControls = Array.from(row.querySelectorAll("input:not([type='hidden']), select, textarea")).filter(control => control.closest("tr") === row);
  if (!rowControls.length || rowControls.some(rowControl => rowControl.closest("td, th") !== inputCell)) return "";
  const controlNames = new Set(rowControls.map(namedControl => namedControl.name || namedControl.id));
  if (controlNames.size > 1) return "";
  const readCellLabel = labelCell => !(labelCell instanceof HTMLElement) || !isVisibleIcimsElement(labelCell) || labelCell.querySelector("input, select, textarea, button, table") ? "" : getVisibleText(labelCell).replace(/^\*\s*/, "").replace(/[:\uff1a]\s*$/, "");
  const
  // \uff1a = full-width :
  previousCellLabel = readCellLabel(inputCell.previousElementSibling);
  if (previousCellLabel) return previousCellLabel;
  if (!(input instanceof HTMLInputElement) || input.type !== "radio" || row.children.length !== 1) return "";
  const previousRow = row.previousElementSibling;
  return previousRow?.tagName !== "TR" || previousRow.children.length !== 1 ? "" : readCellLabel(previousRow.firstElementChild);
}
function getReferenceTableLabel(input) {
  const referenceMatch = /^icims_f_(?:Ref(\d+)(?:Addr|Phone)?|communication(\d+))$/i.exec(input.id);
  const inputCell = input.closest("td");
  const row = inputCell?.parentElement;
  if (!referenceMatch || !inputCell || !row || inputCell.colSpan !== 1) return "";
  let previousRow = row.previousElementSibling;
  while (previousRow?.tagName === "TR") {
    const previousCells = Array.from(previousRow.cells);
    if (previousCells.length !== row.cells.length || previousCells.some(rowCell => rowCell.colSpan !== 1 || rowCell.rowSpan !== 1)) break;
    const rowControls = Array.from(previousRow.querySelectorAll("input,select,textarea"));
    if (!rowControls.length) {
      const headerText = getVisibleText(previousCells[inputCell.cellIndex]);
      return headerText ? `Reference ${referenceMatch[1] || referenceMatch[2]} - ${headerText}` : "";
    }
    if (rowControls.some(control => !/^icims_f_(?:Ref\d+(?:Addr|Phone)?|communication\d+)$/i.test(control.id))) break;
    previousRow = previousRow.previousElementSibling;
  }
  return "";
}
function getInlinePrefixLabel(input) {
  if (!input.matches("input:not([type='radio']):not([type='checkbox']):not([type='hidden']), textarea")) return "";
  const cell = input.closest("td, th");
  if (!cell) return "";
  let current = input;
  while (current.parentElement && current !== cell) {
    let previousSibling = current.previousSibling;
    while (previousSibling && (previousSibling.nodeType === Node.TEXT_NODE && !previousSibling.textContent?.trim() || previousSibling instanceof HTMLElement && previousSibling.tagName === "BR")) previousSibling = previousSibling.previousSibling;
    if (previousSibling) {
      if (!(previousSibling instanceof HTMLElement) || !previousSibling.matches("strong, b, label") || !isVisibleIcimsElement(previousSibling) || previousSibling.querySelector("input,select,textarea,button")) return "";
      const labelText = getVisibleText(previousSibling).replace(/[:\uff1a]\s*$/, ""); // \uff1a = full-width :
      return labelText.length <= 160 ? labelText : "";
    }
    const parent = current.parentElement;
    if (!parent.matches("span, strong, b, em, font") || parent.querySelectorAll("input,select,textarea,button").length !== 1) break;
    current = parent;
  }
  return "";
}
function getIndexedInlinePrefixLabel(input) {
  const label = getInlinePrefixLabel(input);
  if (!label) return "";
  const scope = input.closest("table") ?? input.closest("form");
  const matchingInputs = scope && Array.from(scope.querySelectorAll("input,textarea")).filter(candidate => (candidate.closest("table") ?? candidate.closest("form")) === scope && isVisibleIcimsElement(candidate) && getInlinePrefixLabel(candidate) === label);
  return !matchingInputs || matchingInputs.length < 2 ? label : /^(?:applicant[\u2019's ]*)?initials$/i.test(label) ? `${label} - acknowledgement ${matchingInputs.indexOf(input) + 1}` : `${label} (${matchingInputs.indexOf(input) + 1})`;
}
function getWrapperText(input) {
  let wrapper = input.parentElement;
  while (wrapper?.matches("span, strong, b, em, font")) {
    const controls = Array.from(wrapper.querySelectorAll("input, select, textarea, button"));
    if (controls.length !== 1 || controls[0] !== input) break;
    const wrapperText = getVisibleText(wrapper, "input, select, textarea, button").replace(/[:\uff1a]\s*$/, ""); // \uff1a = full-width :
    if (wrapperText) return wrapperText;
    wrapper = wrapper.parentElement;
  }
  return "";
}
function getIndexedWrapperLabel(input) {
  const label = getWrapperText(input);
  if (!label) return "";
  const scope = input.closest("td, th, form");
  const matchingInputs = scope && Array.from(scope.querySelectorAll("input, select, textarea")).filter(candidate => isVisibleIcimsElement(candidate) && getWrapperText(candidate) === label);
  return matchingInputs && matchingInputs.length > 1 ? /^(?:applicant[\u2019's ]*)?initials$/i.test(label) ? `${label} - acknowledgement ${matchingInputs.indexOf(input) + 1}` : `${label} (${matchingInputs.indexOf(input) + 1})` : label;
}
function getCellQuestionPrefix(input) {
  if (!input.matches("input:not([type='radio']):not([type='checkbox']):not([type='hidden']), textarea, select")) return "";
  const cell = input.closest("td, th");
  if (!cell || cell.querySelector("input:not([type='hidden']), select, textarea") !== input) return "";
  const range = document.createRange();
  range.selectNodeContents(cell);
  range.setEndBefore(input);
  const container = document.createElement("div");
  container.append(range.cloneContents());
  const prefixText = getVisibleText(container);
  return /^[^?\uff1f]+[?\uff1f]$/.test(prefixText) ? prefixText : ""; // \uff1f = full-width ?
}
function getFieldLabel(element) {
  const ariaLabel = element instanceof HTMLElement ? normalizeWhitespace(element.getAttribute("aria-label")) : "";
  const isAriaLabelFromName = ariaLabel && [element.id, element.getAttribute("name"), /\s/.test(ariaLabel) ? null : element.getAttribute("data-label")].some(identifier => identifier && identifier.replace(/^icims_(?:f_|\d+_)/i, "").replace(/[ _]/g, "").toLowerCase() === ariaLabel.replace(/^icims_(?:f_|\d+_)/i, "").replace(/[ _]/g, "").toLowerCase());
  if (/^Date \d+$/i.test(ariaLabel) && element.id === `icims_f_${ariaLabel.replace(/ /g, "_")}`) {
    const dateColumnHeader = getColumnHeaderLabel(element);
    if (dateColumnHeader) return dateColumnHeader;
  }
  if (ariaLabel && !isAriaLabelFromName) return ariaLabel;
  const inlinePrefixLabel = getIndexedInlinePrefixLabel(element);
  if (inlinePrefixLabel) return scopeGroupLoopLabel(element, inlinePrefixLabel);
  const questionPrefix = getCellQuestionPrefix(element);
  if (questionPrefix) return scopeGroupLoopLabel(element, questionPrefix);
  const dependentTable = element.closest("table.iCIMS_dependentGroupTable");
  const parentCell = dependentTable?.parentElement?.closest("td, th");
  if (dependentTable && parentCell) {
    const fieldCellText = getCellPromptText(element);
    const parentCellControls = Array.from(parentCell.querySelectorAll("input:not([type='hidden']), select, textarea")).filter(control => control.closest("td, th") === parentCell && isVisibleIcimsElement(control));
    if (fieldCellText && parentCellControls.length === 1) {
      const parentCellText = getCellPromptText(parentCellControls[0]);
      if (parentCellText) return `${parentCellText} - ${fieldCellText}`;
    }
  }
  if (dependentTable && !parentCell && dependentTable.querySelectorAll("input:not([type='hidden']), select, textarea").length === 1) {
    const dependentCellText = getCellPromptText(element);
    if (dependentCellText) return dependentCellText;
  }
  if (element instanceof HTMLSelectElement && /^icims_f_Frequency$/i.test(element.id) && element.previousElementSibling?.matches(".iCIMS_Forms_CurrencyField")) {
    const currencyLabel = getPrecedingParagraphLabel(element.previousElementSibling);
    if (currencyLabel) return `${currencyLabel} - Pay frequency`;
  }
  if (dependentTable && ariaLabel) return ariaLabel;
  if (isAriaLabelFromName) {
    const wrapperLabel = getIndexedWrapperLabel(element);
    if (wrapperLabel) return scopeGroupLoopLabel(element, wrapperLabel);
    const referenceLabel = getReferenceTableLabel(element);
    if (referenceLabel) return referenceLabel;
    const paragraphLabel = getParagraphInlineLabel(element);
    if (paragraphLabel) return scopeGroupLoopLabel(element, paragraphLabel);
    const explicitLabel = getAssociatedLabelText(element);
    if (explicitLabel && explicitLabel !== ariaLabel) return scopeGroupLoopLabel(element, explicitLabel);
    const fieldCell = element.closest("td, th");
    const cellControls = fieldCell && Array.from(fieldCell.querySelectorAll("input:not([type='hidden']), select, textarea")).filter(cellControl => cellControl.closest("td, th") === fieldCell && isVisibleIcimsElement(cellControl));
    if (cellControls?.length === 1) {
      const soleControlCellText = getCellPromptText(element);
      if (soleControlCellText) return scopeGroupLoopLabel(element, soleControlCellText);
    }
  }
  if (isAriaLabelFromName) {
    const previousCellLabel = getPreviousCellLabel(element);
    if (previousCellLabel) return scopeGroupLoopLabel(element, previousCellLabel);
  }
  if (ariaLabel) return ariaLabel;
  const labelText = getAssociatedLabelText(element);
  if (labelText) return labelText;
  if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement) {
    const controlCell = element.closest("td, th");
    const cellInputs = controlCell && Array.from(controlCell.querySelectorAll("input, select, textarea")).filter(cellInput => cellInput.closest("td, th") === controlCell);
    if (cellInputs?.length === 1) {
      const singleControlCellText = getCellPromptText(element);
      if (singleControlCellText) return singleControlCellText;
    }
  }
  if (!(element instanceof HTMLInputElement) && !(element instanceof HTMLSelectElement)) {
    const textareaCellText = getCellPromptText(element);
    if (textareaCellText) return textareaCellText;
  }
  const columnHeaderLabel = getColumnHeaderLabel(element);
  if (columnHeaderLabel) return columnHeaderLabel;
  if (element instanceof HTMLSelectElement) {
    const paragraph = element.closest("p");
    if (paragraph) {
      const paragraphText = getVisibleText(paragraph, "select, input, textarea");
      if (paragraphText) return paragraphText;
    }
  }
  return element instanceof HTMLInputElement ? humanizeFieldName(element.name || element.id) : "";
}
function getTableCellFieldLabel(field) {
  const cell = field.closest("td, th");
  if (cell) {
    const cellLabel = getVisibleText(cell, "input, select, textarea, button, .icims_group_loop, table.iCIMS_groupLoopTable").replace(/[:\uff1a]\s*$/,
    // \uff1a = full-width :
    "");
    if (cellLabel) return cellLabel;
  }
  return getFieldLabel(field);
}
function findRadioGroupContainer(root, radios) {
  const firstRadio = radios[0];
  const cell = firstRadio.closest("td");
  if (cell && radios.every(radio => cell.contains(radio))) return cell;
  let ancestor = firstRadio.parentElement;
  while (ancestor && ancestor !== root) {
    if (radios.every(radio => ancestor.contains(radio))) return ancestor;
    ancestor = ancestor.parentElement;
  }
  return root;
}
function getChoiceContainer(input) {
  return input.closest(".customFieldContainer") ?? input;
}
function containsChoiceInput(element) {
  return element.matches('input[type="radio"], input[type="checkbox"]') || !!element.querySelector('input[type="radio"], input[type="checkbox"]');
}
function getLeadingTextBeforeNode(node) {
  let sibling = node?.previousSibling ?? null;
  const textParts = [];
  while (sibling) {
    if (sibling.nodeType === Node.TEXT_NODE) {
      const text = normalizeWhitespace(sibling.textContent);
      if (text) textParts.unshift(text);
      sibling = sibling.previousSibling;
      continue;
    }
    if (sibling.nodeType === Node.ELEMENT_NODE) {
      const element = sibling;
      if (isHiddenElement(element)) {
        sibling = sibling.previousSibling;
        continue;
      }
      if (containsChoiceInput(element)) break;
      if (element.tagName === "BR") {
        if (textParts.length > 0) break;
        sibling = sibling.previousSibling;
        continue;
      }
      const elementText = getVisibleText(element);
      if (elementText) textParts.unshift(elementText);
    }
    sibling = sibling.previousSibling;
  }
  return normalizeWhitespace(textParts.join(" "));
}
function getTextBeforeChoice(container, input) {
  const choiceContainer = getChoiceContainer(input);
  const textParts = [];
  for (const child of Array.from(container.childNodes)) {
    if (child === choiceContainer || child instanceof HTMLElement && child.contains(choiceContainer)) break;
    const childText = getNodeVisibleText(child);
    if (childText) textParts.push(childText);
  }
  return normalizeWhitespace(textParts.join(" "));
}
function normalizeChoicePromptLabel(rawText) {
  const cleanedText = normalizeWhitespace(rawText).replace(/\s*\*\s*/g, " ").replace(/^[\s:\uff1a-]+|[\s:\uff1a-]+$/g,
  // \uff1a = full-width :
  "");
  if (!cleanedText) return "";
  const colonIndex = cleanedText.search(/[:\uff1a]/);
  const
  // \uff1a = full-width :
  promptText = colonIndex >= 0 ? cleanedText.slice(0, colonIndex) : cleanedText;
  return normalizeLegacySectionLabel(promptText);
}
function resolveRadioGroupLabel(radios) {
  const firstRadio = radios[0];
  const cell = firstRadio?.closest("td, th");
  if (!cell) return "";
  const radioNames = new Set(Array.from(cell.querySelectorAll('input[type="radio"][name]')).map(radio => radio.name));
  if (radioNames.size > 1) {
    let ancestor = getChoiceContainer(firstRadio);
    while (ancestor && ancestor !== cell) {
      let sibling = ancestor.previousSibling;
      while (sibling) {
        if (sibling instanceof HTMLElement && containsChoiceInput(sibling)) return humanizeFieldName(firstRadio.name);
        const siblingText = getNodeVisibleText(sibling);
        if (siblingText) {
          const promptLabel = normalizeChoicePromptLabel(siblingText);
          if (/^(?:\d+[.)]?\s*)?please select (?:one|an?)\b/i.test(promptLabel)) {
            const choiceTexts = radios.map(radio => readChoiceText(radio).toLowerCase());
            if (choiceTexts.some(choiceText => /^male\b/.test(choiceText)) && choiceTexts.some(choiceText => /^female\b/.test(choiceText))) return "Gender";
            if (choiceTexts.some(choiceText => /^hispanic or latino\b/.test(choiceText)) && choiceTexts.some(choiceText => /^white\b/.test(choiceText)) && choiceTexts.some(choiceText => /^black or african american\b/.test(choiceText))) return "Race/Ethnicity";
            return `${humanizeFieldName(firstRadio.name)} - ${promptLabel}`;
          }
          return promptLabel;
        }
        sibling = sibling.previousSibling;
      }
      ancestor = ancestor.parentElement;
    }
    return humanizeFieldName(firstRadio.name);
  }
  return normalizeChoicePromptLabel(getTextBeforeChoice(cell, firstRadio) || (radios.length === 1 ? getPreviousCellLabel(firstRadio) : ""));
}
function getChoiceLabelHost(inputs, fallbackHost) {
  const firstInput = inputs[0];
  const cell = firstInput?.closest("td, th");
  return cell && inputs.every(input => cell.contains(input)) ? cell : fallbackHost;
}
function isRequiredChoiceInput(input) {
  return input.required || input.classList.contains("iCIMS_Forms_RequiredField") || isIcimsRequired(input);
}
function isSignatureCheckbox(checkbox, label) {
  const searchText = [checkbox.name, checkbox.id, checkbox.className, checkbox.getAttribute("aria-label"), label].map(part => normalizeWhitespace(part)).join(" ").toLowerCase();
  return searchText.includes("signature");
}
function buildRadioSearchText(radios, extraTexts = []) {
  return [...extraTexts, ...radios.flatMap(radio => [radio.name, radio.id, radio.value, radio.className, radio.getAttribute("aria-label")])].map(part => normalizeWhitespace(part)).join(" ").toLowerCase();
}
function isVeteranStatusText(searchText) {
  return searchText.includes("voluntary_self_identification_of_veteran_status") || searchText.includes("qveteran") || searchText.includes("protectedveteran") || searchText.includes("notprotectedveteran") || searchText.includes("protected veteran") || searchText.includes("not a protected veteran");
}
function isVeteranStatusRadioGroup(radios, extraTexts = []) {
  return isVeteranStatusText(buildRadioSearchText(radios, extraTexts));
}
function resolvePacketRadioLabel(label, radios, extraTexts = []) {
  if (label === "I" && radios.length === 2 && radios.every(radio => radio.name === "icims_f_I") && radios.some(radio => radio.value === "I_Agree") && radios.some(radio => radio.value === "I_Decline")) {
    const radioRow = radios[0].closest("tr");
    let previousRow = radioRow?.previousElementSibling;
    while (previousRow && !previousRow.querySelector("input, select, textarea")) {
      const consentHeading = Array.from(previousRow.querySelectorAll("strong, b, h1, h2, h3")).map(heading => normalizeWhitespace(heading.textContent)).find(headingText => headingText === "Consent to Proceed Electronically");
      if (consentHeading) return consentHeading;
      previousRow = previousRow.previousElementSibling;
    }
  }
  return isVeteranStatusRadioGroup(radios, extraTexts) ? ICIMS_PACKET_VETERAN_LABEL : label;
}
export function getTrailingTextAfterNode(node, {
  crossLeadingLineBreak = true
} = {}) {
  let sibling = node?.nextSibling ?? null;
  const textParts = [];
  while (sibling) {
    if (sibling.nodeType === Node.TEXT_NODE) {
      const text = normalizeWhitespace(sibling.textContent);
      if (text) textParts.push(text);
      sibling = sibling.nextSibling;
      continue;
    }
    if (sibling.nodeType === Node.ELEMENT_NODE) {
      const element = sibling;
      if (isHiddenElement(element)) {
        sibling = sibling.nextSibling;
        continue;
      }
      if (element.matches('input[type="radio"], input[type="checkbox"]') || element.querySelector('input[type="radio"], input[type="checkbox"]')) break;
      if (element.tagName === "BR") {
        if (!crossLeadingLineBreak || textParts.length > 0) break;
        sibling = sibling.nextSibling;
        continue;
      }
      const elementText = getVisibleText(element);
      if (elementText) textParts.push(elementText);
    }
    sibling = sibling.nextSibling;
  }
  return normalizeWhitespace(textParts.join(" "));
}
export function readChoiceText(input, inputType = "radio") {
  if (input.id) {
    const forLabel = document.querySelector(`label[for="${input.id}"]`);
    const forLabelText = getVisibleText(forLabel);
    if (forLabelText) return forLabelText;
  }
  const wrappingLabel = input.closest("label");
  if (wrappingLabel) {
    const wrappingLabelText = getVisibleText(wrappingLabel, `input[type="${inputType}"]`);
    if (wrappingLabelText) return wrappingLabelText;
  }
  const choiceContainer = input.closest(".customFieldContainer") ?? input.parentElement;
  const anchorNode = choiceContainer ?? input;
  const sameLineText = getTrailingTextAfterNode(anchorNode, {
    crossLeadingLineBreak: false
  });
  if (sameLineText) return sameLineText;
  const leadingText = getLeadingTextBeforeNode(anchorNode);
  if (leadingText && !/[:\uff1a]\s*$/.test(leadingText)) return leadingText; // \uff1a = full-width :
  const trailingText = getTrailingTextAfterNode(anchorNode);
  return trailingText || normalizeWhitespace(input.getAttribute("aria-label") || input.value);
}
function isIcimsRequired(element) {
  return element.hasAttribute("required") || element.classList.contains("iCIMS_Forms_RequiredField") || element.getAttribute("aria-required") === "true" || element.getAttribute("i_required") === "true";
}
function getLabelHost(element) {
  return element.closest("td") ?? element;
}
function queryPacketFields(root, selector, {
  excludeDateOnly = true
} = {}) {
  return Array.from(root.querySelectorAll(selector)).filter(element => !(!(element instanceof HTMLElement) || !isVisibleElement(element) || element.closest("#staticSection") || isInRepeatableSection(element) || excludeDateOnly && element.closest(".iCIMS_Forms_DateOnlyField")));
}
function buildPacketTextRule(input) {
  const label = getFieldLabel(input);
  return createTextRule(label, isIcimsRequired(input), input, getLabelHost(input));
}
function buildPacketSelectRule(select) {
  const label = getFieldLabel(select);
  const rule = createSelectRule(label, isIcimsRequired(select), select, getLabelHost(select));
  return rule?.type === FIELD_TYPE.SELECT_ORIGINAL ? rule : null;
}
function buildPacketDateRule(dateField) {
  const leadingLabel = getLeadingTextBeforeNode(dateField).replace(/[:\uff1a]\s*$/, "");
  const
  // \uff1a = full-width :
  normalizedLeadingLabel = /\bMilitary Discharge Date$/i.test(leadingLabel) ? "Military Discharge Date" : leadingLabel;
  const rawLabel = (normalizedLeadingLabel.length <= 100 && /\bdate$/i.test(normalizedLeadingLabel) ? normalizedLeadingLabel : getFieldLabel(dateField)) || "Date";
  const employerDateMatches = Array.from(dateField.querySelectorAll("select, input")).map(control => /^icims_f_(?:Employer(\d*)_|Emp(\d+))(From|To)(?:_new)?_(?:Month|Date|Year)$/.exec(control.id)).filter(match => !!match);
  const employerDateKeys = new Set(employerDateMatches.map(match => `${match[1] || match[2] || "1"}:${match[3]}`));
  const employerDateMatch = employerDateKeys.size === 1 ? employerDateMatches[0] : null;
  const attendanceMatches = /\bDates Attended\b/i.test(rawLabel) && Array.from(dateField.querySelectorAll("select,input")).map(control => /^icims_f_(From|To)_(?:Month|Date|Year)$/.exec(control.id)).filter(Boolean);
  const attendanceBoundary = attendanceMatches && attendanceMatches.length && new Set(attendanceMatches.map(match => match[1])).size === 1 ? attendanceMatches[0][1] : null;
  const label = attendanceBoundary ? `Attendance ${attendanceBoundary === "From" ? "Start" : "End"} Date` : employerDateMatch ? `Employer ${employerDateMatch[1] || employerDateMatch[2] || "1"} - ${employerDateMatch[3] === "From" ? "Start Date" : "End Date"}` : normalizeDateLabel(rawLabel);
  const dateControls = getIcimsDateControls(dateField);
  const dateFormat = dateControls && !dateControls.monthSelect ? "YYYY" : dateControls && !dateControls.daySelect ? "YYYY-MM" : "YYYY-MM-DD";
  const form = dateField.closest("form");
  const isEeoSurveyDate = /^date$/i.test(rawLabel) && form?.querySelectorAll(".iCIMS_Forms_DateOnlyField").length === 1 && Array.from(form.querySelectorAll("h1,h2,h3,b,strong")).some(heading => /^equal employment opportunity survey$/i.test(normalizeWhitespace(heading.textContent))) && !!dateField.closest("td,th")?.parentElement?.querySelector('input[type="text"][aria-label="Name"]');
  const table = dateField.closest("table");
  const isApplicationPersonalDate = /^date$/i.test(rawLabel) && /^personal$/i.test(normalizeWhitespace(table?.previousElementSibling?.textContent)) && table?.querySelectorAll(".iCIMS_Forms_DateOnlyField").length === 1 && !!table.rows[0]?.contains(dateField) && !!form && Array.from(form.querySelectorAll("h1,h2,h3,b,strong")).some(heading => /^application for employment$/i.test(normalizeWhitespace(heading.textContent)));
  const isTodayDate = isEeoSurveyDate || isApplicationPersonalDate || /\b(?:today['\u2019]?s?\s+date|current\s+date|date\s+(?:signed|of\s+signature))\b/i.test(rawLabel);
  return {
    type: FIELD_TYPE.DATE,
    label,
    description: isTodayDate ? `Please return today's date in ${dateFormat} format` : `Return the applicant's ${label} in ${dateFormat} format. Use the matching personal, education or employment record; leave empty if unknown. Do not invent a day when only month/year is known.`,
    required: isIcimsRequired(dateField) || Array.from(dateField.querySelectorAll("input:not([type=hidden]), select")).some(control => !control.matches(":disabled") && isIcimsRequired(control)),
    $label: getLabelHost(dateField),
    $input: dateField
  };
}
function buildPacketCheckboxRule(checkbox) {
  if (VETERAN_FIELD_NAMES.some(fieldName => checkbox.id === `icims_f_${fieldName}`)) {
    const form = checkbox.closest("form.iCIMS_FormMainStyle");
    const veteranCheckboxes = VETERAN_FIELD_NAMES.map(fieldName => form?.querySelector(`input[type="checkbox"]#icims_f_${fieldName}`));
    if (veteranCheckboxes.every(veteranCheckbox => !!veteranCheckbox && isVisibleIcimsElement(veteranCheckbox) && !veteranCheckbox.disabled)) {
      const veteranOptions = veteranCheckboxes.map(veteranCheckbox => {
        const anchorNode = veteranCheckbox.parentElement?.matches(".customFieldContainer") ? veteranCheckbox.parentElement : veteranCheckbox;
        return getTrailingTextAfterNode(anchorNode, {
          crossLeadingLineBreak: false
        }).split(/Military\s+Discharge/i)[0].trim();
      });
      if (veteranOptions.every(Boolean)) return veteranCheckboxes[0] !== checkbox ? null : {
        type: FIELD_TYPE.CHECKBOX,
        label: ICIMS_PACKET_VETERAN_LABEL,
        description: "Select the applicable veteran status options. Non-veteran, not protected veteran, and protected veteran classifications are alternative status branches; do not select contradictory branches. Leave unknown status unanswered.",
        required: veteranCheckboxes.some(isIcimsRequired),
        $checkboxs: veteranCheckboxes,
        $input: checkbox,
        $label: checkbox.parentElement ?? checkbox,
        options: veteranOptions
      };
    }
  }
  const paragraphGroup = getIcimsParagraphCheckboxGroup(checkbox);
  if (paragraphGroup) return paragraphGroup.inputs[0] !== checkbox ? null : {
    type: FIELD_TYPE.CHECKBOX,
    label: paragraphGroup.label,
    required: paragraphGroup.inputs.some(isIcimsRequired) || /\*\s*$/.test(paragraphGroup.anchor.innerText),
    $checkboxs: paragraphGroup.inputs,
    $input: checkbox,
    $label: paragraphGroup.anchor,
    options: paragraphGroup.options
  };
  const label = getFieldLabel(checkbox);
  if (!label) return null;
  const searchText = [checkbox.name, checkbox.id, checkbox.className, checkbox.getAttribute("aria-label"), label].map(part => normalizeWhitespace(part)).join(" ").toLowerCase();
  return searchText.includes("signature") ? null : {
    type: FIELD_TYPE.CHECKBOX,
    label,
    required: isIcimsRequired(checkbox),
    $checkboxs: [checkbox],
    $input: checkbox,
    $label: getLabelHost(checkbox),
    options: [label]
  };
}
function buildPacketRadioRule(root, formName, formTitle, groupName, radios) {
  const radioParent = findRadioGroupContainer(root, radios);
  const choiceTexts = radios.map(radio => readChoiceText(radio));
  const label = resolvePacketRadioLabel(resolveRadioGroupLabel(radios) || resolvePacketLabel(formName, formTitle, groupName), radios, [formName, formTitle, groupName, ...choiceTexts]);
  const isRequired = radios.some(radio => isIcimsRequired(radio));
  const options = choiceTexts;
  return {
    type: FIELD_TYPE.RADIOGROUP,
    label,
    required: isRequired,
    $input: radios[0],
    $label: radioParent,
    $radioParent: radioParent,
    options
  };
}
const PACKET_FIELD_MAPPERS = [{
  selector: "select",
  mapper: select => buildPacketSelectRule(select)
}, {
  selector: 'input[type="text"], textarea',
  mapper: input => buildPacketTextRule(input)
}, {
  selector: ".iCIMS_Forms_DateOnlyField",
  options: {
    excludeDateOnly: false
  },
  mapper: dateField => buildPacketDateRule(dateField)
}, {
  selector: 'input[type="checkbox"]',
  options: {
    excludeDateOnly: false
  },
  mapper: checkbox => buildPacketCheckboxRule(checkbox)
}];
function getPacketRadioRules(form) {
  const formName = getPacketFormName(form);
  const formTitle = getPacketFormTitle(form);
  const radiosByName = new Map();
  const radios = queryPacketFields(form, 'input[type="radio"][name]', {
    excludeDateOnly: false
  });
  for (const radio of radios) {
    const groupName = normalizeWhitespace(radio.name);
    if (!groupName) continue;
    const groupRadios = radiosByName.get(groupName) ?? [];
    groupRadios.push(radio);
    radiosByName.set(groupName, groupRadios);
  }
  const anchoredRules = [];
  for (const [groupName, groupRadios] of radiosByName.entries()) {
    const rule = buildPacketRadioRule(form, formName, formTitle, groupName, groupRadios);
    if (rule) anchoredRules.push({
      anchor: groupRadios[0],
      rule
    });
  }
  return anchoredRules.sort((entryA, entryB) => entryA.anchor.compareDocumentPosition(entryB.anchor) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1).map(entry => entry.rule);
}
function getPacketFieldRules(form) {
  return PACKET_FIELD_MAPPERS.flatMap(({
    selector,
    options,
    mapper
  }) => queryPacketFields(form, selector, options).map(mapper).filter(Boolean));
}
function getEmailEntryFieldLabel(field) {
  const ariaLabel = normalizeWhitespace(field.getAttribute("aria-label"));
  if (ariaLabel) return ariaLabel;
  const labelledByText = (field.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean).map(labelId => getVisibleText(document.getElementById(labelId))).filter(Boolean).join(" ");
  if (labelledByText) return labelledByText;
  const labelElement = field.id && document.querySelector(`label[for="${field.id}"]`) || field.closest("label");
  const labelText = getVisibleText(labelElement, "input, select, textarea");
  return labelText || (field.id === "gdpr_consent_type" || field.name === "gdpr_consent_type" ? normalizeWhitespace(field.form?.querySelector("#consentCaptureTitle")?.value) || "Privacy Notice consent" : humanizeFieldName(field.name || field.id));
}
function isPhoneInput(input) {
  return input.type === "tel" || /^(?:tel|tel-national)$/.test(input.getAttribute("autocomplete") ?? "") || input.name === "css_phoneNumber";
}
export function getIcimsEmailPhoneCountryWidget(input) {
  if (input?.tagName !== "INPUT" || typeof HTMLInputElement === "undefined" || !(input instanceof HTMLInputElement)) return null;
  const form = input.closest("form#enterEmailForm");
  if (!form) return null;
  const trigger = input.nextElementSibling;
  if (!trigger?.matches('.dropdown-select[role="combobox"][aria-controls]')) return null;
  const containerId = trigger.getAttribute("aria-controls");
  const container = containerId ? input.ownerDocument.getElementById(containerId) : null;
  if (!container?.matches(".dropdown-container") || !form.contains(container)) return null;
  const searchInput = container.querySelector("input.dropdown-search");
  if (!searchInput) return null;
  const options = Array.from(container.querySelectorAll('[role="listbox"] [role="option"][dropdown-result]')).filter(option => {
    const resultValue = option.getAttribute("dropdown-result");
    return !!resultValue && resultValue !== "-1" && /^\(\+\d+\)\s*\S/.test(normalizeWhitespace(option.textContent));
  });
  return options.length !== 0 && Array.from(form.querySelectorAll("input")).some(isPhoneInput) ? {
    input,
    trigger,
    container,
    searchInput,
    options
  } : null;
}
function getEmailEntryRules() {
  const form = document.querySelector("form#enterEmailForm");
  if (!form) return [];
  const inputs = Array.from(form.querySelectorAll("input"));
  const countryWidgets = inputs.map(getIcimsEmailPhoneCountryWidget).filter(widget => !!widget);
  return [...inputs, ...Array.from(form.querySelectorAll("select"))].flatMap(field => {
    const countryWidget = countryWidgets.find(widget => widget.input === field);
    const isPhone = field instanceof HTMLInputElement && isPhoneInput(field);
    if (!(field instanceof HTMLSelectElement) && !countryWidget && !isPhone && !["email", "checkbox"].includes(field.type)) return [];
    const visibleTarget = countryWidget?.trigger ?? field;
    const fieldElement = field;
    if (field.matches(":disabled") || field instanceof HTMLInputElement && field.readOnly || visibleTarget.getAttribute("aria-disabled") === "true" || visibleTarget.closest("[hidden], .iCIMS_NoDisplay") || !isVisibleElement(visibleTarget) || !countryWidget && fieldElement.checkVisibility?.({
      checkVisibilityCSS: true
    }) === false) return [];
    if (countryWidget) return [{
      type: FIELD_TYPE.SELECT,
      label: "Phone Country Code",
      required: field.required || isIcimsRequired(countryWidget.trigger),
      $input: field,
      $label: countryWidget.trigger,
      options: countryWidget.options.map(option => normalizeWhitespace(option.textContent))
    }];
    if (field instanceof HTMLSelectElement) {
      const selectRule = createSelectRule(getEmailEntryFieldLabel(field), field.required || isIcimsRequired(field), field, field);
      return selectRule ? [selectRule] : [];
    }
    const label = isPhone ? "Phone Number" : getFieldLabel(field);
    const isRequired = field.required || isIcimsRequired(field) || isPhone && countryWidgets.some(widget => isIcimsRequired(widget.trigger) && widget.input.closest(".country-phone-group") === field.closest(".country-phone-group"));
    const rule = field.type === "checkbox" ? createCheckboxRule(label, isRequired, [field], field) : createTextRule(label, isRequired, field, field);
    return rule ? [rule] : [];
  });
}
function getPacketFormRules() {
  const packetForm = getPacketForm();
  return packetForm ? [...getPacketRadioRules(packetForm), ...getPacketFieldRules(packetForm)] : [];
}
function getLabeledCellRules() {
  const root = document.querySelector(PACKET_FORM_SELECTOR);
  if (!root) return [];
  const sectionSnapshots = [...getRepeatableSectionSnapshots(EDUCATION_SECTION_CONFIG), ...getRepeatableSectionSnapshots(EMPLOYMENT_SECTION_CONFIG)];
  const mainTable = root.querySelector("table.iCIMS_MainTable") ?? root;
  const fieldCells = Array.from(mainTable.querySelectorAll("td")).filter(cell => !!isLabeledFieldCell(cell) && !sectionSnapshots.some(snapshot => snapshot.contains(cell)));
  return collectRules(fieldCells, buildCellRule);
}
function isTextLikeControl(element) {
  if (element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) return true;
  if (!(element instanceof HTMLInputElement)) return false;
  const inputType = (element.getAttribute("type") || element.type || "text").toLowerCase().trim();
  return isIcimsTextLikeInputType(inputType);
}
function findCellControl(cell) {
  const controls = Array.from(cell.querySelectorAll("input, select, textarea"));
  return controls.find(control => control instanceof HTMLElement && control.closest("td") === cell && isTextLikeControl(control) && isVisibleElement(control)) ?? null;
}
function getCellLabelText(cell) {
  const labelElement = Array.from(cell.children).find(child => child instanceof HTMLElement && child.tagName.toLowerCase() === "label");
  return getVisibleText(labelElement).replace(/[:\uff1a]\s*$/, ""); // \uff1a = full-width :
}
function isLabeledFieldCell(cell) {
  return !!(isVisibleElement(cell) && getCellLabelText(cell)) && !!findCellControl(cell);
}
function normalizeCellLabel(cell, label) {
  const groupLoopName = normalizeWhitespace(cell.closest(".icims_group_loop[data-group-loop-name]")?.getAttribute("data-group-loop-name")).toLowerCase();
  return groupLoopName === "phones" || groupLoopName === "phone" ? normalizePhoneChildLabel(label) : normalizeLegacySectionLabel(label);
}
function buildCellRule(cell) {
  return buildHostRule(cell, {
    getLabel: host => getCellLabelText(host),
    normalizeLabel: label => normalizeCellLabel(cell, label),
    supportsCheckbox: true,
    supportsDate: true,
    supportsRadio: true
  });
}
function getHostLabel(host, input) {
  const hostText = getVisibleText(host, ".iCIMS_Forms_DateOnlyField, input, select, textarea, button").replace(/[:\uff1a]\s*$/,
  // \uff1a = full-width :
  "");
  return hostText || getFieldLabel(input).replace(/[:\uff1a]\s*$/, ""); // \uff1a = full-width :
}
function normalizeDateLabel(label) {
  return normalizeLegacySectionLabel(label.replace(/\s*\([^)]*\)\s*$/, ""));
}
function resolveHostLabel(host, input, labelConfig, isDate = false) {
  const label = labelConfig.getLabel(host, input);
  return label ? isDate ? normalizeDateLabel(label) : labelConfig.normalizeLabel ? labelConfig.normalizeLabel(label) : label : "";
}
function createTextRule(label, required, input, labelHost) {
  return label ? {
    type: FIELD_TYPE.TEXT,
    label: scopeIcimsPortalLocationLabel(label, input),
    ...(/^(?:applicant(?:'s)?\s+)?initials(?:\s*-\s*acknowledgement\s+\d+)?$/i.test(label) ? {
      description: "Enter the applicant's complete name initials in this field. Each acknowledgement is a separate declaration requiring the same complete initials. The acknowledgement number identifies the declaration, NOT a letter position: do not split the first, middle and last name initials across fields. Use the applicant's provided name; leave empty if unknown."
    } : {}),
    required,
    $input: input,
    $label: labelHost
  } : null;
}
function createSelectRule(label, required, select, labelHost, {
  searchable = false,
  fallbackOptions = []
} = {}) {
  if (!label) return null;
  label = scopeIcimsPortalLocationLabel(normalizeIcimsAddressTypeLabel(label, select), select);
  if (searchable) {
    const optionNodes = getOrderedNodes('./following-sibling::div[contains(@class, "dropdown-container")]//ul/li', select);
    const options = optionNodes.length > 0 ? optionNodes.reduce((optionTexts, optionNode) => {
      const optionText = normalizeWhitespace(optionNode.textContent);
      if (optionText && optionText !== "— Make a Selection —" && optionText !== "No Results") optionTexts.push(optionText);
      return optionTexts;
    }, []) : extractIcimsSelectOptions(select, {
      fallbackOptions
    });
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required,
      $label: labelHost,
      $input: select,
      options,
      ...((/major|field of study/i.test(label) || /^(?:(?:school|university|college)(?: name)?$|please select the university\b)/i.test(label)) && select.getAttribute("icimsdropdown-enabled") === "1" && select.getAttribute("icimsdropdown-search") === "1" && select.getAttribute("icimsdropdown-ajax") === "1" ? {
        optionsMode: "searchable",
        description: /major|field of study/i.test(label) ? "Searchable major field; options load remotely. Return only the subject of the most recent education record (for example Statistics), not its degree title, institution, or a repeated combined accreditation string. Do not return Other solely because the initial options omit the subject." : "Searchable university field; options load remotely and the initial results are not the full school list. Return the applicant’s actual university or school name from their education record for searching. Leave empty if unknown; do not infer Other or No Degree from the initial results."
      } : {})
    };
  }
  return {
    type: FIELD_TYPE.SELECT_ORIGINAL,
    label,
    required,
    $label: labelHost,
    $input: select,
    options: extractIcimsSelectOptions(select)
  };
}
function createDateRule(label, required, dateField, labelHost, options?) {
  return label ? {
    type: FIELD_TYPE.DATE,
    label,
    required,
    $label: labelHost,
    $input: dateField,
    ...(options ? {
      options
    } : {})
  } : null;
}
function createCheckboxRule(label, required, checkboxes, labelHost) {
  if (!label || checkboxes.length === 0) return null;
  const options = checkboxes.map(checkbox => readChoiceText(checkbox, "checkbox")).filter(Boolean);
  return {
    type: FIELD_TYPE.CHECKBOX,
    label,
    required,
    $input: checkboxes[0],
    $label: labelHost,
    $checkboxs: checkboxes,
    options: options.length > 0 ? options : [label]
  };
}
function createRadioRule(label, required, radios, labelHost) {
  if (radios.length === 0) return null;
  const choiceTexts = radios.map(radio => normalizeWhitespace(readChoiceText(radio, "radio")));
  const resolvedLabel = resolvePacketRadioLabel(label, radios, choiceTexts);
  if (!resolvedLabel) return null;
  const options = choiceTexts.filter(Boolean);
  return options.length === 0 ? null : {
    type: FIELD_TYPE.RADIOGROUP,
    label: resolvedLabel,
    required,
    $label: labelHost,
    $input: radios[0],
    $radioParent: labelHost,
    options
  };
}
function getRuleKey(rule) {
  return `${rule.type}:${normalizeWhitespace(rule.label).toLowerCase()}${rule.$input?.id?.startsWith("icims_f_") ? `:${rule.$input.id}` : ""}`;
}
function appendUniqueRules(rules, extraRules) {
  const seenKeys = new Set(rules.map(rule => getRuleKey(rule)));
  for (const extraRule of extraRules) {
    const ruleKey = getRuleKey(extraRule);
    if (!seenKeys.has(ruleKey)) {
      rules.push(extraRule);
      seenKeys.add(ruleKey);
    }
  }
}
// \uff1a = full-width :, \uff1f = full-width ?, \uff01 = full-width !, \u3002 = ideographic full stop
function normalizeInlinePromptLabel(text) {
  return normalizeLegacySectionLabel(normalizeIcimsRuleLabel(text).replace(/^[\s:\uff1a-]+|[\s:\uff1a-]+$/g, "")); // \uff1a = full-width :
}
function getControlKind(element) {
  if (element.classList.contains("iCIMS_Forms_DateOnlyField")) return "date";
  if (element instanceof HTMLTextAreaElement) return "textarea";
  if (element instanceof HTMLSelectElement) return "select";
  if (!(element instanceof HTMLInputElement)) return null;
  const inputType = (element.getAttribute("type") || element.type || "text").toLowerCase().trim();
  return inputType === "radio" ? "radio" : inputType === "checkbox" ? "checkbox" : ["hidden", "submit", "button", "file"].includes(inputType) ? null : isIcimsTextLikeInputType(inputType) ? "text" : null;
}
function isVisibleControl(element) {
  return !isHiddenElement(element) && isVisibleElement(element);
}
function isRequiredControl(element) {
  return !!((element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) && element.required || element.getAttribute("aria-required") === "true" || element.getAttribute("i_required") === "true" || element.classList.contains("iCIMS_Forms_RequiredField") || element.classList.contains("Field_Required")) || !!element.querySelector('[aria-required="true"], [i_required="true"], .Field_Required, .iCIMS_Forms_RequiredField');
}
function resolveControlPrompt(currentParts, hasRequiredMarker, promptSegments) {
  const promptText = normalizeWhitespace(currentParts.join(" "));
  if (promptText || hasRequiredMarker) return {
    text: normalizeInlinePromptLabel(promptText),
    required: hasRequiredMarker || REQUIRED_ASTERISK_PATTERN.test(promptText)
  };
  const lastSegment = promptSegments.at(-1);
  return {
    text: normalizeInlinePromptLabel(lastSegment?.text ?? ""),
    required: lastSegment?.required ?? false
  };
}
function collectInlineControls(cell) {
  const controls = [];
  const promptSegments = [];
  let currentParts = [];
  let hasRequiredMarker = false;
  let lineBreakCount = 0;
  let isAfterChoice = false;
  const flushSegment = () => {
    const segmentText = normalizeWhitespace(currentParts.join(" "));
    if (segmentText || hasRequiredMarker) promptSegments.push({
      text: segmentText,
      required: hasRequiredMarker || REQUIRED_ASTERISK_PATTERN.test(segmentText)
    });
    currentParts = [];
    hasRequiredMarker = false;
  };
  const appendText = rawText => {
    const text = normalizeWhitespace(rawText);
    if (text && !isAfterChoice) {
      if (REQUIRED_ASTERISK_PATTERN.test(text)) hasRequiredMarker = true;
      currentParts.push(text);
      lineBreakCount = 0;
    }
  };
  const handleLineBreak = () => {
    if (isAfterChoice) {
      isAfterChoice = false;
      currentParts = [];
      hasRequiredMarker = false;
      lineBreakCount = 1;
      return;
    }
    if ((lineBreakCount += 1) >= 2) flushSegment();
  };
  const resetPrompt = () => {
    promptSegments.length = 0;
    currentParts = [];
    hasRequiredMarker = false;
    lineBreakCount = 0;
    isAfterChoice = true;
  };
  const visitNode = node => {
    if (node.nodeType === Node.TEXT_NODE) {
      appendText(node.textContent);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node;
    if (isHiddenElement(element)) return;
    if (element.tagName === "BR") {
      handleLineBreak();
      return;
    }
    const kind = getControlKind(element);
    if (kind && isVisibleControl(element)) {
      const resolvedPrompt = resolveControlPrompt(currentParts, hasRequiredMarker, promptSegments);
      controls.push({
        kind,
        element,
        prompt: resolvedPrompt.text,
        required: resolvedPrompt.required
      });
      if (kind === "radio" || kind === "checkbox") isAfterChoice = true;else resetPrompt();
      return;
    }
    if (element.childNodes.length === 0) {
      appendText(element.textContent);
      return;
    }
    for (const child of (element.tagName === "P" && (handleLineBreak(), handleLineBreak()), Array.from(element.childNodes))) visitNode(child);
    if (element.tagName === "P") {
      handleLineBreak();
      handleLineBreak();
    }
  };
  for (const childNode of Array.from(cell.childNodes)) visitNode(childNode);
  return controls;
}
function isLayoutContainerCell(cell) {
  const nestedFieldCells = Array.from(cell.querySelectorAll("td, th")).filter(nestedCell => !(!(nestedCell instanceof HTMLElement) || !isVisibleElement(nestedCell) || nestedCell.closest(".iCIMS_Forms_DateOnlyField")) && Array.from(nestedCell.querySelectorAll("input, select, textarea, .iCIMS_Forms_DateOnlyField")).some(control => !!(control instanceof HTMLElement && isVisibleControl(control)) && !!getControlKind(control)));
  if (nestedFieldCells.length === 0) return false;
  const visibleControls = Array.from(cell.querySelectorAll("input, select, textarea, .iCIMS_Forms_DateOnlyField")).filter(control => !!(control instanceof HTMLElement && isVisibleControl(control)) && !!getControlKind(control));
  return visibleControls.length > 1;
}
function getInlineFieldCells(root, options: Record<string, any> = {}) {
  const rootElement = root instanceof HTMLElement ? root : null;
  const cells = [...(rootElement?.matches("td, th") ? [rootElement] : []), ...Array.from(root.querySelectorAll("td, th"))];
  return cells.filter(cell => !(!isVisibleElement(cell) || cell.closest(".iCIMS_Forms_DateOnlyField") || cell.closest(DEPENDENT_GROUP_TABLE_SELECTOR) || isLayoutContainerCell(cell) || options.skipStructuredRows && cell.closest(".iCIMS_TableRow") || options.skipRepeatableSections && (isInRepeatableSection(cell) || isInExcludedCollectionGroup(cell))));
}
function createInlineSelectRule(label, required, select, labelHost) {
  const searchable = !!getFirstOrderedNode('./following-sibling::div[contains(@class, "dropdown-container")]', select);
  return createSelectRule(label, required, select, labelHost, {
    searchable
  });
}
function getInlineControlRules(root, options = {}) {
  const rules = [];
  for (const cell of getInlineFieldCells(root, options)) {
    const controls = collectInlineControls(cell);
    const handledElements = new Set();
    for (const control of controls) {
      if (handledElements.has(control.element)) continue;
      const controlPrompt = control.prompt;
      if (control.kind === "radio") {
        const radio = control.element;
        const radioGroupControls = controls.filter(candidate => {
          if (candidate.kind !== "radio") return false;
          const candidateElement = candidate.element;
          return radio.name ? candidateElement.name === radio.name : candidateElement === radio;
        });
        const radioGroupInputs = radioGroupControls.map(groupControl => groupControl.element);
        radioGroupInputs.forEach(groupRadio => handledElements.add(groupRadio));
        const radioRule = createRadioRule(controlPrompt || humanizeFieldName(radio.name || radio.id), radioGroupControls.some(groupControl => groupControl.required) || radioGroupInputs.some(isRequiredChoiceInput), radioGroupInputs, cell);
        if (radioRule) rules.push(radioRule);
        continue;
      }
      if (control.kind === "checkbox") {
        const checkbox = control.element;
        const paragraphGroup = getIcimsParagraphCheckboxGroup(checkbox);
        if (paragraphGroup) {
          paragraphGroup.inputs.forEach(paragraphInput => handledElements.add(paragraphInput));
          const paragraphRule = buildPacketCheckboxRule(paragraphGroup.inputs[0]);
          if (paragraphRule) rules.push(paragraphRule);
          continue;
        }
        const checkboxGroupControls = controls.filter(candidate => {
          if (candidate.kind !== "checkbox") return false;
          const candidateElement = candidate.element;
          return checkbox.name ? candidateElement.name === checkbox.name : candidateElement === checkbox;
        });
        const checkboxGroupInputs = checkboxGroupControls.map(groupControl => groupControl.element);
        checkboxGroupInputs.forEach(groupCheckbox => handledElements.add(groupCheckbox));
        if (isSignatureCheckbox(checkbox, controlPrompt)) continue;
        const checkboxRule = createCheckboxRule(controlPrompt || getInlineCheckboxLabel(checkbox), checkboxGroupControls.some(groupControl => groupControl.required) || checkboxGroupInputs.some(isRequiredChoiceInput), checkboxGroupInputs, cell);
        if (checkboxRule) rules.push(checkboxRule);
        continue;
      }
      handledElements.add(control.element);
      if (controlPrompt) {
        if (control.kind === "date") {
          const dateRule = createDateRule(controlPrompt, control.required || isRequiredControl(control.element), control.element, cell);
          if (dateRule) rules.push(dateRule);
          continue;
        }
        if (control.kind === "select") {
          const selectRule = createInlineSelectRule(controlPrompt, control.required || isRequiredControl(control.element), control.element, cell);
          if (selectRule) rules.push(selectRule);
          continue;
        }
        if (control.kind === "textarea") {
          const textareaRule = createTextRule(controlPrompt, control.required || isRequiredControl(control.element), control.element, cell);
          if (textareaRule) rules.push(textareaRule);
          continue;
        }
        if (control.kind === "text") {
          const textRule = createTextRule(controlPrompt, control.required || isRequiredControl(control.element), control.element, cell);
          if (textRule) rules.push(textRule);
        }
      }
    }
  }
  return rules;
}
function getInlineCheckboxLabel(checkbox) {
  const associatedLabel = getAssociatedLabelText(checkbox);
  if (associatedLabel) return associatedLabel.replace(/[:\uff1a]\s*$/, ""); // \uff1a = full-width :
  const choiceText = readChoiceText(checkbox, "checkbox");
  if (choiceText) return choiceText.replace(/[:\uff1a]\s*$/, ""); // \uff1a = full-width :
  const cell = checkbox.closest("td, th");
  return cell ? normalizeChoicePromptLabel(getTextBeforeChoice(cell, checkbox)) : "";
}
function getDependentGroupChoiceRules() {
  const dependentTables = Array.from(document.querySelectorAll(DEPENDENT_GROUP_TABLE_SELECTOR)).filter(dependentTable => dependentTable instanceof HTMLElement && isVisibleElement(dependentTable));
  const rules = [];
  for (const table of dependentTables) {
    const radios = Array.from(table.querySelectorAll<HTMLInputElement>('input[type="radio"][name]')).filter(radioInput => radioInput instanceof HTMLInputElement && isVisibleElement(radioInput));
    const radiosByName = new Map();
    for (const radio of radios) {
      const radioName = normalizeWhitespace(radio.name);
      if (!radioName) continue;
      const sameNameRadios = radiosByName.get(radioName) ?? [];
      sameNameRadios.push(radio);
      radiosByName.set(radioName, sameNameRadios);
    }
    for (const [groupName, groupRadios] of radiosByName.entries()) {
      const radioLabel = resolveRadioGroupLabel(groupRadios) || humanizeFieldName(groupName);
      const radioLabelHost = getChoiceLabelHost(groupRadios, table);
      const radioRule = createRadioRule(radioLabel, groupRadios.some(isRequiredChoiceInput), groupRadios, radioLabelHost);
      if (radioRule) rules.push(radioRule);
    }
    const checkboxes = Array.from(table.querySelectorAll('input[type="checkbox"]')).filter(checkboxInput => checkboxInput instanceof HTMLInputElement && isVisibleElement(checkboxInput));
    for (const checkbox of checkboxes) {
      const checkboxLabel = getInlineCheckboxLabel(checkbox);
      if (!checkboxLabel || isSignatureCheckbox(checkbox, checkboxLabel)) continue;
      const checkboxLabelHost = getChoiceLabelHost([checkbox], table);
      const checkboxRule = createCheckboxRule(checkboxLabel, isRequiredChoiceInput(checkbox), [checkbox], checkboxLabelHost);
      if (checkboxRule) rules.push(checkboxRule);
    }
  }
  return rules;
}
function createCompositeSectionRule(label, required, compositeRoot, labelHost, childRules, asDate = false) {
  if (!label || childRules.length <= 1) return null;
  const options = buildIcimsSectionOptionSummary(childRules, {
    includeDescription: true
  });
  return asDate ? createDateRule(label, required, compositeRoot, labelHost, options) : {
    type: FIELD_TYPE.SECTION,
    label,
    required,
    $input: compositeRoot,
    children: childRules,
    options
  };
}
function extractRadioRule(context) {
  if (!context.supportsRadio) return null;
  const radios = Array.from(context.root.querySelectorAll('input[type="radio"]')).filter(radio => isVisibleIcimsElement(radio));
  if (radios.length === 0) return null;
  const firstRadio = radios[0];
  const groupRadios = firstRadio.name ? radios.filter(radio => radio.name === firstRadio.name) : radios;
  return createRadioRule(context.resolveLabel(firstRadio), context.required, groupRadios, context.labelHost);
}
function extractCheckboxRule(context) {
  if (!context.supportsCheckbox) return null;
  const checkboxes = Array.from(context.root.querySelectorAll('input[type="checkbox"]')).filter(checkbox => isVisibleIcimsElement(checkbox));
  if (checkboxes.length === 0) return null;
  const label = context.resolveLabel(checkboxes[0]) || readChoiceText(checkboxes[0], "checkbox");
  return createCheckboxRule(label, context.required, checkboxes, context.labelHost);
}
function extractDateRule(context) {
  if (!context.supportsDate) return null;
  const dateField = context.root.querySelector(".iCIMS_Forms_DateOnlyField");
  if (!dateField || !isVisibleIcimsElement(dateField)) return null;
  const dateControl = dateField.querySelector("select, input") ?? dateField;
  return createDateRule(context.resolveLabel(dateControl, true), context.required, dateField, context.labelHost);
}
function extractCompositeRule(context) {
  if (!context.supportsComposite) return null;
  const compositeRoot = context.getCompositeRoot?.() ?? context.root;
  if (!compositeRoot || !isVisibleIcimsElement(compositeRoot)) return null;
  const childRules = extractCompositeChildRules(compositeRoot, context.labelHost, context.required);
  if (childRules.length <= 1) return null;
  const firstControl = compositeRoot.querySelector("select, input") ?? compositeRoot;
  const label = context.resolveLabel(firstControl, context.compositeAsDate);
  return createCompositeSectionRule(label, context.required, compositeRoot, context.labelHost, childRules, context.compositeAsDate);
}
function isUsableSelect(select) {
  if (select.matches(":disabled") || select.getAttribute("aria-disabled") === "true") return false;
  if (isVisibleIcimsElement(select)) return true;
  if (!select.id || select.getAttribute("icimsdropdown-enabled") !== "1" || select.closest('[hidden], [inert], [aria-hidden="true"], .iCIMS_NoDisplay')) return false;
  const dropdownSelect = select.nextElementSibling;
  const dropdownContainer = dropdownSelect?.nextElementSibling;
  return !!dropdownSelect && dropdownSelect.id === `${select.id}_icimsDropdown` && dropdownSelect.matches(".dropdown-select") && dropdownSelect.getAttribute("aria-disabled") !== "true" && !!dropdownContainer?.matches(".dropdown-container") && isVisibleIcimsElement(dropdownSelect);
}
function extractSelectRule(context) {
  const select = Array.from(context.root.querySelectorAll("select")).find(candidate => isUsableSelect(candidate));
  if (!select) return null;
  const label = context.resolveLabel(select);
  const searchable = context.detectSearchSelect?.(select) ?? false;
  return createSelectRule(label, context.required, select, context.labelHost, {
    searchable
  });
}
function extractTextRule(context) {
  const textarea = Array.from(context.root.querySelectorAll("textarea")).find(candidate => isVisibleIcimsElement(candidate));
  if (textarea) return createTextRule(context.resolveLabel(textarea), context.required, textarea, context.labelHost);
  const input = Array.from(context.root.querySelectorAll("input")).find(candidate => !!(candidate instanceof HTMLInputElement && isVisibleIcimsElement(candidate)) && isIcimsTextLikeInputType(candidate.type));
  return input ? createTextRule(context.resolveLabel(input), context.required, input, context.labelHost) : null;
}
const HOST_RULE_EXTRACTORS = [extractRadioRule, extractCheckboxRule, extractDateRule, extractCompositeRule, extractSelectRule, extractTextRule];
function extractHostRule(context) {
  for (const extractor of HOST_RULE_EXTRACTORS) {
    const rule = extractor(context);
    if (rule) return rule;
  }
  return null;
}
function buildHostRule(host, labelConfig) {
  if (!isVisibleIcimsElement(host)) return null;
  const isRequired = !!host.querySelector('[aria-required="true"], [i_required="true"], .Field_Required, .iCIMS_Forms_RequiredField') || Array.from(host.querySelectorAll("input, select, textarea")).some(control => !!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement) && (control.required || control.getAttribute("aria-required") === "true" || control.getAttribute("i_required") === "true" || control.classList.contains("iCIMS_Forms_RequiredField")));
  return extractHostRule({
    root: host,
    labelHost: host,
    required: isRequired,
    supportsCheckbox: labelConfig.supportsCheckbox,
    supportsComposite: labelConfig.supportsComposite,
    supportsDate: labelConfig.supportsDate,
    supportsRadio: labelConfig.supportsRadio,
    getCompositeRoot: () => host.querySelector(".iCIMS_Table") ?? null,
    resolveLabel: (input, isDate = false) => resolveHostLabel(host, input ?? null, labelConfig, isDate)
  });
}
function buildSectionCellRule(cell) {
  return buildHostRule(cell, {
    getLabel: (host, input) => getHostLabel(host, input ?? host),
    normalizeLabel: normalizeLegacySectionLabel,
    supportsDate: true
  });
}
function collectRules(hosts, buildRule) {
  const rules = [];
  for (const host of hosts) {
    const rule = buildRule(host);
    if (rule) rules.push(rule);
  }
  return rules;
}
function getSectionRowRules(row) {
  return Array.from(row.cells).flatMap(cell => {
    const controls = Array.from(cell.querySelectorAll("input, select, textarea"));
    const nestedTables = Array.from(cell.querySelectorAll("table")).filter(table => table.parentElement?.closest("td, th") === cell && !table.closest(".iCIMS_Forms_DateOnlyField"));
    if (nestedTables.length > 0 && controls.length > 0 && controls.every(control => control.closest("td, th") !== cell) && !cell.querySelector(":scope > label")) return nestedTables.flatMap(nestedTable => Array.from(nestedTable.rows).flatMap(getSectionRowRules));
    const rule = buildSectionCellRule(cell);
    return rule ? [rule] : [];
  });
}
function getGroupLoopName(groupLoop) {
  return normalizeWhitespace(groupLoop.getAttribute("data-group-loop-name")).toLowerCase();
}
function normalizeGroupLoopLabel(groupLoop, label) {
  const normalizedLabel = normalizeLegacySectionLabel(label);
  const groupLoopName = getGroupLoopName(groupLoop);
  return matchesGroupLoopName(groupLoopName, "Education") && normalizedLabel === "Name" ? "School" : (matchesGroupLoopName(groupLoopName, "WorkExperience") || groupLoopName === "employment") && normalizedLabel === "Name" ? "Employer" : normalizedLabel;
}
function getGroupLoopCellLabel(cell) {
  const labelElement = cell.querySelector(":scope > label");
  return labelElement ? getVisibleText(labelElement).replace(/[:\uff1a]\s*$/, "") // \uff1a = full-width :
  : getVisibleText(cell, ".iForm_response, label[for], input, select, textarea, button").replace(/[:\uff1a]\s*$/,
  // \uff1a = full-width :
  "");
}
function buildGroupLoopCellRule(groupLoop, cell) {
  return buildHostRule(cell, {
    getLabel: host => getGroupLoopCellLabel(host),
    normalizeLabel: label => normalizeGroupLoopLabel(groupLoop, label),
    supportsRadio: true
  });
}
function getGroupLoopRowRules(groupLoop, row) {
  const cells = Array.from(row.children).filter(child => child instanceof HTMLElement && child.className.includes("cell"));
  return collectRules(cells, cell => buildGroupLoopCellRule(groupLoop, cell));
}
function getGroupLoopRules(groupLoop) {
  if (!getGroupLoopName(groupLoop)) return [];
  const rows = Array.from(groupLoop.children).filter(child => child instanceof HTMLElement && child.className.includes("row"));
  return rows.flatMap(row => getGroupLoopRowRules(groupLoop, row));
}
function extractSectionRules(section) {
  const infoRows = getOrderedNodes(".//div[contains(@class, 'iCIMS_TableRow') and .//div[contains(@class, 'iCIMS_InfoField')]]", section);
  if (infoRows.length > 0) return infoRows.map(infoRow => buildInfoRowRule(infoRow)).filter(Boolean);
  const groupLoopTables = section.matches("table.iCIMS_groupLoopTable") ? [section] : Array.from(section.querySelectorAll("table.iCIMS_groupLoopTable"));
  if (groupLoopTables.some(table => table.querySelector("td table, th table"))) return getInlineControlRules(section, {
    skipRepeatableSections: false,
    skipStructuredRows: true
  });
  const groupLoopRules = getGroupLoopRules(section);
  if (groupLoopRules.length > 0) return groupLoopRules;
  if (section.tagName.toLowerCase() !== "table") {
    const nestedGroupLoopTables = Array.from(section.querySelectorAll("table.iCIMS_groupLoopTable"));
    const tableRules = nestedGroupLoopTables.flatMap(table => Array.from(table.rows).flatMap(row => getSectionRowRules(row)));
    if (tableRules.length > 0) return tableRules;
  }
  const rows = Array.from(section.rows ?? []);
  const rowRules = rows.flatMap(row => getSectionRowRules(row));
  return rowRules.length > 0 ? rowRules : getInlineControlRules(section, {
    skipRepeatableSections: false,
    skipStructuredRows: true
  });
}
function extractCompositeChildRules(compositeRoot, labelHost, required) {
  const cells = getOrderedNodes(".//div[contains(@class, 'iCIMS_TableCell')]", compositeRoot);
  const rules = [];
  const salaryField = compositeRoot.querySelector(".iCIMS_Forms_SalaryField");
  const salaryPrefix = salaryField && compositeRoot.ownerDocument.querySelectorAll(".iCIMS_Forms_SalaryField").length > 1 ? getVisibleText(labelHost.querySelector("label")) : "";
  for (const cell of cells) {
    const labelElement = cell.querySelector("label");
    const cellLabel = getVisibleText(labelElement);
    const label = salaryPrefix && cellLabel ? `${salaryPrefix} - ${cellLabel}` : cellLabel;
    if (!label) continue;
    const select = cell.querySelector("select");
    if (select) {
      rules.push({
        type: FIELD_TYPE.SELECT_ORIGINAL,
        label: normalizeIcimsAddressTypeLabel(label, select),
        required,
        $label: labelHost,
        $input: select,
        options: extractIcimsSelectOptions(select)
      });
      continue;
    }
    const input = cell.querySelector('input[type="text"], input[type="number"]');
    if (input) rules.push({
      type: FIELD_TYPE.TEXT,
      label,
      required,
      $input: input,
      $label: labelHost
    });
  }
  return rules;
}
function buildInfoRowRule(row) {
  const infoField = row.querySelector("div.iCIMS_InfoField");
  if (!isVisibleElement(row) || !infoField) return null;
  const labels = getOrderedNodes(".//label", row);
  const label = getVisibleText(labels[0]);
  if (isEmpty(label)) return null;
  const formatHint = getVisibleText(labels[1]);
  const isRequired = !!getFirstOrderedNode(".//span[contains(@class, 'Field_Required')]", row);
  const infoData = row.querySelector("div.iCIMS_InfoData");
  if (!infoData) {
    const checkboxes = Array.from(infoField.querySelectorAll('input[type="checkbox"]')).filter(checkbox => isVisibleIcimsElement(checkbox) && !checkbox.matches(":disabled"));
    return createCheckboxRule(label, isRequired || checkboxes.some(isRequiredChoiceInput), checkboxes, infoField);
  }
  return extractHostRule({
    root: infoData,
    labelHost: infoField,
    required: !!isRequired,
    supportsComposite: true,
    supportsDate: true,
    getCompositeRoot: () => infoData,
    compositeAsDate: formatHint === "(Month / Day / Year)",
    detectSearchSelect: select => !!getFirstOrderedNode('./following-sibling::div[contains(@class, "dropdown-container")]', select),
    resolveLabel: (_control, isDate = false) => isDate ? normalizeDateLabel(label) : label
  });
}
export function normalizePhoneChildLabel(label) {
  const normalizedLabel = normalizeWhitespace(label).toLowerCase();
  return normalizedLabel === "type" || normalizedLabel.startsWith("type ") || normalizedLabel.startsWith("type -") ? "Phone Type" : normalizedLabel === "country code" || normalizedLabel === "phone country code" || normalizedLabel.startsWith("country code ") ? "Phone Country Code" : normalizedLabel === "number" || normalizedLabel.startsWith("number ") || normalizedLabel === "phone" || normalizedLabel.startsWith("phone ") ? "Phone Number" : label;
}
export function isPhoneCollectionLegend(legend) {
  const normalizedLegend = normalizeWhitespace(legend).toLowerCase();
  return /^phones?\b/.test(normalizedLegend) || /\bphone number\b/.test(normalizedLegend);
}
export function isPhoneCollectionGroup(legend, childLabels) {
  return !!isPhoneCollectionLegend(legend) || childLabels.some(childLabel => childLabel === "Phone Number" || childLabel === "Phone Country Code");
}
function buildPhoneCollectionRule(collectionGroup) {
  const rows = getOrderedNodes(".//div[contains(@class, 'iCIMS_TableRow')]", collectionGroup);
  const childRules = [];
  for (const row of rows) {
    const rule = buildInfoRowRule(row);
    if (rule) childRules.push({
      ...rule,
      label: normalizePhoneChildLabel(rule.label)
    });
  }
  if (childRules.length === 0) return null;
  const legend = normalizeWhitespace(collectionGroup.querySelector("legend")?.textContent);
  const isPhoneCollection = isPhoneCollectionGroup(legend, childRules.map(childRule => childRule.label));
  return (/^addresses?\b/i.test(legend) && console.info(`[IcimsAddressDebug] phone collection gate ${JSON.stringify({
    childRuleCount: childRules.length,
    isPhoneCollection,
    phoneNumberChildCount: childRules.filter(childRule => childRule.label === "Phone Number").length,
    phoneCountryCodeChildCount: childRules.filter(childRule => childRule.label === "Phone Country Code").length,
    phoneTypeChildCount: childRules.filter(childRule => childRule.label === "Phone Type").length
  })}`), isPhoneCollection) ? {
    type: FIELD_TYPE.SECTION,
    label: "Phones",
    required: childRules.some(childRule => childRule.required),
    $input: collectionGroup,
    children: childRules,
    options: buildIcimsSectionOptionSummary(childRules, {
      forceOptionsArray: true
    })
  } : null;
}
function getLegacyCellLabel(cell, input) {
  for (const childNode of Array.from(cell.childNodes)) {
    const hasControl = childNode instanceof HTMLElement && (childNode.matches("input, select, textarea") || !!childNode.querySelector("input, select, textarea"));
    if (hasControl) break;
    const text = getNodeVisibleText(childNode).replace(/[:\uff1a]\s*$/, ""); // \uff1a = full-width :
    if (text) return text;
  }
  if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement || input instanceof HTMLTextAreaElement) {
    const labelText = getAssociatedLabelText(input);
    if (labelText) return labelText.replace(/[:\uff1a]\s*$/, ""); // \uff1a = full-width :
  }
  return normalizeWhitespace(input ? getFieldLabel(input) : "").replace(/[:\uff1a]\s*$/, ""); // \uff1a = full-width :
}
function buildLegacyCellRule(cell) {
  return buildHostRule(cell, {
    getLabel: (host, input) => getLegacyCellLabel(host, input),
    supportsCheckbox: true,
    supportsComposite: true,
    supportsDate: true,
    supportsRadio: true
  });
}
function getLegacyGroupRules() {
  const fieldsets = Array.from(document.querySelectorAll("fieldset.group"));
  const visibleFieldsets = fieldsets.filter(fieldset => isVisibleElement(fieldset));
  const rules = [];
  for (const fieldset of visibleFieldsets) {
    const groupLoopNames = new Set(Array.from(fieldset.querySelectorAll(".icims_group_loop[data-group-loop-name]")).map(groupLoop => normalizeWhitespace(groupLoop.getAttribute("data-group-loop-name")).toLowerCase()).filter(Boolean));
    if (groupLoopNames.has("education") || groupLoopNames.has("workexperience") || groupLoopNames.has("employment") || groupLoopNames.has("workhistory")) continue;
    const rows = Array.from(fieldset.children).filter(child => child instanceof HTMLElement && child.classList.contains("row"));
    for (const row of rows) {
      const cells = Array.from(row.children).filter(child => child instanceof HTMLElement && child.classList.contains("cell") && !child.classList.contains("spacer"));
      for (const cell of cells) {
        const rule = buildLegacyCellRule(cell);
        if (rule) rules.push(rule);
      }
    }
  }
  return rules;
}
function extractQuestionPageRules() {
  const tableRows = getOrderedNodes("//div[contains(@class, 'iCIMS_TableRow')]", document);
  const rules = [];
  for (const row of tableRows) {
    if (isInRepeatableSection(row) || isInExcludedCollectionGroup(row)) continue;
    const rule = buildInfoRowRule(row);
    if (rule) rules.push(rule);
  }
  if (rules.length === 0) {
    const labeledControls = Array.from(document.querySelectorAll('tr select[aria-label], tr input[type="text"][aria-label]'));
    for (const control of labeledControls) {
      if (!(control instanceof HTMLElement) || control.offsetParent === null || isInRepeatableSection(control) || isInExcludedCollectionGroup(control)) continue;
      const label = getTableCellFieldLabel(control);
      if (!label) continue;
      const isRequired = control.getAttribute("aria-required") === "true" || control.getAttribute("i_required") === "true";
      if (control instanceof HTMLSelectElement) {
        rules.push({
          type: FIELD_TYPE.SELECT_ORIGINAL,
          label: normalizeIcimsAddressTypeLabel(label, control),
          required: isRequired,
          $label: control,
          $input: control,
          options: extractIcimsSelectOptions(control)
        });
        continue;
      }
      rules.push({
        type: FIELD_TYPE.TEXT,
        label,
        required: isRequired,
        $label: control,
        $input: control
      });
    }
  }
  appendUniqueRules(rules, getInlineControlRules(document, {
    skipRepeatableSections: true,
    skipStructuredRows: true
  }));
  appendUniqueRules(rules, getDependentGroupChoiceRules());
  const submitButton = getFirstOrderedNode(".//input[@type='submit' and @value=\"Submit Profile\"]");
  const submitText = submitButton ? submitButton.textContent?.trim() : "";
  return [rules, submitText];
}
function extractProfilePageRules() {
  const groups = getOrderedNodes("//*[@role='group']", document);
  const rules = [];
  const groupElements = groups.filter(node => node instanceof HTMLElement);
  const addressDebugStats = {
    seen: 0,
    skippedAsPhone: 0,
    skippedAsRepeatable: 0,
    skippedAsIgnored: 0,
    extracted: 0,
    extractReturnedEmpty: 0
  };
  for (const group of groups) {
    const groupElement = group;
    const subHeader = getFirstOrderedNode(".//h2[contains(@class, 'iCIMS_SubHeader') or @id=\"iCIMS_BasicProfilePane_Title\"]", group);
    if (!subHeader) continue;
    const sectionTitle = subHeader?.textContent?.trim();
    if (isEmpty(sectionTitle)) continue;
    if (isEducationSectionTitle(sectionTitle) || isEmploymentSectionTitle(sectionTitle)) {
      const sectionSnapshots = getSectionSnapshots(groupElement);
      if (sectionSnapshots.length > 0) {
        const infoRows = getOrderedNodes(".//div[contains(@class, 'iCIMS_TableRow') and .//div[contains(@class, 'iCIMS_InfoField')]]", groupElement);
        for (const infoRow of infoRows) {
          const isInSnapshot = sectionSnapshots.some(snapshot => snapshot.contains(infoRow));
          if (isInSnapshot) continue;
          const infoRowRule = buildInfoRowRule(infoRow);
          if (infoRowRule) rules.push(infoRowRule);
        }
      }
      continue;
    }
    const phoneCollectionGroups = new Set();
    let hasPhoneCollection = false;
    for (const collectionFieldset of Array.from(groupElement.querySelectorAll("fieldset.iCIMS_CollectionGroup"))) {
      const phoneRule = buildPhoneCollectionRule(collectionFieldset);
      if (phoneRule) {
        phoneCollectionGroups.add(collectionFieldset);
        if (!hasPhoneCollection) {
          hasPhoneCollection = true;
          rules.push(phoneRule);
        }
      }
    }
    const tableRows = getOrderedNodes(".//div[contains(@class, 'iCIMS_TableRow')]", groupElement);
    for (const tableRow of tableRows) {
      const collectionGroup = tableRow.closest("fieldset.iCIMS_CollectionGroup");
      const isAddressGroup = /^addresses?\b/i.test(normalizeWhitespace(collectionGroup?.querySelector("legend")?.textContent));
      if (isAddressGroup) addressDebugStats.seen += 1;
      if (collectionGroup && phoneCollectionGroups.has(collectionGroup)) {
        if (isAddressGroup) addressDebugStats.skippedAsPhone += 1;
        continue;
      }
      if (isInRepeatableSection(tableRow)) {
        if (isAddressGroup) addressDebugStats.skippedAsRepeatable += 1;
        continue;
      }
      if (isInExcludedCollectionGroup(tableRow)) {
        if (isAddressGroup) addressDebugStats.skippedAsIgnored += 1;
        continue;
      }
      const rowRule = buildInfoRowRule(tableRow);
      if (rowRule) {
        if (isAddressGroup) addressDebugStats.extracted += 1;
        rules.push(rowRule);
      } else if (isAddressGroup) addressDebugStats.extractReturnedEmpty += 1;
    }
  }
  const profileRows = Array.from(document.querySelectorAll(".iCIMS_TableRow"));
  for (const profileRow of profileRows) {
    if (!profileRow.closest(".iCIMS_ProfileFormTable") || groupElements.some(groupElement => groupElement.contains(profileRow)) || isInRepeatableSection(profileRow) || isInExcludedCollectionGroup(profileRow)) continue;
    const profileRowRule = buildInfoRowRule(profileRow);
    if (profileRowRule) rules.push(profileRowRule);
  }
  const submitButton = getFirstOrderedNode(".//input[@type='submit' and @value=\"Submit Profile\"]");
  const submitText = submitButton ? submitButton.textContent?.trim() : "";
  if (addressDebugStats.seen > 0) console.info(`[IcimsAddressDebug] profile row gate ${JSON.stringify(addressDebugStats)}`);
  return [rules, submitText];
}
function getSelectedOptionText(select) {
  const selectedOption = select.selectedOptions?.[0] ?? select.options?.[select.selectedIndex] ?? null;
  if (!selectedOption) return "";
  const optionText = normalizeWhitespace(selectedOption.text);
  const optionValue = normalizeWhitespace(selectedOption.value);
  return !optionText || optionValue === "0" || /make a selection/i.test(optionText) ? "" : optionText;
}
function readSelectValue(select) {
  if (select.multiple) return Array.from(select.selectedOptions ?? []).filter(option => !option.disabled && !option.parentElement?.matches("optgroup:disabled") && !isIcimsPlaceholderSelectOptionText(option.text)).map(option => normalizeWhitespace(option.text)).filter(Boolean);
  const selectedText = getSelectedOptionText(select);
  if (selectedText) return selectedText;
  const dropdownText = normalizeWhitespace(select.nextElementSibling?.textContent);
  if (dropdownText && !/make a selection/i.test(dropdownText)) return dropdownText;
  const rawValue = normalizeWhitespace(select.value);
  return rawValue === "0" ? "" : rawValue;
}
function readDateValue(dateField) {
  const dateControls = getIcimsDateControls(dateField);
  if (!dateControls) return "";
  const {
    monthSelect,
    daySelect,
    yearInput
  } = dateControls;
  const monthOption = monthSelect?.selectedOptions?.[0] ?? monthSelect?.options?.[monthSelect.selectedIndex] ?? null;
  const dayOption = daySelect?.selectedOptions?.[0] ?? daySelect?.options?.[daySelect.selectedIndex] ?? null;
  const month = getMonthNumber(monthOption?.value || monthOption?.text || "");
  const day = padDatePart(normalizeWhitespace(dayOption?.value || dayOption?.text || ""));
  const year = normalizeWhitespace(yearInput?.value);
  return !/^\d{4}$/.test(year) || monthSelect && (!month || Number(month) < 1 || Number(month) > 12) || daySelect && (!/^\d{2}$/.test(day) || Number(day) < 1 || Number(day) > 31) ? "" : [year, month, day].filter(Boolean).join("-");
}
function readCheckboxValue(rule) {
  const checkboxes = (rule.$checkboxs ?? []).filter(checkbox => checkbox instanceof HTMLInputElement);
  return checkboxes.length === 0 ? "" : checkboxes.length === 1 ? checkboxes[0].checked ? "true" : "" : checkboxes.map((checkbox, index) => checkbox.checked ? normalizeWhitespace(rule.options?.[index] || checkbox.value || checkbox.getAttribute("aria-label")) : "").filter(Boolean);
}
function readRuleValue(rule) {
  switch (rule.type) {
    case FIELD_TYPE.TEXT:
      return normalizeWhitespace(rule.$input?.value);
    case FIELD_TYPE.SELECT:
    case FIELD_TYPE.SELECT_ORIGINAL:
      return readSelectValue(rule.$input);
    case FIELD_TYPE.DATE:
      return readDateValue(rule.$input);
    case FIELD_TYPE.CHECKBOX:
      return readCheckboxValue(rule);
    case FIELD_TYPE.RADIOGROUP:
      {
        const radioRule = rule;
        const anchorRadio = radioRule.$input instanceof HTMLInputElement ? radioRule.$input : null;
        const radios = Array.from(radioRule.$radioParent?.querySelectorAll('input[type="radio"]') ?? []);
        const groupRadios = anchorRadio?.name ? radios.filter(radio => radio.name === anchorRadio.name) : radios;
        const checkedIndex = groupRadios.findIndex(radio => radio.checked);
        if (checkedIndex < 0) return "";
        return normalizeWhitespace(radioRule.options?.[checkedIndex] || groupRadios[checkedIndex]?.value);
      }
    case FIELD_TYPE.SECTION:
      return buildValueMap(rule.children ?? []);
    default:
      return "";
  }
}
function buildValueMap(rules) {
  const values = {};
  for (const rule of rules) values[rule.label] = readRuleValue(rule);
  return values;
}
function getRuleAttributeHost(rule) {
  const input = rule.$input;
  return input && typeof input.getAttribute === "function" && typeof input.setAttribute === "function" ? input : null;
}
function resolveEducationSnapshotIndex(rowElement, index, options) {
  if (!options.markEducationRows && !options.includeEducationSnapshotIndex) return null;
  let indexAttribute = rowElement?.getAttribute(ICIMS_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE);
  if (options.markEducationRows && rowElement) {
    indexAttribute = String(index);
    rowElement.setAttribute(ICIMS_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE, indexAttribute);
  }
  if (!options.includeEducationSnapshotIndex || !indexAttribute) return null;
  const snapshotIndex = Number(indexAttribute);
  return Number.isInteger(snapshotIndex) && snapshotIndex >= 0 ? snapshotIndex : null;
}
function buildEducationSnapshot(rule, index, options) {
  const snapshot = buildValueMap(rule.children ?? []);
  const rowElement = getRuleAttributeHost(rule);
  const snapshotIndex = resolveEducationSnapshotIndex(rowElement, index, options);
  const educationTrace = rowElement ? getEducationTraceForRow(rowElement, {
    attributes: ICIMS_EDUCATION_TRACE_ATTRIBUTES,
    includeEducationTrace: options.includeEducationTrace,
    markEducationRows: options.markEducationRows,
    runId: options.educationTraceRunId,
    snapshotIndex: index
  }) : null;
  if (snapshotIndex !== null) snapshot[ICIMS_EDUCATION_SNAPSHOT_INDEX_KEY] = snapshotIndex;
  if (educationTrace) snapshot[EDUCATION_TRACE_KEY] = educationTrace;
  return snapshot;
}
function flattenSectionRules(rules) {
  return rules.flatMap(rule => rule.type === FIELD_TYPE.SECTION && Array.isArray(rule.children) ? flattenSectionRules(rule.children) : [rule]);
}
function buildFormSnapshot(rules, options = {}) {
  const snapshot: Record<string, any> = {};
  const educationSnapshots = [];
  const employmentSnapshots = [];
  for (const rule of flattenSectionRules(rules)) {
    if (rule.type === FIELD_TYPE.EDUCATION) {
      educationSnapshots.push(buildEducationSnapshot(rule, educationSnapshots.length, options));
      continue;
    }
    if (rule.type === FIELD_TYPE.EMPLOYMENT) {
      employmentSnapshots.push(buildValueMap(rule.children ?? []));
      continue;
    }
    snapshot[rule.label] = readRuleValue(rule);
  }
  if (educationSnapshots.length > 0) snapshot.education = educationSnapshots;
  if (employmentSnapshots.length > 0) snapshot.employment = employmentSnapshots;
  return snapshot;
}
function getPacketPageRules() {
  return mergeRepeatableSectionRules(getPacketFormRules());
}
function getProfilePageRules() {
  const [profileRules] = extractProfilePageRules();
  return mergeRepeatableSectionRules(profileRules);
}
function getQuestionPageRules() {
  let [questionRules] = extractQuestionPageRules();
  if (questionRules.length === 0) questionRules = getLegacyGroupRules();
  return mergeRepeatableSectionRules(questionRules);
}
function getLegacyPageRules() {
  const legacyRules = getLegacyGroupRules();
  return mergeRepeatableSectionRules(legacyRules);
}
function getDefaultPageRules() {
  const rules = getLabeledCellRules();
  appendUniqueRules(rules, getInlineControlRules(document, {
    skipRepeatableSections: true,
    skipStructuredRows: true
  }));
  appendUniqueRules(rules, getDependentGroupChoiceRules());
  return mergeRepeatableSectionRules(rules);
}
function getComboRuleKey(rule) {
  const normalizedLabel = normalizeIcimsRuleLabel(rule.label).toLowerCase();
  if (!normalizedLabel) return "";
  const input = rule.$input;
  const inputId = normalizeWhitespace(input?.id || input?.getAttribute?.("id"));
  const inputName = normalizeWhitespace(input?.name || input?.getAttribute?.("name"));
  return JSON.stringify([normalizedLabel, rule.type, inputId ? `id:${inputId}` : inputName ? `name:${inputName}` : ""]);
}
function getNormalizedRuleOptions(rule) {
  const options = rule.options;
  return Array.isArray(options) ? options.map(option => typeof option === "string" ? normalizeIcimsWhitespace(option) : "").filter(option => option && !isIcimsPlaceholderSelectOptionText(option)).map(option => option.toLowerCase()) : [];
}
function isSelectRule(rule) {
  return rule.type === FIELD_TYPE.SELECT || rule.type === FIELD_TYPE.SELECT_ORIGINAL;
}
function isChoiceRule(rule) {
  return rule.type === FIELD_TYPE.CHECKBOX || rule.type === FIELD_TYPE.RADIOGROUP;
}
function flattenComboRules(rules) {
  const flatRules = [];
  for (const rule of rules) if (rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) {
    if (rule.type === FIELD_TYPE.SECTION && Array.isArray(rule.children)) {
      flatRules.push(...rule.children);
      continue;
    }
    flatRules.push(rule);
  }
  return flatRules;
}
function collectChoiceOptions(rules) {
  const choiceOptions = new Set();
  for (const rule of rules) if (isChoiceRule(rule)) for (const option of getNormalizedRuleOptions(rule)) choiceOptions.add(option);
  return choiceOptions;
}
function haveSelectOptionsChanged(previousRule, nextRule) {
  if (!isSelectRule(previousRule) || !isSelectRule(nextRule)) return false;
  const previousOptions = getNormalizedRuleOptions(previousRule);
  const nextOptions = getNormalizedRuleOptions(nextRule);
  return nextOptions.length !== 0 && (previousOptions.length === 0 || previousOptions.length !== nextOptions.length || nextOptions.some((option, index) => option !== previousOptions[index]));
}
export function getIcimsComboQuestionRules(previousRules, currentRules) {
  const rulesByKey = new Map();
  const previousFlatRules = flattenComboRules(excludeIcimsDisabledRules(previousRules));
  const previousChoiceOptions = collectChoiceOptions(previousFlatRules);
  const newRules = [];
  for (const rule of previousFlatRules) {
    const ruleKey = getComboRuleKey(rule);
    if (ruleKey && !rulesByKey.has(ruleKey)) rulesByKey.set(ruleKey, rule);
  }
  for (const currentRule of flattenComboRules(excludeIcimsDisabledRules(currentRules))) {
    const currentKey = getComboRuleKey(currentRule);
    if (!currentKey) continue;
    const existingRule = rulesByKey.get(currentKey);
    if (!existingRule) {
      if (previousChoiceOptions.has(normalizeIcimsRuleLabel(currentRule.label).toLowerCase())) continue;
      rulesByKey.set(currentKey, currentRule);
      newRules.push(currentRule);
      continue;
    }
    if (haveSelectOptionsChanged(existingRule, currentRule)) {
      rulesByKey.set(currentKey, currentRule);
      newRules.push(currentRule);
    }
  }
  return newRules;
}
export function excludeIcimsDisabledRules(rules) {
  return rules.flatMap(rule => {
    const input = rule.$input;
    if (input?.disabled === true || input?.matches?.(":disabled") || input?.getAttribute?.("aria-disabled") === "true") return [];
    if (rule.type === FIELD_TYPE.SECTION && Array.isArray(rule.children)) {
      const enabledChildren = excludeIcimsDisabledRules(rule.children);
      if (!enabledChildren.length) return [];
      if (enabledChildren.length !== rule.children.length || enabledChildren.some((child, index) => child !== rule.children[index])) return [{
        ...rule,
        children: enabledChildren,
        options: buildIcimsSectionOptionSummary(enabledChildren, {
          includeDescription: true,
          forceOptionsArray: true
        })
      }];
    }
    return [rule];
  });
}
function getPrecedingParagraphLabel(currencyField) {
  const previousParagraph = currencyField.previousElementSibling;
  return previousParagraph?.tagName !== "P" || previousParagraph.querySelector("input, select, textarea") || !isVisibleElement(previousParagraph) ? "" : getVisibleText(previousParagraph);
}
function getCurrencyFieldRules() {
  const rules = [];
  for (const currencyField of document.querySelectorAll(".iCIMS_Forms_CurrencyField")) {
    if (!isVisibleElement(currencyField) || isInRepeatableSection(currencyField)) continue;
    const cell = currencyField.closest("td, th");
    const label = getVisibleText(cell, "input,select,textarea,.iCIMS_Forms_CurrencyField") || getPrecedingParagraphLabel(currencyField);
    if (!label) continue;
    const currencySelect = currencyField.querySelector('select[id$="_Currency"]');
    const amountInput = currencyField.querySelector('input[validatesalaryamnt="true"]');
    if (currencySelect) {
      const currencyRule = createSelectRule(`${label} - Currency`, isIcimsRequired(currencySelect), currencySelect, currencyField);
      if (currencyRule) rules.push(currencyRule);
    }
    if (amountInput) {
      const amountRule = createTextRule(`${label} - Amount (Numbers only)`, isIcimsRequired(amountInput), amountInput, currencyField);
      if (amountRule) rules.push(amountRule);
    }
  }
  return rules;
}
export function extractRules() {
  const pageType = detectIcimsPageType();
  const rules = pageType ? PAGE_TYPE_RULE_EXTRACTORS[pageType]() : getDefaultPageRules();
  const countyInput = document.querySelector('[id$="PersonProfileFields.AddressCounty"]');
  if (countyInput) {
    const relabelStateFields = levelRules => {
      for (const rule of levelRules) {
        if (rule.label === "County" && rule.$input?.id?.endsWith("PersonProfileFields.AddressState")) rule.label = "State/Province";
        if ("children" in rule && Array.isArray(rule.children)) relabelStateFields(rule.children);
      }
    };
    relabelStateFields(rules);
  }
  const scopeRuleLabels = levelRules => {
    for (const rule of levelRules) {
      if (rule.$input && !/^(Employment \d+|High School|College|Graduate School|Business School|Other School) - /.test(rule.label)) {
        rule.label = scopeIcimsPortalLocationLabel(rule.label, rule.$input);
        rule.label = scopeIcimsReferenceLabel(rule.label, rule.$input);
      }
      if ("children" in rule && Array.isArray(rule.children)) scopeRuleLabels(rule.children);
    }
  };
  scopeRuleLabels(rules);
  const currencyRules = getCurrencyFieldRules();
  const currencyInputs = new Set(currencyRules.map(rule => rule.$input));
  const enabledRules = excludeIcimsDisabledRules(excludeIcimsCreateLoginCredentialRules([...rules.filter(rule => !currencyInputs.has(rule.$input)), ...currencyRules]));
  return excludeIcimsSsnRules(applyIcimsUSStateCandidates(enabledRules));
}
export function getFormSnapshot(rules = extractRules(), options = {}) {
  return buildFormSnapshot(rules, options);
}
export function getEducationRules() {
  return getSectionRules(EDUCATION_SECTION_CONFIG);
}
export function getExperienceRules() {
  return getSectionRules(EMPLOYMENT_SECTION_CONFIG);
}
