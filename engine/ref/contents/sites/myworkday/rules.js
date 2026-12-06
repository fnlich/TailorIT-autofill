var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "myExperienceEmploymentSectionXpath",
    () => myExperienceEmploymentSectionXpath
  ),
  parcelHelpers.export(
    exports,
    "isWorkdayEmploymentSectionHeading",
    () => isWorkdayEmploymentSectionHeading
  ),
  parcelHelpers.export(
    exports,
    "WORKDAY_FORCED_CHECKBOX_ATTRIBUTE",
    () => WORKDAY_FORCED_CHECKBOX_ATTRIBUTE
  ),
  parcelHelpers.export(exports, "isWorkdaySkillsFieldLabel", () => isWorkdaySkillsFieldLabel),
  parcelHelpers.export(exports, "getWorkdayRegularRules", () => getWorkdayRegularRules),
  parcelHelpers.export(
    exports,
    "findWorkdaySkillsProgressLabel",
    () => findWorkdaySkillsProgressLabel
  ),
  parcelHelpers.export(
    exports,
    "findWorkdayCountryProgressLabels",
    () => findWorkdayCountryProgressLabels
  ),
  parcelHelpers.export(
    exports,
    "findFilledMyExperienceProgressLabels",
    () => findFilledMyExperienceProgressLabels
  ),
  parcelHelpers.export(
    exports,
    "findFilledWorkdayDisabilityLanguageProgressLabels",
    () => findFilledWorkdayDisabilityLanguageProgressLabels
  ),
  parcelHelpers.export(
    exports,
    "findFilledWorkdaySelfIdentifyCheckboxProgressLabels",
    () => findFilledWorkdaySelfIdentifyCheckboxProgressLabels
  ),
  parcelHelpers.export(
    exports,
    "findUnfilledWorkdaySelfIdentifyCheckboxProgressLabels",
    () => findUnfilledWorkdaySelfIdentifyCheckboxProgressLabels
  ),
  parcelHelpers.export(
    exports,
    "disambiguateWorkdayDuplicateRuleLabels",
    () => disambiguateWorkdayDuplicateRuleLabels
  ),
  parcelHelpers.export(
    exports,
    "buildWorkdayDisambiguatedFlatAnswers",
    () => buildWorkdayDisambiguatedFlatAnswers
  ),
  parcelHelpers.export(
    exports,
    "getWorkdayRuleSectionHeading",
    () => getWorkdayRuleSectionHeading
  ),
  parcelHelpers.export(exports, "getWorkdayDateDescription", () => getWorkdayDateDescription),
  parcelHelpers.export(exports, "getWorkdaySalaryFieldType", () => getWorkdaySalaryFieldType),
  parcelHelpers.export(exports, "isWorkdaySelfIdentifyLabel", () => isWorkdaySelfIdentifyLabel),
  parcelHelpers.export(exports, "isWorkdayInputSelected", () => isWorkdayInputSelected),
  parcelHelpers.export(
    exports,
    "isWorkdaySelfIdentifyInputSelected",
    () => isWorkdaySelfIdentifyInputSelected
  ),
  parcelHelpers.export(exports, "getWorkdayInputLabelText", () => getWorkdayInputLabelText),
  parcelHelpers.export(exports, "getWorkdayEducationApiBase", () => getWorkdayEducationApiBase),
  parcelHelpers.export(exports, "employmentGroupXpath", () => employmentGroupXpath),
  parcelHelpers.export(exports, "educationGroupXpath", () => educationGroupXpath),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "isWorkdayRuleRequired", () => isWorkdayRuleRequired),
  parcelHelpers.export(exports, "getEduRules", () => getEduRules),
  parcelHelpers.export(exports, "getExpRules", () => getExpRules),
  parcelHelpers.export(exports, "getSubmitButtonText", () => getSubmitButtonText),
  parcelHelpers.export(exports, "getGroupSnapshot", () => getGroupSnapshot),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _checkboxLabel = require("~contents/methods/checkbox-label"),
  _observer = require("~contents/methods/observer"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _fieldLabel = require("~utils/fieldLabel"),
  _educationItemTrace = require("../education-item-trace"),
  _fiberOptions = require("./fiber-options"),
  _formLoss = require("./form-loss"),
  _rulesContract = require("./rules-contract"),
  _snapshotAlignment = require("./snapshot-alignment");
let xpathQuote = text => `"${text}"`,
  xpathSingleQuote = text => `'${text}'`;
function myExperienceEmploymentSectionXpath() {
  return (0, _rulesContract.experienceSections).myExperienceEmploymentSectionXp()
}
function myExperienceEmploymentFieldsPredicate() {
  return (0, _rulesContract.experienceSections)
    .myExperienceEmploymentFieldIds()
    .map(fieldId => `.//*[@data-automation-id=${xpathQuote(fieldId)}]`)
    .join(" and ")
}
function isWorkdayEmploymentSectionHeading(headingText, headingElement) {
  let cleanedHeading = cleanHeadingText(headingText);
  if ((0, _rulesContract.experienceSections).employmentSectionNames().has(cleanedHeading)) return true;
  if (cleanedHeading !== (0, _rulesContract.experienceSections).myExperienceAliasName() || headingElement?.tagName !== "H4") return false;
  let sectionId = (0, _rulesContract.experienceSections).myExperienceSectionId(),
    parentGroup = headingElement.parentElement;
  return headingElement.getAttribute?.("id") === sectionId
    && parentGroup?.getAttribute?.("role") === "group"
    && parentGroup?.getAttribute?.("aria-labelledby") === sectionId
}
let WORKDAY_FORCED_CHECKBOX_ATTRIBUTE = "data-ti-workday-forced-checkbox",
  ACTIVE_LISTBOX_CONTAINER_CSS = '[data-automation-id="activeListContainer"][role="listbox"]',
  MENU_OPTION_CSS = '[data-automation-id="menuItem"][role="option"], [role="option"]',
  countryPhoneCodeOptionsCache = new Map;
function isWorkdaySkillsFieldLabel(label) {
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label, { loose: true });
  return (0, _rulesContract.fieldLabels).skillsFieldLabels().includes(normalizedLabel)
}
function getWorkdayRegularRules(rules) {
  return rules.filter(rule => !isWorkdaySkillsFieldLabel(rule.label))
}
function findWorkdaySkillsProgressLabel(progress) {
  return progress.fieldRequiredStatus.find(fieldStatus => isWorkdaySkillsFieldLabel(fieldStatus.label))?.label ?? null
}
function isCountryPhoneCodeLabel(label) {
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label, { loose: true }),
    compactLabel = normalizedLabel.replace(/\s/g, "");
  return (0, _rulesContract.fieldLabels).countryPhoneCodeLabels().includes(normalizedLabel)
    || (0, _rulesContract.fieldLabels).countryPhoneCodeCompactLabels()
      .some(compactKeyword => compactLabel.includes(compactKeyword))
    || (0, _rulesContract.fieldLabels).countryPhoneCodeCompactWordGroups()
      .some(wordGroup => wordGroup.every(word => compactLabel.includes(word)))
}
function isCountryProgressLabel(label) {
  if (isCountryPhoneCodeLabel(label)) return false;
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label, { loose: true }),
    compactLabel = normalizedLabel.replace(/\s/g, "");
  return (0, _rulesContract.fieldLabels).countryProgressLabels().includes(normalizedLabel)
    || (0, _rulesContract.fieldLabels).countryProgressCompactLabels().includes(compactLabel)
}
function findWorkdayCountryProgressLabels(progress) {
  return progress.fieldRequiredStatus.filter(fieldStatus => isCountryProgressLabel(fieldStatus.label))
    .map(fieldStatus => fieldStatus.label)
}
function findProgressLabel(progress, label) {
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label);
  return progress.fieldRequiredStatus.find(fieldStatus => _fieldLabel.normalizeFieldLabel(fieldStatus.label) === normalizedLabel)?.label
    ?? null
}
function isProgressLabelFilled(progress, label) {
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label);
  return progress.filledFields.some(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) === normalizedLabel)
}
function hasSnapshotValue(value) {
  if (Array.isArray(value)) return value.some(hasSnapshotValue);
  if (null == value) return false;
  let normalizedValue = String(value).trim().toLowerCase();
  return !(0, _rulesContract.placeholders).emptySnapshotValues().includes(normalizedValue)
}
function hasFilledSnapshotGroup(groups) {
  return !!Array.isArray(groups)
    && groups.some(group => !!group
      && "object" == typeof group
      && Object.entries(group)
        .some(([key, value]) => key !== _snapshotAlignment.MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY
          && key !== _educationItemTrace.EDUCATION_TRACE_KEY
          && hasSnapshotValue(value)))
}
function findFilledMyExperienceProgressLabels(progress, snapshot) {
  let filledLabels = [],
    sectionGroups = [{ label: "Employment", groups: snapshot.employment }, { label: "Education", groups: snapshot.education }];
  for (let{ label: sectionLabel, groups: groups }of sectionGroups) {
    if (!hasFilledSnapshotGroup(groups)) continue;
    let progressLabel = findProgressLabel(progress, sectionLabel);
    !progressLabel || isProgressLabelFilled(progress, progressLabel) || filledLabels.push(progressLabel)
  }
  return filledLabels
}
function findFilledWorkdayDisabilityLanguageProgressLabels(progress, root = document) {
  let filledLabels = new Set;
  for (let formField of Array.from(root.querySelectorAll('[data-automation-id="formField-disabilityForm"]'))) {
    let dropdownButton = formField.querySelector('button[aria-haspopup="listbox"][id$="--disabilityForm"]');
    if (!dropdownButton?.isConnected || formField.querySelector('[aria-invalid="true"]')) continue;
    let buttonText = dropdownButton.textContent?.replace(/\s+/g, " ").trim() ?? "",
      buttonValue = dropdownButton.value?.trim();
    if (!buttonValue || !buttonText || (0, _rulesContract.fieldLabels).dropdownUnselectedTextPattern().test(buttonText)) continue;
    let valueInputs = Array.from(formField.querySelectorAll('input[type="text"], input[type="hidden"]'));
    if (!valueInputs.some(valueInput => valueInput.value.trim() === buttonValue)) continue;
    let labelText = formField.querySelector(`label[for="${dropdownButton.id}"]`)?.textContent,
      progressLabel = labelText ? findProgressLabel(progress, labelText) : null;
    progressLabel && !isProgressLabelFilled(progress, progressLabel) && filledLabels.add(progressLabel)
  }
  return [...filledLabels]
}
function findFilledWorkdaySelfIdentifyCheckboxProgressLabels(progress, root = document) {
  let progressLabel = findSelfIdentifyProgressLabel(progress);
  return !progressLabel || isProgressLabelFilled(progress, progressLabel)
    ? []
    : hasSelectedDisabilityStatusCheckbox(root) ? [progressLabel] : []
}
function findUnfilledWorkdaySelfIdentifyCheckboxProgressLabels(progress, root = document) {
  let progressLabel = findSelfIdentifyProgressLabel(progress);
  return progressLabel && isProgressLabelFilled(progress, progressLabel)
    ? hasSelectedDisabilityStatusCheckbox(root) ? [] : [progressLabel]
    : []
}
function findSelfIdentifyProgressLabel(progress) {
  return progress.fieldRequiredStatus.find(fieldStatus => isWorkdaySelfIdentifyLabel(fieldStatus.label))?.label ?? null
}
function hasSelectedDisabilityStatusCheckbox(root = document) {
  let checkboxes = Array.from(root.querySelectorAll('input[type="checkbox"][id*="disabilityStatus"], input[type="checkbox"][name*="disabilityStatus"]'));
  return checkboxes.some(isWorkdaySelfIdentifyInputSelected)
}
function normalizeText(text = "") {
  return text
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/\u00a0/g, " ")
    .toLowerCase()
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function cleanLabelText(text = "") {
  return text.replace(/[\u200b-\u200d\ufeff]/g, "").replace(/\*/g, "").trim()
}
function buildDisambiguatedLabel(label, sectionHeading) {
  let nameSuffixPattern = /\bname\s*$/i,
    headingWithoutName = sectionHeading.replace(/\s+name\s*$/i, "").trim();
  return headingWithoutName && nameSuffixPattern.test(sectionHeading) && nameSuffixPattern.test(label)
    ? `${headingWithoutName} ${label}`
    : `${sectionHeading}: ${label}`
}
function disambiguateWorkdayDuplicateRuleLabels(rules) {
  let labelCounts = new Map;
  for (let{ label: ruleLabel }of rules)
    labelCounts.set(ruleLabel, (labelCounts.get(ruleLabel) || 0) + 1);
  let candidateLabels = rules.map(({ label: label, sectionHeading: sectionHeading }) => sectionHeading && (labelCounts.get(label) || 0) > 1 ? buildDisambiguatedLabel(label, sectionHeading) : label),
    candidateCounts = new Map;
  for (let candidateLabel of candidateLabels)
    candidateCounts.set(candidateLabel, (candidateCounts.get(candidateLabel) || 0) + 1);
  return rules.map((rule, index) => {
    let resolvedLabel = candidateLabels[index];
    return 1 === (candidateCounts.get(resolvedLabel) || 0) ? { ...rule, label: resolvedLabel } : rule
  })
}
function buildWorkdayDisambiguatedFlatAnswers(answers) {
  let flatAnswers = {};
  for (let{ label: label, value: value }of disambiguateWorkdayDuplicateRuleLabels(answers))
    flatAnswers[label] = value;
  return flatAnswers
}
function buildFlatAnswersFromSections(sections, unwrapSingleSelection = false) {
  let answers = [];
  for (let section of sections) {
    let answer = getSectionAnswer(section, unwrapSingleSelection);
    answer
      && answers.push({
        label: answer.label,
        value: answer.value,
        sectionHeading: getWorkdayRuleSectionHeading(section)
      })
  }
  return buildWorkdayDisambiguatedFlatAnswers(answers)
}
function isDegreeLabel(label = "") {
  return normalizeText(cleanLabelText(label)) === (0, _rulesContract.fieldLabels).degreeLabel()
}
function cleanHeadingText(text) {
  return (text || "").trim().replace(/\s*\*$/, "")
}
function getH4HeadingText(element) {
  return element?.tagName !== "H4" ? "" : cleanHeadingText(element.textContent)
}
function getWorkdayRuleSectionHeading(section) {
  let applyFlowPage = getApplyFlowPage(section),
    currentElement = section;
  for (; currentElement;) {
    for (let child of Array.from(currentElement.children || [])) {
      let childHeading = getH4HeadingText(child);
      if (childHeading) return childHeading
    }
    let previousSibling = currentElement.previousElementSibling;
    for (; previousSibling;) {
      let siblingHeading = getH4HeadingText(previousSibling);
      if (siblingHeading) return siblingHeading;
      previousSibling = previousSibling.previousElementSibling
    }
    if (currentElement === applyFlowPage) break;
    currentElement = currentElement.parentElement
  }
  return ""
}
function isEducationSectionHeading(headingText) {
  let cleanedHeading = cleanHeadingText(headingText);
  return (0, _rulesContract.experienceSections).educationSectionNames().has(cleanedHeading)
    || normalizeText(cleanedHeading)
      .includes((0, _rulesContract.experienceSections).educationHeadingKeyword())
}
function getWorkdayDateDescription(dateWrapper) {
  let getFormatFromDateInputs = () => {
      let hasMonth = !!dateWrapper.querySelector('[data-automation-id="dateSectionMonth-input"]'),
        hasDay = !!dateWrapper.querySelector('[data-automation-id="dateSectionDay-input"]'),
        hasYear = !!dateWrapper.querySelector('[data-automation-id="dateSectionYear-input"]');
      return hasMonth && hasDay && hasYear ? "MM/DD/YYYY" : hasMonth && hasYear ? "MM/YYYY" : hasYear ? "YYYY" : ""
    },
    inputFormat = getFormatFromDateInputs();
  if (inputFormat) return inputFormat;
  let normalizeDateFormat = format => {
      let upperFormat = format.trim().toUpperCase();
      return "MM/DD/YYYY" === upperFormat || "MM/YYYY" === upperFormat || "YYYY" === upperFormat ? upperFormat : ""
    },
    parseDateFormatHint = (hintText = "") => {
      let trimmedHint = hintText.trim(),
        hintMatch = trimmedHint.match((0, _rulesContract.fieldLabels).dateFormatHintPattern());
      return normalizeDateFormat(hintMatch?.[1] || "")
    },
    previousSiblingFormat = parseDateFormatHint(dateWrapper.previousElementSibling?.textContent || "");
  if (previousSiblingFormat) return previousSiblingFormat;
  let formField = ("function" == typeof dateWrapper.closest ? dateWrapper.closest('[data-automation-id^="formField-"]') : null)
      || dateWrapper.parentElement,
    hiddenHints = formField?.querySelectorAll?.('[aria-hidden="true"]') || [];
  for (let hiddenHint of Array.from(hiddenHints)) {
    let hintFormat = parseDateFormatHint(hiddenHint.textContent || "");
    if (hintFormat) return hintFormat
  }
  return "MM/DD/YYYY"
}
function getWorkdaySalaryFieldType(label) {
  return (0, _rulesContract.fieldLabels).salaryLabelPattern().test(label)
    ? (0, _rulesContract.fieldLabels).salaryRangeLabelPattern().test(label)
      ? _enums.FIELD_TYPE.TEXT
      : _enums.FIELD_TYPE.NUMBER
    : _enums.FIELD_TYPE.TEXT
}
function normalizeComparableLabel(label = "") {
  return normalizeText(cleanLabelText(label))
    .replace(/[:\uff1a]\s*$/, "")  // \uff1a = full-width :
    .replace(
      /[^a-z0-9\s]/g,
      ""
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function isWorkdaySelfIdentifyLabel(label = "") {
  return normalizeComparableLabel(label) === normalizeComparableLabel((0, _rulesContract.fieldLabels).selfIdentifyLabel())
}
function hasCheckIcon(input) {
  let iconContainers = [
    input.parentElement,
    input.parentElement?.parentElement,
    "function" == typeof input.closest ? input.closest("label") : null
  ];
  return iconContainers.some(container => container?.querySelector?.('svg[class*="wd-icon-check"], .wd-icon-check-small, .wd-icon-check'))
}
function isWorkdayInputSelected(input) {
  return input.getAttribute?.(WORKDAY_FORCED_CHECKBOX_ATTRIBUTE) !== "true"
    && (input.checked
      || input.getAttribute?.("aria-checked") === "true"
      || input.parentElement?.getAttribute?.("aria-checked") === "true")
}
function isWorkdaySelfIdentifyInputSelected(input) {
  return input.getAttribute?.(WORKDAY_FORCED_CHECKBOX_ATTRIBUTE) !== "true"
    && (input.getAttribute?.("aria-checked") === "true"
      || input.parentElement?.getAttribute?.("aria-checked") === "true"
      || hasCheckIcon(input))
}
function getWorkdayInputLabelText(input, labelElement) {
  return labelElement?.textContent?.trim()
    || labelElement?.innerText?.trim()
    || (0, _checkboxLabel.getRadioCheckText)(input)
}
function findListboxButton(section) {
  return (0, _xpath.getFirstOrderedNodeSafe)(
    './/button[@aria-haspopup="listbox"][@type="button"]',
    section
  )
}
function normalizeOptionText(text) {
  let normalizedText = text?.replace(/\s+/g, " ").trim() || "";
  return normalizedText.toLowerCase() === (0, _rulesContract.placeholders).selectOneText() ? "" : normalizedText
}
function normalizeOptionTexts(texts) {
  return texts.map(normalizeOptionText).filter(Boolean)
}
function getListboxOptions(listbox) {
  return listbox?.querySelectorAll
    ? Array.from(listbox.querySelectorAll((0, _rulesContract.listboxDropdown).optionCss()))
    : []
}
function getValidRect(element) {
  let rect = element?.getBoundingClientRect?.();
  return rect
    && Number.isFinite(rect.top)
    && Number.isFinite(rect.bottom)
    && Number.isFinite(rect.left)
    && Number.isFinite(rect.right)
    ? rect
    : null
}
function getListboxDistance(listbox, anchorRect) {
  let listboxRect = getValidRect(listbox);
  if (!listboxRect) return null;
  let horizontalOverlap = Math.max(
    0,
    Math.min(anchorRect.right, listboxRect.right) - Math.max(anchorRect.left, listboxRect.left)
  );
  if (horizontalOverlap <= 0) return null;
  let verticalGap = Math.min(
      Math.abs(listboxRect.top - anchorRect.bottom),
      Math.abs(anchorRect.top - listboxRect.bottom)
    ),
    horizontalOffset = Math.abs(listboxRect.left - anchorRect.left);
  return verticalGap + horizontalOffset / 10
}
function getOpenedListboxes() {
  let listboxes = Array.from(document.querySelectorAll?.(_rulesContract.listboxDropdown.openedListboxCss()) || []);
  return listboxes.length > 0 ? listboxes : (0, _xpath.getOrderedNodes)('//ul[@role="listbox"][@tabindex="-1"]')
}
function getControlledListbox(button) {
  let controlsId = button.getAttribute?.("aria-controls");
  if (!controlsId || "function" != typeof document.getElementById) return null;
  let listbox = document.getElementById(controlsId);
  return listbox?.getAttribute?.("role") !== "listbox" ? null : listbox
}
function findListboxForButton(button) {
  let controlledListbox = getControlledListbox(button);
  if (getListboxOptions(controlledListbox).length > 0) return controlledListbox;
  let candidateListboxes = getOpenedListboxes().filter(listbox => getListboxOptions(listbox).length > 0);
  if (0 === candidateListboxes.length) return null;
  let buttonRect = getValidRect(button);
  if (!buttonRect) return candidateListboxes[0];
  let maxDistance = (0, _rulesContract.listboxDropdown).popupMaxDistancePx(),
    rankedListboxes = candidateListboxes
      .map(listbox => ({ listbox: listbox, distance: getListboxDistance(listbox, buttonRect) }))
      .filter(candidate => null !== candidate.distance && candidate.distance <= maxDistance)
      .sort((first, second) => first.distance - second.distance);
  return rankedListboxes[0]?.listbox ?? null
}
function getActiveListboxContainers() {
  return Array.from(document.querySelectorAll?.(ACTIVE_LISTBOX_CONTAINER_CSS) || [])
}
function containsDialCode(text) {
  return /\+\d{1,4}\b/.test(text)
}
function collectVisiblePhoneCodeOptions() {
  return getActiveListboxContainers()
    .flatMap(container => container?.querySelectorAll ? Array.from(container.querySelectorAll(MENU_OPTION_CSS)) : [])
    .map(option => normalizeOptionText(option.textContent))
    .filter(containsDialCode)
    .filter(Boolean)
}
function clickElement(element) {
  if ("function" == typeof element.click) {
    element.click();
    return
  }
  "function" == typeof element.dispatchEvent
    && element.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      view: "undefined" != typeof window ? window : null
    }))
}
function openPromptDropdown(container, searchInput) {
  let promptButton = container.querySelector?.(_rulesContract.searchDropdown.promptButtonCss());
  if (promptButton) {
    clickElement(promptButton);
    return
  }
  searchInput?.focus?.(), searchInput?.click?.()
}
function closeDropdownWithEscape(target) {
  if ("function" != typeof KeyboardEvent) return;
  let escapeEvent = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "Escape", code: "Escape" });
  target?.dispatchEvent?.(escapeEvent),
    document.dispatchEvent?.(escapeEvent)
}
async function collectPromptPhoneCodeOptions() {
  let collectedOptions = new Set,
    collectVisibleOptions = () => {
      for (let option of collectVisiblePhoneCodeOptions()) collectedOptions.add(option)
    };
  await (0, _observer.waitForCondition)(() => (collectVisibleOptions(), collectedOptions.size > 0), {
    timeout: (0, _rulesContract.promptOptions).waitTimeoutMs(),
    interval: (0, _rulesContract.promptOptions).waitIntervalMs(),
    observeTarget: document.body
  });
  let scrollDelayMs = (0, _rulesContract.promptOptions).scrollDelayMs(),
    maxScrollSteps = (0, _rulesContract.promptOptions).scrollMaxSteps();
  for (let step = 0; step < maxScrollSteps; step++) {
    collectVisibleOptions();
    let scrollableContainers = getActiveListboxContainers()
      .filter(container => (container.scrollHeight || 0) > (container.clientHeight || 0));
    if (0 === scrollableContainers.length) break;
    let didScroll = false;
    for (let container of scrollableContainers) {
      let maxScrollTop = Math.max(0, (container.scrollHeight || 0) - (container.clientHeight || 0)),
        previousScrollTop = container.scrollTop || 0;
      maxScrollTop <= 0
        || previousScrollTop >= maxScrollTop - 2
        || (container.scrollTop = Math.min(maxScrollTop, previousScrollTop + Math.max(container.clientHeight || 0, 240)),
          container.dispatchEvent?.(new Event("scroll", { bubbles: true })),
          (container.scrollTop || 0) === previousScrollTop || (didScroll = true))
    }
    if (!didScroll) break;
    await (0, _delay.delay)(scrollDelayMs)
  }
  return collectVisibleOptions(), Array.from(collectedOptions)
}
async function readPromptPhoneCodeOptions(container, searchInput) {
  openPromptDropdown(container, searchInput);
  let options = await collectPromptPhoneCodeOptions();
  return closeDropdownWithEscape(searchInput), options
}
async function extractListboxRule({
  label: label,
  labelElement: labelElement,
  required: required,
  listboxSelectElement: listboxSelectElement,
  deadlineMs: deadlineMs
}) {
  let clampToDeadline = timeoutMs => deadlineMs ? Math.max(0, Math.min(timeoutMs, deadlineMs - Date.now())) : timeoutMs,
    getPopupOptions = () => getListboxOptions(findListboxForButton(listboxSelectElement)),
    optionsXpath = (0, _rulesContract.listboxDropdown).optionsXp(),
    getXpathOptions = () => (0, _xpath.getOrderedNodesSafe)(optionsXpath),
    getVisibleOptions = () => {
      let popupOptions = getPopupOptions();
      return popupOptions.length > 0 ? popupOptions : getXpathOptions()
    },
    getCurrentOptions = () => getVisibleOptions(),
    hasOpenOptions = () => getCurrentOptions().length > 0,
    toggleListbox = () => {
      listboxSelectElement.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }))
    },
    waitForOptions = async() => {
      let options = getCurrentOptions();
      if (options.length > 0) return options;
      let waitTimeoutMs = clampToDeadline((0, _rulesContract.listboxDropdown).openWaitTimeoutMs());
      return waitTimeoutMs <= 0
        ? []
        : await new Promise(resolve => {
          let observer = new MutationObserver(() => {
            (options = getCurrentOptions()).length > 0 && (observer.disconnect(), resolve(options))
          });
          if (observer.observe(document.body, { childList: true, subtree: true }),
            (options = getCurrentOptions()).length > 0) {
            observer.disconnect(), resolve(options);
            return
          }
          setTimeout(() => {
            observer.disconnect(), resolve([])
          }, waitTimeoutMs)
        })
    },
    fiberOptions = normalizeOptionTexts(await (0, _fiberOptions.getWorkdaySelectOptionsViaFiber)(listboxSelectElement));
  if (fiberOptions.length > 0)
    return {
      label: label,
      required: required,
      $label: labelElement,
      $input: listboxSelectElement,
      type: _enums.FIELD_TYPE.LISTBOX,
      options: fiberOptions
    };
  let closingOptionsXpath = (0, _rulesContract.listboxDropdown).closingOptionsXp(),
    closeTimeoutMs = (0, _rulesContract.listboxDropdown).closeWaitTimeoutMs(),
    closeIntervalMs = (0, _rulesContract.listboxDropdown).closeWaitIntervalMs(),
    staleOptions = (0, _xpath.getOrderedNodesSafe)(closingOptionsXpath);
  if (staleOptions.length > 0) {
    let expandedButtons = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.listboxDropdown).expandedButtonXp());
    for (let expandedButton of expandedButtons)
      expandedButton.click(),
        await (0, _delay.delay)((0, _rulesContract.listboxDropdown).staleDoubleClickGapMs()),
        expandedButton.click(),
        await (0, _observer.waitForCondition)(() => 0 === (0, _xpath.getOrderedNodesSafe)(closingOptionsXpath).length, {
          timeout: closeTimeoutMs,
          interval: closeIntervalMs,
          observeTarget: document.body
        })
  }
  toggleListbox();
  let optionElements = await waitForOptions();
  0 === optionElements.length && (listboxSelectElement.click?.(),
    optionElements = await waitForOptions());
  let rule = {
    label: label,
    required: required,
    $label: labelElement,
    $input: listboxSelectElement,
    type: _enums.FIELD_TYPE.LISTBOX,
    options: normalizeOptionTexts(optionElements.map(option => option.textContent))
  };
  return toggleListbox(),
    await (0, _observer.waitForCondition)(() => !hasOpenOptions(), {
      timeout: closeTimeoutMs,
      interval: closeIntervalMs,
      observeTarget: document.body
    }),
    rule
}
async function extractDegreeListboxRule({ section: section, label: label, labelElement: labelElement, required: required }) {
  let timeoutMs = (0, _rulesContract.listboxDropdown).degreeWaitTimeoutMs(),
    intervalMs = (0, _rulesContract.listboxDropdown).degreeWaitIntervalMs(),
    deadlineMs = Date.now() + timeoutMs,
    maxAttempts = Math.max(1, Math.ceil(timeoutMs / intervalMs));
  for (let attempt = 0; attempt < maxAttempts && Date.now() <= deadlineMs; attempt++) {
    let listboxButton = findListboxButton(section);
    if (listboxButton) {
      let rule = await extractListboxRule({
        label: label,
        labelElement: labelElement,
        required: required,
        listboxSelectElement: listboxButton,
        deadlineMs: deadlineMs
      });
      if (rule.options.length > 0) return rule
    }
    let remainingMs = deadlineMs - Date.now();
    if (remainingMs <= 0) break;
    await (0, _delay.delay)(Math.min(intervalMs, remainingMs))
  }
  return console.warn("[MyWorkday] Degree listbox did not become ready before timeout; continuing with fallback rule."),
    null
}
function findApiBaseCandidates() {
  let candidates = new Set,
    jobApplicationPathPattern = /(?:https?:\/\/[^"'\s]+)?\/wday\/calypso\/cxs\/jobapplication\/[^/"'?\s]+/g,
    collectFromText = (text = "") => {
      let matches = text.match(jobApplicationPathPattern) || [];
      for (let match of matches)
        try {
          candidates.add(new URL(match, window.location.origin).toString())
        } catch (error) {
          console.warn("[myworkday] Failed to parse API base candidate:", error)
        }
    },
    resourceEntries = "function" == typeof performance?.getEntriesByType ? performance.getEntriesByType("resource") : [];
  for (let entry of resourceEntries) collectFromText(entry.name);
  let linkedElements = Array.from(document.querySelectorAll?.("[src], [href], [action]") || []);
  for (let element of linkedElements)
    collectFromText(element.getAttribute("src") || element.getAttribute("href") || element.getAttribute("action") || "");
  for (let script of Array.from(document.scripts || []))
    collectFromText(script.src || ""),
      collectFromText(script.textContent || "");
  return collectFromText(document.documentElement?.innerHTML || ""),
    Array.from(candidates)
}
function getApiBaseFromRecruitingPath() {
  let pathname = window.location?.pathname || "",
    segments = pathname.split("/").filter(Boolean),
    recruitingIndex = segments.indexOf("recruiting"),
    tenant = segments[recruitingIndex + 1],
    siteSegment = segments[recruitingIndex + 2];
  return !(recruitingIndex < 0) && tenant && siteSegment && /^[A-Za-z0-9_-]+$/.test(tenant)
    ? new URL(`/wday/calypso/cxs/jobapplication/${tenant}`, window.location.origin).toString()
    : null
}
function getApiBaseFromHost() {
  let host = window.location?.host || "",
    hostMatch = host.match(/^([A-Za-z0-9-]+)\.wd\d+\.myworkdayjobs\.com$/i),
    tenant = hostMatch?.[1];
  return tenant ? new URL(`/wday/calypso/cxs/jobapplication/${tenant}`, window.location.origin).toString() : null
}
function getWorkdayEducationApiBase() {
  if ("undefined" == typeof window) return null;
  let candidates = findApiBaseCandidates();
  return candidates[0] || getApiBaseFromRecruitingPath() || getApiBaseFromHost()
}
function isFieldOfStudyLabel(label = "") {
  let normalizedLabel = normalizeText(cleanLabelText(label));
  return normalizedLabel === (0, _rulesContract.fieldLabels).fieldOfStudyLabel()
}
function getRuleOptions(rule) {
  return Array.isArray(rule.options) ? rule.options : []
}
function toOptionText(option) {
  if (null == option) return "";
  let rawText = "string" == typeof option
      ? option
      : "object" == typeof option ? String(option.descriptor ?? option.label ?? option.name ?? option.value ?? "") : String(option),
    normalizedText = rawText.replace(/\s+/g, " ").trim();
  return normalizedText.toLowerCase() === (0, _rulesContract.placeholders).selectOneText() ? "" : normalizedText
}
function parseOptionList(response) {
  let items = Array.isArray(response)
    ? response
    : Array.isArray(response?.data)
      ? response.data
      : Array.isArray(response?.results) ? response.results : Array.isArray(response?.items) ? response.items : [];
  return Array.from(new Set(items.map(toOptionText).filter(Boolean)))
}
function toCountryOption(item) {
  if (!item || "object" != typeof item) return null;
  let id = String(item.id ?? "").trim(),
    descriptor = toOptionText(item);
  return id && descriptor ? { id: id, descriptor: descriptor } : null
}
function parseCountryOptions(response) {
  let items = Array.isArray(response)
      ? response
      : Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response?.results) ? response.results : Array.isArray(response?.items) ? response.items : [],
    seenIds = new Set,
    countries = [];
  for (let item of items) {
    let country = toCountryOption(item);
    !country || seenIds.has(country.id) || (seenIds.add(country.id), countries.push(country))
  }
  return countries
}
async function fetchWorkdayJson(url) {
  if ("function" != typeof fetch) return null;
  try {
    let response = await fetch(url, { credentials: "include", headers: { accept: "application/json" } });
    if (!response.ok)
      return console.warn(`[MyWorkday] Failed to fetch Workday options: ${response.status} ${response.statusText} ${url}`),
        null;
    return await response.json()
  } catch (error) {
    return console.warn("[MyWorkday] Failed to fetch Workday options:", error),
      null
  }
}
function getTenantFromApiBase(apiBase) {
  if (!apiBase) return null;
  try {
    let url = new URL(apiBase, window.location.origin),
      tenantMatch = url.pathname.match(/\/wday\/calypso\/cxs\/jobapplication\/([^/]+)/);
    return tenantMatch?.[1] ?? null
  } catch (error) {
    return console.warn("[MyWorkday] Failed to parse Workday API tenant:", error),
      null
  }
}
function getWorkdayTenant() {
  let tenant = String(window?.workday?.tenant ?? "").trim();
  if (tenant) return tenant;
  let host = window.location?.host || "";
  return host.match(/^([A-Za-z0-9-]+)\.wd\d+\.myworkdayjobs\.com$/i)?.[1] ?? null
}
function getWorkdayCommonApiBase(apiBase) {
  if ("undefined" == typeof window) return null;
  let tenant = getTenantFromApiBase(apiBase) || getWorkdayTenant();
  if (!tenant || !/^[A-Za-z0-9_-]+$/.test(tenant)) return null;
  try {
    let origin = apiBase ? new URL(apiBase, window.location.origin).origin : window.location.origin;
    return new URL(`/wday/calypso/cxs/common/${tenant}`, origin).toString()
  } catch (error) {
    return console.warn("[MyWorkday] Failed to build Workday common API base:", error),
      null
  }
}
async function fetchDegreeOptions(apiBase) {
  if (!apiBase || "function" != typeof fetch) return [];
  let url = `${apiBase.replace(/\/$/, "")}${(0, _rulesContract.workdayApi).degreeOptionsPath()}`;
  return parseOptionList(await fetchWorkdayJson(url))
}
async function fetchCountryOptions(apiBase) {
  if (!apiBase || "function" != typeof fetch) return [];
  let url = `${apiBase.replace(/\/$/, "")}${(0, _rulesContract.workdayApi).countryNamesPath()}`;
  return parseCountryOptions(await fetchWorkdayJson(url))
}
async function fetchPhoneCountryCodeOptions(apiBase) {
  if (!apiBase || "function" != typeof fetch) return [];
  let url = `${apiBase.replace(/\/$/, "")}${(0, _rulesContract.workdayApi).phoneCountryCodesPath()}`;
  return parseOptionList(await fetchWorkdayJson(url)).filter(containsDialCode)
}
async function fetchCountryPhoneCodeOptions(commonApiBase, country) {
  let url = `${commonApiBase.replace(/\/$/, "")}${(0, _rulesContract.workdayApi).countryPhoneCodePath(encodeURIComponent(country.id))}`;
  return parseOptionList(await fetchWorkdayJson(url)).filter(containsDialCode)
}
async function fetchAllCountryPhoneCodeOptions() {
  let apiBase = getWorkdayEducationApiBase(),
    commonApiBase = getWorkdayCommonApiBase(apiBase);
  if (!apiBase || !commonApiBase) return [];
  let countryLimit = (0, _rulesContract.countryPhoneCode).apiCountryLimit(),
    concurrency = (0, _rulesContract.countryPhoneCode).fetchConcurrency(),
    cacheKey = `${apiBase.replace(/\/$/, "")}|${commonApiBase.replace(/\/$/, "")}|limit=${countryLimit}|concurrency=${concurrency}`,
    cachedRequest = countryPhoneCodeOptionsCache.get(cacheKey);
  if (cachedRequest) return cachedRequest;
  let request = (async() => {
      let phoneCodeOptions = await fetchPhoneCountryCodeOptions(apiBase);
      if (phoneCodeOptions.length > 0) return phoneCodeOptions;
      let countries = await fetchCountryOptions(apiBase);
      if (0 === countries.length) return [];
      if (countries.length > countryLimit)
        return console.info(`[MyWorkday] Skipping Country Phone Code API hydration for ${countries.length} countries.`),
          [];
      let optionsByCountry = Array.from({ length: countries.length }, () => []),
        nextIndex = 0,
        workerCount = Math.min(concurrency, countries.length),
        workers = Array.from({ length: workerCount }, async() => {
          for (; nextIndex < countries.length;) {
            let index = nextIndex++;
            try {
              optionsByCountry[index] = await fetchCountryPhoneCodeOptions(commonApiBase, countries[index])
            } catch (error) {
              console.warn("[MyWorkday] Failed to fetch Workday country phone code option:", error)
            }
          }
        });
      await Promise.all(workers);
      let seenOptions = new Set, uniqueOptions = [];
      for (let option of optionsByCountry.flat())
        seenOptions.has(option) || (seenOptions.add(option), uniqueOptions.push(option));
      return uniqueOptions
    })()
    .catch(error => (countryPhoneCodeOptionsCache.delete(cacheKey),
      console.warn("[MyWorkday] Failed to fetch Workday country phone code options:", error),
      []));
  return countryPhoneCodeOptionsCache.set(cacheKey, request), request
}
async function getCountryPhoneCodeOptions(container, searchInput) {
  let apiOptions = await fetchAllCountryPhoneCodeOptions();
  return apiOptions.length > 0
    ? (console.info(`[MyWorkday] Fetched ${apiOptions.length} Country Phone Code options from Workday API.`),
      apiOptions)
    : await readPromptPhoneCodeOptions(container, searchInput)
}
async function hydrateDegreeOptions(rules) {
  let degreeRules = rules.filter(rule => isDegreeLabel(rule.label));
  if (0 === degreeRules.length || degreeRules.every(rule => getRuleOptions(rule).length > 0)) return;
  let degreeOptions = await fetchDegreeOptions(getWorkdayEducationApiBase());
  if (0 !== degreeOptions.length) for (let degreeRule of degreeRules)
    0 === getRuleOptions(degreeRule).length && (degreeRule.options = degreeOptions)
}
function buildEducationChildOptions(rules) {
  return rules.filter(rule => !isFieldOfStudyLabel(rule.label) && (!isDegreeLabel(rule.label) || getRuleOptions(rule).length > 0))
    .map(rule => ({
      type: isDegreeLabel(rule.label) ? _enums.FIELD_TYPE.LISTBOX : rule.type,
      label: rule.label,
      ...rule.options?.length ? { options: rule.options } : {},
      ...rule.description ? { description: rule.description } : {}
    }))
}
let UPPERCASE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  LOWERCASE_ALPHABET = "abcdefghijklmnopqrstuvwxyz",
  LOWERCASE_ARIA_LABELLEDBY_XPATH = `translate(@aria-labelledby, "${UPPERCASE_ALPHABET}", "${LOWERCASE_ALPHABET}")`,
  xpathEndsWith = (expression, suffix) => `substring(${expression}, string-length(${expression}) - string-length(${xpathQuote(suffix)}) +1) = ${xpathQuote(suffix)}`;
function employmentGroupXpath() {
  let prefixConditions = [
    ...(0, _rulesContract.experienceSections).employmentGroupAriaPrefixes()
      .map(prefix => `starts-with(@aria-labelledby, ${xpathQuote(prefix)})`),
    `(starts-with(@aria-labelledby, ${xpathQuote((0, _rulesContract.experienceSections).myExperiencePanelPrefix())}) and ${myExperienceEmploymentFieldsPredicate()})`
  ];
  return`((${prefixConditions.join(" or ")}) and ${xpathEndsWith(
    "@aria-labelledby",
    (0, _rulesContract.experienceSections).groupPanelAriaSuffix()
  )}) or starts-with(@data-automation-id, ${xpathSingleQuote((0, _rulesContract.experienceSections).employmentGroupAutomationIdPrefix())})`
}
function educationGroupXpath() {
  let ariaLabelledbyLower = LOWERCASE_ARIA_LABELLEDBY_XPATH,
    conditions = [
      ...(0, _rulesContract.experienceSections).educationGroupAriaPrefixesLower()
        .map(prefix => `starts-with(${ariaLabelledbyLower}, ${xpathQuote(prefix)})`),
      ...(0, _rulesContract.experienceSections).educationGroupAriaInfixesLower()
        .map(infix => `contains(${ariaLabelledbyLower}, ${xpathQuote(infix)})`)
    ];
  return`((${conditions.join(" or ")}) and ${xpathEndsWith(
    ariaLabelledbyLower,
    (0, _rulesContract.experienceSections).groupPanelAriaSuffix()
  )}) or starts-with(@data-automation-id, ${xpathSingleQuote((0, _rulesContract.experienceSections).educationGroupAutomationIdPrefix())})`
}
let FORM_FIELD_CSS = 'div[data-automation-id^="formField-"]',
  APPLY_FLOW_PAGE_CSS = '[data-automation-id="applyFlowPage"]',
  APPLY_FLOW_MY_EXP_PAGE_CSS = '[data-automation-id="applyFlowMyExpPage"]',
  APPLY_FLOW_PAGES_CSS = `${APPLY_FLOW_PAGE_CSS}, ${APPLY_FLOW_MY_EXP_PAGE_CSS}`,
  QUESTION_CONTAINER_CSS = 'fieldset, div[role="radiogroup"], div[role="group"], div[data-automation-id*="question"], div[data-automation-id*="Question"]',
  INPUT_CONTROL_CSS = 'input:not([type="hidden"]), textarea, select, button[aria-haspopup="listbox"]',
  SECTION_CONTAINER_CSS = '[data-automation-id$="Section"], [aria-labelledby$="-section"]',
  WEBSITES_SECTION_XPATH = `//*[@data-automation-id="websitesSection"
  or @aria-labelledby="Websites-section"
  or @aria-labelledby="Website-section"]`;
function getPageTitle() {
  let heading = (0, _xpath.getFirstOrderedNodeSafe)('//main//h2[not(@data-automation-id="jobTitleHeading")] | //div[@id="mainContent"]//h2[not(@data-automation-id="jobTitleHeading")] | //main//h3 | //div[@id="mainContent"]//h3 | //div[@data-automation-id="applyFlowPage"]//h3 | //div[@data-automation-id="applyFlowMyExpPage"]//h3');
  return heading?.textContent?.trim()
}
function isElementVisible(element) {
  let htmlElement = element,
    hasClientRects = "function" != typeof element.getClientRects || element.getClientRects().length > 0;
  return !!(htmlElement.offsetWidth || htmlElement.offsetHeight || hasClientRects)
}
function getActiveStepText() {
  return document.querySelector?.('[data-automation-id="progressBar"] [data-automation-id="progressBarActiveStep"]')?.textContent?.replace(
      /\s+/g,
      " "
    )
    .trim()
}
function normalizeMatchText(text) {
  return text?.replace(/\s+/g, " ").trim().toLowerCase() || ""
}
function getActiveStepName() {
  return getActiveStepText()?.replace(_rulesContract.stepNames.activeStepPrefixPattern(), "").trim()
}
function queryAllOrFirst(selector) {
  let elements = Array.from(document.querySelectorAll?.(selector) || []);
  if (elements.length > 0) return elements;
  let element = document.querySelector?.(selector);
  return element ? [element] : []
}
function findApplyFlowRoot(pageTitle) {
  let applyFlowPages = uniqueItems([...queryAllOrFirst(APPLY_FLOW_PAGE_CSS), ...queryAllOrFirst(APPLY_FLOW_MY_EXP_PAGE_CSS)]),
    mainContainers = queryAllOrFirst("#mainContent, main"),
    candidates = uniqueItems([...applyFlowPages, ...mainContainers]);
  if (0 === candidates.length) return document;
  let visibleCandidates = candidates.filter(isElementVisible),
    rootCandidates = visibleCandidates.length > 0 ? visibleCandidates : candidates,
    stepKeywords = [getActiveStepName(), pageTitle].map(normalizeMatchText).filter(Boolean);
  if (stepKeywords.length > 0) {
    let matchingApplyFlowPage = rootCandidates.find(candidate => candidate.getAttribute?.("data-automation-id") === "applyFlowPage"
      && stepKeywords.some(keyword => normalizeMatchText(candidate.textContent).includes(keyword)));
    if (matchingApplyFlowPage) return matchingApplyFlowPage;
    let matchingCandidate = rootCandidates.find(candidate => stepKeywords.some(keyword => normalizeMatchText(candidate.textContent).includes(keyword)));
    if (matchingCandidate) return matchingCandidate
  }
  return rootCandidates[0] || document
}
function isAgreementSection(section) {
  let automationId = section.getAttribute("data-automation-id")?.toLowerCase() || "",
    text = section.textContent?.toLowerCase() || "";
  return (0, _rulesContract.agreements).automationIdKeywords().some(keyword => automationId.includes(keyword))
    || (0, _rulesContract.agreements).textKeywords().some(keyword => text.includes(keyword))
}
function uniqueItems(items) {
  let seen = new Set, unique = [];
  for (let item of items) seen.has(item) || (seen.add(item), unique.push(item));
  return unique
}
function isContainedByOther(element, elements) {
  return elements.some(other => other !== element && "function" == typeof other.contains && other.contains(element))
}
function containsOther(element, elements) {
  return elements.some(other => other !== element && "function" == typeof element.contains && element.contains(other))
}
function isStructuredGroupPanel(element) {
  let automationId = element.getAttribute?.("data-automation-id") || "",
    ariaLabelledby = element.getAttribute?.("aria-labelledby") || "",
    ariaLabelledbyLower = ariaLabelledby.toLowerCase(),
    hasPanelSuffix = ariaLabelledbyLower.endsWith((0, _rulesContract.experienceSections).groupPanelAriaSuffix().toLowerCase()),
    isEducationPanel = hasPanelSuffix
      && ((0, _rulesContract.experienceSections).educationGroupAriaPrefixesLower()
          .some(prefix => ariaLabelledbyLower.startsWith(prefix))
        || (0, _rulesContract.experienceSections).educationGroupAriaInfixesLower()
          .some(infix => ariaLabelledbyLower.includes(infix)));
  return automationId.startsWith((0, _rulesContract.experienceSections).employmentGroupAutomationIdPrefix())
    || automationId.startsWith((0, _rulesContract.experienceSections).educationGroupAutomationIdPrefix())
    || isEducationPanel
    || hasPanelSuffix
      && ariaLabelledby.startsWith((0, _rulesContract.experienceSections).myExperiencePanelPrefix())
      && (0, _rulesContract.experienceSections).myExperienceEmploymentFieldIds()
        .every(fieldId => !!element.querySelector?.(`[data-automation-id="${fieldId}"]`))
    || hasPanelSuffix
      && (0, _rulesContract.experienceSections).structuredGroupAriaPrefixes()
        .some(prefix => ariaLabelledby.startsWith(prefix))
}
function isInsideStructuredGroup(element) {
  let current = element;
  for (; current;) {
    if (isStructuredGroupPanel(current)) return true;
    current = current.parentElement
  }
  return false
}
function normalizeButtonText(text) {
  return text?.replace(/\s+/g, " ").trim().toLowerCase() || ""
}
function isAddButton(button) {
  let automationId = normalizeButtonText(button.getAttribute?.("data-automation-id")),
    ariaLabel = normalizeButtonText(button.getAttribute?.("aria-label")),
    text = normalizeButtonText(button.textContent);
  return !!((0, _rulesContract.addButtons).automationIds().includes(automationId)
      || (0, _rulesContract.addButtons).texts().includes(text))
    || (0, _rulesContract.addButtons).ariaLabelPattern().test(ariaLabel)
}
function hasAddButton(container) {
  return Array.from(container.querySelectorAll?.("button") || []).some(isAddButton)
}
function isMyExperiencePageVisible() {
  return queryAllOrFirst(APPLY_FLOW_MY_EXP_PAGE_CSS).some(isElementVisible)
}
function getMyExperiencePage(element) {
  return element.closest?.(APPLY_FLOW_MY_EXP_PAGE_CSS) || null
}
function findRepeatableSectionContainer(section) {
  let sectionContainer = section.closest?.(SECTION_CONTAINER_CSS) || null;
  if (sectionContainer && sectionContainer !== section && hasAddButton(sectionContainer)) return sectionContainer;
  let myExperiencePage = getMyExperiencePage(section),
    ancestor = section.parentElement;
  for (; ancestor && ancestor !== document.body && ancestor !== myExperiencePage;) {
    if (hasAddButton(ancestor)) return ancestor;
    ancestor = ancestor.parentElement
  }
  return hasAddButton(section) ? section : null
}
function isWebsitesSectionElement(element) {
  let automationId = element.getAttribute?.("data-automation-id") || "",
    ariaLabelledby = element.getAttribute?.("aria-labelledby") || "";
  return "websitesSection" === automationId || "Websites-section" === ariaLabelledby || "Website-section" === ariaLabelledby
}
function isWebsiteHeading(heading) {
  let headingText = heading.textContent?.trim().replace(/\s*\*\s*$/, "").trim();
  return !!headingText && (0, _rulesContract.fieldLabels).websiteHeadingLabels().has(headingText)
}
function getWebsitesSectionElements() {
  let websiteElements = (0, _xpath.getOrderedNodesSafe)(WEBSITES_SECTION_XPATH),
    websiteHeadings = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.experienceSections).sectionHeadingXp())
      .filter(isWebsiteHeading),
    headingTags = (0, _rulesContract.experienceSections).sectionHeadingTags();
  for (let heading of websiteHeadings) {
    let sibling = heading.nextElementSibling;
    for (; sibling && !headingTags.has(sibling.tagName);)
      websiteElements.push(sibling),
        sibling = sibling.nextElementSibling
  }
  return uniqueItems(websiteElements)
}
function findWebsitesSection(section, websiteElements) {
  let sectionContainer = section.closest?.(SECTION_CONTAINER_CSS) || null;
  return sectionContainer && isWebsitesSectionElement(sectionContainer)
    ? sectionContainer
    : websiteElements.find(websiteElement => websiteElement === section || "function" == typeof websiteElement.contains && websiteElement.contains(section))
      || null
}
function isRepeatableMyExperienceSection(section) {
  return isMyExperiencePageVisible() && !!findRepeatableSectionContainer(section)
}
function isMyExperienceStep(pageTitle) {
  let stepText = `${pageTitle || ""} ${getActiveStepName() || ""}`.toLowerCase().trim();
  return (0, _rulesContract.stepNames).myExperienceStepKeywords().some(keyword => stepText.includes(keyword))
    || isMyExperiencePageVisible()
}
function getMyExperienceRegularSections() {
  let{ sections: sections } = collectFormSections((0, _rulesContract.stepNames).myExperienceStepName()),
    websiteElements = getWebsitesSectionElements(),
    hasIncludedWebsiteSection = false;
  return sections.filter(section => !isInsideStructuredGroup(section)
    && (findWebsitesSection(section, websiteElements)
      ? !hasIncludedWebsiteSection && (hasIncludedWebsiteSection = true, true)
      : !isRepeatableMyExperienceSection(section)))
}
async function getMyExperienceRegularRules() {
  let rules = [];
  for (let section of getMyExperienceRegularSections()) {
    let rule = await extractSectionRule(section);
    rule && rules.push(rule)
  }
  return rules
}
function getMyExperienceRegularAnswers() {
  return buildFlatAnswersFromSections(getMyExperienceRegularSections())
}
function getApplyFlowPage(element) {
  return element.closest?.(APPLY_FLOW_PAGES_CSS) || null
}
function containsNode(root, node) {
  return root !== document && "function" == typeof root.contains && root.contains(node)
}
function isInRoot(element, root) {
  if (root === document) return true;
  let applyFlowPage = getApplyFlowPage(element);
  return !applyFlowPage || applyFlowPage === root || containsNode(root, applyFlowPage)
}
function filterVisibleInRoot(elements, root) {
  return elements.filter(element => isElementVisible(element) && isInRoot(element, root))
}
function hasInputControl(element) {
  return !!element.querySelector?.('input:not([type="hidden"]), textarea, select, button[aria-haspopup="listbox"]')
}
function hasLabelElement(element) {
  return !!element.querySelector?.("label, legend")
}
function countMatches(element, selector) {
  return element.querySelectorAll?.(selector).length || 0
}
function isBroadContainer(element) {
  let automationId = element.getAttribute?.("data-automation-id")?.toLowerCase() || "",
    role = element.getAttribute?.("role")?.toLowerCase() || "",
    tagName = element.tagName?.toLowerCase() || "",
    text = element.textContent?.replace(/\s+/g, " ").trim() || "",
    controlCount = countMatches(element, INPUT_CONTROL_CSS),
    labelCount = countMatches(element, "label, legend");
  if (element === document.body) return true;
  let lowerText = text.toLowerCase();
  return !!("div" === tagName
      && !automationId
      && !role
      && (0, _rulesContract.stepNames).broadContainerSkipTexts().some(skipText => lowerText.includes(skipText)))
    || "div" === tagName && !automationId && !role && (text.length > 2e3 || controlCount > 12 || labelCount > 24)
}
function findQuestionAncestor(control, sections, root) {
  let ancestor = control.parentElement;
  for (; ancestor
    && ancestor !== document.body
    && !(ancestor === root || sections.includes(ancestor) || isContainedByOther(ancestor, sections));) {
    if (hasInputControl(ancestor) && hasLabelElement(ancestor) && !isBroadContainer(ancestor)) return ancestor;
    ancestor = ancestor.parentElement
  }
  return null
}
function queryAllIn(root, selector) {
  return Array.from("function" == typeof root.querySelectorAll ? root.querySelectorAll(selector) : document.querySelectorAll(selector))
}
function collectAdditionalSections(sections, root) {
  let questionContainers = Array.from(queryAllIn(root, QUESTION_CONTAINER_CSS)),
    controlAncestors = queryAllIn(root, INPUT_CONTROL_CSS)
      .map(control => findQuestionAncestor(control, sections, root))
      .filter(Boolean),
    candidates = uniqueItems([...questionContainers, ...controlAncestors]);
  return candidates.filter(candidate => !(candidate === root
    || sections.includes(candidate)
    || candidate.closest?.(FORM_FIELD_CSS)
    || isContainedByOther(candidate, sections)
    || containsOther(candidate, sections)
    || !hasInputControl(candidate)
    || !hasLabelElement(candidate)
    || !isElementVisible(candidate)
    || isBroadContainer(candidate)))
}
function isDisclosureStep(pageTitle, sections) {
  let stepText = `${pageTitle || ""} ${getActiveStepText() || ""}`.toLowerCase().trim();
  return (0, _rulesContract.stepNames).disclosureStepKeywords().some(keyword => stepText.includes(keyword))
    || sections.some(isAgreementSection)
}
function collectFormSections(pageTitle) {
  let root = findApplyFlowRoot(pageTitle),
    rootSections = filterVisibleInRoot(
      (0, _xpath.getOrderedNodesSafe)(
        './/div[starts-with(@data-automation-id, "formField-")]',
        root
      ),
      root
    ),
    isDisclosure = isDisclosureStep(pageTitle, rootSections),
    documentSections = root === document || rootSections.length > 0 && !isDisclosure
      ? []
      : filterVisibleInRoot(
        (0, _xpath.getOrderedNodesSafe)(
          './/div[starts-with(@data-automation-id, "formField-")]',
          document
        ),
        root
      ),
    sections = uniqueItems([...documentSections, ...rootSections]),
    shouldCollectAdditionalSections = isDisclosureStep(pageTitle, sections);
  if (!shouldCollectAdditionalSections) return {
    sections: sections,
    additionalSections: [],
    shouldCollectAdditionalSections: shouldCollectAdditionalSections
  };
  let additionalSections = collectAdditionalSections(sections, root);
  return {
    sections: uniqueItems([...sections, ...additionalSections]),
    additionalSections: additionalSections,
    shouldCollectAdditionalSections: shouldCollectAdditionalSections
  }
}
function getSectionLabelText(section) {
  let labelElement = (0, _xpath.getOrderedNodesSafe)(".//label | .//legend", section)[0];
  return cleanLabelText(labelElement?.textContent || "")
}
function hasCountrySection(sections) {
  return sections.some(section => {
    let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(getSectionLabelText(section), { loose: true });
    return (0, _rulesContract.fieldLabels).countryRuleSectionLabels().includes(normalizedLabel)
  })
}
function isCountrySection(section) {
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(getSectionLabelText(section), { loose: true });
  return (0, _rulesContract.fieldLabels).countryRuleSectionLabels().includes(normalizedLabel)
}
function areAllCountrySections(sections) {
  return sections.length > 0 && sections.every(isCountrySection)
}
function getSectionsSignature(sections) {
  return sections.map(section => {
      let automationId = section.getAttribute?.("data-automation-id") || "",
        labelText = getSectionLabelText(section),
        controlCount = countMatches(section, INPUT_CONTROL_CSS);
      return`${automationId}:${labelText}:${controlCount}`
    })
    .join("|")
}
async function waitForSectionsToSettle(pageTitle) {
  let lastSignature = "",
    stableReads = 0,
    requiredStableReads = (0, _rulesContract.ruleExtraction).sectionStableReads();
  await (0, _observer.waitForCondition)(
    () => {
      let{ sections: sections } = collectFormSections(pageTitle),
        signature = getSectionsSignature(sections);
      return !signature || areAllCountrySections(sections)
        ? (lastSignature = "", stableReads = 0, false)
        : (signature === lastSignature ? stableReads += 1 : (lastSignature = signature, stableReads = 1),
          stableReads >= requiredStableReads)
    },
    {
      timeout: (0, _rulesContract.ruleExtraction).sectionSettleTimeoutMs(),
      interval: (0, _rulesContract.ruleExtraction).sectionSettleIntervalMs(),
      observeTarget: document.body
    }
  )
}
async function getRules(retryCount = 0) {
  let rules = [], pageTitle = getPageTitle();
  if (isMyExperienceStep(pageTitle))
    return rules.push(...await getExpRules()),
      await (0, _delay.delay)(200),
      rules.push(...await getEduRules()),
      await (0, _delay.delay)(200),
      rules.push(...await getMyExperienceRegularRules()),
      rules;
  {
    let initialResult = collectFormSections(pageTitle);
    initialResult.sections.length > 0
      && hasCountrySection(initialResult.sections)
      && await waitForSectionsToSettle(pageTitle);
    let{
      sections: sections,
      additionalSections: additionalSections,
      shouldCollectAdditionalSections: shouldCollectAdditionalSections
    } = collectFormSections(pageTitle);
    if (shouldCollectAdditionalSections
      && retryCount < (0, _rulesContract.ruleExtraction).maxRetry()
      && 0 === additionalSections.length
      && sections.some(isAgreementSection)) {
      let waitTimeoutMs = (0, _rulesContract.ruleExtraction).retryBaseTimeoutMs() * Math.pow(1.5, retryCount),
        sectionCount = sections.length,
        hasNewSections = await (0, _observer.waitForCondition)(
          () => {
            let currentResult = collectFormSections(pageTitle);
            return currentResult.additionalSections.length > 0 || currentResult.sections.length > sectionCount
          },
          {
            timeout: waitTimeoutMs,
            interval: (0, _rulesContract.ruleExtraction).retryPollIntervalMs(),
            observeTarget: document.body
          }
        );
      if (hasNewSections) return await getRules(retryCount + 1)
    }
    if (0 === sections.length) {
      if (retryCount < (0, _rulesContract.ruleExtraction).maxRetry()) {
        let emptyRetryTimeoutMs = (0, _rulesContract.ruleExtraction).retryBaseTimeoutMs() * Math.pow(1.5, retryCount);
        return await (0, _observer.waitForCondition)(() => collectFormSections(pageTitle).sections.length > 0, {
          timeout: emptyRetryTimeoutMs,
          interval: (0, _rulesContract.ruleExtraction).retryPollIntervalMs(),
          observeTarget: document.body
        }),
          await getRules(retryCount + 1)
      }
      throw Error(_formLoss.WORKDAY_NO_FORM_FIELDS_ERROR_MESSAGE)
    }
    let sectionRules = [];
    for (let section of sections) {
      let rule = await extractSectionRule(section);
      rule && sectionRules.push({ section: section, rule: rule })
    }
    let resolvedEntries = disambiguateWorkdayDuplicateRuleLabels(sectionRules.map(({ section: entrySection, rule: entryRule }) => ({
      rule: entryRule,
      label: entryRule.label,
      sectionHeading: getWorkdayRuleSectionHeading(entrySection)
    })));
    for (let{ rule: originalRule, label: resolvedLabel, sectionHeading: sectionHeading }of resolvedEntries)
      resolvedLabel !== originalRule.label
        ? (console.debug("[MyWorkday][autofill-debug] duplicate-rule-label-resolved", {
          rawLabel: originalRule.label,
          sectionHeading: sectionHeading,
          resolvedLabel: resolvedLabel
        }),
          rules.push({ ...originalRule, label: resolvedLabel }))
        : rules.push(originalRule);
    if (0 === rules.length && retryCount < (0, _rulesContract.ruleExtraction).maxRetry()) {
      let noRulesRetryTimeoutMs = (0, _rulesContract.ruleExtraction).retryBaseTimeoutMs() * Math.pow(1.5, retryCount);
      return await (0, _observer.waitForCondition)(() => collectFormSections(pageTitle).sections.length > 0, {
        timeout: noRulesRetryTimeoutMs,
        interval: (0, _rulesContract.ruleExtraction).retryPollIntervalMs(),
        observeTarget: document.body
      }),
        await getRules(retryCount + 1)
    }
    return rules
  }
}
function isWorkdayRuleRequired({
  rawLabelText: rawLabelText,
  label: label,
  hasAbbreviationMarker: hasAbbreviationMarker,
  hasRequiredControl: hasRequiredControl
}) {
  return hasAbbreviationMarker || rawLabelText.includes("*") || isWorkdaySelfIdentifyLabel(label) || hasRequiredControl
}
async function extractSectionRule(section) {
  let labelElements = (0, _xpath.getOrderedNodes)(".//label | .//legend", section);
  if (0 === labelElements.length) return console.warn("labelElements not found", section), null;
  let labelElement = labelElements[0],
    rawLabelText = labelElement.textContent?.trim() || "",
    label = cleanLabelText(rawLabelText),
    requiredAbbr = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.ruleExtraction).requiredAbbrXp(),
      section
    ),
    requiredControl = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.ruleExtraction).requiredControlXp(),
      section
    ),
    isRequired = isWorkdayRuleRequired({
      rawLabelText: rawLabelText,
      label: label,
      hasAbbreviationMarker: requiredAbbr?.textContent?.trim() === "*",
      hasRequiredControl: !!requiredControl
    });
  if (isDegreeLabel(label)) {
    let degreeRule = await extractDegreeListboxRule({
      section: section,
      label: label,
      labelElement: labelElement,
      required: isRequired
    });
    if (degreeRule) return degreeRule
  }
  let multiSelectContainer = (0, _xpath.getFirstOrderedNodeSafe)(
    './/div[@data-automation-id="multiSelectContainer"]',
    section
  );
  if (multiSelectContainer) {
    let multiSelectInput = (0, _xpath.getFirstOrderedNodeSafe)(".//input[@placeholder='Search']", multiSelectContainer),
      multiSelectOptions = isCountryPhoneCodeLabel(label) ? await getCountryPhoneCodeOptions(multiSelectContainer, multiSelectInput) : [],
      multiSelectRule = {
        label: label,
        $label: labelElement,
        required: isRequired,
        type: _enums.FIELD_TYPE.MULTI_SELECT,
        $input: multiSelectInput,
        options: multiSelectOptions
      };
    return multiSelectRule
  }
  let listboxButton = findListboxButton(section);
  if (listboxButton) return await extractListboxRule({
    label: label,
    labelElement: labelElement,
    required: isRequired,
    listboxSelectElement: listboxButton
  });
  let searchInput = (0, _xpath.getFirstOrderedNode)('.//input[@placeholder="Search"]', section);
  if (searchInput) {
    let searchRule = {
      label: label,
      $label: labelElement,
      required: isRequired,
      type: _enums.FIELD_TYPE.SEARCH,
      $input: searchInput
    };
    return searchRule
  }
  let input = (0, _xpath.getFirstOrderedNode)(".//input | .//textarea", section);
  if (input) {
    let inputType = input.getAttribute("type");
    if ((0, _rulesContract.agreements).checkboxNames().includes(input.name)
      || (0, _rulesContract.agreements).checkboxAutomationIds()
        .includes(input.attributes.getNamedItem("data-automation-id")?.value ?? "")) {
      let agreementRule = {
        label: label,
        $label: labelElement,
        required: isRequired,
        type: _enums.FIELD_TYPE.CHECKBOX,
        $checkboxs: [input],
        options: ["true"]
      };
      return agreementRule
    }
    if ("TEXTAREA" === input.tagName || "INPUT" === input.tagName && "text" === inputType) {
      let textRule = {
        label: label,
        $label: labelElement,
        required: isRequired,
        type: getWorkdaySalaryFieldType(label),
        $input: input
      };
      return textRule
    }
    if ("INPUT" === input.tagName && ("checkbox" === inputType || "radio" === inputType)) {
      let fieldContainer = (0, _xpath.getFirstOrderedNode)(
          './ancestor::fieldset[1] | ./ancestor::div[starts-with(@data-automation-id, "formField-")]',
          input
        ),
        rowGroup = (0, _xpath.getFirstOrderedNode)('.//div[@role="rowgroup"]', section),
        labelNodes = (0, _xpath.getOrderedNodes)(".//label", fieldContainer);
      rowGroup && (labelNodes = (0, _xpath.getOrderedNodesSafe)(".//label", rowGroup));
      let matchedLabels = [], matchedInputs = [];
      for (let labelNode of labelNodes) {
        let matchedInput = (0, _xpath.getFirstOrderedNodeSafe)(
          "..//input[@type='checkbox' or @type='radio']",
          labelNode
        );
        matchedInput && (matchedLabels.push(labelNode),
          matchedInputs.push(matchedInput))
      }
      let seenInputs = new Set, uniqueInputs = [], uniqueLabels = [];
      for (let i = 0; i < matchedInputs.length; i++)
        seenInputs.has(matchedInputs[i])
          || (seenInputs.add(matchedInputs[i]),
            uniqueInputs.push(matchedInputs[i]),
            uniqueLabels.push(matchedLabels[i]));
      if ("checkbox" === inputType) {
        let checkboxRule = {
          label: label,
          $label: labelElement,
          required: isRequired,
          type: _enums.FIELD_TYPE.CHECKBOX,
          $checkboxs: 0 == uniqueInputs.length ? [input] : uniqueInputs,
          options: uniqueLabels.map(optionLabel => optionLabel.textContent?.trim())
        };
        return checkboxRule
      }
      if ("radio" === inputType) {
        let radioRule = {
          label: label,
          $label: labelElement,
          required: isRequired,
          type: _enums.FIELD_TYPE.CHECKBOX,
          $checkboxs: uniqueInputs,
          options: uniqueLabels.map(optionLabel => optionLabel.textContent?.trim())
        };
        return radioRule
      }
    }
    let dateInputWrapper = section.querySelector('[data-automation-id="dateInputWrapper"]');
    if (dateInputWrapper) {
      let dateRule = {
        label: label,
        $label: labelElement,
        required: isRequired,
        type: _enums.FIELD_TYPE.DATE,
        description: getWorkdayDateDescription(dateInputWrapper),
        $input: dateInputWrapper
      };
      return dateRule
    }
  }
}
async function getEduRules() {
  let sectionHeadings = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.experienceSections).sectionHeadingXp()),
    headingTags = (0, _rulesContract.experienceSections).sectionHeadingTags(),
    educationRules = [],
    buildEducationRule = async formFields => {
      let childRules = [];
      for (let formField of formFields) {
        let childRule = await extractSectionRule(formField);
        childRule && childRules.push(childRule)
      }
      return 0 === childRules.length
        ? null
        : (await hydrateDegreeOptions(childRules),
          {
            label: "Education",
            required: true,
            type: _enums.FIELD_TYPE.EDUCATION,
            children: childRules,
            options: buildEducationChildOptions(childRules)
          })
    };
  for (let heading of sectionHeadings)
    if (isEducationSectionHeading(heading.textContent)) {
      let siblings = (0, _xpath.getOrderedNodes)("following-sibling::*", heading);
      for (let sibling of siblings) {
        if (headingTags.has(sibling.tagName)) break;
        let groupDivs = Array.from(new Set((0, _xpath.getOrderedNodesSafe)(
            (0, _rulesContract.experienceSections).groupDescendantDivXp(educationGroupXpath()),
            sibling
          ))),
          groups = groupDivs.length > 0 ? groupDivs : [sibling];
        for (let group of groups) {
          let groupFormFields = [];
          groupFormFields.push(...(0, _xpath.getOrderedNodesSafe)(
            './/descendant-or-self::div[starts-with(@data-automation-id, "formField-")]',
            group
          ));
          let educationRule = await buildEducationRule(groupFormFields);
          educationRule && educationRules.push(educationRule)
        }
      }
    }
  return educationRules
}
async function getExpRules() {
  let sectionHeadings = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.experienceSections).sectionHeadingXp()),
    headingTags = (0, _rulesContract.experienceSections).sectionHeadingTags(),
    employmentRules = [];
  for (let heading of sectionHeadings)
    if (isWorkdayEmploymentSectionHeading(heading.textContent, heading)) {
      let siblings = (0, _xpath.getOrderedNodes)("following-sibling::*", heading);
      for (let sibling of siblings) {
        if (headingTags.has(sibling.tagName)) break;
        if (cleanHeadingText(heading.textContent) === (0, _rulesContract.experienceSections).myExperienceAliasName()
          && 0 === (0, _xpath.getOrderedNodesSafe)(
            (0, _rulesContract.experienceSections).groupDescendantDivXp(employmentGroupXpath()),
            sibling
          ).length)
          continue;
        let formFields = [];
        formFields.push(...(0, _xpath.getOrderedNodesSafe)(
          './/descendant-or-self::div[starts-with(@data-automation-id, "formField-")]',
          sibling
        ));
        let childRules = [];
        for (let formField of formFields) {
          let childRule = await extractSectionRule(formField);
          childRule && childRules.push(childRule)
        }
        if (0 === childRules.length) continue;
        let employmentRule = {
          label: "Employment",
          required: true,
          type: _enums.FIELD_TYPE.EMPLOYMENT,
          children: childRules,
          options: [
            ...childRules.map(child => ({
              type: child.type,
              label: child.label,
              ...child.options?.length ? { options: child.options } : {},
              ...child.description ? { description: child.description } : {}
            }))
          ]
        };
        employmentRules.push(employmentRule)
      }
    }
  return employmentRules
}
function getSubmitButtonText() {
  let submitInput = (0, _xpath.getFirstOrderedNode)('.//input[@type="submit" and @value="Submit Profile"]'),
    submitText = submitInput ? submitInput.textContent?.trim() : "";
  return submitText
}
function getSectionAnswer(section, unwrapSingleSelection = false) {
  let labelElements = (0, _xpath.getOrderedNodes)(".//label | .//legend", section);
  if (0 === labelElements.length) return console.warn("labelElements not found", section), null;
  let labelElement = labelElements[0],
    label = labelElement.textContent?.trim().replace("*", "");
  if (isWorkdaySkillsFieldLabel(label)) return null;
  let multiSelectContainer = (0, _xpath.getFirstOrderedNodeSafe)(
    './/div[@data-automation-id="multiSelectContainer"]',
    section
  );
  if (multiSelectContainer) {
    let selectedItems = (0, _xpath.getOrderedNodesSafe)('.//li[@data-automation-id="menuItem"]', section)
      .map(menuItem => menuItem.textContent?.trim());
    return {
      label: label,
      value: unwrapSingleSelection && selectedItems.length <= 1 ? selectedItems[0] ?? "" : JSON.stringify(selectedItems)
    }
  }
  let listboxButton = (0, _xpath.getFirstOrderedNodeSafe)(
    './/button[@aria-haspopup="listbox"][@type="button"]',
    section
  );
  if (listboxButton) return { label: label, value: listboxButton.textContent?.trim() };
  let searchInput = (0, _xpath.getFirstOrderedNode)('.//input[@placeholder="Search"]', section);
  if (searchInput)
    return {
      label: label,
      value: _xpath.getFirstOrderedNodeSafe('.//li[@data-automation-id="menuItem"]')?.textContent?.trim()
    };
  let input = (0, _xpath.getFirstOrderedNode)(".//input | .//textarea", section);
  if (input && (0, _rulesContract.agreements).checkboxNames().includes(input.name))
    return { label: label, value: input.checked ? "true" : "false" };
  if (input) {
    let inputType = input.getAttribute("type");
    if ("TEXTAREA" === input.tagName || "INPUT" === input.tagName && ("text" === inputType || "number" === inputType))
      return {
        label: label,
        value: "true" === input.getAttribute("aria-invalid") || input.checkValidity?.() === false ? "" : input.value
      };
    if ("INPUT" === input.tagName && ("checkbox" === inputType || "radio" === inputType)) {
      let fieldContainer = (0, _xpath.getFirstOrderedNode)(
          './ancestor::fieldset[1] | ./ancestor::div[starts-with(@data-automation-id, "formField-")]',
          input
        ),
        rowGroup = (0, _xpath.getFirstOrderedNode)('.//div[@role="rowgroup"]', section),
        labelNodes = (0, _xpath.getOrderedNodes)(".//label", fieldContainer);
      rowGroup && (labelNodes = (0, _xpath.getOrderedNodesSafe)(".//label", rowGroup));
      let matchedLabels = [], matchedInputs = [];
      for (let labelNode of labelNodes) {
        let matchedInput = (0, _xpath.getFirstOrderedNodeSafe)(
          "..//input[@type='checkbox' or @type='radio']",
          labelNode
        );
        matchedInput && (matchedLabels.push(labelNode),
          matchedInputs.push(matchedInput))
      }
      let seenInputs = new Set, uniqueInputs = [], uniqueLabels = [];
      for (let i = 0; i < matchedInputs.length; i++)
        seenInputs.has(matchedInputs[i])
          || (seenInputs.add(matchedInputs[i]),
            uniqueInputs.push(matchedInputs[i]),
            uniqueLabels.push(matchedLabels[i]));
      if ("checkbox" === inputType) {
        if (0 === labelNodes.length) return { label: label, value: input.checked ? "true" : "false" };
        let isCheckboxSelected = isWorkdaySelfIdentifyLabel(label) ? isWorkdaySelfIdentifyInputSelected : isWorkdayInputSelected,
          selectedLabels = uniqueLabels.map((optionLabel, index) => {
              let optionInput = uniqueInputs[index];
              return optionInput && isCheckboxSelected(optionInput) ? getWorkdayInputLabelText(optionInput, optionLabel) : null
            })
            .filter(labelText => !!labelText);
        return { label: label, value: JSON.stringify(selectedLabels) }
      }
      if ("radio" === inputType) {
        let isRadioSelected = isWorkdaySelfIdentifyLabel(label) ? isWorkdaySelfIdentifyInputSelected : isWorkdayInputSelected,
          selectedRadio = uniqueInputs.map((radioInput, index) => ({ input: radioInput, option: uniqueLabels[index] }))
            .find(({ input: radioInput }) => isRadioSelected(radioInput));
        return {
          label: label,
          value: selectedRadio ? getWorkdayInputLabelText(selectedRadio.input, selectedRadio.option) : ""
        }
      }
    }
    let dateInputWrapper = section.querySelector('[data-automation-id="dateInputWrapper"]');
    if (dateInputWrapper) {
      let dateInputs = (0, _xpath.getOrderedNodes)(".//input", dateInputWrapper);
      return { label: label, value: dateInputs.map(dateInput => dateInput.value).join("/") }
    }
  }
}
function getGroupSnapshot(sectionNames, groupXpath, options = {}, isSectionHeading) {
  let sectionHeadings = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.experienceSections).sectionHeadingXp()),
    headingTags = (0, _rulesContract.experienceSections).sectionHeadingTags(),
    groupSnapshots = [];
  for (let heading of sectionHeadings) {
    let isMatchingSection = isSectionHeading?.(heading.textContent, heading) ?? sectionNames.has(cleanHeadingText(heading.textContent));
    if (isMatchingSection) {
      let nextSnapshotIndex = 0,
        siblings = (0, _xpath.getOrderedNodes)("following-sibling::*", heading);
      for (let sibling of siblings) {
        if (headingTags.has(sibling.tagName)) break;
        let groupRows = [];
        groupRows.push(...(0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.experienceSections).groupDescendantDivXp(groupXpath),
          sibling
        ));
        for (let i = 0; i < groupRows.length; i++) {
          let groupRow = groupRows[i],
            rowSnapshot = {},
            snapshotIndex = nextSnapshotIndex++,
            snapshotIndexValue = groupRow.getAttribute(_snapshotAlignment.MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE);
          options.markEducationRows
            && (snapshotIndexValue = String(snapshotIndex),
              groupRow.setAttribute(
                _snapshotAlignment.MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE,
                snapshotIndexValue
              ));
          let educationTrace = (0, _educationItemTrace.getEducationTraceForRow)(groupRow, {
              attributes: _snapshotAlignment.MYWORKDAY_EDUCATION_TRACE_ATTRIBUTES,
              includeEducationTrace: options.includeEducationTrace,
              markEducationRows: options.markEducationRows,
              runId: options.educationTraceRunId,
              snapshotIndex: snapshotIndex
            }),
            formFields = [];
          for (let formField of (formFields.push(...(0, _xpath.getOrderedNodesSafe)(
            './/descendant-or-self::div[starts-with(@data-automation-id, "formField-")]',
            groupRow
          )),
            formFields)) {
            let answer = getSectionAnswer(formField, true);
            answer && (rowSnapshot[answer.label] = answer.value)
          }
          if (options.includeEducationSnapshotIndex && snapshotIndexValue) {
            let parsedIndex = Number(snapshotIndexValue);
            Number.isInteger(parsedIndex)
              && parsedIndex >= 0
              && (rowSnapshot[_snapshotAlignment.MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY] = parsedIndex)
          }
          educationTrace && (rowSnapshot[_educationItemTrace.EDUCATION_TRACE_KEY] = educationTrace),
            groupSnapshots.push(rowSnapshot)
        }
      }
    }
  }
  return groupSnapshots
}
function getFormSnapshot(options = {}) {
  let snapshot = {}, pageTitle = getPageTitle();
  if (pageTitle == (0, _rulesContract.stepNames).myExperienceStepName())
    snapshot.education = getGroupSnapshot(
      (0, _rulesContract.experienceSections).educationSectionNames(),
      educationGroupXpath(),
      options,
      isEducationSectionHeading
    ),
      snapshot.employment = getGroupSnapshot(
        (0, _rulesContract.experienceSections).employmentSectionNames(),
        employmentGroupXpath(),
        {},
        isWorkdayEmploymentSectionHeading
      ),
      Object.assign(snapshot, getMyExperienceRegularAnswers());
  else {
    let formFields = [];
    0 === (formFields = (0, _xpath.getOrderedNodes)(
        '(//h2)[1]/..//div[starts-with(@data-automation-id, "formField-")]',
        document
      )).length
      && (formFields = (0, _xpath.getOrderedNodes)(
        '//div[starts-with(@data-automation-id, "formField-")]',
        document
      )),
      Object.assign(snapshot, buildFlatAnswersFromSections(formFields))
  }
  return snapshot
}
