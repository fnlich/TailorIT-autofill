var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer),
  parcelHelpers.export(
    exports,
    "inferRepeatingCountFromRegular",
    () => inferRepeatingCountFromRegular
  ),
  parcelHelpers.export(
    exports,
    "buildRepeatingGroupRecordsFromRegular",
    () => buildRepeatingGroupRecordsFromRegular
  ),
  parcelHelpers.export(
    exports,
    "buildEmploymentRecordsFromRegular",
    () => buildEmploymentRecordsFromRegular
  ),
  parcelHelpers.export(
    exports,
    "buildEducationRecordsFromRegular",
    () => buildEducationRecordsFromRegular
  ),
  parcelHelpers.export(exports, "findLinksValueInRecord", () => findLinksValueInRecord);
let MONTH_NAME_TO_NUMBER = {
    jan: "01",
    january: "01",
    feb: "02",
    february: "02",
    mar: "03",
    march: "03",
    apr: "04",
    april: "04",
    may: "05",
    jun: "06",
    june: "06",
    jul: "07",
    july: "07",
    aug: "08",
    august: "08",
    sep: "09",
    sept: "09",
    september: "09",
    oct: "10",
    october: "10",
    nov: "11",
    november: "11",
    dec: "12",
    december: "12"
  },
  PRESENT_KEYWORDS = [
    "present", "current", "now", "till now", "to present", "to-present", "to current", "to-current",
    "to now", "to-now", "-present"
  ],
  DATE_PART_KEY_ALIASES = {
    startMonth: ["Start Date - Month", "Start date month", "Start Month", "startMonth", "start_month"],
    startYear: ["Start Date - Year", "Start date year", "Start Year", "startYear", "start_year"],
    endMonth: ["End Date - Month", "End date month", "End Month", "endMonth", "end_month"],
    endYear: ["End Date - Year", "End date year", "End Year", "endYear", "end_year"]
  };
function normalizePhoneValue(rawValue) {
  let phoneText;
  if (null == rawValue) return null;
  if (Array.isArray(rawValue) && rawValue.length > 0) phoneText = String(rawValue[0] || "").trim();
  else {
    if ("string" != typeof rawValue) return null;
    phoneText = rawValue.trim()
  }
  if (!phoneText) return null;
  let digits = phoneText.replace(/[^\d]/g, "");
  if (digits.length >= 7) {
    let cleanedPhone = phoneText.replace(/[^\d+]/g, "");
    return cleanedPhone && cleanedPhone.replace(/\+/g, "").length >= 7 ? cleanedPhone : phoneText
  }
  return digits.length >= 4
    ? phoneText
    : digits.length <= 3 && phoneText.includes("+") && !phoneText.match(/\d{4,}/) ? null : phoneText
}
function normalizePhoneFields(regular) {
  let phoneKeys = ["Mobile phone number", "Phone", "Mobile", "Phone number"];
  for (let phoneKey of phoneKeys) {
    let normalizedPhone = normalizePhoneValue(regular[phoneKey]);
    null === normalizedPhone ? delete regular[phoneKey] : regular[phoneKey] = normalizedPhone
  }
}
function formatAnswer(answer) {
  answer.regular || (answer.regular = {}),
    normalizePhoneFields(answer.regular);
  let linkKeys = ["LinkedIn", "Github", "Portfolio"];
  for (let linkKey of linkKeys) {
    let linkValue = answer.regular[linkKey] ?? answer[linkKey] ?? answer[linkKey.toLowerCase()],
      firstLinkValue = null == linkValue ? "" : Array.isArray(linkValue) ? linkValue[0] : linkValue,
      hasLink = "string" == typeof firstLinkValue && "" !== firstLinkValue.trim();
    hasLink ? answer.regular[linkKey] = linkValue : delete answer.regular[linkKey]
  }
  let zipKeys = ["Zip code", "Zip Code", "ZIP code", "ZIP Code", "zipcode", "zip_code", "Zip", "zip"],
    getFirstNonEmptyString = value => {
      let candidates = Array.isArray(value) ? value : [value];
      for (let candidate of candidates) {
        if ("string" != typeof candidate && "number" != typeof candidate) continue;
        let text = String(candidate).trim();
        if (text) return text
      }
      return ""
    },
    profileData = answer.profile_data || answer.profileData;
  if (profileData && "object" == typeof profileData && !zipKeys.some(key => getFirstNonEmptyString(answer.regular[key]))) {
    for (let profileZipKey of zipKeys)
      if (getFirstNonEmptyString(profileData[profileZipKey]) && !getFirstNonEmptyString(answer.regular[profileZipKey])) {
        answer.regular[profileZipKey] = getFirstNonEmptyString(profileData[profileZipKey]);
        break
      }
    for (let sectionKey in profileData) {
      let section = profileData[sectionKey];
      if (section && "object" == typeof section && !Array.isArray(section)) {
        for (let nestedZipKey of zipKeys)
          if (getFirstNonEmptyString(section[nestedZipKey]) && !getFirstNonEmptyString(answer.regular[nestedZipKey])) {
            answer.regular[nestedZipKey] = getFirstNonEmptyString(section[nestedZipKey]);
            break
          }
      }
    }
  }
  let zipValue = null, zipKey = null;
  for (let candidateKey of zipKeys)
    if (getFirstNonEmptyString(answer.regular[candidateKey])) {
      zipValue = getFirstNonEmptyString(answer.regular[candidateKey]),
        zipKey = candidateKey;
      break
    }
  zipValue && zipKey && (answer.regular["Zip code"] = zipValue);
  let normalizeMonth = monthText => {
      let trimmed = (monthText || "").trim();
      if (!trimmed) return "";
      if (/^\d{1,2}$/.test(trimmed)) {
        let monthNumber = Number(trimmed);
        if (monthNumber >= 1 && monthNumber <= 12) return String(monthNumber).padStart(2, "0")
      }
      let monthKey = trimmed.toLowerCase();
      return MONTH_NAME_TO_NUMBER[monthKey] || ""
    },
    isPresentValue = value => {
      let normalized = String(value ?? "").trim().toLowerCase();
      return !!normalized && PRESENT_KEYWORDS.some(keyword => normalized === keyword)
    },
    pickFirstValue = (record, keys) => {
      for (let key of keys) {
        let value = record?.[key];
        if (null != value) {
          if (Array.isArray(value)) {
            let firstValue = value.find(item => "" !== String(item ?? "").trim());
            if (null != firstValue) return firstValue;
            continue
          }
          if ("" !== String(value).trim()) return value
        }
      }
      return ""
    },
    parseDateParts = rawDate => {
      let dateText = String(rawDate ?? "").trim();
      if (!dateText) return { month: "", year: "" };
      if (isPresentValue(dateText)) return { month: "", year: "present" };
      let match = dateText.match(/^(\d{4})[\/\-.](\d{1,2})(?:[\/\-.](\d{1,2}))?(.*)$/);
      if (match) {
        let timeSuffix = match[4];
        if (timeSuffix) {
          let timeMatch = /^(?:T| )(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})?$/.exec(timeSuffix);
          if (!match[3]
            || !timeMatch
            || Number(timeMatch[1]) > 24
            || Number(timeMatch[2]) > 59
            || Number(timeMatch[3] || 0) > 59
            || !Number.isFinite(Date.parse(dateText)))
            return { month: "", year: "" }
        }
        let year = match[1],
          month = Number(match[2]),
          day = Number(match[3] || 1),
          date = new Date(0);
        return (date.setUTCFullYear(Number(year), month - 1, day),
          month < 1 || month > 12 || date.getUTCFullYear() !== Number(year) || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day)
          ? { month: "", year: "" }
          : { year: year, month: String(month).padStart(2, "0") }
      }
      return (match = dateText.match(/^(\d{1,2})\s*[\/\-.]\s*(\d{4})$/))
        ? Number(match[1]) >= 1 && 12 >= Number(match[1])
          ? { month: String(match[1]).padStart(2, "0"), year: match[2] }
          : { month: "", year: "" }
        : /^\d+[\/\-.]\d/.test(dateText)
          ? { month: "", year: "" }
          : (match = dateText.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t)?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b[\s\/\-.]*?(\d{4})/i))
            ? { month: normalizeMonth(match[1]) || "", year: match[2] }
            : (match = dateText.match(/(\d{4})[\s\/\-.]*\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t)?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i))
              ? { year: match[1], month: normalizeMonth(match[2]) || "" }
              : (match = dateText.match(/\b(\d{4})\b/)) ? { year: match[1], month: "" } : { month: "", year: "" }
    },
    applyEndDateAndCurrent = (record, endMonth, endYear, isCurrent, endRaw, endYearExisting, currentValue) => {
      let currentText = "";
      currentText = Array.isArray(currentValue)
        ? String(currentValue[0] ?? "").trim().toLowerCase()
        : String(currentValue ?? "").trim().toLowerCase();
      let isPresent = true === isCurrent
        || "present" === endYear
        || isPresentValue(endRaw)
        || isPresentValue(endYearExisting)
        || currentText && ["yes", "true", "1", "y"].includes(currentText);
      if (isPresent) record.Current = "Yes",
        record["End Date - Month"] = "",
        record["End Date - Year"] = "";
      else if (record["End Date - Month"] = endMonth,
        record["End Date - Year"] = endYear,
        endMonth || endYear) record.Current = "No";
      else if (false === isCurrent) record.Current = "No";
      else {
        let isNotCurrent = ["no", "false", "0", "n"].includes(currentText);
        isNotCurrent ? record.Current = "No" : delete record.Current
      }
    },
    extractDateRange = record => {
      let startKeys = ["Start", "start", "Start Date", "startDate", "From"],
        endKeys = ["End", "end", "End Date", "endDate", "To"],
        startRaw = pickFirstValue(record, startKeys),
        endRaw = pickFirstValue(record, endKeys),
        startParts = parseDateParts(startRaw),
        endParts = parseDateParts(endRaw),
        startMonthValue = pickFirstValue(record, DATE_PART_KEY_ALIASES.startMonth),
        startYearValue = pickFirstValue(record, DATE_PART_KEY_ALIASES.startYear),
        endMonthValue = pickFirstValue(record, DATE_PART_KEY_ALIASES.endMonth),
        endYearValue = pickFirstValue(record, DATE_PART_KEY_ALIASES.endYear);
      return {
        startMonth: startParts.month
          || (startMonthValue && String(startMonthValue).trim() ? normalizeMonth(String(startMonthValue)) : "")
          || "",
        startYear: startParts.year || (startYearValue && String(startYearValue).trim() ? String(startYearValue).trim() : "") || "",
        endMonth: endParts.month || (endMonthValue && String(endMonthValue).trim() ? normalizeMonth(String(endMonthValue)) : "") || "",
        endYear: endParts.year || (endYearValue && String(endYearValue).trim() ? String(endYearValue).trim() : "") || "",
        endRaw: endRaw,
        endYearExisting: endYearValue
      }
    },
    stripMajorFromDegree = (degree, major) => {
      if (!degree || !major) return degree;
      degree.toLowerCase().trim();
      let normalizedMajor = major.toLowerCase().trim();
      if (!normalizedMajor) return degree;
      let majorPatterns = [
          RegExp(`\\s+in\\s+${normalizedMajor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"),
          RegExp(`,\\s*${normalizedMajor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"),
          RegExp(`\\s+${normalizedMajor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i")
        ],
        cleanedDegree = degree;
      for (let pattern of majorPatterns) cleanedDegree = cleanedDegree.replace(pattern, "").trim();
      return !cleanedDegree || cleanedDegree.length < 3 ? degree : cleanedDegree
    },
    parseBooleanFlag = value => {
      if ("boolean" == typeof value) return value;
      if (1 === value || 0 === value) return 1 === value;
      if ("string" != typeof value) return null;
      let normalized = value.trim().toLowerCase();
      return !!["true", "yes", "1", "y"].includes(normalized) || !["false", "no", "0", "n"].includes(normalized) && null
    },
    normalizeEducationRecord = education => {
      let school = pickFirstValue(education, [
          "School", "school", "schoolName", "School Name", "Institution", "Institution Name", "University",
          "College"
        ]),
        degree = pickFirstValue(education, ["Degree", "degree"]),
        major = pickFirstValue(
          education,
          ["Major", "major", "Field Of Study", "fieldOfStudy", "Study", "study", "Discipline", "discipline"]
        ),
        currentValue = pickFirstValue(education, ["Current", "current", "isCurrent", "Is Current"]),
        isCurrent = parseBooleanFlag(education.isCurrent),
        dateRange = extractDateRange(education),
        cleanedDegree = stripMajorFromDegree(String(degree || "").trim(), String(major || "").trim()),
        trimmedMajor = String(major || "").trim();
      education.School = String(school || "").trim(),
        education.Degree = cleanedDegree,
        education.Major = trimmedMajor,
        education["Start Date - Month"] = dateRange.startMonth,
        education["Start Date - Year"] = dateRange.startYear,
        applyEndDateAndCurrent(
          education,
          dateRange.endMonth,
          dateRange.endYear,
          isCurrent,
          dateRange.endRaw,
          dateRange.endYearExisting,
          currentValue
        )
    },
    normalizeEmploymentRecord = employment => {
      let company = pickFirstValue(employment, ["Company", "company", "companyName", "Employer"]),
        position = pickFirstValue(employment, ["Position", "position", "title", "Title"]),
        description = pickFirstValue(employment, [
          "jobDescriptions", "Job Description", "jobDescription", "Description (optional)", "Description",
          "description"
        ]),
        currentValue = pickFirstValue(employment, ["Current", "current", "isCurrent", "Is Current"]),
        isCurrent = parseBooleanFlag(employment.isCurrent),
        dateRange = extractDateRange(employment);
      employment.Company = String(company || "").trim(),
        employment.Position = String(position || "").trim(),
        employment["Description (optional)"] = String(description || "").trim(),
        delete employment.jobDescriptions,
        delete employment["Job Description"],
        delete employment.jobDescription,
        employment["Start Date - Month"] = dateRange.startMonth,
        employment["Start Date - Year"] = dateRange.startYear,
        applyEndDateAndCurrent(
          employment,
          dateRange.endMonth,
          dateRange.endYear,
          isCurrent,
          dateRange.endRaw,
          dateRange.endYearExisting,
          currentValue
        )
    };
  return Array.isArray(answer.education)
    && answer.education.forEach(education => {
      education && "object" == typeof education && normalizeEducationRecord(education)
    }),
    Array.isArray(answer.workExperience)
      && answer.workExperience.forEach(employment => {
        employment && "object" == typeof employment && normalizeEmploymentRecord(employment)
      }),
    answer
}
function inferRepeatingCountFromRegular(regular, prefix, baseKeys, maxCount = 20) {
  let record = regular || {},
    maxIndex = 0,
    indexPattern = RegExp(`^${prefix}\\s+(\\d+)\\s+`);
  for (let key of Object.keys(record)) {
    let match = key.match(indexPattern);
    if (match) {
      let index = Number(match[1]);
      Number.isFinite(index) && index > maxIndex && (maxIndex = index)
    }
  }
  let maxArrayLength = 0, hasValue = false;
  for (let baseKey of baseKeys) {
    let value = record[baseKey];
    null != value
      && "" !== value
      && (hasValue = true,
        Array.isArray(value) && (maxArrayLength = Math.max(maxArrayLength, value.length)))
  }
  let count = Math.max(maxIndex, maxArrayLength, hasValue && 0 === maxIndex && 0 === maxArrayLength ? 1 : 0);
  return Math.min(count, maxCount)
}
function buildRepeatingGroupRecordsFromRegular(regular, prefix, fieldMappings) {
  let record = regular || {},
    baseKeys = fieldMappings.map(mapping => mapping.baseKey),
    count = inferRepeatingCountFromRegular(record, prefix, baseKeys, 30);
  if (count <= 0) return [];
  let getValueAt = (baseKey, index) => {
      let indexedKey = baseKey.replace(RegExp(`^${prefix}\\s+`), () => `${prefix} ${index + 1} `),
        indexedValue = record[indexedKey];
      if (null != indexedValue) return String(Array.isArray(indexedValue) ? indexedValue[0] ?? "" : indexedValue).trim();
      let baseValue = record[baseKey];
      return Array.isArray(baseValue) ? String(baseValue[index] ?? "").trim() : index > 0 ? "" : String(baseValue ?? "").trim()
    },
    records = [];
  for (let i = 0; i < count; i++) {
    let entry = {}, hasValue = false;
    for (let mapping of fieldMappings) {
      let value = getValueAt(mapping.baseKey, i);
      entry[mapping.recordKey] = value, value && (hasValue = true)
    }
    hasValue && records.push(entry)
  }
  return records
}
function buildEmploymentRecordsFromRegular(regular) {
  return buildRepeatingGroupRecordsFromRegular(regular, "Experience", [
    { baseKey: "Experience Company", recordKey: "Company" },
    { baseKey: "Experience Position", recordKey: "Position" },
    {
      baseKey: "Experience Description (optional)",
      recordKey: "Description (optional)"
    },
    { baseKey: "Experience Current", recordKey: "Current" },
    { baseKey: "Experience Start Date - Month", recordKey: "Start Date - Month" },
    { baseKey: "Experience Start Date - Year", recordKey: "Start Date - Year" },
    { baseKey: "Experience End Date - Month", recordKey: "End Date - Month" },
    { baseKey: "Experience End Date - Year", recordKey: "End Date - Year" }
  ])
}
function buildEducationRecordsFromRegular(regular) {
  return buildRepeatingGroupRecordsFromRegular(regular, "Education", [
    { baseKey: "Education School", recordKey: "School" },
    { baseKey: "Education Degree", recordKey: "Degree" },
    { baseKey: "Education Major (optional)", recordKey: "Major" },
    { baseKey: "Education Current", recordKey: "Current" },
    { baseKey: "Education Start Date - Month", recordKey: "Start Date - Month" },
    { baseKey: "Education Start Date - Year", recordKey: "Start Date - Year" },
    { baseKey: "Education End Date - Month", recordKey: "End Date - Month" },
    { baseKey: "Education End Date - Year", recordKey: "End Date - Year" }
  ])
}
function isEmptyValue(value) {
  return !!(null == value
    || "string" == typeof value && "" === value.trim()
    || Array.isArray(value)
      && (0 === value.length || 1 === value.length && (undefined === value[0] || null === value[0] || "" === String(value[0]).trim())))
}
function findLinksValueInRecord(label, record) {
  if (!record || !label) return null;
  let lowerLabel = label.toLowerCase(), linkValue = null;
  return (lowerLabel.includes("linkedin")
    ? linkValue = record.LinkedIn
      ?? record.Linkedin
      ?? record.linkedin
      ?? record["LinkedIn URL"]
      ?? record["LinkedIn Profile"]
      ?? record.linkedInURL
      ?? record.linkedin_url
      ?? null
    : lowerLabel.includes("github")
      ? linkValue = record.Github
        ?? record.GitHub
        ?? record.github
        ?? record["GitHub URL"]
        ?? record["Github URL"]
        ?? record.githubURL
        ?? record.github_url
        ?? null
      : lowerLabel.includes("portfolio")
        && (linkValue = record.Portfolio
          ?? record.portfolio
          ?? record["Portfolio URL"]
          ?? record["Portfolio Website"]
          ?? record.otherURL
          ?? record.other_url
          ?? null),
    isEmptyValue(linkValue))
    ? null
    : linkValue
}
