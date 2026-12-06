var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "WALMART_COMPOSITE_DIALOG_SELECTOR",
    () => WALMART_COMPOSITE_DIALOG_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "getWalmartCompositeRecordKey",
    () => getWalmartCompositeRecordKey
  ),
  parcelHelpers.export(
    exports,
    "dedupeWalmartCompositeRecords",
    () => dedupeWalmartCompositeRecords
  ),
  parcelHelpers.export(
    exports,
    "getWalmartAdditionalFormSnapshotData",
    () => getWalmartAdditionalFormSnapshotData
  ),
  parcelHelpers.export(
    exports,
    "getWalmartCompositeKindFromText",
    () => getWalmartCompositeKindFromText
  ),
  parcelHelpers.export(
    exports,
    "isFillableWalmartCompositeKind",
    () => isFillableWalmartCompositeKind
  ),
  parcelHelpers.export(
    exports,
    "buildWalmartCompositeTemplateRule",
    () => buildWalmartCompositeTemplateRule
  ),
  parcelHelpers.export(exports, "isInWalmartCompositeDialog", () => isInWalmartCompositeDialog),
  parcelHelpers.export(
    exports,
    "getVisibleWalmartCompositeDialog",
    () => getVisibleWalmartCompositeDialog
  ),
  parcelHelpers.export(
    exports,
    "getWalmartCompositeTemplateRules",
    () => getWalmartCompositeTemplateRules
  ),
  parcelHelpers.export(exports, "openWalmartCompositeDialog", () => openWalmartCompositeDialog),
  parcelHelpers.export(
    exports,
    "getWalmartCompositeDialogRule",
    () => getWalmartCompositeDialogRule
  ),
  parcelHelpers.export(exports, "saveWalmartCompositeDialog", () => saveWalmartCompositeDialog),
  parcelHelpers.export(
    exports,
    "normalizeWalmartEmploymentRecord",
    () => normalizeWalmartEmploymentRecord
  ),
  parcelHelpers.export(
    exports,
    "normalizeWalmartEducationRecord",
    () => normalizeWalmartEducationRecord
  );
var _observer = require("~contents/methods/observer"),
  _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _rules = require("./rules");
let WALMART_COMPOSITE_DIALOG_SELECTOR = 'dialog[aria-modal="true"], [role="dialog"][aria-modal="true"], [role="dialog"], [class*="mvk-popup-dialog" i], [class*="mvk-modal" i]',
  BUTTON_SELECTOR = 'button, [role="button"], input[type="button"], input[type="submit"]',
  SECTION_KIND_PATTERNS = { employment: /\b(employment history|work)\b/i, education: /\beducation\b/i },
  OTHER_SECTION_PATTERNS = {
    employment: /\b(education|languages?|website)\b/i,
    education: /\b(employment history|work|languages?|website)\b/i
  },
  EDIT_BUTTON_PATTERN = /^edit\b/i,
  COMPOSITE_SECTION_CONFIGS = {
    employment: {
      label: "Work",
      type: _enums.FIELD_TYPE.EMPLOYMENT,
      addPattern: /add work experience/i,
      children: [
        { label: "Company name", type: _enums.FIELD_TYPE.TEXT, required: true },
        { label: "Location", type: _enums.FIELD_TYPE.TEXT, required: false },
        { label: "Role title", type: _enums.FIELD_TYPE.TEXT, required: true },
        { label: "Role description", type: _enums.FIELD_TYPE.TEXT, required: false },
        { label: "Start date (mm/yyyy)", type: _enums.FIELD_TYPE.TEXT, required: true },
        {
          label: "I currently work here",
          type: _enums.FIELD_TYPE.CHECKBOX,
          required: false
        },
        { label: "End date (mm/yyyy)", type: _enums.FIELD_TYPE.TEXT, required: true }
      ]
    },
    education: {
      label: "Education",
      type: _enums.FIELD_TYPE.EDUCATION,
      addPattern: /add education/i,
      children: [
        { label: "School or university", type: _enums.FIELD_TYPE.TEXT, required: true },
        { label: "Degree", type: _enums.FIELD_TYPE.SELECT, required: true },
        { label: "Field of study", type: _enums.FIELD_TYPE.SELECT, required: true },
        {
          label: "Overall result (GPA)",
          type: _enums.FIELD_TYPE.TEXT,
          required: false
        },
        {
          label: "Start date (mm/dd/yyyy)",
          type: _enums.FIELD_TYPE.TEXT,
          required: false
        },
        {
          label: "End date, actual or expected (mm/dd/yyyy)",
          type: _enums.FIELD_TYPE.TEXT,
          required: false
        }
      ]
    }
  },
  CERTIFICATES_SECTION_LABEL = "Certificates and licenses",
  ADD_CERTIFICATES_PATTERN = /add certificates and licenses/i,
  WALMART_DEGREE_OPTIONS = [
    "Associate Degree", "Bachelor's Degree", "Doctorate or Professional Degree", "GED",
    "High School Diploma", "Juris Doctor (J.D.)", "Master's Degree", "Other",
    "Trade or Technical Certificate"
  ],
  MONTH_NUMBER_BY_NAME = {
    jan: 1,
    january: 1,
    feb: 2,
    february: 2,
    mar: 3,
    march: 3,
    apr: 4,
    april: 4,
    may: 5,
    jun: 6,
    june: 6,
    jul: 7,
    july: 7,
    aug: 8,
    august: 8,
    sep: 9,
    sept: 9,
    september: 9,
    oct: 10,
    october: 10,
    nov: 11,
    november: 11,
    dec: 12,
    december: 12
  },
  SHORT_MONTH_NAMES = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  FULL_MONTH_NAMES = [
    "", "January", "February", "March", "April", "May", "June", "July", "August", "September",
    "October", "November", "December"
  ];
function normalizeWhitespace(text) {
  return (text ?? "").replace(/\s+/g, " ").trim()
}
function normalizeLowerText(text) {
  return normalizeWhitespace(text).toLowerCase()
}
function normalizeComparableText(text) {
  return normalizeLowerText(text)
    .replace(/[\u2019\u2018`]/g, "'")
    .replace(/&/g, " and ")
    .replace(
      /[^a-z0-9]+/g,
      " "
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function normalizeOptionText(value) {
  return normalizeLowerText(String(value ?? ""))
    .replace(/[\u2019\u2018`]/g, "'")
    .replace(
      /[^a-z0-9]+/g,
      " "
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function hasValue(value) {
  return null != value && "" !== normalizeWhitespace(Array.isArray(value) ? value[0] : String(value))
}
function findValueByKeyPatterns(record, patterns) {
  return Object.entries(record).find(([key, value]) => {
    let normalizedKey = normalizeLowerText(key);
    return hasValue(value) && patterns.some(pattern => pattern.test(normalizedKey))
  })?.[1]
}
function mapDegreeToWalmartOption(degreeValue) {
  let degreeText = normalizeWhitespace(Array.isArray(degreeValue) ? degreeValue[0] : String(degreeValue)),
    normalizedDegree = normalizeLowerText(degreeText).replace(/[\u2019\u2018`]/g, "'");
  return /\b(juris doctor|j\.?d\.?)\b/.test(normalizedDegree)
    ? "Juris Doctor (J.D.)"
    : /\b(doctorate|doctoral|doctor|phd|ph\.?d\.?|m\.?d\.?)\b/.test(normalizedDegree)
      ? "Doctorate or Professional Degree"
      : /\b(master|m\.?s\.?|mse|mba|m\.?eng)\b/.test(normalizedDegree)
        ? "Master's Degree"
        : /\b(bachelor|b\.?s\.?|b\.?a\.?)\b/.test(normalizedDegree)
          ? "Bachelor's Degree"
          : /\b(associate|a\.?s\.?|a\.?a\.?)\b/.test(normalizedDegree)
            ? "Associate Degree"
            : /\bged\b/.test(normalizedDegree)
              ? "GED"
              : /\bhigh school\b/.test(normalizedDegree)
                ? "High School Diploma"
                : /\b(trade|technical|certificate|certification)\b/.test(normalizedDegree)
                  ? "Trade or Technical Certificate"
                  : degreeText
}
function isWalmartDegreeOption(degree) {
  let normalizedDegree = normalizeOptionText(degree);
  return !!normalizedDegree
    && WALMART_DEGREE_OPTIONS.some(option => {
      let normalizedOption = normalizeOptionText(option),
        allowPartialMatch = normalizedDegree.length >= 8 && normalizedOption.length >= 8;
      return normalizedOption === normalizedDegree
        || allowPartialMatch && (normalizedOption.includes(normalizedDegree) || normalizedDegree.includes(normalizedOption))
    })
}
function findCredentialValue(record) {
  return findValueByKeyPatterns(
    record,
    [/^accreditation$/, /^credential$/, /^qualification$/, /^education level$/]
  )
}
function normalizeGpaValue(value) {
  let text = normalizeWhitespace(Array.isArray(value) ? value[0] : String(value)),
    gpaPart = text.split("/")[0]?.trim() ?? text,
    numberMatch = gpaPart.match(/\d+(?:\.\d+)?/);
  return numberMatch?.[0] ?? gpaPart
}
function findGpaValue(record) {
  return findValueByKeyPatterns(
    record,
    [/^gpa$/, /^overall result$/, /^overall result gpa$/, /^grade point average$/]
  )
}
function findStartDateValue(record) {
  return findValueByKeyPatterns(record, [/^start$/, /^start date\b/, /^start month\b/, /^from\b/])
}
function findEndDateValue(record) {
  return findValueByKeyPatterns(
    record,
    [/^end$/, /^end date\b/, /^end month\b/, /^graduation date\b/, /^to\b/]
  )
}
function getDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate()
}
function padTwoDigits(value) {
  return String(value).padStart(2, "0")
}
function formatFullDate(year, month, day) {
  return`${padTwoDigits(month)}/${padTwoDigits(day)}/${year}`
}
function formatMonthYear(year, month) {
  return`${padTwoDigits(month)}/${year}`
}
function normalizeFullDate(value, dayBoundary) {
  let text = normalizeWhitespace(Array.isArray(value) ? value[0] : String(value));
  if (!text) return "";
  let cleanedText = text.replace(/,/g, " ").replace(/\s+/g, " ").trim(),
    isoMatch = cleanedText.match(/^(\d{4})[/-](\d{1,2})(?:[/-](\d{1,2}))?$/);
  if (isoMatch) {
    let isoYear = Number(isoMatch[1]),
      isoMonth = Number(isoMatch[2]),
      isoDay = isoMatch[3] ? Number(isoMatch[3]) : "first" === dayBoundary ? 1 : getDaysInMonth(isoYear, isoMonth);
    return formatFullDate(isoYear, isoMonth, isoDay)
  }
  let numericMatch = cleanedText.match(/^(\d{1,2})[/-](\d{1,2}|\d{4})(?:[/-](\d{4}))?$/);
  if (numericMatch) {
    let numericMonth = Number(numericMatch[1]),
      hasDay = !!numericMatch[3],
      numericYear = Number(hasDay ? numericMatch[3] : numericMatch[2]),
      numericDay = hasDay ? Number(numericMatch[2]) : "first" === dayBoundary ? 1 : getDaysInMonth(numericYear, numericMonth);
    return formatFullDate(numericYear, numericMonth, numericDay)
  }
  let monthNameMatch = cleanedText.match(/^([a-z]+)\s+(?:(\d{1,2})\s+)?(\d{4})$/i);
  if (monthNameMatch) {
    let namedMonth = MONTH_NUMBER_BY_NAME[monthNameMatch[1].toLowerCase()],
      namedYear = Number(monthNameMatch[3]);
    if (namedMonth) {
      let namedDay = monthNameMatch[2] ? Number(monthNameMatch[2]) : "first" === dayBoundary ? 1 : getDaysInMonth(namedYear, namedMonth);
      return formatFullDate(namedYear, namedMonth, namedDay)
    }
  }
  return text
}
function normalizeMonthYear(value) {
  let fullDate = normalizeFullDate(value, "first"),
    fullDateMatch = fullDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (fullDateMatch) return formatMonthYear(Number(fullDateMatch[3]), Number(fullDateMatch[1]));
  let monthYearMatch = fullDate.match(/^(\d{1,2})\/(\d{4})$/);
  return monthYearMatch ? formatMonthYear(Number(monthYearMatch[2]), Number(monthYearMatch[1])) : fullDate
}
function getRecordKeyText(record, fieldLabel) {
  let value = record[fieldLabel]
    ?? findValueByKeyPatterns(
      record,
      "Company name" === fieldLabel
        ? [/^company\b/, /^employer\b/, /^organization\b/]
        : "Role title" === fieldLabel
          ? [/^role title\b/, /^title\b/, /^job title\b/, /^position\b/]
          : "School or university" === fieldLabel
            ? [/^school\b/, /^school name\b/, /^university\b/, /^institution\b/]
            : "Field of study" === fieldLabel ? [/^field of study\b/, /^major\b/, /^discipline\b/, /^area of study\b/] : []
    );
  return normalizeComparableText(Array.isArray(value) ? value[0] : String(value ?? ""))
}
function getRecordDateText(kind, record, fieldLabel) {
  let value = record[fieldLabel];
  return hasValue(value)
    ? "employment" === kind
      ? normalizeMonthYear(value)
      : normalizeFullDate(value, /^end date/i.test(fieldLabel) ? "last" : "first")
    : ""
}
function getWalmartCompositeRecordKey(kind, record) {
  let normalizedRecord = "employment" === kind ? normalizeWalmartEmploymentRecord(record) : normalizeWalmartEducationRecord(record);
  if ("employment" === kind) {
    let companyName = getRecordKeyText(normalizedRecord, "Company name"),
      roleTitle = getRecordKeyText(normalizedRecord, "Role title"),
      employmentStartDate = getRecordDateText(kind, normalizedRecord, "Start date (mm/yyyy)"),
      employmentEndDate = getRecordDateText(kind, normalizedRecord, "End date (mm/yyyy)");
    return [companyName, roleTitle, employmentStartDate, employmentEndDate].filter(Boolean).join("|")
  }
  let school = getRecordKeyText(normalizedRecord, "School or university"),
    degree = getRecordKeyText(normalizedRecord, "Degree"),
    fieldOfStudy = getRecordKeyText(normalizedRecord, "Field of study"),
    educationStartDate = getRecordDateText(kind, normalizedRecord, "Start date (mm/dd/yyyy)"),
    educationEndDate = getRecordDateText(kind, normalizedRecord, "End date, actual or expected (mm/dd/yyyy)");
  return [school, degree, fieldOfStudy, educationStartDate, educationEndDate].filter(Boolean).join("|")
}
function getDateTextVariants(dateText) {
  let variants = new Set,
    fullDateMatch = dateText.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/),
    monthYearMatch = dateText.match(/^(\d{1,2})\/(\d{4})$/);
  if (fullDateMatch) {
    let dateMonth = Number(fullDateMatch[1]),
      dateDay = Number(fullDateMatch[2]),
      dateYear = Number(fullDateMatch[3]),
      dateShortMonth = SHORT_MONTH_NAMES[dateMonth],
      dateFullMonth = FULL_MONTH_NAMES[dateMonth];
    variants.add(`${padTwoDigits(dateMonth)} ${padTwoDigits(dateDay)} ${dateYear}`),
      variants.add(`${dateMonth} ${dateDay} ${dateYear}`),
      variants.add(`${padTwoDigits(dateMonth)} ${dateYear}`),
      variants.add(`${dateMonth} ${dateYear}`),
      dateShortMonth && variants.add(`${dateShortMonth} ${dateDay} ${dateYear}`),
      dateFullMonth && variants.add(`${dateFullMonth} ${dateDay} ${dateYear}`),
      dateShortMonth && variants.add(`${dateShortMonth} ${dateYear}`),
      dateFullMonth && variants.add(`${dateFullMonth} ${dateYear}`)
  } else if (monthYearMatch) {
    let month = Number(monthYearMatch[1]),
      year = Number(monthYearMatch[2]),
      shortMonth = SHORT_MONTH_NAMES[month],
      fullMonth = FULL_MONTH_NAMES[month];
    variants.add(`${padTwoDigits(month)} ${year}`),
      variants.add(`${month} ${year}`),
      shortMonth && variants.add(`${shortMonth} ${year}`),
      fullMonth && variants.add(`${fullMonth} ${year}`)
  } else dateText && variants.add(dateText);
  return Array.from(variants).map(normalizeComparableText).filter(Boolean)
}
function getRecordKeyVariants(kind, record) {
  let keyParts = getWalmartCompositeRecordKey(kind, record).split("|").filter(Boolean);
  return keyParts.map(keyPart => /^\d{1,2}\/(?:\d{1,2}\/)?\d{4}$/.test(keyPart) ? getDateTextVariants(keyPart) : [normalizeComparableText(keyPart)])
}
function dedupeWalmartCompositeRecords(kind, records) {
  let seenKeys = new Set, dedupedRecords = [];
  for (let record of records) {
    let normalizedRecord = "employment" === kind ? normalizeWalmartEmploymentRecord(record) : normalizeWalmartEducationRecord(record),
      recordKey = getWalmartCompositeRecordKey(kind, normalizedRecord);
    recordKey && seenKeys.has(recordKey) || (recordKey && seenKeys.add(recordKey),
      dedupedRecords.push(normalizedRecord))
  }
  return dedupedRecords
}
function getAnswerRecords(kind, answer) {
  let records = "employment" === kind ? answer?.workExperience : answer?.education;
  return Array.isArray(records) ? dedupeWalmartCompositeRecords(kind, records) : []
}
function getRecordSummary(container) {
  let summaryText = normalizeWhitespace(getTextWithoutActionButtons(container));
  return summaryText || getElementText(container)
}
function getPageRecordSnapshots(kind, records) {
  let editButtons = getEditButtons(kind);
  if (0 === editButtons.length) return [];
  let usedIndexes = new Set;
  return editButtons.map(editButton => {
      let container = getRecordContainer(editButton),
        containerText = getNormalizedContainerText(container),
        matchIndex = records.findIndex((record, index) => !usedIndexes.has(index) && containerMatchesRecord(kind, containerText, record));
      if (matchIndex >= 0) return usedIndexes.add(matchIndex), records[matchIndex];
      let summary = getRecordSummary(container);
      return summary ? { Summary: summary } : null
    })
    .filter(snapshot => !!snapshot)
}
function getSnapshotRecords(kind, answer) {
  let answerRecords = getAnswerRecords(kind, answer),
    pageRecords = getPageRecordSnapshots(kind, answerRecords);
  return pageRecords.length > 0 ? pageRecords : answerRecords
}
function getWalmartAdditionalFormSnapshotData(answer) {
  let employmentRecords = getSnapshotRecords("employment", answer),
    educationRecords = getSnapshotRecords("education", answer),
    snapshotData = {};
  return employmentRecords.length > 0 && (snapshotData.employment = employmentRecords),
    educationRecords.length > 0 && (snapshotData.education = educationRecords),
    snapshotData
}
function getElementText(element) {
  if (!element) return "";
  let inputElement = element;
  return normalizeWhitespace(inputElement.innerText
    || element.textContent
    || inputElement.value
    || element.getAttribute?.("aria-label")
    || element.getAttribute?.("title"))
}
function getTextWithoutActionButtons(node) {
  let element = node;
  if (element.tagName) {
    let ownText = normalizeWhitespace(element.textContent || element.value || element.getAttribute?.("aria-label"));
    if (BUTTON_SELECTOR.split(",").some(selector => element.matches?.(selector.trim()))
      && (EDIT_BUTTON_PATTERN.test(ownText)
        || getCompositeConfig("employment").addPattern.test(ownText)
        || getCompositeConfig("education").addPattern.test(ownText)))
      return "";
    let childNodes = Array.from(element.childNodes ?? []);
    if (childNodes.length > 0) return childNodes.map(getTextWithoutActionButtons).join(" ") || ownText
  }
  return normalizeWhitespace(node.textContent)
}
function getNormalizedContainerText(container) {
  return container ? normalizeComparableText(getTextWithoutActionButtons(container)) : ""
}
function isVisible(element) {
  if (!element) return false;
  let htmlElement = element;
  if (htmlElement.hidden || element.getAttribute?.("aria-hidden") === "true") return false;
  if ("undefined" != typeof window && "function" == typeof window.getComputedStyle) {
    let style = window.getComputedStyle(element);
    if ("none" === style.display || "hidden" === style.visibility) return false
  }
  let rect = htmlElement.getBoundingClientRect?.();
  return !rect || 0 !== rect.width || 0 !== rect.height
}
function isDisabled(element) {
  return "undefined" != typeof HTMLButtonElement && element instanceof HTMLButtonElement && element.disabled
    || "undefined" != typeof HTMLInputElement && element instanceof HTMLInputElement && element.disabled
    || "true" === element.getAttribute("aria-disabled")
}
function isInsideTailoritPlugin(element) {
  return !!element.closest?.("#tailorit-helper-id, #tailorit-helper-plugin, [id='tailorit-helper-id'], [id='tailorit-helper-plugin']")
}
function createDetachedElement(tagName) {
  return "undefined" != typeof document && document.createElement ? document.createElement(tagName) : {}
}
function buildTemplateChildRule(childConfig) {
  let labelElement = createDetachedElement("label");
  if (childConfig.type === _enums.FIELD_TYPE.SELECT)
    return {
      label: childConfig.label,
      required: childConfig.required,
      type: _enums.FIELD_TYPE.SELECT,
      options: [],
      $label: labelElement,
      $input: createDetachedElement("button")
    };
  if (childConfig.type === _enums.FIELD_TYPE.CHECKBOX) {
    let checkboxInput = createDetachedElement("input");
    return {
      label: childConfig.label,
      required: childConfig.required,
      type: _enums.FIELD_TYPE.CHECKBOX,
      options: [childConfig.label],
      $label: labelElement,
      $input: checkboxInput,
      $checkboxs: [checkboxInput]
    }
  }
  return {
    label: childConfig.label,
    required: childConfig.required,
    type: _enums.FIELD_TYPE.TEXT,
    $label: labelElement,
    $input: createDetachedElement("input")
  }
}
function getCompositeConfig(kind) {
  return COMPOSITE_SECTION_CONFIGS[kind]
}
function getChildrenOptions(children) {
  return children.map(child => ({
    label: child.label,
    type: child.type,
    options: "options" in child ? child.options : undefined
  }))
}
function getEmploymentFieldLabel(label) {
  let normalizedLabel = normalizeLowerText(label);
  return /^company name\b/.test(normalizedLabel)
    ? "Company name"
    : /^location\b/.test(normalizedLabel)
      ? "Location"
      : /^role title\b/.test(normalizedLabel)
        ? "Role title"
        : /^role description\b/.test(normalizedLabel)
          ? "Role description"
          : /^start date\b/.test(normalizedLabel)
            ? "Start date (mm/yyyy)"
            : /currently work here/.test(normalizedLabel)
              ? "I currently work here"
              : /^end date\b/.test(normalizedLabel) ? "End date (mm/yyyy)" : null
}
function getEducationFieldLabel(label) {
  let normalizedLabel = normalizeLowerText(label);
  return /^school or university\b/.test(normalizedLabel)
    ? "School or university"
    : /^degree\b/.test(normalizedLabel)
      ? "Degree"
      : /^field of study\b/.test(normalizedLabel)
        ? "Field of study"
        : /^overall result\b/.test(normalizedLabel) || /\bgpa\b/.test(normalizedLabel)
          ? "Overall result (GPA)"
          : /^start date\b/.test(normalizedLabel)
            ? "Start date (mm/dd/yyyy)"
            : /^end date\b/.test(normalizedLabel) ? "End date, actual or expected (mm/dd/yyyy)" : null
}
function getCanonicalFieldLabel(kind, label) {
  return "employment" === kind ? getEmploymentFieldLabel(label) : getEducationFieldLabel(label)
}
function getChildLabelIndex(kind, label) {
  return getCompositeConfig(kind).children.findIndex(child => child.label === label)
}
function getWalmartCompositeKindFromText(text) {
  let normalizedText = normalizeLowerText(text);
  return normalizedText
    ? /\b(add|edit)\s+(work experience|employment)\b/.test(normalizedText)
      || /company name/.test(normalizedText) && /role title/.test(normalizedText)
      ? "employment"
      : /\b(add|edit)\s+education\b/.test(normalizedText)
        || /school or university/.test(normalizedText) && /degree/.test(normalizedText)
        ? "education"
        : /\b(add|edit)\s+languages?\b/.test(normalizedText)
          || /reading proficiency/.test(normalizedText) && /speaking proficiency/.test(normalizedText)
          ? "language"
          : null
    : null
}
function isFillableWalmartCompositeKind(kind) {
  return "employment" === kind || "education" === kind
}
function buildWalmartCompositeTemplateRule(kind) {
  let config = getCompositeConfig(kind),
    children = config.children.map(buildTemplateChildRule);
  return {
    label: config.label,
    required: true,
    type: config.type,
    $input: createDetachedElement("section"),
    children: children,
    options: getChildrenOptions(children)
  }
}
function buildCertificatesTemplateRule() {
  return {
    label: CERTIFICATES_SECTION_LABEL,
    required: false,
    type: _enums.FIELD_TYPE.SECTION,
    $input: createDetachedElement("section"),
    children: [],
    options: []
  }
}
function isInWalmartCompositeDialog(element) {
  let dialog = element.closest?.(WALMART_COMPOSITE_DIALOG_SELECTOR);
  return !!dialog && null !== getWalmartCompositeKindFromText(getElementText(dialog))
}
function getVisibleWalmartCompositeDialog(kind) {
  if ("undefined" == typeof document) return null;
  let visibleDialogs = Array.from(document.querySelectorAll(WALMART_COMPOSITE_DIALOG_SELECTOR)).filter(isVisible);
  return visibleDialogs.find(dialog => {
      let dialogKind = getWalmartCompositeKindFromText(getElementText(dialog));
      return kind ? dialogKind === kind : null !== dialogKind
    })
    ?? null
}
function findAddButton(kind) {
  if ("undefined" == typeof document) return null;
  let{ addPattern: addPattern } = getCompositeConfig(kind);
  return Array.from(document.querySelectorAll(BUTTON_SELECTOR))
      .find(button => !(!isVisible(button) || isDisabled(button) || isInsideTailoritPlugin(button) || isInWalmartCompositeDialog(button))
        && addPattern.test(getElementText(button)))
    ?? null
}
function isEditButton(button) {
  let buttonText = normalizeWhitespace(getElementText(button) || button.value || button.getAttribute("aria-label"));
  return EDIT_BUTTON_PATTERN.test(buttonText)
}
function getRecordContainer(editButton) {
  let ancestor = editButton.parentElement,
    container = editButton.parentElement ?? editButton,
    depth = 0;
  for (; ancestor
    && depth < 8
    && "MAIN" !== ancestor.tagName
    && "FORM" !== ancestor.tagName
    && "main" !== ancestor.getAttribute("role");) {
    let ancestorText = getNormalizedContainerText(ancestor);
    if (ancestorText && (container = ancestor),
      ancestorText
        && (ancestorText.includes("employment history")
          || ancestorText.includes("add work experience")
          || ancestorText.includes("education add education")
          || ancestorText.includes("languages add language")))
      break;
    ancestor = ancestor.parentElement, depth += 1
  }
  return container
}
function getKindFromSectionText(text) {
  let employmentPattern = SECTION_KIND_PATTERNS.employment,
    educationPattern = SECTION_KIND_PATTERNS.education,
    languagePattern = /\blanguages?\b/i;
  return languagePattern.test(text)
    ? null
    : employmentPattern.test(text) && !educationPattern.test(text)
      ? "employment"
      : educationPattern.test(text) && !employmentPattern.test(text) ? "education" : null
}
function getPrecedingSectionKind(target) {
  if ("undefined" == typeof document || !document.body?.contains(target) || "function" != typeof document.createTreeWalker)
    return null;
  let treeWalker = document.createTreeWalker(
      document.body,
      "undefined" == typeof NodeFilter ? 1 : NodeFilter.SHOW_ELEMENT
    ),
    node = treeWalker.nextNode(),
    currentKind = null;
  for (; node;) {
    if (node === target || node.contains(target)) return currentKind;
    if (isVisible(node)) {
      let nodeText = normalizeComparableText(node.textContent),
        isHeadingLike = nodeText.length > 0 && nodeText.length <= 80;
      isHeadingLike
        && (/\bemployment history\b/.test(nodeText) || "work" === nodeText
          ? currentKind = "employment"
          : "education" === nodeText ? currentKind = "education" : /^languages?$/.test(nodeText) && (currentKind = null))
    }
    node = treeWalker.nextNode()
  }
  return null
}
function getEditButtons(kind) {
  if ("undefined" == typeof document) return [];
  let editButtons = Array.from(document.querySelectorAll(BUTTON_SELECTOR))
    .filter(button => isVisible(button)
      && !isDisabled(button)
      && !isInsideTailoritPlugin(button)
      && !isInWalmartCompositeDialog(button)
      && isEditButton(button));
  return editButtons.filter(editButton => {
    let container = getRecordContainer(editButton),
      containerText = getNormalizedContainerText(container),
      sectionKind = getPrecedingSectionKind(editButton) || getKindFromSectionText(containerText);
    if (sectionKind) return sectionKind === kind;
    let sectionPattern = SECTION_KIND_PATTERNS[kind],
      excludePattern = OTHER_SECTION_PATTERNS[kind];
    return sectionPattern.test(containerText) && !excludePattern.test(containerText)
  })
}
function containerMatchesRecord(kind, containerText, record) {
  let recordKey = getWalmartCompositeRecordKey(kind, record);
  return !!recordKey
    && getRecordKeyVariants(kind, record)
      .every(variants => variants.some(variant => containerText.includes(variant)))
}
function findRecordEditButton(kind, record, recordIndex) {
  let editButtons = getEditButtons(kind),
    matchedButton = editButtons.find(editButton => containerMatchesRecord(
      kind,
      getNormalizedContainerText(getRecordContainer(editButton)),
      record
    ));
  return matchedButton ?? editButtons[recordIndex] ?? null
}
function getWalmartCompositeTemplateRules(root) {
  let searchRoot = root ?? ("undefined" != typeof document ? document : null);
  if (!searchRoot) return [];
  let templateRules = [];
  for (let kind of ["employment", "education"]) {
    let hasAddButton = "undefined" != typeof document && searchRoot === document
        ? !!findAddButton(kind)
        : Array.from(searchRoot.querySelectorAll(BUTTON_SELECTOR))
          .some(button => isVisible(button) && !isDisabled(button) && getCompositeConfig(kind).addPattern.test(getElementText(button))),
      hasOpenDialog = !!getVisibleWalmartCompositeDialog(kind);
    (hasAddButton || hasOpenDialog) && templateRules.push(buildWalmartCompositeTemplateRule(kind))
  }
  let hasCertificatesButton = Array.from(searchRoot.querySelectorAll(BUTTON_SELECTOR))
    .some(button => isVisible(button) && !isDisabled(button) && ADD_CERTIFICATES_PATTERN.test(getElementText(button)));
  return hasCertificatesButton && templateRules.push(buildCertificatesTemplateRule()),
    templateRules
}
function clickElement(element) {
  if (element.scrollIntoView?.({ block: "center", inline: "nearest" }),
    element.focus?.(),
    "undefined" == typeof MouseEvent || "undefined" == typeof window) {
    element.click?.();
    return
  }
  let rect = element.getBoundingClientRect?.(),
    eventInit = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: rect ? rect.left + rect.width / 2 : 0,
      clientY: rect ? rect.top + rect.height / 2 : 0
    };
  element.dispatchEvent(new MouseEvent("pointerdown", eventInit)),
    element.dispatchEvent(new MouseEvent("mousedown", eventInit)),
    element.dispatchEvent(new MouseEvent("pointerup", eventInit)),
    element.dispatchEvent(new MouseEvent("mouseup", eventInit)),
    element.click?.()
}
async function closeVisibleCompositeDialog() {
  let dialog = getVisibleWalmartCompositeDialog();
  if (!dialog) return;
  let closeButton = Array.from(dialog.querySelectorAll(BUTTON_SELECTOR))
    .find(button => {
      let buttonText = getElementText(button),
        ariaLabel = normalizeWhitespace(button.getAttribute("aria-label"));
      return /^close$/i.test(buttonText) || /^close$/i.test(ariaLabel)
    });
  closeButton
    && (clickElement(closeButton),
      await (0, _observer.waitForCondition)(
        () => !dialog.isConnected || !isVisible(dialog),
        { timeout: 1500, interval: 100, observeTarget: document.body }
      ),
      await (0, _delay.delay)(100))
}
async function openWalmartCompositeDialog(kind, record, recordIndex = 0) {
  let existingDialog = getVisibleWalmartCompositeDialog(kind);
  if (existingDialog) return existingDialog;
  let otherDialog = getVisibleWalmartCompositeDialog();
  otherDialog && await closeVisibleCompositeDialog();
  let editButton = record ? findRecordEditButton(kind, record, recordIndex) : null,
    triggerButton = editButton ?? findAddButton(kind);
  return triggerButton
    ? (clickElement(triggerButton),
      await (0, _observer.waitForCondition)(
        () => !!getVisibleWalmartCompositeDialog(kind),
        { timeout: 3e3, interval: 100, observeTarget: document.body }
      ),
      await (0, _delay.delay)(200),
      getVisibleWalmartCompositeDialog(kind))
    : null
}
function getWalmartCompositeDialogRule(kind, dialog = getVisibleWalmartCompositeDialog(kind)) {
  if (!dialog) return null;
  let seenLabels = new Set,
    childRules = (0, _rules.extractRulesFromRoot)(dialog)
      .map(rule => {
        let canonicalLabel = getCanonicalFieldLabel(kind, rule.label);
        return canonicalLabel ? { ...rule, label: canonicalLabel } : null
      })
      .filter(childRule => !(!childRule || seenLabels.has(childRule.label)) && (seenLabels.add(childRule.label), true))
      .sort((leftRule, rightRule) => getChildLabelIndex(kind, leftRule.label) - getChildLabelIndex(kind, rightRule.label));
  if (0 === childRules.length) return null;
  let config = getCompositeConfig(kind);
  return {
    label: config.label,
    required: true,
    type: config.type,
    $input: dialog,
    children: childRules,
    options: getChildrenOptions(childRules)
  }
}
async function saveWalmartCompositeDialog(dialog) {
  let continueButton = Array.from(dialog.querySelectorAll(BUTTON_SELECTOR))
    .find(button => {
      let buttonText = normalizeLowerText(getElementText(button));
      return isVisible(button) && !isDisabled(button) && ("continue" === buttonText || /\bcontinue\b/.test(buttonText))
    });
  return !!continueButton
    && (clickElement(continueButton),
      await (0, _observer.waitForCondition)(
        () => !dialog.isConnected || !isVisible(dialog),
        { timeout: 3e3, interval: 100, observeTarget: document.body }
      ))
}
function normalizeWalmartEmploymentRecord(record) {
  let normalizedRecord = { ...record },
    startDate = findStartDateValue(record),
    endDate = findEndDateValue(record),
    currentlyWorkingValue = Object.entries(record).find(([key]) => /current|present|currently work/i.test(key))?.[1];
  return hasValue(startDate) && (normalizedRecord["Start date (mm/yyyy)"] = normalizeMonthYear(startDate)),
    hasValue(endDate) && (normalizedRecord["End date (mm/yyyy)"] = normalizeMonthYear(endDate)),
    (true === currentlyWorkingValue
        || "true" === String(currentlyWorkingValue ?? "").toLowerCase()
        || "yes" === String(currentlyWorkingValue ?? "").toLowerCase())
      && (normalizedRecord["I currently work here"] = "Yes"),
    normalizedRecord
}
function normalizeWalmartEducationRecord(record) {
  let normalizedRecord = { ...record },
    gpa = findGpaValue(record),
    startDate = findStartDateValue(record),
    endDate = findEndDateValue(record);
  if (hasValue(gpa)) {
    let normalizedGpa = normalizeGpaValue(gpa);
    normalizedRecord.GPA = normalizedGpa,
      normalizedRecord["Overall result (GPA)"] = normalizedGpa
  }
  if (hasValue(startDate) && (normalizedRecord["Start date (mm/dd/yyyy)"] = normalizeFullDate(startDate, "first")),
    hasValue(endDate)
      && (normalizedRecord["End date, actual or expected (mm/dd/yyyy)"] = normalizeFullDate(endDate, "last")),
    hasValue(normalizedRecord.Degree)) {
    let mappedDegree = mapDegreeToWalmartOption(normalizedRecord.Degree);
    if (isWalmartDegreeOption(mappedDegree)) normalizedRecord.Degree = mappedDegree;
    else {
      let fallbackCredential = findCredentialValue(record);
      normalizedRecord.Degree = hasValue(fallbackCredential) ? mapDegreeToWalmartOption(fallbackCredential) : mappedDegree
    }
    return normalizedRecord
  }
  let credential = findCredentialValue(record);
  return hasValue(credential) && (normalizedRecord.Degree = mapDegreeToWalmartOption(credential)),
    normalizedRecord
}
