var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _constants = require("~constants"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _gpa = require("~utils/gpa"),
  _string = require("~utils/string");
function normalizeStateName(rawState) {
  let firstValue = Array.isArray(rawState) ? rawState.find(Boolean) : rawState,
    stateText = String(firstValue ?? "").trim();
  if (!stateText) return null;
  let stateCode = stateText.replace(/\./g, "").toUpperCase();
  if (_constants.STATE_MAP[stateCode]) return _constants.STATE_MAP[stateCode];
  let lowerState = stateText.toLowerCase();
  return Object.values(_constants.STATE_MAP).find(stateName => stateName.toLowerCase() === lowerState) || null
}
function normalizeCountryName(rawCountry) {
  let firstValue = Array.isArray(rawCountry) ? rawCountry.find(Boolean) : rawCountry,
    countryText = String(firstValue ?? "").trim();
  return countryText
    ? /^(us|usa|u\.s\.|u\.s\.a\.|united states of america)$/i.test(countryText)
      ? "United States"
      : /^(ca|can)$/i.test(countryText) ? "Canada" : countryText
    : null
}
function splitSkillList(rawSkills) {
  let skillValues = Array.isArray(rawSkills) ? rawSkills : [rawSkills];
  return skillValues
    .flatMap(skillValue => String(skillValue ?? "").split(/[\n,;]/))
    .map(skill => skill.trim())
    .filter(Boolean)
}
function findFillDataValue(answer, fieldName) {
  let fillDataList = answer.fillDataList || answer.fill_data_list || [];
  if (!Array.isArray(fillDataList)) return;
  let matchedFillData = fillDataList.find(fillData => String(fillData?.name ?? "").replace(/\s+/g, " ").trim().toLowerCase() === fieldName.toLowerCase());
  return matchedFillData?.value
}
function getProfileSkills(answer) {
  return answer.profile_data?.skills || answer.profileData?.skills || answer.skills
}
function getProfileField(answer, fieldKey) {
  return answer.profile_data?.[fieldKey] || answer.profileData?.[fieldKey] || answer[fieldKey]
}
function firstNonEmpty(...candidates) {
  for (let candidate of candidates) {
    let firstValue = Array.isArray(candidate) ? candidate.find(item => String(item ?? "").trim()) : candidate;
    if (String(firstValue ?? "").trim()) return firstValue
  }
  return ""
}
function isAffirmative(rawValue) {
  let firstValue = Array.isArray(rawValue) ? rawValue.find(Boolean) : rawValue;
  return /^(yes|true|1|checked|current|present)$/i.test(String(firstValue ?? "").trim())
}
function isPresentDate(rawValue) {
  let firstValue = Array.isArray(rawValue) ? rawValue.find(Boolean) : rawValue;
  return /^(present|current|now)$/i.test(String(firstValue ?? "").trim())
}
function toTrimmedString(rawValue) {
  let firstValue = Array.isArray(rawValue) ? rawValue.find(Boolean) : rawValue;
  return String(firstValue ?? "").trim()
}
function isPhoneCodeLabel(label) {
  let compactLabel = label.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  return compactLabel.includes("phone") && compactLabel.includes("code")
}
function tokenizeLabel(label) {
  return label.replace(/[_/-]+/g, " ").toLowerCase().split(/\s+/).filter(Boolean)
}
function isStateLabel(label) {
  let tokens = tokenizeLabel(label);
  return !!tokens.some(token => "state" === token || "province" === token)
    && tokens.every(token => ["state", "region", "province", "county", "territory", "current", "of", "residence", "residency"].includes(token))
}
function isCountryLabel(label) {
  let tokens = tokenizeLabel(label);
  return !!tokens.includes("country")
    && tokens.every(token => ["country", "region", "current", "of", "residence", "residency"].includes(token))
}
function isVisaSponsorshipLabel(label) {
  return /sponsor/i.test(label) && /visa/i.test(label)
}
function formatPhoneNumber(phone, countryCodeAnswer) {
  let{ dialCode: dialCode, national: national } = (0, _phoneCountryCode.decomposePhone)(phone, countryCodeAnswer);
  if (dialCode && "1" !== dialCode) return (0, _phoneCountryCode.toInternationalPhoneValue)(phone, countryCodeAnswer) || phone;
  let digits = national.replace(/\D/g, "");
  return 10 === digits.length ? `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}` : national || phone
}
function formatCurrentDateLike(...referenceDates) {
  let dateTexts = referenceDates.map(toTrimmedString).filter(Boolean),
    sampleDate = dateTexts.find(dateText => !isPresentDate(dateText)) || "";
  return /^\d{1,2}\/\d{4}$/.test(sampleDate)
    ? (0, _dayjsDefault.default)().format("M/YYYY")
    : /^\d{4}[-/]\d{1,2}$/.test(sampleDate)
      ? (0, _dayjsDefault.default)().format("YYYY-M")
      : /[A-Za-z]/.test(sampleDate)
        ? (0, _dayjsDefault.default)().format("MMM-YYYY")
        : (0, _dayjsDefault.default)().format("M/YYYY")
}
function formatRegularAnswers(answer) {
  answer.regular = { ...answer.regular || {} };
  let sponsorshipAnswers = Object
      .entries(answer.regular)
      .filter(([label]) => isVisaSponsorshipLabel(label))
      .map(([key, value]) => ({ key: key, value: toTrimmedString(value) })),
    firstName = answer.regular["Legal First Name"] || answer.regular["First Name"] || answer.regular["First name"];
  firstName && !answer.regular["Legal First Name"] && (answer.regular["Legal First Name"] = firstName);
  let lastName = answer.regular["Legal Last Name"] || answer.regular["Last Name"] || answer.regular["Last name"];
  lastName && !answer.regular["Legal Last Name"] && (answer.regular["Legal Last Name"] = lastName);
  let phoneCountryCode = (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(answer);
  for (let label of Object.keys(answer.regular)) {
    let fieldValue = answer.regular[label];
    if (/^(legal )?(first|last) name$/i.test(label) && "string" == typeof fieldValue) {
      answer.regular[label] = (0, _string.toNameTitleCase)(fieldValue);
      continue
    }
    if (isStateLabel(label)) {
      let stateName = normalizeStateName(fieldValue) || normalizeStateName(getProfileField(answer, "state"));
      stateName && (answer.regular[label] = stateName);
      continue
    }
    if (isCountryLabel(label)) {
      let countryName = normalizeCountryName(getProfileField(answer, "country")) || normalizeCountryName(fieldValue);
      countryName && (answer.regular[label] = countryName);
      continue
    }
    /phone|mobile/i.test(label)
      && !isPhoneCodeLabel(label)
      && "string" == typeof fieldValue
      && (answer.regular[label] = formatPhoneNumber(fieldValue, phoneCountryCode))
  }
  let profileState = normalizeStateName(getProfileField(answer, "state"));
  profileState && !Object.keys(answer.regular).some(isStateLabel) && (answer.regular.State = profileState);
  let profileCountry = normalizeCountryName(getProfileField(answer, "country"));
  profileCountry
    && !Object.keys(answer.regular).some(isCountryLabel)
    && (answer.regular["Country/Region"] = profileCountry);
  let fillDataSkills = splitSkillList(findFillDataValue(answer, "Add skills")),
    regularSkills = splitSkillList(answer.regular["Add skills"]),
    answeredSkills = fillDataSkills.length ? fillDataSkills : regularSkills,
    profileSkills = splitSkillList(getProfileSkills(answer)),
    skills = answeredSkills.length ? answeredSkills : profileSkills;
  for (let{ key: sponsorshipKey, value: originalValue }of (skills.length > 0 && (answer.skills = skills, answer.regular["Add skills"] = skills),
    sponsorshipAnswers))
    console.info(`[BrassRingAutofill] sponsorship-answer-normalization ${JSON.stringify({
      before: originalValue,
      after: toTrimmedString(answer.regular[sponsorshipKey]),
      treatedAsState: isStateLabel(sponsorshipKey),
      treatedAsCountry: isCountryLabel(sponsorshipKey)
    })}`)
}
function formatEducationAnswers(answer) {
  answer.education = (answer.education || []).map(educationItem => {
    let education = { ...educationItem },
      school = firstNonEmpty(
        education["School / Educational institution"],
        education.School,
        education.rawSchool,
        education["School or University"],
        education.University,
        education.Institution
      );
    school && (education["School / Educational institution"] = school);
    let major = firstNonEmpty(
      education["Major area of study"],
      education.Study,
      education.rawMajor,
      education["Field of Study"],
      education.Major
    );
    major && (education["Major area of study"] = major);
    let degree = firstNonEmpty(education.Degree, education.rawDegree, education["Degree Type"]);
    degree && (education.Degree = degree);
    let gpa = firstNonEmpty(education.GPA, education.gpa, education["Grade Point Average"]);
    gpa && (education.GPA = (0, _gpa.normalizeGpaValue)(gpa));
    let graduationDate = firstNonEmpty(
      education["Graduation year"],
      education["Graduation Year"],
      education.End,
      education["End Date"],
      education.To
    );
    if (graduationDate) {
      let yearMatch = String(graduationDate).match(/\b(19|20)\d{2}\b/);
      education["Graduation year"] = yearMatch?.[0] || graduationDate
    }
    return (isAffirmative(education.isCurrent) || isAffirmative(education["Most Recent"]))
      && (education["This is my most recent education"] = "Yes"),
      education
  })
}
function formatWorkExperienceAnswers(answer) {
  answer.workExperience = (answer.workExperience || []).map(workItem => {
    let work = { ...workItem },
      company = work.Company || work["Company Name"] || work.Employer || work.Organization;
    company && (work.Company = company,
      work.Employer = company,
      work["Employer Name"] = company);
    let jobTitle = work["Job Title"] || work.Title || work.Position || work.Role;
    jobTitle && (work["Job Title"] = jobTitle,
      work.Title = jobTitle,
      work.Position = jobTitle);
    let startDate = firstNonEmpty(work["Start Year/month"], work.Start, work["Start Date"], work.From);
    if (startDate) {
      let startDateText = toTrimmedString(startDate);
      work["Start Year/month"] = startDateText,
        work["Start Date"] = startDateText,
        work.From = toTrimmedString(firstNonEmpty(work.From, startDate))
    }
    let isCurrentJob = isAffirmative(work["I currently work here"]) || isAffirmative(work.Current) || isAffirmative(work.isCurrent);
    if (isCurrentJob) {
      let currentEndDate = firstNonEmpty(work["End Year/month"], work.End, work["End Date"], work.To),
        currentEndDateText = currentEndDate
          ? isPresentDate(currentEndDate)
            ? formatCurrentDateLike(work["Start Year/month"], work["Start Date"], work.From)
            : toTrimmedString(currentEndDate)
          : formatCurrentDateLike(work["Start Year/month"], work["Start Date"], work.From);
      return work["This is my most recent work experience"] = "Yes",
        work["I currently work here"] = "Yes",
        work.Current = "Yes",
        work["End Year/month"] = currentEndDateText,
        work["End Date"] = currentEndDateText,
        work.To = currentEndDateText,
        work.End = currentEndDateText,
        work
    }
    let endDate = firstNonEmpty(work["End Year/month"], work.End, work["End Date"], work.To);
    if (endDate) {
      let endDateText = isPresentDate(endDate)
        ? formatCurrentDateLike(endDate, work["Start Year/month"], work["Start Date"], work.From)
        : toTrimmedString(endDate);
      work["End Year/month"] = endDateText,
        work["End Date"] = endDateText,
        work.To = toTrimmedString(firstNonEmpty(work.To, endDate))
    } else if ("End Year/month" in work || "End" in work || "End Date" in work || "To" in work) {
      let fallbackEndDate = formatCurrentDateLike(work["Start Year/month"], work["Start Date"], work.From);
      work["End Year/month"] = fallbackEndDate,
        work["End Date"] = fallbackEndDate,
        work.To = fallbackEndDate
    }
    let description = work.Description || work.Responsibilities || work["Role Description"] || work.jobDescriptions;
    return description
      && (work.Description = description,
        work.Responsibilities = description,
        work["Role Description"] = description),
      "isCurrent" in work
        && (isAffirmative(work.isCurrent)
          ? (work["I currently work here"] = "Yes", work.Current = "Yes")
          : (work["I currently work here"] = "No", work.Current = "No")),
      work
  })
}
function formatAnswer(answer) {
  return formatRegularAnswers(answer),
    formatEducationAnswers(answer),
    formatWorkExperienceAnswers(answer),
    answer
}
