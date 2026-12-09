import { STATE_MAP } from "../../constants/general";
import { toNameTitleCase } from "../../utils/string";
import { timing, answerRules } from "./rules-contract";
import { MONTH_NUMBER_REGEXP } from "../../constants/sites/greenhouse";
const getPhoneCcMaxDigits = timing.phoneCcMaxDigits;
const isPhoneCcKey = normalizedKey => answerRules.phoneCcNormalizedKeys().includes(normalizedKey);
const isPhoneCcValue = value => answerRules.phoneCcValueRegExps().some(regExp => regExp.test(value));
function buildSchoolNameCandidates(schoolName) {
  const candidates = new Set();
  const trimmedName = schoolName.trim();
  if (!trimmedName) return [];
  candidates.add(trimmedName);
  const baseNames = [trimmedName];
  for (const prefix of answerRules.schoolNameStripPrefixes()) if (trimmedName.startsWith(prefix)) {
    const strippedName = trimmedName.slice(prefix.length).trim();
    candidates.add(strippedName);
    baseNames.push(strippedName);
    break;
  }
  const connectors = answerRules.schoolNameConnectors();
  for (const baseName of baseNames) for (const connector of connectors) if (baseName.includes(connector)) {
    for (const otherConnector of connectors) if (otherConnector !== connector) {
      const escapedConnector = connector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const variant = baseName.replace(RegExp(escapedConnector, "g"), otherConnector);
      candidates.add(variant);
    }
    break;
  }
  return [...Array.from(candidates).sort((nameA, nameB) => nameA.length - nameB.length), answerRules.schoolFallbackOption()];
}
const getMonthAbbreviations = answerRules.monthAbbreviations;
function toTwoDigitMonth(month) {
  const trimmedMonth = month.trim();
  if (MONTH_NUMBER_REGEXP.test(trimmedMonth)) return trimmedMonth.padStart(2, "0");
  const monthIndex = getMonthAbbreviations().indexOf(trimmedMonth);
  return monthIndex >= 0 ? String(monthIndex + 1).padStart(2, "0") : "";
}
function toMonthAbbreviation(month) {
  const trimmedMonth = month.trim();
  return MONTH_NUMBER_REGEXP.test(trimmedMonth) ? getMonthAbbreviations()[Number(trimmedMonth) - 1] || "" : getMonthAbbreviations().includes(trimmedMonth) ? trimmedMonth : "";
}
export function resolveGreenhouseDateInputValue(label, answer, input) {
  const value = Array.isArray(answer) ? answer[0] || "" : answer;
  if (typeof value !== "string") return String(value ?? "");
  const normalizedLabel = label.toLowerCase().replace(/\s+/g, " ").trim();
  const isMonthField = answerRules.dateMonthFieldRegExp().test(normalizedLabel);
  if (!isMonthField) return value;
  const isTwoDigitMonth = input?.getAttribute?.("maxlength") === "2" || input?.getAttribute?.("placeholder") === answerRules.monthTwoDigitPlaceholder() || input?.placeholder === answerRules.monthTwoDigitPlaceholder();
  return isTwoDigitMonth ? toTwoDigitMonth(value) || value : toMonthAbbreviation(value) || value;
}
function expandStateAbbreviation(location) {
  const parts = location.split(",").map(part => part.trim());
  if (parts.length < 2) return null;
  const stateCode = parts[1].replace(/\./g, "").toUpperCase();
  const stateName = STATE_MAP[stateCode];
  return stateName ? (parts[1] = stateName, parts.join(", ")) : null;
}
function normalizeKey(key) {
  return key.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
}
function hasPhoneCountryCodeAnswer(answer) {
  return Object.entries(answer.regular || {}).some(([key, value]) => {
    const normalizedKey = normalizeKey(key);
    const text = String(value ?? "").trim();
    return isPhoneCcKey(normalizedKey) && text.length > 0 || normalizedKey === answerRules.phoneCcLooseKey() && isPhoneCcValue(text);
  });
}
function findPhoneCountryCodeAnswer(answer) {
  for (const [key, value] of Object.entries(answer.regular || {})) {
    const normalizedKey = normalizeKey(key);
    const text = String(value ?? "").trim();
    if (text && (isPhoneCcKey(normalizedKey) || normalizedKey === answerRules.phoneCcLooseKey() && isPhoneCcValue(text))) return normalizePhoneCountryCode(text);
  }
  return null;
}
function parseCombinedPhone(phone) {
  const match = String(phone ?? "").match(answerRules.phoneCombinedValueRegExp());
  if (!match?.[1] || !match[2]) return null;
  const digits = match[2].replace(/\D/g, "");
  return digits ? `${match[1]} ${digits}` : null;
}
function normalizePhoneCountryCode(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const plusCode = text.match(answerRules.phonePlusCodeRegExp())?.[1];
  if (plusCode) return `+${plusCode}`;
  const digits = text.replace(/\D/g, "");
  return digits && digits.length <= getPhoneCcMaxDigits() ? `+${digits}` : null;
}
function getProfilePhoneCountryCode(answer) {
  return normalizePhoneCountryCode(answer.profileData?.phoneCountryCode ?? answer.profileData?.phone_country_code ?? answer.profile_data?.phoneCountryCode ?? answer.profile_data?.phone_country_code);
}
function formatFullPhone(answer) {
  const phone = String(answer.regular?.[answerRules.phoneFieldLabel()] ?? "");
  const combinedPhone = parseCombinedPhone(phone);
  if (combinedPhone) return combinedPhone;
  const prefixMatch = phone.match(answerRules.phonePrefixSplitRegExp());
  if (prefixMatch?.[1] && prefixMatch[2]) {
    const localDigits = prefixMatch[2].replace(/\D/g, "");
    if (localDigits) return `${prefixMatch[1]} ${localDigits}`;
  }
  const digits = phone.replace(/\D/g, "");
  if (!digits) return phone;
  const countryCode = getProfilePhoneCountryCode(answer);
  return countryCode ? `${countryCode} ${digits}` : digits;
}
function formatLocalPhone(answer) {
  const phone = String(answer.regular?.[answerRules.phoneFieldLabel()] ?? "");
  const countryCode = findPhoneCountryCodeAnswer(answer);
  if (countryCode) {
    const escapedCode = countryCode.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const prefixRegExp = RegExp(`^\\s*(?:\\(\\s*${escapedCode}\\s*\\)|${escapedCode})\\D+(.+)$`);
    const match = phone.match(prefixRegExp);
    if (match) {
      const localDigits = match[1].replace(/\D/g, "");
      if (localDigits) return localDigits;
    }
  }
  const digits = phone.replace(/\D/g, "");
  return digits || phone;
}
export function formatAnswer(answer) {
  if (answer.regular) {
    const nameLabels = answerRules.nameTitleCaseLabels();
    for (const nameLabel of nameLabels) if (answer.regular[nameLabel] && typeof answer.regular[nameLabel] === "string") answer.regular[nameLabel] = toNameTitleCase(answer.regular[nameLabel]);
    answer.regular[answerRules.phoneFieldLabel()] = hasPhoneCountryCodeAnswer(answer) ? formatLocalPhone(answer) : formatFullPhone(answer);
    const cityKeys = answerRules.locationCityAnswerKeys();
    const cityKey = cityKeys[0] in answer.regular ? cityKeys[0] : cityKeys[1];
    const cityAnswer = answer.regular[cityKey];
    if (cityAnswer != null) {
      const cities = typeof cityAnswer === "string" ? [cityAnswer] : Array.isArray(cityAnswer) ? [...cityAnswer] : [];
      const cityOptions = [];
      for (let city of cities) {
        if (typeof city !== "string") continue;
        city = city.replace(answerRules.locationCountrySuffixRegExp(), "").trim();
        const expandedCity = expandStateAbbreviation(city);
        if (expandedCity && expandedCity !== city) cityOptions.push(expandedCity);
        cityOptions.push(city);
      }
      if (cityOptions.length > 0) answer.regular[cityKey] = cityOptions;
    }
    const websiteKey = Object.keys(answer.regular).find(key => key.toLowerCase() === answerRules.websiteFieldLabel());
    const hasLinkedinField = Object.keys(answer.regular).some(fieldKey => fieldKey.toLowerCase().includes(answerRules.linkedinFieldKeyword()));
    if (websiteKey && hasLinkedinField) {
      const websiteValue = Array.isArray(answer.regular[websiteKey]) ? answer.regular[websiteKey][0] : answer.regular[websiteKey];
      if (typeof websiteValue === "string" && websiteValue.toLowerCase().includes(answerRules.linkedinUrlKeyword())) delete answer.regular[websiteKey];
    }
  }
  if (answer.education && answer.education.length > 0) for (const education of answer.education) {
    if (education?.School) {
      const school = education.School;
      const schoolName = typeof school === "string" ? school : Array.isArray(school) ? school[0] ?? "" : String(school ?? "");
      if (schoolName.trim()) {
        education["School original answer"] = schoolName;
        education.School = buildSchoolNameCandidates(schoolName);
      }
    }
    if (education?.Degree) {
      const degree = typeof education.Degree === "string" ? education.Degree : Array.isArray(education.Degree) ? education.Degree[0] ?? "" : String(education.Degree ?? "");
      if (degree.trim()) education["Degree original answer"] = degree;
    }
    if (education?.Study) {
      if (education?.Discipline) {
        const discipline = Array.isArray(education.Discipline) ? education.Discipline[0] : education.Discipline;
        education.Discipline = discipline;
        if (String(discipline ?? "").trim()) education["Discipline original answer"] = String(discipline);
      } else {
        education.Discipline = education.Study;
        if (String(education.Study ?? "").trim()) education["Discipline original answer"] = String(education.Study);
      }
    } else if (education?.Discipline) {
      const disciplineText = typeof education.Discipline === "string" ? education.Discipline : Array.isArray(education.Discipline) ? education.Discipline[0] ?? "" : String(education.Discipline ?? "");
      if (disciplineText.trim()) education["Discipline original answer"] = disciplineText;
    }
  }
  if (answer.workExperience && answer.workExperience.length > 0) {
    for (const experience of answer.workExperience) if (experience?.isCurrent !== undefined) {
      const isCurrent = experience.isCurrent === true || experience.isCurrent === "true" || experience.isCurrent === "True" || experience.isCurrent === 1 || experience.isCurrent === "1";
      experience[answerRules.currentRoleAnswerLabel()] = isCurrent ? answerRules.booleanOptionTexts()[0] : answerRules.booleanOptionTexts()[1];
    }
  }
  return answer;
}
