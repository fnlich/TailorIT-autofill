import dayjs from "dayjs";
import { decomposePhone } from "../../core/phone-country-code/index";
import { LOWERCASE_MONTH_NAMES } from "../../constants/sites/shared";
import { PHONE_FIELDS } from "../../constants/sites/taleo";
function normalizeTaleoCountry(country) {
  const normalizedCountry = String(country ?? "").trim().toLowerCase();
  return normalizedCountry ? normalizedCountry === "canada" || normalizedCountry === "ca" ? "Canada" : normalizedCountry === "united states" || normalizedCountry === "united states of america" || normalizedCountry === "usa" || normalizedCountry === "us" ? "United States" : "" : "";
}
export function parseTaleoDateValue(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const isoMatch = /^(\d{4})(?:[-/](\d{1,2})(?:[-/](\d{1,2}))?)?(?:$|(?=[T\s]))/.exec(text);
  const slashDateMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:$|(?=\s))/.exec(text);
  const monthFirstMatch = /^([a-z]+\.?)\s+(\d{1,2}),?\s+(\d{4})(?:$|(?=\s))/i.exec(text);
  const dayFirstMatch = /^(\d{1,2})\s+([a-z]+\.?),?\s+(\d{4})(?:$|(?=\s))/i.exec(text);
  const getMonthNumber = monthText => {
    const normalizedMonth = monthText.toLowerCase().replace(/\.$/, "");
    return LOWERCASE_MONTH_NAMES.findIndex(monthName => normalizedMonth === monthName || normalizedMonth === monthName.slice(0, 3) || monthName === "september" && normalizedMonth === "sept") + 1;
  };
  const dateParts = isoMatch ? [Number(isoMatch[1]), Number(isoMatch[2] || 1), Number(isoMatch[3] || 1)] : slashDateMatch ? [Number(slashDateMatch[3]), Number(slashDateMatch[1]), Number(slashDateMatch[2])] : monthFirstMatch ? [Number(monthFirstMatch[3]), getMonthNumber(monthFirstMatch[1]), Number(monthFirstMatch[2])] : dayFirstMatch ? [Number(dayFirstMatch[3]), getMonthNumber(dayFirstMatch[2]), Number(dayFirstMatch[1])] : null;
  if (dateParts) {
    const [year, month, day] = dateParts;
    const parsedDate = dayjs(`${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
    if (!parsedDate.isValid() || parsedDate.year() !== year || parsedDate.month() + 1 !== month || parsedDate.date() !== day) return null;
    const resultDate = isoMatch && /^\d{4}(?:[-/]\d{1,2}){0,2}$/.test(text) ? parsedDate : dayjs(text);
    return resultDate.isValid() ? resultDate : null;
  }
  const fallbackDate = dayjs(text);
  return fallbackDate.isValid() ? fallbackDate : null;
}
export function formatClassicTaleoDateValue(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const parsedDate = parseTaleoDateValue(text);
  return parsedDate ? parsedDate.format("MMM D, YYYY") : "";
}
export function formatTaleoDatepickerInputValue(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const parsedDate = parseTaleoDateValue(text);
  return parsedDate ? parsedDate.format("MM/DD/YYYY") : "";
}
function addWorkExperienceDateParts(workExperience) {
  return Array.isArray(workExperience) ? workExperience.map(experience => {
    const entry = {
      ...experience
    };
    const startDate = String(entry.Start ?? entry["Start Date"] ?? "").trim();
    if (startDate && !entry.Start) entry.Start = startDate;
    if (startDate) {
      const parsedStart = parseTaleoDateValue(startDate);
      if (parsedStart?.isValid()) {
        entry["Date From Month"] = [parsedStart.format("MMMM")];
        entry["Date From Year"] = [parsedStart.format("YYYY")];
      }
    }
    const endDate = String(entry.End ?? entry["End Date"] ?? "").trim();
    if (endDate && !entry.End) entry.End = endDate;
    if (endDate) {
      const parsedEnd = parseTaleoDateValue(endDate);
      if (parsedEnd?.isValid()) {
        entry["Date To Month"] = [parsedEnd.format("MMMM")];
        entry["Date To Year"] = [parsedEnd.format("YYYY")];
      }
    }
    return entry;
  }) : [];
}
function formatClassicEducation(educationList) {
  if (!Array.isArray(educationList)) return [];
  const getSchoolType = education => {
    const degree = String(education["Education Level"] || education["Highest Degree Achieved"] || education.Degree || education.rawDegree || "").trim().toLowerCase();
    return degree ? degree.includes("master") || degree.includes("mba") || degree.includes("doctor") || degree.includes("phd") || /\b(?:post)?graduate\b/.test(degree) ? "Graduate Schools" : degree.includes("technical") || degree.includes("trade") ? "Technical or Vocational Schools" : degree.includes("high school") || degree.includes("ged") ? "High School or GED" : "Undergraduate Colleges or Universities" : "";
  };
  return educationList.map(education => {
    const entry = {
      ...education
    };
    if (!entry.Institution) entry.Institution = entry.School || entry["School Name"] || "";
    if (!entry["Field of Study/Major"]) entry["Field of Study/Major"] = entry["Major Field of Study"] || entry.Study || entry.Program || entry.rawMajor || "";
    if (!entry["Major Field of Study"]) entry["Major Field of Study"] = entry["Field of Study/Major"] || entry.Study || entry.Program || entry.rawMajor || "";
    if (!entry.Study) entry.Study = entry["Major Field of Study"] || entry["Field of Study/Major"] || entry.Program || entry.rawMajor || "";
    if (!entry["Education Level"]) entry["Education Level"] = entry["Highest Degree Achieved"] || entry.Degree || "";
    if (!entry["Type of School"]) entry["Type of School"] = getSchoolType(entry);
    return entry;
  });
}
function formatClassicWorkExperience(workExperience) {
  return Array.isArray(workExperience) ? workExperience.map(experience => {
    const entry = {
      ...experience
    };
    if (!entry["Employer Name"]) entry["Employer Name"] = entry.Employer || entry["Company Name"] || entry.Company || "";
    if (!entry["Company Name"]) entry["Company Name"] = entry.Company || entry.Employer || entry["Employer Name"] || "";
    if (!entry["Position Title"]) entry["Position Title"] = entry.Title || entry["Job Title"] || entry.jobTitle || "";
    if (!entry.Title) entry.Title = entry["Position Title"] || entry["Job Title"] || entry.jobTitle || "";
    if (!entry.State && entry["State/Province"]) entry.State = entry["State/Province"];
    if (!entry["State/Province"] && entry.State) entry["State/Province"] = entry.State;
    if (!entry["Supervisor's Name"] && entry["Direct Supervisor"]) entry["Supervisor's Name"] = entry["Direct Supervisor"];
    if (!entry["Direct Supervisor"] && entry["Supervisor's Name"]) entry["Direct Supervisor"] = entry["Supervisor's Name"];
    if (!entry["Company Phone"] && entry.Phone) entry["Company Phone"] = entry.Phone;
    if (!entry["Summary of experience including special training/skills/qualifications you have used in the performance of this job"]) entry["Summary of experience including special training/skills/qualifications you have used in the performance of this job"] = entry.jobDescriptions || entry.Achievements || entry["Duties and Responsibilities"] || entry["Job Duties"] || "";
    if (!entry.jobDescriptions) entry.jobDescriptions = entry["Summary of experience including special training/skills/qualifications you have used in the performance of this job"] || entry.Achievements || entry["Duties and Responsibilities"] || entry["Job Duties"] || "";
    return entry;
  }) : [];
}
function formatCwsEducation(educationList) {
  return Array.isArray(educationList) ? educationList.map(education => {
    const entry = {
      ...education
    };
    if (!entry["Field of Study/Major"]) entry["Field of Study/Major"] = entry["Field of study"] || entry.Study || entry.Program || entry.rawMajor || "";
    const degree = entry["Degree or Certificate"] || entry["Highest Degree Achieved"] || entry.Degree || "";
    if (!entry["Education Level"]) entry["Education Level"] = degree;
    if (!entry["Highest Degree Achieved"]) entry["Highest Degree Achieved"] = degree;
    return entry;
  }) : [];
}
function formatCwsWorkExperience(workExperience) {
  return Array.isArray(workExperience) ? workExperience.map(experience => {
    const entry = {
      ...experience
    };
    if (!entry.Title) entry.Title = entry["Position Title"] || entry["Job Title"] || entry.jobTitle || "";
    if (!entry["Job Title"]) entry["Job Title"] = entry["Position Title"] || entry.Title || entry.jobTitle || "";
    if (!entry.jobTitle) entry.jobTitle = entry["Position Title"] || entry.Title || entry["Job Title"] || "";
    if (!entry["Position Title"]) entry["Position Title"] = entry.Title || entry["Job Title"] || entry.jobTitle || "";
    if (entry["Reason For Leaving"] && !entry["Reason for Leaving"]) entry["Reason for Leaving"] = entry["Reason For Leaving"];
    if (entry["Reason for Leaving"] && !entry["Reason For Leaving"]) entry["Reason For Leaving"] = entry["Reason for Leaving"];
    if (!entry.Description) entry.Description = entry.jobDescriptions || entry["Summary of experience including special training/skills/qualifications you have used in the performance of this job"] || entry["Duties and Responsibilities"] || entry["Job Duties"] || "";
    if (!entry["Company City State"]) entry["Company City State"] = entry.City || entry["State/Province"] || entry.State || "";
    return entry;
  }) : [];
}
export function formatAnswer(answer, typeIndex = 0) {
  const formattedAnswer = {
    ...answer,
    education: typeIndex === 1 ? formatClassicEducation(answer.education) : typeIndex === 2 ? formatCwsEducation(answer.education) : answer.education,
    workExperience: addWorkExperienceDateParts(typeIndex === 1 ? formatClassicWorkExperience(answer.workExperience) : typeIndex === 2 ? formatCwsWorkExperience(answer.workExperience) : answer.workExperience),
    regular: {
      ...(answer.regular || {})
    }
  };
  const normalizedCountry = normalizeTaleoCountry(formattedAnswer.country);
  if (normalizedCountry) {
    formattedAnswer.country = normalizedCountry;
    const countryKeys = Object.keys(formattedAnswer.regular).filter(key => key.trim().toLowerCase() === "country");
    if (countryKeys.length > 0) for (const countryKey of countryKeys) formattedAnswer.regular[countryKey] = normalizedCountry;else formattedAnswer.regular.Country = normalizedCountry;
  }
  if (formattedAnswer.state && !formattedAnswer.regular.State) formattedAnswer.regular.State = formattedAnswer.state;
  for (const phoneField of PHONE_FIELDS) {
    const rawPhone = formattedAnswer.regular[phoneField];
    if (rawPhone) {
      const phoneText = String(rawPhone).trim();
      if (phoneText.startsWith("+") && !phoneText.startsWith("+1")) {
        const decomposedPhone = /^\+\d[\d\s().-]*$/.test(phoneText) ? decomposePhone(phoneText) : null;
        formattedAnswer.regular[phoneField] = decomposedPhone?.valid && decomposedPhone.dialCode !== "1" ? decomposedPhone.e164 : "";
        continue;
      }
      const digits = phoneText.replace(/\D/g, "");
      if (digits.length === 10) formattedAnswer.regular[phoneField] = `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;else if (digits.length === 11 && digits.startsWith("1")) formattedAnswer.regular[phoneField] = phoneText.startsWith("+1") ? `${digits.slice(1, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}` : rawPhone;else if (!/^\d{3}-\d{3}-\d{4}$/.test(String(rawPhone))) formattedAnswer.regular[phoneField] = "";
    }
  }
  return formattedAnswer;
}
