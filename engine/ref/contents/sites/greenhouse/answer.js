var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveGreenhouseDateInputValue",
    () => resolveGreenhouseDateInputValue
  ),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _constants = require("~constants"),
  _string = require("~utils/string"),
  _rulesContract = require("./rules-contract");
let getPhoneCcMaxDigits = _rulesContract.timing.phoneCcMaxDigits,
  isPhoneCcKey = normalizedKey => (0, _rulesContract.answerRules).phoneCcNormalizedKeys().includes(normalizedKey),
  isPhoneCcValue = value => (0, _rulesContract.answerRules).phoneCcValueRegExps().some(regExp => regExp.test(value));
function buildSchoolNameCandidates(schoolName) {
  let candidates = new Set, trimmedName = schoolName.trim();
  if (!trimmedName) return [];
  candidates.add(trimmedName);
  let baseNames = [trimmedName];
  for (let prefix of (0, _rulesContract.answerRules).schoolNameStripPrefixes())
    if (trimmedName.startsWith(prefix)) {
      let strippedName = trimmedName.slice(prefix.length).trim();
      candidates.add(strippedName), baseNames.push(strippedName);
      break
    }
  let connectors = (0, _rulesContract.answerRules).schoolNameConnectors();
  for (let baseName of baseNames)
    for (let connector of connectors)
      if (baseName.includes(connector)) {
        for (let otherConnector of connectors)
          if (otherConnector !== connector) {
            let escapedConnector = connector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
              variant = baseName.replace(RegExp(escapedConnector, "g"), otherConnector);
            candidates.add(variant)
          }
        break
      }
  return [
    ...Array.from(candidates).sort((nameA, nameB) => nameA.length - nameB.length),
    (0, _rulesContract.answerRules).schoolFallbackOption()
  ]
}
let getMonthAbbreviations = _rulesContract.answerRules.monthAbbreviations,
  MONTH_NUMBER_REGEXP = /^(0?[1-9]|1[0-2])$/;
function toTwoDigitMonth(month) {
  let trimmedMonth = month.trim();
  if (MONTH_NUMBER_REGEXP.test(trimmedMonth)) return trimmedMonth.padStart(2, "0");
  let monthIndex = getMonthAbbreviations().indexOf(trimmedMonth);
  return monthIndex >= 0 ? String(monthIndex + 1).padStart(2, "0") : ""
}
function toMonthAbbreviation(month) {
  let trimmedMonth = month.trim();
  return MONTH_NUMBER_REGEXP.test(trimmedMonth)
    ? getMonthAbbreviations()[Number(trimmedMonth) - 1] || ""
    : getMonthAbbreviations().includes(trimmedMonth) ? trimmedMonth : ""
}
function resolveGreenhouseDateInputValue(label, answer, input) {
  let value = Array.isArray(answer) ? answer[0] || "" : answer;
  if ("string" != typeof value) return String(value ?? "");
  let normalizedLabel = label.toLowerCase().replace(/\s+/g, " ").trim(),
    isMonthField = (0, _rulesContract.answerRules).dateMonthFieldRegExp().test(normalizedLabel);
  if (!isMonthField) return value;
  let isTwoDigitMonth = input?.getAttribute?.("maxlength") === "2"
    || input?.getAttribute?.("placeholder") === (0, _rulesContract.answerRules).monthTwoDigitPlaceholder()
    || input?.placeholder === (0, _rulesContract.answerRules).monthTwoDigitPlaceholder();
  return isTwoDigitMonth ? toTwoDigitMonth(value) || value : toMonthAbbreviation(value) || value
}
function expandStateAbbreviation(location) {
  let parts = location.split(",").map(part => part.trim());
  if (parts.length < 2) return null;
  let stateCode = parts[1].replace(/\./g, "").toUpperCase(),
    stateName = _constants.STATE_MAP[stateCode];
  return stateName ? (parts[1] = stateName, parts.join(", ")) : null
}
function normalizeKey(key) {
  return key.replace(/[^a-zA-Z0-9]/g, "").toLowerCase()
}
function hasPhoneCountryCodeAnswer(answer) {
  return Object.entries(answer.regular || {})
    .some(([key, value]) => {
      let normalizedKey = normalizeKey(key),
        text = String(value ?? "").trim();
      return isPhoneCcKey(normalizedKey) && text.length > 0
        || normalizedKey === (0, _rulesContract.answerRules).phoneCcLooseKey() && isPhoneCcValue(text)
    })
}
function findPhoneCountryCodeAnswer(answer) {
  for (let[key, value]of Object.entries(answer.regular || {})) {
    let normalizedKey = normalizeKey(key),
      text = String(value ?? "").trim();
    if (text
      && (isPhoneCcKey(normalizedKey)
        || normalizedKey === (0, _rulesContract.answerRules).phoneCcLooseKey() && isPhoneCcValue(text))) return normalizePhoneCountryCode(text)
  }
  return null
}
function parseCombinedPhone(phone) {
  let match = String(phone ?? "").match((0, _rulesContract.answerRules).phoneCombinedValueRegExp());
  if (!match?.[1] || !match[2]) return null;
  let digits = match[2].replace(/\D/g, "");
  return digits ? `${match[1]} ${digits}` : null
}
function normalizePhoneCountryCode(value) {
  let text = String(value ?? "").trim();
  if (!text) return null;
  let plusCode = text.match(_rulesContract.answerRules.phonePlusCodeRegExp())?.[1];
  if (plusCode) return`+${plusCode}`;
  let digits = text.replace(/\D/g, "");
  return digits && digits.length <= getPhoneCcMaxDigits() ? `+${digits}` : null
}
function getProfilePhoneCountryCode(answer) {
  return normalizePhoneCountryCode(answer.profileData?.phoneCountryCode
    ?? answer.profileData?.phone_country_code
    ?? answer.profile_data?.phoneCountryCode
    ?? answer.profile_data?.phone_country_code)
}
function formatFullPhone(answer) {
  let phone = String(answer.regular?.[_rulesContract.answerRules.phoneFieldLabel()] ?? ""),
    combinedPhone = parseCombinedPhone(phone);
  if (combinedPhone) return combinedPhone;
  let prefixMatch = phone.match((0, _rulesContract.answerRules).phonePrefixSplitRegExp());
  if (prefixMatch?.[1] && prefixMatch[2]) {
    let localDigits = prefixMatch[2].replace(/\D/g, "");
    if (localDigits) return`${prefixMatch[1]} ${localDigits}`
  }
  let digits = phone.replace(/\D/g, "");
  if (!digits) return phone;
  let countryCode = getProfilePhoneCountryCode(answer);
  return countryCode ? `${countryCode} ${digits}` : digits
}
function formatLocalPhone(answer) {
  let phone = String(answer.regular?.[_rulesContract.answerRules.phoneFieldLabel()] ?? ""),
    countryCode = findPhoneCountryCodeAnswer(answer);
  if (countryCode) {
    let escapedCode = countryCode.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      prefixRegExp = RegExp(`^\\s*(?:\\(\\s*${escapedCode}\\s*\\)|${escapedCode})\\D+(.+)$`),
      match = phone.match(prefixRegExp);
    if (match) {
      let localDigits = match[1].replace(/\D/g, "");
      if (localDigits) return localDigits
    }
  }
  let digits = phone.replace(/\D/g, "");
  return digits || phone
}
function formatAnswer(answer) {
  if (answer.regular) {
    let nameLabels = (0, _rulesContract.answerRules).nameTitleCaseLabels();
    for (let nameLabel of nameLabels)
      answer.regular[nameLabel]
        && "string" == typeof answer.regular[nameLabel]
        && (answer.regular[nameLabel] = (0, _string.toNameTitleCase)(answer.regular[nameLabel]));
    answer.regular[(0, _rulesContract.answerRules).phoneFieldLabel()] = hasPhoneCountryCodeAnswer(answer) ? formatLocalPhone(answer) : formatFullPhone(answer);
    let cityKeys = (0, _rulesContract.answerRules).locationCityAnswerKeys(),
      cityKey = cityKeys[0] in answer.regular ? cityKeys[0] : cityKeys[1],
      cityAnswer = answer.regular[cityKey];
    if (null != cityAnswer) {
      let cities = "string" == typeof cityAnswer ? [cityAnswer] : Array.isArray(cityAnswer) ? [...cityAnswer] : [],
        cityOptions = [];
      for (let city of cities) {
        if ("string" != typeof city) continue;
        city = city.replace((0, _rulesContract.answerRules).locationCountrySuffixRegExp(), "").trim();
        let expandedCity = expandStateAbbreviation(city);
        expandedCity && expandedCity !== city && cityOptions.push(expandedCity),
          cityOptions.push(city)
      }
      cityOptions.length > 0 && (answer.regular[cityKey] = cityOptions)
    }
    let websiteKey = Object.keys(answer.regular)
        .find(key => key.toLowerCase() === (0, _rulesContract.answerRules).websiteFieldLabel()),
      hasLinkedinField = Object.keys(answer.regular)
        .some(fieldKey => fieldKey.toLowerCase().includes((0, _rulesContract.answerRules).linkedinFieldKeyword()));
    if (websiteKey && hasLinkedinField) {
      let websiteValue = Array.isArray(answer.regular[websiteKey]) ? answer.regular[websiteKey][0] : answer.regular[websiteKey];
      "string" == typeof websiteValue
        && websiteValue.toLowerCase().includes((0, _rulesContract.answerRules).linkedinUrlKeyword())
        && delete answer.regular[websiteKey]
    }
  }
  if (answer.education && answer.education.length > 0)
    for (let education of answer.education) {
      if (education?.School) {
        let school = education.School,
          schoolName = "string" == typeof school ? school : Array.isArray(school) ? school[0] ?? "" : String(school ?? "");
        schoolName.trim()
          && (education["School original answer"] = schoolName,
            education.School = buildSchoolNameCandidates(schoolName))
      }
      if (education?.Degree) {
        let degree = "string" == typeof education.Degree
          ? education.Degree
          : Array.isArray(education.Degree) ? education.Degree[0] ?? "" : String(education.Degree ?? "");
        degree.trim() && (education["Degree original answer"] = degree)
      }
      if (education?.Study) {
        if (education?.Discipline) {
          let discipline = Array.isArray(education.Discipline) ? education.Discipline[0] : education.Discipline;
          education.Discipline = discipline,
            String(discipline ?? "").trim() && (education["Discipline original answer"] = String(discipline))
        } else
          education.Discipline = education.Study,
            String(education.Study ?? "").trim() && (education["Discipline original answer"] = String(education.Study))
      } else if (education?.Discipline) {
        let disciplineText = "string" == typeof education.Discipline
          ? education.Discipline
          : Array.isArray(education.Discipline) ? education.Discipline[0] ?? "" : String(education.Discipline ?? "");
        disciplineText.trim() && (education["Discipline original answer"] = disciplineText)
      }
    }
  if (answer.workExperience && answer.workExperience.length > 0) {
    for (let experience of answer.workExperience)
      if (experience?.isCurrent !== undefined) {
        let isCurrent = true === experience.isCurrent
          || "true" === experience.isCurrent
          || "True" === experience.isCurrent
          || 1 === experience.isCurrent
          || "1" === experience.isCurrent;
        experience[(0, _rulesContract.answerRules).currentRoleAnswerLabel()] = isCurrent
          ? (0, _rulesContract.answerRules).booleanOptionTexts()[0]
          : (0, _rulesContract.answerRules).booleanOptionTexts()[1]
      }
  }
  return answer
}
