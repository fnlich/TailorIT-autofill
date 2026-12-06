var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "parseTaleoDateValue", () => parseTaleoDateValue),
  parcelHelpers.export(
    exports,
    "formatClassicTaleoDateValue",
    () => formatClassicTaleoDateValue
  ),
  parcelHelpers.export(
    exports,
    "formatTaleoDatepickerInputValue",
    () => formatTaleoDatepickerInputValue
  ),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _phoneCountryCode = require("~core/phone-country-code");
function normalizeTaleoCountry(country) {
  let normalizedCountry = String(country ?? "").trim().toLowerCase();
  return normalizedCountry
    ? "canada" === normalizedCountry || "ca" === normalizedCountry
      ? "Canada"
      : "united states" === normalizedCountry
        || "united states of america" === normalizedCountry
        || "usa" === normalizedCountry
        || "us" === normalizedCountry
        ? "United States"
        : ""
    : ""
}
function parseTaleoDateValue(value) {
  let text = String(value ?? "").trim();
  if (!text) return null;
  let isoMatch = /^(\d{4})(?:[-/](\d{1,2})(?:[-/](\d{1,2}))?)?(?:$|(?=[T\s]))/.exec(text),
    slashDateMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:$|(?=\s))/.exec(text),
    monthFirstMatch = /^([a-z]+\.?)\s+(\d{1,2}),?\s+(\d{4})(?:$|(?=\s))/i.exec(text),
    dayFirstMatch = /^(\d{1,2})\s+([a-z]+\.?),?\s+(\d{4})(?:$|(?=\s))/i.exec(text),
    monthNames = [
      "january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
      "november", "december"
    ],
    getMonthNumber = monthText => {
      let normalizedMonth = monthText.toLowerCase().replace(/\.$/, "");
      return monthNames.findIndex(monthName => normalizedMonth === monthName
          || normalizedMonth === monthName.slice(0, 3)
          || "september" === monthName && "sept" === normalizedMonth)
        + 1
    },
    dateParts = isoMatch
      ? [Number(isoMatch[1]), Number(isoMatch[2] || 1), Number(isoMatch[3] || 1)]
      : slashDateMatch
        ? [Number(slashDateMatch[3]), Number(slashDateMatch[1]), Number(slashDateMatch[2])]
        : monthFirstMatch
          ? [Number(monthFirstMatch[3]), getMonthNumber(monthFirstMatch[1]), Number(monthFirstMatch[2])]
          : dayFirstMatch ? [Number(dayFirstMatch[3]), getMonthNumber(dayFirstMatch[2]), Number(dayFirstMatch[1])] : null;
  if (dateParts) {
    let[year, month, day] = dateParts,
      parsedDate = (0, _dayjsDefault.default)(`${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
    if (!parsedDate.isValid() || parsedDate.year() !== year || parsedDate.month() + 1 !== month || parsedDate.date() !== day) return null;
    let resultDate = isoMatch && /^\d{4}(?:[-/]\d{1,2}){0,2}$/.test(text) ? parsedDate : (0, _dayjsDefault.default)(text);
    return resultDate.isValid() ? resultDate : null
  }
  let fallbackDate = (0, _dayjsDefault.default)(text);
  return fallbackDate.isValid() ? fallbackDate : null
}
function formatClassicTaleoDateValue(value) {
  let text = String(value ?? "").trim();
  if (!text) return "";
  let parsedDate = parseTaleoDateValue(text);
  return parsedDate ? parsedDate.format("MMM D, YYYY") : ""
}
function formatTaleoDatepickerInputValue(value) {
  let text = String(value ?? "").trim();
  if (!text) return "";
  let parsedDate = parseTaleoDateValue(text);
  return parsedDate ? parsedDate.format("MM/DD/YYYY") : ""
}
function addWorkExperienceDateParts(workExperience) {
  return Array.isArray(workExperience)
    ? workExperience.map(experience => {
      let entry = { ...experience },
        startDate = String(entry.Start ?? entry["Start Date"] ?? "").trim();
      if (startDate && !entry.Start && (entry.Start = startDate), startDate) {
        let parsedStart = parseTaleoDateValue(startDate);
        parsedStart?.isValid()
          && (entry["Date From Month"] = [parsedStart.format("MMMM")],
            entry["Date From Year"] = [parsedStart.format("YYYY")])
      }
      let endDate = String(entry.End ?? entry["End Date"] ?? "").trim();
      if (endDate && !entry.End && (entry.End = endDate), endDate) {
        let parsedEnd = parseTaleoDateValue(endDate);
        parsedEnd?.isValid()
          && (entry["Date To Month"] = [parsedEnd.format("MMMM")],
            entry["Date To Year"] = [parsedEnd.format("YYYY")])
      }
      return entry
    })
    : []
}
function formatClassicEducation(educationList) {
  if (!Array.isArray(educationList)) return [];
  let getSchoolType = education => {
    let degree = String(education["Education Level"] || education["Highest Degree Achieved"] || education.Degree || education.rawDegree || "")
      .trim()
      .toLowerCase();
    return degree
      ? degree.includes("master")
        || degree.includes("mba")
        || degree.includes("doctor")
        || degree.includes("phd")
        || /\b(?:post)?graduate\b/.test(degree)
        ? "Graduate Schools"
        : degree.includes("technical") || degree.includes("trade")
          ? "Technical or Vocational Schools"
          : degree.includes("high school") || degree.includes("ged")
            ? "High School or GED"
            : "Undergraduate Colleges or Universities"
      : ""
  };
  return educationList.map(education => {
    let entry = { ...education };
    return entry.Institution || (entry.Institution = entry.School || entry["School Name"] || ""),
      entry["Field of Study/Major"]
        || (entry["Field of Study/Major"] = entry["Major Field of Study"] || entry.Study || entry.Program || entry.rawMajor || ""),
      entry["Major Field of Study"]
        || (entry["Major Field of Study"] = entry["Field of Study/Major"] || entry.Study || entry.Program || entry.rawMajor || ""),
      entry.Study
        || (entry.Study = entry["Major Field of Study"] || entry["Field of Study/Major"] || entry.Program || entry.rawMajor || ""),
      entry["Education Level"] || (entry["Education Level"] = entry["Highest Degree Achieved"] || entry.Degree || ""),
      entry["Type of School"] || (entry["Type of School"] = getSchoolType(entry)),
      entry
  })
}
function formatClassicWorkExperience(workExperience) {
  return Array.isArray(workExperience)
    ? workExperience.map(experience => {
      let entry = { ...experience };
      return entry["Employer Name"] || (entry["Employer Name"] = entry.Employer || entry["Company Name"] || entry.Company || ""),
        entry["Company Name"] || (entry["Company Name"] = entry.Company || entry.Employer || entry["Employer Name"] || ""),
        entry["Position Title"] || (entry["Position Title"] = entry.Title || entry["Job Title"] || entry.jobTitle || ""),
        entry.Title || (entry.Title = entry["Position Title"] || entry["Job Title"] || entry.jobTitle || ""),
        !entry.State && entry["State/Province"] && (entry.State = entry["State/Province"]),
        !entry["State/Province"] && entry.State && (entry["State/Province"] = entry.State),
        !entry["Supervisor's Name"]
          && entry["Direct Supervisor"]
          && (entry["Supervisor's Name"] = entry["Direct Supervisor"]),
        !entry["Direct Supervisor"]
          && entry["Supervisor's Name"]
          && (entry["Direct Supervisor"] = entry["Supervisor's Name"]),
        !entry["Company Phone"] && entry.Phone && (entry["Company Phone"] = entry.Phone),
        entry["Summary of experience including special training/skills/qualifications you have used in the performance of this job"]
          || (entry["Summary of experience including special training/skills/qualifications you have used in the performance of this job"] = entry.jobDescriptions || entry.Achievements || entry["Duties and Responsibilities"] || entry["Job Duties"] || ""),
        entry.jobDescriptions
          || (entry.jobDescriptions = entry["Summary of experience including special training/skills/qualifications you have used in the performance of this job"]
            || entry.Achievements
            || entry["Duties and Responsibilities"]
            || entry["Job Duties"]
            || ""),
        entry
    })
    : []
}
function formatCwsEducation(educationList) {
  return Array.isArray(educationList)
    ? educationList.map(education => {
      let entry = { ...education };
      entry["Field of Study/Major"]
        || (entry["Field of Study/Major"] = entry["Field of study"] || entry.Study || entry.Program || entry.rawMajor || "");
      let degree = entry["Degree or Certificate"] || entry["Highest Degree Achieved"] || entry.Degree || "";
      return entry["Education Level"] || (entry["Education Level"] = degree),
        entry["Highest Degree Achieved"] || (entry["Highest Degree Achieved"] = degree),
        entry
    })
    : []
}
function formatCwsWorkExperience(workExperience) {
  return Array.isArray(workExperience)
    ? workExperience.map(experience => {
      let entry = { ...experience };
      return entry.Title || (entry.Title = entry["Position Title"] || entry["Job Title"] || entry.jobTitle || ""),
        entry["Job Title"] || (entry["Job Title"] = entry["Position Title"] || entry.Title || entry.jobTitle || ""),
        entry.jobTitle || (entry.jobTitle = entry["Position Title"] || entry.Title || entry["Job Title"] || ""),
        entry["Position Title"] || (entry["Position Title"] = entry.Title || entry["Job Title"] || entry.jobTitle || ""),
        entry["Reason For Leaving"]
          && !entry["Reason for Leaving"]
          && (entry["Reason for Leaving"] = entry["Reason For Leaving"]),
        entry["Reason for Leaving"]
          && !entry["Reason For Leaving"]
          && (entry["Reason For Leaving"] = entry["Reason for Leaving"]),
        entry.Description
          || (entry.Description = entry.jobDescriptions
            || entry["Summary of experience including special training/skills/qualifications you have used in the performance of this job"]
            || entry["Duties and Responsibilities"]
            || entry["Job Duties"]
            || ""),
        entry["Company City State"]
          || (entry["Company City State"] = entry.City || entry["State/Province"] || entry.State || ""),
        entry
    })
    : []
}
function formatAnswer(answer, typeIndex = 0) {
  let formattedAnswer = {
      ...answer,
      education: 1 === typeIndex
        ? formatClassicEducation(answer.education)
        : 2 === typeIndex ? formatCwsEducation(answer.education) : answer.education,
      workExperience: addWorkExperienceDateParts(1 === typeIndex
        ? formatClassicWorkExperience(answer.workExperience)
        : 2 === typeIndex ? formatCwsWorkExperience(answer.workExperience) : answer.workExperience),
      regular: { ...answer.regular || {} }
    },
    normalizedCountry = normalizeTaleoCountry(formattedAnswer.country);
  if (normalizedCountry) {
    formattedAnswer.country = normalizedCountry;
    let countryKeys = Object.keys(formattedAnswer.regular).filter(key => "country" === key.trim().toLowerCase());
    if (countryKeys.length > 0) for (let countryKey of countryKeys) formattedAnswer.regular[countryKey] = normalizedCountry;
    else formattedAnswer.regular.Country = normalizedCountry
  }
  formattedAnswer.state && !formattedAnswer.regular.State && (formattedAnswer.regular.State = formattedAnswer.state);
  let phoneFields = ["Home Phone Number", "Cellular Number", "Work Phone Number"];
  for (let phoneField of phoneFields) {
    let rawPhone = formattedAnswer.regular[phoneField];
    if (rawPhone) {
      let phoneText = String(rawPhone).trim();
      if (phoneText.startsWith("+") && !phoneText.startsWith("+1")) {
        let decomposedPhone = /^\+\d[\d\s().-]*$/.test(phoneText) ? (0, _phoneCountryCode.decomposePhone)(phoneText) : null;
        formattedAnswer.regular[phoneField] = decomposedPhone?.valid && "1" !== decomposedPhone.dialCode ? decomposedPhone.e164 : "";
        continue
      }
      let digits = phoneText.replace(/\D/g, "");
      10 === digits.length
        ? formattedAnswer.regular[phoneField] = `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
        : 11 === digits.length && digits.startsWith("1")
          ? formattedAnswer.regular[phoneField] = phoneText.startsWith("+1") ? `${digits.slice(1, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}` : rawPhone
          : /^\d{3}-\d{3}-\d{4}$/.test(String(rawPhone)) || (formattedAnswer.regular[phoneField] = "")
    }
  }
  return formattedAnswer
}
