import { PHONE_COUNTRY_CODE_LABEL, resolvePhoneAnswerText, resolvePhoneCountryCodeAnswer, resolvePhoneFieldValue } from "../../core/phone-country-code/index";
import { IGNORED_LABEL_PATTERNS, LABEL_PUNCTUATION_REGEX } from "../../constants/sites/avature";
export function isAvatureDefaultTermsConsentRule(rule) {
  return rule.type === "checkbox" && rule.$checkboxs?.length === 1 && /^yes, i have read and consent to the terms and conditions[.!]?\s*\*?$/i.test(String(rule.label ?? "").replace(/\s+/g, " ").trim());
}
// \u3040-\u30ff = hiragana and katakana, \u3400-\u4dbf = CJK ideographs (extension A), \u4e00-\u9fff = CJK ideographs, \uf900-\ufaff = CJK compatibility ideographs, \uac00-\ud7af = hangul syllables
export function normalizeAvatureLabel(label) {
  return String(label ?? "").replace(/\s+/g, " ").replace(/\*/g, "").replace(/\s*Select an option\s*$/i, "").trim();
}
function isSameAvatureLabel(labelA, labelB) {
  const normalize = value => String(value ?? "").replace(LABEL_PUNCTUATION_REGEX, "").replace(/\s*\*\s*/g, "").replace(/\s+/g, " ").toLowerCase().trim();
  const normalizedA = normalize(labelA);
  const normalizedB = normalize(labelB);
  return !!normalizedA && normalizedA === normalizedB;
}
export function isAvaturePhoneCountryCodeLabel(label) {
  const normalizedLabel = normalizeAvatureLabel(label).toLowerCase().replace(/\s*\/\s*/g, "/");
  return normalizedLabel === "country/territory code";
}
export function isAvaturePhoneNumberLabel(label) {
  const normalizedLabel = normalizeAvatureLabel(label).toLowerCase();
  return /\bphone\b/.test(normalizedLabel) && !/(country|territory|dial|calling|code)/.test(normalizedLabel);
}
export function getAvatureRequestFieldLabel(label) {
  return isAvaturePhoneCountryCodeLabel(label) ? PHONE_COUNTRY_CODE_LABEL : label;
}
export function getAvatureRegularRecordForRule(rule, rules, answer) {
  const regular = answer.regular && typeof answer.regular === "object" && !Array.isArray(answer.regular) ? answer.regular : {};
  const duplicateRules = rules.filter(candidateRule => isSameAvatureLabel(rule.label, candidateRule.label));
  if (duplicateRules.length < 2) return regular;
  const regularWithoutDuplicates = Object.fromEntries(Object.entries(regular).filter(([key]) => !isSameAvatureLabel(rule.label, key)));
  const duplicateAnswers = (answer.fillDataList || []).filter(fillData => typeof fillData?.name === "string" && isSameAvatureLabel(rule.label, fillData.name));
  const occurrence = duplicateRules.indexOf(rule);
  if (occurrence < 0 || duplicateAnswers.length !== duplicateRules.length) {
    console.warn("[Avature][DuplicateAnswer] unmatched", {
      ruleCount: duplicateRules.length,
      answerCount: duplicateAnswers.length
    });
    return regularWithoutDuplicates;
  }
  const matchedAnswer = duplicateAnswers[occurrence];
  return matchedAnswer ? (console.info("[Avature][DuplicateAnswer] mapped", {
    occurrence,
    ruleCount: duplicateRules.length,
    answerCount: duplicateAnswers.length
  }), {
    ...regularWithoutDuplicates,
    [rule.label]: matchedAnswer.value
  }) : (console.warn("[Avature][DuplicateAnswer] missing-occurrence", {
    occurrence,
    ruleCount: duplicateRules.length,
    answerCount: duplicateAnswers.length
  }), regularWithoutDuplicates);
}
export function shouldIgnoreAvatureFieldLabel(label) {
  const normalizedLabel = normalizeAvatureLabel(label);
  return !normalizedLabel || IGNORED_LABEL_PATTERNS.some(pattern => pattern.test(normalizedLabel));
}
export function formatAnswer(answer, rules = []) {
  for (const rule of rules) if (isAvatureDefaultTermsConsentRule(rule) && !rules.some(otherRule => isSameAvatureLabel(otherRule.label, rule.label) && !isAvatureDefaultTermsConsentRule(otherRule))) for (const fillData of (answer.regular = {
    ...(answer.regular || {}),
    [rule.label]: [rule.label]
  }, answer.fillDataList ?? [])) if (isSameAvatureLabel(fillData.name, rule.label)) fillData.value = [rule.label];
  const toYearMonth = dateValue => {
    const dateText = String(dateValue ?? "").trim();
    if (!dateText) return;
    if (/^\d{4}-\d{2}$/.test(dateText)) return dateText;
    const isoDateMatch = dateText.match(/^(\d{4}-\d{2})-\d{2}$/);
    if (isoDateMatch) return isoDateMatch[1];
    const monthYearMatch = dateText.match(/^([A-Za-z]+)[,\s]+(\d{4})$/);
    if (monthYearMatch) {
      const monthName = monthYearMatch[1].toLowerCase();
      const monthIndex = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"].indexOf(monthName);
      if (monthIndex >= 0) return `${monthYearMatch[2]}-${String(monthIndex + 1).padStart(2, "0")}`;
    }
    return dateText;
  };
  if (answer.regular) {
    const countryCodeText = resolvePhoneAnswerText(answer.regular["Country/Territory Code"]);
    if (countryCodeText && !Object.hasOwn(answer.regular, PHONE_COUNTRY_CODE_LABEL)) answer.regular[PHONE_COUNTRY_CODE_LABEL] = answer.regular["Country/Territory Code"];
    const phoneCountryCode = resolvePhoneCountryCodeAnswer(answer, [PHONE_COUNTRY_CODE_LABEL, "Country/Territory Code"]);
    if (phoneCountryCode) for (const [label, value] of Object.entries(answer.regular)) {
      if (!isAvaturePhoneNumberLabel(label)) continue;
      const phoneText = resolvePhoneAnswerText(value);
      if (!phoneText) continue;
      const phoneValue = resolvePhoneFieldValue(phoneText, phoneCountryCode);
      answer.regular[label] = Array.isArray(value) ? [phoneValue] : phoneValue;
    }
  }
  if (answer.workExperience && answer.workExperience.length > 0) for (const experience of answer.workExperience) {
    if (experience) {
      const pickFirstFilled = (...candidates) => candidates.find(candidate => String(candidate ?? "").trim() !== "");
      const company = pickFirstFilled(experience.Company, experience.Employer, experience["Company Name"], experience["Current employer"]);
      if (company) {
        if (!experience.Company) experience.Company = company;
        if (!experience.Employer) experience.Employer = company;
        if (!experience["Company Name"]) experience["Company Name"] = company;
        if (!experience["Current employer"]) experience["Current employer"] = company;
      }
      const jobTitle = pickFirstFilled(experience["Job Title"], experience["Position title"], experience["Current position title"], experience["Position Title"]);
      if (jobTitle) {
        if (!experience["Job Title"]) experience["Job Title"] = jobTitle;
        if (!experience["Position title"]) experience["Position title"] = jobTitle;
        if (!experience["Position Title"]) experience["Position Title"] = jobTitle;
        if (!experience["Current position title"]) experience["Current position title"] = jobTitle;
      }
      const responsibilities = pickFirstFilled(experience.Responsibilities, experience.jobDescriptions, experience["Job Description"], experience.Description);
      if (responsibilities && !experience.Responsibilities) experience.Responsibilities = responsibilities;
    }
    if (experience && "isCurrent" in experience) for (const key of (experience["Current Job?"] = experience.isCurrent === true ? "Yes" : "No", experience["Is current position?"] = experience.isCurrent === true ? "Yes" : "No", Object.keys(experience))) {
      if (key === "isCurrent") continue;
      const lowerKey = key.toLowerCase();
      const isCurrentFlagKey = lowerKey.includes("current") && !lowerKey.includes("employer") && !lowerKey.includes("title") && !lowerKey.includes("start date");
      if (isCurrentFlagKey) experience[key] = experience.isCurrent === true ? "Yes" : "No";
    }
    const startDate = toYearMonth(experience["Start Date"] ?? experience.Start);
    const endDate = toYearMonth(experience["End Date"] ?? experience.End);
    if (startDate) experience["Start Date"] = startDate;
    if (endDate) experience["End Date"] = endDate;
    if (startDate) {
      if (!experience["Start date"]) experience["Start date"] = startDate;
      if (!experience["Start date in current position"]) experience["Start date in current position"] = startDate;
    }
    if (endDate && !experience["End date"]) experience["End date"] = endDate;
  }
  if (answer.education && answer.education.length > 0) for (const educationItem of answer.education) {
    const isEmptyValue = fieldValue => fieldValue == null || fieldValue === "" || Array.isArray(fieldValue) && fieldValue.every(item => String(item ?? "").trim() === "");
    const firstNonEmpty = (...values) => values.find(candidateValue => String(candidateValue ?? "").trim() !== "");
    const school = firstNonEmpty(educationItem["University/School"], educationItem.Institution, educationItem.School, educationItem["School Name"], educationItem.University);
    if (school) {
      if (isEmptyValue(educationItem["University/School"])) educationItem["University/School"] = school;
      if (isEmptyValue(educationItem.Institution)) educationItem.Institution = school;
      if (isEmptyValue(educationItem.School)) educationItem.School = school;
    }
    const degree = firstNonEmpty(educationItem["Degree Level"], educationItem["Degree Type"], educationItem.Degree);
    if (degree) {
      if (!educationItem["Degree Level"]) educationItem["Degree Level"] = degree;
      if (!educationItem["Degree Type"]) educationItem["Degree Type"] = degree;
    }
    const major = firstNonEmpty(educationItem["Major(s)"], educationItem.Major, educationItem["Specialization/Major"], educationItem.Specialization, educationItem.Concentration, educationItem["Area of Study"], educationItem["Field of Study"], educationItem.Study, educationItem.Discipline);
    if (major) {
      if (!educationItem["Major(s)"]) educationItem["Major(s)"] = major;
      if (!educationItem.Major) educationItem.Major = major;
      if (!educationItem["Field of Study"]) educationItem["Field of Study"] = major;
    }
    const minor = firstNonEmpty(educationItem["Minor(s)"], educationItem.Minor);
    if (minor) {
      if (!educationItem["Minor(s)"]) educationItem["Minor(s)"] = minor;
      if (!educationItem.Minor) educationItem.Minor = minor;
    }
    const gpa = firstNonEmpty(educationItem["Cumulative GPA"], educationItem.GPA, educationItem.gpa);
    if (gpa) {
      if (!educationItem["Cumulative GPA"]) educationItem["Cumulative GPA"] = gpa;
      if (!educationItem.GPA) educationItem.GPA = gpa;
    }
    const graduateKeys = Object.keys(educationItem).filter(fieldKey => fieldKey.toLowerCase().includes("graduate"));
    if ("isCurrent" in educationItem && graduateKeys.length > 0) console.info("[Avature][EducationGraduate] explicit-answer-only", {
      hasExplicitAnswer: graduateKeys.some(graduateKey => !isEmptyValue(educationItem[graduateKey])),
      hasIsCurrent: true
    });
    const educationStartDate = toYearMonth(educationItem["Start Date"] ?? educationItem.Start);
    const educationEndDate = toYearMonth(educationItem["End Date"] ?? educationItem.End);
    const graduationDate = toYearMonth(educationItem["Graduation Month/Year"] ?? educationItem["Graduation Date"] ?? educationItem["Graduation date"]);
    if (educationStartDate) educationItem["Start Date"] = educationStartDate;
    if (educationEndDate) educationItem["End Date"] = educationEndDate;
    if (graduationDate) {
      educationItem["Graduation Month/Year"] = graduationDate;
      educationItem["Graduation Date"] = graduationDate;
      educationItem["Graduation date"] = graduationDate;
    }
  }
  return answer;
}
