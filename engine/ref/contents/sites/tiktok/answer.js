var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getDateValueFromRecord", () => getDateValueFromRecord),
  parcelHelpers.export(exports, "createDateFillHandler", () => createDateFillHandler),
  parcelHelpers.export(exports, "isSkippableInput", () => isSkippableInput),
  parcelHelpers.export(
    exports,
    "SOCIAL_NETWORKING_PLATFORM_OPTIONS",
    () => SOCIAL_NETWORKING_PLATFORM_OPTIONS
  ),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _filler = require("~contents/shared/filler"),
  _dateUtils = require("./date-utils");
function stripSpecialCharacters(text) {
  return text.replace(/[^a-zA-Z0-9\s]/g, "")
}
function isLabelMatch(label, key) {
  if (!label || !key || "string" != typeof label || "string" != typeof key) return false;
  let normalizedLabel = stripSpecialCharacters(label).replace(/\s*\*\s*/g, "").toLowerCase().trim(),
    normalizedKey = stripSpecialCharacters(key).replace(/\s*\*\s*/g, "").toLowerCase().trim();
  return !!normalizedLabel && normalizedLabel === normalizedKey
}
let DEFAULT_SOCIAL_MEDIA_ANSWER = "LinkedIn";
function isSocialMediaKey(key) {
  return "socialmedia" === stripSpecialCharacters(key).replace(/\s+/g, "").toLowerCase()
}
function applySocialMediaDefault(answer) {
  let regularAnswers = answer.regular ||= {},
    socialMediaKeys = Object.keys(regularAnswers).filter(isSocialMediaKey);
  if (0 === socialMediaKeys.length) {
    regularAnswers["Social Media"] = DEFAULT_SOCIAL_MEDIA_ANSWER;
    return
  }
  for (let socialMediaKey of socialMediaKeys)
    regularAnswers[socialMediaKey] = DEFAULT_SOCIAL_MEDIA_ANSWER
}
function parseDateRangeString(rangeValue) {
  let rangeText = String(rangeValue || "").trim();
  if (!rangeText) return { start: "" };
  let parts = rangeText.split(/\s+(?:\/|-|to)\s+/i).map(part => part.trim()).filter(Boolean);
  return parts.length >= 2
    ? {
      start: (0, _dateUtils.normalizeTikTokYearMonth)(parts[0]),
      end: (0, _dateUtils.normalizeTikTokYearMonth)(parts.slice(1).join(" "))
    }
    : { start: (0, _dateUtils.normalizeTikTokYearMonth)(rangeText) }
}
function normalizeDateRangeObject(range) {
  let normalizedRange = { start: (0, _dateUtils.normalizeTikTokYearMonth)(range.start) };
  return undefined !== range.end && null !== range.end
    ? normalizedRange.end = (0, _dateUtils.normalizeTikTokYearMonth)(range.end)
    : normalizedRange.end = null === range.end ? null : undefined,
    normalizedRange
}
function getDateValueFromRecord(label, record) {
  let matchedValue;
  for (let key in record) if (isLabelMatch(label, key)) {
    matchedValue = record[key];
    break
  }
  if (null == matchedValue || "" === matchedValue) throw new _filler.ValueError(`No matching field for label: ${label}`);
  if ("object" == typeof matchedValue
    && null !== matchedValue
    && !Array.isArray(matchedValue)
    && "[object Object]" === Object.prototype.toString.call(matchedValue)
    && ("start" in matchedValue || "end" in matchedValue))
    return normalizeDateRangeObject(matchedValue);
  let stringValue = String(matchedValue).trim();
  if ("" === stringValue || "[object Object]" === stringValue)
    throw new _filler.ValueError(`Field for label '${label}' resulted in an empty or invalid value`);
  return stringValue.includes(" / ") || stringValue.includes(" - ") || /\s+to\s+/i.test(stringValue)
    ? parseDateRangeString(stringValue)
    : stringValue
}
function createDateFillHandler(dependencies) {
  let{
    fillInputTextField: fillInputTextField,
    updateFilledProgress: updateFilledProgress,
    updateMissedProgress: updateMissedProgress
  } = dependencies;
  return async(rule, answerRecord, shouldTrackProgress = true) => {
    if (rule?.$input)
      try {
        let dateValue = getDateValueFromRecord(rule.label, answerRecord),
          fillResult = await fillInputTextField(rule.$input, dateValue);
        false === fillResult
          ? shouldTrackProgress && updateMissedProgress(rule.label)
          : shouldTrackProgress && updateFilledProgress(rule.label)
      } catch (error) {
        error instanceof _filler.ValueError
          ? shouldTrackProgress && updateMissedProgress(rule.label)
          : console.error("[tiktok][DATE]", error)
      }
  }
}
let SKIPPABLE_INPUT_TYPES = ["hidden", "submit", "button", "reset", "file"];
function isSkippableInput(input) {
  let inputType = (input.type || "").toLowerCase();
  if ("hidden" === inputType
    && input.classList.contains("atsx-date-picker-period-hidden-input")
    && input.closest(".atsx-date-picker-period-month")
    && !input.disabled
    && !input.readOnly)
    return false;
  if (SKIPPABLE_INPUT_TYPES.includes(inputType)) return true;
  if (input.classList.contains("atsx-select-search__field")) {
    let inputId = (input.id || "").trim(),
      isPhonePrefixInput = null !== input.closest(".atsx-phone-select")
        || null !== input.closest('[data-cy="phonePrefix"]')
        || null !== input.closest(".atsx-phone");
    if (!inputId || isPhonePrefixInput) return true
  }
  return !(input.readOnly && input.closest(".ud__select")) && (input.disabled || input.readOnly)
}
let SOCIAL_NETWORKING_PLATFORM_OPTIONS = [
  "LinkedIn Jobs", "LinkedIn InMail (Direct messaging)", "LinkedIn Feed", "TikTok", "Instagram",
  "Facebook", "Others"
];
function getFirstFilledValue(record, keys) {
  for (let key of keys) {
    let value = record[key];
    if (null != value && "" !== String(value).trim()) return value
  }
  return null
}
function isCurrentRecord(record) {
  let currentKeys = [
    "isCurrent", "is_current", "current", "currently", "currentlyWorkHere", "currently_work_here",
    "currentlyStudyHere", "currently_study_here", "I currently work here", "I currently study here"
  ];
  return currentKeys.some(key => {
    let value = record[key];
    if (true === value) return true;
    if ("string" != typeof value) return false;
    let normalizedValue = value.trim().toLowerCase();
    return ["true", "yes", "y", "present", "current"].includes(normalizedValue)
  })
}
function normalizeRecordDateRange(record, isEducation = false) {
  let startValue = getFirstFilledValue(
      record,
      ["Start", "Start Date", "Start date", "start", "startDate", "start_date", "From", "from"]
    ),
    endValue = getFirstFilledValue(record, [
      "End", "End Date", "End date", "end", "endDate", "end_date", "Completion Date", "completion_date",
      "To", "to"
    ]);
  if (isEducation && (!startValue || !endValue)) {
    let combinedValue = record["Start & end date"] ?? record["Start and end date"],
      parsedRange = "string" == typeof combinedValue
        ? parseDateRangeString(combinedValue)
        : combinedValue && "object" == typeof combinedValue && !Array.isArray(combinedValue)
          ? normalizeDateRangeObject(combinedValue)
          : null;
    startValue ||= parsedRange?.start, endValue ||= parsedRange?.end
  }
  if (!startValue && !endValue) return;
  let startText = null != startValue && "" !== startValue ? String(startValue).trim() : null,
    endText = isEducation
      ? null == endValue || /^(present|current)$/i.test(String(endValue).trim()) ? null : String(endValue).trim()
      : isCurrentRecord(record) ? "Present" : null != endValue && "" !== endValue ? String(endValue).trim() : null;
  if (!startText && !endText) return;
  let dateRange = {
    start: startText ? (0, _dateUtils.normalizeTikTokYearMonth)(startText) : undefined,
    end: endText ? (0, _dateUtils.normalizeTikTokYearMonth)(endText) : undefined
  };
  record["Start & end date"] = dateRange,
    record["Start and end date"] = dateRange
}
function formatAnswer(answer) {
  if (applySocialMediaDefault(answer), answer.education?.length) for (let education of answer.education) normalizeRecordDateRange(education, true);
  if (answer.workExperience?.length) for (let experience of answer.workExperience) normalizeRecordDateRange(experience);
  return answer
}
