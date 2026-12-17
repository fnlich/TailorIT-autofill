import { getRadioCheckText } from "../../fill/methods/checkbox-label";
import { waitForCondition } from "../../fill/methods/observer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getOrderedNodes, getOrderedNodesSafe, getFirstOrderedNode } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { normalizeFieldLabel } from "../../utils/field-label";
import { EDUCATION_TRACE_KEY, getEducationTraceForRow } from "../education-item-trace";
import { getWorkdaySelectOptionsViaFiber } from "./fiber-options";
import { WORKDAY_NO_FORM_FIELDS_ERROR_MESSAGE } from "./form-loss";
import { experienceSections, fieldLabels, placeholders, listboxDropdown, searchDropdown, promptOptions, workdayApi, countryPhoneCode, stepNames, agreements, addButtons, ruleExtraction } from "./rules-contract";
import { MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY, MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE, MYWORKDAY_EDUCATION_TRACE_ATTRIBUTES } from "./snapshot-alignment";
import { LOWERCASE_ARIA_LABELLEDBY_XPATH, WORKDAY_FORCED_CHECKBOX_ATTRIBUTE, RULES_ACTIVE_LISTBOX_CONTAINER_CSS, MENU_OPTION_CSS, FORM_FIELD_CSS, APPLY_FLOW_PAGE_CSS, APPLY_FLOW_MY_EXP_PAGE_CSS, APPLY_FLOW_PAGES_CSS, QUESTION_CONTAINER_CSS, INPUT_CONTROL_CSS, SECTION_CONTAINER_CSS, WEBSITES_SECTION_XPATH, NAME_SUFFIX_PATTERN } from "../../constants/sites/myworkday";
const xpathQuote = text => `"${text}"`;
const xpathSingleQuote = text => `'${text}'`;
export function myExperienceEmploymentSectionXpath() {
  return experienceSections.myExperienceEmploymentSectionXp();
}
function myExperienceEmploymentFieldsPredicate() {
  return experienceSections.myExperienceEmploymentFieldIds().map(fieldId => `.//*[@data-automation-id=${xpathQuote(fieldId)}]`).join(" and ");
}
export function isWorkdayEmploymentSectionHeading(headingText, headingElement) {
  const cleanedHeading = cleanHeadingText(headingText);
  if (experienceSections.employmentSectionNames().has(cleanedHeading)) return true;
  if (cleanedHeading !== experienceSections.myExperienceAliasName() || headingElement?.tagName !== "H4") return false;
  const sectionId = experienceSections.myExperienceSectionId();
  const parentGroup = headingElement.parentElement;
  return headingElement.getAttribute?.("id") === sectionId && parentGroup?.getAttribute?.("role") === "group" && parentGroup?.getAttribute?.("aria-labelledby") === sectionId;
}
export { WORKDAY_FORCED_CHECKBOX_ATTRIBUTE };
const countryPhoneCodeOptionsCache = new Map();
export function isWorkdaySkillsFieldLabel(label) {
  const normalizedLabel = normalizeFieldLabel(label, {
    loose: true
  });
  return fieldLabels.skillsFieldLabels().includes(normalizedLabel);
}
export function getWorkdayRegularRules(rules) {
  return rules.filter(rule => !isWorkdaySkillsFieldLabel(rule.label));
}
export function findWorkdaySkillsProgressLabel(progress) {
  return progress.fieldRequiredStatus.find(fieldStatus => isWorkdaySkillsFieldLabel(fieldStatus.label))?.label ?? null;
}
function isCountryPhoneCodeLabel(label) {
  const normalizedLabel = normalizeFieldLabel(label, {
    loose: true
  });
  const compactLabel = normalizedLabel.replace(/\s/g, "");
  return fieldLabels.countryPhoneCodeLabels().includes(normalizedLabel) || fieldLabels.countryPhoneCodeCompactLabels().some(compactKeyword => compactLabel.includes(compactKeyword)) || fieldLabels.countryPhoneCodeCompactWordGroups().some(wordGroup => wordGroup.every(word => compactLabel.includes(word)));
}
function isCountryProgressLabel(label) {
  if (isCountryPhoneCodeLabel(label)) return false;
  const normalizedLabel = normalizeFieldLabel(label, {
    loose: true
  });
  const compactLabel = normalizedLabel.replace(/\s/g, "");
  return fieldLabels.countryProgressLabels().includes(normalizedLabel) || fieldLabels.countryProgressCompactLabels().includes(compactLabel);
}
export function findWorkdayCountryProgressLabels(progress) {
  return progress.fieldRequiredStatus.filter(fieldStatus => isCountryProgressLabel(fieldStatus.label)).map(fieldStatus => fieldStatus.label);
}
function findProgressLabel(progress, label) {
  const normalizedLabel = normalizeFieldLabel(label);
  return progress.fieldRequiredStatus.find(fieldStatus => normalizeFieldLabel(fieldStatus.label) === normalizedLabel)?.label ?? null;
}
function isProgressLabelFilled(progress, label) {
  const normalizedLabel = normalizeFieldLabel(label);
  return progress.filledFields.some(filledLabel => normalizeFieldLabel(filledLabel) === normalizedLabel);
}
function hasSnapshotValue(value) {
  if (Array.isArray(value)) return value.some(hasSnapshotValue);
  if (value == null) return false;
  const normalizedValue = String(value).trim().toLowerCase();
  return !placeholders.emptySnapshotValues().includes(normalizedValue);
}
function hasFilledSnapshotGroup(groups) {
  return !!Array.isArray(groups) && groups.some(group => !!group && typeof group === "object" && Object.entries(group).some(([key, value]) => key !== MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY && key !== EDUCATION_TRACE_KEY && hasSnapshotValue(value)));
}
export function findFilledMyExperienceProgressLabels(progress, snapshot) {
  const filledLabels = [];
  const sectionGroups = [{
    label: "Employment",
    groups: snapshot.employment
  }, {
    label: "Education",
    groups: snapshot.education
  }];
  for (const {
    label: sectionLabel,
    groups
  } of sectionGroups) {
    if (!hasFilledSnapshotGroup(groups)) continue;
    const progressLabel = findProgressLabel(progress, sectionLabel);
    if (!(!progressLabel || isProgressLabelFilled(progress, progressLabel))) filledLabels.push(progressLabel);
  }
  return filledLabels;
}
export function findFilledWorkdayDisabilityLanguageProgressLabels(progress, root = document) {
  const filledLabels = new Set();
  for (const formField of Array.from(root.querySelectorAll('[data-automation-id="formField-disabilityForm"]'))) {
    const dropdownButton = formField.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"][id$="--disabilityForm"]');
    if (!dropdownButton?.isConnected || formField.querySelector('[aria-invalid="true"]')) continue;
    const buttonText = dropdownButton.textContent?.replace(/\s+/g, " ").trim() ?? "";
    const buttonValue = dropdownButton.value?.trim();
    if (!buttonValue || !buttonText || fieldLabels.dropdownUnselectedTextPattern().test(buttonText)) continue;
    const valueInputs = Array.from(formField.querySelectorAll<HTMLInputElement>('input[type="text"], input[type="hidden"]'));
    if (!valueInputs.some(valueInput => valueInput.value.trim() === buttonValue)) continue;
    const labelText = formField.querySelector(`label[for="${dropdownButton.id}"]`)?.textContent;
    const progressLabel = labelText ? findProgressLabel(progress, labelText) : null;
    if (progressLabel && !isProgressLabelFilled(progress, progressLabel)) filledLabels.add(progressLabel);
  }
  return [...filledLabels];
}
export function findFilledWorkdaySelfIdentifyCheckboxProgressLabels(progress, root = document) {
  const progressLabel = findSelfIdentifyProgressLabel(progress);
  return !progressLabel || isProgressLabelFilled(progress, progressLabel) ? [] : hasSelectedDisabilityStatusCheckbox(root) ? [progressLabel] : [];
}
export function findUnfilledWorkdaySelfIdentifyCheckboxProgressLabels(progress, root = document) {
  const progressLabel = findSelfIdentifyProgressLabel(progress);
  return progressLabel && isProgressLabelFilled(progress, progressLabel) ? hasSelectedDisabilityStatusCheckbox(root) ? [] : [progressLabel] : [];
}
function findSelfIdentifyProgressLabel(progress) {
  return progress.fieldRequiredStatus.find(fieldStatus => isWorkdaySelfIdentifyLabel(fieldStatus.label))?.label ?? null;
}
function hasSelectedDisabilityStatusCheckbox(root = document) {
  const checkboxes = Array.from(root.querySelectorAll('input[type="checkbox"][id*="disabilityStatus"], input[type="checkbox"][name*="disabilityStatus"]'));
  return checkboxes.some(isWorkdaySelfIdentifyInputSelected);
}
function normalizeText(text = "") {
  return text.replace(/[\u200b-\u200d\ufeff]/g, "").replace(/\u00a0/g, " ").toLowerCase().replace(/\s+/g, " ").trim();
}
function cleanLabelText(text = "") {
  return text.replace(/[\u200b-\u200d\ufeff]/g, "").replace(/\*/g, "").trim();
}
function buildDisambiguatedLabel(label, sectionHeading) {
  const headingWithoutName = sectionHeading.replace(/\s+name\s*$/i, "").trim();
  return headingWithoutName && NAME_SUFFIX_PATTERN.test(sectionHeading) && NAME_SUFFIX_PATTERN.test(label) ? `${headingWithoutName} ${label}` : `${sectionHeading}: ${label}`;
}
export function disambiguateWorkdayDuplicateRuleLabels(rules) {
  const labelCounts = new Map();
  for (const {
    label: ruleLabel
  } of rules) labelCounts.set(ruleLabel, (labelCounts.get(ruleLabel) || 0) + 1);
  const candidateLabels = rules.map(({
    label,
    sectionHeading
  }) => sectionHeading && (labelCounts.get(label) || 0) > 1 ? buildDisambiguatedLabel(label, sectionHeading) : label);
  const candidateCounts = new Map();
  for (const candidateLabel of candidateLabels) candidateCounts.set(candidateLabel, (candidateCounts.get(candidateLabel) || 0) + 1);
  return rules.map((rule, index) => {
    const resolvedLabel = candidateLabels[index];
    return (candidateCounts.get(resolvedLabel) || 0) === 1 ? {
      ...rule,
      label: resolvedLabel
    } : rule;
  });
}
export function buildWorkdayDisambiguatedFlatAnswers(answers) {
  const flatAnswers = {};
  for (const {
    label,
    value
  } of disambiguateWorkdayDuplicateRuleLabels(answers)) flatAnswers[label] = value;
  return flatAnswers;
}
function buildFlatAnswersFromSections(sections, unwrapSingleSelection = false) {
  const answers = [];
  for (const section of sections) {
    const answer = getSectionAnswer(section, unwrapSingleSelection);
    if (answer) answers.push({
      label: answer.label,
      value: answer.value,
      sectionHeading: getWorkdayRuleSectionHeading(section)
    });
  }
  return buildWorkdayDisambiguatedFlatAnswers(answers);
}
function isDegreeLabel(label = "") {
  return normalizeText(cleanLabelText(label)) === fieldLabels.degreeLabel();
}
function cleanHeadingText(text) {
  return (text || "").trim().replace(/\s*\*$/, "");
}
function getH4HeadingText(element) {
  return element?.tagName !== "H4" ? "" : cleanHeadingText(element.textContent);
}
export function getWorkdayRuleSectionHeading(section) {
  const applyFlowPage = getApplyFlowPage(section);
  let currentElement = section;
  while (currentElement) {
    for (const child of Array.from(currentElement.children || [])) {
      const childHeading = getH4HeadingText(child);
      if (childHeading) return childHeading;
    }
    let previousSibling = currentElement.previousElementSibling;
    while (previousSibling) {
      const siblingHeading = getH4HeadingText(previousSibling);
      if (siblingHeading) return siblingHeading;
      previousSibling = previousSibling.previousElementSibling;
    }
    if (currentElement === applyFlowPage) break;
    currentElement = currentElement.parentElement;
  }
  return "";
}
function isEducationSectionHeading(headingText) {
  const cleanedHeading = cleanHeadingText(headingText);
  return experienceSections.educationSectionNames().has(cleanedHeading) || normalizeText(cleanedHeading).includes(experienceSections.educationHeadingKeyword());
}
export function getWorkdayDateDescription(dateWrapper) {
  const getFormatFromDateInputs = () => {
    const hasMonth = !!dateWrapper.querySelector('[data-automation-id="dateSectionMonth-input"]');
    const hasDay = !!dateWrapper.querySelector('[data-automation-id="dateSectionDay-input"]');
    const hasYear = !!dateWrapper.querySelector('[data-automation-id="dateSectionYear-input"]');
    return hasMonth && hasDay && hasYear ? "MM/DD/YYYY" : hasMonth && hasYear ? "MM/YYYY" : hasYear ? "YYYY" : "";
  };
  const inputFormat = getFormatFromDateInputs();
  if (inputFormat) return inputFormat;
  const normalizeDateFormat = format => {
    const upperFormat = format.trim().toUpperCase();
    return upperFormat === "MM/DD/YYYY" || upperFormat === "MM/YYYY" || upperFormat === "YYYY" ? upperFormat : "";
  };
  const parseDateFormatHint = (hintText = "") => {
    const trimmedHint = hintText.trim();
    const hintMatch = trimmedHint.match(fieldLabels.dateFormatHintPattern());
    return normalizeDateFormat(hintMatch?.[1] || "");
  };
  const previousSiblingFormat = parseDateFormatHint(dateWrapper.previousElementSibling?.textContent || "");
  if (previousSiblingFormat) return previousSiblingFormat;
  const formField = (typeof dateWrapper.closest === "function" ? dateWrapper.closest('[data-automation-id^="formField-"]') : null) || dateWrapper.parentElement;
  const hiddenHints = formField?.querySelectorAll?.('[aria-hidden="true"]') || [];
  for (const hiddenHint of Array.from(hiddenHints)) {
    const hintFormat = parseDateFormatHint(hiddenHint.textContent || "");
    if (hintFormat) return hintFormat;
  }
  return "MM/DD/YYYY";
}
export function getWorkdaySalaryFieldType(label) {
  return fieldLabels.salaryLabelPattern().test(label) ? fieldLabels.salaryRangeLabelPattern().test(label) ? FIELD_TYPE.TEXT : FIELD_TYPE.NUMBER : FIELD_TYPE.TEXT;
}
function normalizeComparableLabel(label = "") {
  return normalizeText(cleanLabelText(label)).replace(/[:\uff1a]\s*$/, "") // \uff1a = full-width :
  .replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
}
export function isWorkdaySelfIdentifyLabel(label = "") {
  return normalizeComparableLabel(label) === normalizeComparableLabel(fieldLabels.selfIdentifyLabel());
}
function hasCheckIcon(input) {
  const iconContainers = [input.parentElement, input.parentElement?.parentElement, typeof input.closest === "function" ? input.closest("label") : null];
  return iconContainers.some(container => container?.querySelector?.('svg[class*="wd-icon-check"], .wd-icon-check-small, .wd-icon-check'));
}
export function isWorkdayInputSelected(input) {
  return input.getAttribute?.(WORKDAY_FORCED_CHECKBOX_ATTRIBUTE) !== "true" && (input.checked || input.getAttribute?.("aria-checked") === "true" || input.parentElement?.getAttribute?.("aria-checked") === "true");
}
export function isWorkdaySelfIdentifyInputSelected(input) {
  return input.getAttribute?.(WORKDAY_FORCED_CHECKBOX_ATTRIBUTE) !== "true" && (input.getAttribute?.("aria-checked") === "true" || input.parentElement?.getAttribute?.("aria-checked") === "true" || hasCheckIcon(input));
}
export function getWorkdayInputLabelText(input, labelElement) {
  return labelElement?.textContent?.trim() || labelElement?.innerText?.trim() || getRadioCheckText(input);
}
function findListboxButton(section) {
  return getFirstOrderedNodeSafe('.//button[@aria-haspopup="listbox"][@type="button"]', section);
}
function normalizeOptionText(text) {
  const normalizedText = text?.replace(/\s+/g, " ").trim() || "";
  return normalizedText.toLowerCase() === placeholders.selectOneText() ? "" : normalizedText;
}
function normalizeOptionTexts(texts) {
  return texts.map(normalizeOptionText).filter(Boolean);
}
function getListboxOptions(listbox) {
  return listbox?.querySelectorAll ? Array.from(listbox.querySelectorAll(listboxDropdown.optionCss())) : [];
}
function getValidRect(element) {
  const rect = element?.getBoundingClientRect?.();
  return rect && Number.isFinite(rect.top) && Number.isFinite(rect.bottom) && Number.isFinite(rect.left) && Number.isFinite(rect.right) ? rect : null;
}
function getListboxDistance(listbox, anchorRect) {
  const listboxRect = getValidRect(listbox);
  if (!listboxRect) return null;
  const horizontalOverlap = Math.max(0, Math.min(anchorRect.right, listboxRect.right) - Math.max(anchorRect.left, listboxRect.left));
  if (horizontalOverlap <= 0) return null;
  const verticalGap = Math.min(Math.abs(listboxRect.top - anchorRect.bottom), Math.abs(anchorRect.top - listboxRect.bottom));
  const horizontalOffset = Math.abs(listboxRect.left - anchorRect.left);
  return verticalGap + horizontalOffset / 10;
}
function getOpenedListboxes() {
  const listboxes = Array.from(document.querySelectorAll?.(listboxDropdown.openedListboxCss()) || []);
  return listboxes.length > 0 ? listboxes : getOrderedNodes('//ul[@role="listbox"][@tabindex="-1"]');
}
function getControlledListbox(button) {
  const controlsId = button.getAttribute?.("aria-controls");
  if (!controlsId || typeof document.getElementById !== "function") return null;
  const listbox = document.getElementById(controlsId);
  return listbox?.getAttribute?.("role") !== "listbox" ? null : listbox;
}
function findListboxForButton(button) {
  const controlledListbox = getControlledListbox(button);
  if (getListboxOptions(controlledListbox).length > 0) return controlledListbox;
  const candidateListboxes = getOpenedListboxes().filter(listbox => getListboxOptions(listbox).length > 0);
  if (candidateListboxes.length === 0) return null;
  const buttonRect = getValidRect(button);
  if (!buttonRect) return candidateListboxes[0];
  const maxDistance = listboxDropdown.popupMaxDistancePx();
  const rankedListboxes = candidateListboxes.map(listbox => ({
    listbox,
    distance: getListboxDistance(listbox, buttonRect)
  })).filter(candidate => candidate.distance !== null && candidate.distance <= maxDistance).sort((first, second) => first.distance - second.distance);
  return rankedListboxes[0]?.listbox ?? null;
}
function getActiveListboxContainers() {
  return Array.from(document.querySelectorAll?.(RULES_ACTIVE_LISTBOX_CONTAINER_CSS) || []);
}
function containsDialCode(text) {
  return /\+\d{1,4}\b/.test(text);
}
function collectVisiblePhoneCodeOptions() {
  return getActiveListboxContainers().flatMap(container => container?.querySelectorAll ? Array.from(container.querySelectorAll(MENU_OPTION_CSS)) : []).map(option => normalizeOptionText(option.textContent)).filter(containsDialCode).filter(Boolean);
}
function clickElement(element) {
  if (typeof element.click === "function") {
    element.click();
    return;
  }
  if (typeof element.dispatchEvent === "function") element.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: typeof window !== "undefined" ? window : null
  }));
}
function openPromptDropdown(container, searchInput) {
  const promptButton = container.querySelector?.(searchDropdown.promptButtonCss());
  if (promptButton) {
    clickElement(promptButton);
    return;
  }
  searchInput?.focus?.();
  searchInput?.click?.();
}
function closeDropdownWithEscape(target) {
  if (typeof KeyboardEvent !== "function") return;
  const escapeEvent = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key: "Escape",
    code: "Escape"
  });
  target?.dispatchEvent?.(escapeEvent);
  document.dispatchEvent?.(escapeEvent);
}
async function collectPromptPhoneCodeOptions() {
  const collectedOptions = new Set();
  const collectVisibleOptions = () => {
    for (const option of collectVisiblePhoneCodeOptions()) collectedOptions.add(option);
  };
  await waitForCondition(() => {
    collectVisibleOptions();
    return collectedOptions.size > 0;
  }, {
    timeout: promptOptions.waitTimeoutMs(),
    interval: promptOptions.waitIntervalMs(),
    observeTarget: document.body
  });
  const scrollDelayMs = promptOptions.scrollDelayMs();
  const maxScrollSteps = promptOptions.scrollMaxSteps();
  for (let step = 0; step < maxScrollSteps; step++) {
    collectVisibleOptions();
    const scrollableContainers = getActiveListboxContainers().filter(container => (container.scrollHeight || 0) > (container.clientHeight || 0));
    if (scrollableContainers.length === 0) break;
    let didScroll = false;
    for (const container of scrollableContainers) {
      const maxScrollTop = Math.max(0, (container.scrollHeight || 0) - (container.clientHeight || 0));
      const previousScrollTop = container.scrollTop || 0;
      if (!(maxScrollTop <= 0 || previousScrollTop >= maxScrollTop - 2)) {
        container.scrollTop = Math.min(maxScrollTop, previousScrollTop + Math.max(container.clientHeight || 0, 240));
        container.dispatchEvent?.(new Event("scroll", {
          bubbles: true
        }));
        if (!((container.scrollTop || 0) === previousScrollTop)) didScroll = true;
      }
    }
    if (!didScroll) break;
    await delay(scrollDelayMs);
  }
  collectVisibleOptions();
  return Array.from(collectedOptions);
}
async function readPromptPhoneCodeOptions(container, searchInput) {
  openPromptDropdown(container, searchInput);
  const options = await collectPromptPhoneCodeOptions();
  closeDropdownWithEscape(searchInput);
  return options;
}
async function extractListboxRule({
  label,
  labelElement,
  required,
  listboxSelectElement,
  deadlineMs
}: Record<string, any>) {
  const clampToDeadline = timeoutMs => deadlineMs ? Math.max(0, Math.min(timeoutMs, deadlineMs - Date.now())) : timeoutMs;
  const getPopupOptions = () => getListboxOptions(findListboxForButton(listboxSelectElement));
  const optionsXpath = listboxDropdown.optionsXp();
  const getXpathOptions = () => getOrderedNodesSafe(optionsXpath);
  const getVisibleOptions = () => {
    const popupOptions = getPopupOptions();
    return popupOptions.length > 0 ? popupOptions : getXpathOptions();
  };
  const getCurrentOptions = () => getVisibleOptions();
  const hasOpenOptions = () => getCurrentOptions().length > 0;
  const toggleListbox = () => {
    listboxSelectElement.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      view: window
    }));
  };
  const waitForOptions = async () => {
    let options = getCurrentOptions();
    if (options.length > 0) return options;
    const waitTimeoutMs = clampToDeadline(listboxDropdown.openWaitTimeoutMs());
    return waitTimeoutMs <= 0 ? [] : await new Promise(resolve => {
      const observer = new MutationObserver(() => {
        if ((options = getCurrentOptions()).length > 0) {
          observer.disconnect();
          resolve(options);
        }
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
      if ((options = getCurrentOptions()).length > 0) {
        observer.disconnect();
        resolve(options);
        return;
      }
      setTimeout(() => {
        observer.disconnect();
        resolve([]);
      }, waitTimeoutMs);
    });
  };
  const fiberOptions = normalizeOptionTexts(await getWorkdaySelectOptionsViaFiber(listboxSelectElement));
  if (fiberOptions.length > 0) return {
    label,
    required,
    $label: labelElement,
    $input: listboxSelectElement,
    type: FIELD_TYPE.LISTBOX,
    options: fiberOptions
  };
  const closingOptionsXpath = listboxDropdown.closingOptionsXp();
  const closeTimeoutMs = listboxDropdown.closeWaitTimeoutMs();
  const closeIntervalMs = listboxDropdown.closeWaitIntervalMs();
  const staleOptions = getOrderedNodesSafe(closingOptionsXpath);
  if (staleOptions.length > 0) {
    const expandedButtons = getOrderedNodesSafe(listboxDropdown.expandedButtonXp());
    for (const expandedButton of expandedButtons) {
      expandedButton.click();
      await delay(listboxDropdown.staleDoubleClickGapMs());
      expandedButton.click();
      await waitForCondition(() => getOrderedNodesSafe(closingOptionsXpath).length === 0, {
        timeout: closeTimeoutMs,
        interval: closeIntervalMs,
        observeTarget: document.body
      });
    }
  }
  toggleListbox();
  let optionElements = await waitForOptions();
  if (optionElements.length === 0) {
    listboxSelectElement.click?.();
    optionElements = await waitForOptions();
  }
  const rule = {
    label,
    required,
    $label: labelElement,
    $input: listboxSelectElement,
    type: FIELD_TYPE.LISTBOX,
    options: normalizeOptionTexts(optionElements.map(option => option.textContent))
  };
  toggleListbox();
  await waitForCondition(() => !hasOpenOptions(), {
    timeout: closeTimeoutMs,
    interval: closeIntervalMs,
    observeTarget: document.body
  });
  return rule;
}
async function extractDegreeListboxRule({
  section,
  label,
  labelElement,
  required
}) {
  const timeoutMs = listboxDropdown.degreeWaitTimeoutMs();
  const intervalMs = listboxDropdown.degreeWaitIntervalMs();
  const deadlineMs = Date.now() + timeoutMs;
  const maxAttempts = Math.max(1, Math.ceil(timeoutMs / intervalMs));
  for (let attempt = 0; attempt < maxAttempts && Date.now() <= deadlineMs; attempt++) {
    const listboxButton = findListboxButton(section);
    if (listboxButton) {
      const rule = await extractListboxRule({
        label,
        labelElement,
        required,
        listboxSelectElement: listboxButton,
        deadlineMs
      });
      if (rule.options.length > 0) return rule;
    }
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs <= 0) break;
    await delay(Math.min(intervalMs, remainingMs));
  }
  console.warn("[MyWorkday] Degree listbox did not become ready before timeout; continuing with fallback rule.");
  return null;
}
function findApiBaseCandidates() {
  const candidates = new Set();
  const jobApplicationPathPattern = /(?:https?:\/\/[^"'\s]+)?\/wday\/calypso\/cxs\/jobapplication\/[^/"'?\s]+/g;
  const collectFromText = (text = "") => {
    const matches = text.match(jobApplicationPathPattern) || [];
    for (const match of matches) try {
      candidates.add(new URL(match, window.location.origin).toString());
    } catch (error) {
      console.warn("[myworkday] Failed to parse API base candidate:", error);
    }
  };
  const resourceEntries = typeof performance?.getEntriesByType === "function" ? performance.getEntriesByType("resource") : [];
  for (const entry of resourceEntries) collectFromText(entry.name);
  const linkedElements = Array.from(document.querySelectorAll?.("[src], [href], [action]") || []);
  for (const element of linkedElements) collectFromText(element.getAttribute("src") || element.getAttribute("href") || element.getAttribute("action") || "");
  for (const script of Array.from(document.scripts || [])) {
    collectFromText(script.src || "");
    collectFromText(script.textContent || "");
  }
  collectFromText(document.documentElement?.innerHTML || "");
  return Array.from(candidates);
}
function getApiBaseFromRecruitingPath() {
  const pathname = window.location?.pathname || "";
  const segments = pathname.split("/").filter(Boolean);
  const recruitingIndex = segments.indexOf("recruiting");
  const tenant = segments[recruitingIndex + 1];
  const siteSegment = segments[recruitingIndex + 2];
  return !(recruitingIndex < 0) && tenant && siteSegment && /^[A-Za-z0-9_-]+$/.test(tenant) ? new URL(`/wday/calypso/cxs/jobapplication/${tenant}`, window.location.origin).toString() : null;
}
function getApiBaseFromHost() {
  const host = window.location?.host || "";
  const hostMatch = host.match(/^([A-Za-z0-9-]+)\.wd\d+\.myworkdayjobs\.com$/i);
  const tenant = hostMatch?.[1];
  return tenant ? new URL(`/wday/calypso/cxs/jobapplication/${tenant}`, window.location.origin).toString() : null;
}
export function getWorkdayEducationApiBase() {
  if (typeof window === "undefined") return null;
  const candidates = findApiBaseCandidates();
  return candidates[0] || getApiBaseFromRecruitingPath() || getApiBaseFromHost();
}
function isFieldOfStudyLabel(label = "") {
  const normalizedLabel = normalizeText(cleanLabelText(label));
  return normalizedLabel === fieldLabels.fieldOfStudyLabel();
}
function getRuleOptions(rule) {
  return Array.isArray(rule.options) ? rule.options : [];
}
function toOptionText(option) {
  if (option == null) return "";
  const rawText = typeof option === "string" ? option : typeof option === "object" ? String(option.descriptor ?? option.label ?? option.name ?? option.value ?? "") : String(option);
  const normalizedText = rawText.replace(/\s+/g, " ").trim();
  return normalizedText.toLowerCase() === placeholders.selectOneText() ? "" : normalizedText;
}
function parseOptionList(response) {
  const items = Array.isArray(response) ? response : Array.isArray(response?.data) ? response.data : Array.isArray(response?.results) ? response.results : Array.isArray(response?.items) ? response.items : [];
  return Array.from(new Set(items.map(toOptionText).filter(Boolean)));
}
function toCountryOption(item) {
  if (!item || typeof item !== "object") return null;
  const id = String(item.id ?? "").trim();
  const descriptor = toOptionText(item);
  return id && descriptor ? {
    id,
    descriptor
  } : null;
}
function parseCountryOptions(response) {
  const items = Array.isArray(response) ? response : Array.isArray(response?.data) ? response.data : Array.isArray(response?.results) ? response.results : Array.isArray(response?.items) ? response.items : [];
  const seenIds = new Set();
  const countries = [];
  for (const item of items) {
    const country = toCountryOption(item);
    if (!(!country || seenIds.has(country.id))) {
      seenIds.add(country.id);
      countries.push(country);
    }
  }
  return countries;
}
async function fetchWorkdayJson(url) {
  if (typeof fetch !== "function") return null;
  try {
    const response = await fetch(url, {
      credentials: "include",
      headers: {
        accept: "application/json"
      }
    });
    if (!response.ok) {
      console.warn(`[MyWorkday] Failed to fetch Workday options: ${response.status} ${response.statusText} ${url}`);
      return null;
    }
    return await response.json();
  } catch (error) {
    console.warn("[MyWorkday] Failed to fetch Workday options:", error);
    return null;
  }
}
function getTenantFromApiBase(apiBase) {
  if (!apiBase) return null;
  try {
    const url = new URL(apiBase, window.location.origin);
    const tenantMatch = url.pathname.match(/\/wday\/calypso\/cxs\/jobapplication\/([^/]+)/);
    return tenantMatch?.[1] ?? null;
  } catch (error) {
    console.warn("[MyWorkday] Failed to parse Workday API tenant:", error);
    return null;
  }
}
function getWorkdayTenant() {
  const tenant = String(window?.workday?.tenant ?? "").trim();
  if (tenant) return tenant;
  const host = window.location?.host || "";
  return host.match(/^([A-Za-z0-9-]+)\.wd\d+\.myworkdayjobs\.com$/i)?.[1] ?? null;
}
function getWorkdayCommonApiBase(apiBase) {
  if (typeof window === "undefined") return null;
  const tenant = getTenantFromApiBase(apiBase) || getWorkdayTenant();
  if (!tenant || !/^[A-Za-z0-9_-]+$/.test(tenant)) return null;
  try {
    const origin = apiBase ? new URL(apiBase, window.location.origin).origin : window.location.origin;
    return new URL(`/wday/calypso/cxs/common/${tenant}`, origin).toString();
  } catch (error) {
    console.warn("[MyWorkday] Failed to build Workday common API base:", error);
    return null;
  }
}
async function fetchDegreeOptions(apiBase) {
  if (!apiBase || typeof fetch !== "function") return [];
  const url = `${apiBase.replace(/\/$/, "")}${workdayApi.degreeOptionsPath()}`;
  return parseOptionList(await fetchWorkdayJson(url));
}
async function fetchCountryOptions(apiBase) {
  if (!apiBase || typeof fetch !== "function") return [];
  const url = `${apiBase.replace(/\/$/, "")}${workdayApi.countryNamesPath()}`;
  return parseCountryOptions(await fetchWorkdayJson(url));
}
async function fetchPhoneCountryCodeOptions(apiBase) {
  if (!apiBase || typeof fetch !== "function") return [];
  const url = `${apiBase.replace(/\/$/, "")}${workdayApi.phoneCountryCodesPath()}`;
  return parseOptionList(await fetchWorkdayJson(url)).filter(containsDialCode);
}
async function fetchCountryPhoneCodeOptions(commonApiBase, country) {
  const url = `${commonApiBase.replace(/\/$/, "")}${workdayApi.countryPhoneCodePath(encodeURIComponent(country.id))}`;
  return parseOptionList(await fetchWorkdayJson(url)).filter(containsDialCode);
}
async function fetchAllCountryPhoneCodeOptions() {
  const apiBase = getWorkdayEducationApiBase();
  const commonApiBase = getWorkdayCommonApiBase(apiBase);
  if (!apiBase || !commonApiBase) return [];
  const countryLimit = countryPhoneCode.apiCountryLimit();
  const concurrency = countryPhoneCode.fetchConcurrency();
  const cacheKey = `${apiBase.replace(/\/$/, "")}|${commonApiBase.replace(/\/$/, "")}|limit=${countryLimit}|concurrency=${concurrency}`;
  const cachedRequest = countryPhoneCodeOptionsCache.get(cacheKey);
  if (cachedRequest) return cachedRequest;
  const request = (async () => {
    const phoneCodeOptions = await fetchPhoneCountryCodeOptions(apiBase);
    if (phoneCodeOptions.length > 0) return phoneCodeOptions;
    const countries = await fetchCountryOptions(apiBase);
    if (countries.length === 0) return [];
    if (countries.length > countryLimit) {
      console.info(`[MyWorkday] Skipping Country Phone Code API hydration for ${countries.length} countries.`);
      return [];
    }
    const optionsByCountry = Array.from({
      length: countries.length
    }, () => []);
    let nextIndex = 0;
    const workerCount = Math.min(concurrency, countries.length);
    const workers = Array.from({
      length: workerCount
    }, async () => {
      while (nextIndex < countries.length) {
        const index = nextIndex++;
        try {
          optionsByCountry[index] = await fetchCountryPhoneCodeOptions(commonApiBase, countries[index]);
        } catch (error) {
          console.warn("[MyWorkday] Failed to fetch Workday country phone code option:", error);
        }
      }
    });
    await Promise.all(workers);
    const seenOptions = new Set();
    const uniqueOptions = [];
    for (const option of optionsByCountry.flat()) if (!seenOptions.has(option)) {
      seenOptions.add(option);
      uniqueOptions.push(option);
    }
    return uniqueOptions;
  })().catch(error => {
    countryPhoneCodeOptionsCache.delete(cacheKey);
    console.warn("[MyWorkday] Failed to fetch Workday country phone code options:", error);
    return [];
  });
  countryPhoneCodeOptionsCache.set(cacheKey, request);
  return request;
}
async function getCountryPhoneCodeOptions(container, searchInput) {
  const apiOptions = await fetchAllCountryPhoneCodeOptions();
  return apiOptions.length > 0 ? (console.info(`[MyWorkday] Fetched ${apiOptions.length} Country Phone Code options from Workday API.`), apiOptions) : await readPromptPhoneCodeOptions(container, searchInput);
}
async function hydrateDegreeOptions(rules) {
  const degreeRules = rules.filter(rule => isDegreeLabel(rule.label));
  if (degreeRules.length === 0 || degreeRules.every(rule => getRuleOptions(rule).length > 0)) return;
  const degreeOptions = await fetchDegreeOptions(getWorkdayEducationApiBase());
  if (degreeOptions.length !== 0) for (const degreeRule of degreeRules) if (getRuleOptions(degreeRule).length === 0) degreeRule.options = degreeOptions;
}
function buildEducationChildOptions(rules) {
  return rules.filter(rule => !isFieldOfStudyLabel(rule.label) && (!isDegreeLabel(rule.label) || getRuleOptions(rule).length > 0)).map(rule => ({
    type: isDegreeLabel(rule.label) ? FIELD_TYPE.LISTBOX : rule.type,
    label: rule.label,
    ...(rule.options?.length ? {
      options: rule.options
    } : {}),
    ...(rule.description ? {
      description: rule.description
    } : {})
  }));
}
const xpathEndsWith = (expression, suffix) => `substring(${expression}, string-length(${expression}) - string-length(${xpathQuote(suffix)}) +1) = ${xpathQuote(suffix)}`;
export function employmentGroupXpath() {
  const prefixConditions = [...experienceSections.employmentGroupAriaPrefixes().map(prefix => `starts-with(@aria-labelledby, ${xpathQuote(prefix)})`), `(starts-with(@aria-labelledby, ${xpathQuote(experienceSections.myExperiencePanelPrefix())}) and ${myExperienceEmploymentFieldsPredicate()})`];
  return `((${prefixConditions.join(" or ")}) and ${xpathEndsWith("@aria-labelledby", experienceSections.groupPanelAriaSuffix())}) or starts-with(@data-automation-id, ${xpathSingleQuote(experienceSections.employmentGroupAutomationIdPrefix())})`;
}
export function educationGroupXpath() {
  const ariaLabelledbyLower = LOWERCASE_ARIA_LABELLEDBY_XPATH;
  const conditions = [...experienceSections.educationGroupAriaPrefixesLower().map(prefix => `starts-with(${ariaLabelledbyLower}, ${xpathQuote(prefix)})`), ...experienceSections.educationGroupAriaInfixesLower().map(infix => `contains(${ariaLabelledbyLower}, ${xpathQuote(infix)})`)];
  return `((${conditions.join(" or ")}) and ${xpathEndsWith(ariaLabelledbyLower, experienceSections.groupPanelAriaSuffix())}) or starts-with(@data-automation-id, ${xpathSingleQuote(experienceSections.educationGroupAutomationIdPrefix())})`;
}
function getPageTitle() {
  const heading = getFirstOrderedNodeSafe('//main//h2[not(@data-automation-id="jobTitleHeading")] | //div[@id="mainContent"]//h2[not(@data-automation-id="jobTitleHeading")] | //main//h3 | //div[@id="mainContent"]//h3 | //div[@data-automation-id="applyFlowPage"]//h3 | //div[@data-automation-id="applyFlowMyExpPage"]//h3');
  return heading?.textContent?.trim();
}
function isElementVisible(element) {
  const htmlElement = element;
  const hasClientRects = typeof element.getClientRects !== "function" || element.getClientRects().length > 0;
  return !!(htmlElement.offsetWidth || htmlElement.offsetHeight || hasClientRects);
}
function getActiveStepText() {
  return document.querySelector?.('[data-automation-id="progressBar"] [data-automation-id="progressBarActiveStep"]')?.textContent?.replace(/\s+/g, " ").trim();
}
function normalizeMatchText(text) {
  return text?.replace(/\s+/g, " ").trim().toLowerCase() || "";
}
function getActiveStepName() {
  return getActiveStepText()?.replace(stepNames.activeStepPrefixPattern(), "").trim();
}
function queryAllOrFirst(selector) {
  const elements = Array.from(document.querySelectorAll?.(selector) || []);
  if (elements.length > 0) return elements;
  const element = document.querySelector?.(selector);
  return element ? [element] : [];
}
function findApplyFlowRoot(pageTitle) {
  const applyFlowPages = uniqueItems([...queryAllOrFirst(APPLY_FLOW_PAGE_CSS), ...queryAllOrFirst(APPLY_FLOW_MY_EXP_PAGE_CSS)]);
  const mainContainers = queryAllOrFirst("#mainContent, main");
  const candidates = uniqueItems([...applyFlowPages, ...mainContainers]);
  if (candidates.length === 0) return document;
  const visibleCandidates = candidates.filter(isElementVisible);
  const rootCandidates = visibleCandidates.length > 0 ? visibleCandidates : candidates;
  const stepKeywords = [getActiveStepName(), pageTitle].map(normalizeMatchText).filter(Boolean);
  if (stepKeywords.length > 0) {
    const matchingApplyFlowPage = rootCandidates.find(candidate => candidate.getAttribute?.("data-automation-id") === "applyFlowPage" && stepKeywords.some(keyword => normalizeMatchText(candidate.textContent).includes(keyword)));
    if (matchingApplyFlowPage) return matchingApplyFlowPage;
    const matchingCandidate = rootCandidates.find(candidate => stepKeywords.some(keyword => normalizeMatchText(candidate.textContent).includes(keyword)));
    if (matchingCandidate) return matchingCandidate;
  }
  return rootCandidates[0] || document;
}
function isAgreementSection(section) {
  const automationId = section.getAttribute("data-automation-id")?.toLowerCase() || "";
  const text = section.textContent?.toLowerCase() || "";
  return agreements.automationIdKeywords().some(keyword => automationId.includes(keyword)) || agreements.textKeywords().some(keyword => text.includes(keyword));
}
function uniqueItems(items) {
  const seen = new Set();
  const unique = [];
  for (const item of items) if (!seen.has(item)) {
    seen.add(item);
    unique.push(item);
  }
  return unique;
}
function isContainedByOther(element, elements) {
  return elements.some(other => other !== element && typeof other.contains === "function" && other.contains(element));
}
function containsOther(element, elements) {
  return elements.some(other => other !== element && typeof element.contains === "function" && element.contains(other));
}
function isStructuredGroupPanel(element) {
  const automationId = element.getAttribute?.("data-automation-id") || "";
  const ariaLabelledby = element.getAttribute?.("aria-labelledby") || "";
  const ariaLabelledbyLower = ariaLabelledby.toLowerCase();
  const hasPanelSuffix = ariaLabelledbyLower.endsWith(experienceSections.groupPanelAriaSuffix().toLowerCase());
  const isEducationPanel = hasPanelSuffix && (experienceSections.educationGroupAriaPrefixesLower().some(prefix => ariaLabelledbyLower.startsWith(prefix)) || experienceSections.educationGroupAriaInfixesLower().some(infix => ariaLabelledbyLower.includes(infix)));
  return automationId.startsWith(experienceSections.employmentGroupAutomationIdPrefix()) || automationId.startsWith(experienceSections.educationGroupAutomationIdPrefix()) || isEducationPanel || hasPanelSuffix && ariaLabelledby.startsWith(experienceSections.myExperiencePanelPrefix()) && experienceSections.myExperienceEmploymentFieldIds().every(fieldId => !!element.querySelector?.(`[data-automation-id="${fieldId}"]`)) || hasPanelSuffix && experienceSections.structuredGroupAriaPrefixes().some(prefix => ariaLabelledby.startsWith(prefix));
}
function isInsideStructuredGroup(element) {
  let current = element;
  while (current) {
    if (isStructuredGroupPanel(current)) return true;
    current = current.parentElement;
  }
  return false;
}
function normalizeButtonText(text) {
  return text?.replace(/\s+/g, " ").trim().toLowerCase() || "";
}
function isAddButton(button) {
  const automationId = normalizeButtonText(button.getAttribute?.("data-automation-id"));
  const ariaLabel = normalizeButtonText(button.getAttribute?.("aria-label"));
  const text = normalizeButtonText(button.textContent);
  return !!(addButtons.automationIds().includes(automationId) || addButtons.texts().includes(text)) || addButtons.ariaLabelPattern().test(ariaLabel);
}
function hasAddButton(container) {
  return Array.from(container.querySelectorAll?.("button") || []).some(isAddButton);
}
function isMyExperiencePageVisible() {
  return queryAllOrFirst(APPLY_FLOW_MY_EXP_PAGE_CSS).some(isElementVisible);
}
function getMyExperiencePage(element) {
  return element.closest?.(APPLY_FLOW_MY_EXP_PAGE_CSS) || null;
}
function findRepeatableSectionContainer(section) {
  const sectionContainer = section.closest?.(SECTION_CONTAINER_CSS) || null;
  if (sectionContainer && sectionContainer !== section && hasAddButton(sectionContainer)) return sectionContainer;
  const myExperiencePage = getMyExperiencePage(section);
  let ancestor = section.parentElement;
  while (ancestor && ancestor !== document.body && ancestor !== myExperiencePage) {
    if (hasAddButton(ancestor)) return ancestor;
    ancestor = ancestor.parentElement;
  }
  return hasAddButton(section) ? section : null;
}
function isWebsitesSectionElement(element) {
  const automationId = element.getAttribute?.("data-automation-id") || "";
  const ariaLabelledby = element.getAttribute?.("aria-labelledby") || "";
  return automationId === "websitesSection" || ariaLabelledby === "Websites-section" || ariaLabelledby === "Website-section";
}
function isWebsiteHeading(heading) {
  const headingText = heading.textContent?.trim().replace(/\s*\*\s*$/, "").trim();
  return !!headingText && fieldLabels.websiteHeadingLabels().has(headingText);
}
function getWebsitesSectionElements() {
  const websiteElements = getOrderedNodesSafe(WEBSITES_SECTION_XPATH);
  const websiteHeadings = getOrderedNodesSafe(experienceSections.sectionHeadingXp()).filter(isWebsiteHeading);
  const headingTags = experienceSections.sectionHeadingTags();
  for (const heading of websiteHeadings) {
    let sibling = heading.nextElementSibling;
    while (sibling && !headingTags.has(sibling.tagName)) {
      websiteElements.push(sibling);
      sibling = sibling.nextElementSibling;
    }
  }
  return uniqueItems(websiteElements);
}
function findWebsitesSection(section, websiteElements) {
  const sectionContainer = section.closest?.(SECTION_CONTAINER_CSS) || null;
  return sectionContainer && isWebsitesSectionElement(sectionContainer) ? sectionContainer : websiteElements.find(websiteElement => websiteElement === section || typeof websiteElement.contains === "function" && websiteElement.contains(section)) || null;
}
function isRepeatableMyExperienceSection(section) {
  return isMyExperiencePageVisible() && !!findRepeatableSectionContainer(section);
}
function isMyExperienceStep(pageTitle) {
  const stepText = `${pageTitle || ""} ${getActiveStepName() || ""}`.toLowerCase().trim();
  return stepNames.myExperienceStepKeywords().some(keyword => stepText.includes(keyword)) || isMyExperiencePageVisible();
}
function getMyExperienceRegularSections() {
  const {
    sections
  } = collectFormSections(stepNames.myExperienceStepName());
  const websiteElements = getWebsitesSectionElements();
  let hasIncludedWebsiteSection = false;
  return sections.filter(section => !isInsideStructuredGroup(section) && (findWebsitesSection(section, websiteElements) ? !hasIncludedWebsiteSection && (hasIncludedWebsiteSection = true, true) : !isRepeatableMyExperienceSection(section)));
}
async function getMyExperienceRegularRules() {
  const rules = [];
  for (const section of getMyExperienceRegularSections()) {
    const rule = await extractSectionRule(section);
    if (rule) rules.push(rule);
  }
  return rules;
}
function getMyExperienceRegularAnswers() {
  return buildFlatAnswersFromSections(getMyExperienceRegularSections());
}
function getApplyFlowPage(element) {
  return element.closest?.(APPLY_FLOW_PAGES_CSS) || null;
}
function containsNode(root, node) {
  return root !== document && typeof root.contains === "function" && root.contains(node);
}
function isInRoot(element, root) {
  if (root === document) return true;
  const applyFlowPage = getApplyFlowPage(element);
  return !applyFlowPage || applyFlowPage === root || containsNode(root, applyFlowPage);
}
function filterVisibleInRoot(elements, root) {
  return elements.filter(element => isElementVisible(element) && isInRoot(element, root));
}
function hasInputControl(element) {
  return !!element.querySelector?.('input:not([type="hidden"]), textarea, select, button[aria-haspopup="listbox"]');
}
function hasLabelElement(element) {
  return !!element.querySelector?.("label, legend");
}
function countMatches(element, selector) {
  return element.querySelectorAll?.(selector).length || 0;
}
function isBroadContainer(element) {
  const automationId = element.getAttribute?.("data-automation-id")?.toLowerCase() || "";
  const role = element.getAttribute?.("role")?.toLowerCase() || "";
  const tagName = element.tagName?.toLowerCase() || "";
  const text = element.textContent?.replace(/\s+/g, " ").trim() || "";
  const controlCount = countMatches(element, INPUT_CONTROL_CSS);
  const labelCount = countMatches(element, "label, legend");
  if (element === document.body) return true;
  const lowerText = text.toLowerCase();
  return !!(tagName === "div" && !automationId && !role && stepNames.broadContainerSkipTexts().some(skipText => lowerText.includes(skipText))) || tagName === "div" && !automationId && !role && (text.length > 2000 || controlCount > 12 || labelCount > 24);
}
function findQuestionAncestor(control, sections, root) {
  let ancestor = control.parentElement;
  while (ancestor && ancestor !== document.body && !(ancestor === root || sections.includes(ancestor) || isContainedByOther(ancestor, sections))) {
    if (hasInputControl(ancestor) && hasLabelElement(ancestor) && !isBroadContainer(ancestor)) return ancestor;
    ancestor = ancestor.parentElement;
  }
  return null;
}
function queryAllIn(root, selector) {
  return Array.from(typeof root.querySelectorAll === "function" ? root.querySelectorAll(selector) : document.querySelectorAll(selector));
}
function collectAdditionalSections(sections, root) {
  const questionContainers = Array.from(queryAllIn(root, QUESTION_CONTAINER_CSS));
  const controlAncestors = queryAllIn(root, INPUT_CONTROL_CSS).map(control => findQuestionAncestor(control, sections, root)).filter(Boolean);
  const candidates = uniqueItems([...questionContainers, ...controlAncestors]);
  return candidates.filter(candidate => !(candidate === root || sections.includes(candidate) || candidate.closest?.(FORM_FIELD_CSS) || isContainedByOther(candidate, sections) || containsOther(candidate, sections) || !hasInputControl(candidate) || !hasLabelElement(candidate) || !isElementVisible(candidate) || isBroadContainer(candidate)));
}
function isDisclosureStep(pageTitle, sections) {
  const stepText = `${pageTitle || ""} ${getActiveStepText() || ""}`.toLowerCase().trim();
  return stepNames.disclosureStepKeywords().some(keyword => stepText.includes(keyword)) || sections.some(isAgreementSection);
}
function collectFormSections(pageTitle) {
  const root = findApplyFlowRoot(pageTitle);
  const rootSections = filterVisibleInRoot(getOrderedNodesSafe('.//div[starts-with(@data-automation-id, "formField-")]', root), root);
  const isDisclosure = isDisclosureStep(pageTitle, rootSections);
  const documentSections = root === document || rootSections.length > 0 && !isDisclosure ? [] : filterVisibleInRoot(getOrderedNodesSafe('.//div[starts-with(@data-automation-id, "formField-")]', document), root);
  const sections = uniqueItems([...documentSections, ...rootSections]);
  const shouldCollectAdditionalSections = isDisclosureStep(pageTitle, sections);
  if (!shouldCollectAdditionalSections) return {
    sections,
    additionalSections: [],
    shouldCollectAdditionalSections
  };
  const additionalSections = collectAdditionalSections(sections, root);
  return {
    sections: uniqueItems([...sections, ...additionalSections]),
    additionalSections,
    shouldCollectAdditionalSections
  };
}
function getSectionLabelText(section) {
  const labelElement = getOrderedNodesSafe(".//label | .//legend", section)[0];
  return cleanLabelText(labelElement?.textContent || "");
}
function hasCountrySection(sections) {
  return sections.some(section => {
    const normalizedLabel = normalizeFieldLabel(getSectionLabelText(section), {
      loose: true
    });
    return fieldLabels.countryRuleSectionLabels().includes(normalizedLabel);
  });
}
function isCountrySection(section) {
  const normalizedLabel = normalizeFieldLabel(getSectionLabelText(section), {
    loose: true
  });
  return fieldLabels.countryRuleSectionLabels().includes(normalizedLabel);
}
function areAllCountrySections(sections) {
  return sections.length > 0 && sections.every(isCountrySection);
}
function getSectionsSignature(sections) {
  return sections.map(section => {
    const automationId = section.getAttribute?.("data-automation-id") || "";
    const labelText = getSectionLabelText(section);
    const controlCount = countMatches(section, INPUT_CONTROL_CSS);
    return `${automationId}:${labelText}:${controlCount}`;
  }).join("|");
}
async function waitForSectionsToSettle(pageTitle) {
  let lastSignature = "";
  let stableReads = 0;
  const requiredStableReads = ruleExtraction.sectionStableReads();
  await waitForCondition(() => {
    const {
      sections
    } = collectFormSections(pageTitle);
    const signature = getSectionsSignature(sections);
    return !signature || areAllCountrySections(sections) ? (lastSignature = "", stableReads = 0, false) : (signature === lastSignature ? stableReads += 1 : (lastSignature = signature, stableReads = 1), stableReads >= requiredStableReads);
  }, {
    timeout: ruleExtraction.sectionSettleTimeoutMs(),
    interval: ruleExtraction.sectionSettleIntervalMs(),
    observeTarget: document.body
  });
}
export async function getRules(retryCount = 0) {
  const rules = [];
  const pageTitle = getPageTitle();
  if (isMyExperienceStep(pageTitle)) {
    rules.push(...(await getExpRules()));
    await delay(200);
    rules.push(...(await getEduRules()));
    await delay(200);
    rules.push(...(await getMyExperienceRegularRules()));
    return rules;
  }
  {
    const initialResult = collectFormSections(pageTitle);
    if (initialResult.sections.length > 0 && hasCountrySection(initialResult.sections)) await waitForSectionsToSettle(pageTitle);
    const {
      sections,
      additionalSections,
      shouldCollectAdditionalSections
    } = collectFormSections(pageTitle);
    if (shouldCollectAdditionalSections && retryCount < ruleExtraction.maxRetry() && additionalSections.length === 0 && sections.some(isAgreementSection)) {
      const waitTimeoutMs = ruleExtraction.retryBaseTimeoutMs() * Math.pow(1.5, retryCount);
      const sectionCount = sections.length;
      const hasNewSections = await waitForCondition(() => {
        const currentResult = collectFormSections(pageTitle);
        return currentResult.additionalSections.length > 0 || currentResult.sections.length > sectionCount;
      }, {
        timeout: waitTimeoutMs,
        interval: ruleExtraction.retryPollIntervalMs(),
        observeTarget: document.body
      });
      if (hasNewSections) return await getRules(retryCount + 1);
    }
    if (sections.length === 0) {
      if (retryCount < ruleExtraction.maxRetry()) {
        const emptyRetryTimeoutMs = ruleExtraction.retryBaseTimeoutMs() * Math.pow(1.5, retryCount);
        await waitForCondition(() => collectFormSections(pageTitle).sections.length > 0, {
          timeout: emptyRetryTimeoutMs,
          interval: ruleExtraction.retryPollIntervalMs(),
          observeTarget: document.body
        });
        return await getRules(retryCount + 1);
      }
      throw Error(WORKDAY_NO_FORM_FIELDS_ERROR_MESSAGE);
    }
    const sectionRules = [];
    for (const section of sections) {
      const rule = await extractSectionRule(section);
      if (rule) sectionRules.push({
        section,
        rule
      });
    }
    const resolvedEntries = disambiguateWorkdayDuplicateRuleLabels(sectionRules.map(({
      section: entrySection,
      rule: entryRule
    }) => ({
      rule: entryRule,
      label: entryRule.label,
      sectionHeading: getWorkdayRuleSectionHeading(entrySection)
    })));
    for (const {
      rule: originalRule,
      label: resolvedLabel,
      sectionHeading
    } of resolvedEntries) if (resolvedLabel !== originalRule.label) {
      console.debug("[MyWorkday][autofill-debug] duplicate-rule-label-resolved", {
        rawLabel: originalRule.label,
        sectionHeading,
        resolvedLabel
      });
      rules.push({
        ...originalRule,
        label: resolvedLabel
      });
    } else rules.push(originalRule);
    if (rules.length === 0 && retryCount < ruleExtraction.maxRetry()) {
      const noRulesRetryTimeoutMs = ruleExtraction.retryBaseTimeoutMs() * Math.pow(1.5, retryCount);
      await waitForCondition(() => collectFormSections(pageTitle).sections.length > 0, {
        timeout: noRulesRetryTimeoutMs,
        interval: ruleExtraction.retryPollIntervalMs(),
        observeTarget: document.body
      });
      return await getRules(retryCount + 1);
    }
    return rules;
  }
}
export function isWorkdayRuleRequired({
  rawLabelText,
  label,
  hasAbbreviationMarker,
  hasRequiredControl
}) {
  return hasAbbreviationMarker || rawLabelText.includes("*") || isWorkdaySelfIdentifyLabel(label) || hasRequiredControl;
}
/** TailorIT (2026-12-16, §64): whether a form field (div[data-automation-id^="formField-"]) is required, as its rule
 *  reads it (extractSectionRule's isRequired). */
export function isWorkdaySectionRequired(section): boolean {
  const labelElement = getOrderedNodesSafe(".//label | .//legend", section)[0];
  const rawLabelText = labelElement?.textContent?.trim() || "";
  const requiredAbbr = getFirstOrderedNodeSafe(ruleExtraction.requiredAbbrXp(), section);
  const requiredControl = getFirstOrderedNodeSafe(ruleExtraction.requiredControlXp(), section);
  return isWorkdayRuleRequired({
    rawLabelText,
    label: cleanLabelText(rawLabelText),
    hasAbbreviationMarker: requiredAbbr?.textContent?.trim() === "*",
    hasRequiredControl: !!requiredControl
  });
}
async function extractSectionRule(section) {
  const labelElements = getOrderedNodes(".//label | .//legend", section);
  if (labelElements.length === 0) {
    console.warn("labelElements not found", section);
    return null;
  }
  const labelElement = labelElements[0];
  const rawLabelText = labelElement.textContent?.trim() || "";
  const label = cleanLabelText(rawLabelText);
  const requiredAbbr = getFirstOrderedNodeSafe(ruleExtraction.requiredAbbrXp(), section);
  const requiredControl = getFirstOrderedNodeSafe(ruleExtraction.requiredControlXp(), section);
  const isRequired = isWorkdayRuleRequired({
    rawLabelText,
    label,
    hasAbbreviationMarker: requiredAbbr?.textContent?.trim() === "*",
    hasRequiredControl: !!requiredControl
  });
  if (isDegreeLabel(label)) {
    const degreeRule = await extractDegreeListboxRule({
      section,
      label,
      labelElement,
      required: isRequired
    });
    if (degreeRule) return degreeRule;
  }
  const multiSelectContainer = getFirstOrderedNodeSafe('.//div[@data-automation-id="multiSelectContainer"]', section);
  if (multiSelectContainer) {
    const multiSelectInput = getFirstOrderedNodeSafe(".//input[@placeholder='Search']", multiSelectContainer);
    const multiSelectOptions = isCountryPhoneCodeLabel(label) ? await getCountryPhoneCodeOptions(multiSelectContainer, multiSelectInput) : [];
    const multiSelectRule = {
      label,
      $label: labelElement,
      required: isRequired,
      type: FIELD_TYPE.MULTI_SELECT,
      $input: multiSelectInput,
      options: multiSelectOptions
    };
    return multiSelectRule;
  }
  const listboxButton = findListboxButton(section);
  if (listboxButton) return await extractListboxRule({
    label,
    labelElement,
    required: isRequired,
    listboxSelectElement: listboxButton
  });
  const searchInput = getFirstOrderedNode('.//input[@placeholder="Search"]', section);
  if (searchInput) {
    const searchRule = {
      label,
      $label: labelElement,
      required: isRequired,
      type: FIELD_TYPE.SEARCH,
      $input: searchInput
    };
    return searchRule;
  }
  const input = getFirstOrderedNode(".//input | .//textarea", section) as HTMLInputElement | HTMLTextAreaElement;
  if (input) {
    const inputType = input.getAttribute("type");
    if (agreements.checkboxNames().includes(input.name) || agreements.checkboxAutomationIds().includes(input.attributes.getNamedItem("data-automation-id")?.value ?? "")) {
      const agreementRule = {
        label,
        $label: labelElement,
        required: isRequired,
        type: FIELD_TYPE.CHECKBOX,
        $checkboxs: [input],
        options: ["true"]
      };
      return agreementRule;
    }
    if (input.tagName === "TEXTAREA" || input.tagName === "INPUT" && inputType === "text") {
      const textRule = {
        label,
        $label: labelElement,
        required: isRequired,
        type: getWorkdaySalaryFieldType(label),
        $input: input
      };
      return textRule;
    }
    if (input.tagName === "INPUT" && (inputType === "checkbox" || inputType === "radio")) {
      const fieldContainer = getFirstOrderedNode('./ancestor::fieldset[1] | ./ancestor::div[starts-with(@data-automation-id, "formField-")]', input);
      const rowGroup = getFirstOrderedNode('.//div[@role="rowgroup"]', section);
      let labelNodes = getOrderedNodes(".//label", fieldContainer);
      if (rowGroup) labelNodes = getOrderedNodesSafe(".//label", rowGroup);
      const matchedLabels = [];
      const matchedInputs = [];
      for (const labelNode of labelNodes) {
        const matchedInput = getFirstOrderedNodeSafe("..//input[@type='checkbox' or @type='radio']", labelNode);
        if (matchedInput) {
          matchedLabels.push(labelNode);
          matchedInputs.push(matchedInput);
        }
      }
      const seenInputs = new Set();
      const uniqueInputs = [];
      const uniqueLabels = [];
      for (let i = 0; i < matchedInputs.length; i++) if (!seenInputs.has(matchedInputs[i])) {
        seenInputs.add(matchedInputs[i]);
        uniqueInputs.push(matchedInputs[i]);
        uniqueLabels.push(matchedLabels[i]);
      }
      if (inputType === "checkbox") {
        const checkboxRule = {
          label,
          $label: labelElement,
          required: isRequired,
          type: FIELD_TYPE.CHECKBOX,
          $checkboxs: uniqueInputs.length == 0 ? [input] : uniqueInputs,
          options: uniqueLabels.map(optionLabel => optionLabel.textContent?.trim())
        };
        return checkboxRule;
      }
      if (inputType === "radio") {
        const radioRule = {
          label,
          $label: labelElement,
          required: isRequired,
          type: FIELD_TYPE.CHECKBOX,
          $checkboxs: uniqueInputs,
          options: uniqueLabels.map(optionLabel => optionLabel.textContent?.trim())
        };
        return radioRule;
      }
    }
    const dateInputWrapper = section.querySelector('[data-automation-id="dateInputWrapper"]');
    if (dateInputWrapper) {
      const dateRule = {
        label,
        $label: labelElement,
        required: isRequired,
        type: FIELD_TYPE.DATE,
        description: getWorkdayDateDescription(dateInputWrapper),
        $input: dateInputWrapper
      };
      return dateRule;
    }
  }
}
export async function getEduRules() {
  const sectionHeadings = getOrderedNodesSafe(experienceSections.sectionHeadingXp());
  const headingTags = experienceSections.sectionHeadingTags();
  const educationRules = [];
  const buildEducationRule = async formFields => {
    const childRules = [];
    for (const formField of formFields) {
      const childRule = await extractSectionRule(formField);
      if (childRule) childRules.push(childRule);
    }
    return childRules.length === 0 ? null : (await hydrateDegreeOptions(childRules), {
      label: "Education",
      required: true,
      type: FIELD_TYPE.EDUCATION,
      children: childRules,
      options: buildEducationChildOptions(childRules)
    });
  };
  for (const heading of sectionHeadings) if (isEducationSectionHeading(heading.textContent)) {
    const siblings = getOrderedNodes("following-sibling::*", heading);
    for (const sibling of siblings) {
      if (headingTags.has(sibling.tagName)) break;
      const groupDivs = Array.from(new Set(getOrderedNodesSafe(experienceSections.groupDescendantDivXp(educationGroupXpath()), sibling)));
      const groups = groupDivs.length > 0 ? groupDivs : [sibling];
      for (const group of groups) {
        const groupFormFields = [];
        groupFormFields.push(...getOrderedNodesSafe('.//descendant-or-self::div[starts-with(@data-automation-id, "formField-")]', group));
        const educationRule = await buildEducationRule(groupFormFields);
        if (educationRule) educationRules.push(educationRule);
      }
    }
  }
  return educationRules;
}
export async function getExpRules() {
  const sectionHeadings = getOrderedNodesSafe(experienceSections.sectionHeadingXp());
  const headingTags = experienceSections.sectionHeadingTags();
  const employmentRules = [];
  for (const heading of sectionHeadings) if (isWorkdayEmploymentSectionHeading(heading.textContent, heading)) {
    const siblings = getOrderedNodes("following-sibling::*", heading);
    for (const sibling of siblings) {
      if (headingTags.has(sibling.tagName)) break;
      if (cleanHeadingText(heading.textContent) === experienceSections.myExperienceAliasName() && getOrderedNodesSafe(experienceSections.groupDescendantDivXp(employmentGroupXpath()), sibling).length === 0) continue;
      const formFields = [];
      formFields.push(...getOrderedNodesSafe('.//descendant-or-self::div[starts-with(@data-automation-id, "formField-")]', sibling));
      const childRules = [];
      for (const formField of formFields) {
        const childRule = await extractSectionRule(formField);
        if (childRule) childRules.push(childRule);
      }
      if (childRules.length === 0) continue;
      const employmentRule = {
        label: "Employment",
        required: true,
        type: FIELD_TYPE.EMPLOYMENT,
        children: childRules,
        options: [...childRules.map(child => ({
          type: child.type,
          label: child.label,
          ...(child.options?.length ? {
            options: child.options
          } : {}),
          ...(child.description ? {
            description: child.description
          } : {})
        }))]
      };
      employmentRules.push(employmentRule);
    }
  }
  return employmentRules;
}
export function getSubmitButtonText() {
  const submitInput = getFirstOrderedNode('.//input[@type="submit" and @value="Submit Profile"]');
  const submitText = submitInput ? submitInput.textContent?.trim() : "";
  return submitText;
}
function getSectionAnswer(section, unwrapSingleSelection = false) {
  const labelElements = getOrderedNodes(".//label | .//legend", section);
  if (labelElements.length === 0) {
    console.warn("labelElements not found", section);
    return null;
  }
  const labelElement = labelElements[0];
  const label = labelElement.textContent?.trim().replace("*", "");
  if (isWorkdaySkillsFieldLabel(label)) return null;
  const multiSelectContainer = getFirstOrderedNodeSafe('.//div[@data-automation-id="multiSelectContainer"]', section);
  if (multiSelectContainer) {
    const selectedItems = getOrderedNodesSafe('.//li[@data-automation-id="menuItem"]', section).map(menuItem => menuItem.textContent?.trim());
    return {
      label,
      value: unwrapSingleSelection && selectedItems.length <= 1 ? selectedItems[0] ?? "" : JSON.stringify(selectedItems)
    };
  }
  const listboxButton = getFirstOrderedNodeSafe('.//button[@aria-haspopup="listbox"][@type="button"]', section);
  if (listboxButton) return {
    label,
    value: listboxButton.textContent?.trim()
  };
  const searchInput = getFirstOrderedNode('.//input[@placeholder="Search"]', section);
  if (searchInput) return {
    label,
    value: getFirstOrderedNodeSafe('.//li[@data-automation-id="menuItem"]')?.textContent?.trim()
  };
  const input = getFirstOrderedNode(".//input | .//textarea", section) as HTMLInputElement;
  if (input && agreements.checkboxNames().includes(input.name)) return {
    label,
    value: input.checked ? "true" : "false"
  };
  if (input) {
    const inputType = input.getAttribute("type");
    if (input.tagName === "TEXTAREA" || input.tagName === "INPUT" && (inputType === "text" || inputType === "number")) return {
      label,
      value: input.getAttribute("aria-invalid") === "true" || input.checkValidity?.() === false ? "" : input.value
    };
    if (input.tagName === "INPUT" && (inputType === "checkbox" || inputType === "radio")) {
      const fieldContainer = getFirstOrderedNode('./ancestor::fieldset[1] | ./ancestor::div[starts-with(@data-automation-id, "formField-")]', input);
      const rowGroup = getFirstOrderedNode('.//div[@role="rowgroup"]', section);
      let labelNodes = getOrderedNodes(".//label", fieldContainer);
      if (rowGroup) labelNodes = getOrderedNodesSafe(".//label", rowGroup);
      const matchedLabels = [];
      const matchedInputs = [];
      for (const labelNode of labelNodes) {
        const matchedInput = getFirstOrderedNodeSafe("..//input[@type='checkbox' or @type='radio']", labelNode);
        if (matchedInput) {
          matchedLabels.push(labelNode);
          matchedInputs.push(matchedInput);
        }
      }
      const seenInputs = new Set();
      const uniqueInputs = [];
      const uniqueLabels = [];
      for (let i = 0; i < matchedInputs.length; i++) if (!seenInputs.has(matchedInputs[i])) {
        seenInputs.add(matchedInputs[i]);
        uniqueInputs.push(matchedInputs[i]);
        uniqueLabels.push(matchedLabels[i]);
      }
      if (inputType === "checkbox") {
        if (labelNodes.length === 0) return {
          label,
          value: input.checked ? "true" : "false"
        };
        const isCheckboxSelected = isWorkdaySelfIdentifyLabel(label) ? isWorkdaySelfIdentifyInputSelected : isWorkdayInputSelected;
        const selectedLabels = uniqueLabels.map((optionLabel, index) => {
          const optionInput = uniqueInputs[index];
          return optionInput && isCheckboxSelected(optionInput) ? getWorkdayInputLabelText(optionInput, optionLabel) : null;
        }).filter(labelText => !!labelText);
        return {
          label,
          value: JSON.stringify(selectedLabels)
        };
      }
      if (inputType === "radio") {
        const isRadioSelected = isWorkdaySelfIdentifyLabel(label) ? isWorkdaySelfIdentifyInputSelected : isWorkdayInputSelected;
        const selectedRadio = uniqueInputs.map((radioInput, index) => ({
          input: radioInput,
          option: uniqueLabels[index]
        })).find(({
          input: radioInput
        }) => isRadioSelected(radioInput));
        return {
          label,
          value: selectedRadio ? getWorkdayInputLabelText(selectedRadio.input, selectedRadio.option) : ""
        };
      }
    }
    const dateInputWrapper = section.querySelector('[data-automation-id="dateInputWrapper"]');
    if (dateInputWrapper) {
      const dateInputs = getOrderedNodes(".//input", dateInputWrapper);
      return {
        label,
        value: dateInputs.map(dateInput => dateInput.value).join("/")
      };
    }
  }
}
export function getGroupSnapshot(sectionNames, groupXpath, options: Record<string, any> = {}, isSectionHeading) {
  const sectionHeadings = getOrderedNodesSafe(experienceSections.sectionHeadingXp());
  const headingTags = experienceSections.sectionHeadingTags();
  const groupSnapshots = [];
  for (const heading of sectionHeadings) {
    const isMatchingSection = isSectionHeading?.(heading.textContent, heading) ?? sectionNames.has(cleanHeadingText(heading.textContent));
    if (isMatchingSection) {
      let nextSnapshotIndex = 0;
      const siblings = getOrderedNodes("following-sibling::*", heading);
      for (const sibling of siblings) {
        if (headingTags.has(sibling.tagName)) break;
        const groupRows = [];
        groupRows.push(...getOrderedNodesSafe(experienceSections.groupDescendantDivXp(groupXpath), sibling));
        for (let i = 0; i < groupRows.length; i++) {
          const groupRow = groupRows[i];
          const rowSnapshot = {};
          const snapshotIndex = nextSnapshotIndex++;
          let snapshotIndexValue = groupRow.getAttribute(MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE);
          if (options.markEducationRows) {
            snapshotIndexValue = String(snapshotIndex);
            groupRow.setAttribute(MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE, snapshotIndexValue);
          }
          const educationTrace = getEducationTraceForRow(groupRow, {
            attributes: MYWORKDAY_EDUCATION_TRACE_ATTRIBUTES,
            includeEducationTrace: options.includeEducationTrace,
            markEducationRows: options.markEducationRows,
            runId: options.educationTraceRunId,
            snapshotIndex
          });
          const formFields = [];
          for (const formField of (formFields.push(...getOrderedNodesSafe('.//descendant-or-self::div[starts-with(@data-automation-id, "formField-")]', groupRow)), formFields)) {
            const answer = getSectionAnswer(formField, true);
            if (answer) rowSnapshot[answer.label] = answer.value;
          }
          if (options.includeEducationSnapshotIndex && snapshotIndexValue) {
            const parsedIndex = Number(snapshotIndexValue);
            if (Number.isInteger(parsedIndex) && parsedIndex >= 0) rowSnapshot[MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY] = parsedIndex;
          }
          if (educationTrace) rowSnapshot[EDUCATION_TRACE_KEY] = educationTrace;
          groupSnapshots.push(rowSnapshot);
        }
      }
    }
  }
  return groupSnapshots;
}
export function getFormSnapshot(options = {}) {
  const snapshot: Record<string, any> = {};
  const pageTitle = getPageTitle();
  if (pageTitle == stepNames.myExperienceStepName()) {
    snapshot.education = getGroupSnapshot(experienceSections.educationSectionNames(), educationGroupXpath(), options, isEducationSectionHeading);
    snapshot.employment = getGroupSnapshot(experienceSections.employmentSectionNames(), employmentGroupXpath(), {}, isWorkdayEmploymentSectionHeading);
    Object.assign(snapshot, getMyExperienceRegularAnswers());
  } else {
    let formFields = [];
    if ((formFields = getOrderedNodes('(//h2)[1]/..//div[starts-with(@data-automation-id, "formField-")]', document)).length === 0) formFields = getOrderedNodes('//div[starts-with(@data-automation-id, "formField-")]', document);
    Object.assign(snapshot, buildFlatAnswersFromSections(formFields));
  }
  return snapshot;
}
