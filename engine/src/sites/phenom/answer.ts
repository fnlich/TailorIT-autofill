import { STATE_MAP } from "../../constants/general";
import { toNationalPhoneValue } from "../../core/phone-country-code/index";
import { TERMS_CONSENT_LABEL } from "../../constants/sites/phenom";
function normalizeKey(text) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}
export function isPhenomEmploymentDescriptionLabel(label) {
  return /^(?:(?:job|role|position|work|employment)?descriptions?|(?:job|key)?responsibilities|dutiesandresponsibilities|duties)$/.test(normalizeKey(label));
}
function getFirstNonEmptyString(value) {
  const values = Array.isArray(value) ? value : [value];
  return values.find(item => typeof item === "string" && item.trim().length > 0)?.trim();
}
export function getPhenomEmploymentDescription(label, experience) {
  if (Object.prototype.hasOwnProperty.call(experience, label)) return getFirstNonEmptyString(experience[label]);
  const matchingKeys = Object.keys(experience).filter(key => normalizeKey(key) === normalizeKey(label));
  if (matchingKeys.length === 1) return getFirstNonEmptyString(experience[matchingKeys[0]]);
  if (matchingKeys.length > 1) return;
  const jobDescriptions = getFirstNonEmptyString(experience.jobDescriptions);
  if (jobDescriptions) return jobDescriptions;
  const descriptions = new Set(Object.entries(experience).filter(([key]) => isPhenomEmploymentDescriptionLabel(key)).map(([, value]) => getFirstNonEmptyString(value)).filter(description => description !== undefined));
  return descriptions.size === 1 ? [...descriptions][0] : undefined;
}
function normalizeCountry(country) {
  const trimmedCountry = String(country ?? "").trim();
  const lowerCountry = trimmedCountry.toLowerCase();
  return lowerCountry ? lowerCountry === "canada" || lowerCountry === "ca" ? "Canada" : lowerCountry === "united states" || lowerCountry === "united states of america" || lowerCountry === "usa" || lowerCountry === "us" ? "United States" : trimmedCountry : "";
}
function getFirstPresentValue(source, keys) {
  for (const key of keys) {
    const value = source?.[key];
    if (value != null && (typeof value !== "string" || value.trim() !== "")) return value;
  }
}
function fillFromAliases(target, targetKey, aliasKeys) {
  if (!target || getFirstPresentValue(target, [targetKey]) != null) return;
  const aliasValue = getFirstPresentValue(target, aliasKeys);
  if (aliasValue != null) target[targetKey] = aliasValue;
}
function isTruthyFlag(value) {
  if (value === true || value === 1) return true;
  const normalized = String(value ?? "").trim().toLowerCase();
  return normalized === "true" || normalized === "yes" || normalized === "1" || normalized === "current";
}
function isEmptyValue(value) {
  return value == null || (Array.isArray(value) ? value.length === 0 : typeof value === "string" && value.trim() === "");
}
function applyTermsConsentDefault(answer) {
  if (answer.regular && TERMS_CONSENT_LABEL in answer.regular && isEmptyValue(answer.regular[TERMS_CONSENT_LABEL])) answer.regular[TERMS_CONSENT_LABEL] = ["Yes"];
  const consentField = answer.fillDataList?.find(field => field?.name === TERMS_CONSENT_LABEL);
  if (consentField && isEmptyValue(consentField.value)) consentField.value = ["Yes"];
}
function isPhoneCountryCodeLabel(label) {
  const normalized = label.trim().toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return normalized === "country code" || normalized.includes("phone country code") || normalized.includes("country/region phone code") || compact.includes("phonecountrycode") || compact.includes("countryphonecode") || compact.includes("countryregionphonecode") || compact.includes("country") && compact.includes("phone") && compact.includes("code");
}
function findPhoneCountryCode(regular) {
  for (const key of Object.keys(regular)) {
    if (!isPhoneCountryCodeLabel(key)) continue;
    const value = regular[key];
    const firstValue = Array.isArray(value) ? value.find(Boolean) : value;
    const countryCode = String(firstValue ?? "").trim();
    if (countryCode) return countryCode;
  }
}
function isCountryLabel(label) {
  const normalized = label.trim().toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return normalized === "country" || normalized === "country/region" || normalized === "country or region" || normalized === "place of residence - country" || compact === "country" || compact === "countryregion" || compact === "countryorregion" || compact === "placeofresidencecountry";
}
function toSkillList(value) {
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap(item => String(item ?? "").split(/[,;\n]/)).map(skill => skill.trim()).filter(Boolean);
}
function isPhoneLabel(label) {
  const normalized = label.trim().toLowerCase().replace(/[.:*\s]+$/, "");
  return /^(?:(?:primary|secondary|alternate|alternative|home|work|business|contact|preferred)\s+)?(?:phone|telephone|mobile(?:\s+phone)?|cell(?:\s+phone)?)(?:\s+(?:number|no))?$/.test(normalized);
}
function extractSkills(answer) {
  const fillDataList = answer.fillDataList || answer.fill_data_list || [];
  if (Array.isArray(fillDataList)) {
    const skillsField = fillDataList.find(field => isSkillsLabel(String(field?.name ?? "")));
    const skills = toSkillList(skillsField?.value);
    if (skills.length > 0) return skills;
  }
  const regular = answer.regular || {};
  const skillsKey = Object.keys(regular).find(isSkillsLabel);
  return toSkillList(skillsKey ? regular[skillsKey] : undefined);
}
function isSkillsLabel(label) {
  const normalized = label.trim().toLowerCase().replace(/[.:*\s]+$/, "");
  return normalized === "skills" || normalized === "selected skills" || normalized === "type to add skills" || normalized === "separate each skill with a comma";
}
function applySkillsToRegular(answer) {
  const skills = Array.isArray(answer.skills) ? answer.skills.map(skill => String(skill ?? "").trim()).filter(Boolean) : [];
  if (skills.length === 0) return;
  const skillsText = skills.join(", ");
  const regular = answer.regular || {};
  const skillKeys = Object.keys(regular).filter(isSkillsLabel);
  if (skillKeys.length === 0) {
    regular.Skills = skillsText;
    answer.regular = regular;
    return;
  }
  for (const skillKey of skillKeys) if (getFirstPresentValue(regular, [skillKey]) == null) regular[skillKey] = skillsText;
  if (getFirstPresentValue(regular, ["Skills"]) == null) regular.Skills = skillsText;
}
export function formatAnswer(answer) {
  const profileData = answer?.profile_data || answer?.profileData;
  const country = normalizeCountry(answer.country) || normalizeCountry(profileData?.country);
  const skills = extractSkills(answer);
  if (skills.length > 0) answer.skills = skills;
  applySkillsToRegular(answer);
  applyTermsConsentDefault(answer);
  if (answer.regular) {
    if (country && getFirstPresentValue(answer.regular, ["Place of Residence - Country"]) == null) answer.regular["Place of Residence - Country"] = country;
    const phoneCountryCode = findPhoneCountryCode(answer.regular);
    for (const key of Object.keys(answer.regular)) {
      const value = answer.regular[key];
      const normalizedKey = key.trim().toLowerCase();
      if (country && !isPhoneCountryCodeLabel(key) && isCountryLabel(key)) answer.regular[key] = country;
      if (typeof value === "string" && /^\+?[\d\s()./-]+$/.test(value.trim()) && /\d/.test(value) && !isPhoneCountryCodeLabel(key) && isPhoneLabel(key)) answer.regular[key] = toNationalPhoneValue(value, phoneCountryCode);
      if (typeof value === "string" && normalizedKey === "state") answer.regular[key] = STATE_MAP[value] ?? value;
    }
  }
  if (Array.isArray(answer.education)) for (const education of answer.education) {
    if (education && education.Study != null && education["Field of Study"] == null) education["Field of Study"] = education.Study;
    fillFromAliases(education, "Start Date", ["Start"]);
    fillFromAliases(education, "End Date", ["End"]);
  }
  if (Array.isArray(answer.workExperience)) for (const experience of answer.workExperience) if (experience) {
    fillFromAliases(experience, "Employer", ["Company", "Company Name"]);
    fillFromAliases(experience, "Job Title", ["Title", "Position"]);
    fillFromAliases(experience, "Start Date", ["Start"]);
    fillFromAliases(experience, "End Date", ["End"]);
    if (!Object.keys(experience).some(key => normalizeKey(key) === "jobdescription")) fillFromAliases(experience, "Job Description", ["Role Description", "Role description", "jobDescriptions", "Job Descriptions"]);
    if (getFirstPresentValue(experience, ["End Date"]) == null && isTruthyFlag(experience.isCurrent)) experience["End Date"] = "current";
  }
  return answer;
}
