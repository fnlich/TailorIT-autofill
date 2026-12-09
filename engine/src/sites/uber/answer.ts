import { MONTH_NAME_TO_NUMBER } from "../../constants/sites/shared";
import { PRESENT_KEYWORDS, DATE_PART_KEY_ALIASES, PHONE_KEYS, LINK_KEYS, ZIP_KEYS } from "../../constants/sites/uber";
function normalizePhoneValue(rawValue) {
  let phoneText;
  if (rawValue == null) return null;
  if (Array.isArray(rawValue) && rawValue.length > 0) phoneText = String(rawValue[0] || "").trim();else {
    if (typeof rawValue !== "string") return null;
    phoneText = rawValue.trim();
  }
  if (!phoneText) return null;
  const digits = phoneText.replace(/[^\d]/g, "");
  if (digits.length >= 7) {
    const cleanedPhone = phoneText.replace(/[^\d+]/g, "");
    return cleanedPhone && cleanedPhone.replace(/\+/g, "").length >= 7 ? cleanedPhone : phoneText;
  }
  return digits.length >= 4 ? phoneText : digits.length <= 3 && phoneText.includes("+") && !phoneText.match(/\d{4,}/) ? null : phoneText;
}
function normalizePhoneFields(regular) {
  for (const phoneKey of PHONE_KEYS) {
    const normalizedPhone = normalizePhoneValue(regular[phoneKey]);
    if (normalizedPhone === null) delete regular[phoneKey];else regular[phoneKey] = normalizedPhone;
  }
}
export function formatAnswer(answer) {
  if (!answer.regular) answer.regular = {};
  normalizePhoneFields(answer.regular);
  for (const linkKey of LINK_KEYS) {
    const linkValue = answer.regular[linkKey] ?? answer[linkKey] ?? answer[linkKey.toLowerCase()];
    const firstLinkValue = linkValue == null ? "" : Array.isArray(linkValue) ? linkValue[0] : linkValue;
    const hasLink = typeof firstLinkValue === "string" && firstLinkValue.trim() !== "";
    if (hasLink) answer.regular[linkKey] = linkValue;else delete answer.regular[linkKey];
  }
  const getFirstNonEmptyString = value => {
    const candidates = Array.isArray(value) ? value : [value];
    for (const candidate of candidates) {
      if (typeof candidate !== "string" && typeof candidate !== "number") continue;
      const text = String(candidate).trim();
      if (text) return text;
    }
    return "";
  };
  const profileData = answer.profile_data || answer.profileData;
  if (profileData && typeof profileData === "object" && !ZIP_KEYS.some(key => getFirstNonEmptyString(answer.regular[key]))) {
    for (const profileZipKey of ZIP_KEYS) if (getFirstNonEmptyString(profileData[profileZipKey]) && !getFirstNonEmptyString(answer.regular[profileZipKey])) {
      answer.regular[profileZipKey] = getFirstNonEmptyString(profileData[profileZipKey]);
      break;
    }
    for (const sectionKey in profileData) {
      const section = profileData[sectionKey];
      if (section && typeof section === "object" && !Array.isArray(section)) {
        for (const nestedZipKey of ZIP_KEYS) if (getFirstNonEmptyString(section[nestedZipKey]) && !getFirstNonEmptyString(answer.regular[nestedZipKey])) {
          answer.regular[nestedZipKey] = getFirstNonEmptyString(section[nestedZipKey]);
          break;
        }
      }
    }
  }
  let zipValue = null;
  let zipKey = null;
  for (const candidateKey of ZIP_KEYS) if (getFirstNonEmptyString(answer.regular[candidateKey])) {
    zipValue = getFirstNonEmptyString(answer.regular[candidateKey]);
    zipKey = candidateKey;
    break;
  }
  if (zipValue && zipKey) answer.regular["Zip code"] = zipValue;
  const normalizeMonth = monthText => {
    const trimmed = (monthText || "").trim();
    if (!trimmed) return "";
    if (/^\d{1,2}$/.test(trimmed)) {
      const monthNumber = Number(trimmed);
      if (monthNumber >= 1 && monthNumber <= 12) return String(monthNumber).padStart(2, "0");
    }
    const monthKey = trimmed.toLowerCase();
    return MONTH_NAME_TO_NUMBER[monthKey] || "";
  };
  const isPresentValue = value => {
    const normalized = String(value ?? "").trim().toLowerCase();
    return !!normalized && PRESENT_KEYWORDS.some(keyword => normalized === keyword);
  };
  const pickFirstValue = (record, keys) => {
    for (const key of keys) {
      const value = record?.[key];
      if (value != null) {
        if (Array.isArray(value)) {
          const firstValue = value.find(item => String(item ?? "").trim() !== "");
          if (firstValue != null) return firstValue;
          continue;
        }
        if (String(value).trim() !== "") return value;
      }
    }
    return "";
  };
  const parseDateParts = rawDate => {
    const dateText = String(rawDate ?? "").trim();
    if (!dateText) return {
      month: "",
      year: ""
    };
    if (isPresentValue(dateText)) return {
      month: "",
      year: "present"
    };
    let match = dateText.match(/^(\d{4})[\/\-.](\d{1,2})(?:[\/\-.](\d{1,2}))?(.*)$/);
    if (match) {
      const timeSuffix = match[4];
      if (timeSuffix) {
        const timeMatch = /^(?:T| )(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})?$/.exec(timeSuffix);
        if (!match[3] || !timeMatch || Number(timeMatch[1]) > 24 || Number(timeMatch[2]) > 59 || Number(timeMatch[3] || 0) > 59 || !Number.isFinite(Date.parse(dateText))) return {
          month: "",
          year: ""
        };
      }
      const year = match[1];
      const month = Number(match[2]);
      const day = Number(match[3] || 1);
      const date = new Date(0);
      return (date.setUTCFullYear(Number(year), month - 1, day), month < 1 || month > 12 || date.getUTCFullYear() !== Number(year) || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) ? {
        month: "",
        year: ""
      } : {
        year,
        month: String(month).padStart(2, "0")
      };
    }
    return (match = dateText.match(/^(\d{1,2})\s*[\/\-.]\s*(\d{4})$/)) ? Number(match[1]) >= 1 && Number(match[1]) <= 12 ? {
      month: String(match[1]).padStart(2, "0"),
      year: match[2]
    } : {
      month: "",
      year: ""
    } : /^\d+[\/\-.]\d/.test(dateText) ? {
      month: "",
      year: ""
    } : (match = dateText.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t)?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b[\s\/\-.]*?(\d{4})/i)) ? {
      month: normalizeMonth(match[1]) || "",
      year: match[2]
    } : (match = dateText.match(/(\d{4})[\s\/\-.]*\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t)?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i)) ? {
      year: match[1],
      month: normalizeMonth(match[2]) || ""
    } : (match = dateText.match(/\b(\d{4})\b/)) ? {
      year: match[1],
      month: ""
    } : {
      month: "",
      year: ""
    };
  };
  const applyEndDateAndCurrent = (record, endMonth, endYear, isCurrent, endRaw, endYearExisting, currentValue) => {
    let currentText = "";
    currentText = Array.isArray(currentValue) ? String(currentValue[0] ?? "").trim().toLowerCase() : String(currentValue ?? "").trim().toLowerCase();
    const isPresent = isCurrent === true || endYear === "present" || isPresentValue(endRaw) || isPresentValue(endYearExisting) || currentText && ["yes", "true", "1", "y"].includes(currentText);
    if (isPresent) {
      record.Current = "Yes";
      record["End Date - Month"] = "";
      record["End Date - Year"] = "";
    } else {
      record["End Date - Month"] = endMonth;
      record["End Date - Year"] = endYear;
      if (endMonth || endYear) record.Current = "No";else if (isCurrent === false) record.Current = "No";else {
        const isNotCurrent = ["no", "false", "0", "n"].includes(currentText);
        if (isNotCurrent) record.Current = "No";else delete record.Current;
      }
    }
  };
  const extractDateRange = record => {
    const startKeys = ["Start", "start", "Start Date", "startDate", "From"];
    const endKeys = ["End", "end", "End Date", "endDate", "To"];
    const startRaw = pickFirstValue(record, startKeys);
    const endRaw = pickFirstValue(record, endKeys);
    const startParts = parseDateParts(startRaw);
    const endParts = parseDateParts(endRaw);
    const startMonthValue = pickFirstValue(record, DATE_PART_KEY_ALIASES.startMonth);
    const startYearValue = pickFirstValue(record, DATE_PART_KEY_ALIASES.startYear);
    const endMonthValue = pickFirstValue(record, DATE_PART_KEY_ALIASES.endMonth);
    const endYearValue = pickFirstValue(record, DATE_PART_KEY_ALIASES.endYear);
    return {
      startMonth: startParts.month || (startMonthValue && String(startMonthValue).trim() ? normalizeMonth(String(startMonthValue)) : "") || "",
      startYear: startParts.year || (startYearValue && String(startYearValue).trim() ? String(startYearValue).trim() : "") || "",
      endMonth: endParts.month || (endMonthValue && String(endMonthValue).trim() ? normalizeMonth(String(endMonthValue)) : "") || "",
      endYear: endParts.year || (endYearValue && String(endYearValue).trim() ? String(endYearValue).trim() : "") || "",
      endRaw,
      endYearExisting: endYearValue
    };
  };
  const stripMajorFromDegree = (degree, major) => {
    if (!degree || !major) return degree;
    degree.toLowerCase().trim();
    const normalizedMajor = major.toLowerCase().trim();
    if (!normalizedMajor) return degree;
    const majorPatterns = [RegExp(`\\s+in\\s+${normalizedMajor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"), RegExp(`,\\s*${normalizedMajor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"), RegExp(`\\s+${normalizedMajor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i")];
    let cleanedDegree = degree;
    for (const pattern of majorPatterns) cleanedDegree = cleanedDegree.replace(pattern, "").trim();
    return !cleanedDegree || cleanedDegree.length < 3 ? degree : cleanedDegree;
  };
  const parseBooleanFlag = value => {
    if (typeof value === "boolean") return value;
    if (value === 1 || value === 0) return value === 1;
    if (typeof value !== "string") return null;
    const normalized = value.trim().toLowerCase();
    return !!["true", "yes", "1", "y"].includes(normalized) || !["false", "no", "0", "n"].includes(normalized) && null;
  };
  const normalizeEducationRecord = education => {
    const school = pickFirstValue(education, ["School", "school", "schoolName", "School Name", "Institution", "Institution Name", "University", "College"]);
    const degree = pickFirstValue(education, ["Degree", "degree"]);
    const major = pickFirstValue(education, ["Major", "major", "Field Of Study", "fieldOfStudy", "Study", "study", "Discipline", "discipline"]);
    const currentValue = pickFirstValue(education, ["Current", "current", "isCurrent", "Is Current"]);
    const isCurrent = parseBooleanFlag(education.isCurrent);
    const dateRange = extractDateRange(education);
    const cleanedDegree = stripMajorFromDegree(String(degree || "").trim(), String(major || "").trim());
    const trimmedMajor = String(major || "").trim();
    education.School = String(school || "").trim();
    education.Degree = cleanedDegree;
    education.Major = trimmedMajor;
    education["Start Date - Month"] = dateRange.startMonth;
    education["Start Date - Year"] = dateRange.startYear;
    applyEndDateAndCurrent(education, dateRange.endMonth, dateRange.endYear, isCurrent, dateRange.endRaw, dateRange.endYearExisting, currentValue);
  };
  const normalizeEmploymentRecord = employment => {
    const company = pickFirstValue(employment, ["Company", "company", "companyName", "Employer"]);
    const position = pickFirstValue(employment, ["Position", "position", "title", "Title"]);
    const description = pickFirstValue(employment, ["jobDescriptions", "Job Description", "jobDescription", "Description (optional)", "Description", "description"]);
    const currentValue = pickFirstValue(employment, ["Current", "current", "isCurrent", "Is Current"]);
    const isCurrent = parseBooleanFlag(employment.isCurrent);
    const dateRange = extractDateRange(employment);
    employment.Company = String(company || "").trim();
    employment.Position = String(position || "").trim();
    employment["Description (optional)"] = String(description || "").trim();
    delete employment.jobDescriptions;
    delete employment["Job Description"];
    delete employment.jobDescription;
    employment["Start Date - Month"] = dateRange.startMonth;
    employment["Start Date - Year"] = dateRange.startYear;
    applyEndDateAndCurrent(employment, dateRange.endMonth, dateRange.endYear, isCurrent, dateRange.endRaw, dateRange.endYearExisting, currentValue);
  };
  if (Array.isArray(answer.education)) answer.education.forEach(education => {
    if (education && typeof education === "object") normalizeEducationRecord(education);
  });
  if (Array.isArray(answer.workExperience)) answer.workExperience.forEach(employment => {
    if (employment && typeof employment === "object") normalizeEmploymentRecord(employment);
  });
  return answer;
}
export function inferRepeatingCountFromRegular(regular, prefix, baseKeys, maxCount = 20) {
  const record = regular || {};
  let maxIndex = 0;
  const indexPattern = RegExp(`^${prefix}\\s+(\\d+)\\s+`);
  for (const key of Object.keys(record)) {
    const match = key.match(indexPattern);
    if (match) {
      const index = Number(match[1]);
      if (Number.isFinite(index) && index > maxIndex) maxIndex = index;
    }
  }
  let maxArrayLength = 0;
  let hasValue = false;
  for (const baseKey of baseKeys) {
    const value = record[baseKey];
    if (value != null && value !== "") {
      hasValue = true;
      if (Array.isArray(value)) maxArrayLength = Math.max(maxArrayLength, value.length);
    }
  }
  const count = Math.max(maxIndex, maxArrayLength, hasValue && maxIndex === 0 && maxArrayLength === 0 ? 1 : 0);
  return Math.min(count, maxCount);
}
export function buildRepeatingGroupRecordsFromRegular(regular, prefix, fieldMappings) {
  const record = regular || {};
  const baseKeys = fieldMappings.map(mapping => mapping.baseKey);
  const count = inferRepeatingCountFromRegular(record, prefix, baseKeys, 30);
  if (count <= 0) return [];
  const getValueAt = (baseKey, index) => {
    const indexedKey = baseKey.replace(RegExp(`^${prefix}\\s+`), () => `${prefix} ${index + 1} `);
    const indexedValue = record[indexedKey];
    if (indexedValue != null) return String(Array.isArray(indexedValue) ? indexedValue[0] ?? "" : indexedValue).trim();
    const baseValue = record[baseKey];
    return Array.isArray(baseValue) ? String(baseValue[index] ?? "").trim() : index > 0 ? "" : String(baseValue ?? "").trim();
  };
  const records = [];
  for (let i = 0; i < count; i++) {
    const entry = {};
    let hasValue = false;
    for (const mapping of fieldMappings) {
      const value = getValueAt(mapping.baseKey, i);
      entry[mapping.recordKey] = value;
      if (value) hasValue = true;
    }
    if (hasValue) records.push(entry);
  }
  return records;
}
export function buildEmploymentRecordsFromRegular(regular) {
  return buildRepeatingGroupRecordsFromRegular(regular, "Experience", [{
    baseKey: "Experience Company",
    recordKey: "Company"
  }, {
    baseKey: "Experience Position",
    recordKey: "Position"
  }, {
    baseKey: "Experience Description (optional)",
    recordKey: "Description (optional)"
  }, {
    baseKey: "Experience Current",
    recordKey: "Current"
  }, {
    baseKey: "Experience Start Date - Month",
    recordKey: "Start Date - Month"
  }, {
    baseKey: "Experience Start Date - Year",
    recordKey: "Start Date - Year"
  }, {
    baseKey: "Experience End Date - Month",
    recordKey: "End Date - Month"
  }, {
    baseKey: "Experience End Date - Year",
    recordKey: "End Date - Year"
  }]);
}
export function buildEducationRecordsFromRegular(regular) {
  return buildRepeatingGroupRecordsFromRegular(regular, "Education", [{
    baseKey: "Education School",
    recordKey: "School"
  }, {
    baseKey: "Education Degree",
    recordKey: "Degree"
  }, {
    baseKey: "Education Major (optional)",
    recordKey: "Major"
  }, {
    baseKey: "Education Current",
    recordKey: "Current"
  }, {
    baseKey: "Education Start Date - Month",
    recordKey: "Start Date - Month"
  }, {
    baseKey: "Education Start Date - Year",
    recordKey: "Start Date - Year"
  }, {
    baseKey: "Education End Date - Month",
    recordKey: "End Date - Month"
  }, {
    baseKey: "Education End Date - Year",
    recordKey: "End Date - Year"
  }]);
}
function isEmptyValue(value) {
  return !!(value == null || typeof value === "string" && value.trim() === "" || Array.isArray(value) && (value.length === 0 || value.length === 1 && (value[0] === undefined || value[0] === null || String(value[0]).trim() === "")));
}
export function findLinksValueInRecord(label, record) {
  if (!record || !label) return null;
  const lowerLabel = label.toLowerCase();
  let linkValue = null;
  return (lowerLabel.includes("linkedin") ? linkValue = record.LinkedIn ?? record.Linkedin ?? record.linkedin ?? record["LinkedIn URL"] ?? record["LinkedIn Profile"] ?? record.linkedInURL ?? record.linkedin_url ?? null : lowerLabel.includes("github") ? linkValue = record.Github ?? record.GitHub ?? record.github ?? record["GitHub URL"] ?? record["Github URL"] ?? record.githubURL ?? record.github_url ?? null : lowerLabel.includes("portfolio") && (linkValue = record.Portfolio ?? record.portfolio ?? record["Portfolio URL"] ?? record["Portfolio Website"] ?? record.otherURL ?? record.other_url ?? null), isEmptyValue(linkValue)) ? null : linkValue;
}
