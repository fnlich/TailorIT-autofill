var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isPhenomEmploymentDescriptionLabel",
    () => isPhenomEmploymentDescriptionLabel
  ),
  parcelHelpers.export(
    exports,
    "getPhenomEmploymentDescription",
    () => getPhenomEmploymentDescription
  ),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _constants = require("~constants"),
  _phoneCountryCode = require("~core/phone-country-code");
let TERMS_CONSENT_LABEL = "Yes, I have read and consent to the terms and conditions";
function normalizeKey(text) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "")
}
function isPhenomEmploymentDescriptionLabel(label) {
  return /^(?:(?:job|role|position|work|employment)?descriptions?|(?:job|key)?responsibilities|dutiesandresponsibilities|duties)$/.test(normalizeKey(label))
}
function getFirstNonEmptyString(value) {
  let values = Array.isArray(value) ? value : [value];
  return values.find(item => "string" == typeof item && item.trim().length > 0)?.trim()
}
function getPhenomEmploymentDescription(label, experience) {
  if (Object.prototype.hasOwnProperty.call(experience, label)) return getFirstNonEmptyString(experience[label]);
  let matchingKeys = Object.keys(experience).filter(key => normalizeKey(key) === normalizeKey(label));
  if (1 === matchingKeys.length) return getFirstNonEmptyString(experience[matchingKeys[0]]);
  if (matchingKeys.length > 1) return;
  let jobDescriptions = getFirstNonEmptyString(experience.jobDescriptions);
  if (jobDescriptions) return jobDescriptions;
  let descriptions = new Set(Object
    .entries(experience)
    .filter(([key]) => isPhenomEmploymentDescriptionLabel(key))
    .map(([, value]) => getFirstNonEmptyString(value))
    .filter(description => undefined !== description));
  return 1 === descriptions.size ? [...descriptions][0] : undefined
}
function normalizeCountry(country) {
  let trimmedCountry = String(country ?? "").trim(),
    lowerCountry = trimmedCountry.toLowerCase();
  return lowerCountry
    ? "canada" === lowerCountry || "ca" === lowerCountry
      ? "Canada"
      : "united states" === lowerCountry
        || "united states of america" === lowerCountry
        || "usa" === lowerCountry
        || "us" === lowerCountry
        ? "United States"
        : trimmedCountry
    : ""
}
function getFirstPresentValue(source, keys) {
  for (let key of keys) {
    let value = source?.[key];
    if (null != value && ("string" != typeof value || "" !== value.trim())) return value
  }
}
function fillFromAliases(target, targetKey, aliasKeys) {
  if (!target || null != getFirstPresentValue(target, [targetKey])) return;
  let aliasValue = getFirstPresentValue(target, aliasKeys);
  null != aliasValue && (target[targetKey] = aliasValue)
}
function isTruthyFlag(value) {
  if (true === value || 1 === value) return true;
  let normalized = String(value ?? "").trim().toLowerCase();
  return "true" === normalized || "yes" === normalized || "1" === normalized || "current" === normalized
}
function isEmptyValue(value) {
  return null == value || (Array.isArray(value) ? 0 === value.length : "string" == typeof value && "" === value.trim())
}
function applyTermsConsentDefault(answer) {
  answer.regular
    && TERMS_CONSENT_LABEL in answer.regular
    && isEmptyValue(answer.regular[TERMS_CONSENT_LABEL])
    && (answer.regular[TERMS_CONSENT_LABEL] = ["Yes"]);
  let consentField = answer.fillDataList?.find(field => field?.name === TERMS_CONSENT_LABEL);
  consentField && isEmptyValue(consentField.value) && (consentField.value = ["Yes"])
}
function isPhoneCountryCodeLabel(label) {
  let normalized = label.trim().toLowerCase(),
    compact = normalized.replace(/[^a-z0-9]/g, "");
  return "country code" === normalized
    || normalized.includes("phone country code")
    || normalized.includes("country/region phone code")
    || compact.includes("phonecountrycode")
    || compact.includes("countryphonecode")
    || compact.includes("countryregionphonecode")
    || compact.includes("country") && compact.includes("phone") && compact.includes("code")
}
function findPhoneCountryCode(regular) {
  for (let key of Object.keys(regular)) {
    if (!isPhoneCountryCodeLabel(key)) continue;
    let value = regular[key],
      firstValue = Array.isArray(value) ? value.find(Boolean) : value,
      countryCode = String(firstValue ?? "").trim();
    if (countryCode) return countryCode
  }
}
function isCountryLabel(label) {
  let normalized = label.trim().toLowerCase(),
    compact = normalized.replace(/[^a-z0-9]/g, "");
  return "country" === normalized
    || "country/region" === normalized
    || "country or region" === normalized
    || "place of residence - country" === normalized
    || "country" === compact
    || "countryregion" === compact
    || "countryorregion" === compact
    || "placeofresidencecountry" === compact
}
function toSkillList(value) {
  let values = Array.isArray(value) ? value : [value];
  return values.flatMap(item => String(item ?? "").split(/[,;\n]/)).map(skill => skill.trim()).filter(Boolean)
}
function isPhoneLabel(label) {
  let normalized = label.trim().toLowerCase().replace(/[.:*\s]+$/, "");
  return /^(?:(?:primary|secondary|alternate|alternative|home|work|business|contact|preferred)\s+)?(?:phone|telephone|mobile(?:\s+phone)?|cell(?:\s+phone)?)(?:\s+(?:number|no))?$/.test(normalized)
}
function extractSkills(answer) {
  let fillDataList = answer.fillDataList || answer.fill_data_list || [];
  if (Array.isArray(fillDataList)) {
    let skillsField = fillDataList.find(field => isSkillsLabel(String(field?.name ?? ""))),
      skills = toSkillList(skillsField?.value);
    if (skills.length > 0) return skills
  }
  let regular = answer.regular || {},
    skillsKey = Object.keys(regular).find(isSkillsLabel);
  return toSkillList(skillsKey ? regular[skillsKey] : undefined)
}
function isSkillsLabel(label) {
  let normalized = label.trim().toLowerCase().replace(/[.:*\s]+$/, "");
  return "skills" === normalized
    || "selected skills" === normalized
    || "type to add skills" === normalized
    || "separate each skill with a comma" === normalized
}
function applySkillsToRegular(answer) {
  let skills = Array.isArray(answer.skills) ? answer.skills.map(skill => String(skill ?? "").trim()).filter(Boolean) : [];
  if (0 === skills.length) return;
  let skillsText = skills.join(", "),
    regular = answer.regular || {},
    skillKeys = Object.keys(regular).filter(isSkillsLabel);
  if (0 === skillKeys.length) {
    regular.Skills = skillsText, answer.regular = regular;
    return
  }
  for (let skillKey of skillKeys)
    null == getFirstPresentValue(regular, [skillKey]) && (regular[skillKey] = skillsText);
  null == getFirstPresentValue(regular, ["Skills"]) && (regular.Skills = skillsText)
}
function formatAnswer(answer) {
  let profileData = answer?.profile_data || answer?.profileData,
    country = normalizeCountry(answer.country) || normalizeCountry(profileData?.country),
    skills = extractSkills(answer);
  if (skills.length > 0 && (answer.skills = skills),
    applySkillsToRegular(answer),
    applyTermsConsentDefault(answer),
    answer.regular) {
    country
      && null == getFirstPresentValue(answer.regular, ["Place of Residence - Country"])
      && (answer.regular["Place of Residence - Country"] = country);
    let phoneCountryCode = findPhoneCountryCode(answer.regular);
    for (let key of Object.keys(answer.regular)) {
      let value = answer.regular[key],
        normalizedKey = key.trim().toLowerCase();
      country && !isPhoneCountryCodeLabel(key) && isCountryLabel(key) && (answer.regular[key] = country),
        "string" == typeof value
          && /^\+?[\d\s()./-]+$/.test(value.trim())
          && /\d/.test(value)
          && !isPhoneCountryCodeLabel(key)
          && isPhoneLabel(key)
          && (answer.regular[key] = (0, _phoneCountryCode.toNationalPhoneValue)(value, phoneCountryCode)),
        "string" == typeof value && "state" === normalizedKey && (answer.regular[key] = _constants.STATE_MAP[value] ?? value)
    }
  }
  if (Array.isArray(answer.education))
    for (let education of answer.education)
      education
        && null != education.Study
        && null == education["Field of Study"]
        && (education["Field of Study"] = education.Study),
        fillFromAliases(education, "Start Date", ["Start"]),
        fillFromAliases(education, "End Date", ["End"]);
  if (Array.isArray(answer.workExperience))
    for (let experience of answer.workExperience)
      experience
        && (fillFromAliases(experience, "Employer", ["Company", "Company Name"]),
          fillFromAliases(experience, "Job Title", ["Title", "Position"]),
          fillFromAliases(experience, "Start Date", ["Start"]),
          fillFromAliases(experience, "End Date", ["End"]),
          Object.keys(experience).some(key => "jobdescription" === normalizeKey(key))
            || fillFromAliases(
              experience,
              "Job Description",
              ["Role Description", "Role description", "jobDescriptions", "Job Descriptions"]
            ),
          null == getFirstPresentValue(experience, ["End Date"])
            && isTruthyFlag(experience.isCurrent)
            && (experience["End Date"] = "current"));
  return answer
}
