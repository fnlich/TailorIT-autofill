import { ValueError } from "../../fill/shared/filler";
import { normalizeTikTokYearMonth } from "./date-utils";
import { DEFAULT_SOCIAL_MEDIA, SKIPPABLE_INPUT_TYPES, CURRENT_KEYS } from "../../constants/sites/shared";
import { SOCIAL_NETWORKING_PLATFORM_OPTIONS } from "../../constants/sites/tiktok";
function stripSpecialCharacters(text) {
  return text.replace(/[^a-zA-Z0-9\s]/g, "");
}
function isLabelMatch(label, key) {
  if (!label || !key || typeof label !== "string" || typeof key !== "string") return false;
  const normalizedLabel = stripSpecialCharacters(label).replace(/\s*\*\s*/g, "").toLowerCase().trim();
  const normalizedKey = stripSpecialCharacters(key).replace(/\s*\*\s*/g, "").toLowerCase().trim();
  return !!normalizedLabel && normalizedLabel === normalizedKey;
}
function isSocialMediaKey(key) {
  return stripSpecialCharacters(key).replace(/\s+/g, "").toLowerCase() === "socialmedia";
}
function applySocialMediaDefault(answer) {
  const regularAnswers = answer.regular ||= {};
  const socialMediaKeys = Object.keys(regularAnswers).filter(isSocialMediaKey);
  if (socialMediaKeys.length === 0) {
    regularAnswers["Social Media"] = DEFAULT_SOCIAL_MEDIA;
    return;
  }
  for (const socialMediaKey of socialMediaKeys) regularAnswers[socialMediaKey] = DEFAULT_SOCIAL_MEDIA;
}
function parseDateRangeString(rangeValue) {
  const rangeText = String(rangeValue || "").trim();
  if (!rangeText) return {
    start: ""
  };
  const parts = rangeText.split(/\s+(?:\/|-|to)\s+/i).map(part => part.trim()).filter(Boolean);
  return parts.length >= 2 ? {
    start: normalizeTikTokYearMonth(parts[0]),
    end: normalizeTikTokYearMonth(parts.slice(1).join(" "))
  } : {
    start: normalizeTikTokYearMonth(rangeText)
  };
}
function normalizeDateRangeObject(range) {
  const normalizedRange: Record<string, any> = {
    start: normalizeTikTokYearMonth(range.start)
  };
  if (range.end !== undefined && range.end !== null) normalizedRange.end = normalizeTikTokYearMonth(range.end);else normalizedRange.end = range.end === null ? null : undefined;
  return normalizedRange;
}
export function getDateValueFromRecord(label, record) {
  let matchedValue;
  for (const key in record) if (isLabelMatch(label, key)) {
    matchedValue = record[key];
    break;
  }
  if (matchedValue == null || matchedValue === "") throw new ValueError(`No matching field for label: ${label}`);
  if (typeof matchedValue === "object" && matchedValue !== null && !Array.isArray(matchedValue) && Object.prototype.toString.call(matchedValue) === "[object Object]" && ("start" in matchedValue || "end" in matchedValue)) return normalizeDateRangeObject(matchedValue);
  const stringValue = String(matchedValue).trim();
  if (stringValue === "" || stringValue === "[object Object]") throw new ValueError(`Field for label '${label}' resulted in an empty or invalid value`);
  return stringValue.includes(" / ") || stringValue.includes(" - ") || /\s+to\s+/i.test(stringValue) ? parseDateRangeString(stringValue) : stringValue;
}
export function createDateFillHandler(dependencies) {
  const {
    fillInputTextField,
    updateFilledProgress,
    updateMissedProgress
  } = dependencies;
  return async (rule, answerRecord, shouldTrackProgress = true) => {
    if (rule?.$input) try {
      const dateValue = getDateValueFromRecord(rule.label, answerRecord);
      const fillResult = await fillInputTextField(rule.$input, dateValue);
      if (fillResult === false) {
        if (shouldTrackProgress) updateMissedProgress(rule.label);
      } else if (shouldTrackProgress) updateFilledProgress(rule.label);
    } catch (error) {
      if (error instanceof ValueError) {
        if (shouldTrackProgress) updateMissedProgress(rule.label);
      } else console.error("[tiktok][DATE]", error);
    }
  };
}
export function isSkippableInput(input) {
  const inputType = (input.type || "").toLowerCase();
  if (inputType === "hidden" && input.classList.contains("atsx-date-picker-period-hidden-input") && input.closest(".atsx-date-picker-period-month") && !input.disabled && !input.readOnly) return false;
  if (SKIPPABLE_INPUT_TYPES.includes(inputType)) return true;
  if (input.classList.contains("atsx-select-search__field")) {
    const inputId = (input.id || "").trim();
    const isPhonePrefixInput = input.closest(".atsx-phone-select") !== null || input.closest('[data-cy="phonePrefix"]') !== null || input.closest(".atsx-phone") !== null;
    if (!inputId || isPhonePrefixInput) return true;
  }
  return !(input.readOnly && input.closest(".ud__select")) && (input.disabled || input.readOnly);
}
export { SOCIAL_NETWORKING_PLATFORM_OPTIONS };
function getFirstFilledValue(record, keys) {
  for (const key of keys) {
    const value = record[key];
    if (value != null && String(value).trim() !== "") return value;
  }
  return null;
}
function isCurrentRecord(record) {
  return CURRENT_KEYS.some(key => {
    const value = record[key];
    if (value === true) return true;
    if (typeof value !== "string") return false;
    const normalizedValue = value.trim().toLowerCase();
    return ["true", "yes", "y", "present", "current"].includes(normalizedValue);
  });
}
function normalizeRecordDateRange(record, isEducation = false) {
  let startValue = getFirstFilledValue(record, ["Start", "Start Date", "Start date", "start", "startDate", "start_date", "From", "from"]);
  let endValue = getFirstFilledValue(record, ["End", "End Date", "End date", "end", "endDate", "end_date", "Completion Date", "completion_date", "To", "to"]);
  if (isEducation && (!startValue || !endValue)) {
    const combinedValue = record["Start & end date"] ?? record["Start and end date"];
    const parsedRange: Record<string, any> = typeof combinedValue === "string" ? parseDateRangeString(combinedValue) : combinedValue && typeof combinedValue === "object" && !Array.isArray(combinedValue) ? normalizeDateRangeObject(combinedValue) : null;
    startValue ||= parsedRange?.start;
    endValue ||= parsedRange?.end;
  }
  if (!startValue && !endValue) return;
  const startText = startValue != null && startValue !== "" ? String(startValue).trim() : null;
  const endText = isEducation ? endValue == null || /^(present|current)$/i.test(String(endValue).trim()) ? null : String(endValue).trim() : isCurrentRecord(record) ? "Present" : endValue != null && endValue !== "" ? String(endValue).trim() : null;
  if (!startText && !endText) return;
  const dateRange = {
    start: startText ? normalizeTikTokYearMonth(startText) : undefined,
    end: endText ? normalizeTikTokYearMonth(endText) : undefined
  };
  record["Start & end date"] = dateRange;
  record["Start and end date"] = dateRange;
}
export function formatAnswer(answer) {
  applySocialMediaDefault(answer);
  if (answer.education?.length) for (const education of answer.education) normalizeRecordDateRange(education, true);
  if (answer.workExperience?.length) for (const experience of answer.workExperience) normalizeRecordDateRange(experience);
  return answer;
}
