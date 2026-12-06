var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ICIMS_PACKET_VETERAN_LABEL", () => ICIMS_PACKET_VETERAN_LABEL),
  parcelHelpers.export(
    exports,
    "ICIMS_PACKET_DISABILITY_LABEL",
    () => ICIMS_PACKET_DISABILITY_LABEL
  ),
  parcelHelpers.export(exports, "ICIMS_PACKET_MATCHERS", () => ICIMS_PACKET_MATCHERS),
  parcelHelpers.export(
    exports,
    "ICIMS_AGREEMENT_SIGNATURE_LABEL",
    () => ICIMS_AGREEMENT_SIGNATURE_LABEL
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_AUTO_CHECK_CHECKBOX_LABELS",
    () => ICIMS_AUTO_CHECK_CHECKBOX_LABELS
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_AUTO_ACCEPT_AGREEMENT_SIGNAL_GROUPS",
    () => ICIMS_AUTO_ACCEPT_AGREEMENT_SIGNAL_GROUPS
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_AUTO_ACCEPT_AGREEMENT_TITLES",
    () => ICIMS_AUTO_ACCEPT_AGREEMENT_TITLES
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_AUTO_CHECK_CHECKBOX_SIGNAL_GROUPS",
    () => ICIMS_AUTO_CHECK_CHECKBOX_SIGNAL_GROUPS
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_LEGACY_END_DATE_MATCH_LABELS",
    () => ICIMS_LEGACY_END_DATE_MATCH_LABELS
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_EMPLOYMENT_END_DATE_RECORD_KEYS",
    () => ICIMS_EMPLOYMENT_END_DATE_RECORD_KEYS
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_EDUCATION_END_DATE_RECORD_KEYS",
    () => ICIMS_EDUCATION_END_DATE_RECORD_KEYS
  ),
  parcelHelpers.export(exports, "resolveIcimsPacketLabel", () => resolveIcimsPacketLabel),
  parcelHelpers.export(exports, "isIcimsPacketSemanticTitle", () => isIcimsPacketSemanticTitle),
  parcelHelpers.export(exports, "formatRulesForRequest", () => formatRulesForRequest),
  parcelHelpers.export(
    exports,
    "expandIcimsPhoneSectionRulesForRequest",
    () => expandIcimsPhoneSectionRulesForRequest
  ),
  parcelHelpers.export(
    exports,
    "normalizeLegacySectionLabel",
    () => normalizeLegacySectionLabel
  ),
  parcelHelpers.export(
    exports,
    "applyIcimsStateProvinceFallback",
    () => applyIcimsStateProvinceFallback
  ),
  parcelHelpers.export(
    exports,
    "applyIcimsPhoneCountryFallback",
    () => applyIcimsPhoneCountryFallback
  ),
  parcelHelpers.export(
    exports,
    "applyIcimsEducationProfileRawFallback",
    () => applyIcimsEducationProfileRawFallback
  ),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _currentDate = require("./current-date"),
  _employmentLocation = require("./employment-location"),
  _referenceFields = require("./reference-fields"),
  _gpa = require("./gpa"),
  _constants = require("~constants"),
  _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _source = require("./source"),
  _utils = require("./utils");
let EMPLOYER_NA_LABEL = 'Employer (If None, enter "N/A")',
  EMPLOYER_NA_CURLY_QUOTE_LABEL = "Employer (If None, enter “N/A”)",
  TITLE_NA_LABEL = 'Title (If None, enter "N/A")',
  TITLE_NA_CURLY_QUOTE_LABEL = "Title (If None, enter “N/A”)",
  ASCENSION_REFERRAL_LABEL = "Did a current Ascension, AMITA, Presence Health, or their associated Health Ministries employee refer you to this role?",
  ICIMS_PACKET_VETERAN_LABEL = "Protected veteran status",
  ICIMS_PACKET_DISABILITY_LABEL = "How do you know if you have a disability?",
  ICIMS_PACKET_NAME_LABEL = "Name",
  ICIMS_PACKET_YOUR_NAME_LABEL = "Your Name",
  ICIMS_PACKET_TODAY_DATE_LABEL = "Today's Date",
  ICIMS_PACKET_SIGNATURE_LABEL = "Signature",
  ICIMS_PACKET_MATCHERS = [
    {
      label: ICIMS_PACKET_VETERAN_LABEL,
      signalGroups: [
        ["voluntary_self_identification_of_veteran_status_template"],
        ["vetstatus"],
        ["protected veteran"],
        ["veteran", "identification"]
      ]
    },
    {
      label: ICIMS_PACKET_DISABILITY_LABEL,
      signalGroups: [["voluntary_self_identification_of_disability_template"], ["disability", "identification"]]
    }
  ],
  ICIMS_AGREEMENT_SIGNATURE_LABEL = "Agreement Signature Checking this box is intended to be and constitutes the equivalent of a handwritten signature. By this signature, you are (i) representing that the answers given are truthful and (ii) legally binding yourself to the provisions above following which you selected “I agree.”",
  ICIMS_AUTO_CHECK_CHECKBOX_LABELS = [ICIMS_AGREEMENT_SIGNATURE_LABEL, "I acknowledge the above notices"],
  ICIMS_AUTO_ACCEPT_AGREEMENT_SIGNAL_GROUPS = [
    [
      "applicant's certification & agreement", "cellular sales services group, llc",
      "consumer background check"
    ],
    ["authorization to use likeness", "your likeness", "cellular sales parties"],
    [
      "dispute resolution agreement", "all disputes must be arbitrated",
      "american arbitration association"
    ]
  ],
  ICIMS_AUTO_ACCEPT_AGREEMENT_TITLES = [
    "applicant's certification & agreement", "authorization to use likeness",
    "dispute resolution agreement"
  ],
  ICIMS_AUTO_CHECK_CHECKBOX_SIGNAL_GROUPS = [
    ["please acknowledge", "pre-employment assessments"],
    ["i agree", "false statements", "former employment", "references"],
    ["ai usage acknowledgement", "i agree not to use ai", "assessments"]
  ],
  VETERAN_STATUS_KEYS = {
    pick: [
      ICIMS_PACKET_VETERAN_LABEL, "Protected Veteran Status", "Veteran Status",
      "Voluntary Self-Identification of Veteran Status"
    ],
    spread: [ICIMS_PACKET_VETERAN_LABEL]
  },
  DISABILITY_STATUS_KEYS = {
    pick: [
      ICIMS_PACKET_DISABILITY_LABEL, "Disability", "Disability status",
      "Voluntary Self-Identification of Disability"
    ],
    spread: [ICIMS_PACKET_DISABILITY_LABEL, "Disability", "Disability status"]
  },
  PACKET_NAME_KEYS = {
    pick: [ICIMS_PACKET_NAME_LABEL, ICIMS_PACKET_YOUR_NAME_LABEL],
    spread: [ICIMS_PACKET_NAME_LABEL, ICIMS_PACKET_YOUR_NAME_LABEL]
  },
  PACKET_DATE_KEYS = {
    pick: [ICIMS_PACKET_TODAY_DATE_LABEL, "Date", "Today's date"],
    spread: [ICIMS_PACKET_TODAY_DATE_LABEL]
  },
  PACKET_SIGNATURE_KEYS = {
    pick: [ICIMS_PACKET_SIGNATURE_LABEL, "signature"],
    spread: [ICIMS_PACKET_SIGNATURE_LABEL]
  },
  STATE_PROVINCE_KEYS = {
    pick: ["State/Province", "State", "Province", "state", "stateProvince"],
    spread: ["State/Province"]
  },
  PHONE_TYPE_KEYS = {
    pick: [
      "Phones - Type", "Phones - Type - enter mobile for text alerts", "Phone - Type",
      "Phone - Type - enter mobile for text alerts", "Phone Type", "Type"
    ],
    spread: ["Phone Type"]
  },
  PHONE_RECORD_TYPE_KEYS = {
    pick: ["Phones - Type", "Phones - Type - enter mobile for text alerts", "Phone Type", "Type"]
  },
  PHONE_NUMBER_KEYS = {
    pick: [
      "Phones - Phone Number", "Phones - Number", "Phone - Phone Number", "Phone Number", "Number",
      "phoneNumber"
    ],
    spread: ["Phone Number", "Number (xxx) xxx-xxxx"]
  },
  PHONE_RECORD_NUMBER_KEYS = {
    pick: ["Phones - Phone Number", "Phones - Number", "Phone Number", "Number", "phoneNumber"]
  },
  PHONE_COUNTRY_CODE_KEYS = {
    pick: [
      "Phones - Phone Country Code", "Phone - Phone Country Code", "Phone Country Code", "Country Code",
      "countryCode"
    ],
    spread: ["Phone Country Code", "Country Code"]
  },
  PHONE_RECORD_COUNTRY_CODE_KEYS = {
    pick: ["Phones - Phone Country Code", "Phone Country Code", "Country Code", "countryCode"]
  },
  SALARY_OBJECT_CURRENCY_KEYS = {
    pick: ["Salary Currency", "Currency"],
    spread: ["Salary Currency", "Currency"]
  },
  SALARY_OBJECT_AMOUNT_KEYS = {
    pick: ["Desired Salary", "Salary", "Amount", "Amount (Numbers only)"],
    spread: ["Desired Salary", "Amount (Numbers only)"]
  },
  SALARY_OBJECT_TIME_FRAME_KEYS = {
    pick: ["Salary Time Frame", "Time Frame"],
    spread: ["Salary Time Frame", "Time Frame"]
  },
  SALARY_CURRENCY_KEYS = {
    pick: ["Salary Currency", "Desired Salary - Currency", "Desired Salary Max - Currency", "Currency"],
    spread: ["Salary Currency", "Currency"]
  },
  SALARY_AMOUNT_KEYS = {
    pick: [
      "Desired Salary - Amount (Numbers only)", "Desired Salary - Amount",
      "Desired Salary Max - Amount (Numbers only)", "Desired Salary Max - Amount", "Desired Salary",
      "Salary", "Amount", "Amount (Numbers only)"
    ],
    spread: ["Desired Salary", "Amount (Numbers only)"]
  },
  SALARY_TIME_FRAME_KEYS = {
    pick: ["Desired Salary - Time Frame", "Desired Salary Max - Time Frame", "Salary Time Frame", "Time Frame"],
    spread: ["Salary Time Frame", "Time Frame"]
  },
  SALARY_CURRENCY_SELECT_SELECTOR = 'select[id$="Salary_Currency"], select[name$="Salary_Currency"], .iCIMS_Forms_SalaryField select[id$="_Currency"], .iCIMS_Forms_SalaryField select[name$="_Currency"]',
  SALARY_TIME_FRAME_SELECT_SELECTOR = 'select[id$="Salary_Timeframe"], select[name$="Salary_Timeframe"], .iCIMS_Forms_SalaryField select[id$="_Timeframe"], .iCIMS_Forms_SalaryField select[name$="_Timeframe"], .iCIMS_Forms_SalaryField select[id$="_TimeFrame"], .iCIMS_Forms_SalaryField select[name$="_TimeFrame"]',
  EMPLOYER_KEYS = {
    pick: ["organization", "Organization", "Employer", EMPLOYER_NA_LABEL, EMPLOYER_NA_CURLY_QUOTE_LABEL],
    spread: ["organization", "Organization", "Employer", EMPLOYER_NA_LABEL, EMPLOYER_NA_CURLY_QUOTE_LABEL]
  },
  JOB_TITLE_KEYS = {
    pick: ["jobTitle", "Job Title", "Title", TITLE_NA_LABEL, TITLE_NA_CURLY_QUOTE_LABEL],
    spread: ["jobTitle", "Job Title", "Title", TITLE_NA_LABEL, TITLE_NA_CURLY_QUOTE_LABEL]
  },
  EMPLOYMENT_LOCATION_KEYS = { pick: ["location", "Location"], spread: ["Location"] },
  EMPLOYMENT_STATE_KEYS = {
    pick: ["State/Province/Region", "State/Province", "State", "Province", "state", "stateProvince"],
    spread: ["State/Province/Region", "State/Province", "State"]
  },
  SCHOOL_PICK_KEYS = ["School", "school", "organization", "Organization"],
  RAW_SCHOOL_PICK_KEYS = [
    "rawSchool", "School original answer", "School", "School/Institution", "school", "organization",
    "Organization"
  ],
  SCHOOL_SPREAD_KEYS = ["School", "School/Institution"],
  MAJOR_PICK_KEYS = ["Study", "Major/Area of Study"],
  RAW_MAJOR_PICK_KEYS = ["rawMajor"],
  RAW_MAJOR_FALLBACK_KEYS = ["Study", "Major"],
  MAJOR_SPREAD_KEYS = ["Study", "Major", "Area of Study", "Major/Area of Study"],
  ICIMS_LEGACY_END_DATE_MATCH_LABELS = ["To"],
  ICIMS_EMPLOYMENT_END_DATE_RECORD_KEYS = ["End", "End Date", "End Date (Leave blank if current employer)"],
  ICIMS_EDUCATION_END_DATE_RECORD_KEYS = ["End", "End Date", "School End Date", "Graduation Date", "Completion Date"];
function matchesSignalGroups(text, signalGroups) {
  let normalizedText = (0, _utils.normalizeIcimsWhitespace)(text).toLowerCase();
  return !!normalizedText && signalGroups.some(signalGroup => signalGroup.every(signal => normalizedText.includes(signal)))
}
function resolveIcimsPacketLabel(templateName, title, fieldName = "") {
  let combinedText = [templateName, title, fieldName].join(" ");
  return ICIMS_PACKET_MATCHERS.find(({ signalGroups: signalGroups }) => matchesSignalGroups(combinedText, signalGroups))?.label
    ?? ""
}
function isIcimsPacketSemanticTitle(title) {
  return ICIMS_PACKET_MATCHERS.some(({ signalGroups: signalGroups }) => matchesSignalGroups(title, signalGroups))
}
function getIcimsRuleDescription(label) {
  if ((0, _referenceFields.isIcimsReferencePersonalLabel)(label)) return _referenceFields.ICIMS_REFERENCE_DESCRIPTION;
  if ((0, _gpa.isIcimsGpaLabel)(label)) return _gpa.ICIMS_GPA_DESCRIPTION;
  let normalizedLabel = (0, _utils.normalizeIcimsRuleLabel)(label).toLowerCase();
  return "school/institution" === normalizedLabel
    ? "Please return the school name in English."
    : "what is your desired salary?" === normalizedLabel
      ? "Please return your desired salary. It must be a number."
      : "amount (numbers only)" === normalizedLabel || "amount" === normalizedLabel
        ? "Please return a specific number for the expected salary."
        : "time frame" === normalizedLabel || "salary time frame" === normalizedLabel
          ? "Please return the exact option value, not a number."
          : "if yes, what is/was date of your separation?" === normalizedLabel
            ? "This question asks for the specific date you left your job."
            : "are you open to relocation? if yes, please list cities you are willing to relocate to where we have an office location. current locations are wilkes-barre, pa, new york, ny, parsippany, nj, rancho cordova, ca. upcoming office locations: philadelphia, pa, conshohocken, pa, atlanta, ga, dallas, tx, chicago, il, scottsdale, az." === normalizedLabel
              ? "Please return either 'Yes' or 'No'."
              : undefined
}
function resolvePhoneTypeOptionText(phoneType) {
  let optionText = resolveSelectOptionText(phoneType, 'select[id$="PhoneType"], select[name$="PhoneType"]');
  return optionText
}
function formatPhoneDialCode(countryCode) {
  let digits = String(countryCode ?? "").replace(/\D/g, "");
  return digits ? `+${digits}` : ""
}
function resolvePhoneCountryName(country) {
  let firstValue = Array.isArray(country) ? country[0] : country,
    countryText = (0, _utils.normalizeIcimsWhitespace)(String(firstValue ?? ""));
  if (!countryText) return "";
  let iso2 = _phoneCountryCode.getCountryByIso2(countryText)?.iso2
    || (0, _phoneCountryCode.resolveIso2FromCountryName)(countryText);
  return iso2
    ? "us" === iso2
      ? "United States"
      : "ca" === iso2
        ? "Canada"
        : /^[a-z]{2}$/i.test(countryText) && _phoneCountryCode.getCountryByIso2(iso2)?.name || countryText
    : ""
}
function normalizePhoneCountryCode(countrySource) {
  if ((0, _phoneCountryCode.extractPhoneCountryName)(countrySource)) return countrySource;
  let dialCode = formatPhoneDialCode(countrySource);
  return dialCode || resolvePhoneCountryName(countrySource)
}
function resolvePhoneAnswer(phoneNumber, country, phoneCountryCode) {
  return {
    countryCode: normalizePhoneCountryCode((0, _phoneCountryCode.resolvePhoneCountrySource)(phoneNumber, phoneCountryCode, country)),
    phoneNumber: (0, _phoneCountryCode.resolvePhoneFieldValue)(phoneNumber, phoneCountryCode, country)
  }
}
function expandStateAbbreviation(state) {
  let normalizedState = (0, _utils.normalizeIcimsWhitespace)(state);
  return normalizedState ? _constants.STATE_MAP[normalizedState.toUpperCase()] ?? normalizedState : ""
}
function normalizeLocationRegion(region, country) {
  return country && "us" !== (0, _phoneCountryCode.resolveIso2FromCountryName)(country)
    ? (0, _utils.normalizeIcimsWhitespace)(region)
    : expandStateAbbreviation(region)
}
function resolveSelectOptionText(answerText, selector) {
  let normalizedAnswer = (0, _utils.normalizeIcimsWhitespace)(answerText);
  if (!normalizedAnswer) return "";
  if ("undefined" == typeof document) return normalizedAnswer;
  let select = document.querySelector(selector);
  if (!select) return normalizedAnswer;
  let options = Array
    .from(select.options)
    .map(optionElement => ({
      text: (0, _utils.normalizeIcimsWhitespace)(optionElement.text),
      value: (0, _utils.normalizeIcimsWhitespace)(optionElement.value)
    }))
    .filter(option => !!option.text && "— Make a Selection —" !== option.text);
  return options.find(candidate => candidate.text === normalizedAnswer || candidate.value === normalizedAnswer)?.text
    || (Number.isInteger(Number(normalizedAnswer)) ? options[Number(normalizedAnswer)]?.text : "")
    || normalizedAnswer
}
function formatRuleForRequest(rule, parentType) {
  let label = (0, _utils.normalizeIcimsRuleLabel)(rule.label),
    description = ("description" in rule ? rule.description : undefined) ?? getIcimsRuleDescription(label),
    formattedRule = { ...rule, label: label, ...description ? { description: description } : {} };
  rule.$input?.classList?.contains("iCIMS_Forms_NumberField")
    && (formattedRule.description = "Return an integer using digits only, between -2147483648 and 2147483647. Respect the unit in the question (for example weeks). Do not copy a date into this field. If the required duration is unknown, return an empty answer."),
    parentType === _enums.FIELD_TYPE.EDUCATION
      && rule.type === _enums.FIELD_TYPE.SELECT
      && /^(country|state|state\/province|province)$/i.test(label)
      && rule.$input?.getAttribute?.("icimsdropdown-ajax") === "1"
      && rule.$input?.getAttribute?.("icimsdropdown-search") === "1"
      && (formattedRule.options = [],
        formattedRule.description = [
            description,
            "Searchable school location field. Return the full country or state/province name for this education record, not the applicant's home address. Available options load remotely after searching. If the school location is unknown, return an empty answer."
          ].filter(Boolean)
          .join(" ")),
    "options" in formattedRule
      && Array.isArray(formattedRule.options)
      && (formattedRule.options = formattedRule.options.map(option => option && "object" == typeof option && (0, _gpa.isIcimsGpaLabel)(String(option.label || ""))
        ? { ...option, description: _gpa.ICIMS_GPA_DESCRIPTION }
        : option));
  let children = "children" in rule ? rule.children : undefined;
  if (Array.isArray(children)) {
    let formattedChildren = [];
    for (let child of children)
      formattedChildren.push(formatRuleForRequest(
        child,
        rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT ? rule.type : parentType
      ));
    formattedRule.children = formattedChildren,
      rule.type === _enums.FIELD_TYPE.EDUCATION
        && (formattedRule.options = formattedChildren.map(formattedChild => ({
          type: formattedChild.type,
          label: formattedChild.label,
          options: "searchable" === formattedChild.optionsMode ? [] : "options" in formattedChild ? formattedChild.options ?? [] : [],
          ..."description" in formattedChild && formattedChild.description ? { description: formattedChild.description } : {}
        })))
  }
  return rule.type === _enums.FIELD_TYPE.DATE
    && /^Date$/i.test(rule.label)
    && (0, _currentDate.isIcimsDisabilityCompletionDate)(rule.$input)
    && (formattedRule.description = "Date this disability self-identification form is completed. Return today's local date in YYYY-MM-DD format, not the applicant's date of birth."),
    formattedRule
}
function formatRulesForRequest(rules) {
  let formattedRules = [], seenRecordTypes = new Set;
  for (let rule of rules) {
    if (rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT) {
      let typeKey = String(rule.type);
      if (seenRecordTypes.has(typeKey)) continue;
      seenRecordTypes.add(typeKey)
    }
    if (rule.type === _enums.FIELD_TYPE.SECTION
      && Array.isArray(rule.children)
      && rule.children.length
      && rule.children.every(child => child.label.startsWith(`${rule.label} - `))
      && rule.$input?.querySelector?.(".iCIMS_Forms_SalaryField")) {
      formattedRules.push(...rule.children.map(childRule => formatRuleForRequest(childRule)));
      continue
    }
    formattedRules.push(formatRuleForRequest(rule))
  }
  return (0, _source.qualifyIcimsSourceTextRules)(formattedRules)
}
function isPhoneSectionLabel(label) {
  let normalizedLabel = (0, _utils.normalizeIcimsWhitespace)(label).toLowerCase();
  return /^phones?\b/.test(normalizedLabel) || /\bphone number\b/.test(normalizedLabel)
}
function expandIcimsPhoneSectionRulesForRequest(rules) {
  return rules.flatMap(rule => rule.type === _enums.FIELD_TYPE.SECTION && isPhoneSectionLabel(rule.label) && Array.isArray(rule.children)
    ? rule.children ?? []
    : [rule])
}
function normalizeLegacySectionLabel(label) {
  let trimmedLabel = (0, _utils.normalizeIcimsWhitespace)(label).replace(/[:\uff1a]\s*$/, "");  // \uff1a = full-width :
  if (!trimmedLabel) return "";
  let lowerLabel = trimmedLabel.toLowerCase();
  return "employer name" === lowerLabel || "name of employer" === lowerLabel
    ? "Employer"
    : "school name" === lowerLabel || "school/institution name" === lowerLabel
      ? "School"
      : "from" === lowerLabel || "employed from" === lowerLabel ? "Start Date" : "to" === lowerLabel ? "End Date" : trimmedLabel
}
function isTruthyAnswer(value) {
  if ("boolean" == typeof value) return value;
  if ("number" == typeof value) return 1 === value;
  if ("string" == typeof value) {
    let normalizedValue = value.trim().toLowerCase();
    return "true" === normalizedValue || "yes" === normalizedValue || "y" === normalizedValue || "1" === normalizedValue
  }
  return false
}
function toAnswerText(value) {
  if (null == value) return "";
  let firstValue = Array.isArray(value) ? value[0] : value;
  return null == firstValue ? "" : String(firstValue).trim()
}
function parsePhoneText(phoneText) {
  let normalizedText = (0, _utils.normalizeIcimsWhitespace)(String(phoneText ?? ""));
  if (!normalizedText) return null;
  let match = normalizedText.match(/^([^:\uff1a]+?)\s*[:\uff1a]\s*(.+)$/);  // \uff1a = full-width :
  return match ? { "Phone Type": match[1].trim(), "Phone Number": match[2].trim() } : { "Phone Number": normalizedText }
}
function resolvePhoneRecord(phones) {
  if (phones && "object" == typeof phones && !Array.isArray(phones)) return phones;
  if (!Array.isArray(phones)) return null;
  let phoneRecord = phones.find(entry => entry && "object" == typeof entry && !Array.isArray(entry));
  if (phoneRecord) return phoneRecord;
  let phoneText = phones.find(textEntry => "string" == typeof textEntry && (0, _utils.normalizeIcimsWhitespace)(textEntry));
  return phoneText ? parsePhoneText(phoneText) : null
}
function pickFirstValue(record, keys) {
  if (!record) return "";
  for (let key of keys) {
    let value = toAnswerText(record[key]);
    if (value) return value
  }
  return ""
}
function isOtherOption(value) {
  let normalizedValue = (0, _utils.normalizeIcimsWhitespace)(value).toLowerCase();
  return "other" === normalizedValue || "others" === normalizedValue
}
function spreadValue(record, value, keys) {
  for (let key of keys) record[key] = value
}
function applyIcimsStateProvinceFallback(answer, stateProvince) {
  let fallbackState = String(stateProvince ?? "").trim();
  if (!fallbackState) return answer;
  let regular = answer.regular ?? {},
    existingState = pickFirstValue(regular, STATE_PROVINCE_KEYS.pick);
  return existingState || (regular["State/Province"] = fallbackState,
    answer.regular = regular),
    answer
}
function applyIcimsPhoneCountryFallback(answer, profile) {
  let regular = answer.regular ?? {};
  if (pickFirstValue(regular, PHONE_COUNTRY_CODE_KEYS.pick)) return answer;
  let phoneCountryText = (0, _phoneCountryCode.resolvePhoneAnswerText)(profile?.phoneCountryCode);
  if (!phoneCountryText) return answer;
  let countryCode = normalizePhoneCountryCode(phoneCountryText);
  return countryCode && (spreadValue(regular, countryCode, PHONE_COUNTRY_CODE_KEYS.spread),
    answer.regular = regular),
    answer
}
function applyIcimsEducationProfileRawFallback(answer, profile) {
  let educationAnswers = answer.education,
    profileEducation = profile?.education;
  return Array.isArray(educationAnswers)
    && Array.isArray(profileEducation)
    && educationAnswers.forEach((educationAnswer, index) => {
      let profileEntry = profileEducation[index];
      if (educationAnswer && profileEntry) {
        if (!pickFirstValue(educationAnswer, ["rawSchool"])) {
          let organization = pickFirstValue(profileEntry, ["organization"]);
          organization && (educationAnswer.rawSchool = organization)
        }
        if (!pickFirstValue(educationAnswer, ["rawDegree"])) {
          let accreditation = pickFirstValue(profileEntry, ["accreditation"]);
          accreditation && (educationAnswer.rawDegree = accreditation)
        }
      }
    }),
    answer
}
function hasStructuredValue(value) {
  return Array.isArray(value)
    ? value.some(hasStructuredValue)
    : !!value && "object" == typeof value || "string" == typeof value && /^[\[{]/.test(value.trim())
}
function parseSalaryObject(value) {
  if (Array.isArray(value)) return 1 !== value.length ? null : parseSalaryObject(value[0]);
  if ("string" == typeof value) {
    if (!value.trim().startsWith("{")) return null;
    try {
      return parseSalaryObject(JSON.parse(value))
    } catch {
      return null
    }
  }
  if (!value || "object" != typeof value) return null;
  let salaryRecord = value,
    allowedKeys = [
      ...SALARY_OBJECT_CURRENCY_KEYS.pick,
      ...SALARY_OBJECT_AMOUNT_KEYS.pick,
      ...SALARY_OBJECT_TIME_FRAME_KEYS.pick
    ];
  return !Object.keys(salaryRecord).length
    || Object.keys(salaryRecord).some(key => !allowedKeys.includes(key))
    || Object.values(salaryRecord)
      .some(fieldValue => null != fieldValue && "string" != typeof fieldValue && "number" != typeof fieldValue)
    ? null
    : salaryRecord
}
function formatAnswer(answer) {
  if (answer.regular) {
    let referral = pickFirstValue(answer.regular, ["Referral", "referral"]);
    referral && (answer.regular[ASCENSION_REFERRAL_LABEL] = referral);
    let veteranStatus = pickFirstValue(answer.regular, VETERAN_STATUS_KEYS.pick);
    veteranStatus && spreadValue(answer.regular, veteranStatus.trim(), VETERAN_STATUS_KEYS.spread);
    let disabilityStatus = pickFirstValue(answer.regular, DISABILITY_STATUS_KEYS.pick);
    disabilityStatus && spreadValue(answer.regular, disabilityStatus, DISABILITY_STATUS_KEYS.spread);
    let signerName = pickFirstValue(answer.regular, PACKET_NAME_KEYS.pick);
    signerName && spreadValue(answer.regular, signerName, PACKET_NAME_KEYS.spread);
    let todayDate = pickFirstValue(answer.regular, PACKET_DATE_KEYS.pick);
    todayDate && spreadValue(answer.regular, todayDate, PACKET_DATE_KEYS.spread);
    let signature = pickFirstValue(answer.regular, PACKET_SIGNATURE_KEYS.pick);
    signature && spreadValue(
      answer.regular,
      isTruthyAnswer(signature) ? "true" : signature,
      PACKET_SIGNATURE_KEYS.spread
    );
    let stateProvince = pickFirstValue(answer.regular, STATE_PROVINCE_KEYS.pick),
      stateProvinceName = stateProvince ? expandStateAbbreviation(stateProvince) : "";
    stateProvinceName && spreadValue(answer.regular, stateProvinceName, STATE_PROVINCE_KEYS.spread);
    let phones = answer.regular.Phones ?? answer.regular.Phone,
      phoneRecord = resolvePhoneRecord(phones),
      phoneType = pickFirstValue(answer.regular, PHONE_TYPE_KEYS.pick) || pickFirstValue(phoneRecord, PHONE_RECORD_TYPE_KEYS.pick),
      phoneTypeText = phoneType ? resolvePhoneTypeOptionText(phoneType) : "";
    phoneTypeText && spreadValue(answer.regular, phoneTypeText, PHONE_TYPE_KEYS.spread);
    let phoneNumber = pickFirstValue(answer.regular, PHONE_NUMBER_KEYS.pick)
        || pickFirstValue(phoneRecord, PHONE_RECORD_NUMBER_KEYS.pick),
      phoneCountryCode = pickFirstValue(answer.regular, PHONE_COUNTRY_CODE_KEYS.pick)
        || pickFirstValue(phoneRecord, PHONE_RECORD_COUNTRY_CODE_KEYS.pick),
      phoneAnswer = phoneNumber ? resolvePhoneAnswer(phoneNumber, answer.country, phoneCountryCode) : null,
      countryCode = phoneCountryCode ? normalizePhoneCountryCode(phoneCountryCode) : phoneAnswer?.countryCode ?? "";
    phoneNumber && spreadValue(answer.regular, phoneAnswer?.phoneNumber || phoneNumber, PHONE_NUMBER_KEYS.spread),
      countryCode && spreadValue(answer.regular, countryCode, PHONE_COUNTRY_CODE_KEYS.spread);
    let salaryFields = "undefined" == typeof document ? [] : Array.from(document.querySelectorAll(".iCIMS_Forms_SalaryField"));
    if (salaryFields.length > 1)
      for (let salaryField of salaryFields) {
        let fieldRow = salaryField.closest(".iCIMS_FieldRow") ?? salaryField.closest(".iCIMS_InfoData")?.parentElement,
          salaryLabel = (0, _utils.normalizeIcimsRuleLabel)(fieldRow?.querySelector(".iCIMS_InfoField label")?.textContent ?? "");
        if (!salaryLabel) continue;
        let salaryAnswer = answer.regular[salaryLabel];
        for (let partLabel of ["Currency", "Amount (Numbers only)", "Time Frame"]) {
          let partKey = `${salaryLabel} - ${partLabel}`;
          Object.prototype.hasOwnProperty.call(answer.regular, partKey)
            || (answer.regular[partKey] = salaryAnswer && "object" == typeof salaryAnswer && !Array.isArray(salaryAnswer)
              ? salaryAnswer[partKey] ?? salaryAnswer[partLabel] ?? ""
              : "Amount (Numbers only)" === partLabel
                && /^\d+(?:\.\d+)?$/.test(String(Array.isArray(salaryAnswer) ? salaryAnswer[0] ?? "" : salaryAnswer ?? ""))
                ? String(Array.isArray(salaryAnswer) ? salaryAnswer[0] : salaryAnswer)
                : "")
        }
      }
    let singleSalaryRow = 1 === salaryFields.length
        ? salaryFields[0].closest(".iCIMS_FieldRow") ?? salaryFields[0].closest(".iCIMS_InfoData")?.parentElement
        : null,
      singleSalaryLabel = (0, _utils.normalizeIcimsRuleLabel)(singleSalaryRow?.querySelector(".iCIMS_InfoField label")?.textContent ?? ""),
      salaryKeys = ["Desired Salary", "Desired Salary Max", "Salary", singleSalaryLabel].filter(Boolean),
      salaryValue = salaryKeys.map(salaryKey => answer.regular[salaryKey]).find(candidateValue => null != candidateValue),
      salaryObject = parseSalaryObject(salaryValue);
    if (salaryObject || hasStructuredValue(salaryValue)) for (let structuredKey of salaryKeys)
      answer.regular[structuredKey] === salaryValue && (answer.regular[structuredKey] = "");
    if (salaryObject) {
      let currency = pickFirstValue(salaryObject, SALARY_OBJECT_CURRENCY_KEYS.pick);
      currency && spreadValue(answer.regular, currency, SALARY_OBJECT_CURRENCY_KEYS.spread);
      let amount = pickFirstValue(salaryObject, SALARY_OBJECT_AMOUNT_KEYS.pick);
      amount && spreadValue(answer.regular, amount, SALARY_OBJECT_AMOUNT_KEYS.spread);
      let timeFrame = pickFirstValue(salaryObject, SALARY_OBJECT_TIME_FRAME_KEYS.pick);
      timeFrame && spreadValue(answer.regular, timeFrame, SALARY_OBJECT_TIME_FRAME_KEYS.spread)
    }
    let salaryCurrency = pickFirstValue(
        answer.regular,
        [...SALARY_CURRENCY_KEYS.pick, ...singleSalaryLabel ? [`${singleSalaryLabel} - Currency`] : []]
      ),
      salaryAmount = pickFirstValue(answer.regular, [
        ...SALARY_AMOUNT_KEYS.pick,
        ...singleSalaryLabel
          ? [`${singleSalaryLabel} - Amount (Numbers only)`,`${singleSalaryLabel} - Amount`, singleSalaryLabel]
          : []
      ]),
      salaryTimeFrame = pickFirstValue(
        answer.regular,
        [...SALARY_TIME_FRAME_KEYS.pick, ...singleSalaryLabel ? [`${singleSalaryLabel} - Time Frame`] : []]
      ),
      currencyText = salaryCurrency ? resolveSelectOptionText(salaryCurrency, SALARY_CURRENCY_SELECT_SELECTOR) : "",
      amountText = ["undefined", "null"].includes((0, _utils.normalizeIcimsWhitespace)(salaryAmount))
        ? ""
        : (0, _utils.normalizeIcimsWhitespace)(salaryAmount),
      timeFrameText = salaryTimeFrame ? resolveSelectOptionText(salaryTimeFrame, SALARY_TIME_FRAME_SELECT_SELECTOR) : "";
    currencyText && spreadValue(answer.regular, currencyText, SALARY_CURRENCY_KEYS.spread),
      amountText && spreadValue(answer.regular, amountText, SALARY_AMOUNT_KEYS.spread),
      timeFrameText && spreadValue(answer.regular, timeFrameText, SALARY_TIME_FRAME_KEYS.spread)
  }
  if (answer.workExperience?.length)
    for (let experience of answer.workExperience) {
      for (let fieldKey of Object.keys(experience)) {
        if (!/^(description|job description|job duties|responsibilities|summary)$/i.test(fieldKey))
          continue;
        let stripPlaceholderSummary = description => "string" == typeof description
          ? description
            .split(/\r?\n/)
            .filter(line => !/^\s*This is a placeholder for experience summary\s*$/i.test(line))
            .join("\n")
            .trim()
          : description;
        experience[fieldKey] = Array.isArray(experience[fieldKey])
          ? experience[fieldKey].map(stripPlaceholderSummary)
          : stripPlaceholderSummary(experience[fieldKey])
      }
      let employer = pickFirstValue(experience, EMPLOYER_KEYS.pick) || "N/A",
        jobTitle = pickFirstValue(experience, JOB_TITLE_KEYS.pick) || "N/A",
        location = pickFirstValue(experience, EMPLOYMENT_LOCATION_KEYS.pick),
        splitLocation = (0, _employmentLocation.splitIcimsEmploymentLocation)(location || ""),
        explicitCountry = pickFirstValue(experience, ["Country", "country"]),
        country = explicitCountry || splitLocation.country,
        canUseSplitState = !explicitCountry
          || splitLocation.country
            && (0, _phoneCountryCode.resolveIso2FromCountryName)(explicitCountry) === (0, _phoneCountryCode.resolveIso2FromCountryName)(splitLocation.country),
        stateFromLocation = explicitCountry && "us" === (0, _phoneCountryCode.resolveIso2FromCountryName)(explicitCountry) && location
          ? _constants.STATE_MAP[location.trim().toUpperCase()]
            || Object.values(_constants.STATE_MAP)
              .find(fullStateName => fullStateName.toLowerCase() === location.trim().toLowerCase())
          : undefined,
        state = pickFirstValue(experience, EMPLOYMENT_STATE_KEYS.pick)
          || (canUseSplitState ? splitLocation.state : undefined)
          || stateFromLocation;
      !explicitCountry && splitLocation.country && (experience.Country = splitLocation.country),
        spreadValue(experience, employer, EMPLOYER_KEYS.spread),
        spreadValue(experience, jobTitle, JOB_TITLE_KEYS.spread),
        location && spreadValue(
          experience,
          normalizeLocationRegion(location, country),
          EMPLOYMENT_LOCATION_KEYS.spread
        ),
        state && spreadValue(
          experience,
          normalizeLocationRegion(state, country),
          EMPLOYMENT_STATE_KEYS.spread
        ),
        experience?.Start && (experience["Start Date"] = experience.Start),
        experience?.End
          && (experience["End Date"] = experience.End,
            experience["End Date (Leave blank if current employer)"] = experience.End)
    }
  if (answer.education?.length)
    for (let educationEntry of answer.education) {
      for (let stateKey of ["State", "State/Province", "Province"]) {
        let stateValue = pickFirstValue(educationEntry, [stateKey]);
        stateValue && (educationEntry[stateKey] = expandStateAbbreviation(stateValue))
      }
      let rawSchool = pickFirstValue(educationEntry, RAW_SCHOOL_PICK_KEYS);
      rawSchool && (educationEntry.rawSchool = rawSchool);
      let rawMajor = pickFirstValue(educationEntry, RAW_MAJOR_PICK_KEYS);
      if (rawMajor) educationEntry.rawMajor = rawMajor;
      else
        for (let majorKey of RAW_MAJOR_FALLBACK_KEYS) {
          let major = pickFirstValue(educationEntry, [majorKey]);
          if (major && !isOtherOption(major)) {
            educationEntry.rawMajor = major;
            break
          }
        }
      let school = pickFirstValue(educationEntry, SCHOOL_PICK_KEYS);
      school && spreadValue(educationEntry, school, SCHOOL_SPREAD_KEYS);
      let study = pickFirstValue(educationEntry, MAJOR_PICK_KEYS);
      study && spreadValue(educationEntry, study, MAJOR_SPREAD_KEYS),
        educationEntry?.Start && (educationEntry["Start Date"] = educationEntry.Start),
        educationEntry?.End
          && (educationEntry["End Date"] = educationEntry.End,
            educationEntry["School End Date"] = educationEntry.End,
            educationEntry["Graduation Date"] = educationEntry.End,
            educationEntry["Completion Date"] = educationEntry.End)
    }
  return "undefined" != typeof document
    && Array.from(document.querySelectorAll(".iCIMS_Forms_DateOnlyField"))
      .some(_currentDate.isIcimsDisabilityCompletionDate)
    && (answer.regular = { ...answer.regular, Date: (0, _currentDate.getIcimsLocalToday)() }),
    (0, _source.applyIcimsSourceAnswerFallback)(answer)
}
