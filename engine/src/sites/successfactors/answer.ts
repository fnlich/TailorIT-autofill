import dayjs from "dayjs";
import { MONTH_NUMBER_BY_NAME } from "../../constants/sites/shared";
import { COUNTRY_ALIASES, LOCATION_LABEL_PATTERNS, NO_VALUES as NO_VALUES_2, INCOMPLETE_KEYWORDS, YES_VALUES as YES_VALUES_2, COMPLETED_KEYWORDS } from "../../constants/sites/successfactors";
function getFirstFilledValue(entry, keys) {
  for (const key of keys) {
    const value = entry?.[key];
    if (Array.isArray(value)) {
      const firstFilled = value.find(item => String(item ?? "").trim() !== "");
      if (firstFilled !== undefined) return firstFilled;
      continue;
    }
    if (String(value ?? "").trim() !== "") return value;
  }
}
function normalizeCompletedAnswer(status) {
  if (status == null) return;
  if (typeof status === "boolean") return status ? "Yes" : "No";
  const statusText = String(status).trim();
  if (!statusText) return;
  const normalizedStatus = statusText.toLowerCase().replace(/[_-]+/g, " ");
  return NO_VALUES_2.includes(normalizedStatus) || INCOMPLETE_KEYWORDS.some(keyword => normalizedStatus.includes(keyword)) ? "No" : YES_VALUES_2.includes(normalizedStatus) || COMPLETED_KEYWORDS.some(keyword => normalizedStatus.includes(keyword)) ? "Yes" : statusText;
}
function normalizeCountry(country) {
  if (country == null) return;
  const countryText = String(country).trim();
  if (countryText) return COUNTRY_ALIASES[countryText.toLowerCase()] || countryText;
}
function padTwoDigits(number) {
  return String(number).padStart(2, "0");
}
function isValidCalendarDate(month, day, year) {
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 1900 || year > 2100 || !Number.isInteger(day) || day < 1 || day > 31) return false;
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}
function formatPickerDate(month, year, day = 1) {
  if (isValidCalendarDate(month, day, year)) return `${padTwoDigits(month)}/${padTwoDigits(day)}/${year}`;
}
function getMonthNumber(monthName) {
  return MONTH_NUMBER_BY_NAME[monthName.toLowerCase().replace(/\.$/, "")];
}
export function formatSuccessFactorsDateForDatePicker(rawDate) {
  const firstValue = Array.isArray(rawDate) ? rawDate.find(item => String(item ?? "").trim() !== "") : rawDate;
  const dateText = String(firstValue ?? "").replace(/\s+/g, " ").trim();
  if (!dateText) return;
  const dateWithoutCommas = dateText.replace(/,/g, "");
  const yearFirstMatch = dateWithoutCommas.match(/^(\d{4})[/-](\d{1,2})(?:[/-](\d{1,2}))?$/);
  if (yearFirstMatch) return formatPickerDate(Number(yearFirstMatch[2]), Number(yearFirstMatch[1]), yearFirstMatch[3] ? Number(yearFirstMatch[3]) : 1);
  const monthDayYearMatch = dateWithoutCommas.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (monthDayYearMatch) return formatPickerDate(Number(monthDayYearMatch[1]), Number(monthDayYearMatch[3]), Number(monthDayYearMatch[2]));
  const monthYearMatch = dateWithoutCommas.match(/^(\d{1,2})[/-](\d{4})$/);
  if (monthYearMatch) return formatPickerDate(Number(monthYearMatch[1]), Number(monthYearMatch[2]));
  const monthNameFirstMatch = dateWithoutCommas.match(/^([a-z]+\.?)\s+(?:(\d{1,2})(?:st|nd|rd|th)?\s+)?(\d{4})$/i);
  if (monthNameFirstMatch) {
    const leadingMonth = getMonthNumber(monthNameFirstMatch[1]);
    if (leadingMonth) return formatPickerDate(leadingMonth, Number(monthNameFirstMatch[3]), monthNameFirstMatch[2] ? Number(monthNameFirstMatch[2]) : 1);
  }
  const yearMonthNameMatch = dateWithoutCommas.match(/^(\d{4})\s+([a-z]+\.?)(?:\s+(\d{1,2})(?:st|nd|rd|th)?)?$/i);
  if (yearMonthNameMatch) {
    const trailingMonth = getMonthNumber(yearMonthNameMatch[2]);
    if (trailingMonth) return formatPickerDate(trailingMonth, Number(yearMonthNameMatch[1]), yearMonthNameMatch[3] ? Number(yearMonthNameMatch[3]) : 1);
  }
  const parsedDate = dayjs(dateText);
  if (parsedDate.isValid()) return formatPickerDate(parsedDate.month() + 1, parsedDate.year(), parsedDate.date());
}
export function isCurrentEmployment(experience) {
  const isCurrent = experience?.isCurrent;
  return typeof isCurrent === "boolean" ? isCurrent : /^(true|yes)$/i.test(String(isCurrent ?? "").trim());
}
function normalizeDateFields(entry, sourceKeys, targetKeys) {
  const rawDate = getFirstFilledValue(entry, sourceKeys);
  const formattedDate = formatSuccessFactorsDateForDatePicker(rawDate);
  if (formattedDate) for (const targetKey of targetKeys) entry[targetKey] = formattedDate;
}
export function formatAnswer(answer) {
  if (answer.education && answer.education.length > 0) for (const education of answer.education) {
    normalizeDateFields(education, ["Start Date", "Start", "From Date"], ["Start Date", "From Date", "Start"]);
    normalizeDateFields(education, ["End Date", "End", "To Date"], ["End Date", "End"]);
    const obtainedDate = formatSuccessFactorsDateForDatePicker(education?.["Month, Year Obtained"]);
    if (obtainedDate) education["Month, Year Obtained"] = obtainedDate;
    if (education?.Type) education["Education Type"] = education.Type;
    const educationCountry = normalizeCountry(education?.Country);
    if (educationCountry) education.Country = educationCountry;
    if (education?.State) education["State/Province/Territory"] = education.State;
    if (education?.School) education.Institution = education.School;
    const degree = getFirstFilledValue(education, ["Degree", "degree", "rawDegree", "Degree Type", "degreeType", "Accreditation", "accreditation"]);
    if (degree && !getFirstFilledValue(education, ["Degree"])) education.Degree = degree;
    const major = getFirstFilledValue(education, ["Major", "major", "rawMajor", "Field of Study", "fieldOfStudy", "Study", "Discipline", "discipline"]);
    if (major && !getFirstFilledValue(education, ["Major"])) education.Major = major;
    const completedValue = getFirstFilledValue(education, ["Completed?", "Completed", "completed", "Status", "status", "Graduated", "graduated"]);
    const completedAnswer = normalizeCompletedAnswer(completedValue);
    if (completedAnswer) education["Completed?"] = completedAnswer;else if ((education?.End || education?.["End Date"]) && !education?.["Completed?"]) education["Completed?"] = "Yes";
    if (education?.["School (Other)"]) education["If other, enter School Name"] = education["School (Other)"];
    if (education?.["Major (Other)"]) education["If other, enter major"] = education["Major (Other)"];
  }
  if (answer.workExperience && answer.workExperience.length > 0) for (const experience of answer.workExperience) {
    if (isCurrentEmployment(experience)) {
      experience["End Date"] = "";
      experience.End = "";
      if ("To Date" in experience) experience["To Date"] = "";
    }
    normalizeDateFields(experience, ["Start Date", "Start", "From Date"], ["Start Date", "From Date", "Start"]);
    normalizeDateFields(experience, ["End Date", "End", "To Date"], ["End Date", "End"]);
    const experienceObtainedDate = formatSuccessFactorsDateForDatePicker(experience?.["Month, Year Obtained"]);
    if (experienceObtainedDate) experience["Month, Year Obtained"] = experienceObtainedDate;
    if (experience?.Company) experience["Company Name"] = experience.Company;
    const experienceCountry = normalizeCountry(experience?.Country);
    if (experienceCountry) experience.Country = experienceCountry;
    if (experience && "isCurrent" in experience && getFirstFilledValue(experience, ["Is this your current position?"]) === undefined) experience["Is this your current position?"] = experience.isCurrent ? "Yes" : "No";
    if (experience?.Industry) experience["Type of Company"] = experience.Industry;else if (experience?.["Company Type"]) experience["Type of Company"] = experience["Company Type"];
    if (experience?.Summary) experience.Duties = experience.Summary;else if (experience?.Description) experience.Duties = experience.Description;
    if (experience?.State) experience["State/Province/Territory"] = experience.State;
    if (experience?.Location) experience.City = experience.Location;
    if (experience?.Address) experience["Company Address"] = experience.Address;
    if (experience?.Phone) experience["Company Phone"] = experience.Phone;
    if (experience?.Reason) experience["Reason for Leaving"] = experience.Reason;else if (experience?.["Leaving Reason"]) experience["Reason for Leaving"] = experience["Leaving Reason"];
    if (experience?.mayContact !== undefined) experience["May we contact this previous employer?"] = experience.mayContact ? "Yes" : "No";else if (experience?.contactEmployer !== undefined) experience["May we contact this previous employer?"] = experience.contactEmployer ? "Yes" : "No";
  }
  return answer;
}
export function shouldClearSuccessFactorsEndDate(label, experience) {
  const normalizedLabel = label.replace(/\*/g, "").replace(/:\s*$/, "").trim().toLowerCase();
  return (normalizedLabel === "end date" || normalizedLabel === "to date") && isCurrentEmployment(experience);
}
function normalizeFieldLabel(label) {
  return label.replace(/\*/g, "").replace(/:\s*$/, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isEmptyAnswerValue(value) {
  return Array.isArray(value) ? value.every(item => String(item ?? "").trim() === "") : String(value ?? "").trim() === "";
}
export function applySuccessFactorsLocationFallback(formattedAnswer, location, formLabels = [], locationLabelMap = {}) {
  const regularAnswers = formattedAnswer?.regular;
  if (!regularAnswers || !location) return [];
  const filledLabels = [];
  const answerLabels = Object.keys(regularAnswers);
  const normalizedAnswerLabels = new Set(answerLabels.map(normalizeFieldLabel));
  const formLabelCounts = new Map();
  for (const formLabel of formLabels) {
    const normalizedFormLabel = normalizeFieldLabel(formLabel);
    formLabelCounts.set(normalizedFormLabel, (formLabelCounts.get(normalizedFormLabel) ?? 0) + 1);
  }
  for (const candidateLabel of formLabels) {
    const normalizedCandidate = normalizeFieldLabel(candidateLabel);
    if (!(formLabelCounts.get(normalizedCandidate) !== 1 || normalizedAnswerLabels.has(normalizedCandidate))) {
      answerLabels.push(candidateLabel);
      normalizedAnswerLabels.add(normalizedCandidate);
    }
  }
  for (const answerLabel of answerLabels) {
    const normalizedLabel = normalizeFieldLabel(answerLabel);
    if ((formLabelCounts.get(normalizedLabel) ?? 0) > 1) continue;
    const locationKey = formLabelCounts.get(normalizedLabel) === 1 ? Object.keys(locationLabelMap).find(key => locationLabelMap[key] && normalizeFieldLabel(locationLabelMap[key]) === normalizedLabel) : undefined;
    if (locationKey) {
      const mappedValue = String(location[locationKey] ?? "").trim();
      const currentValue = regularAnswers[answerLabel];
      if (mappedValue && !(Array.isArray(currentValue) && currentValue.length === 1 && currentValue[0] === mappedValue)) {
        regularAnswers[answerLabel] = [mappedValue];
        filledLabels.push(answerLabel);
      }
      continue;
    }
    const matchedPattern = LOCATION_LABEL_PATTERNS.find(([pattern]) => (pattern as any).test(normalizedLabel));
    if (!matchedPattern) continue;
    const locationValue = String(location[(matchedPattern[1] as any)] ?? "").trim();
    if (locationValue && isEmptyAnswerValue(regularAnswers[answerLabel])) {
      regularAnswers[answerLabel] = [locationValue];
      filledLabels.push(answerLabel);
    }
  }
  return filledLabels;
}
