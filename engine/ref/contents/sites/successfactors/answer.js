var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "formatSuccessFactorsDateForDatePicker",
    () => formatSuccessFactorsDateForDatePicker
  ),
  parcelHelpers.export(exports, "isCurrentEmployment", () => isCurrentEmployment),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer),
  parcelHelpers.export(
    exports,
    "shouldClearSuccessFactorsEndDate",
    () => shouldClearSuccessFactorsEndDate
  ),
  parcelHelpers.export(
    exports,
    "applySuccessFactorsLocationFallback",
    () => applySuccessFactorsLocationFallback
  );
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs);
function getFirstFilledValue(entry, keys) {
  for (let key of keys) {
    let value = entry?.[key];
    if (Array.isArray(value)) {
      let firstFilled = value.find(item => "" !== String(item ?? "").trim());
      if (undefined !== firstFilled) return firstFilled;
      continue
    }
    if ("" !== String(value ?? "").trim()) return value
  }
}
function normalizeCompletedAnswer(status) {
  if (null == status) return;
  if ("boolean" == typeof status) return status ? "Yes" : "No";
  let statusText = String(status).trim();
  if (!statusText) return;
  let normalizedStatus = statusText.toLowerCase().replace(/[_-]+/g, " "),
    NO_VALUES = ["no", "n", "false", "0"],
    incompleteKeywords = ["not completed", "incomplete", "in progress", "ongoing", "current", "present", "still attending"],
    YES_VALUES = ["yes", "y", "true", "1"],
    completedKeywords = ["completed", "complete", "graduated", "graduate", "finished", "finish", "obtained"];
  return NO_VALUES.includes(normalizedStatus) || incompleteKeywords.some(keyword => normalizedStatus.includes(keyword))
    ? "No"
    : YES_VALUES.includes(normalizedStatus) || completedKeywords.some(keyword => normalizedStatus.includes(keyword))
      ? "Yes"
      : statusText
}
let COUNTRY_ALIASES = { usa: "United States" },
  MONTH_NUMBERS = {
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
  };
function normalizeCountry(country) {
  if (null == country) return;
  let countryText = String(country).trim();
  if (countryText) return COUNTRY_ALIASES[countryText.toLowerCase()] || countryText
}
function padTwoDigits(number) {
  return String(number).padStart(2, "0")
}
function isValidCalendarDate(month, day, year) {
  if (!Number.isInteger(month)
    || month < 1
    || month > 12
    || !Number.isInteger(year)
    || year < 1900
    || year > 2100
    || !Number.isInteger(day)
    || day < 1
    || day > 31)
    return false;
  let date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}
function formatPickerDate(month, year, day = 1) {
  if (isValidCalendarDate(month, day, year)) return`${padTwoDigits(month)}/${padTwoDigits(day)}/${year}`
}
function getMonthNumber(monthName) {
  return MONTH_NUMBERS[monthName.toLowerCase().replace(/\.$/, "")]
}
function formatSuccessFactorsDateForDatePicker(rawDate) {
  let firstValue = Array.isArray(rawDate) ? rawDate.find(item => "" !== String(item ?? "").trim()) : rawDate,
    dateText = String(firstValue ?? "").replace(/\s+/g, " ").trim();
  if (!dateText) return;
  let dateWithoutCommas = dateText.replace(/,/g, ""),
    yearFirstMatch = dateWithoutCommas.match(/^(\d{4})[/-](\d{1,2})(?:[/-](\d{1,2}))?$/);
  if (yearFirstMatch) return formatPickerDate(
    Number(yearFirstMatch[2]),
    Number(yearFirstMatch[1]),
    yearFirstMatch[3] ? Number(yearFirstMatch[3]) : 1
  );
  let monthDayYearMatch = dateWithoutCommas.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (monthDayYearMatch) return formatPickerDate(
    Number(monthDayYearMatch[1]),
    Number(monthDayYearMatch[3]),
    Number(monthDayYearMatch[2])
  );
  let monthYearMatch = dateWithoutCommas.match(/^(\d{1,2})[/-](\d{4})$/);
  if (monthYearMatch) return formatPickerDate(Number(monthYearMatch[1]), Number(monthYearMatch[2]));
  let monthNameFirstMatch = dateWithoutCommas.match(/^([a-z]+\.?)\s+(?:(\d{1,2})(?:st|nd|rd|th)?\s+)?(\d{4})$/i);
  if (monthNameFirstMatch) {
    let leadingMonth = getMonthNumber(monthNameFirstMatch[1]);
    if (leadingMonth) return formatPickerDate(
      leadingMonth,
      Number(monthNameFirstMatch[3]),
      monthNameFirstMatch[2] ? Number(monthNameFirstMatch[2]) : 1
    )
  }
  let yearMonthNameMatch = dateWithoutCommas.match(/^(\d{4})\s+([a-z]+\.?)(?:\s+(\d{1,2})(?:st|nd|rd|th)?)?$/i);
  if (yearMonthNameMatch) {
    let trailingMonth = getMonthNumber(yearMonthNameMatch[2]);
    if (trailingMonth) return formatPickerDate(
      trailingMonth,
      Number(yearMonthNameMatch[1]),
      yearMonthNameMatch[3] ? Number(yearMonthNameMatch[3]) : 1
    )
  }
  let parsedDate = (0, _dayjsDefault.default)(dateText);
  if (parsedDate.isValid()) return formatPickerDate(parsedDate.month() + 1, parsedDate.year(), parsedDate.date())
}
function isCurrentEmployment(experience) {
  let isCurrent = experience?.isCurrent;
  return "boolean" == typeof isCurrent ? isCurrent : /^(true|yes)$/i.test(String(isCurrent ?? "").trim())
}
function normalizeDateFields(entry, sourceKeys, targetKeys) {
  let rawDate = getFirstFilledValue(entry, sourceKeys),
    formattedDate = formatSuccessFactorsDateForDatePicker(rawDate);
  if (formattedDate) for (let targetKey of targetKeys) entry[targetKey] = formattedDate
}
function formatAnswer(answer) {
  if (answer.education && answer.education.length > 0)
    for (let education of answer.education) {
      normalizeDateFields(
        education,
        ["Start Date", "Start", "From Date"],
        ["Start Date", "From Date", "Start"]
      ),
        normalizeDateFields(education, ["End Date", "End", "To Date"], ["End Date", "End"]);
      let obtainedDate = formatSuccessFactorsDateForDatePicker(education?.["Month, Year Obtained"]);
      obtainedDate && (education["Month, Year Obtained"] = obtainedDate),
        education?.Type && (education["Education Type"] = education.Type);
      let educationCountry = normalizeCountry(education?.Country);
      educationCountry && (education.Country = educationCountry),
        education?.State && (education["State/Province/Territory"] = education.State),
        education?.School && (education.Institution = education.School);
      let degree = getFirstFilledValue(
        education,
        ["Degree", "degree", "rawDegree", "Degree Type", "degreeType", "Accreditation", "accreditation"]
      );
      degree && !getFirstFilledValue(education, ["Degree"]) && (education.Degree = degree);
      let major = getFirstFilledValue(
        education,
        ["Major", "major", "rawMajor", "Field of Study", "fieldOfStudy", "Study", "Discipline", "discipline"]
      );
      major && !getFirstFilledValue(education, ["Major"]) && (education.Major = major);
      let completedValue = getFirstFilledValue(
          education,
          ["Completed?", "Completed", "completed", "Status", "status", "Graduated", "graduated"]
        ),
        completedAnswer = normalizeCompletedAnswer(completedValue);
      completedAnswer
        ? education["Completed?"] = completedAnswer
        : (education?.End || education?.["End Date"]) && !education?.["Completed?"] && (education["Completed?"] = "Yes"),
        education?.["School (Other)"] && (education["If other, enter School Name"] = education["School (Other)"]),
        education?.["Major (Other)"] && (education["If other, enter major"] = education["Major (Other)"])
    }
  if (answer.workExperience && answer.workExperience.length > 0)
    for (let experience of answer.workExperience) {
      isCurrentEmployment(experience)
        && (experience["End Date"] = "",
          experience.End = "",
          "To Date" in experience && (experience["To Date"] = "")),
        normalizeDateFields(
          experience,
          ["Start Date", "Start", "From Date"],
          ["Start Date", "From Date", "Start"]
        ),
        normalizeDateFields(experience, ["End Date", "End", "To Date"], ["End Date", "End"]);
      let experienceObtainedDate = formatSuccessFactorsDateForDatePicker(experience?.["Month, Year Obtained"]);
      experienceObtainedDate && (experience["Month, Year Obtained"] = experienceObtainedDate),
        experience?.Company && (experience["Company Name"] = experience.Company);
      let experienceCountry = normalizeCountry(experience?.Country);
      experienceCountry && (experience.Country = experienceCountry),
        experience
          && "isCurrent" in experience
          && undefined === getFirstFilledValue(experience, ["Is this your current position?"])
          && (experience["Is this your current position?"] = experience.isCurrent ? "Yes" : "No"),
        experience?.Industry
          ? experience["Type of Company"] = experience.Industry
          : experience?.["Company Type"] && (experience["Type of Company"] = experience["Company Type"]),
        experience?.Summary
          ? experience.Duties = experience.Summary
          : experience?.Description && (experience.Duties = experience.Description),
        experience?.State && (experience["State/Province/Territory"] = experience.State),
        experience?.Location && (experience.City = experience.Location),
        experience?.Address && (experience["Company Address"] = experience.Address),
        experience?.Phone && (experience["Company Phone"] = experience.Phone),
        experience?.Reason
          ? experience["Reason for Leaving"] = experience.Reason
          : experience?.["Leaving Reason"] && (experience["Reason for Leaving"] = experience["Leaving Reason"]),
        experience?.mayContact !== undefined
          ? experience["May we contact this previous employer?"] = experience.mayContact ? "Yes" : "No"
          : experience?.contactEmployer !== undefined
            && (experience["May we contact this previous employer?"] = experience.contactEmployer ? "Yes" : "No")
    }
  return answer
}
function shouldClearSuccessFactorsEndDate(label, experience) {
  let normalizedLabel = label.replace(/\*/g, "").replace(/:\s*$/, "").trim().toLowerCase();
  return ("end date" === normalizedLabel || "to date" === normalizedLabel) && isCurrentEmployment(experience)
}
let LOCATION_LABEL_PATTERNS = [
  [/^state(\s*\/\s*(province|territory))*$/, "state"],
  [/^city$/, "city"],
  [/^(zip|zip code|postal code|zip\s*\/\s*postal code)$/, "postCode"],
  [/^county$/, "county"]
];
function normalizeFieldLabel(label) {
  return label.replace(/\*/g, "").replace(/:\s*$/, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isEmptyAnswerValue(value) {
  return Array.isArray(value) ? value.every(item => "" === String(item ?? "").trim()) : "" === String(value ?? "").trim()
}
function applySuccessFactorsLocationFallback(formattedAnswer, location, formLabels = [], locationLabelMap = {}) {
  let regularAnswers = formattedAnswer?.regular;
  if (!regularAnswers || !location) return [];
  let filledLabels = [],
    answerLabels = Object.keys(regularAnswers),
    normalizedAnswerLabels = new Set(answerLabels.map(normalizeFieldLabel)),
    formLabelCounts = new Map;
  for (let formLabel of formLabels) {
    let normalizedFormLabel = normalizeFieldLabel(formLabel);
    formLabelCounts.set(normalizedFormLabel, (formLabelCounts.get(normalizedFormLabel) ?? 0) + 1)
  }
  for (let candidateLabel of formLabels) {
    let normalizedCandidate = normalizeFieldLabel(candidateLabel);
    1 !== formLabelCounts.get(normalizedCandidate)
      || normalizedAnswerLabels.has(normalizedCandidate)
      || (answerLabels.push(candidateLabel),
        normalizedAnswerLabels.add(normalizedCandidate))
  }
  for (let answerLabel of answerLabels) {
    let normalizedLabel = normalizeFieldLabel(answerLabel);
    if ((formLabelCounts.get(normalizedLabel) ?? 0) > 1) continue;
    let locationKey = 1 === formLabelCounts.get(normalizedLabel)
      ? Object.keys(locationLabelMap)
        .find(key => locationLabelMap[key] && normalizeFieldLabel(locationLabelMap[key]) === normalizedLabel)
      : undefined;
    if (locationKey) {
      let mappedValue = String(location[locationKey] ?? "").trim(),
        currentValue = regularAnswers[answerLabel];
      mappedValue
        && !(Array.isArray(currentValue) && 1 === currentValue.length && currentValue[0] === mappedValue)
        && (regularAnswers[answerLabel] = [mappedValue],
          filledLabels.push(answerLabel));
      continue
    }
    let matchedPattern = LOCATION_LABEL_PATTERNS.find(([pattern]) => pattern.test(normalizedLabel));
    if (!matchedPattern) continue;
    let locationValue = String(location[matchedPattern[1]] ?? "").trim();
    locationValue
      && isEmptyAnswerValue(regularAnswers[answerLabel])
      && (regularAnswers[answerLabel] = [locationValue],
        filledLabels.push(answerLabel))
  }
  return filledLabels
}
