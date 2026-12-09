import dayjs from "dayjs";
import { STATE_MAP } from "../../constants/general";
import { decomposePhone, toInternationalPhoneValue, resolvePhoneCountryCodeAnswer } from "../../core/phone-country-code/index";
import { normalizeGpaValue } from "../../utils/gpa";
import { toNameTitleCase } from "../../utils/string";
function normalizeStateName(rawState) {
  const firstValue = Array.isArray(rawState) ? rawState.find(Boolean) : rawState;
  const stateText = String(firstValue ?? "").trim();
  if (!stateText) return null;
  const stateCode = stateText.replace(/\./g, "").toUpperCase();
  if (STATE_MAP[stateCode]) return STATE_MAP[stateCode];
  const lowerState = stateText.toLowerCase();
  return Object.values(STATE_MAP).find(stateName => stateName.toLowerCase() === lowerState) || null;
}
function normalizeCountryName(rawCountry) {
  const firstValue = Array.isArray(rawCountry) ? rawCountry.find(Boolean) : rawCountry;
  const countryText = String(firstValue ?? "").trim();
  return countryText ? /^(us|usa|u\.s\.|u\.s\.a\.|united states of america)$/i.test(countryText) ? "United States" : /^(ca|can)$/i.test(countryText) ? "Canada" : countryText : null;
}
function splitSkillList(rawSkills) {
  const skillValues = Array.isArray(rawSkills) ? rawSkills : [rawSkills];
  return skillValues.flatMap(skillValue => String(skillValue ?? "").split(/[\n,;]/)).map(skill => skill.trim()).filter(Boolean);
}
function findFillDataValue(answer, fieldName) {
  const fillDataList = answer.fillDataList || answer.fill_data_list || [];
  if (!Array.isArray(fillDataList)) return;
  const matchedFillData = fillDataList.find(fillData => String(fillData?.name ?? "").replace(/\s+/g, " ").trim().toLowerCase() === fieldName.toLowerCase());
  return matchedFillData?.value;
}
function getProfileSkills(answer) {
  return answer.profile_data?.skills || answer.profileData?.skills || answer.skills;
}
function getProfileField(answer, fieldKey) {
  return answer.profile_data?.[fieldKey] || answer.profileData?.[fieldKey] || answer[fieldKey];
}
function firstNonEmpty(...candidates) {
  for (const candidate of candidates) {
    const firstValue = Array.isArray(candidate) ? candidate.find(item => String(item ?? "").trim()) : candidate;
    if (String(firstValue ?? "").trim()) return firstValue;
  }
  return "";
}
function isAffirmative(rawValue) {
  const firstValue = Array.isArray(rawValue) ? rawValue.find(Boolean) : rawValue;
  return /^(yes|true|1|checked|current|present)$/i.test(String(firstValue ?? "").trim());
}
function isPresentDate(rawValue) {
  const firstValue = Array.isArray(rawValue) ? rawValue.find(Boolean) : rawValue;
  return /^(present|current|now)$/i.test(String(firstValue ?? "").trim());
}
function toTrimmedString(rawValue) {
  const firstValue = Array.isArray(rawValue) ? rawValue.find(Boolean) : rawValue;
  return String(firstValue ?? "").trim();
}
function isPhoneCodeLabel(label) {
  const compactLabel = label.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  return compactLabel.includes("phone") && compactLabel.includes("code");
}
function tokenizeLabel(label) {
  return label.replace(/[_/-]+/g, " ").toLowerCase().split(/\s+/).filter(Boolean);
}
function isStateLabel(label) {
  const tokens = tokenizeLabel(label);
  return !!tokens.some(token => token === "state" || token === "province") && tokens.every(token => ["state", "region", "province", "county", "territory", "current", "of", "residence", "residency"].includes(token));
}
function isCountryLabel(label) {
  const tokens = tokenizeLabel(label);
  return !!tokens.includes("country") && tokens.every(token => ["country", "region", "current", "of", "residence", "residency"].includes(token));
}
function isVisaSponsorshipLabel(label) {
  return /sponsor/i.test(label) && /visa/i.test(label);
}
function formatPhoneNumber(phone, countryCodeAnswer) {
  const {
    dialCode,
    national
  } = decomposePhone(phone, countryCodeAnswer);
  if (dialCode && dialCode !== "1") return toInternationalPhoneValue(phone, countryCodeAnswer) || phone;
  const digits = national.replace(/\D/g, "");
  return digits.length === 10 ? `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}` : national || phone;
}
function formatCurrentDateLike(...referenceDates) {
  const dateTexts = referenceDates.map(toTrimmedString).filter(Boolean);
  const sampleDate = dateTexts.find(dateText => !isPresentDate(dateText)) || "";
  return /^\d{1,2}\/\d{4}$/.test(sampleDate) ? dayjs().format("M/YYYY") : /^\d{4}[-/]\d{1,2}$/.test(sampleDate) ? dayjs().format("YYYY-M") : /[A-Za-z]/.test(sampleDate) ? dayjs().format("MMM-YYYY") : dayjs().format("M/YYYY");
}
function formatRegularAnswers(answer) {
  answer.regular = {
    ...(answer.regular || {})
  };
  const sponsorshipAnswers = Object.entries(answer.regular).filter(([label]) => isVisaSponsorshipLabel(label)).map(([key, value]) => ({
    key,
    value: toTrimmedString(value)
  }));
  const firstName = answer.regular["Legal First Name"] || answer.regular["First Name"] || answer.regular["First name"];
  if (firstName && !answer.regular["Legal First Name"]) answer.regular["Legal First Name"] = firstName;
  const lastName = answer.regular["Legal Last Name"] || answer.regular["Last Name"] || answer.regular["Last name"];
  if (lastName && !answer.regular["Legal Last Name"]) answer.regular["Legal Last Name"] = lastName;
  const phoneCountryCode = resolvePhoneCountryCodeAnswer(answer);
  for (const label of Object.keys(answer.regular)) {
    const fieldValue = answer.regular[label];
    if (/^(legal )?(first|last) name$/i.test(label) && typeof fieldValue === "string") {
      answer.regular[label] = toNameTitleCase(fieldValue);
      continue;
    }
    if (isStateLabel(label)) {
      const stateName = normalizeStateName(fieldValue) || normalizeStateName(getProfileField(answer, "state"));
      if (stateName) answer.regular[label] = stateName;
      continue;
    }
    if (isCountryLabel(label)) {
      const countryName = normalizeCountryName(getProfileField(answer, "country")) || normalizeCountryName(fieldValue);
      if (countryName) answer.regular[label] = countryName;
      continue;
    }
    if (/phone|mobile/i.test(label) && !isPhoneCodeLabel(label) && typeof fieldValue === "string") answer.regular[label] = formatPhoneNumber(fieldValue, phoneCountryCode);
  }
  const profileState = normalizeStateName(getProfileField(answer, "state"));
  if (profileState && !Object.keys(answer.regular).some(isStateLabel)) answer.regular.State = profileState;
  const profileCountry = normalizeCountryName(getProfileField(answer, "country"));
  if (profileCountry && !Object.keys(answer.regular).some(isCountryLabel)) answer.regular["Country/Region"] = profileCountry;
  const fillDataSkills = splitSkillList(findFillDataValue(answer, "Add skills"));
  const regularSkills = splitSkillList(answer.regular["Add skills"]);
  const answeredSkills = fillDataSkills.length ? fillDataSkills : regularSkills;
  const profileSkills = splitSkillList(getProfileSkills(answer));
  const skills = answeredSkills.length ? answeredSkills : profileSkills;
  for (const {
    key: sponsorshipKey,
    value: originalValue
  } of (skills.length > 0 && (answer.skills = skills, answer.regular["Add skills"] = skills), sponsorshipAnswers)) console.info(`[BrassRingAutofill] sponsorship-answer-normalization ${JSON.stringify({
    before: originalValue,
    after: toTrimmedString(answer.regular[sponsorshipKey]),
    treatedAsState: isStateLabel(sponsorshipKey),
    treatedAsCountry: isCountryLabel(sponsorshipKey)
  })}`);
}
function formatEducationAnswers(answer) {
  answer.education = (answer.education || []).map(educationItem => {
    const education = {
      ...educationItem
    };
    const school = firstNonEmpty(education["School / Educational institution"], education.School, education.rawSchool, education["School or University"], education.University, education.Institution);
    if (school) education["School / Educational institution"] = school;
    const major = firstNonEmpty(education["Major area of study"], education.Study, education.rawMajor, education["Field of Study"], education.Major);
    if (major) education["Major area of study"] = major;
    const degree = firstNonEmpty(education.Degree, education.rawDegree, education["Degree Type"]);
    if (degree) education.Degree = degree;
    const gpa = firstNonEmpty(education.GPA, education.gpa, education["Grade Point Average"]);
    if (gpa) education.GPA = normalizeGpaValue(gpa);
    const graduationDate = firstNonEmpty(education["Graduation year"], education["Graduation Year"], education.End, education["End Date"], education.To);
    if (graduationDate) {
      const yearMatch = String(graduationDate).match(/\b(19|20)\d{2}\b/);
      education["Graduation year"] = yearMatch?.[0] || graduationDate;
    }
    if (isAffirmative(education.isCurrent) || isAffirmative(education["Most Recent"])) education["This is my most recent education"] = "Yes";
    return education;
  });
}
function formatWorkExperienceAnswers(answer) {
  answer.workExperience = (answer.workExperience || []).map(workItem => {
    const work = {
      ...workItem
    };
    const company = work.Company || work["Company Name"] || work.Employer || work.Organization;
    if (company) {
      work.Company = company;
      work.Employer = company;
      work["Employer Name"] = company;
    }
    const jobTitle = work["Job Title"] || work.Title || work.Position || work.Role;
    if (jobTitle) {
      work["Job Title"] = jobTitle;
      work.Title = jobTitle;
      work.Position = jobTitle;
    }
    const startDate = firstNonEmpty(work["Start Year/month"], work.Start, work["Start Date"], work.From);
    if (startDate) {
      const startDateText = toTrimmedString(startDate);
      work["Start Year/month"] = startDateText;
      work["Start Date"] = startDateText;
      work.From = toTrimmedString(firstNonEmpty(work.From, startDate));
    }
    const isCurrentJob = isAffirmative(work["I currently work here"]) || isAffirmative(work.Current) || isAffirmative(work.isCurrent);
    if (isCurrentJob) {
      const currentEndDate = firstNonEmpty(work["End Year/month"], work.End, work["End Date"], work.To);
      const currentEndDateText = currentEndDate ? isPresentDate(currentEndDate) ? formatCurrentDateLike(work["Start Year/month"], work["Start Date"], work.From) : toTrimmedString(currentEndDate) : formatCurrentDateLike(work["Start Year/month"], work["Start Date"], work.From);
      work["This is my most recent work experience"] = "Yes";
      work["I currently work here"] = "Yes";
      work.Current = "Yes";
      work["End Year/month"] = currentEndDateText;
      work["End Date"] = currentEndDateText;
      work.To = currentEndDateText;
      work.End = currentEndDateText;
      return work;
    }
    const endDate = firstNonEmpty(work["End Year/month"], work.End, work["End Date"], work.To);
    if (endDate) {
      const endDateText = isPresentDate(endDate) ? formatCurrentDateLike(endDate, work["Start Year/month"], work["Start Date"], work.From) : toTrimmedString(endDate);
      work["End Year/month"] = endDateText;
      work["End Date"] = endDateText;
      work.To = toTrimmedString(firstNonEmpty(work.To, endDate));
    } else if ("End Year/month" in work || "End" in work || "End Date" in work || "To" in work) {
      const fallbackEndDate = formatCurrentDateLike(work["Start Year/month"], work["Start Date"], work.From);
      work["End Year/month"] = fallbackEndDate;
      work["End Date"] = fallbackEndDate;
      work.To = fallbackEndDate;
    }
    const description = work.Description || work.Responsibilities || work["Role Description"] || work.jobDescriptions;
    if (description) {
      work.Description = description;
      work.Responsibilities = description;
      work["Role Description"] = description;
    }
    if ("isCurrent" in work) if (isAffirmative(work.isCurrent)) {
      work["I currently work here"] = "Yes";
      work.Current = "Yes";
    } else {
      work["I currently work here"] = "No";
      work.Current = "No";
    }
    return work;
  });
}
export function formatAnswer(answer) {
  formatRegularAnswers(answer);
  formatEducationAnswers(answer);
  formatWorkExperienceAnswers(answer);
  return answer;
}
