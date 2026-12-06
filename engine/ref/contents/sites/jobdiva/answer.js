var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "JOBDIVA_PHONE_COUNTRY_CODE_LABEL",
    () => JOBDIVA_PHONE_COUNTRY_CODE_LABEL
  ),
  parcelHelpers.export(exports, "JOBDIVA_PHONE_TYPE_LABEL", () => JOBDIVA_PHONE_TYPE_LABEL),
  parcelHelpers.export(
    exports,
    "JOBDIVA_PHONE_WITH_COUNTRY_CODE_DESCRIPTION",
    () => JOBDIVA_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "resolveJobdivaCountryOption",
    () => resolveJobdivaCountryOption
  ),
  parcelHelpers.export(
    exports,
    "prepareJobdivaAnswerRequestRules",
    () => prepareJobdivaAnswerRequestRules
  ),
  parcelHelpers.export(exports, "normalizeJobdivaPhoneValue", () => normalizeJobdivaPhoneValue),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _phone = require("~utils/phone");
let JOBDIVA_PHONE_COUNTRY_CODE_LABEL = "Phone Country Code",
  JOBDIVA_PHONE_TYPE_LABEL = "Phone Type",
  JOBDIVA_PHONE_WITH_COUNTRY_CODE_DESCRIPTION = _phoneCountryCode.LOCAL_PHONE_DESCRIPTION,
  COUNTRY_ALIASES = {
    "cabo verde": ["Cape Verde"],
    "cote d ivoire ivory coast": ["Cote d'Ivoire"],
    curacao: ["Curacao"],
    "democratic republic of the congo": ["Congo, The Democratic Republic of the"],
    "federated states of micronesia": ["Micronesia (Federated States of)"],
    iran: ["Iran (Islamic Republic of)"],
    laos: ["Lao People's Democratic Republic"],
    libya: ["Libyan Arab Jamahiriya"],
    "macao sar": ["Macau"],
    moldova: ["Moldova, Republic of"],
    "north korea": ["Korea, Democratic People's Republic of"],
    "north macedonia": ["Macedonia, The Former Yugoslav Republic of"],
    "palestine state of": ["Palestinian Territory,Occupied"],
    russia: ["Russian Federation"],
    "south korea": ["Korea, Republic of"],
    taiwan: ["Taiwan, Republic of China"],
    tanzania: ["Tanzania, United Republic of"],
    "timor leste": ["East Timor"],
    turkiye: ["Turkey"],
    "united states of america": ["United States"],
    "vatican city state holy see": ["Holy See (Vatican City State)"],
    vietnam: ["Viet Nam"],
    "virgin islands british": ["Virgin Islands, British"],
    "virgin islands us": ["Virgin Islands, U.S."]
  };
function normalizeCountryKey(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(
      /[^a-z0-9]+/gi,
      " "
    )
    .trim()
    .toLowerCase()
}
function resolveJobdivaCountryOption(country, options) {
  let countryKey = normalizeCountryKey(country);
  if (!countryKey) return null;
  let optionsByKey = options.reduce(
      (optionMap, option) => {
        let optionKey = normalizeCountryKey(option);
        if (!optionKey) return optionMap;
        let keyOptions = optionMap.get(optionKey) || [];
        return keyOptions.push(option),
          optionMap.set(optionKey, keyOptions),
          optionMap
      },
      new Map
    ),
    candidateKeys = [countryKey, ...(COUNTRY_ALIASES[countryKey] || []).map(normalizeCountryKey)],
    matches = Array.from(new Set(candidateKeys.flatMap(key => optionsByKey.get(key) || [])));
  return 1 === matches.length ? matches[0] : null
}
function prepareJobdivaAnswerRequestRules(rules) {
  return rules.flatMap(rule => {
    if (rule.type !== _enums.FIELD_TYPE.SECTION || "phone" !== rule.label.trim().toLowerCase()) return [rule];
    let children = rule.children || [],
      typeRule = children.find(child => "type" === child.label.trim().toLowerCase()),
      countryRule = children.find(child => "country" === child.label.trim().toLowerCase()),
      textRule = children.find(child => "text" === child.label.trim().toLowerCase());
    return countryRule && textRule
      ? [
        ...typeRule ? [{ ...typeRule, label: JOBDIVA_PHONE_TYPE_LABEL }] : [],
        { ...countryRule, label: JOBDIVA_PHONE_COUNTRY_CODE_LABEL },
        {
          ...textRule,
          label: rule.label,
          description: JOBDIVA_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
        }
      ]
      : [rule]
  })
}
let MONTH_ALIASES = {
    jan: "January",
    january: "January",
    feb: "February",
    february: "February",
    mar: "March",
    march: "March",
    apr: "April",
    april: "April",
    may: "May",
    jun: "June",
    june: "June",
    jul: "July",
    july: "July",
    aug: "August",
    august: "August",
    sep: "September",
    sept: "September",
    september: "September",
    oct: "October",
    october: "October",
    nov: "November",
    november: "November",
    dec: "December",
    december: "December"
  },
  MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December"
  ],
  STATE_LABELS = ["State", "Province", "State / Province", "State/Province"];
function firstText(value) {
  return Array.isArray(value)
    ? value.map(firstText).find(Boolean) || ""
    : "string" == typeof value ? value.trim() : "number" == typeof value ? String(value) : ""
}
function stripPhoneCountryCode(phone, country) {
  let strippedPhone = (0, _phoneCountryCode.stripPhoneCountryCodePrefix)(phone, country);
  return strippedPhone.replace(/\D/g, "") || strippedPhone || phone
}
function extractNationalNumber(phone, countryCode) {
  let phoneText = firstText(phone);
  if (!phoneText) return "";
  let parsedPhone = (0, _phone.parsePhonePrefix)(phoneText),
    countryDigits = firstText(countryCode).replace(/\D/g, ""),
    hasPlusPrefix = /^\(?\+/.test(phoneText);
  return parsedPhone.dialCode && (hasPlusPrefix || parsedPhone.dialCode === countryDigits)
    ? parsedPhone.nationalNumber
    : phoneText.replace(/\D/g, "") || phoneText
}
function isNorthAmericanPhone(phone, country) {
  return "1" === (0, _phoneCountryCode.decomposePhone)(phone, country).dialCode
}
function parseMonthYear(value) {
  let text = firstText(value).trim().toLowerCase();
  if (!text) return null;
  let numericMatch = /^(\d{4})(?:[-/](\d{1,2})(?:[-/](\d{1,2}))?)?$/.exec(text);
  if (numericMatch) {
    let year = Number(numericMatch[1]),
      month = Number(numericMatch[2] || 1),
      day = Number(numericMatch[3] || 1),
      date = new Date(0);
    return (date.setUTCFullYear(year, month - 1, day),
      year < 1 || date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day)
      ? null
      : { year: numericMatch[1], month: numericMatch[2] ? MONTH_NAMES[month - 1] : "" }
  }
  let textMatch = /^([a-z]+)\.?(?:\s+(\d{1,2})(?:st|nd|rd|th)?[,]?)?(?:\s+(\d{4}))?$/.exec(text);
  if (!textMatch || !MONTH_ALIASES[textMatch[1]] || textMatch[3] && 1 > Number(textMatch[3]) || textMatch[2] && !textMatch[3]) return null;
  if (textMatch[2]) {
    let monthNumber = MONTH_NAMES.indexOf(MONTH_ALIASES[textMatch[1]]) + 1,
      date = new Date(0);
    if (date.setUTCFullYear(Number(textMatch[3]), monthNumber - 1, Number(textMatch[2])),
      date.getUTCMonth() + 1 !== monthNumber || date.getUTCDate() !== Number(textMatch[2]))
      return null
  }
  return { month: MONTH_ALIASES[textMatch[1]], year: textMatch[3] || "" }
}
function getMonthName(value) {
  return parseMonthYear(value)?.month || ""
}
function getYear(value) {
  return parseMonthYear(value)?.year || ""
}
function isTruthyFlag(value) {
  if (true === value || 1 === value) return true;
  let text = firstText(value).toLowerCase();
  return "true" === text || "yes" === text || "1" === text
}
function normalizeDateFields(item) {
  let fromMonthValue = item["From Month"] || item.From || item.from || item.Start || item.start,
    fromYearValue = item["From Year"] || item.Start || item.start || item.From || item.from,
    fromMonth = getMonthName(fromMonthValue);
  fromMonth && (item.From = item.From || fromMonth,
    item["From Month"] = item["From Month"] || fromMonth);
  let fromYear = getYear(fromYearValue);
  fromYear && (item["From Year"] = item["From Year"] || fromYear);
  let isCurrent = isTruthyFlag(item.isCurrent ?? item.is_current),
    toMonthValue = isCurrent
      ? item.End || item.end || item["To Month"] || item.To || item.to
      : item["To Month"] || item.To || item.to || item.End || item.end,
    toYearValue = isCurrent
      ? item.End || item.end || item["To Year"] || item.To || item.to
      : item["To Year"] || item.End || item.end || item.To || item.to,
    toMonth = getMonthName(toMonthValue);
  toMonth
    && (item.To = isCurrent ? toMonth : item.To || toMonth,
      item["To Month"] = isCurrent ? toMonth : item["To Month"] || toMonth);
  let toYear = getYear(toYearValue);
  toYear && (item["To Year"] = isCurrent ? toYear : item["To Year"] || toYear)
}
function normalizeCountryName(country) {
  let normalized = String(country ?? "").trim().toLowerCase();
  return normalized
    ? "canada" === normalized || "ca" === normalized
      ? "Canada"
      : "us" === normalized || "usa" === normalized || "united states" === normalized || "united states of america" === normalized
        ? "United States"
        : ""
    : ""
}
function hasStateAnswer(regular) {
  let stateLabels = new Set([...STATE_LABELS, "state", "province"]);
  return Object.keys(regular).some(key => !!stateLabels.has(key) && "" !== firstText(regular[key]))
}
function fillStateAnswer(answer) {
  if (hasStateAnswer(answer.regular)) return;
  let state = firstText(answer.state);
  if (state) for (let label of STATE_LABELS) answer.regular[label] = state
}
function normalizeJobdivaPhoneValue(value, country) {
  if (null == value) return null;
  if (Array.isArray(value)) {
    let firstValue = value.find(item => null != item && "" !== String(item).trim());
    return undefined === firstValue ? null : normalizeJobdivaPhoneValue(firstValue, country)
  }
  if ("string" == typeof value) {
    let text = value.trim();
    if (!text) return null;
    if (text.startsWith("{") && text.endsWith("}") || text.startsWith("[") && text.endsWith("]"))
      try {
        return normalizeJobdivaPhoneValue(JSON.parse(text), country)
      } catch {}
    return {
      type: "",
      country: isNorthAmericanPhone(text) ? normalizeCountryName(country) : "",
      text: stripPhoneCountryCode(text)
    }
  }
  if ("number" == typeof value) return normalizeJobdivaPhoneValue(String(value), country);
  if ("object" != typeof value) return null;
  let phoneObject = value,
    phoneText = firstText(phoneObject.text)
      || firstText(phoneObject.phone)
      || firstText(phoneObject.value)
      || firstText(phoneObject.number),
    phoneType = firstText(phoneObject.type),
    phoneCountry = firstText(phoneObject.country),
    normalizedPhoneCountry = normalizeCountryName(phoneCountry),
    fallbackCountry = normalizeCountryName(country),
    isNorthAmerican = isNorthAmericanPhone(phoneText, phoneCountry || normalizedPhoneCountry);
  return phoneText || phoneType || phoneCountry
    ? {
      type: phoneType,
      country: isNorthAmerican ? normalizedPhoneCountry || phoneCountry || fallbackCountry : normalizedPhoneCountry || phoneCountry,
      text: stripPhoneCountryCode(phoneText, phoneCountry || normalizedPhoneCountry)
    }
    : null
}
function formatAnswer(answer) {
  if (!answer) return answer;
  answer.education = Array.isArray(answer.education) ? answer.education : [],
    answer.workExperience = Array.isArray(answer.workExperience) ? answer.workExperience : [],
    answer.regular = answer.regular || {};
  let country = normalizeCountryName(answer.country) || firstText(answer.country);
  country && (answer.regular.Country = country),
    fillStateAnswer(answer);
  let hasSplitPhoneFields = null != answer.regular["Phone - type"]
      || null != answer.regular["Phone - country"]
      || null != answer.regular["Phone - text"],
    hasPhoneLabelFields = null != answer.regular[JOBDIVA_PHONE_TYPE_LABEL] || null != answer.regular[JOBDIVA_PHONE_COUNTRY_CODE_LABEL],
    phone = hasPhoneLabelFields
      ? {
        type: firstText(answer.regular[JOBDIVA_PHONE_TYPE_LABEL]),
        country: firstText(answer.regular[JOBDIVA_PHONE_COUNTRY_CODE_LABEL]),
        text: extractNationalNumber(
          answer.regular.Phone,
          answer.regular[JOBDIVA_PHONE_COUNTRY_CODE_LABEL]
        )
      }
      : normalizeJobdivaPhoneValue(
        hasSplitPhoneFields
          ? {
            type: answer.regular["Phone - type"],
            country: answer.regular["Phone - country"],
            text: answer.regular["Phone - text"] || answer.regular.Phone
          }
          : answer.regular.Phone,
        answer.country
      );
  return phone && (answer.regular.Phone = phone),
    (hasSplitPhoneFields || hasPhoneLabelFields)
      && (delete answer.regular["Phone - type"],
        delete answer.regular["Phone - country"],
        delete answer.regular["Phone - text"],
        delete answer.regular[JOBDIVA_PHONE_TYPE_LABEL],
        delete answer.regular[JOBDIVA_PHONE_COUNTRY_CODE_LABEL]),
    answer.education.forEach(education => {
      education && "object" == typeof education && normalizeDateFields(education)
    }),
    answer.workExperience.forEach(experience => {
      experience && "object" == typeof experience && normalizeDateFields(experience)
    }),
    answer
}
