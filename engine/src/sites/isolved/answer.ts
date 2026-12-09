import { MONTH_ABBREVIATIONS } from "../../constants/fill/methods";
import { MONTH_NAMES } from "../../constants/sites/shared";
function formatMonthOption(month) {
  const monthNumber = Number(month);
  return !Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > 12 ? null : [`${String(monthNumber).padStart(2, "0")} / ${MONTH_ABBREVIATIONS[monthNumber - 1]}`];
}
function parseDateValue(value) {
  if (value == null) return null;
  const text = String(Array.isArray(value) ? value[0] : value).trim();
  if (!text) return null;
  const yearMonthMatch = text.match(/^(\d{4})[-/](\d{1,2})$/);
  if (yearMonthMatch) {
    const monthOption = formatMonthOption(yearMonthMatch[2]);
    return monthOption ? {
      year: yearMonthMatch[1],
      month: monthOption
    } : null;
  }
  const yearMatch = text.match(/^(\d{4})$/);
  if (yearMatch) return {
    year: yearMatch[1],
    month: formatMonthOption("1")
  };
  const monthYearMatch = text.match(/^([A-Za-z]+)\s+(\d{4})$/) || text.match(/^(\d{4})\s+([A-Za-z]+)$/);
  if (monthYearMatch) {
    const [, first, second] = monthYearMatch;
    const monthName = /^\d{4}$/.test(first) ? second : first;
    const year = /^\d{4}$/.test(first) ? first : second;
    const monthIndex = MONTH_ABBREVIATIONS.findIndex((abbreviation, index) => abbreviation.toLowerCase() === monthName.toLowerCase() || MONTH_NAMES[index].toLowerCase() === monthName.toLowerCase());
    if (monthIndex !== -1) return {
      year,
      month: formatMonthOption(String(monthIndex + 1))
    };
  }
  return null;
}
function toDate(year, month) {
  let monthIndex = 0;
  if (month && month[0]) {
    const monthNumber = parseInt(month[0], 10);
    if (!isNaN(monthNumber)) monthIndex = monthNumber - 1;
  }
  return new Date(Number(year), monthIndex);
}
function sanitizeDateRange(start, end) {
  const now = new Date();
  let startDate = start ? toDate(start.year, start.month) : null;
  let endDate = end ? toDate(end.year, end.month) : null;
  if (startDate && startDate > now) {
    start = null;
    startDate = null;
  }
  if (endDate && endDate > now) {
    end = null;
    endDate = null;
  }
  if (startDate && endDate && startDate > endDate) {
    start = null;
    end = null;
  }
  return {
    start,
    end
  };
}
function normalizeEmploymentDates(experience) {
  const readBoundaryDate = boundary => {
    if (experience[boundary] != null && String(experience[boundary]).trim()) return parseDateValue(experience[boundary]);
    const yearValue = experience[`Dates Employed Year ${boundary} Date`];
    const monthValue = experience[`Dates Employed Month ${boundary} Date`];
    const monthText = Array.isArray(monthValue) ? monthValue[0] : monthValue;
    if (!/^\d{4}$/.test(String(yearValue ?? "").trim())) return null;
    const monthMatch = String(monthText ?? "").trim().match(/^(\d{1,2})(?:\s*\/\s*([A-Za-z]+))?$/);
    if (!monthMatch) return null;
    const monthOption = formatMonthOption(monthMatch[1]);
    return !monthOption || monthMatch[2] && monthMatch[2].toLowerCase() !== MONTH_ABBREVIATIONS[Number(monthMatch[1]) - 1].toLowerCase() ? null : {
      year: String(yearValue).trim(),
      month: monthOption
    };
  };
  const parsedStart = readBoundaryDate("Start");
  const parsedEnd = readBoundaryDate("End");
  for (const side of ["Start", "End"]) {
    delete experience[`Dates Employed Month ${side} Date`];
    delete experience[`Dates Employed Year ${side} Date`];
  }
  const endValue = experience.End;
  const currentFlag = String(Array.isArray(experience.isCurrent) ? experience.isCurrent[0] : experience.isCurrent ?? "").trim().toLowerCase();
  const isCurrent = currentFlag === "true" || currentFlag === "yes" || currentFlag === "1" || String(endValue ?? "").trim().toLowerCase() === "present";
  if (isCurrent) {
    const {
      start: currentStart
    } = sanitizeDateRange(parsedStart, null);
    if (currentStart) {
      experience["Dates Employed Month Start Date"] = currentStart.month;
      experience["Dates Employed Year Start Date"] = currentStart.year;
    }
    experience["This is my current Employer"] = "1";
    delete experience["Dates Employed Month End Date"];
    delete experience["Dates Employed Year End Date"];
    return;
  }
  const {
    start,
    end
  } = sanitizeDateRange(parsedStart, parsedEnd);
  if (start) {
    experience["Dates Employed Month Start Date"] = start.month;
    experience["Dates Employed Year Start Date"] = start.year;
  }
  if (end) {
    experience["Dates Employed Month End Date"] = end.month;
    experience["Dates Employed Year End Date"] = end.year;
  }
}
function normalizeEducation(education) {
  const normalized = {
    ...education
  };
  const study = normalized.Study || normalized["Field of Study"] || normalized["Major/Course of Study"];
  if (study) {
    normalized["Major/Course of Study"] = study;
    normalized.Study = study;
  }
  if (!normalized.State && normalized["State/Province"]) normalized.State = normalized["State/Province"];
  return normalized;
}
export function buildExperienceFieldStatus(experienceCount) {
  const fieldStatuses = [];
  for (let i = 0; i < experienceCount; i++) fieldStatuses.push({
    label: `Employment ${i + 1}`,
    required: true
  });
  return fieldStatuses;
}
export function buildEducationFieldStatus(educationCount) {
  const fieldStatuses = [];
  for (let i = 0; i < educationCount; i++) fieldStatuses.push({
    label: `Education ${i + 1}`,
    required: true
  });
  return fieldStatuses;
}
export function formatAnswer(answer) {
  return {
    ...answer,
    education: answer.education.map(education => normalizeEducation(education)),
    workExperience: answer.workExperience.map(experience => {
      const formattedExperience = {
        ...experience
      };
      normalizeEmploymentDates(formattedExperience);
      const isCurrentEmployer = (() => {
        const currentValue = formattedExperience["This is my current Employer"];
        const currentText = String(Array.isArray(currentValue) ? currentValue[0] : currentValue).toLowerCase();
        return currentText === "true" || currentText === "yes" || currentText === "1";
      })();
      if (isCurrentEmployer) formattedExperience["This is my current Employer"] = "1";
      return formattedExperience;
    })
  };
}
