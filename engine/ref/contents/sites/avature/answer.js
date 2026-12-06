var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isAvatureDefaultTermsConsentRule",
    () => isAvatureDefaultTermsConsentRule
  ),
  parcelHelpers.export(exports, "normalizeAvatureLabel", () => normalizeAvatureLabel),
  parcelHelpers.export(
    exports,
    "isAvaturePhoneCountryCodeLabel",
    () => isAvaturePhoneCountryCodeLabel
  ),
  parcelHelpers.export(exports, "isAvaturePhoneNumberLabel", () => isAvaturePhoneNumberLabel),
  parcelHelpers.export(
    exports,
    "getAvatureRequestFieldLabel",
    () => getAvatureRequestFieldLabel
  ),
  parcelHelpers.export(
    exports,
    "getAvatureRegularRecordForRule",
    () => getAvatureRegularRecordForRule
  ),
  parcelHelpers.export(
    exports,
    "shouldIgnoreAvatureFieldLabel",
    () => shouldIgnoreAvatureFieldLabel
  ),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _phoneCountryCode = require("~core/phone-country-code");
function isAvatureDefaultTermsConsentRule(rule) {
  return "checkbox" === rule.type
    && rule.$checkboxs?.length === 1
    && /^yes, i have read and consent to the terms and conditions[.!]?\s*\*?$/i.test(String(rule.label ?? "").replace(/\s+/g, " ").trim())
}
let IGNORED_LABEL_PATTERNS = [
    /^job country$/i, /^job lob2$/i, /^job region$/i, /^job record type$/i, /^source/i,
    /^record type/i, /^dedupingby$/i
  ],
  LABEL_PUNCTUATION_REGEX = /[^a-zA-Z0-9\s\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/g;  // \u3040-\u30ff = hiragana and katakana, \u3400-\u4dbf = CJK ideographs (extension A), \u4e00-\u9fff = CJK ideographs, \uf900-\ufaff = CJK compatibility ideographs, \uac00-\ud7af = hangul syllables
function normalizeAvatureLabel(label) {
  return String(label ?? "")
    .replace(/\s+/g, " ")
    .replace(/\*/g, "")
    .replace(
      /\s*Select an option\s*$/i,
      ""
    )
    .trim()
}
function isSameAvatureLabel(labelA, labelB) {
  let normalize = value => String(value ?? "")
      .replace(LABEL_PUNCTUATION_REGEX, "")
      .replace(/\s*\*\s*/g, "")
      .replace(
        /\s+/g,
        " "
      )
      .toLowerCase()
      .trim(),
    normalizedA = normalize(labelA),
    normalizedB = normalize(labelB);
  return !!normalizedA && normalizedA === normalizedB
}
function isAvaturePhoneCountryCodeLabel(label) {
  let normalizedLabel = normalizeAvatureLabel(label).toLowerCase().replace(/\s*\/\s*/g, "/");
  return "country/territory code" === normalizedLabel
}
function isAvaturePhoneNumberLabel(label) {
  let normalizedLabel = normalizeAvatureLabel(label).toLowerCase();
  return /\bphone\b/.test(normalizedLabel) && !/(country|territory|dial|calling|code)/.test(normalizedLabel)
}
function getAvatureRequestFieldLabel(label) {
  return isAvaturePhoneCountryCodeLabel(label) ? _phoneCountryCode.PHONE_COUNTRY_CODE_LABEL : label
}
function getAvatureRegularRecordForRule(rule, rules, answer) {
  let regular = answer.regular && "object" == typeof answer.regular && !Array.isArray(answer.regular) ? answer.regular : {},
    duplicateRules = rules.filter(candidateRule => isSameAvatureLabel(rule.label, candidateRule.label));
  if (duplicateRules.length < 2) return regular;
  let regularWithoutDuplicates = Object.fromEntries(Object.entries(regular).filter(([key]) => !isSameAvatureLabel(rule.label, key))),
    duplicateAnswers = (answer.fillDataList || []).filter(fillData => "string" == typeof fillData?.name && isSameAvatureLabel(rule.label, fillData.name)),
    occurrence = duplicateRules.indexOf(rule);
  if (occurrence < 0 || duplicateAnswers.length !== duplicateRules.length)
    return console.warn(
      "[Avature][DuplicateAnswer] unmatched",
      { ruleCount: duplicateRules.length, answerCount: duplicateAnswers.length }
    ),
      regularWithoutDuplicates;
  let matchedAnswer = duplicateAnswers[occurrence];
  return matchedAnswer
    ? (console.info("[Avature][DuplicateAnswer] mapped", {
      occurrence: occurrence,
      ruleCount: duplicateRules.length,
      answerCount: duplicateAnswers.length
    }),
      { ...regularWithoutDuplicates, [rule.label]: matchedAnswer.value })
    : (console.warn("[Avature][DuplicateAnswer] missing-occurrence", {
      occurrence: occurrence,
      ruleCount: duplicateRules.length,
      answerCount: duplicateAnswers.length
    }),
      regularWithoutDuplicates)
}
function shouldIgnoreAvatureFieldLabel(label) {
  let normalizedLabel = normalizeAvatureLabel(label);
  return !normalizedLabel || IGNORED_LABEL_PATTERNS.some(pattern => pattern.test(normalizedLabel))
}
function formatAnswer(answer, rules = []) {
  for (let rule of rules)
    if (isAvatureDefaultTermsConsentRule(rule)
      && !rules.some(otherRule => isSameAvatureLabel(otherRule.label, rule.label) && !isAvatureDefaultTermsConsentRule(otherRule)))
      for (let fillData of (answer.regular = { ...answer.regular || {}, [rule.label]: [rule.label] },
        answer.fillDataList ?? []))
        isSameAvatureLabel(fillData.name, rule.label) && (fillData.value = [rule.label]);
  let toYearMonth = dateValue => {
    let dateText = String(dateValue ?? "").trim();
    if (!dateText) return;
    if (/^\d{4}-\d{2}$/.test(dateText)) return dateText;
    let isoDateMatch = dateText.match(/^(\d{4}-\d{2})-\d{2}$/);
    if (isoDateMatch) return isoDateMatch[1];
    let monthYearMatch = dateText.match(/^([A-Za-z]+)[,\s]+(\d{4})$/);
    if (monthYearMatch) {
      let monthName = monthYearMatch[1].toLowerCase(),
        monthIndex = [
          "january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
          "november", "december"
        ].indexOf(monthName);
      if (monthIndex >= 0) return`${monthYearMatch[2]}-${String(monthIndex + 1).padStart(2, "0")}`
    }
    return dateText
  };
  if (answer.regular) {
    let countryCodeText = (0, _phoneCountryCode.resolvePhoneAnswerText)(answer.regular["Country/Territory Code"]);
    countryCodeText
      && !Object.hasOwn(answer.regular, _phoneCountryCode.PHONE_COUNTRY_CODE_LABEL)
      && (answer.regular[_phoneCountryCode.PHONE_COUNTRY_CODE_LABEL] = answer.regular["Country/Territory Code"]);
    let phoneCountryCode = (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(
      answer,
      [_phoneCountryCode.PHONE_COUNTRY_CODE_LABEL, "Country/Territory Code"]
    );
    if (phoneCountryCode)
      for (let[label, value]of Object.entries(answer.regular)) {
        if (!isAvaturePhoneNumberLabel(label)) continue;
        let phoneText = (0, _phoneCountryCode.resolvePhoneAnswerText)(value);
        if (!phoneText) continue;
        let phoneValue = (0, _phoneCountryCode.resolvePhoneFieldValue)(phoneText, phoneCountryCode);
        answer.regular[label] = Array.isArray(value) ? [phoneValue] : phoneValue
      }
  }
  if (answer.workExperience && answer.workExperience.length > 0)
    for (let experience of answer.workExperience) {
      if (experience) {
        let pickFirstFilled = (...candidates) => candidates.find(candidate => "" !== String(candidate ?? "").trim()),
          company = pickFirstFilled(
            experience.Company,
            experience.Employer,
            experience["Company Name"],
            experience["Current employer"]
          );
        company
          && (experience.Company || (experience.Company = company),
            experience.Employer || (experience.Employer = company),
            experience["Company Name"] || (experience["Company Name"] = company),
            experience["Current employer"] || (experience["Current employer"] = company));
        let jobTitle = pickFirstFilled(
          experience["Job Title"],
          experience["Position title"],
          experience["Current position title"],
          experience["Position Title"]
        );
        jobTitle
          && (experience["Job Title"] || (experience["Job Title"] = jobTitle),
            experience["Position title"] || (experience["Position title"] = jobTitle),
            experience["Position Title"] || (experience["Position Title"] = jobTitle),
            experience["Current position title"] || (experience["Current position title"] = jobTitle));
        let responsibilities = pickFirstFilled(
          experience.Responsibilities,
          experience.jobDescriptions,
          experience["Job Description"],
          experience.Description
        );
        responsibilities && !experience.Responsibilities && (experience.Responsibilities = responsibilities)
      }
      if (experience && "isCurrent" in experience)
        for (let key of (experience["Current Job?"] = true === experience.isCurrent ? "Yes" : "No",
          experience["Is current position?"] = true === experience.isCurrent ? "Yes" : "No",
          Object.keys(experience))) {
          if ("isCurrent" === key) continue;
          let lowerKey = key.toLowerCase(),
            isCurrentFlagKey = lowerKey.includes("current")
              && !lowerKey.includes("employer")
              && !lowerKey.includes("title")
              && !lowerKey.includes("start date");
          isCurrentFlagKey && (experience[key] = true === experience.isCurrent ? "Yes" : "No")
        }
      let startDate = toYearMonth(experience["Start Date"] ?? experience.Start),
        endDate = toYearMonth(experience["End Date"] ?? experience.End);
      startDate && (experience["Start Date"] = startDate),
        endDate && (experience["End Date"] = endDate),
        startDate
          && (experience["Start date"] || (experience["Start date"] = startDate),
            experience["Start date in current position"] || (experience["Start date in current position"] = startDate)),
        endDate && !experience["End date"] && (experience["End date"] = endDate)
    }
  if (answer.education && answer.education.length > 0)
    for (let educationItem of answer.education) {
      let isEmptyValue = fieldValue => null == fieldValue
          || "" === fieldValue
          || Array.isArray(fieldValue) && fieldValue.every(item => "" === String(item ?? "").trim()),
        firstNonEmpty = (...values) => values.find(candidateValue => "" !== String(candidateValue ?? "").trim()),
        school = firstNonEmpty(
          educationItem["University/School"],
          educationItem.Institution,
          educationItem.School,
          educationItem["School Name"],
          educationItem.University
        );
      school
        && (isEmptyValue(educationItem["University/School"]) && (educationItem["University/School"] = school),
          isEmptyValue(educationItem.Institution) && (educationItem.Institution = school),
          isEmptyValue(educationItem.School) && (educationItem.School = school));
      let degree = firstNonEmpty(
        educationItem["Degree Level"],
        educationItem["Degree Type"],
        educationItem.Degree
      );
      degree
        && (educationItem["Degree Level"] || (educationItem["Degree Level"] = degree),
          educationItem["Degree Type"] || (educationItem["Degree Type"] = degree));
      let major = firstNonEmpty(
        educationItem["Major(s)"],
        educationItem.Major,
        educationItem["Specialization/Major"],
        educationItem.Specialization,
        educationItem.Concentration,
        educationItem["Area of Study"],
        educationItem["Field of Study"],
        educationItem.Study,
        educationItem.Discipline
      );
      major
        && (educationItem["Major(s)"] || (educationItem["Major(s)"] = major),
          educationItem.Major || (educationItem.Major = major),
          educationItem["Field of Study"] || (educationItem["Field of Study"] = major));
      let minor = firstNonEmpty(educationItem["Minor(s)"], educationItem.Minor);
      minor
        && (educationItem["Minor(s)"] || (educationItem["Minor(s)"] = minor),
          educationItem.Minor || (educationItem.Minor = minor));
      let gpa = firstNonEmpty(educationItem["Cumulative GPA"], educationItem.GPA, educationItem.gpa);
      gpa
        && (educationItem["Cumulative GPA"] || (educationItem["Cumulative GPA"] = gpa),
          educationItem.GPA || (educationItem.GPA = gpa));
      let graduateKeys = Object.keys(educationItem).filter(fieldKey => fieldKey.toLowerCase().includes("graduate"));
      "isCurrent" in educationItem
        && graduateKeys.length > 0
        && console.info("[Avature][EducationGraduate] explicit-answer-only", {
          hasExplicitAnswer: graduateKeys.some(graduateKey => !isEmptyValue(educationItem[graduateKey])),
          hasIsCurrent: true
        });
      let educationStartDate = toYearMonth(educationItem["Start Date"] ?? educationItem.Start),
        educationEndDate = toYearMonth(educationItem["End Date"] ?? educationItem.End),
        graduationDate = toYearMonth(educationItem["Graduation Month/Year"] ?? educationItem["Graduation Date"] ?? educationItem["Graduation date"]);
      educationStartDate && (educationItem["Start Date"] = educationStartDate),
        educationEndDate && (educationItem["End Date"] = educationEndDate),
        graduationDate
          && (educationItem["Graduation Month/Year"] = graduationDate,
            educationItem["Graduation Date"] = graduationDate,
            educationItem["Graduation date"] = graduationDate)
    }
  return answer
}
