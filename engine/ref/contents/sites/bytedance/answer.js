var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizeBytedanceYearMonth",
    () => normalizeBytedanceYearMonth
  ),
  parcelHelpers.export(
    exports,
    "parseBytedanceDateRangeString",
    () => parseBytedanceDateRangeString
  ),
  parcelHelpers.export(exports, "getDateValueFromRecord", () => getDateValueFromRecord),
  parcelHelpers.export(exports, "createDateFillHandler", () => createDateFillHandler),
  parcelHelpers.export(exports, "isSkippableInput", () => isSkippableInput),
  parcelHelpers.export(exports, "parseMobileNumber", () => parseMobileNumber),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _filler = require("~contents/shared/filler"),
  _phoneCountryCode = require("~core/phone-country-code");
function stripSpecialChars(text) {
  return text.replace(/[^a-zA-Z0-9\s]/g, "")
}
function isSameLabel(label, otherLabel) {
  if (!label || !otherLabel || "string" != typeof label || "string" != typeof otherLabel) return false;
  let normalizedLabel = stripSpecialChars(label).replace(/\s*\*\s*/g, "").toLowerCase().trim(),
    normalizedOtherLabel = stripSpecialChars(otherLabel).replace(/\s*\*\s*/g, "").toLowerCase().trim();
  return !!normalizedLabel && normalizedLabel === normalizedOtherLabel
}
let DEFAULT_SOCIAL_MEDIA = "LinkedIn";
function isSocialMediaKey(key) {
  return "socialmedia" === stripSpecialChars(key).replace(/\s+/g, "").toLowerCase()
}
function applyDefaultSocialMedia(answer) {
  let regular = answer.regular ||= {},
    socialMediaKeys = Object.keys(regular).filter(isSocialMediaKey);
  if (0 === socialMediaKeys.length) {
    regular["Social Media"] = DEFAULT_SOCIAL_MEDIA;
    return
  }
  for (let key of socialMediaKeys) regular[key] = DEFAULT_SOCIAL_MEDIA
}
function normalizeBytedanceYearMonth(value) {
  let text = null == value ? "" : String(value).trim();
  if (!text) return "";
  if ("present" === text.toLowerCase()) return "Present";
  let fullDateMatch = text.match(/^([1-9]\d{3})[-/](\d{1,2})[-/](\d{1,2})(?:$|[T\s])/);
  if (fullDateMatch) {
    let[, year, month, day] = fullDateMatch, date = new Date(0);
    if (date.setUTCFullYear(Number(year), Number(month) - 1, Number(day)),
      date.getUTCFullYear() !== Number(year) || date.getUTCMonth() + 1 !== Number(month) || date.getUTCDate() !== Number(day))
      return ""
  }
  let monthNameYearMatch = text.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|sept(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+([1-9]\d{3})\b/i);
  if (monthNameYearMatch) {
    let leadingMonthNumber = monthNameToNumber(monthNameYearMatch[1]);
    if (leadingMonthNumber) return`${monthNameYearMatch[2]}-${leadingMonthNumber}`
  }
  let yearMonthNameMatch = text.match(/\b([1-9]\d{3})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|sept(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\b/i);
  if (yearMonthNameMatch) {
    let trailingMonthNumber = monthNameToNumber(yearMonthNameMatch[2]);
    if (trailingMonthNumber) return`${yearMonthNameMatch[1]}-${trailingMonthNumber}`
  }
  let yearMonthMatch = text.match(/\b([1-9]\d{3})[-/](\d{1,2})\b/);
  if (yearMonthMatch) return 1 > Number(yearMonthMatch[2]) || Number(yearMonthMatch[2]) > 12
    ? ""
    : `${yearMonthMatch[1]}-${yearMonthMatch[2].padStart(2, "0")}`;
  let monthYearMatch = text.match(/\b(\d{1,2})[-/]([1-9]\d{3})\b/);
  if (monthYearMatch) return 1 > Number(monthYearMatch[1]) || Number(monthYearMatch[1]) > 12
    ? ""
    : `${monthYearMatch[2]}-${monthYearMatch[1].padStart(2, "0")}`;
  let yearOnlyMatch = text.match(/^([1-9]\d{3})$/);
  return yearOnlyMatch ? `${yearOnlyMatch[1]}-01` : text
}
function monthNameToNumber(monthName) {
  let monthKey = monthName.toLowerCase().replace(/\.$/, "").slice(0, 3),
    monthNumbers = {
      jan: "01",
      feb: "02",
      mar: "03",
      apr: "04",
      may: "05",
      jun: "06",
      jul: "07",
      aug: "08",
      sep: "09",
      oct: "10",
      nov: "11",
      dec: "12"
    };
  return monthNumbers[monthKey] ?? null
}
function parseBytedanceDateRangeString(rangeString) {
  let text = String(rangeString || "").trim();
  if (!text) return { start: "" };
  let parts = text.split(/\s+(?:\/|-|to)\s+/i).map(part => part.trim()).filter(Boolean);
  return parts.length >= 2
    ? {
      start: normalizeBytedanceYearMonth(parts[0]),
      end: normalizeBytedanceYearMonth(parts.slice(1).join(" "))
    }
    : { start: normalizeBytedanceYearMonth(text) }
}
function normalizeDateRange(range) {
  let start = normalizeBytedanceYearMonth(range.start),
    end = null == range.end ? range.end : normalizeBytedanceYearMonth(range.end);
  if (range.start && !start || range.end && !end) throw new _filler.ValueError("Invalid date-range month");
  if (!start && !end) throw new _filler.ValueError("Empty date range");
  return { start: start, end: end }
}
function getDateValueFromRecord(label, record) {
  let rawValue;
  for (let key in record) if (isSameLabel(label, key)) {
    rawValue = record[key];
    break
  }
  if (null == rawValue || "" === rawValue) throw new _filler.ValueError(`No matching field for label: ${label}`);
  if ("object" == typeof rawValue
    && null !== rawValue
    && !Array.isArray(rawValue)
    && "[object Object]" === Object.prototype.toString.call(rawValue)
    && ("start" in rawValue || "end" in rawValue))
    return normalizeDateRange(rawValue);
  let text = String(rawValue).trim();
  if ("" === text || "[object Object]" === text)
    throw new _filler.ValueError(`Field for label '${label}' resulted in an empty or invalid value`);
  return text.includes(" / ") || text.includes(" - ") || /\s+to\s+/i.test(text) ? parseBytedanceDateRangeString(text) : text
}
function createDateFillHandler(dependencies) {
  let{
    fillInputTextField: fillInputTextField,
    updateFilledProgress: updateFilledProgress,
    updateMissedProgress: updateMissedProgress
  } = dependencies;
  return async(rule, record, shouldTrackProgress = true) => {
    if (rule?.$input)
      try {
        let dateValue = getDateValueFromRecord(rule.label, record),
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
  if (SKIPPABLE_INPUT_TYPES.includes(inputType)) return true;
  if (input.classList.contains("atsx-select-search__field")) {
    let inputId = (input.id || "").trim(),
      isPhonePrefixSearch = null !== input.closest(".atsx-phone-select")
        || null !== input.closest('[data-cy="phonePrefix"]')
        || null !== input.closest(".atsx-phone");
    if (!inputId || isPhonePrefixSearch) return true
  }
  return !(input.readOnly && input.closest(".ud__select")) && (input.disabled || input.readOnly)
}
function parseMobileNumber(phone, countryCode) {
  let decomposedPhone = (0, _phoneCountryCode.decomposePhone)(phone, countryCode);
  return {
    areaCode: decomposedPhone.dialCode ? `+${decomposedPhone.dialCode}` : "",
    phoneWithoutAreaCode: (0, _phoneCountryCode.stripPhoneCountryCodePrefix)(
      phone,
      countryCode || decomposedPhone.dialCode
    )
  }
}
function applyStartEndDateRange(record) {
  let startValue = pickFirstValue(
      record,
      ["Start", "Start Date", "Start date", "start", "startDate", "start_date", "From", "from"]
    ),
    endValue = pickFirstValue(record, [
      "End", "End Date", "End date", "end", "endDate", "end_date", "Completion Date", "completion_date",
      "To", "to"
    ]);
  if (!startValue && !endValue) return;
  let startText = null != startValue && "" !== startValue ? String(startValue).trim() : null,
    endText = isCurrentRecord(record) ? "Present" : null != endValue && "" !== endValue ? String(endValue).trim() : null;
  if (!startText && !endText) return;
  let dateRange = {
    start: startText ? normalizeBytedanceYearMonth(startText) || startText : undefined,
    end: endText ? normalizeBytedanceYearMonth(endText) || endText : undefined
  };
  record["Start & end date"] = dateRange,
    record["Start and end date"] = dateRange
}
function pickFirstValue(record, keys) {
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
function pickFirstString(record, keys) {
  for (let key of keys) {
    let value = record[key];
    if (null == value) continue;
    let text = String(value).trim();
    if (text) return text
  }
  return null
}
function applyFacultyAlias(education) {
  let faculty = pickFirstString(
    education,
    ["Faculty", "Field of Study", "Field of study", "Study", "Major", "Area of Study", "Discipline"]
  );
  faculty && !String(education.Faculty || "").trim() && (education.Faculty = faculty)
}
function getPhoneCountryCode(regular) {
  for (let[key, value]of Object.entries(regular)) {
    let normalizedKey = key.trim().toLowerCase().replace(/[\s_/-]+/g, ""),
      isPhoneCountryCodeKey = "phonecountrycode" === normalizedKey
        || "countryphonecode" === normalizedKey
        || "countryregionphonecode" === normalizedKey,
      text = String(value ?? "").trim();
    if (isPhoneCountryCodeKey && text) return text
  }
  return ""
}
function formatAnswer(answer) {
  if (applyDefaultSocialMedia(answer), answer?.regular) {
    let phoneCountryCode = getPhoneCountryCode(answer.regular),
      hasPhoneCountryCode = "" !== phoneCountryCode;
    for (let key of Object.keys(answer.regular))
      if ("mobile" === key.trim().toLowerCase()) {
        let mobile = answer.regular[key];
        if ("string" == typeof mobile) {
          let parsedMobile = parseMobileNumber(mobile, phoneCountryCode);
          answer.regular[key] = parsedMobile.phoneWithoutAreaCode || mobile,
            parsedMobile.areaCode && !hasPhoneCountryCode && (answer.regular.__mobileAreaCode = parsedMobile.areaCode)
        }
      }
  }
  if (answer.education?.length) for (let education of answer.education)
    applyFacultyAlias(education),
      applyStartEndDateRange(education);
  if (answer.workExperience?.length) for (let experience of answer.workExperience) applyStartEndDateRange(experience);
  return answer
}
