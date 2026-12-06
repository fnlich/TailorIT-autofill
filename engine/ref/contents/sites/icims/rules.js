var IcimsPageType,
  parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "IcimsPageType", () => IcimsPageType),
  parcelHelpers.export(exports, "detectIcimsPageType", () => detectIcimsPageType),
  parcelHelpers.export(exports, "EDUCATION_CONTAINER_XPATH", () => EDUCATION_CONTAINER_XPATH),
  parcelHelpers.export(exports, "EMPLOYMENT_CONTAINER_XPATH", () => EMPLOYMENT_CONTAINER_XPATH),
  parcelHelpers.export(exports, "SECTION_SNAPSHOT_XPATH", () => SECTION_SNAPSHOT_XPATH),
  parcelHelpers.export(
    exports,
    "LEGACY_SECTION_SNAPSHOT_XPATH",
    () => LEGACY_SECTION_SNAPSHOT_XPATH
  ),
  parcelHelpers.export(exports, "EDUCATION_ADD_BUTTON_XPATH", () => EDUCATION_ADD_BUTTON_XPATH),
  parcelHelpers.export(
    exports,
    "EMPLOYMENT_ADD_BUTTON_XPATH",
    () => EMPLOYMENT_ADD_BUTTON_XPATH
  ),
  parcelHelpers.export(
    exports,
    "EDUCATION_REMOVE_BUTTON_XPATH",
    () => EDUCATION_REMOVE_BUTTON_XPATH
  ),
  parcelHelpers.export(
    exports,
    "EMPLOYMENT_REMOVE_BUTTON_XPATH",
    () => EMPLOYMENT_REMOVE_BUTTON_XPATH
  ),
  parcelHelpers.export(exports, "normalizeWhitespace", () => normalizeWhitespace),
  parcelHelpers.export(exports, "getSectionSnapshots", () => getSectionSnapshots),
  parcelHelpers.export(
    exports,
    "getEducationSectionContainer",
    () => getEducationSectionContainer
  ),
  parcelHelpers.export(
    exports,
    "getEmploymentSectionContainer",
    () => getEmploymentSectionContainer
  ),
  parcelHelpers.export(
    exports,
    "getEducationSectionSnapshots",
    () => getEducationSectionSnapshots
  ),
  parcelHelpers.export(
    exports,
    "getExperienceSectionSnapshots",
    () => getExperienceSectionSnapshots
  ),
  parcelHelpers.export(exports, "getTrailingTextAfterNode", () => getTrailingTextAfterNode),
  parcelHelpers.export(exports, "readChoiceText", () => readChoiceText),
  parcelHelpers.export(
    exports,
    "getIcimsEmailPhoneCountryWidget",
    () => getIcimsEmailPhoneCountryWidget
  ),
  parcelHelpers.export(exports, "normalizePhoneChildLabel", () => normalizePhoneChildLabel),
  parcelHelpers.export(exports, "isPhoneCollectionLegend", () => isPhoneCollectionLegend),
  parcelHelpers.export(exports, "isPhoneCollectionGroup", () => isPhoneCollectionGroup),
  parcelHelpers.export(exports, "getIcimsComboQuestionRules", () => getIcimsComboQuestionRules),
  parcelHelpers.export(exports, "excludeIcimsDisabledRules", () => excludeIcimsDisabledRules),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(exports, "getEducationRules", () => getEducationRules),
  parcelHelpers.export(exports, "getExperienceRules", () => getExperienceRules);
var _paragraphCheckbox = require("./paragraph-checkbox"),
  _referenceFields = require("./reference-fields"),
  _ssn = require("./ssn"),
  _portalLocation = require("./portal-location"),
  _lodashEs = require("lodash-es"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _educationItemTrace = require("../education-item-trace"),
  _answer = require("./answer"),
  _createLogin = require("./create-login"),
  _stateCandidates = require("./state-candidates"),
  _snapshotAlignment = require("./snapshot-alignment"),
  _utils = require("./utils");
!function (IcimsPageType) {
  IcimsPageType.EMAIL_ENTRY = "email-entry",
    IcimsPageType.PACKET = "packet",
    IcimsPageType.PROFILE = "profile",
    IcimsPageType.QUESTION = "question",
    IcimsPageType.LEGACY = "legacy"
}(IcimsPageType || (IcimsPageType = {}));
let PAGE_TYPE_SELECTORS = [
  [IcimsPageType.EMAIL_ENTRY, 'form#enterEmailForm input[type="email"]'],
  [
    IcimsPageType.PACKET,
    'form.iCIMS_FormMainStyle input[name="form"][value*="template"], form.iCIMS_FormMainStyle input[name="isPacket"][value="1"], form.iCIMS_FormMainStyle:has(input[name="form"]):has([id^="icims_f_"])'
  ],
  [
    IcimsPageType.PROFILE,
    "[role='group'] h2.iCIMS_SubHeader, [role='group'] #iCIMS_BasicProfilePane_Title"
  ],
  [IcimsPageType.QUESTION, ".iCIMS_TableRow, table.iCIMS_dependentGroupTable"],
  [IcimsPageType.LEGACY, "fieldset.group"]
];
function detectIcimsPageType() {
  for (let[pageType, selector]of PAGE_TYPE_SELECTORS)
    if (document.querySelector(selector)) return pageType;
  return null
}
let PAGE_TYPE_RULE_EXTRACTORS = {
    [IcimsPageType.EMAIL_ENTRY]: getEmailEntryRules,
    [IcimsPageType.PACKET]: getPacketPageRules,
    [IcimsPageType.PROFILE]: getProfilePageRules,
    [IcimsPageType.QUESTION]: getQuestionPageRules,
    [IcimsPageType.LEGACY]: getLegacyPageRules
  },
  EDUCATION_ADD_MORE_PREDICATE = `@role="button" and ${(0, _xpath.getXpathContainsText)("add more")} and ${(0, _xpath.getXpathContainsText)("education")}`,
  EDUCATION_CONTAINER_XPATH = `//div[@role="group" and child::h2[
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
]] | //a[${EDUCATION_ADD_MORE_PREDICATE}]/ancestor::div[contains(@class, 'iCIMS_CollectionContainer')][1]/parent::*`,
  EMPLOYMENT_CONTAINER_XPATH = `//div[@role="group" and child::h2[
  (
    contains(
      translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
      'experience'
    )
    or contains(
      translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
      'employment'
    )
    or contains(
      translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
      'work history'
    )
  )
  and not(
    contains(
      translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
      'preference'
    )
  )
]]`,
  SECTION_SNAPSHOT_XPATH = ".//fieldset[contains(@class, 'iCIMS_CollectionGroup')]",
  LEGACY_SECTION_SNAPSHOT_XPATH = ".//table[contains(@class, 'iCIMS_groupLoopTable')] | .//div[contains(@class, 'icims_group_loop') and @data-group-loop-name]",
  GROUP_LOOP_NAME_ALIASES = {
    Education: ["education", "education_gl"],
    WorkExperience: [
      "workexperience", "workexperience_gl", "workexperience_sync", "employment", "employment_gl",
      "workhistory", "workhistory_gl", "employer", "employer_gl", "employers", "employers_gl"
    ]
  };
function buildGroupLoopNameCondition(expression, aliasKey) {
  let normalizedExpression = `translate(normalize-space(${expression}), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ_- ', 'abcdefghijklmnopqrstuvwxyz')`;
  return GROUP_LOOP_NAME_ALIASES[aliasKey].map(alias => `${normalizedExpression}='${alias.replace(/[_ -]/g, "")}'`)
    .join(" or ")
}
let EDUCATION_GROUP_LOOP_CONDITION = buildGroupLoopNameCondition("@data-group-loop", "Education"),
  WORK_EXPERIENCE_GROUP_LOOP_CONDITION = buildGroupLoopNameCondition("@data-group-loop", "WorkExperience"),
  EDUCATION_ADD_BUTTON_XPATH = `.//a[${EDUCATION_ADD_MORE_PREDICATE}] | .//input[@type='submit' and (${EDUCATION_GROUP_LOOP_CONDITION}) and contains(@class, 'group-loop-add')]`,
  EMPLOYMENT_ADD_BUTTON_XPATH = `.//a[@role="button" and contains(text(), "Add More")] | .//input[@type='submit' and (${WORK_EXPERIENCE_GROUP_LOOP_CONDITION}) and contains(@class, 'group-loop-add')]`,
  EDUCATION_REMOVE_BUTTON_XPATH = `.//div[contains(@class, 'RemoveButton')]//a[@role='button'] | .//input[@type='submit' and (${EDUCATION_GROUP_LOOP_CONDITION}) and contains(@class, 'group-loop-remove')]`,
  EMPLOYMENT_REMOVE_BUTTON_XPATH = `.//div[contains(@class, 'RemoveButton')]//a[@role='button'] | .//input[@type='submit' and (${WORK_EXPERIENCE_GROUP_LOOP_CONDITION}) and contains(@class, 'group-loop-remove')]`,
  PACKET_FORM_SELECTOR = "form.iCIMS_FormMainStyle",
  DEPENDENT_GROUP_TABLE_SELECTOR = "table.iCIMS_dependentGroupTable",
  UPPERCASE_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  LOWERCASE_LETTERS = "abcdefghijklmnopqrstuvwxyz",
  LEGACY_EDUCATION_SECTION_XPATH = `//table[
  contains(@class, 'iCIMS_groupLoopTable')
  and (
    contains(translate(@id, '${UPPERCASE_LETTERS}', '${LOWERCASE_LETTERS}'), 'education')
    or contains(translate(@id, '${UPPERCASE_LETTERS}', '${LOWERCASE_LETTERS}'), 'school')
  )
] | //div[
  contains(@class, 'icims_group_loop')
  and (
    translate(@data-group-loop-name, '${UPPERCASE_LETTERS}', '${LOWERCASE_LETTERS}') = 'education'
    or translate(@data-group-loop-name, '${UPPERCASE_LETTERS}', '${LOWERCASE_LETTERS}') = 'education_gl'
  )
]`,
  LEGACY_EMPLOYMENT_SECTION_XPATH = `//table[
  contains(@class, 'iCIMS_groupLoopTable')
  and (
    contains(translate(@id, '${UPPERCASE_LETTERS}', '${LOWERCASE_LETTERS}'), 'workexperience')
    or contains(translate(@id, '${UPPERCASE_LETTERS}', '${LOWERCASE_LETTERS}'), 'employment')
    or contains(translate(@id, '${UPPERCASE_LETTERS}', '${LOWERCASE_LETTERS}'), 'workhistory')
    or translate(@id, '${UPPERCASE_LETTERS}', '${LOWERCASE_LETTERS}') = 'tablecontainer_employer'
    or starts-with(translate(@id, '${UPPERCASE_LETTERS}', '${LOWERCASE_LETTERS}'), 'tablecontainer_employer_')
  )
] | //div[
  contains(@class, 'icims_group_loop')
  and (
    ${buildGroupLoopNameCondition("@data-group-loop-name", "WorkExperience")}
  )
]`,
  normalizeWhitespace = _utils.normalizeIcimsWhitespace,
  NON_CONTENT_TAGS = new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT"]);
function hasInlineHiddenStyle(element) {
  let inlineStyle = element.getAttribute("style") ?? "";
  if (/display\s*:\s*none/i.test(inlineStyle) || /visibility\s*:\s*hidden/i.test(inlineStyle)) return true;
  let style = element.style;
  return style?.display === "none" || style?.visibility === "hidden"
}
function isHiddenElement(element) {
  let tagName = element.tagName?.toUpperCase();
  if (tagName && NON_CONTENT_TAGS.has(tagName)) return true;
  let hasHiddenAttribute = "function" == typeof element.hasAttribute && element.hasAttribute("hidden");
  return hasHiddenAttribute
    || "true" === element.getAttribute("aria-hidden")
    || element.classList.contains("iCIMS_NoDisplay")
    || hasInlineHiddenStyle(element)
}
function removeHiddenElements(root) {
  Array.from(root.querySelectorAll("*"))
    .forEach(element => {
      element instanceof HTMLElement && isHiddenElement(element) && element.remove()
    })
}
function getVisibleText(node, excludeSelector = "") {
  if (!node) return "";
  if ("function" != typeof node.cloneNode) return normalizeWhitespace(node.textContent);
  let clone = node.cloneNode(true);
  return removeHiddenElements(clone),
    excludeSelector && clone.querySelectorAll(excludeSelector).forEach(excludedElement => {
      excludedElement.remove()
    }),
    normalizeWhitespace(clone.textContent)
}
function getNodeVisibleText(node) {
  if (!node) return "";
  if (node.nodeType === Node.TEXT_NODE) return normalizeWhitespace(node.textContent);
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  let element = node;
  return isHiddenElement(element) ? "" : getVisibleText(element)
}
function isEducationSectionTitle(title) {
  let normalizedTitle = normalizeWhitespace(title).toLowerCase();
  return !!normalizedTitle
    && /^(?:(?:your|previous|prior)\s+)?education(?:al)?\b/.test(normalizedTitle)
    && !normalizedTitle.includes("skills")
}
function isEmploymentSectionTitle(title) {
  let normalizedTitle = normalizeWhitespace(title).toLowerCase();
  return !(!normalizedTitle || normalizedTitle.includes("preference") || /additional\s+information/.test(normalizedTitle))
    && /(professional|work|employment)?\s*(experience|history)/i.test(normalizedTitle)
}
let EDUCATION_SECTION_CONFIG = {
    key: "education",
    label: "Education",
    fieldType: _enums.FIELD_TYPE.EDUCATION,
    containerXpath: EDUCATION_CONTAINER_XPATH,
    legacySectionXpath: LEGACY_EDUCATION_SECTION_XPATH,
    legacyGroupLoopName: "Education",
    addButtonXpath: EDUCATION_ADD_BUTTON_XPATH,
    removeButtonXpath: EDUCATION_REMOVE_BUTTON_XPATH,
    matchesTitle: isEducationSectionTitle
  },
  EMPLOYMENT_SECTION_CONFIG = {
    key: "employment",
    label: "Employment",
    fieldType: _enums.FIELD_TYPE.EMPLOYMENT,
    containerXpath: EMPLOYMENT_CONTAINER_XPATH,
    legacySectionXpath: LEGACY_EMPLOYMENT_SECTION_XPATH,
    legacyGroupLoopName: "WorkExperience",
    addButtonXpath: EMPLOYMENT_ADD_BUTTON_XPATH,
    removeButtonXpath: EMPLOYMENT_REMOVE_BUTTON_XPATH,
    matchesTitle: isEmploymentSectionTitle
  },
  isVisibleElement = _utils.isVisibleIcimsElement;
function getPacketForm() {
  let form = document.querySelector(PACKET_FORM_SELECTOR);
  if (!form) return null;
  let templateInput = form.querySelector('input[name="form"][value*="template"]'),
    packetFlagInput = form.querySelector('input[name="isPacket"][value="1"]'),
    hasPacketFields = form.querySelector('input[name="form"]') && form.querySelector('[id^="icims_f_"]');
  return templateInput || packetFlagInput || hasPacketFields ? form : null
}
function getPacketFormName(form) {
  let formInput = form.querySelector('input[name="form"]'),
    selectedInput = form.querySelector('input[name="selected"]');
  return normalizeWhitespace(formInput?.value || selectedInput?.value).toLowerCase()
}
function humanizeFieldName(fieldName) {
  let words = normalizeWhitespace(fieldName).replace(/^icims_f_/i, "").replace(/[_-]+/g, " ");
  return words ? words.replace(/\b\w/g, firstLetter => firstLetter.toUpperCase()) : ""
}
function getPacketFormTitle(form) {
  let headings = Array
      .from(form.querySelectorAll('p[align="center"] strong'))
      .map(heading => normalizeWhitespace(heading.textContent))
      .filter(Boolean),
    semanticTitle = headings.find(headingText => (0, _answer.isIcimsPacketSemanticTitle)(headingText));
  return semanticTitle || headings.at(-1) || ""
}
function resolvePacketLabel(formName, formTitle, groupName = "") {
  return (0, _answer.resolveIcimsPacketLabel)(formName, formTitle, groupName) || formTitle || humanizeFieldName(groupName)
}
function getCellColumnRange(row, targetCell) {
  let columnIndex = 0;
  for (let cell of Array.from(row.cells)) {
    let span = cell.colSpan || 1,
      start = columnIndex,
      end = columnIndex + span - 1;
    if (cell === targetCell) return { start: start, end: end };
    columnIndex = end + 1
  }
  return null
}
function getCellAtColumn(row, columnIndex) {
  let currentColumn = 0;
  for (let cell of Array.from(row.cells)) {
    let span = cell.colSpan || 1,
      start = currentColumn,
      end = currentColumn + span - 1;
    if (columnIndex >= start && columnIndex <= end) return cell;
    currentColumn = end + 1
  }
  return null
}
function getColumnHeaderLabel(element) {
  let cell = element.closest("td, th"), row = cell?.parentElement;
  if (!cell || !row) return "";
  let columnRange = getCellColumnRange(row, cell);
  if (!columnRange) return "";
  let previousRow = row.previousElementSibling;
  for (; previousRow;) {
    let headerCell = getCellAtColumn(previousRow, columnRange.start),
      headerText = getVisibleText(headerCell);
    if (headerText) return headerText;
    previousRow = previousRow.previousElementSibling
  }
  return ""
}
function getCellPromptText(element) {
  let cell = element.closest("td, th");
  return cell
    ? getVisibleText(
        cell,
        "input, select, textarea, button, .iCIMS_Forms_DateOnlyField, table.iCIMS_dependentGroupTable"
      )
      .replace(
        /[:\uff1a]\s*$/,  // \uff1a = full-width :
        ""
      )
    : ""
}
function getSectionSnapshots(container) {
  if (!container) return [];
  let snapshots = (0, _xpath.getOrderedNodes)(SECTION_SNAPSHOT_XPATH, container);
  return snapshots.length > 0 ? snapshots : (0, _xpath.getOrderedNodes)(LEGACY_SECTION_SNAPSHOT_XPATH, container)
}
function filterSnapshotsWithRules(snapshots) {
  return snapshots.filter(snapshot => extractSectionRules(snapshot).length > 0)
}
function getInnermostRuleSnapshots(snapshots) {
  let snapshotsWithRules = filterSnapshotsWithRules(snapshots);
  return 0 === snapshotsWithRules.length
    ? snapshots
    : snapshotsWithRules.filter(snapshot => !snapshotsWithRules.some(otherSnapshot => otherSnapshot !== snapshot && snapshot.contains(otherSnapshot)))
}
function getCollectionName(container) {
  let collectionElement = container.querySelector("[data-collection]"),
    collectionName = collectionElement?.dataset.collection?.trim();
  if (collectionName) return collectionName;
  let className = String(container.className || ""),
    classMatch = className.match(/\b([A-Za-z0-9]+)-\d+-Container\b/);
  return classMatch?.[1] ?? ""
}
function getEducationCollectionName() {
  let addMoreButton = (0, _xpath.getFirstOrderedNode)(`//a[${EDUCATION_ADD_MORE_PREDICATE}]`, document),
    collectionContainer = addMoreButton?.closest(".iCIMS_CollectionContainer");
  return collectionContainer ? getCollectionName(collectionContainer) : ""
}
function getCollectionSnapshots(collectionName) {
  if (!collectionName) return [];
  let containers = Array.from(document.querySelectorAll(".iCIMS_CollectionContainer"));
  return containers.filter(container => getCollectionName(container) === collectionName)
    .flatMap(matchingContainer => getSectionSnapshots(matchingContainer))
}
function getDocumentNodesByXpath(xpath) {
  return (0, _xpath.getOrderedNodes)(xpath, document)
}
function isExcludedCollectionTitle(title) {
  let normalizedTitle = normalizeWhitespace(title).toLowerCase();
  return !!normalizedTitle
    && (/^volunteer work\b/.test(normalizedTitle)
      || /\bvolunteer experience\b/.test(normalizedTitle)
      || /^licen[cs]es?\/certifications?\b/.test(normalizedTitle)
      || /^shipping address\b/.test(normalizedTitle))
}
function isExcludedCollectionGroup(element) {
  return !!(element instanceof HTMLElement && element.matches("fieldset.iCIMS_CollectionGroup"))
    && isExcludedCollectionTitle(element.querySelector("legend")?.textContent)
}
function isInExcludedCollectionGroup(element) {
  return isExcludedCollectionGroup(element.closest("fieldset.iCIMS_CollectionGroup"))
}
function isRepeatableCollectionGroup(element, sectionConfig) {
  if (!(element instanceof HTMLElement) || !element.matches("fieldset.iCIMS_CollectionGroup")) return false;
  let sectionConfigs = sectionConfig ? [sectionConfig] : [EDUCATION_SECTION_CONFIG, EMPLOYMENT_SECTION_CONFIG];
  return sectionConfigs.some(config => config.matchesTitle(element.querySelector("legend")?.textContent))
    || sectionConfigs.some(candidateConfig => candidateConfig.matchesTitle(getCollectionName(element)))
}
function getRepeatableCollectionGroups(sectionConfig) {
  return Array.from(document.querySelectorAll("fieldset.iCIMS_CollectionGroup"))
    .filter(fieldset => !isExcludedCollectionGroup(fieldset) && isRepeatableCollectionGroup(fieldset, sectionConfig))
}
function isInRepeatableCollectionGroup(element) {
  return isRepeatableCollectionGroup(element.closest("fieldset.iCIMS_CollectionGroup"))
}
function isInRepeatableGroupLoop(element) {
  let groupLoop = element.closest(".icims_group_loop[data-group-loop-name]");
  if (!groupLoop) return false;
  let groupLoopName = groupLoop.getAttribute("data-group-loop-name");
  return [EDUCATION_SECTION_CONFIG, EMPLOYMENT_SECTION_CONFIG].some(config => matchesGroupLoopName(groupLoopName, config.legacyGroupLoopName))
}
function isInRepeatableSection(element) {
  return isInRepeatableCollectionGroup(element)
    || isInRepeatableGroupLoopTable(element)
    || isInRepeatableGroupLoop(element)
}
function isGroupLoopButton(element, groupLoopName) {
  if (!(element instanceof HTMLInputElement)) return false;
  let inputType = (element.getAttribute("type") || element.type || "").toLowerCase().trim();
  return "submit" === inputType
    && (!groupLoopName || !!matchesGroupLoopName(element.getAttribute("data-group-loop"), groupLoopName))
    && (element.classList.contains("group-loop-add") || element.classList.contains("group-loop-remove"))
}
function matchesGroupLoopName(value, aliasKey) {
  let normalizedValue = normalizeWhitespace(value).toLowerCase().replace(/[_ -]/g, "");
  return GROUP_LOOP_NAME_ALIASES[aliasKey].some(alias => alias.replace(/[_ -]/g, "") === normalizedValue)
}
function findGroupLoopButton(groupLoopName) {
  let form = document.querySelector(PACKET_FORM_SELECTOR),
    root = form ?? document,
    buttons = Array.from(root.querySelectorAll('input[type="submit"][data-group-loop]'));
  return buttons.find(button => isGroupLoopButton(button, groupLoopName)) ?? null
}
function getGroupLoopButtonContainer(groupLoopName) {
  let button = findGroupLoopButton(groupLoopName);
  return button ? button.closest(PACKET_FORM_SELECTOR) ?? button.parentElement : null
}
function containsGroupLoopButton(element) {
  return Array.from(element.querySelectorAll('input[type="submit"][data-group-loop]'))
    .some(button => isGroupLoopButton(button))
}
function isFillableControl(element) {
  if (element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) return true;
  if (!(element instanceof HTMLInputElement)) return false;
  let inputType = (element.getAttribute("type") || element.type || "text").toLowerCase().trim();
  return !["hidden", "submit", "button", "file"].includes(inputType)
}
function hasVisibleFillableControl(element) {
  return Array.from(element.querySelectorAll("input, select, textarea"))
    .some(control => control instanceof HTMLElement && isFillableControl(control) && isVisibleElement(control))
}
function isGroupLoopEntryCandidate(element) {
  let tagName = element.tagName.toLowerCase();
  return !("table" !== tagName && !element.classList.contains("icims_group_loop")
      || element.classList.contains("iCIMS_MainTable")
      || containsGroupLoopButton(element))
    && hasVisibleFillableControl(element)
}
function getGroupLoopElements(groupLoopName) {
  return Array.from(document.querySelectorAll(".icims_group_loop[data-group-loop-name]"))
    .filter(groupLoop => groupLoop instanceof HTMLElement
      && matchesGroupLoopName(groupLoop.getAttribute("data-group-loop-name"), groupLoopName))
}
function getGroupLoopEntriesBeforeButton(groupLoopName) {
  let button = findGroupLoopButton(groupLoopName),
    buttonTable = button?.closest("table"),
    anchor = buttonTable ?? button?.parentElement ?? null;
  if (!anchor) return [];
  let entries = [], sibling = anchor.previousElementSibling;
  for (; sibling && !containsGroupLoopButton(sibling);) {
    if (isGroupLoopEntryCandidate(sibling)) entries.unshift(sibling);
    else if (entries.length > 0) break;
    sibling = sibling.previousElementSibling
  }
  return entries
}
function getGroupLoopSnapshots(groupLoopName) {
  let groupLoops = getGroupLoopElements(groupLoopName),
    snapshotsWithRules = filterSnapshotsWithRules(groupLoops);
  return snapshotsWithRules.length > 0 ? snapshotsWithRules : getGroupLoopEntriesBeforeButton(groupLoopName)
}
function findSectionContainer(containerXpath, legacySectionXpath, addButtonXpath, groupLoopName) {
  let container = (0, _xpath.getFirstOrderedNode)(containerXpath);
  if (container) return container;
  let legacySection = (0, _xpath.getFirstOrderedNode)(legacySectionXpath, document);
  if (!legacySection) return getGroupLoopButtonContainer(groupLoopName);
  let ancestor = legacySection.parentElement;
  for (; ancestor;) {
    if ((0, _xpath.getFirstOrderedNode)(addButtonXpath, ancestor)) return ancestor;
    ancestor = ancestor.parentElement
  }
  return legacySection.parentElement ?? null
}
function getSectionContainer(config) {
  return findSectionContainer(
    config.containerXpath,
    config.legacySectionXpath,
    config.addButtonXpath,
    config.legacyGroupLoopName
  )
}
function getRepeatableSectionSnapshots(config) {
  if ("education" === config.key) {
    let collectionSnapshots = getCollectionSnapshots(getEducationCollectionName());
    if (collectionSnapshots.length > 0) return getInnermostRuleSnapshots(collectionSnapshots)
  }
  let container = (0, _xpath.getFirstOrderedNode)(config.containerXpath);
  if (container) return getInnermostRuleSnapshots(getSectionSnapshots(container));
  let legacySnapshots = getDocumentNodesByXpath(config.legacySectionXpath);
  if (legacySnapshots.length > 0) return getInnermostRuleSnapshots(legacySnapshots);
  let groupLoopSnapshots = getInnermostRuleSnapshots(getGroupLoopSnapshots(config.legacyGroupLoopName));
  if (groupLoopSnapshots.length > 0) return groupLoopSnapshots;
  let collectionGroups = getInnermostRuleSnapshots(getRepeatableCollectionGroups(config));
  return collectionGroups.length > 0 ? collectionGroups : []
}
function buildSectionRule(config, children, snapshot) {
  return {
    type: config.fieldType,
    label: config.label,
    required: true,
    ...snapshot ? { $input: snapshot } : {},
    children: children,
    options: (0, _utils.buildIcimsRepeatableSectionOptions)(children)
  }
}
function getRepeatableSectionRules() {
  return [...getEducationRules(), ...getExperienceRules()]
}
function getRuleElements(rule) {
  let ruleWithElements = rule,
    elements = [
      ruleWithElements.$input,
      ruleWithElements.$label,
      ruleWithElements.$radioParent,
      ...Array.isArray(ruleWithElements.$checkboxs) ? ruleWithElements.$checkboxs : []
    ];
  return elements.filter(element => element instanceof HTMLElement)
}
function isElementInSection(element, sectionElement) {
  return !!(element === sectionElement || sectionElement.contains(element))
    || element.contains(sectionElement) && isInRepeatableSection(element)
}
function ruleOverlapsSection(rule, sectionElements) {
  let ruleElements = getRuleElements(rule);
  return 0 !== ruleElements.length
    && 0 !== sectionElements.length
    && ruleElements.some(ruleElement => sectionElements.some(sectionElement => isElementInSection(ruleElement, sectionElement)))
}
function mergeRepeatableSectionRules(rules) {
  let sectionRules = getRepeatableSectionRules(),
    sectionElements = sectionRules.flatMap(sectionRule => (sectionRule.children ?? []).flatMap(getRuleElements)),
    remainingRules = rules.filter(rule => !ruleOverlapsSection(rule, sectionElements));
  return [...remainingRules, ...sectionRules]
}
function getSectionRules(config) {
  let sectionRules = [],
    snapshots = getRepeatableSectionSnapshots(config);
  if (snapshots.length > 0) return snapshots.forEach(snapshot => {
    let snapshotRules = excludeIcimsDisabledRules(extractSectionRules(snapshot));
    snapshotRules.length > 0 && sectionRules.push(buildSectionRule(config, snapshotRules, snapshot))
  }),
    sectionRules;
  let groups = (0, _xpath.getOrderedNodes)("//*[@role='group']", document);
  for (let group of groups) {
    let heading = (0, _xpath.getFirstOrderedNode)(
      ".//h2[contains(@class, 'iCIMS_SubHeader') or @id=\"iCIMS_BasicProfilePane_Title\"]",
      group
    );
    if (!heading) continue;
    let headingText = heading?.textContent?.trim();
    if (!config.matchesTitle(headingText)) continue;
    let groupRules = excludeIcimsDisabledRules(extractSectionRules(group));
    groupRules.length > 0 && sectionRules.push(buildSectionRule(config, groupRules, group))
  }
  return sectionRules
}
function getEducationSectionContainer() {
  return getSectionContainer(EDUCATION_SECTION_CONFIG)
}
function getEmploymentSectionContainer() {
  return getSectionContainer(EMPLOYMENT_SECTION_CONFIG)
}
function getEducationSectionSnapshots() {
  return getRepeatableSectionSnapshots(EDUCATION_SECTION_CONFIG)
}
function getExperienceSectionSnapshots() {
  return getRepeatableSectionSnapshots(EMPLOYMENT_SECTION_CONFIG)
}
function isInRepeatableGroupLoopTable(element) {
  let table = element.closest("table.iCIMS_groupLoopTable");
  if (!table) return false;
  let tableName = normalizeWhitespace(table.id || table.className).toLowerCase();
  return tableName.includes("education")
    || tableName.includes("school")
    || tableName.includes("workexperience")
    || tableName.includes("employment")
    || tableName.includes("workhistory")
    || /^tablecontainer_employer(?:_|$)/.test(tableName)
}
function getAssociatedLabelText(input) {
  let element = input;
  if (element.id) {
    let forLabel = document.querySelector(`label[for="${element.id}"]`),
      forLabelText = getVisibleText(forLabel);
    if (forLabelText) return forLabelText
  }
  let wrappingLabel = input.closest("label");
  return wrappingLabel ? getVisibleText(wrappingLabel, "input, select, textarea") : ""
}
function scopeGroupLoopLabel(input, label) {
  let employerMatch = /^icims_f_Emp(\d+)(?:JobTitle|Phone|Addr|City|ST|Zip|Supervisor|SupPhone|Work|Reason)?$/.exec(input.id);
  if (employerMatch && input.closest("form.iCIMS_FormMainStyle")?.querySelector(`#icims_f_Emp${employerMatch[1]}`))
    return`Employer ${employerMatch[1]} - ${label}`;
  let groupLoop = input.closest(".icims_group_loop[data-group-loop-name]");
  if (!groupLoop || isInRepeatableSection(input)) return label;
  let groupLoopName = groupLoop.getAttribute("data-group-loop-name") || "",
    groupLabel = humanizeFieldName(groupLoopName.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([A-Za-z])(\d)/g, "$1 $2"));
  if (!groupLabel) return label;
  let groupLoops = Array.from((input.closest("form") || document).querySelectorAll(".icims_group_loop[data-group-loop-name]"))
      .filter(loop => loop.getAttribute("data-group-loop-name") === groupLoopName && (0, _utils.isVisibleIcimsElement)(loop)),
    indexSuffix = groupLoops.length > 1 ? ` (${groupLoops.indexOf(groupLoop) + 1})` : "";
  return`${groupLabel}${indexSuffix} - ${label}`
}
function getParagraphInlineLabel(input) {
  let paragraph = input.closest("p");
  if (!paragraph || input.closest("td, th")) return "";
  let controls = Array.from(paragraph.querySelectorAll("input:not([type='hidden']), select, textarea"))
    .filter(_utils.isVisibleIcimsElement);
  if (!controls.includes(input)) return "";
  let leadingText = "",
    reachedInput = false,
    collectLeadingText = node => {
      if (!reachedInput) {
        if (node === input) {
          reachedInput = true;
          return
        }
        if (node instanceof Element && node.matches("input, select, textarea, button, script, style")) {
          controls.includes(node) && (leadingText = "");
          return
        }
        node.nodeType === Node.TEXT_NODE ? leadingText += node.textContent || "" : node.childNodes.forEach(collectLeadingText)
      }
    };
  collectLeadingText(paragraph);
  let inlineLabel = normalizeWhitespace(leadingText).replace(/[:\uff1a]\s*$/, ""),  // \uff1a = full-width :
    previousBlock = paragraph.previousElementSibling;
  for (let i = 0; previousBlock
    && i < 3
    && !(!previousBlock.matches("p, h1, h2, h3, h4") || previousBlock.querySelector("input, select, textarea, button")); i++, previousBlock = previousBlock.previousElementSibling) {
    let blockText = getVisibleText(previousBlock).replace(/[:\uff1a]\s*$/, "");  // \uff1a = full-width :
    if (blockText) {
      if (controls.length > 1) return /^(?:from|to)$/i.test(inlineLabel) ? `${blockText} - ${inlineLabel}` : "";
      return inlineLabel || blockText
    }
  }
  return 1 === controls.length ? inlineLabel : ""
}
function getPreviousCellLabel(input) {
  let inputCell = input.closest("td, th"),
    row = inputCell?.parentElement;
  if (!inputCell || !row || "TR" !== row.tagName) return "";
  let rowControls = Array.from(row.querySelectorAll("input:not([type='hidden']), select, textarea"))
    .filter(control => control.closest("tr") === row);
  if (!rowControls.length || rowControls.some(rowControl => rowControl.closest("td, th") !== inputCell)) return "";
  let controlNames = new Set(rowControls.map(namedControl => namedControl.name || namedControl.id));
  if (controlNames.size > 1) return "";
  let readCellLabel = labelCell => !(labelCell instanceof HTMLElement)
      || !(0, _utils.isVisibleIcimsElement)(labelCell)
      || labelCell.querySelector("input, select, textarea, button, table")
      ? ""
      : getVisibleText(labelCell).replace(/^\*\s*/, "").replace(/[:\uff1a]\s*$/, ""),  // \uff1a = full-width :
    previousCellLabel = readCellLabel(inputCell.previousElementSibling);
  if (previousCellLabel) return previousCellLabel;
  if (!(input instanceof HTMLInputElement) || "radio" !== input.type || 1 !== row.children.length) return "";
  let previousRow = row.previousElementSibling;
  return previousRow?.tagName !== "TR" || 1 !== previousRow.children.length ? "" : readCellLabel(previousRow.firstElementChild)
}
function getReferenceTableLabel(input) {
  let referenceMatch = /^icims_f_(?:Ref(\d+)(?:Addr|Phone)?|communication(\d+))$/i.exec(input.id),
    inputCell = input.closest("td"),
    row = inputCell?.parentElement;
  if (!referenceMatch || !inputCell || !row || 1 !== inputCell.colSpan) return "";
  let previousRow = row.previousElementSibling;
  for (; previousRow?.tagName === "TR";) {
    let previousCells = Array.from(previousRow.cells);
    if (previousCells.length !== row.cells.length || previousCells.some(rowCell => 1 !== rowCell.colSpan || 1 !== rowCell.rowSpan)) break;
    let rowControls = Array.from(previousRow.querySelectorAll("input,select,textarea"));
    if (!rowControls.length) {
      let headerText = getVisibleText(previousCells[inputCell.cellIndex]);
      return headerText ? `Reference ${referenceMatch[1] || referenceMatch[2]} - ${headerText}` : ""
    }
    if (rowControls.some(control => !/^icims_f_(?:Ref\d+(?:Addr|Phone)?|communication\d+)$/i.test(control.id))) break;
    previousRow = previousRow.previousElementSibling
  }
  return ""
}
function getInlinePrefixLabel(input) {
  if (!input.matches("input:not([type='radio']):not([type='checkbox']):not([type='hidden']), textarea"))
    return "";
  let cell = input.closest("td, th");
  if (!cell) return "";
  let current = input;
  for (; current.parentElement && current !== cell;) {
    let previousSibling = current.previousSibling;
    for (; previousSibling
      && (previousSibling.nodeType === Node.TEXT_NODE && !previousSibling.textContent?.trim()
        || previousSibling instanceof HTMLElement && "BR" === previousSibling.tagName);)
      previousSibling = previousSibling.previousSibling;
    if (previousSibling) {
      if (!(previousSibling instanceof HTMLElement)
        || !previousSibling.matches("strong, b, label")
        || !(0, _utils.isVisibleIcimsElement)(previousSibling)
        || previousSibling.querySelector("input,select,textarea,button"))
        return "";
      let labelText = getVisibleText(previousSibling).replace(/[:\uff1a]\s*$/, "");  // \uff1a = full-width :
      return labelText.length <= 160 ? labelText : ""
    }
    let parent = current.parentElement;
    if (!parent.matches("span, strong, b, em, font")
      || 1 !== parent.querySelectorAll("input,select,textarea,button").length)
      break;
    current = parent
  }
  return ""
}
function getIndexedInlinePrefixLabel(input) {
  let label = getInlinePrefixLabel(input);
  if (!label) return "";
  let scope = input.closest("table") ?? input.closest("form"),
    matchingInputs = scope
      && Array.from(scope.querySelectorAll("input,textarea"))
        .filter(candidate => (candidate.closest("table") ?? candidate.closest("form")) === scope
          && (0, _utils.isVisibleIcimsElement)(candidate)
          && getInlinePrefixLabel(candidate) === label);
  return !matchingInputs || matchingInputs.length < 2
    ? label
    : /^(?:applicant[\u2019's ]*)?initials$/i.test(label)
      ? `${label} - acknowledgement ${matchingInputs.indexOf(input) + 1}`
      : `${label} (${matchingInputs.indexOf(input) + 1})`
}
function getWrapperText(input) {
  let wrapper = input.parentElement;
  for (; wrapper?.matches("span, strong, b, em, font");) {
    let controls = Array.from(wrapper.querySelectorAll("input, select, textarea, button"));
    if (1 !== controls.length || controls[0] !== input) break;
    let wrapperText = getVisibleText(wrapper, "input, select, textarea, button").replace(/[:\uff1a]\s*$/, "");  // \uff1a = full-width :
    if (wrapperText) return wrapperText;
    wrapper = wrapper.parentElement
  }
  return ""
}
function getIndexedWrapperLabel(input) {
  let label = getWrapperText(input);
  if (!label) return "";
  let scope = input.closest("td, th, form"),
    matchingInputs = scope
      && Array.from(scope.querySelectorAll("input, select, textarea"))
        .filter(candidate => (0, _utils.isVisibleIcimsElement)(candidate) && getWrapperText(candidate) === label);
  return matchingInputs && matchingInputs.length > 1
    ? /^(?:applicant[\u2019's ]*)?initials$/i.test(label)
      ? `${label} - acknowledgement ${matchingInputs.indexOf(input) + 1}`
      : `${label} (${matchingInputs.indexOf(input) + 1})`
    : label
}
function getCellQuestionPrefix(input) {
  if (!input.matches("input:not([type='radio']):not([type='checkbox']):not([type='hidden']), textarea, select"))
    return "";
  let cell = input.closest("td, th");
  if (!cell || cell.querySelector("input:not([type='hidden']), select, textarea") !== input) return "";
  let range = document.createRange();
  range.selectNodeContents(cell), range.setEndBefore(input);
  let container = document.createElement("div");
  container.append(range.cloneContents());
  let prefixText = getVisibleText(container);
  return /^[^?\uff1f]+[?\uff1f]$/.test(prefixText) ? prefixText : ""  // \uff1f = full-width ?
}
function getFieldLabel(element) {
  let ariaLabel = element instanceof HTMLElement ? normalizeWhitespace(element.getAttribute("aria-label")) : "",
    isAriaLabelFromName = ariaLabel
      && [
        element.id,
        element.getAttribute("name"),
        /\s/.test(ariaLabel) ? null : element.getAttribute("data-label")
      ].some(identifier => identifier
        && identifier.replace(/^icims_(?:f_|\d+_)/i, "").replace(/[ _]/g, "").toLowerCase() === ariaLabel.replace(/^icims_(?:f_|\d+_)/i, "").replace(/[ _]/g, "").toLowerCase());
  if (/^Date \d+$/i.test(ariaLabel) && element.id === `icims_f_${ariaLabel.replace(/ /g, "_")}`) {
    let dateColumnHeader = getColumnHeaderLabel(element);
    if (dateColumnHeader) return dateColumnHeader
  }
  if (ariaLabel && !isAriaLabelFromName) return ariaLabel;
  let inlinePrefixLabel = getIndexedInlinePrefixLabel(element);
  if (inlinePrefixLabel) return scopeGroupLoopLabel(element, inlinePrefixLabel);
  let questionPrefix = getCellQuestionPrefix(element);
  if (questionPrefix) return scopeGroupLoopLabel(element, questionPrefix);
  let dependentTable = element.closest("table.iCIMS_dependentGroupTable"),
    parentCell = dependentTable?.parentElement?.closest("td, th");
  if (dependentTable && parentCell) {
    let fieldCellText = getCellPromptText(element),
      parentCellControls = Array.from(parentCell.querySelectorAll("input:not([type='hidden']), select, textarea"))
        .filter(control => control.closest("td, th") === parentCell && (0, _utils.isVisibleIcimsElement)(control));
    if (fieldCellText && 1 === parentCellControls.length) {
      let parentCellText = getCellPromptText(parentCellControls[0]);
      if (parentCellText) return`${parentCellText} - ${fieldCellText}`
    }
  }
  if (dependentTable
    && !parentCell
    && 1 === dependentTable.querySelectorAll("input:not([type='hidden']), select, textarea").length) {
    let dependentCellText = getCellPromptText(element);
    if (dependentCellText) return dependentCellText
  }
  if (element instanceof HTMLSelectElement
    && /^icims_f_Frequency$/i.test(element.id)
    && element.previousElementSibling?.matches(".iCIMS_Forms_CurrencyField")) {
    let currencyLabel = getPrecedingParagraphLabel(element.previousElementSibling);
    if (currencyLabel) return`${currencyLabel} - Pay frequency`
  }
  if (dependentTable && ariaLabel) return ariaLabel;
  if (isAriaLabelFromName) {
    let wrapperLabel = getIndexedWrapperLabel(element);
    if (wrapperLabel) return scopeGroupLoopLabel(element, wrapperLabel);
    let referenceLabel = getReferenceTableLabel(element);
    if (referenceLabel) return referenceLabel;
    let paragraphLabel = getParagraphInlineLabel(element);
    if (paragraphLabel) return scopeGroupLoopLabel(element, paragraphLabel);
    let explicitLabel = getAssociatedLabelText(element);
    if (explicitLabel && explicitLabel !== ariaLabel) return scopeGroupLoopLabel(element, explicitLabel);
    let fieldCell = element.closest("td, th"),
      cellControls = fieldCell
        && Array.from(fieldCell.querySelectorAll("input:not([type='hidden']), select, textarea"))
          .filter(cellControl => cellControl.closest("td, th") === fieldCell && (0, _utils.isVisibleIcimsElement)(cellControl));
    if (cellControls?.length === 1) {
      let soleControlCellText = getCellPromptText(element);
      if (soleControlCellText) return scopeGroupLoopLabel(element, soleControlCellText)
    }
  }
  if (isAriaLabelFromName) {
    let previousCellLabel = getPreviousCellLabel(element);
    if (previousCellLabel) return scopeGroupLoopLabel(element, previousCellLabel)
  }
  if (ariaLabel) return ariaLabel;
  let labelText = getAssociatedLabelText(element);
  if (labelText) return labelText;
  if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement) {
    let controlCell = element.closest("td, th"),
      cellInputs = controlCell
        && Array.from(controlCell.querySelectorAll("input, select, textarea"))
          .filter(cellInput => cellInput.closest("td, th") === controlCell);
    if (cellInputs?.length === 1) {
      let singleControlCellText = getCellPromptText(element);
      if (singleControlCellText) return singleControlCellText
    }
  }
  if (!(element instanceof HTMLInputElement) && !(element instanceof HTMLSelectElement)) {
    let textareaCellText = getCellPromptText(element);
    if (textareaCellText) return textareaCellText
  }
  let columnHeaderLabel = getColumnHeaderLabel(element);
  if (columnHeaderLabel) return columnHeaderLabel;
  if (element instanceof HTMLSelectElement) {
    let paragraph = element.closest("p");
    if (paragraph) {
      let paragraphText = getVisibleText(paragraph, "select, input, textarea");
      if (paragraphText) return paragraphText
    }
  }
  return element instanceof HTMLInputElement ? humanizeFieldName(element.name || element.id) : ""
}
function getTableCellFieldLabel(field) {
  let cell = field.closest("td, th");
  if (cell) {
    let cellLabel = getVisibleText(
        cell,
        "input, select, textarea, button, .icims_group_loop, table.iCIMS_groupLoopTable"
      )
      .replace(
        /[:\uff1a]\s*$/,  // \uff1a = full-width :
        ""
      );
    if (cellLabel) return cellLabel
  }
  return getFieldLabel(field)
}
function findRadioGroupContainer(root, radios) {
  let firstRadio = radios[0], cell = firstRadio.closest("td");
  if (cell && radios.every(radio => cell.contains(radio))) return cell;
  let ancestor = firstRadio.parentElement;
  for (; ancestor && ancestor !== root;) {
    if (radios.every(radio => ancestor.contains(radio))) return ancestor;
    ancestor = ancestor.parentElement
  }
  return root
}
function getChoiceContainer(input) {
  return input.closest(".customFieldContainer") ?? input
}
function containsChoiceInput(element) {
  return element.matches('input[type="radio"], input[type="checkbox"]')
    || !!element.querySelector('input[type="radio"], input[type="checkbox"]')
}
function getLeadingTextBeforeNode(node) {
  let sibling = node?.previousSibling ?? null, textParts = [];
  for (; sibling;) {
    if (sibling.nodeType === Node.TEXT_NODE) {
      let text = normalizeWhitespace(sibling.textContent);
      text && textParts.unshift(text),
        sibling = sibling.previousSibling;
      continue
    }
    if (sibling.nodeType === Node.ELEMENT_NODE) {
      let element = sibling;
      if (isHiddenElement(element)) {
        sibling = sibling.previousSibling;
        continue
      }
      if (containsChoiceInput(element)) break;
      if ("BR" === element.tagName) {
        if (textParts.length > 0) break;
        sibling = sibling.previousSibling;
        continue
      }
      let elementText = getVisibleText(element);
      elementText && textParts.unshift(elementText)
    }
    sibling = sibling.previousSibling
  }
  return normalizeWhitespace(textParts.join(" "))
}
function getTextBeforeChoice(container, input) {
  let choiceContainer = getChoiceContainer(input), textParts = [];
  for (let child of Array.from(container.childNodes)) {
    if (child === choiceContainer || child instanceof HTMLElement && child.contains(choiceContainer)) break;
    let childText = getNodeVisibleText(child);
    childText && textParts.push(childText)
  }
  return normalizeWhitespace(textParts.join(" "))
}
function normalizeChoicePromptLabel(rawText) {
  let cleanedText = normalizeWhitespace(rawText).replace(/\s*\*\s*/g, " ").replace(
    /^[\s:\uff1a-]+|[\s:\uff1a-]+$/g,  // \uff1a = full-width :
    ""
  );
  if (!cleanedText) return "";
  let colonIndex = cleanedText.search(/[:\uff1a]/),  // \uff1a = full-width :
    promptText = colonIndex >= 0 ? cleanedText.slice(0, colonIndex) : cleanedText;
  return (0, _answer.normalizeLegacySectionLabel)(promptText)
}
function resolveRadioGroupLabel(radios) {
  let firstRadio = radios[0], cell = firstRadio?.closest("td, th");
  if (!cell) return "";
  let radioNames = new Set(Array.from(cell.querySelectorAll('input[type="radio"][name]')).map(radio => radio.name));
  if (radioNames.size > 1) {
    let ancestor = getChoiceContainer(firstRadio);
    for (; ancestor && ancestor !== cell;) {
      let sibling = ancestor.previousSibling;
      for (; sibling;) {
        if (sibling instanceof HTMLElement && containsChoiceInput(sibling)) return humanizeFieldName(firstRadio.name);
        let siblingText = getNodeVisibleText(sibling);
        if (siblingText) {
          let promptLabel = normalizeChoicePromptLabel(siblingText);
          if (/^(?:\d+[.)]?\s*)?please select (?:one|an?)\b/i.test(promptLabel)) {
            let choiceTexts = radios.map(radio => readChoiceText(radio).toLowerCase());
            if (choiceTexts.some(choiceText => /^male\b/.test(choiceText))
              && choiceTexts.some(choiceText => /^female\b/.test(choiceText))) return "Gender";
            if (choiceTexts.some(choiceText => /^hispanic or latino\b/.test(choiceText))
              && choiceTexts.some(choiceText => /^white\b/.test(choiceText))
              && choiceTexts.some(choiceText => /^black or african american\b/.test(choiceText)))
              return "Race/Ethnicity";
            return`${humanizeFieldName(firstRadio.name)} - ${promptLabel}`
          }
          return promptLabel
        }
        sibling = sibling.previousSibling
      }
      ancestor = ancestor.parentElement
    }
    return humanizeFieldName(firstRadio.name)
  }
  return normalizeChoicePromptLabel(getTextBeforeChoice(cell, firstRadio) || (1 === radios.length ? getPreviousCellLabel(firstRadio) : ""))
}
function getChoiceLabelHost(inputs, fallbackHost) {
  let firstInput = inputs[0], cell = firstInput?.closest("td, th");
  return cell && inputs.every(input => cell.contains(input)) ? cell : fallbackHost
}
function isRequiredChoiceInput(input) {
  return input.required || input.classList.contains("iCIMS_Forms_RequiredField") || isIcimsRequired(input)
}
function isSignatureCheckbox(checkbox, label) {
  let searchText = [checkbox.name, checkbox.id, checkbox.className, checkbox.getAttribute("aria-label"), label]
    .map(part => normalizeWhitespace(part))
    .join(" ")
    .toLowerCase();
  return searchText.includes("signature")
}
function buildRadioSearchText(radios, extraTexts = []) {
  return [
      ...extraTexts,
      ...radios.flatMap(radio => [radio.name, radio.id, radio.value, radio.className, radio.getAttribute("aria-label")])
    ]
    .map(part => normalizeWhitespace(part))
    .join(" ")
    .toLowerCase()
}
function isVeteranStatusText(searchText) {
  return searchText.includes("voluntary_self_identification_of_veteran_status")
    || searchText.includes("qveteran")
    || searchText.includes("protectedveteran")
    || searchText.includes("notprotectedveteran")
    || searchText.includes("protected veteran")
    || searchText.includes("not a protected veteran")
}
function isVeteranStatusRadioGroup(radios, extraTexts = []) {
  return isVeteranStatusText(buildRadioSearchText(radios, extraTexts))
}
function resolvePacketRadioLabel(label, radios, extraTexts = []) {
  if ("I" === label
    && 2 === radios.length
    && radios.every(radio => "icims_f_I" === radio.name)
    && radios.some(radio => "I_Agree" === radio.value)
    && radios.some(radio => "I_Decline" === radio.value)) {
    let radioRow = radios[0].closest("tr"),
      previousRow = radioRow?.previousElementSibling;
    for (; previousRow && !previousRow.querySelector("input, select, textarea");) {
      let consentHeading = Array
        .from(previousRow.querySelectorAll("strong, b, h1, h2, h3"))
        .map(heading => normalizeWhitespace(heading.textContent))
        .find(headingText => "Consent to Proceed Electronically" === headingText);
      if (consentHeading) return consentHeading;
      previousRow = previousRow.previousElementSibling
    }
  }
  return isVeteranStatusRadioGroup(radios, extraTexts) ? _answer.ICIMS_PACKET_VETERAN_LABEL : label
}
function getTrailingTextAfterNode(node, { crossLeadingLineBreak: crossLeadingLineBreak = true } = {}) {
  let sibling = node?.nextSibling ?? null, textParts = [];
  for (; sibling;) {
    if (sibling.nodeType === Node.TEXT_NODE) {
      let text = normalizeWhitespace(sibling.textContent);
      text && textParts.push(text), sibling = sibling.nextSibling;
      continue
    }
    if (sibling.nodeType === Node.ELEMENT_NODE) {
      let element = sibling;
      if (isHiddenElement(element)) {
        sibling = sibling.nextSibling;
        continue
      }
      if (element.matches('input[type="radio"], input[type="checkbox"]')
        || element.querySelector('input[type="radio"], input[type="checkbox"]'))
        break;
      if ("BR" === element.tagName) {
        if (!crossLeadingLineBreak || textParts.length > 0) break;
        sibling = sibling.nextSibling;
        continue
      }
      let elementText = getVisibleText(element);
      elementText && textParts.push(elementText)
    }
    sibling = sibling.nextSibling
  }
  return normalizeWhitespace(textParts.join(" "))
}
function readChoiceText(input, inputType = "radio") {
  if (input.id) {
    let forLabel = document.querySelector(`label[for="${input.id}"]`),
      forLabelText = getVisibleText(forLabel);
    if (forLabelText) return forLabelText
  }
  let wrappingLabel = input.closest("label");
  if (wrappingLabel) {
    let wrappingLabelText = getVisibleText(wrappingLabel,`input[type="${inputType}"]`);
    if (wrappingLabelText) return wrappingLabelText
  }
  let choiceContainer = input.closest(".customFieldContainer") ?? input.parentElement,
    anchorNode = choiceContainer ?? input,
    sameLineText = getTrailingTextAfterNode(anchorNode, { crossLeadingLineBreak: false });
  if (sameLineText) return sameLineText;
  let leadingText = getLeadingTextBeforeNode(anchorNode);
  if (leadingText && !/[:\uff1a]\s*$/.test(leadingText)) return leadingText;  // \uff1a = full-width :
  let trailingText = getTrailingTextAfterNode(anchorNode);
  return trailingText || normalizeWhitespace(input.getAttribute("aria-label") || input.value)
}
function isIcimsRequired(element) {
  return element.hasAttribute("required")
    || element.classList.contains("iCIMS_Forms_RequiredField")
    || "true" === element.getAttribute("aria-required")
    || "true" === element.getAttribute("i_required")
}
function getLabelHost(element) {
  return element.closest("td") ?? element
}
function queryPacketFields(root, selector, { excludeDateOnly: excludeDateOnly = true } = {}) {
  return Array.from(root.querySelectorAll(selector))
    .filter(element => !(!(element instanceof HTMLElement)
      || !isVisibleElement(element)
      || element.closest("#staticSection")
      || isInRepeatableSection(element)
      || excludeDateOnly && element.closest(".iCIMS_Forms_DateOnlyField")))
}
function buildPacketTextRule(input) {
  let label = getFieldLabel(input);
  return createTextRule(label, isIcimsRequired(input), input, getLabelHost(input))
}
function buildPacketSelectRule(select) {
  let label = getFieldLabel(select),
    rule = createSelectRule(label, isIcimsRequired(select), select, getLabelHost(select));
  return rule?.type === _enums.FIELD_TYPE.SELECT_ORIGINAL ? rule : null
}
function buildPacketDateRule(dateField) {
  let leadingLabel = getLeadingTextBeforeNode(dateField).replace(/[:\uff1a]\s*$/, ""),  // \uff1a = full-width :
    normalizedLeadingLabel = /\bMilitary Discharge Date$/i.test(leadingLabel) ? "Military Discharge Date" : leadingLabel,
    rawLabel = (normalizedLeadingLabel.length <= 100 && /\bdate$/i.test(normalizedLeadingLabel)
        ? normalizedLeadingLabel
        : getFieldLabel(dateField))
      || "Date",
    employerDateMatches = Array
      .from(dateField.querySelectorAll("select, input"))
      .map(control => /^icims_f_(?:Employer(\d*)_|Emp(\d+))(From|To)(?:_new)?_(?:Month|Date|Year)$/.exec(control.id))
      .filter(match => !!match),
    employerDateKeys = new Set(employerDateMatches.map(match => `${match[1] || match[2] || "1"}:${match[3]}`)),
    employerDateMatch = 1 === employerDateKeys.size ? employerDateMatches[0] : null,
    attendanceMatches = /\bDates Attended\b/i.test(rawLabel)
      && Array
        .from(dateField.querySelectorAll("select,input"))
        .map(control => /^icims_f_(From|To)_(?:Month|Date|Year)$/.exec(control.id))
        .filter(Boolean),
    attendanceBoundary = attendanceMatches && attendanceMatches.length && 1 === new Set(attendanceMatches.map(match => match[1])).size
      ? attendanceMatches[0][1]
      : null,
    label = attendanceBoundary
      ? `Attendance ${"From" === attendanceBoundary ? "Start" : "End"} Date`
      : employerDateMatch
        ? `Employer ${employerDateMatch[1] || employerDateMatch[2] || "1"} - ${"From" === employerDateMatch[3] ? "Start Date" : "End Date"}`
        : normalizeDateLabel(rawLabel),
    dateControls = (0, _utils.getIcimsDateControls)(dateField),
    dateFormat = dateControls && !dateControls.monthSelect ? "YYYY" : dateControls && !dateControls.daySelect ? "YYYY-MM" : "YYYY-MM-DD",
    form = dateField.closest("form"),
    isEeoSurveyDate = /^date$/i.test(rawLabel)
      && form?.querySelectorAll(".iCIMS_Forms_DateOnlyField").length === 1
      && Array.from(form.querySelectorAll("h1,h2,h3,b,strong"))
        .some(heading => /^equal employment opportunity survey$/i.test(normalizeWhitespace(heading.textContent)))
      && !!dateField.closest("td,th")?.parentElement?.querySelector('input[type="text"][aria-label="Name"]'),
    table = dateField.closest("table"),
    isApplicationPersonalDate = /^date$/i.test(rawLabel)
      && /^personal$/i.test(normalizeWhitespace(table?.previousElementSibling?.textContent))
      && table?.querySelectorAll(".iCIMS_Forms_DateOnlyField").length === 1
      && !!table.rows[0]?.contains(dateField)
      && !!form
      && Array.from(form.querySelectorAll("h1,h2,h3,b,strong"))
        .some(heading => /^application for employment$/i.test(normalizeWhitespace(heading.textContent))),
    isTodayDate = isEeoSurveyDate
      || isApplicationPersonalDate
      || /\b(?:today['\u2019]?s?\s+date|current\s+date|date\s+(?:signed|of\s+signature))\b/i.test(rawLabel);
  return {
    type: _enums.FIELD_TYPE.DATE,
    label: label,
    description: isTodayDate
      ? `Please return today's date in ${dateFormat} format`
      : `Return the applicant's ${label} in ${dateFormat} format. Use the matching personal, education or employment record; leave empty if unknown. Do not invent a day when only month/year is known.`,
    required: isIcimsRequired(dateField)
      || Array.from(dateField.querySelectorAll("input:not([type=hidden]), select"))
        .some(control => !control.matches(":disabled") && isIcimsRequired(control)),
    $label: getLabelHost(dateField),
    $input: dateField
  }
}
function buildPacketCheckboxRule(checkbox) {
  let veteranFieldNames = [
    "Veteranmilitary", "classificationofprotectedVeteran", "VeteranDisabled", "VeteranRecSepVet",
    "VeteranBadgeVet", "VeteranServiceMedalVet", "VeteranProtVet", "VeteranNotProVet"
  ];
  if (veteranFieldNames.some(fieldName => checkbox.id === `icims_f_${fieldName}`)) {
    let form = checkbox.closest("form.iCIMS_FormMainStyle"),
      veteranCheckboxes = veteranFieldNames.map(fieldName => form?.querySelector(`input[type="checkbox"]#icims_f_${fieldName}`));
    if (veteranCheckboxes.every(veteranCheckbox => !!veteranCheckbox && (0, _utils.isVisibleIcimsElement)(veteranCheckbox) && !veteranCheckbox.disabled)) {
      let veteranOptions = veteranCheckboxes.map(veteranCheckbox => {
        let anchorNode = veteranCheckbox.parentElement?.matches(".customFieldContainer") ? veteranCheckbox.parentElement : veteranCheckbox;
        return getTrailingTextAfterNode(anchorNode, { crossLeadingLineBreak: false }).split(/Military\s+Discharge/i)[0].trim()
      });
      if (veteranOptions.every(Boolean))
        return veteranCheckboxes[0] !== checkbox
          ? null
          : {
            type: _enums.FIELD_TYPE.CHECKBOX,
            label: _answer.ICIMS_PACKET_VETERAN_LABEL,
            description: "Select the applicable veteran status options. Non-veteran, not protected veteran, and protected veteran classifications are alternative status branches; do not select contradictory branches. Leave unknown status unanswered.",
            required: veteranCheckboxes.some(isIcimsRequired),
            $checkboxs: veteranCheckboxes,
            $input: checkbox,
            $label: checkbox.parentElement ?? checkbox,
            options: veteranOptions
          }
    }
  }
  let paragraphGroup = (0, _paragraphCheckbox.getIcimsParagraphCheckboxGroup)(checkbox);
  if (paragraphGroup)
    return paragraphGroup.inputs[0] !== checkbox
      ? null
      : {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: paragraphGroup.label,
        required: paragraphGroup.inputs.some(isIcimsRequired) || /\*\s*$/.test(paragraphGroup.anchor.innerText),
        $checkboxs: paragraphGroup.inputs,
        $input: checkbox,
        $label: paragraphGroup.anchor,
        options: paragraphGroup.options
      };
  let label = getFieldLabel(checkbox);
  if (!label) return null;
  let searchText = [checkbox.name, checkbox.id, checkbox.className, checkbox.getAttribute("aria-label"), label]
    .map(part => normalizeWhitespace(part))
    .join(" ")
    .toLowerCase();
  return searchText.includes("signature")
    ? null
    : {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: label,
      required: isIcimsRequired(checkbox),
      $checkboxs: [checkbox],
      $input: checkbox,
      $label: getLabelHost(checkbox),
      options: [label]
    }
}
function buildPacketRadioRule(root, formName, formTitle, groupName, radios) {
  let radioParent = findRadioGroupContainer(root, radios),
    choiceTexts = radios.map(radio => readChoiceText(radio)),
    label = resolvePacketRadioLabel(
      resolveRadioGroupLabel(radios) || resolvePacketLabel(formName, formTitle, groupName),
      radios,
      [formName, formTitle, groupName, ...choiceTexts]
    ),
    isRequired = radios.some(radio => isIcimsRequired(radio)),
    options = choiceTexts;
  return {
    type: _enums.FIELD_TYPE.RADIOGROUP,
    label: label,
    required: isRequired,
    $input: radios[0],
    $label: radioParent,
    $radioParent: radioParent,
    options: options
  }
}
let PACKET_FIELD_MAPPERS = [
  { selector: "select", mapper: select => buildPacketSelectRule(select) },
  {
    selector: 'input[type="text"], textarea',
    mapper: input => buildPacketTextRule(input)
  },
  {
    selector: ".iCIMS_Forms_DateOnlyField",
    options: { excludeDateOnly: false },
    mapper: dateField => buildPacketDateRule(dateField)
  },
  {
    selector: 'input[type="checkbox"]',
    options: { excludeDateOnly: false },
    mapper: checkbox => buildPacketCheckboxRule(checkbox)
  }
];
function getPacketRadioRules(form) {
  let formName = getPacketFormName(form),
    formTitle = getPacketFormTitle(form),
    radiosByName = new Map,
    radios = queryPacketFields(form, 'input[type="radio"][name]', { excludeDateOnly: false });
  for (let radio of radios) {
    let groupName = normalizeWhitespace(radio.name);
    if (!groupName) continue;
    let groupRadios = radiosByName.get(groupName) ?? [];
    groupRadios.push(radio),
      radiosByName.set(groupName, groupRadios)
  }
  let anchoredRules = [];
  for (let[groupName, groupRadios]of radiosByName.entries()) {
    let rule = buildPacketRadioRule(form, formName, formTitle, groupName, groupRadios);
    rule && anchoredRules.push({ anchor: groupRadios[0], rule: rule })
  }
  return anchoredRules.sort((entryA, entryB) => entryA.anchor.compareDocumentPosition(entryB.anchor) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)
    .map(entry => entry.rule)
}
function getPacketFieldRules(form) {
  return PACKET_FIELD_MAPPERS.flatMap(({ selector: selector, options: options, mapper: mapper }) => queryPacketFields(form, selector, options).map(mapper).filter(Boolean))
}
function getEmailEntryFieldLabel(field) {
  let ariaLabel = normalizeWhitespace(field.getAttribute("aria-label"));
  if (ariaLabel) return ariaLabel;
  let labelledByText = (field.getAttribute("aria-labelledby") || "")
    .split(/\s+/)
    .filter(Boolean)
    .map(labelId => getVisibleText(document.getElementById(labelId)))
    .filter(Boolean)
    .join(" ");
  if (labelledByText) return labelledByText;
  let labelElement = field.id && document.querySelector(`label[for="${field.id}"]`) || field.closest("label"),
    labelText = getVisibleText(labelElement, "input, select, textarea");
  return labelText
    || ("gdpr_consent_type" === field.id || "gdpr_consent_type" === field.name
      ? normalizeWhitespace(field.form?.querySelector("#consentCaptureTitle")?.value) || "Privacy Notice consent"
      : humanizeFieldName(field.name || field.id))
}
function isPhoneInput(input) {
  return "tel" === input.type
    || /^(?:tel|tel-national)$/.test(input.getAttribute("autocomplete") ?? "")
    || "css_phoneNumber" === input.name
}
function getIcimsEmailPhoneCountryWidget(input) {
  if (input?.tagName !== "INPUT" || "undefined" == typeof HTMLInputElement || !(input instanceof HTMLInputElement))
    return null;
  let form = input.closest("form#enterEmailForm");
  if (!form) return null;
  let trigger = input.nextElementSibling;
  if (!trigger?.matches('.dropdown-select[role="combobox"][aria-controls]')) return null;
  let containerId = trigger.getAttribute("aria-controls"),
    container = containerId ? input.ownerDocument.getElementById(containerId) : null;
  if (!container?.matches(".dropdown-container") || !form.contains(container)) return null;
  let searchInput = container.querySelector("input.dropdown-search");
  if (!searchInput) return null;
  let options = Array.from(container.querySelectorAll('[role="listbox"] [role="option"][dropdown-result]'))
    .filter(option => {
      let resultValue = option.getAttribute("dropdown-result");
      return !!resultValue && "-1" !== resultValue && /^\(\+\d+\)\s*\S/.test(normalizeWhitespace(option.textContent))
    });
  return 0 !== options.length && Array.from(form.querySelectorAll("input")).some(isPhoneInput)
    ? {
      input: input,
      trigger: trigger,
      container: container,
      searchInput: searchInput,
      options: options
    }
    : null
}
function getEmailEntryRules() {
  let form = document.querySelector("form#enterEmailForm");
  if (!form) return [];
  let inputs = Array.from(form.querySelectorAll("input")),
    countryWidgets = inputs.map(getIcimsEmailPhoneCountryWidget).filter(widget => !!widget);
  return [...inputs, ...Array.from(form.querySelectorAll("select"))].flatMap(field => {
    let countryWidget = countryWidgets.find(widget => widget.input === field),
      isPhone = field instanceof HTMLInputElement && isPhoneInput(field);
    if (!(field instanceof HTMLSelectElement) && !countryWidget && !isPhone && !["email", "checkbox"].includes(field.type))
      return [];
    let visibleTarget = countryWidget?.trigger ?? field,
      fieldElement = field;
    if (field.matches(":disabled")
      || field instanceof HTMLInputElement && field.readOnly
      || "true" === visibleTarget.getAttribute("aria-disabled")
      || visibleTarget.closest("[hidden], .iCIMS_NoDisplay")
      || !isVisibleElement(visibleTarget)
      || !countryWidget && fieldElement.checkVisibility?.({ checkVisibilityCSS: true }) === false)
      return [];
    if (countryWidget)
      return [
        {
          type: _enums.FIELD_TYPE.SELECT,
          label: "Phone Country Code",
          required: field.required || isIcimsRequired(countryWidget.trigger),
          $input: field,
          $label: countryWidget.trigger,
          options: countryWidget.options.map(option => normalizeWhitespace(option.textContent))
        }
      ];
    if (field instanceof HTMLSelectElement) {
      let selectRule = createSelectRule(
        getEmailEntryFieldLabel(field),
        field.required || isIcimsRequired(field),
        field,
        field
      );
      return selectRule ? [selectRule] : []
    }
    let label = isPhone ? "Phone Number" : getFieldLabel(field),
      isRequired = field.required
        || isIcimsRequired(field)
        || isPhone
          && countryWidgets.some(widget => isIcimsRequired(widget.trigger)
            && widget.input.closest(".country-phone-group") === field.closest(".country-phone-group")),
      rule = "checkbox" === field.type
        ? createCheckboxRule(label, isRequired, [field], field)
        : createTextRule(label, isRequired, field, field);
    return rule ? [rule] : []
  })
}
function getPacketFormRules() {
  let packetForm = getPacketForm();
  return packetForm ? [...getPacketRadioRules(packetForm), ...getPacketFieldRules(packetForm)] : []
}
function getLabeledCellRules() {
  let root = document.querySelector(PACKET_FORM_SELECTOR);
  if (!root) return [];
  let sectionSnapshots = [
      ...getRepeatableSectionSnapshots(EDUCATION_SECTION_CONFIG),
      ...getRepeatableSectionSnapshots(EMPLOYMENT_SECTION_CONFIG)
    ],
    mainTable = root.querySelector("table.iCIMS_MainTable") ?? root,
    fieldCells = Array.from(mainTable.querySelectorAll("td"))
      .filter(cell => !!isLabeledFieldCell(cell) && !sectionSnapshots.some(snapshot => snapshot.contains(cell)));
  return collectRules(fieldCells, buildCellRule)
}
function isTextLikeControl(element) {
  if (element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) return true;
  if (!(element instanceof HTMLInputElement)) return false;
  let inputType = (element.getAttribute("type") || element.type || "text").toLowerCase().trim();
  return (0, _utils.isIcimsTextLikeInputType)(inputType)
}
function findCellControl(cell) {
  let controls = Array.from(cell.querySelectorAll("input, select, textarea"));
  return controls.find(control => control instanceof HTMLElement
      && control.closest("td") === cell
      && isTextLikeControl(control)
      && isVisibleElement(control))
    ?? null
}
function getCellLabelText(cell) {
  let labelElement = Array.from(cell.children)
    .find(child => child instanceof HTMLElement && "label" === child.tagName.toLowerCase());
  return getVisibleText(labelElement).replace(/[:\uff1a]\s*$/, "")  // \uff1a = full-width :
}
function isLabeledFieldCell(cell) {
  return !!(isVisibleElement(cell) && getCellLabelText(cell)) && !!findCellControl(cell)
}
function normalizeCellLabel(cell, label) {
  let groupLoopName = normalizeWhitespace(cell.closest(".icims_group_loop[data-group-loop-name]")?.getAttribute("data-group-loop-name"))
    .toLowerCase();
  return "phones" === groupLoopName || "phone" === groupLoopName
    ? normalizePhoneChildLabel(label)
    : (0, _answer.normalizeLegacySectionLabel)(label)
}
function buildCellRule(cell) {
  return buildHostRule(cell, {
    getLabel: host => getCellLabelText(host),
    normalizeLabel: label => normalizeCellLabel(cell, label),
    supportsCheckbox: true,
    supportsDate: true,
    supportsRadio: true
  })
}
function getHostLabel(host, input) {
  let hostText = getVisibleText(host, ".iCIMS_Forms_DateOnlyField, input, select, textarea, button")
    .replace(
      /[:\uff1a]\s*$/,  // \uff1a = full-width :
      ""
    );
  return hostText || getFieldLabel(input).replace(/[:\uff1a]\s*$/, "")  // \uff1a = full-width :
}
function normalizeDateLabel(label) {
  return (0, _answer.normalizeLegacySectionLabel)(label.replace(/\s*\([^)]*\)\s*$/, ""))
}
function resolveHostLabel(host, input, labelConfig, isDate = false) {
  let label = labelConfig.getLabel(host, input);
  return label ? isDate ? normalizeDateLabel(label) : labelConfig.normalizeLabel ? labelConfig.normalizeLabel(label) : label : ""
}
function createTextRule(label, required, input, labelHost) {
  return label
    ? {
      type: _enums.FIELD_TYPE.TEXT,
      label: (0, _portalLocation.scopeIcimsPortalLocationLabel)(label, input),
      .../^(?:applicant(?:'s)?\s+)?initials(?:\s*-\s*acknowledgement\s+\d+)?$/i.test(label)
        ? {
          description: "Enter the applicant's complete name initials in this field. Each acknowledgement is a separate declaration requiring the same complete initials. The acknowledgement number identifies the declaration, NOT a letter position: do not split the first, middle and last name initials across fields. Use the applicant's provided name; leave empty if unknown."
        }
        : {},
      required: required,
      $input: input,
      $label: labelHost
    }
    : null
}
function createSelectRule(label, required, select, labelHost, { searchable: searchable = false, fallbackOptions: fallbackOptions = [] } = {}) {
  if (!label) return null;
  if (label = (0, _portalLocation.scopeIcimsPortalLocationLabel)(
    (0, _utils.normalizeIcimsAddressTypeLabel)(label, select),
    select
  ),
    searchable) {
    let optionNodes = (0, _xpath.getOrderedNodes)(
        './following-sibling::div[contains(@class, "dropdown-container")]//ul/li',
        select
      ),
      options = optionNodes.length > 0
        ? optionNodes.reduce(
          (optionTexts, optionNode) => {
            let optionText = normalizeWhitespace(optionNode.textContent);
            return optionText
              && "— Make a Selection —" !== optionText
              && "No Results" !== optionText
              && optionTexts.push(optionText),
              optionTexts
          },
          []
        )
        : (0, _utils.extractIcimsSelectOptions)(select, { fallbackOptions: fallbackOptions });
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: required,
      $label: labelHost,
      $input: select,
      options: options,
      ...(/major|field of study/i.test(label)
          || /^(?:(?:school|university|college)(?: name)?$|please select the university\b)/i.test(label))
        && "1" === select.getAttribute("icimsdropdown-enabled")
        && "1" === select.getAttribute("icimsdropdown-search")
        && "1" === select.getAttribute("icimsdropdown-ajax")
        ? {
          optionsMode: "searchable",
          description: /major|field of study/i.test(label)
            ? "Searchable major field; options load remotely. Return only the subject of the most recent education record (for example Statistics), not its degree title, institution, or a repeated combined accreditation string. Do not return Other solely because the initial options omit the subject."
            : "Searchable university field; options load remotely and the initial results are not the full school list. Return the applicant’s actual university or school name from their education record for searching. Leave empty if unknown; do not infer Other or No Degree from the initial results."
        }
        : {}
    }
  }
  return {
    type: _enums.FIELD_TYPE.SELECT_ORIGINAL,
    label: label,
    required: required,
    $label: labelHost,
    $input: select,
    options: (0, _utils.extractIcimsSelectOptions)(select)
  }
}
function createDateRule(label, required, dateField, labelHost, options) {
  return label
    ? {
      type: _enums.FIELD_TYPE.DATE,
      label: label,
      required: required,
      $label: labelHost,
      $input: dateField,
      ...options ? { options: options } : {}
    }
    : null
}
function createCheckboxRule(label, required, checkboxes, labelHost) {
  if (!label || 0 === checkboxes.length) return null;
  let options = checkboxes.map(checkbox => readChoiceText(checkbox, "checkbox")).filter(Boolean);
  return {
    type: _enums.FIELD_TYPE.CHECKBOX,
    label: label,
    required: required,
    $input: checkboxes[0],
    $label: labelHost,
    $checkboxs: checkboxes,
    options: options.length > 0 ? options : [label]
  }
}
function createRadioRule(label, required, radios, labelHost) {
  if (0 === radios.length) return null;
  let choiceTexts = radios.map(radio => normalizeWhitespace(readChoiceText(radio, "radio"))),
    resolvedLabel = resolvePacketRadioLabel(label, radios, choiceTexts);
  if (!resolvedLabel) return null;
  let options = choiceTexts.filter(Boolean);
  return 0 === options.length
    ? null
    : {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: resolvedLabel,
      required: required,
      $label: labelHost,
      $input: radios[0],
      $radioParent: labelHost,
      options: options
    }
}
function getRuleKey(rule) {
  return`${rule.type}:${normalizeWhitespace(rule.label).toLowerCase()}${rule.$input?.id?.startsWith("icims_f_") ? `:${rule.$input.id}` : ""}`
}
function appendUniqueRules(rules, extraRules) {
  let seenKeys = new Set(rules.map(rule => getRuleKey(rule)));
  for (let extraRule of extraRules) {
    let ruleKey = getRuleKey(extraRule);
    seenKeys.has(ruleKey) || (rules.push(extraRule), seenKeys.add(ruleKey))
  }
}
let REQUIRED_ASTERISK_PATTERN = /(^|[\s:\uff1a?\uff1f!\uff01.\u3002])\*(?=$|[\s:\uff1a])/u;  // \uff1a = full-width :, \uff1f = full-width ?, \uff01 = full-width !, \u3002 = ideographic full stop
function normalizeInlinePromptLabel(text) {
  return (0, _answer.normalizeLegacySectionLabel)((0, _utils.normalizeIcimsRuleLabel)(text).replace(/^[\s:\uff1a-]+|[\s:\uff1a-]+$/g, ""))  // \uff1a = full-width :
}
function getControlKind(element) {
  if (element.classList.contains("iCIMS_Forms_DateOnlyField")) return "date";
  if (element instanceof HTMLTextAreaElement) return "textarea";
  if (element instanceof HTMLSelectElement) return "select";
  if (!(element instanceof HTMLInputElement)) return null;
  let inputType = (element.getAttribute("type") || element.type || "text").toLowerCase().trim();
  return "radio" === inputType
    ? "radio"
    : "checkbox" === inputType
      ? "checkbox"
      : ["hidden", "submit", "button", "file"].includes(inputType)
        ? null
        : (0, _utils.isIcimsTextLikeInputType)(inputType) ? "text" : null
}
function isVisibleControl(element) {
  return !isHiddenElement(element) && isVisibleElement(element)
}
function isRequiredControl(element) {
  return !!((element instanceof HTMLInputElement
          || element instanceof HTMLSelectElement
          || element instanceof HTMLTextAreaElement)
        && element.required
      || "true" === element.getAttribute("aria-required")
      || "true" === element.getAttribute("i_required")
      || element.classList.contains("iCIMS_Forms_RequiredField")
      || element.classList.contains("Field_Required"))
    || !!element.querySelector('[aria-required="true"], [i_required="true"], .Field_Required, .iCIMS_Forms_RequiredField')
}
function resolveControlPrompt(currentParts, hasRequiredMarker, promptSegments) {
  let promptText = normalizeWhitespace(currentParts.join(" "));
  if (promptText || hasRequiredMarker) return {
    text: normalizeInlinePromptLabel(promptText),
    required: hasRequiredMarker || REQUIRED_ASTERISK_PATTERN.test(promptText)
  };
  let lastSegment = promptSegments.at(-1);
  return {
    text: normalizeInlinePromptLabel(lastSegment?.text ?? ""),
    required: lastSegment?.required ?? false
  }
}
function collectInlineControls(cell) {
  let controls = [],
    promptSegments = [],
    currentParts = [],
    hasRequiredMarker = false,
    lineBreakCount = 0,
    isAfterChoice = false,
    flushSegment = () => {
      let segmentText = normalizeWhitespace(currentParts.join(" "));
      (segmentText || hasRequiredMarker)
        && promptSegments.push({
          text: segmentText,
          required: hasRequiredMarker || REQUIRED_ASTERISK_PATTERN.test(segmentText)
        }),
        currentParts = [],
        hasRequiredMarker = false
    },
    appendText = rawText => {
      let text = normalizeWhitespace(rawText);
      text
        && !isAfterChoice
        && (REQUIRED_ASTERISK_PATTERN.test(text) && (hasRequiredMarker = true),
          currentParts.push(text),
          lineBreakCount = 0)
    },
    handleLineBreak = () => {
      if (isAfterChoice) {
        isAfterChoice = false,
          currentParts = [],
          hasRequiredMarker = false,
          lineBreakCount = 1;
        return
      }
      (lineBreakCount += 1) >= 2 && flushSegment()
    },
    resetPrompt = () => {
      promptSegments.length = 0,
        currentParts = [],
        hasRequiredMarker = false,
        lineBreakCount = 0,
        isAfterChoice = true
    },
    visitNode = node => {
      if (node.nodeType === Node.TEXT_NODE) {
        appendText(node.textContent);
        return
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      let element = node;
      if (isHiddenElement(element)) return;
      if ("BR" === element.tagName) {
        handleLineBreak();
        return
      }
      let kind = getControlKind(element);
      if (kind && isVisibleControl(element)) {
        let resolvedPrompt = resolveControlPrompt(currentParts, hasRequiredMarker, promptSegments);
        controls.push({
          kind: kind,
          element: element,
          prompt: resolvedPrompt.text,
          required: resolvedPrompt.required
        }),
          "radio" === kind || "checkbox" === kind ? isAfterChoice = true : resetPrompt();
        return
      }
      if (0 === element.childNodes.length) {
        appendText(element.textContent);
        return
      }
      for (let child of ("P" === element.tagName && (handleLineBreak(), handleLineBreak()),
        Array.from(element.childNodes)))
        visitNode(child);
      "P" === element.tagName && (handleLineBreak(), handleLineBreak())
    };
  for (let childNode of Array.from(cell.childNodes)) visitNode(childNode);
  return controls
}
function isLayoutContainerCell(cell) {
  let nestedFieldCells = Array.from(cell.querySelectorAll("td, th"))
    .filter(nestedCell => !(!(nestedCell instanceof HTMLElement)
        || !isVisibleElement(nestedCell)
        || nestedCell.closest(".iCIMS_Forms_DateOnlyField"))
      && Array.from(nestedCell.querySelectorAll("input, select, textarea, .iCIMS_Forms_DateOnlyField"))
        .some(control => !!(control instanceof HTMLElement && isVisibleControl(control)) && !!getControlKind(control)));
  if (0 === nestedFieldCells.length) return false;
  let visibleControls = Array.from(cell.querySelectorAll("input, select, textarea, .iCIMS_Forms_DateOnlyField"))
    .filter(control => !!(control instanceof HTMLElement && isVisibleControl(control)) && !!getControlKind(control));
  return visibleControls.length > 1
}
function getInlineFieldCells(root, options = {}) {
  let rootElement = root instanceof HTMLElement ? root : null,
    cells = [...rootElement?.matches("td, th") ? [rootElement] : [], ...Array.from(root.querySelectorAll("td, th"))];
  return cells.filter(cell => !(!isVisibleElement(cell)
    || cell.closest(".iCIMS_Forms_DateOnlyField")
    || cell.closest(DEPENDENT_GROUP_TABLE_SELECTOR)
    || isLayoutContainerCell(cell)
    || options.skipStructuredRows && cell.closest(".iCIMS_TableRow")
    || options.skipRepeatableSections && (isInRepeatableSection(cell) || isInExcludedCollectionGroup(cell))))
}
function createInlineSelectRule(label, required, select, labelHost) {
  let searchable = !!(0, _xpath.getFirstOrderedNode)(
    './following-sibling::div[contains(@class, "dropdown-container")]',
    select
  );
  return createSelectRule(label, required, select, labelHost, { searchable: searchable })
}
function getInlineControlRules(root, options = {}) {
  let rules = [];
  for (let cell of getInlineFieldCells(root, options)) {
    let controls = collectInlineControls(cell),
      handledElements = new Set;
    for (let control of controls) {
      if (handledElements.has(control.element)) continue;
      let controlPrompt = control.prompt;
      if ("radio" === control.kind) {
        let radio = control.element,
          radioGroupControls = controls.filter(candidate => {
            if ("radio" !== candidate.kind) return false;
            let candidateElement = candidate.element;
            return radio.name ? candidateElement.name === radio.name : candidateElement === radio
          }),
          radioGroupInputs = radioGroupControls.map(groupControl => groupControl.element);
        radioGroupInputs.forEach(groupRadio => handledElements.add(groupRadio));
        let radioRule = createRadioRule(
          controlPrompt || humanizeFieldName(radio.name || radio.id),
          radioGroupControls.some(groupControl => groupControl.required) || radioGroupInputs.some(isRequiredChoiceInput),
          radioGroupInputs,
          cell
        );
        radioRule && rules.push(radioRule);
        continue
      }
      if ("checkbox" === control.kind) {
        let checkbox = control.element,
          paragraphGroup = (0, _paragraphCheckbox.getIcimsParagraphCheckboxGroup)(checkbox);
        if (paragraphGroup) {
          paragraphGroup.inputs.forEach(paragraphInput => handledElements.add(paragraphInput));
          let paragraphRule = buildPacketCheckboxRule(paragraphGroup.inputs[0]);
          paragraphRule && rules.push(paragraphRule);
          continue
        }
        let checkboxGroupControls = controls.filter(candidate => {
            if ("checkbox" !== candidate.kind) return false;
            let candidateElement = candidate.element;
            return checkbox.name ? candidateElement.name === checkbox.name : candidateElement === checkbox
          }),
          checkboxGroupInputs = checkboxGroupControls.map(groupControl => groupControl.element);
        if (checkboxGroupInputs.forEach(groupCheckbox => handledElements.add(groupCheckbox)),
          isSignatureCheckbox(checkbox, controlPrompt)) continue;
        let checkboxRule = createCheckboxRule(
          controlPrompt || getInlineCheckboxLabel(checkbox),
          checkboxGroupControls.some(groupControl => groupControl.required)
            || checkboxGroupInputs.some(isRequiredChoiceInput),
          checkboxGroupInputs,
          cell
        );
        checkboxRule && rules.push(checkboxRule);
        continue
      }
      if (handledElements.add(control.element), controlPrompt) {
        if ("date" === control.kind) {
          let dateRule = createDateRule(
            controlPrompt,
            control.required || isRequiredControl(control.element),
            control.element,
            cell
          );
          dateRule && rules.push(dateRule);
          continue
        }
        if ("select" === control.kind) {
          let selectRule = createInlineSelectRule(
            controlPrompt,
            control.required || isRequiredControl(control.element),
            control.element,
            cell
          );
          selectRule && rules.push(selectRule);
          continue
        }
        if ("textarea" === control.kind) {
          let textareaRule = createTextRule(
            controlPrompt,
            control.required || isRequiredControl(control.element),
            control.element,
            cell
          );
          textareaRule && rules.push(textareaRule);
          continue
        }
        if ("text" === control.kind) {
          let textRule = createTextRule(
            controlPrompt,
            control.required || isRequiredControl(control.element),
            control.element,
            cell
          );
          textRule && rules.push(textRule)
        }
      }
    }
  }
  return rules
}
function getInlineCheckboxLabel(checkbox) {
  let associatedLabel = getAssociatedLabelText(checkbox);
  if (associatedLabel) return associatedLabel.replace(/[:\uff1a]\s*$/, "");  // \uff1a = full-width :
  let choiceText = readChoiceText(checkbox, "checkbox");
  if (choiceText) return choiceText.replace(/[:\uff1a]\s*$/, "");  // \uff1a = full-width :
  let cell = checkbox.closest("td, th");
  return cell ? normalizeChoicePromptLabel(getTextBeforeChoice(cell, checkbox)) : ""
}
function getDependentGroupChoiceRules() {
  let dependentTables = Array.from(document.querySelectorAll(DEPENDENT_GROUP_TABLE_SELECTOR))
      .filter(dependentTable => dependentTable instanceof HTMLElement && isVisibleElement(dependentTable)),
    rules = [];
  for (let table of dependentTables) {
    let radios = Array.from(table.querySelectorAll('input[type="radio"][name]'))
        .filter(radioInput => radioInput instanceof HTMLInputElement && isVisibleElement(radioInput)),
      radiosByName = new Map;
    for (let radio of radios) {
      let radioName = normalizeWhitespace(radio.name);
      if (!radioName) continue;
      let sameNameRadios = radiosByName.get(radioName) ?? [];
      sameNameRadios.push(radio),
        radiosByName.set(radioName, sameNameRadios)
    }
    for (let[groupName, groupRadios]of radiosByName.entries()) {
      let radioLabel = resolveRadioGroupLabel(groupRadios) || humanizeFieldName(groupName),
        radioLabelHost = getChoiceLabelHost(groupRadios, table),
        radioRule = createRadioRule(
          radioLabel,
          groupRadios.some(isRequiredChoiceInput),
          groupRadios,
          radioLabelHost
        );
      radioRule && rules.push(radioRule)
    }
    let checkboxes = Array.from(table.querySelectorAll('input[type="checkbox"]'))
      .filter(checkboxInput => checkboxInput instanceof HTMLInputElement && isVisibleElement(checkboxInput));
    for (let checkbox of checkboxes) {
      let checkboxLabel = getInlineCheckboxLabel(checkbox);
      if (!checkboxLabel || isSignatureCheckbox(checkbox, checkboxLabel)) continue;
      let checkboxLabelHost = getChoiceLabelHost([checkbox], table),
        checkboxRule = createCheckboxRule(
          checkboxLabel,
          isRequiredChoiceInput(checkbox),
          [checkbox],
          checkboxLabelHost
        );
      checkboxRule && rules.push(checkboxRule)
    }
  }
  return rules
}
function createCompositeSectionRule(label, required, compositeRoot, labelHost, childRules, asDate = false) {
  if (!label || childRules.length <= 1) return null;
  let options = (0, _utils.buildIcimsSectionOptionSummary)(childRules, { includeDescription: true });
  return asDate
    ? createDateRule(label, required, compositeRoot, labelHost, options)
    : {
      type: _enums.FIELD_TYPE.SECTION,
      label: label,
      required: required,
      $input: compositeRoot,
      children: childRules,
      options: options
    }
}
function extractRadioRule(context) {
  if (!context.supportsRadio) return null;
  let radios = Array.from(context.root.querySelectorAll('input[type="radio"]'))
    .filter(radio => (0, _utils.isVisibleIcimsElement)(radio));
  if (0 === radios.length) return null;
  let firstRadio = radios[0],
    groupRadios = firstRadio.name ? radios.filter(radio => radio.name === firstRadio.name) : radios;
  return createRadioRule(
    context.resolveLabel(firstRadio),
    context.required,
    groupRadios,
    context.labelHost
  )
}
function extractCheckboxRule(context) {
  if (!context.supportsCheckbox) return null;
  let checkboxes = Array.from(context.root.querySelectorAll('input[type="checkbox"]'))
    .filter(checkbox => (0, _utils.isVisibleIcimsElement)(checkbox));
  if (0 === checkboxes.length) return null;
  let label = context.resolveLabel(checkboxes[0]) || readChoiceText(checkboxes[0], "checkbox");
  return createCheckboxRule(label, context.required, checkboxes, context.labelHost)
}
function extractDateRule(context) {
  if (!context.supportsDate) return null;
  let dateField = context.root.querySelector(".iCIMS_Forms_DateOnlyField");
  if (!dateField || !(0, _utils.isVisibleIcimsElement)(dateField)) return null;
  let dateControl = dateField.querySelector("select, input") ?? dateField;
  return createDateRule(
    context.resolveLabel(dateControl, true),
    context.required,
    dateField,
    context.labelHost
  )
}
function extractCompositeRule(context) {
  if (!context.supportsComposite) return null;
  let compositeRoot = context.getCompositeRoot?.() ?? context.root;
  if (!compositeRoot || !(0, _utils.isVisibleIcimsElement)(compositeRoot)) return null;
  let childRules = extractCompositeChildRules(compositeRoot, context.labelHost, context.required);
  if (childRules.length <= 1) return null;
  let firstControl = compositeRoot.querySelector("select, input") ?? compositeRoot,
    label = context.resolveLabel(firstControl, context.compositeAsDate);
  return createCompositeSectionRule(
    label,
    context.required,
    compositeRoot,
    context.labelHost,
    childRules,
    context.compositeAsDate
  )
}
function isUsableSelect(select) {
  if (select.matches(":disabled") || "true" === select.getAttribute("aria-disabled")) return false;
  if ((0, _utils.isVisibleIcimsElement)(select)) return true;
  if (!select.id
    || "1" !== select.getAttribute("icimsdropdown-enabled")
    || select.closest('[hidden], [inert], [aria-hidden="true"], .iCIMS_NoDisplay'))
    return false;
  let dropdownSelect = select.nextElementSibling,
    dropdownContainer = dropdownSelect?.nextElementSibling;
  return !!dropdownSelect
    && dropdownSelect.id === `${select.id}_icimsDropdown`
    && dropdownSelect.matches(".dropdown-select")
    && "true" !== dropdownSelect.getAttribute("aria-disabled")
    && !!dropdownContainer?.matches(".dropdown-container")
    && (0, _utils.isVisibleIcimsElement)(dropdownSelect)
}
function extractSelectRule(context) {
  let select = Array.from(context.root.querySelectorAll("select")).find(candidate => isUsableSelect(candidate));
  if (!select) return null;
  let label = context.resolveLabel(select),
    searchable = context.detectSearchSelect?.(select) ?? false;
  return createSelectRule(label, context.required, select, context.labelHost, { searchable: searchable })
}
function extractTextRule(context) {
  let textarea = Array.from(context.root.querySelectorAll("textarea"))
    .find(candidate => (0, _utils.isVisibleIcimsElement)(candidate));
  if (textarea) return createTextRule(context.resolveLabel(textarea), context.required, textarea, context.labelHost);
  let input = Array.from(context.root.querySelectorAll("input"))
    .find(candidate => !!(candidate instanceof HTMLInputElement && (0, _utils.isVisibleIcimsElement)(candidate))
      && (0, _utils.isIcimsTextLikeInputType)(candidate.type));
  return input ? createTextRule(context.resolveLabel(input), context.required, input, context.labelHost) : null
}
let HOST_RULE_EXTRACTORS = [
  extractRadioRule, extractCheckboxRule, extractDateRule, extractCompositeRule, extractSelectRule,
  extractTextRule
];
function extractHostRule(context) {
  for (let extractor of HOST_RULE_EXTRACTORS) {
    let rule = extractor(context);
    if (rule) return rule
  }
  return null
}
function buildHostRule(host, labelConfig) {
  if (!(0, _utils.isVisibleIcimsElement)(host)) return null;
  let isRequired = !!host.querySelector('[aria-required="true"], [i_required="true"], .Field_Required, .iCIMS_Forms_RequiredField')
    || Array.from(host.querySelectorAll("input, select, textarea"))
      .some(control => !!(control instanceof HTMLInputElement
          || control instanceof HTMLSelectElement
          || control instanceof HTMLTextAreaElement)
        && (control.required
          || "true" === control.getAttribute("aria-required")
          || "true" === control.getAttribute("i_required")
          || control.classList.contains("iCIMS_Forms_RequiredField")));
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
  })
}
function buildSectionCellRule(cell) {
  return buildHostRule(cell, {
    getLabel: (host, input) => getHostLabel(host, input ?? host),
    normalizeLabel: _answer.normalizeLegacySectionLabel,
    supportsDate: true
  })
}
function collectRules(hosts, buildRule) {
  let rules = [];
  for (let host of hosts) {
    let rule = buildRule(host);
    rule && rules.push(rule)
  }
  return rules
}
function getSectionRowRules(row) {
  return Array.from(row.cells)
    .flatMap(cell => {
      let controls = Array.from(cell.querySelectorAll("input, select, textarea")),
        nestedTables = Array.from(cell.querySelectorAll("table"))
          .filter(table => table.parentElement?.closest("td, th") === cell && !table.closest(".iCIMS_Forms_DateOnlyField"));
      if (nestedTables.length > 0
        && controls.length > 0
        && controls.every(control => control.closest("td, th") !== cell)
        && !cell.querySelector(":scope > label"))
        return nestedTables.flatMap(nestedTable => Array.from(nestedTable.rows).flatMap(getSectionRowRules));
      let rule = buildSectionCellRule(cell);
      return rule ? [rule] : []
    })
}
function getGroupLoopName(groupLoop) {
  return normalizeWhitespace(groupLoop.getAttribute("data-group-loop-name")).toLowerCase()
}
function normalizeGroupLoopLabel(groupLoop, label) {
  let normalizedLabel = (0, _answer.normalizeLegacySectionLabel)(label),
    groupLoopName = getGroupLoopName(groupLoop);
  return matchesGroupLoopName(groupLoopName, "Education") && "Name" === normalizedLabel
    ? "School"
    : (matchesGroupLoopName(groupLoopName, "WorkExperience") || "employment" === groupLoopName) && "Name" === normalizedLabel
      ? "Employer"
      : normalizedLabel
}
function getGroupLoopCellLabel(cell) {
  let labelElement = cell.querySelector(":scope > label");
  return labelElement
    ? getVisibleText(labelElement).replace(/[:\uff1a]\s*$/, "")  // \uff1a = full-width :
    : getVisibleText(cell, ".iForm_response, label[for], input, select, textarea, button")
      .replace(
        /[:\uff1a]\s*$/,  // \uff1a = full-width :
        ""
      )
}
function buildGroupLoopCellRule(groupLoop, cell) {
  return buildHostRule(cell, {
    getLabel: host => getGroupLoopCellLabel(host),
    normalizeLabel: label => normalizeGroupLoopLabel(groupLoop, label),
    supportsRadio: true
  })
}
function getGroupLoopRowRules(groupLoop, row) {
  let cells = Array.from(row.children)
    .filter(child => child instanceof HTMLElement && child.className.includes("cell"));
  return collectRules(cells, cell => buildGroupLoopCellRule(groupLoop, cell))
}
function getGroupLoopRules(groupLoop) {
  if (!getGroupLoopName(groupLoop)) return [];
  let rows = Array.from(groupLoop.children)
    .filter(child => child instanceof HTMLElement && child.className.includes("row"));
  return rows.flatMap(row => getGroupLoopRowRules(groupLoop, row))
}
function extractSectionRules(section) {
  let infoRows = (0, _xpath.getOrderedNodes)(
    ".//div[contains(@class, 'iCIMS_TableRow') and .//div[contains(@class, 'iCIMS_InfoField')]]",
    section
  );
  if (infoRows.length > 0) return infoRows.map(infoRow => buildInfoRowRule(infoRow)).filter(Boolean);
  let groupLoopTables = section.matches("table.iCIMS_groupLoopTable")
    ? [section]
    : Array.from(section.querySelectorAll("table.iCIMS_groupLoopTable"));
  if (groupLoopTables.some(table => table.querySelector("td table, th table")))
    return getInlineControlRules(section, { skipRepeatableSections: false, skipStructuredRows: true });
  let groupLoopRules = getGroupLoopRules(section);
  if (groupLoopRules.length > 0) return groupLoopRules;
  if ("table" !== section.tagName.toLowerCase()) {
    let nestedGroupLoopTables = Array.from(section.querySelectorAll("table.iCIMS_groupLoopTable")),
      tableRules = nestedGroupLoopTables.flatMap(table => Array.from(table.rows).flatMap(row => getSectionRowRules(row)));
    if (tableRules.length > 0) return tableRules
  }
  let rows = Array.from(section.rows ?? []),
    rowRules = rows.flatMap(row => getSectionRowRules(row));
  return rowRules.length > 0
    ? rowRules
    : getInlineControlRules(section, { skipRepeatableSections: false, skipStructuredRows: true })
}
function extractCompositeChildRules(compositeRoot, labelHost, required) {
  let cells = (0, _xpath.getOrderedNodes)(".//div[contains(@class, 'iCIMS_TableCell')]", compositeRoot),
    rules = [],
    salaryField = compositeRoot.querySelector(".iCIMS_Forms_SalaryField"),
    salaryPrefix = salaryField && compositeRoot.ownerDocument.querySelectorAll(".iCIMS_Forms_SalaryField").length > 1
      ? getVisibleText(labelHost.querySelector("label"))
      : "";
  for (let cell of cells) {
    let labelElement = cell.querySelector("label"),
      cellLabel = getVisibleText(labelElement),
      label = salaryPrefix && cellLabel ? `${salaryPrefix} - ${cellLabel}` : cellLabel;
    if (!label) continue;
    let select = cell.querySelector("select");
    if (select) {
      rules.push({
        type: _enums.FIELD_TYPE.SELECT_ORIGINAL,
        label: (0, _utils.normalizeIcimsAddressTypeLabel)(label, select),
        required: required,
        $label: labelHost,
        $input: select,
        options: (0, _utils.extractIcimsSelectOptions)(select)
      });
      continue
    }
    let input = cell.querySelector('input[type="text"], input[type="number"]');
    input && rules.push({
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: required,
      $input: input,
      $label: labelHost
    })
  }
  return rules
}
function buildInfoRowRule(row) {
  let infoField = row.querySelector("div.iCIMS_InfoField");
  if (!isVisibleElement(row) || !infoField) return null;
  let labels = (0, _xpath.getOrderedNodes)(".//label", row),
    label = getVisibleText(labels[0]);
  if ((0, _lodashEs.isEmpty)(label)) return null;
  let formatHint = getVisibleText(labels[1]),
    isRequired = !!(0, _xpath.getFirstOrderedNode)(".//span[contains(@class, 'Field_Required')]", row),
    infoData = row.querySelector("div.iCIMS_InfoData");
  if (!infoData) {
    let checkboxes = Array.from(infoField.querySelectorAll('input[type="checkbox"]'))
      .filter(checkbox => (0, _utils.isVisibleIcimsElement)(checkbox) && !checkbox.matches(":disabled"));
    return createCheckboxRule(
      label,
      isRequired || checkboxes.some(isRequiredChoiceInput),
      checkboxes,
      infoField
    )
  }
  return extractHostRule({
    root: infoData,
    labelHost: infoField,
    required: !!isRequired,
    supportsComposite: true,
    supportsDate: true,
    getCompositeRoot: () => infoData,
    compositeAsDate: "(Month / Day / Year)" === formatHint,
    detectSearchSelect: select => !!(0, _xpath.getFirstOrderedNode)(
      './following-sibling::div[contains(@class, "dropdown-container")]',
      select
    ),
    resolveLabel: (_control, isDate = false) => isDate ? normalizeDateLabel(label) : label
  })
}
function normalizePhoneChildLabel(label) {
  let normalizedLabel = normalizeWhitespace(label).toLowerCase();
  return "type" === normalizedLabel || normalizedLabel.startsWith("type ") || normalizedLabel.startsWith("type -")
    ? "Phone Type"
    : "country code" === normalizedLabel
      || "phone country code" === normalizedLabel
      || normalizedLabel.startsWith("country code ")
      ? "Phone Country Code"
      : "number" === normalizedLabel
        || normalizedLabel.startsWith("number ")
        || "phone" === normalizedLabel
        || normalizedLabel.startsWith("phone ")
        ? "Phone Number"
        : label
}
function isPhoneCollectionLegend(legend) {
  let normalizedLegend = normalizeWhitespace(legend).toLowerCase();
  return /^phones?\b/.test(normalizedLegend) || /\bphone number\b/.test(normalizedLegend)
}
function isPhoneCollectionGroup(legend, childLabels) {
  return !!isPhoneCollectionLegend(legend)
    || childLabels.some(childLabel => "Phone Number" === childLabel || "Phone Country Code" === childLabel)
}
function buildPhoneCollectionRule(collectionGroup) {
  let rows = (0, _xpath.getOrderedNodes)(".//div[contains(@class, 'iCIMS_TableRow')]", collectionGroup),
    childRules = [];
  for (let row of rows) {
    let rule = buildInfoRowRule(row);
    rule && childRules.push({ ...rule, label: normalizePhoneChildLabel(rule.label) })
  }
  if (0 === childRules.length) return null;
  let legend = normalizeWhitespace(collectionGroup.querySelector("legend")?.textContent),
    isPhoneCollection = isPhoneCollectionGroup(legend, childRules.map(childRule => childRule.label));
  return (/^addresses?\b/i.test(legend)
    && console.info(`[IcimsAddressDebug] phone collection gate ${JSON.stringify({
      childRuleCount: childRules.length,
      isPhoneCollection: isPhoneCollection,
      phoneNumberChildCount: childRules.filter(childRule => "Phone Number" === childRule.label).length,
      phoneCountryCodeChildCount: childRules.filter(childRule => "Phone Country Code" === childRule.label).length,
      phoneTypeChildCount: childRules.filter(childRule => "Phone Type" === childRule.label).length
    })}`),
    isPhoneCollection)
    ? {
      type: _enums.FIELD_TYPE.SECTION,
      label: "Phones",
      required: childRules.some(childRule => childRule.required),
      $input: collectionGroup,
      children: childRules,
      options: (0, _utils.buildIcimsSectionOptionSummary)(childRules, { forceOptionsArray: true })
    }
    : null
}
function getLegacyCellLabel(cell, input) {
  for (let childNode of Array.from(cell.childNodes)) {
    let hasControl = childNode instanceof HTMLElement
      && (childNode.matches("input, select, textarea") || !!childNode.querySelector("input, select, textarea"));
    if (hasControl) break;
    let text = getNodeVisibleText(childNode).replace(/[:\uff1a]\s*$/, "");  // \uff1a = full-width :
    if (text) return text
  }
  if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement || input instanceof HTMLTextAreaElement) {
    let labelText = getAssociatedLabelText(input);
    if (labelText) return labelText.replace(/[:\uff1a]\s*$/, "")  // \uff1a = full-width :
  }
  return normalizeWhitespace(input ? getFieldLabel(input) : "").replace(/[:\uff1a]\s*$/, "")  // \uff1a = full-width :
}
function buildLegacyCellRule(cell) {
  return buildHostRule(cell, {
    getLabel: (host, input) => getLegacyCellLabel(host, input),
    supportsCheckbox: true,
    supportsComposite: true,
    supportsDate: true,
    supportsRadio: true
  })
}
function getLegacyGroupRules() {
  let fieldsets = Array.from(document.querySelectorAll("fieldset.group")),
    visibleFieldsets = fieldsets.filter(fieldset => isVisibleElement(fieldset)),
    rules = [];
  for (let fieldset of visibleFieldsets) {
    let groupLoopNames = new Set(Array
      .from(fieldset.querySelectorAll(".icims_group_loop[data-group-loop-name]"))
      .map(groupLoop => normalizeWhitespace(groupLoop.getAttribute("data-group-loop-name")).toLowerCase())
      .filter(Boolean));
    if (groupLoopNames.has("education")
      || groupLoopNames.has("workexperience")
      || groupLoopNames.has("employment")
      || groupLoopNames.has("workhistory"))
      continue;
    let rows = Array.from(fieldset.children)
      .filter(child => child instanceof HTMLElement && child.classList.contains("row"));
    for (let row of rows) {
      let cells = Array.from(row.children)
        .filter(child => child instanceof HTMLElement && child.classList.contains("cell") && !child.classList.contains("spacer"));
      for (let cell of cells) {
        let rule = buildLegacyCellRule(cell);
        rule && rules.push(rule)
      }
    }
  }
  return rules
}
function extractQuestionPageRules() {
  let tableRows = (0, _xpath.getOrderedNodes)("//div[contains(@class, 'iCIMS_TableRow')]", document),
    rules = [];
  for (let row of tableRows) {
    if (isInRepeatableSection(row) || isInExcludedCollectionGroup(row)) continue;
    let rule = buildInfoRowRule(row);
    rule && rules.push(rule)
  }
  if (0 === rules.length) {
    let labeledControls = Array.from(document.querySelectorAll('tr select[aria-label], tr input[type="text"][aria-label]'));
    for (let control of labeledControls) {
      if (!(control instanceof HTMLElement)
        || null === control.offsetParent
        || isInRepeatableSection(control)
        || isInExcludedCollectionGroup(control)) continue;
      let label = getTableCellFieldLabel(control);
      if (!label) continue;
      let isRequired = "true" === control.getAttribute("aria-required") || "true" === control.getAttribute("i_required");
      if (control instanceof HTMLSelectElement) {
        rules.push({
          type: _enums.FIELD_TYPE.SELECT_ORIGINAL,
          label: (0, _utils.normalizeIcimsAddressTypeLabel)(label, control),
          required: isRequired,
          $label: control,
          $input: control,
          options: (0, _utils.extractIcimsSelectOptions)(control)
        });
        continue
      }
      rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: isRequired,
        $label: control,
        $input: control
      })
    }
  }
  appendUniqueRules(
    rules,
    getInlineControlRules(document, { skipRepeatableSections: true, skipStructuredRows: true })
  ),
    appendUniqueRules(rules, getDependentGroupChoiceRules());
  let submitButton = (0, _xpath.getFirstOrderedNode)(".//input[@type='submit' and @value=\"Submit Profile\"]"),
    submitText = submitButton ? submitButton.textContent?.trim() : "";
  return [rules, submitText]
}
function extractProfilePageRules() {
  let groups = (0, _xpath.getOrderedNodes)("//*[@role='group']", document),
    rules = [],
    groupElements = groups.filter(node => node instanceof HTMLElement),
    addressDebugStats = {
      seen: 0,
      skippedAsPhone: 0,
      skippedAsRepeatable: 0,
      skippedAsIgnored: 0,
      extracted: 0,
      extractReturnedEmpty: 0
    };
  for (let group of groups) {
    let groupElement = group,
      subHeader = (0, _xpath.getFirstOrderedNode)(
        ".//h2[contains(@class, 'iCIMS_SubHeader') or @id=\"iCIMS_BasicProfilePane_Title\"]",
        group
      );
    if (!subHeader) continue;
    let sectionTitle = subHeader?.textContent?.trim();
    if ((0, _lodashEs.isEmpty)(sectionTitle)) continue;
    if (isEducationSectionTitle(sectionTitle) || isEmploymentSectionTitle(sectionTitle)) {
      let sectionSnapshots = getSectionSnapshots(groupElement);
      if (sectionSnapshots.length > 0) {
        let infoRows = (0, _xpath.getOrderedNodes)(
          ".//div[contains(@class, 'iCIMS_TableRow') and .//div[contains(@class, 'iCIMS_InfoField')]]",
          groupElement
        );
        for (let infoRow of infoRows) {
          let isInSnapshot = sectionSnapshots.some(snapshot => snapshot.contains(infoRow));
          if (isInSnapshot) continue;
          let infoRowRule = buildInfoRowRule(infoRow);
          infoRowRule && rules.push(infoRowRule)
        }
      }
      continue
    }
    let phoneCollectionGroups = new Set, hasPhoneCollection = false;
    for (let collectionFieldset of Array.from(groupElement.querySelectorAll("fieldset.iCIMS_CollectionGroup"))) {
      let phoneRule = buildPhoneCollectionRule(collectionFieldset);
      phoneRule
        && (phoneCollectionGroups.add(collectionFieldset),
          hasPhoneCollection || (hasPhoneCollection = true, rules.push(phoneRule)))
    }
    let tableRows = (0, _xpath.getOrderedNodes)(".//div[contains(@class, 'iCIMS_TableRow')]", groupElement);
    for (let tableRow of tableRows) {
      let collectionGroup = tableRow.closest("fieldset.iCIMS_CollectionGroup"),
        isAddressGroup = /^addresses?\b/i.test(normalizeWhitespace(collectionGroup?.querySelector("legend")?.textContent));
      if (isAddressGroup && (addressDebugStats.seen += 1),
        collectionGroup && phoneCollectionGroups.has(collectionGroup)) {
        isAddressGroup && (addressDebugStats.skippedAsPhone += 1);
        continue
      }
      if (isInRepeatableSection(tableRow)) {
        isAddressGroup && (addressDebugStats.skippedAsRepeatable += 1);
        continue
      }
      if (isInExcludedCollectionGroup(tableRow)) {
        isAddressGroup && (addressDebugStats.skippedAsIgnored += 1);
        continue
      }
      let rowRule = buildInfoRowRule(tableRow);
      rowRule
        ? (isAddressGroup && (addressDebugStats.extracted += 1),
          rules.push(rowRule))
        : isAddressGroup && (addressDebugStats.extractReturnedEmpty += 1)
    }
  }
  let profileRows = Array.from(document.querySelectorAll(".iCIMS_TableRow"));
  for (let profileRow of profileRows) {
    if (!profileRow.closest(".iCIMS_ProfileFormTable")
      || groupElements.some(groupElement => groupElement.contains(profileRow))
      || isInRepeatableSection(profileRow)
      || isInExcludedCollectionGroup(profileRow)) continue;
    let profileRowRule = buildInfoRowRule(profileRow);
    profileRowRule && rules.push(profileRowRule)
  }
  let submitButton = (0, _xpath.getFirstOrderedNode)(".//input[@type='submit' and @value=\"Submit Profile\"]"),
    submitText = submitButton ? submitButton.textContent?.trim() : "";
  return addressDebugStats.seen > 0
    && console.info(`[IcimsAddressDebug] profile row gate ${JSON.stringify(addressDebugStats)}`),
    [rules, submitText]
}
function getSelectedOptionText(select) {
  let selectedOption = select.selectedOptions?.[0] ?? select.options?.[select.selectedIndex] ?? null;
  if (!selectedOption) return "";
  let optionText = normalizeWhitespace(selectedOption.text),
    optionValue = normalizeWhitespace(selectedOption.value);
  return !optionText || "0" === optionValue || /make a selection/i.test(optionText) ? "" : optionText
}
function readSelectValue(select) {
  if (select.multiple)
    return Array
      .from(select.selectedOptions ?? [])
      .filter(option => !option.disabled
        && !option.parentElement?.matches("optgroup:disabled")
        && !(0, _utils.isIcimsPlaceholderSelectOptionText)(option.text))
      .map(option => normalizeWhitespace(option.text))
      .filter(Boolean);
  let selectedText = getSelectedOptionText(select);
  if (selectedText) return selectedText;
  let dropdownText = normalizeWhitespace(select.nextElementSibling?.textContent);
  if (dropdownText && !/make a selection/i.test(dropdownText)) return dropdownText;
  let rawValue = normalizeWhitespace(select.value);
  return "0" === rawValue ? "" : rawValue
}
function readDateValue(dateField) {
  let dateControls = (0, _utils.getIcimsDateControls)(dateField);
  if (!dateControls) return "";
  let{ monthSelect: monthSelect, daySelect: daySelect, yearInput: yearInput } = dateControls,
    monthOption = monthSelect?.selectedOptions?.[0] ?? monthSelect?.options?.[monthSelect.selectedIndex] ?? null,
    dayOption = daySelect?.selectedOptions?.[0] ?? daySelect?.options?.[daySelect.selectedIndex] ?? null,
    month = (0, _utils.getMonthNumber)(monthOption?.value || monthOption?.text || ""),
    day = (0, _utils.padDatePart)(normalizeWhitespace(dayOption?.value || dayOption?.text || "")),
    year = normalizeWhitespace(yearInput?.value);
  return !/^\d{4}$/.test(year)
    || monthSelect && (!month || 1 > Number(month) || Number(month) > 12)
    || daySelect && (!/^\d{2}$/.test(day) || 1 > Number(day) || Number(day) > 31)
    ? ""
    : [year, month, day].filter(Boolean).join("-")
}
function readCheckboxValue(rule) {
  let checkboxes = (rule.$checkboxs ?? []).filter(checkbox => checkbox instanceof HTMLInputElement);
  return 0 === checkboxes.length
    ? ""
    : 1 === checkboxes.length
      ? checkboxes[0].checked ? "true" : ""
      : checkboxes.map((checkbox, index) => checkbox.checked
          ? normalizeWhitespace(rule.options?.[index] || checkbox.value || checkbox.getAttribute("aria-label"))
          : "")
        .filter(Boolean)
}
function readRuleValue(rule) {
  switch (rule.type) {
    case _enums.FIELD_TYPE.TEXT:
      return normalizeWhitespace(rule.$input?.value);
    case _enums.FIELD_TYPE.SELECT:
    case _enums.FIELD_TYPE.SELECT_ORIGINAL:
      return readSelectValue(rule.$input);
    case _enums.FIELD_TYPE.DATE:
      return readDateValue(rule.$input);
    case _enums.FIELD_TYPE.CHECKBOX:
      return readCheckboxValue(rule);
    case _enums.FIELD_TYPE.RADIOGROUP: {
      let radioRule = rule,
        anchorRadio = radioRule.$input instanceof HTMLInputElement ? radioRule.$input : null,
        radios = Array.from(radioRule.$radioParent?.querySelectorAll('input[type="radio"]') ?? []),
        groupRadios = anchorRadio?.name ? radios.filter(radio => radio.name === anchorRadio.name) : radios,
        checkedIndex = groupRadios.findIndex(radio => radio.checked);
      if (checkedIndex < 0) return "";
      return normalizeWhitespace(radioRule.options?.[checkedIndex] || groupRadios[checkedIndex]?.value)
    }
    case _enums.FIELD_TYPE.SECTION:
      return buildValueMap(rule.children ?? []);
    default:
      return ""
  }
}
function buildValueMap(rules) {
  let values = {};
  for (let rule of rules) values[rule.label] = readRuleValue(rule);
  return values
}
function getRuleAttributeHost(rule) {
  let input = rule.$input;
  return input && "function" == typeof input.getAttribute && "function" == typeof input.setAttribute ? input : null
}
function resolveEducationSnapshotIndex(rowElement, index, options) {
  if (!options.markEducationRows && !options.includeEducationSnapshotIndex) return null;
  let indexAttribute = rowElement?.getAttribute(_snapshotAlignment.ICIMS_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE);
  if (options.markEducationRows
    && rowElement
    && (indexAttribute = String(index),
      rowElement.setAttribute(
        _snapshotAlignment.ICIMS_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE,
        indexAttribute
      )),
    !options.includeEducationSnapshotIndex || !indexAttribute)
    return null;
  let snapshotIndex = Number(indexAttribute);
  return Number.isInteger(snapshotIndex) && snapshotIndex >= 0 ? snapshotIndex : null
}
function buildEducationSnapshot(rule, index, options) {
  let snapshot = buildValueMap(rule.children ?? []),
    rowElement = getRuleAttributeHost(rule),
    snapshotIndex = resolveEducationSnapshotIndex(rowElement, index, options),
    educationTrace = rowElement
      ? (0, _educationItemTrace.getEducationTraceForRow)(rowElement, {
        attributes: _snapshotAlignment.ICIMS_EDUCATION_TRACE_ATTRIBUTES,
        includeEducationTrace: options.includeEducationTrace,
        markEducationRows: options.markEducationRows,
        runId: options.educationTraceRunId,
        snapshotIndex: index
      })
      : null;
  return null !== snapshotIndex && (snapshot[_snapshotAlignment.ICIMS_EDUCATION_SNAPSHOT_INDEX_KEY] = snapshotIndex),
    educationTrace && (snapshot[_educationItemTrace.EDUCATION_TRACE_KEY] = educationTrace),
    snapshot
}
function flattenSectionRules(rules) {
  return rules.flatMap(rule => rule.type === _enums.FIELD_TYPE.SECTION && Array.isArray(rule.children) ? flattenSectionRules(rule.children) : [rule])
}
function buildFormSnapshot(rules, options = {}) {
  let snapshot = {},
    educationSnapshots = [],
    employmentSnapshots = [];
  for (let rule of flattenSectionRules(rules)) {
    if (rule.type === _enums.FIELD_TYPE.EDUCATION) {
      educationSnapshots.push(buildEducationSnapshot(rule, educationSnapshots.length, options));
      continue
    }
    if (rule.type === _enums.FIELD_TYPE.EMPLOYMENT) {
      employmentSnapshots.push(buildValueMap(rule.children ?? []));
      continue
    }
    snapshot[rule.label] = readRuleValue(rule)
  }
  return educationSnapshots.length > 0 && (snapshot.education = educationSnapshots),
    employmentSnapshots.length > 0 && (snapshot.employment = employmentSnapshots),
    snapshot
}
function getPacketPageRules() {
  return mergeRepeatableSectionRules(getPacketFormRules())
}
function getProfilePageRules() {
  let[profileRules] = extractProfilePageRules();
  return mergeRepeatableSectionRules(profileRules)
}
function getQuestionPageRules() {
  let[questionRules] = extractQuestionPageRules();
  return 0 === questionRules.length && (questionRules = getLegacyGroupRules()),
    mergeRepeatableSectionRules(questionRules)
}
function getLegacyPageRules() {
  let legacyRules = getLegacyGroupRules();
  return mergeRepeatableSectionRules(legacyRules)
}
function getDefaultPageRules() {
  let rules = getLabeledCellRules();
  return appendUniqueRules(
    rules,
    getInlineControlRules(document, { skipRepeatableSections: true, skipStructuredRows: true })
  ),
    appendUniqueRules(rules, getDependentGroupChoiceRules()),
    mergeRepeatableSectionRules(rules)
}
function getComboRuleKey(rule) {
  let normalizedLabel = (0, _utils.normalizeIcimsRuleLabel)(rule.label).toLowerCase();
  if (!normalizedLabel) return "";
  let input = rule.$input,
    inputId = normalizeWhitespace(input?.id || input?.getAttribute?.("id")),
    inputName = normalizeWhitespace(input?.name || input?.getAttribute?.("name"));
  return JSON.stringify([normalizedLabel, rule.type, inputId ? `id:${inputId}` : inputName ? `name:${inputName}` : ""])
}
function getNormalizedRuleOptions(rule) {
  let options = rule.options;
  return Array.isArray(options)
    ? options
      .map(option => "string" == typeof option ? (0, _utils.normalizeIcimsWhitespace)(option) : "")
      .filter(option => option && !(0, _utils.isIcimsPlaceholderSelectOptionText)(option))
      .map(option => option.toLowerCase())
    : []
}
function isSelectRule(rule) {
  return rule.type === _enums.FIELD_TYPE.SELECT || rule.type === _enums.FIELD_TYPE.SELECT_ORIGINAL
}
function isChoiceRule(rule) {
  return rule.type === _enums.FIELD_TYPE.CHECKBOX || rule.type === _enums.FIELD_TYPE.RADIOGROUP
}
function flattenComboRules(rules) {
  let flatRules = [];
  for (let rule of rules)
    if (rule.type !== _enums.FIELD_TYPE.EDUCATION && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT) {
      if (rule.type === _enums.FIELD_TYPE.SECTION && Array.isArray(rule.children)) {
        flatRules.push(...rule.children);
        continue
      }
      flatRules.push(rule)
    }
  return flatRules
}
function collectChoiceOptions(rules) {
  let choiceOptions = new Set;
  for (let rule of rules)
    if (isChoiceRule(rule)) for (let option of getNormalizedRuleOptions(rule)) choiceOptions.add(option);
  return choiceOptions
}
function haveSelectOptionsChanged(previousRule, nextRule) {
  if (!isSelectRule(previousRule) || !isSelectRule(nextRule)) return false;
  let previousOptions = getNormalizedRuleOptions(previousRule),
    nextOptions = getNormalizedRuleOptions(nextRule);
  return 0 !== nextOptions.length
    && (0 === previousOptions.length
      || previousOptions.length !== nextOptions.length
      || nextOptions.some((option, index) => option !== previousOptions[index]))
}
function getIcimsComboQuestionRules(previousRules, currentRules) {
  let rulesByKey = new Map,
    previousFlatRules = flattenComboRules(excludeIcimsDisabledRules(previousRules)),
    previousChoiceOptions = collectChoiceOptions(previousFlatRules),
    newRules = [];
  for (let rule of previousFlatRules) {
    let ruleKey = getComboRuleKey(rule);
    ruleKey && !rulesByKey.has(ruleKey) && rulesByKey.set(ruleKey, rule)
  }
  for (let currentRule of flattenComboRules(excludeIcimsDisabledRules(currentRules))) {
    let currentKey = getComboRuleKey(currentRule);
    if (!currentKey) continue;
    let existingRule = rulesByKey.get(currentKey);
    if (!existingRule) {
      if (previousChoiceOptions.has((0, _utils.normalizeIcimsRuleLabel)(currentRule.label).toLowerCase())) continue;
      rulesByKey.set(currentKey, currentRule),
        newRules.push(currentRule);
      continue
    }
    haveSelectOptionsChanged(existingRule, currentRule)
      && (rulesByKey.set(currentKey, currentRule),
        newRules.push(currentRule))
  }
  return newRules
}
function excludeIcimsDisabledRules(rules) {
  return rules.flatMap(rule => {
    let input = rule.$input;
    if (input?.disabled === true || input?.matches?.(":disabled") || input?.getAttribute?.("aria-disabled") === "true")
      return [];
    if (rule.type === _enums.FIELD_TYPE.SECTION && Array.isArray(rule.children)) {
      let enabledChildren = excludeIcimsDisabledRules(rule.children);
      if (!enabledChildren.length) return [];
      if (enabledChildren.length !== rule.children.length
        || enabledChildren.some((child, index) => child !== rule.children[index]))
        return [
          {
            ...rule,
            children: enabledChildren,
            options: (0, _utils.buildIcimsSectionOptionSummary)(
              enabledChildren,
              { includeDescription: true, forceOptionsArray: true }
            )
          }
        ]
    }
    return [rule]
  })
}
function getPrecedingParagraphLabel(currencyField) {
  let previousParagraph = currencyField.previousElementSibling;
  return previousParagraph?.tagName !== "P"
    || previousParagraph.querySelector("input, select, textarea")
    || !isVisibleElement(previousParagraph)
    ? ""
    : getVisibleText(previousParagraph)
}
function getCurrencyFieldRules() {
  let rules = [];
  for (let currencyField of document.querySelectorAll(".iCIMS_Forms_CurrencyField")) {
    if (!isVisibleElement(currencyField) || isInRepeatableSection(currencyField)) continue;
    let cell = currencyField.closest("td, th"),
      label = getVisibleText(cell, "input,select,textarea,.iCIMS_Forms_CurrencyField")
        || getPrecedingParagraphLabel(currencyField);
    if (!label) continue;
    let currencySelect = currencyField.querySelector('select[id$="_Currency"]'),
      amountInput = currencyField.querySelector('input[validatesalaryamnt="true"]');
    if (currencySelect) {
      let currencyRule = createSelectRule(
        `${label} - Currency`,
        isIcimsRequired(currencySelect),
        currencySelect,
        currencyField
      );
      currencyRule && rules.push(currencyRule)
    }
    if (amountInput) {
      let amountRule = createTextRule(
        `${label} - Amount (Numbers only)`,
        isIcimsRequired(amountInput),
        amountInput,
        currencyField
      );
      amountRule && rules.push(amountRule)
    }
  }
  return rules
}
function extractRules() {
  let pageType = detectIcimsPageType(),
    rules = pageType ? PAGE_TYPE_RULE_EXTRACTORS[pageType]() : getDefaultPageRules(),
    countyInput = document.querySelector('[id$="PersonProfileFields.AddressCounty"]');
  if (countyInput) {
    let relabelStateFields = levelRules => {
      for (let rule of levelRules)
        "County" === rule.label
          && rule.$input?.id?.endsWith("PersonProfileFields.AddressState")
          && (rule.label = "State/Province"),
          "children" in rule && Array.isArray(rule.children) && relabelStateFields(rule.children)
    };
    relabelStateFields(rules)
  }
  let scopeRuleLabels = levelRules => {
    for (let rule of levelRules)
      rule.$input
        && !/^(Employment \d+|High School|College|Graduate School|Business School|Other School) - /.test(rule.label)
        && (rule.label = (0, _portalLocation.scopeIcimsPortalLocationLabel)(rule.label, rule.$input),
          rule.label = (0, _referenceFields.scopeIcimsReferenceLabel)(rule.label, rule.$input)),
        "children" in rule && Array.isArray(rule.children) && scopeRuleLabels(rule.children)
  };
  scopeRuleLabels(rules);
  let currencyRules = getCurrencyFieldRules(),
    currencyInputs = new Set(currencyRules.map(rule => rule.$input)),
    enabledRules = excludeIcimsDisabledRules((0, _createLogin.excludeIcimsCreateLoginCredentialRules)([...rules.filter(rule => !currencyInputs.has(rule.$input)), ...currencyRules]));
  return (0, _ssn.excludeIcimsSsnRules)((0, _stateCandidates.applyIcimsUSStateCandidates)(enabledRules))
}
function getFormSnapshot(rules = extractRules(), options = {}) {
  return buildFormSnapshot(rules, options)
}
function getEducationRules() {
  return getSectionRules(EDUCATION_SECTION_CONFIG)
}
function getExperienceRules() {
  return getSectionRules(EMPLOYMENT_SECTION_CONFIG)
}
