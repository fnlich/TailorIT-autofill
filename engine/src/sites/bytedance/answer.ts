import { ValueError } from "../../fill/shared/filler";
import { decomposePhone, stripPhoneCountryCodePrefix } from "../../core/phone-country-code/index";
import { DEFAULT_SOCIAL_MEDIA, SKIPPABLE_INPUT_TYPES, MONTH_NUMBERS, CURRENT_KEYS } from "../../constants/sites/shared";
function stripSpecialChars(text) {
  return text.replace(/[^a-zA-Z0-9\s]/g, "");
}
function isSameLabel(label, otherLabel) {
  if (!label || !otherLabel || typeof label !== "string" || typeof otherLabel !== "string") return false;
  const normalizedLabel = stripSpecialChars(label).replace(/\s*\*\s*/g, "").toLowerCase().trim();
  const normalizedOtherLabel = stripSpecialChars(otherLabel).replace(/\s*\*\s*/g, "").toLowerCase().trim();
  return !!normalizedLabel && normalizedLabel === normalizedOtherLabel;
}
function isSocialMediaKey(key) {
  return stripSpecialChars(key).replace(/\s+/g, "").toLowerCase() === "socialmedia";
}
function applyDefaultSocialMedia(answer) {
  const regular = answer.regular ||= {};
  const socialMediaKeys = Object.keys(regular).filter(isSocialMediaKey);
  if (socialMediaKeys.length === 0) {
    regular["Social Media"] = DEFAULT_SOCIAL_MEDIA;
    return;
  }
  for (const key of socialMediaKeys) regular[key] = DEFAULT_SOCIAL_MEDIA;
}
export function normalizeBytedanceYearMonth(value) {
  const text = value == null ? "" : String(value).trim();
  if (!text) return "";
  if (text.toLowerCase() === "present") return "Present";
  const fullDateMatch = text.match(/^([1-9]\d{3})[-/](\d{1,2})[-/](\d{1,2})(?:$|[T\s])/);
  if (fullDateMatch) {
    const [, year, month, day] = fullDateMatch;
    const date = new Date(0);
    date.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
    if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() + 1 !== Number(month) || date.getUTCDate() !== Number(day)) return "";
  }
  const monthNameYearMatch = text.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|sept(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+([1-9]\d{3})\b/i);
  if (monthNameYearMatch) {
    const leadingMonthNumber = monthNameToNumber(monthNameYearMatch[1]);
    if (leadingMonthNumber) return `${monthNameYearMatch[2]}-${leadingMonthNumber}`;
  }
  const yearMonthNameMatch = text.match(/\b([1-9]\d{3})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|sept(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\b/i);
  if (yearMonthNameMatch) {
    const trailingMonthNumber = monthNameToNumber(yearMonthNameMatch[2]);
    if (trailingMonthNumber) return `${yearMonthNameMatch[1]}-${trailingMonthNumber}`;
  }
  const yearMonthMatch = text.match(/\b([1-9]\d{3})[-/](\d{1,2})\b/);
  if (yearMonthMatch) return Number(yearMonthMatch[2]) < 1 || Number(yearMonthMatch[2]) > 12 ? "" : `${yearMonthMatch[1]}-${yearMonthMatch[2].padStart(2, "0")}`;
  const monthYearMatch = text.match(/\b(\d{1,2})[-/]([1-9]\d{3})\b/);
  if (monthYearMatch) return Number(monthYearMatch[1]) < 1 || Number(monthYearMatch[1]) > 12 ? "" : `${monthYearMatch[2]}-${monthYearMatch[1].padStart(2, "0")}`;
  const yearOnlyMatch = text.match(/^([1-9]\d{3})$/);
  return yearOnlyMatch ? `${yearOnlyMatch[1]}-01` : text;
}
function monthNameToNumber(monthName) {
  const monthKey = monthName.toLowerCase().replace(/\.$/, "").slice(0, 3);
  return MONTH_NUMBERS[monthKey] ?? null;
}
export function parseBytedanceDateRangeString(rangeString) {
  const text = String(rangeString || "").trim();
  if (!text) return {
    start: ""
  };
  const parts = text.split(/\s+(?:\/|-|to)\s+/i).map(part => part.trim()).filter(Boolean);
  return parts.length >= 2 ? {
    start: normalizeBytedanceYearMonth(parts[0]),
    end: normalizeBytedanceYearMonth(parts.slice(1).join(" "))
  } : {
    start: normalizeBytedanceYearMonth(text)
  };
}
function normalizeDateRange(range) {
  const start = normalizeBytedanceYearMonth(range.start);
  const end = range.end == null ? range.end : normalizeBytedanceYearMonth(range.end);
  if (range.start && !start || range.end && !end) throw new ValueError("Invalid date-range month");
  if (!start && !end) throw new ValueError("Empty date range");
  return {
    start,
    end
  };
}
export function getDateValueFromRecord(label, record) {
  let rawValue;
  for (const key in record) if (isSameLabel(label, key)) {
    rawValue = record[key];
    break;
  }
  if (rawValue == null || rawValue === "") throw new ValueError(`No matching field for label: ${label}`);
  if (typeof rawValue === "object" && rawValue !== null && !Array.isArray(rawValue) && Object.prototype.toString.call(rawValue) === "[object Object]" && ("start" in rawValue || "end" in rawValue)) return normalizeDateRange(rawValue);
  const text = String(rawValue).trim();
  if (text === "" || text === "[object Object]") throw new ValueError(`Field for label '${label}' resulted in an empty or invalid value`);
  return text.includes(" / ") || text.includes(" - ") || /\s+to\s+/i.test(text) ? parseBytedanceDateRangeString(text) : text;
}
export function createDateFillHandler(dependencies) {
  const {
    fillInputTextField,
    updateFilledProgress,
    updateMissedProgress
  } = dependencies;
  return async (rule, record, shouldTrackProgress = true) => {
    if (rule?.$input) try {
      const dateValue = getDateValueFromRecord(rule.label, record);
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
  if (SKIPPABLE_INPUT_TYPES.includes(inputType)) return true;
  if (input.classList.contains("atsx-select-search__field")) {
    const inputId = (input.id || "").trim();
    const isPhonePrefixSearch = input.closest(".atsx-phone-select") !== null || input.closest('[data-cy="phonePrefix"]') !== null || input.closest(".atsx-phone") !== null;
    if (!inputId || isPhonePrefixSearch) return true;
  }
  return !(input.readOnly && input.closest(".ud__select")) && (input.disabled || input.readOnly);
}
export function parseMobileNumber(phone, countryCode) {
  const decomposedPhone = decomposePhone(phone, countryCode);
  return {
    areaCode: decomposedPhone.dialCode ? `+${decomposedPhone.dialCode}` : "",
    phoneWithoutAreaCode: stripPhoneCountryCodePrefix(phone, countryCode || decomposedPhone.dialCode)
  };
}
function applyStartEndDateRange(record) {
  const startValue = pickFirstValue(record, ["Start", "Start Date", "Start date", "start", "startDate", "start_date", "From", "from"]);
  const endValue = pickFirstValue(record, ["End", "End Date", "End date", "end", "endDate", "end_date", "Completion Date", "completion_date", "To", "to"]);
  if (!startValue && !endValue) return;
  const startText = startValue != null && startValue !== "" ? String(startValue).trim() : null;
  const endText = isCurrentRecord(record) ? "Present" : endValue != null && endValue !== "" ? String(endValue).trim() : null;
  if (!startText && !endText) return;
  const dateRange = {
    start: startText ? normalizeBytedanceYearMonth(startText) || startText : undefined,
    end: endText ? normalizeBytedanceYearMonth(endText) || endText : undefined
  };
  record["Start & end date"] = dateRange;
  record["Start and end date"] = dateRange;
}
function pickFirstValue(record, keys) {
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
function pickFirstString(record, keys) {
  for (const key of keys) {
    const value = record[key];
    if (value == null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return null;
}
function applyFacultyAlias(education) {
  const faculty = pickFirstString(education, ["Faculty", "Field of Study", "Field of study", "Study", "Major", "Area of Study", "Discipline"]);
  if (faculty && !String(education.Faculty || "").trim()) education.Faculty = faculty;
}
function getPhoneCountryCode(regular) {
  for (const [key, value] of Object.entries(regular)) {
    const normalizedKey = key.trim().toLowerCase().replace(/[\s_/-]+/g, "");
    const isPhoneCountryCodeKey = normalizedKey === "phonecountrycode" || normalizedKey === "countryphonecode" || normalizedKey === "countryregionphonecode";
    const text = String(value ?? "").trim();
    if (isPhoneCountryCodeKey && text) return text;
  }
  return "";
}
export function formatAnswer(answer) {
  applyDefaultSocialMedia(answer);
  if (answer?.regular) {
    const phoneCountryCode = getPhoneCountryCode(answer.regular);
    const hasPhoneCountryCode = phoneCountryCode !== "";
    for (const key of Object.keys(answer.regular)) if (key.trim().toLowerCase() === "mobile") {
      const mobile = answer.regular[key];
      if (typeof mobile === "string") {
        const parsedMobile = parseMobileNumber(mobile, phoneCountryCode);
        answer.regular[key] = parsedMobile.phoneWithoutAreaCode || mobile;
        if (parsedMobile.areaCode && !hasPhoneCountryCode) answer.regular.__mobileAreaCode = parsedMobile.areaCode;
      }
    }
  }
  if (answer.education?.length) for (const education of answer.education) {
    applyFacultyAlias(education);
    applyStartEndDateRange(education);
  }
  if (answer.workExperience?.length) for (const experience of answer.workExperience) applyStartEndDateRange(experience);
  return answer;
}
