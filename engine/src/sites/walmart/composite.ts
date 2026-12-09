import { waitForCondition } from "../../fill/methods/observer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { extractRulesFromRoot } from "./rules";
import { WALMART_DIALOG_SELECTOR } from "../../constants/core";
import { MONTH_NUMBER_BY_NAME, SHORT_MONTH_NAMES } from "../../constants/sites/shared";
import { BUTTON_SELECTOR, SECTION_KIND_PATTERNS, OTHER_SECTION_PATTERNS, EDIT_BUTTON_PATTERN, COMPOSITE_SECTION_CONFIGS, CERTIFICATES_SECTION_LABEL, ADD_CERTIFICATES_PATTERN, WALMART_DEGREE_OPTIONS, FULL_MONTH_NAMES, LANGUAGE_PATTERN } from "../../constants/sites/walmart";
export { WALMART_DIALOG_SELECTOR as WALMART_COMPOSITE_DIALOG_SELECTOR };
function normalizeWhitespace(text) {
  return (text ?? "").replace(/\s+/g, " ").trim();
}
function normalizeLowerText(text) {
  return normalizeWhitespace(text).toLowerCase();
}
function normalizeComparableText(text) {
  return normalizeLowerText(text).replace(/[\u2019\u2018`]/g, "'").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
function normalizeOptionText(value) {
  return normalizeLowerText(String(value ?? "")).replace(/[\u2019\u2018`]/g, "'").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
function hasValue(value) {
  return value != null && normalizeWhitespace(Array.isArray(value) ? value[0] : String(value)) !== "";
}
function findValueByKeyPatterns(record, patterns) {
  return Object.entries(record).find(([key, value]) => {
    const normalizedKey = normalizeLowerText(key);
    return hasValue(value) && patterns.some(pattern => pattern.test(normalizedKey));
  })?.[1];
}
function mapDegreeToWalmartOption(degreeValue) {
  const degreeText = normalizeWhitespace(Array.isArray(degreeValue) ? degreeValue[0] : String(degreeValue));
  const normalizedDegree = normalizeLowerText(degreeText).replace(/[\u2019\u2018`]/g, "'");
  return /\b(juris doctor|j\.?d\.?)\b/.test(normalizedDegree) ? "Juris Doctor (J.D.)" : /\b(doctorate|doctoral|doctor|phd|ph\.?d\.?|m\.?d\.?)\b/.test(normalizedDegree) ? "Doctorate or Professional Degree" : /\b(master|m\.?s\.?|mse|mba|m\.?eng)\b/.test(normalizedDegree) ? "Master's Degree" : /\b(bachelor|b\.?s\.?|b\.?a\.?)\b/.test(normalizedDegree) ? "Bachelor's Degree" : /\b(associate|a\.?s\.?|a\.?a\.?)\b/.test(normalizedDegree) ? "Associate Degree" : /\bged\b/.test(normalizedDegree) ? "GED" : /\bhigh school\b/.test(normalizedDegree) ? "High School Diploma" : /\b(trade|technical|certificate|certification)\b/.test(normalizedDegree) ? "Trade or Technical Certificate" : degreeText;
}
function isWalmartDegreeOption(degree) {
  const normalizedDegree = normalizeOptionText(degree);
  return !!normalizedDegree && WALMART_DEGREE_OPTIONS.some(option => {
    const normalizedOption = normalizeOptionText(option);
    const allowPartialMatch = normalizedDegree.length >= 8 && normalizedOption.length >= 8;
    return normalizedOption === normalizedDegree || allowPartialMatch && (normalizedOption.includes(normalizedDegree) || normalizedDegree.includes(normalizedOption));
  });
}
function findCredentialValue(record) {
  return findValueByKeyPatterns(record, [/^accreditation$/, /^credential$/, /^qualification$/, /^education level$/]);
}
function normalizeGpaValue(value) {
  const text = normalizeWhitespace(Array.isArray(value) ? value[0] : String(value));
  const gpaPart = text.split("/")[0]?.trim() ?? text;
  const numberMatch = gpaPart.match(/\d+(?:\.\d+)?/);
  return numberMatch?.[0] ?? gpaPart;
}
function findGpaValue(record) {
  return findValueByKeyPatterns(record, [/^gpa$/, /^overall result$/, /^overall result gpa$/, /^grade point average$/]);
}
function findStartDateValue(record) {
  return findValueByKeyPatterns(record, [/^start$/, /^start date\b/, /^start month\b/, /^from\b/]);
}
function findEndDateValue(record) {
  return findValueByKeyPatterns(record, [/^end$/, /^end date\b/, /^end month\b/, /^graduation date\b/, /^to\b/]);
}
function getDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}
function padTwoDigits(value) {
  return String(value).padStart(2, "0");
}
function formatFullDate(year, month, day) {
  return `${padTwoDigits(month)}/${padTwoDigits(day)}/${year}`;
}
function formatMonthYear(year, month) {
  return `${padTwoDigits(month)}/${year}`;
}
function normalizeFullDate(value, dayBoundary) {
  const text = normalizeWhitespace(Array.isArray(value) ? value[0] : String(value));
  if (!text) return "";
  const cleanedText = text.replace(/,/g, " ").replace(/\s+/g, " ").trim();
  const isoMatch = cleanedText.match(/^(\d{4})[/-](\d{1,2})(?:[/-](\d{1,2}))?$/);
  if (isoMatch) {
    const isoYear = Number(isoMatch[1]);
    const isoMonth = Number(isoMatch[2]);
    const isoDay = isoMatch[3] ? Number(isoMatch[3]) : dayBoundary === "first" ? 1 : getDaysInMonth(isoYear, isoMonth);
    return formatFullDate(isoYear, isoMonth, isoDay);
  }
  const numericMatch = cleanedText.match(/^(\d{1,2})[/-](\d{1,2}|\d{4})(?:[/-](\d{4}))?$/);
  if (numericMatch) {
    const numericMonth = Number(numericMatch[1]);
    const hasDay = !!numericMatch[3];
    const numericYear = Number(hasDay ? numericMatch[3] : numericMatch[2]);
    const numericDay = hasDay ? Number(numericMatch[2]) : dayBoundary === "first" ? 1 : getDaysInMonth(numericYear, numericMonth);
    return formatFullDate(numericYear, numericMonth, numericDay);
  }
  const monthNameMatch = cleanedText.match(/^([a-z]+)\s+(?:(\d{1,2})\s+)?(\d{4})$/i);
  if (monthNameMatch) {
    const namedMonth = MONTH_NUMBER_BY_NAME[monthNameMatch[1].toLowerCase()];
    const namedYear = Number(monthNameMatch[3]);
    if (namedMonth) {
      const namedDay = monthNameMatch[2] ? Number(monthNameMatch[2]) : dayBoundary === "first" ? 1 : getDaysInMonth(namedYear, namedMonth);
      return formatFullDate(namedYear, namedMonth, namedDay);
    }
  }
  return text;
}
function normalizeMonthYear(value) {
  const fullDate = normalizeFullDate(value, "first");
  const fullDateMatch = fullDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (fullDateMatch) return formatMonthYear(Number(fullDateMatch[3]), Number(fullDateMatch[1]));
  const monthYearMatch = fullDate.match(/^(\d{1,2})\/(\d{4})$/);
  return monthYearMatch ? formatMonthYear(Number(monthYearMatch[2]), Number(monthYearMatch[1])) : fullDate;
}
function getRecordKeyText(record, fieldLabel) {
  const value = record[fieldLabel] ?? findValueByKeyPatterns(record, fieldLabel === "Company name" ? [/^company\b/, /^employer\b/, /^organization\b/] : fieldLabel === "Role title" ? [/^role title\b/, /^title\b/, /^job title\b/, /^position\b/] : fieldLabel === "School or university" ? [/^school\b/, /^school name\b/, /^university\b/, /^institution\b/] : fieldLabel === "Field of study" ? [/^field of study\b/, /^major\b/, /^discipline\b/, /^area of study\b/] : []);
  return normalizeComparableText(Array.isArray(value) ? value[0] : String(value ?? ""));
}
function getRecordDateText(kind, record, fieldLabel) {
  const value = record[fieldLabel];
  return hasValue(value) ? kind === "employment" ? normalizeMonthYear(value) : normalizeFullDate(value, /^end date/i.test(fieldLabel) ? "last" : "first") : "";
}
export function getWalmartCompositeRecordKey(kind, record) {
  const normalizedRecord = kind === "employment" ? normalizeWalmartEmploymentRecord(record) : normalizeWalmartEducationRecord(record);
  if (kind === "employment") {
    const companyName = getRecordKeyText(normalizedRecord, "Company name");
    const roleTitle = getRecordKeyText(normalizedRecord, "Role title");
    const employmentStartDate = getRecordDateText(kind, normalizedRecord, "Start date (mm/yyyy)");
    const employmentEndDate = getRecordDateText(kind, normalizedRecord, "End date (mm/yyyy)");
    return [companyName, roleTitle, employmentStartDate, employmentEndDate].filter(Boolean).join("|");
  }
  const school = getRecordKeyText(normalizedRecord, "School or university");
  const degree = getRecordKeyText(normalizedRecord, "Degree");
  const fieldOfStudy = getRecordKeyText(normalizedRecord, "Field of study");
  const educationStartDate = getRecordDateText(kind, normalizedRecord, "Start date (mm/dd/yyyy)");
  const educationEndDate = getRecordDateText(kind, normalizedRecord, "End date, actual or expected (mm/dd/yyyy)");
  return [school, degree, fieldOfStudy, educationStartDate, educationEndDate].filter(Boolean).join("|");
}
function getDateTextVariants(dateText) {
  const variants = new Set();
  const fullDateMatch = dateText.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const monthYearMatch = dateText.match(/^(\d{1,2})\/(\d{4})$/);
  if (fullDateMatch) {
    const dateMonth = Number(fullDateMatch[1]);
    const dateDay = Number(fullDateMatch[2]);
    const dateYear = Number(fullDateMatch[3]);
    const dateShortMonth = SHORT_MONTH_NAMES[dateMonth];
    const dateFullMonth = FULL_MONTH_NAMES[dateMonth];
    variants.add(`${padTwoDigits(dateMonth)} ${padTwoDigits(dateDay)} ${dateYear}`);
    variants.add(`${dateMonth} ${dateDay} ${dateYear}`);
    variants.add(`${padTwoDigits(dateMonth)} ${dateYear}`);
    variants.add(`${dateMonth} ${dateYear}`);
    if (dateShortMonth) variants.add(`${dateShortMonth} ${dateDay} ${dateYear}`);
    if (dateFullMonth) variants.add(`${dateFullMonth} ${dateDay} ${dateYear}`);
    if (dateShortMonth) variants.add(`${dateShortMonth} ${dateYear}`);
    if (dateFullMonth) variants.add(`${dateFullMonth} ${dateYear}`);
  } else if (monthYearMatch) {
    const month = Number(monthYearMatch[1]);
    const year = Number(monthYearMatch[2]);
    const shortMonth = SHORT_MONTH_NAMES[month];
    const fullMonth = FULL_MONTH_NAMES[month];
    variants.add(`${padTwoDigits(month)} ${year}`);
    variants.add(`${month} ${year}`);
    if (shortMonth) variants.add(`${shortMonth} ${year}`);
    if (fullMonth) variants.add(`${fullMonth} ${year}`);
  } else if (dateText) variants.add(dateText);
  return Array.from(variants).map(normalizeComparableText).filter(Boolean);
}
function getRecordKeyVariants(kind, record) {
  const keyParts = getWalmartCompositeRecordKey(kind, record).split("|").filter(Boolean);
  return keyParts.map(keyPart => /^\d{1,2}\/(?:\d{1,2}\/)?\d{4}$/.test(keyPart) ? getDateTextVariants(keyPart) : [normalizeComparableText(keyPart)]);
}
export function dedupeWalmartCompositeRecords(kind, records) {
  const seenKeys = new Set();
  const dedupedRecords = [];
  for (const record of records) {
    const normalizedRecord = kind === "employment" ? normalizeWalmartEmploymentRecord(record) : normalizeWalmartEducationRecord(record);
    const recordKey = getWalmartCompositeRecordKey(kind, normalizedRecord);
    if (!(recordKey && seenKeys.has(recordKey))) {
      if (recordKey) seenKeys.add(recordKey);
      dedupedRecords.push(normalizedRecord);
    }
  }
  return dedupedRecords;
}
function getAnswerRecords(kind, answer) {
  const records = kind === "employment" ? answer?.workExperience : answer?.education;
  return Array.isArray(records) ? dedupeWalmartCompositeRecords(kind, records) : [];
}
function getRecordSummary(container) {
  const summaryText = normalizeWhitespace(getTextWithoutActionButtons(container));
  return summaryText || getElementText(container);
}
function getPageRecordSnapshots(kind, records) {
  const editButtons = getEditButtons(kind);
  if (editButtons.length === 0) return [];
  const usedIndexes = new Set();
  return editButtons.map(editButton => {
    const container = getRecordContainer(editButton);
    const containerText = getNormalizedContainerText(container);
    const matchIndex = records.findIndex((record, index) => !usedIndexes.has(index) && containerMatchesRecord(kind, containerText, record));
    if (matchIndex >= 0) {
      usedIndexes.add(matchIndex);
      return records[matchIndex];
    }
    const summary = getRecordSummary(container);
    return summary ? {
      Summary: summary
    } : null;
  }).filter(snapshot => !!snapshot);
}
function getSnapshotRecords(kind, answer) {
  const answerRecords = getAnswerRecords(kind, answer);
  const pageRecords = getPageRecordSnapshots(kind, answerRecords);
  return pageRecords.length > 0 ? pageRecords : answerRecords;
}
export function getWalmartAdditionalFormSnapshotData(answer) {
  const employmentRecords = getSnapshotRecords("employment", answer);
  const educationRecords = getSnapshotRecords("education", answer);
  const snapshotData: Record<string, any> = {};
  if (employmentRecords.length > 0) snapshotData.employment = employmentRecords;
  if (educationRecords.length > 0) snapshotData.education = educationRecords;
  return snapshotData;
}
function getElementText(element) {
  if (!element) return "";
  const inputElement = element;
  return normalizeWhitespace(inputElement.innerText || element.textContent || inputElement.value || element.getAttribute?.("aria-label") || element.getAttribute?.("title"));
}
function getTextWithoutActionButtons(node) {
  const element = node;
  if (element.tagName) {
    const ownText = normalizeWhitespace(element.textContent || element.value || element.getAttribute?.("aria-label"));
    if (BUTTON_SELECTOR.split(",").some(selector => element.matches?.(selector.trim())) && (EDIT_BUTTON_PATTERN.test(ownText) || getCompositeConfig("employment").addPattern.test(ownText) || getCompositeConfig("education").addPattern.test(ownText))) return "";
    const childNodes = Array.from(element.childNodes ?? []);
    if (childNodes.length > 0) return childNodes.map(getTextWithoutActionButtons).join(" ") || ownText;
  }
  return normalizeWhitespace(node.textContent);
}
function getNormalizedContainerText(container) {
  return container ? normalizeComparableText(getTextWithoutActionButtons(container)) : "";
}
function isVisible(element) {
  if (!element) return false;
  const htmlElement = element;
  if (htmlElement.hidden || element.getAttribute?.("aria-hidden") === "true") return false;
  if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") return false;
  }
  const rect = htmlElement.getBoundingClientRect?.();
  return !rect || rect.width !== 0 || rect.height !== 0;
}
function isDisabled(element) {
  return typeof HTMLButtonElement !== "undefined" && element instanceof HTMLButtonElement && element.disabled || typeof HTMLInputElement !== "undefined" && element instanceof HTMLInputElement && element.disabled || element.getAttribute("aria-disabled") === "true";
}
function isInsideTailoritPlugin(element) {
  return !!element.closest?.("#tailorit-helper-id, #tailorit-helper-plugin, [id='tailorit-helper-id'], [id='tailorit-helper-plugin']");
}
function createDetachedElement(tagName) {
  return typeof document !== "undefined" && document.createElement ? document.createElement(tagName) : {};
}
function buildTemplateChildRule(childConfig) {
  const labelElement = createDetachedElement("label");
  if (childConfig.type === FIELD_TYPE.SELECT) return {
    label: childConfig.label,
    required: childConfig.required,
    type: FIELD_TYPE.SELECT,
    options: [],
    $label: labelElement,
    $input: createDetachedElement("button")
  };
  if (childConfig.type === FIELD_TYPE.CHECKBOX) {
    const checkboxInput = createDetachedElement("input");
    return {
      label: childConfig.label,
      required: childConfig.required,
      type: FIELD_TYPE.CHECKBOX,
      options: [childConfig.label],
      $label: labelElement,
      $input: checkboxInput,
      $checkboxs: [checkboxInput]
    };
  }
  return {
    label: childConfig.label,
    required: childConfig.required,
    type: FIELD_TYPE.TEXT,
    $label: labelElement,
    $input: createDetachedElement("input")
  };
}
function getCompositeConfig(kind) {
  return COMPOSITE_SECTION_CONFIGS[kind];
}
function getChildrenOptions(children) {
  return children.map(child => ({
    label: child.label,
    type: child.type,
    options: "options" in child ? child.options : undefined
  }));
}
function getEmploymentFieldLabel(label) {
  const normalizedLabel = normalizeLowerText(label);
  return /^company name\b/.test(normalizedLabel) ? "Company name" : /^location\b/.test(normalizedLabel) ? "Location" : /^role title\b/.test(normalizedLabel) ? "Role title" : /^role description\b/.test(normalizedLabel) ? "Role description" : /^start date\b/.test(normalizedLabel) ? "Start date (mm/yyyy)" : /currently work here/.test(normalizedLabel) ? "I currently work here" : /^end date\b/.test(normalizedLabel) ? "End date (mm/yyyy)" : null;
}
function getEducationFieldLabel(label) {
  const normalizedLabel = normalizeLowerText(label);
  return /^school or university\b/.test(normalizedLabel) ? "School or university" : /^degree\b/.test(normalizedLabel) ? "Degree" : /^field of study\b/.test(normalizedLabel) ? "Field of study" : /^overall result\b/.test(normalizedLabel) || /\bgpa\b/.test(normalizedLabel) ? "Overall result (GPA)" : /^start date\b/.test(normalizedLabel) ? "Start date (mm/dd/yyyy)" : /^end date\b/.test(normalizedLabel) ? "End date, actual or expected (mm/dd/yyyy)" : null;
}
function getCanonicalFieldLabel(kind, label) {
  return kind === "employment" ? getEmploymentFieldLabel(label) : getEducationFieldLabel(label);
}
function getChildLabelIndex(kind, label) {
  return getCompositeConfig(kind).children.findIndex(child => child.label === label);
}
export function getWalmartCompositeKindFromText(text) {
  const normalizedText = normalizeLowerText(text);
  return normalizedText ? /\b(add|edit)\s+(work experience|employment)\b/.test(normalizedText) || /company name/.test(normalizedText) && /role title/.test(normalizedText) ? "employment" : /\b(add|edit)\s+education\b/.test(normalizedText) || /school or university/.test(normalizedText) && /degree/.test(normalizedText) ? "education" : /\b(add|edit)\s+languages?\b/.test(normalizedText) || /reading proficiency/.test(normalizedText) && /speaking proficiency/.test(normalizedText) ? "language" : null : null;
}
export function isFillableWalmartCompositeKind(kind) {
  return kind === "employment" || kind === "education";
}
export function buildWalmartCompositeTemplateRule(kind) {
  const config = getCompositeConfig(kind);
  const children = config.children.map(buildTemplateChildRule);
  return {
    label: config.label,
    required: true,
    type: config.type,
    $input: createDetachedElement("section"),
    children,
    options: getChildrenOptions(children)
  };
}
function buildCertificatesTemplateRule() {
  return {
    label: CERTIFICATES_SECTION_LABEL,
    required: false,
    type: FIELD_TYPE.SECTION,
    $input: createDetachedElement("section"),
    children: [],
    options: []
  };
}
export function isInWalmartCompositeDialog(element) {
  const dialog = element.closest?.(WALMART_DIALOG_SELECTOR);
  return !!dialog && getWalmartCompositeKindFromText(getElementText(dialog)) !== null;
}
export function getVisibleWalmartCompositeDialog(kind?) {
  if (typeof document === "undefined") return null;
  const visibleDialogs = Array.from(document.querySelectorAll(WALMART_DIALOG_SELECTOR)).filter(isVisible);
  return visibleDialogs.find(dialog => {
    const dialogKind = getWalmartCompositeKindFromText(getElementText(dialog));
    return kind ? dialogKind === kind : dialogKind !== null;
  }) ?? null;
}
function findAddButton(kind) {
  if (typeof document === "undefined") return null;
  const {
    addPattern
  } = getCompositeConfig(kind);
  return Array.from(document.querySelectorAll(BUTTON_SELECTOR)).find(button => !(!isVisible(button) || isDisabled(button) || isInsideTailoritPlugin(button) || isInWalmartCompositeDialog(button)) && addPattern.test(getElementText(button))) ?? null;
}
function isEditButton(button) {
  const buttonText = normalizeWhitespace(getElementText(button) || button.value || button.getAttribute("aria-label"));
  return EDIT_BUTTON_PATTERN.test(buttonText);
}
function getRecordContainer(editButton) {
  let ancestor = editButton.parentElement;
  let container = editButton.parentElement ?? editButton;
  let depth = 0;
  while (ancestor && depth < 8 && ancestor.tagName !== "MAIN" && ancestor.tagName !== "FORM" && ancestor.getAttribute("role") !== "main") {
    const ancestorText = getNormalizedContainerText(ancestor);
    if (ancestorText) container = ancestor;
    if (ancestorText && (ancestorText.includes("employment history") || ancestorText.includes("add work experience") || ancestorText.includes("education add education") || ancestorText.includes("languages add language"))) break;
    ancestor = ancestor.parentElement;
    depth += 1;
  }
  return container;
}
function getKindFromSectionText(text) {
  const employmentPattern = SECTION_KIND_PATTERNS.employment;
  const educationPattern = SECTION_KIND_PATTERNS.education;
  return LANGUAGE_PATTERN.test(text) ? null : employmentPattern.test(text) && !educationPattern.test(text) ? "employment" : educationPattern.test(text) && !employmentPattern.test(text) ? "education" : null;
}
function getPrecedingSectionKind(target) {
  if (typeof document === "undefined" || !document.body?.contains(target) || typeof document.createTreeWalker !== "function") return null;
  const treeWalker = document.createTreeWalker(document.body, typeof NodeFilter === "undefined" ? 1 : NodeFilter.SHOW_ELEMENT);
  let node = treeWalker.nextNode();
  let currentKind = null;
  while (node) {
    if (node === target || node.contains(target)) return currentKind;
    if (isVisible(node)) {
      const nodeText = normalizeComparableText(node.textContent);
      const isHeadingLike = nodeText.length > 0 && nodeText.length <= 80;
      if (isHeadingLike) if (/\bemployment history\b/.test(nodeText) || nodeText === "work") currentKind = "employment";else if (nodeText === "education") currentKind = "education";else if (/^languages?$/.test(nodeText)) currentKind = null;
    }
    node = treeWalker.nextNode();
  }
  return null;
}
function getEditButtons(kind) {
  if (typeof document === "undefined") return [];
  const editButtons = Array.from(document.querySelectorAll(BUTTON_SELECTOR)).filter(button => isVisible(button) && !isDisabled(button) && !isInsideTailoritPlugin(button) && !isInWalmartCompositeDialog(button) && isEditButton(button));
  return editButtons.filter(editButton => {
    const container = getRecordContainer(editButton);
    const containerText = getNormalizedContainerText(container);
    const sectionKind = getPrecedingSectionKind(editButton) || getKindFromSectionText(containerText);
    if (sectionKind) return sectionKind === kind;
    const sectionPattern = SECTION_KIND_PATTERNS[kind];
    const excludePattern = OTHER_SECTION_PATTERNS[kind];
    return sectionPattern.test(containerText) && !excludePattern.test(containerText);
  });
}
function containerMatchesRecord(kind, containerText, record) {
  const recordKey = getWalmartCompositeRecordKey(kind, record);
  return !!recordKey && getRecordKeyVariants(kind, record).every(variants => variants.some(variant => containerText.includes(variant)));
}
function findRecordEditButton(kind, record, recordIndex) {
  const editButtons = getEditButtons(kind);
  const matchedButton = editButtons.find(editButton => containerMatchesRecord(kind, getNormalizedContainerText(getRecordContainer(editButton)), record));
  return matchedButton ?? editButtons[recordIndex] ?? null;
}
export function getWalmartCompositeTemplateRules(root?) {
  const searchRoot = root ?? (typeof document !== "undefined" ? document : null);
  if (!searchRoot) return [];
  const templateRules = [];
  for (const kind of ["employment", "education"]) {
    const hasAddButton = typeof document !== "undefined" && searchRoot === document ? !!findAddButton(kind) : Array.from(searchRoot.querySelectorAll(BUTTON_SELECTOR)).some(button => isVisible(button) && !isDisabled(button) && getCompositeConfig(kind).addPattern.test(getElementText(button)));
    const hasOpenDialog = !!getVisibleWalmartCompositeDialog(kind);
    if (hasAddButton || hasOpenDialog) templateRules.push(buildWalmartCompositeTemplateRule(kind));
  }
  const hasCertificatesButton = Array.from(searchRoot.querySelectorAll(BUTTON_SELECTOR)).some(button => isVisible(button) && !isDisabled(button) && ADD_CERTIFICATES_PATTERN.test(getElementText(button)));
  if (hasCertificatesButton) templateRules.push(buildCertificatesTemplateRule());
  return templateRules;
}
function clickElement(element) {
  element.scrollIntoView?.({
    block: "center",
    inline: "nearest"
  });
  element.focus?.();
  if (typeof MouseEvent === "undefined" || typeof window === "undefined") {
    element.click?.();
    return;
  }
  const rect = element.getBoundingClientRect?.();
  const eventInit = {
    bubbles: true,
    cancelable: true,
    composed: true,
    view: window,
    clientX: rect ? rect.left + rect.width / 2 : 0,
    clientY: rect ? rect.top + rect.height / 2 : 0
  };
  element.dispatchEvent(new MouseEvent("pointerdown", eventInit));
  element.dispatchEvent(new MouseEvent("mousedown", eventInit));
  element.dispatchEvent(new MouseEvent("pointerup", eventInit));
  element.dispatchEvent(new MouseEvent("mouseup", eventInit));
  element.click?.();
}
async function closeVisibleCompositeDialog() {
  const dialog = getVisibleWalmartCompositeDialog();
  if (!dialog) return;
  const closeButton = Array.from(dialog.querySelectorAll(BUTTON_SELECTOR)).find(button => {
    const buttonText = getElementText(button);
    const ariaLabel = normalizeWhitespace(button.getAttribute("aria-label"));
    return /^close$/i.test(buttonText) || /^close$/i.test(ariaLabel);
  });
  if (closeButton) {
    clickElement(closeButton);
    await waitForCondition(() => !dialog.isConnected || !isVisible(dialog), {
      timeout: 1500,
      interval: 100,
      observeTarget: document.body
    });
    await delay(100);
  }
}
export async function openWalmartCompositeDialog(kind, record, recordIndex = 0) {
  const existingDialog = getVisibleWalmartCompositeDialog(kind);
  if (existingDialog) return existingDialog;
  const otherDialog = getVisibleWalmartCompositeDialog();
  if (otherDialog) await closeVisibleCompositeDialog();
  const editButton = record ? findRecordEditButton(kind, record, recordIndex) : null;
  const triggerButton = editButton ?? findAddButton(kind);
  return triggerButton ? (clickElement(triggerButton), await waitForCondition(() => !!getVisibleWalmartCompositeDialog(kind), {
    timeout: 3000,
    interval: 100,
    observeTarget: document.body
  }), await delay(200), getVisibleWalmartCompositeDialog(kind)) : null;
}
export function getWalmartCompositeDialogRule(kind, dialog = getVisibleWalmartCompositeDialog(kind)) {
  if (!dialog) return null;
  const seenLabels = new Set();
  const childRules = extractRulesFromRoot(dialog).map(rule => {
    const canonicalLabel = getCanonicalFieldLabel(kind, rule.label);
    return canonicalLabel ? {
      ...rule,
      label: canonicalLabel
    } : null;
  }).filter(childRule => !(!childRule || seenLabels.has(childRule.label)) && (seenLabels.add(childRule.label), true)).sort((leftRule, rightRule) => getChildLabelIndex(kind, leftRule.label) - getChildLabelIndex(kind, rightRule.label));
  if (childRules.length === 0) return null;
  const config = getCompositeConfig(kind);
  return {
    label: config.label,
    required: true,
    type: config.type,
    $input: dialog,
    children: childRules,
    options: getChildrenOptions(childRules)
  };
}
export async function saveWalmartCompositeDialog(dialog) {
  const continueButton = Array.from(dialog.querySelectorAll(BUTTON_SELECTOR)).find(button => {
    const buttonText = normalizeLowerText(getElementText(button));
    return isVisible(button) && !isDisabled(button) && (buttonText === "continue" || /\bcontinue\b/.test(buttonText));
  });
  return !!continueButton && (clickElement(continueButton), await waitForCondition(() => !dialog.isConnected || !isVisible(dialog), {
    timeout: 3000,
    interval: 100,
    observeTarget: document.body
  }));
}
export function normalizeWalmartEmploymentRecord(record) {
  const normalizedRecord = {
    ...record
  };
  const startDate = findStartDateValue(record);
  const endDate = findEndDateValue(record);
  const currentlyWorkingValue = Object.entries(record).find(([key]) => /current|present|currently work/i.test(key))?.[1];
  if (hasValue(startDate)) normalizedRecord["Start date (mm/yyyy)"] = normalizeMonthYear(startDate);
  if (hasValue(endDate)) normalizedRecord["End date (mm/yyyy)"] = normalizeMonthYear(endDate);
  if (currentlyWorkingValue === true || String(currentlyWorkingValue ?? "").toLowerCase() === "true" || String(currentlyWorkingValue ?? "").toLowerCase() === "yes") normalizedRecord["I currently work here"] = "Yes";
  return normalizedRecord;
}
export function normalizeWalmartEducationRecord(record) {
  const normalizedRecord = {
    ...record
  };
  const gpa = findGpaValue(record);
  const startDate = findStartDateValue(record);
  const endDate = findEndDateValue(record);
  if (hasValue(gpa)) {
    const normalizedGpa = normalizeGpaValue(gpa);
    normalizedRecord.GPA = normalizedGpa;
    normalizedRecord["Overall result (GPA)"] = normalizedGpa;
  }
  if (hasValue(startDate)) normalizedRecord["Start date (mm/dd/yyyy)"] = normalizeFullDate(startDate, "first");
  if (hasValue(endDate)) normalizedRecord["End date, actual or expected (mm/dd/yyyy)"] = normalizeFullDate(endDate, "last");
  if (hasValue(normalizedRecord.Degree)) {
    const mappedDegree = mapDegreeToWalmartOption(normalizedRecord.Degree);
    if (isWalmartDegreeOption(mappedDegree)) normalizedRecord.Degree = mappedDegree;else {
      const fallbackCredential = findCredentialValue(record);
      normalizedRecord.Degree = hasValue(fallbackCredential) ? mapDegreeToWalmartOption(fallbackCredential) : mappedDegree;
    }
    return normalizedRecord;
  }
  const credential = findCredentialValue(record);
  if (hasValue(credential)) normalizedRecord.Degree = mapDegreeToWalmartOption(credential);
  return normalizedRecord;
}
