import { isIcimsDisabilityCompletionDate, getIcimsLocalToday } from "./current-date";
import { splitIcimsEmploymentLocation } from "./employment-location";
import { isIcimsReferencePersonalLabel, ICIMS_REFERENCE_DESCRIPTION } from "./reference-fields";
import { isIcimsGpaLabel, ICIMS_GPA_DESCRIPTION } from "./gpa";
import { STATE_MAP } from "../../constants/general";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getCountryByIso2, resolveIso2FromCountryName, extractPhoneCountryName, resolvePhoneCountrySource, resolvePhoneFieldValue, resolvePhoneAnswerText } from "../../core/phone-country-code/index";
import { qualifyIcimsSourceTextRules, applyIcimsSourceAnswerFallback } from "./source";
import { normalizeIcimsWhitespace, normalizeIcimsRuleLabel } from "./utils";
import { ASCENSION_REFERRAL_LABEL, ICIMS_PACKET_VETERAN_LABEL, ICIMS_PACKET_DISABILITY_LABEL, ICIMS_PACKET_MATCHERS, ICIMS_AGREEMENT_SIGNATURE_LABEL, ICIMS_AUTO_CHECK_CHECKBOX_LABELS, ICIMS_AUTO_ACCEPT_AGREEMENT_SIGNAL_GROUPS, ICIMS_AUTO_ACCEPT_AGREEMENT_TITLES, ICIMS_AUTO_CHECK_CHECKBOX_SIGNAL_GROUPS, VETERAN_STATUS_KEYS, DISABILITY_STATUS_KEYS, PACKET_NAME_KEYS, PACKET_DATE_KEYS, PACKET_SIGNATURE_KEYS, STATE_PROVINCE_KEYS, PHONE_TYPE_KEYS, PHONE_RECORD_TYPE_KEYS, PHONE_NUMBER_KEYS, PHONE_RECORD_NUMBER_KEYS, PHONE_COUNTRY_CODE_KEYS, PHONE_RECORD_COUNTRY_CODE_KEYS, SALARY_OBJECT_CURRENCY_KEYS, SALARY_OBJECT_AMOUNT_KEYS, SALARY_OBJECT_TIME_FRAME_KEYS, SALARY_CURRENCY_KEYS, SALARY_AMOUNT_KEYS, SALARY_TIME_FRAME_KEYS, SALARY_CURRENCY_SELECT_SELECTOR, SALARY_TIME_FRAME_SELECT_SELECTOR, EMPLOYER_KEYS, JOB_TITLE_KEYS, EMPLOYMENT_LOCATION_KEYS, EMPLOYMENT_STATE_KEYS, SCHOOL_PICK_KEYS, RAW_SCHOOL_PICK_KEYS, SCHOOL_SPREAD_KEYS, MAJOR_PICK_KEYS, RAW_MAJOR_PICK_KEYS, RAW_MAJOR_FALLBACK_KEYS, MAJOR_SPREAD_KEYS, ICIMS_LEGACY_END_DATE_MATCH_LABELS, ICIMS_EMPLOYMENT_END_DATE_RECORD_KEYS, ICIMS_EDUCATION_END_DATE_RECORD_KEYS, ALLOWED_KEYS } from "../../constants/sites/icims";
export { ICIMS_PACKET_VETERAN_LABEL };
export { ICIMS_PACKET_DISABILITY_LABEL };
export { ICIMS_PACKET_MATCHERS };
export { ICIMS_AGREEMENT_SIGNATURE_LABEL };
export { ICIMS_AUTO_CHECK_CHECKBOX_LABELS };
export { ICIMS_AUTO_ACCEPT_AGREEMENT_SIGNAL_GROUPS };
export { ICIMS_AUTO_ACCEPT_AGREEMENT_TITLES };
export { ICIMS_AUTO_CHECK_CHECKBOX_SIGNAL_GROUPS };
export { ICIMS_LEGACY_END_DATE_MATCH_LABELS };
export { ICIMS_EMPLOYMENT_END_DATE_RECORD_KEYS };
export { ICIMS_EDUCATION_END_DATE_RECORD_KEYS };
function matchesSignalGroups(text, signalGroups) {
  const normalizedText = normalizeIcimsWhitespace(text).toLowerCase();
  return !!normalizedText && signalGroups.some(signalGroup => signalGroup.every(signal => normalizedText.includes(signal)));
}
export function resolveIcimsPacketLabel(templateName, title, fieldName = "") {
  const combinedText = [templateName, title, fieldName].join(" ");
  return ICIMS_PACKET_MATCHERS.find(({
    signalGroups
  }) => matchesSignalGroups(combinedText, signalGroups))?.label ?? "";
}
export function isIcimsPacketSemanticTitle(title) {
  return ICIMS_PACKET_MATCHERS.some(({
    signalGroups
  }) => matchesSignalGroups(title, signalGroups));
}
function getIcimsRuleDescription(label) {
  if (isIcimsReferencePersonalLabel(label)) return ICIMS_REFERENCE_DESCRIPTION;
  if (isIcimsGpaLabel(label)) return ICIMS_GPA_DESCRIPTION;
  const normalizedLabel = normalizeIcimsRuleLabel(label).toLowerCase();
  return normalizedLabel === "school/institution" ? "Please return the school name in English." : normalizedLabel === "what is your desired salary?" ? "Please return your desired salary. It must be a number." : normalizedLabel === "amount (numbers only)" || normalizedLabel === "amount" ? "Please return a specific number for the expected salary." : normalizedLabel === "time frame" || normalizedLabel === "salary time frame" ? "Please return the exact option value, not a number." : normalizedLabel === "if yes, what is/was date of your separation?" ? "This question asks for the specific date you left your job." : normalizedLabel === "are you open to relocation? if yes, please list cities you are willing to relocate to where we have an office location. current locations are wilkes-barre, pa, new york, ny, parsippany, nj, rancho cordova, ca. upcoming office locations: philadelphia, pa, conshohocken, pa, atlanta, ga, dallas, tx, chicago, il, scottsdale, az." ? "Please return either 'Yes' or 'No'." : undefined;
}
function resolvePhoneTypeOptionText(phoneType) {
  const optionText = resolveSelectOptionText(phoneType, 'select[id$="PhoneType"], select[name$="PhoneType"]');
  return optionText;
}
function formatPhoneDialCode(countryCode) {
  const digits = String(countryCode ?? "").replace(/\D/g, "");
  return digits ? `+${digits}` : "";
}
function resolvePhoneCountryName(country) {
  const firstValue = Array.isArray(country) ? country[0] : country;
  const countryText = normalizeIcimsWhitespace(String(firstValue ?? ""));
  if (!countryText) return "";
  const iso2 = getCountryByIso2(countryText)?.iso2 || resolveIso2FromCountryName(countryText);
  return iso2 ? iso2 === "us" ? "United States" : iso2 === "ca" ? "Canada" : /^[a-z]{2}$/i.test(countryText) && getCountryByIso2(iso2)?.name || countryText : "";
}
function normalizePhoneCountryCode(countrySource) {
  if (extractPhoneCountryName(countrySource)) return countrySource;
  const dialCode = formatPhoneDialCode(countrySource);
  return dialCode || resolvePhoneCountryName(countrySource);
}
function resolvePhoneAnswer(phoneNumber, country, phoneCountryCode) {
  return {
    countryCode: normalizePhoneCountryCode(resolvePhoneCountrySource(phoneNumber, phoneCountryCode, country)),
    phoneNumber: resolvePhoneFieldValue(phoneNumber, phoneCountryCode, country)
  };
}
function expandStateAbbreviation(state) {
  const normalizedState = normalizeIcimsWhitespace(state);
  return normalizedState ? STATE_MAP[normalizedState.toUpperCase()] ?? normalizedState : "";
}
function normalizeLocationRegion(region, country) {
  return country && resolveIso2FromCountryName(country) !== "us" ? normalizeIcimsWhitespace(region) : expandStateAbbreviation(region);
}
function resolveSelectOptionText(answerText, selector) {
  const normalizedAnswer = normalizeIcimsWhitespace(answerText);
  if (!normalizedAnswer) return "";
  if (typeof document === "undefined") return normalizedAnswer;
  const select = document.querySelector(selector);
  if (!select) return normalizedAnswer;
  const options = Array.from(select.options).map(optionElement => ({
    text: normalizeIcimsWhitespace(optionElement.text),
    value: normalizeIcimsWhitespace(optionElement.value)
  })).filter(option => !!option.text && option.text !== "— Make a Selection —");
  return options.find(candidate => candidate.text === normalizedAnswer || candidate.value === normalizedAnswer)?.text || (Number.isInteger(Number(normalizedAnswer)) ? options[Number(normalizedAnswer)]?.text : "") || normalizedAnswer;
}
function formatRuleForRequest(rule, parentType?) {
  const label = normalizeIcimsRuleLabel(rule.label);
  const description = ("description" in rule ? rule.description : undefined) ?? getIcimsRuleDescription(label);
  const formattedRule = {
    ...rule,
    label,
    ...(description ? {
      description
    } : {})
  };
  if (rule.$input?.classList?.contains("iCIMS_Forms_NumberField")) formattedRule.description = "Return an integer using digits only, between -2147483648 and 2147483647. Respect the unit in the question (for example weeks). Do not copy a date into this field. If the required duration is unknown, return an empty answer.";
  if (parentType === FIELD_TYPE.EDUCATION && rule.type === FIELD_TYPE.SELECT && /^(country|state|state\/province|province)$/i.test(label) && rule.$input?.getAttribute?.("icimsdropdown-ajax") === "1" && rule.$input?.getAttribute?.("icimsdropdown-search") === "1") {
    formattedRule.options = [];
    formattedRule.description = [description, "Searchable school location field. Return the full country or state/province name for this education record, not the applicant's home address. Available options load remotely after searching. If the school location is unknown, return an empty answer."].filter(Boolean).join(" ");
  }
  if ("options" in formattedRule && Array.isArray(formattedRule.options)) formattedRule.options = formattedRule.options.map(option => option && typeof option === "object" && isIcimsGpaLabel(String(option.label || "")) ? {
    ...option,
    description: ICIMS_GPA_DESCRIPTION
  } : option);
  const children = "children" in rule ? rule.children : undefined;
  if (Array.isArray(children)) {
    const formattedChildren = [];
    for (const child of children) formattedChildren.push(formatRuleForRequest(child, rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT ? rule.type : parentType));
    formattedRule.children = formattedChildren;
    if (rule.type === FIELD_TYPE.EDUCATION) formattedRule.options = formattedChildren.map(formattedChild => ({
      type: formattedChild.type,
      label: formattedChild.label,
      options: formattedChild.optionsMode === "searchable" ? [] : "options" in formattedChild ? formattedChild.options ?? [] : [],
      ...("description" in formattedChild && formattedChild.description ? {
        description: formattedChild.description
      } : {})
    }));
  }
  if (rule.type === FIELD_TYPE.DATE && /^Date$/i.test(rule.label) && isIcimsDisabilityCompletionDate(rule.$input)) formattedRule.description = "Date this disability self-identification form is completed. Return today's local date in YYYY-MM-DD format, not the applicant's date of birth.";
  return formattedRule;
}
export function formatRulesForRequest(rules) {
  const formattedRules = [];
  const seenRecordTypes = new Set();
  for (const rule of rules) {
    if (rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT) {
      const typeKey = String(rule.type);
      if (seenRecordTypes.has(typeKey)) continue;
      seenRecordTypes.add(typeKey);
    }
    if (rule.type === FIELD_TYPE.SECTION && Array.isArray(rule.children) && rule.children.length && rule.children.every(child => child.label.startsWith(`${rule.label} - `)) && rule.$input?.querySelector?.(".iCIMS_Forms_SalaryField")) {
      formattedRules.push(...rule.children.map(childRule => formatRuleForRequest(childRule)));
      continue;
    }
    formattedRules.push(formatRuleForRequest(rule));
  }
  return qualifyIcimsSourceTextRules(formattedRules);
}
function isPhoneSectionLabel(label) {
  const normalizedLabel = normalizeIcimsWhitespace(label).toLowerCase();
  return /^phones?\b/.test(normalizedLabel) || /\bphone number\b/.test(normalizedLabel);
}
export function expandIcimsPhoneSectionRulesForRequest(rules) {
  return rules.flatMap(rule => rule.type === FIELD_TYPE.SECTION && isPhoneSectionLabel(rule.label) && Array.isArray(rule.children) ? rule.children ?? [] : [rule]);
}
export function normalizeLegacySectionLabel(label) {
  const trimmedLabel = normalizeIcimsWhitespace(label).replace(/[:\uff1a]\s*$/, ""); // \uff1a = full-width :
  if (!trimmedLabel) return "";
  const lowerLabel = trimmedLabel.toLowerCase();
  return lowerLabel === "employer name" || lowerLabel === "name of employer" ? "Employer" : lowerLabel === "school name" || lowerLabel === "school/institution name" ? "School" : lowerLabel === "from" || lowerLabel === "employed from" ? "Start Date" : lowerLabel === "to" ? "End Date" : trimmedLabel;
}
function isTruthyAnswer(value) {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") {
    const normalizedValue = value.trim().toLowerCase();
    return normalizedValue === "true" || normalizedValue === "yes" || normalizedValue === "y" || normalizedValue === "1";
  }
  return false;
}
function toAnswerText(value) {
  if (value == null) return "";
  const firstValue = Array.isArray(value) ? value[0] : value;
  return firstValue == null ? "" : String(firstValue).trim();
}
function parsePhoneText(phoneText) {
  const normalizedText = normalizeIcimsWhitespace(String(phoneText ?? ""));
  if (!normalizedText) return null;
  const match = normalizedText.match(/^([^:\uff1a]+?)\s*[:\uff1a]\s*(.+)$/); // \uff1a = full-width :
  return match ? {
    "Phone Type": match[1].trim(),
    "Phone Number": match[2].trim()
  } : {
    "Phone Number": normalizedText
  };
}
function resolvePhoneRecord(phones) {
  if (phones && typeof phones === "object" && !Array.isArray(phones)) return phones;
  if (!Array.isArray(phones)) return null;
  const phoneRecord = phones.find(entry => entry && typeof entry === "object" && !Array.isArray(entry));
  if (phoneRecord) return phoneRecord;
  const phoneText = phones.find(textEntry => typeof textEntry === "string" && normalizeIcimsWhitespace(textEntry));
  return phoneText ? parsePhoneText(phoneText) : null;
}
function pickFirstValue(record, keys) {
  if (!record) return "";
  for (const key of keys) {
    const value = toAnswerText(record[key]);
    if (value) return value;
  }
  return "";
}
function isOtherOption(value) {
  const normalizedValue = normalizeIcimsWhitespace(value).toLowerCase();
  return normalizedValue === "other" || normalizedValue === "others";
}
function spreadValue(record, value, keys) {
  for (const key of keys) record[key] = value;
}
export function applyIcimsStateProvinceFallback(answer, stateProvince) {
  const fallbackState = String(stateProvince ?? "").trim();
  if (!fallbackState) return answer;
  const regular = answer.regular ?? {};
  const existingState = pickFirstValue(regular, STATE_PROVINCE_KEYS.pick);
  if (!existingState) {
    regular["State/Province"] = fallbackState;
    answer.regular = regular;
  }
  return answer;
}
export function applyIcimsPhoneCountryFallback(answer, profile) {
  const regular = answer.regular ?? {};
  if (pickFirstValue(regular, PHONE_COUNTRY_CODE_KEYS.pick)) return answer;
  const phoneCountryText = resolvePhoneAnswerText(profile?.phoneCountryCode);
  if (!phoneCountryText) return answer;
  const countryCode = normalizePhoneCountryCode(phoneCountryText);
  if (countryCode) {
    spreadValue(regular, countryCode, PHONE_COUNTRY_CODE_KEYS.spread);
    answer.regular = regular;
  }
  return answer;
}
export function applyIcimsEducationProfileRawFallback(answer, profile) {
  const educationAnswers = answer.education;
  const profileEducation = profile?.education;
  if (Array.isArray(educationAnswers) && Array.isArray(profileEducation)) educationAnswers.forEach((educationAnswer, index) => {
    const profileEntry = profileEducation[index];
    if (educationAnswer && profileEntry) {
      if (!pickFirstValue(educationAnswer, ["rawSchool"])) {
        const organization = pickFirstValue(profileEntry, ["organization"]);
        if (organization) educationAnswer.rawSchool = organization;
      }
      if (!pickFirstValue(educationAnswer, ["rawDegree"])) {
        const accreditation = pickFirstValue(profileEntry, ["accreditation"]);
        if (accreditation) educationAnswer.rawDegree = accreditation;
      }
    }
  });
  return answer;
}
function hasStructuredValue(value) {
  return Array.isArray(value) ? value.some(hasStructuredValue) : !!value && typeof value === "object" || typeof value === "string" && /^[\[{]/.test(value.trim());
}
function parseSalaryObject(value) {
  if (Array.isArray(value)) return value.length !== 1 ? null : parseSalaryObject(value[0]);
  if (typeof value === "string") {
    if (!value.trim().startsWith("{")) return null;
    try {
      return parseSalaryObject(JSON.parse(value));
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object") return null;
  const salaryRecord = value;
  return !Object.keys(salaryRecord).length || Object.keys(salaryRecord).some(key => !ALLOWED_KEYS.includes(key)) || Object.values(salaryRecord).some(fieldValue => fieldValue != null && typeof fieldValue !== "string" && typeof fieldValue !== "number") ? null : salaryRecord;
}
export function formatAnswer(answer) {
  if (answer.regular) {
    const referral = pickFirstValue(answer.regular, ["Referral", "referral"]);
    if (referral) answer.regular[ASCENSION_REFERRAL_LABEL] = referral;
    const veteranStatus = pickFirstValue(answer.regular, VETERAN_STATUS_KEYS.pick);
    if (veteranStatus) spreadValue(answer.regular, veteranStatus.trim(), VETERAN_STATUS_KEYS.spread);
    const disabilityStatus = pickFirstValue(answer.regular, DISABILITY_STATUS_KEYS.pick);
    if (disabilityStatus) spreadValue(answer.regular, disabilityStatus, DISABILITY_STATUS_KEYS.spread);
    const signerName = pickFirstValue(answer.regular, PACKET_NAME_KEYS.pick);
    if (signerName) spreadValue(answer.regular, signerName, PACKET_NAME_KEYS.spread);
    const todayDate = pickFirstValue(answer.regular, PACKET_DATE_KEYS.pick);
    if (todayDate) spreadValue(answer.regular, todayDate, PACKET_DATE_KEYS.spread);
    const signature = pickFirstValue(answer.regular, PACKET_SIGNATURE_KEYS.pick);
    if (signature) spreadValue(answer.regular, isTruthyAnswer(signature) ? "true" : signature, PACKET_SIGNATURE_KEYS.spread);
    const stateProvince = pickFirstValue(answer.regular, STATE_PROVINCE_KEYS.pick);
    const stateProvinceName = stateProvince ? expandStateAbbreviation(stateProvince) : "";
    if (stateProvinceName) spreadValue(answer.regular, stateProvinceName, STATE_PROVINCE_KEYS.spread);
    const phones = answer.regular.Phones ?? answer.regular.Phone;
    const phoneRecord = resolvePhoneRecord(phones);
    const phoneType = pickFirstValue(answer.regular, PHONE_TYPE_KEYS.pick) || pickFirstValue(phoneRecord, PHONE_RECORD_TYPE_KEYS.pick);
    const phoneTypeText = phoneType ? resolvePhoneTypeOptionText(phoneType) : "";
    if (phoneTypeText) spreadValue(answer.regular, phoneTypeText, PHONE_TYPE_KEYS.spread);
    const phoneNumber = pickFirstValue(answer.regular, PHONE_NUMBER_KEYS.pick) || pickFirstValue(phoneRecord, PHONE_RECORD_NUMBER_KEYS.pick);
    const phoneCountryCode = pickFirstValue(answer.regular, PHONE_COUNTRY_CODE_KEYS.pick) || pickFirstValue(phoneRecord, PHONE_RECORD_COUNTRY_CODE_KEYS.pick);
    const phoneAnswer = phoneNumber ? resolvePhoneAnswer(phoneNumber, answer.country, phoneCountryCode) : null;
    const countryCode = phoneCountryCode ? normalizePhoneCountryCode(phoneCountryCode) : phoneAnswer?.countryCode ?? "";
    if (phoneNumber) spreadValue(answer.regular, phoneAnswer?.phoneNumber || phoneNumber, PHONE_NUMBER_KEYS.spread);
    if (countryCode) spreadValue(answer.regular, countryCode, PHONE_COUNTRY_CODE_KEYS.spread);
    const salaryFields = typeof document === "undefined" ? [] : Array.from(document.querySelectorAll(".iCIMS_Forms_SalaryField"));
    if (salaryFields.length > 1) for (const salaryField of salaryFields) {
      const fieldRow = salaryField.closest(".iCIMS_FieldRow") ?? salaryField.closest(".iCIMS_InfoData")?.parentElement;
      const salaryLabel = normalizeIcimsRuleLabel(fieldRow?.querySelector(".iCIMS_InfoField label")?.textContent ?? "");
      if (!salaryLabel) continue;
      const salaryAnswer = answer.regular[salaryLabel];
      for (const partLabel of ["Currency", "Amount (Numbers only)", "Time Frame"]) {
        const partKey = `${salaryLabel} - ${partLabel}`;
        if (!Object.prototype.hasOwnProperty.call(answer.regular, partKey)) answer.regular[partKey] = salaryAnswer && typeof salaryAnswer === "object" && !Array.isArray(salaryAnswer) ? salaryAnswer[partKey] ?? salaryAnswer[partLabel] ?? "" : partLabel === "Amount (Numbers only)" && /^\d+(?:\.\d+)?$/.test(String(Array.isArray(salaryAnswer) ? salaryAnswer[0] ?? "" : salaryAnswer ?? "")) ? String(Array.isArray(salaryAnswer) ? salaryAnswer[0] : salaryAnswer) : "";
      }
    }
    const singleSalaryRow = salaryFields.length === 1 ? salaryFields[0].closest(".iCIMS_FieldRow") ?? salaryFields[0].closest(".iCIMS_InfoData")?.parentElement : null;
    const singleSalaryLabel = normalizeIcimsRuleLabel(singleSalaryRow?.querySelector(".iCIMS_InfoField label")?.textContent ?? "");
    const salaryKeys = ["Desired Salary", "Desired Salary Max", "Salary", singleSalaryLabel].filter(Boolean);
    const salaryValue = salaryKeys.map(salaryKey => answer.regular[salaryKey]).find(candidateValue => candidateValue != null);
    const salaryObject = parseSalaryObject(salaryValue);
    if (salaryObject || hasStructuredValue(salaryValue)) for (const structuredKey of salaryKeys) if (answer.regular[structuredKey] === salaryValue) answer.regular[structuredKey] = "";
    if (salaryObject) {
      const currency = pickFirstValue(salaryObject, SALARY_OBJECT_CURRENCY_KEYS.pick);
      if (currency) spreadValue(answer.regular, currency, SALARY_OBJECT_CURRENCY_KEYS.spread);
      const amount = pickFirstValue(salaryObject, SALARY_OBJECT_AMOUNT_KEYS.pick);
      if (amount) spreadValue(answer.regular, amount, SALARY_OBJECT_AMOUNT_KEYS.spread);
      const timeFrame = pickFirstValue(salaryObject, SALARY_OBJECT_TIME_FRAME_KEYS.pick);
      if (timeFrame) spreadValue(answer.regular, timeFrame, SALARY_OBJECT_TIME_FRAME_KEYS.spread);
    }
    const salaryCurrency = pickFirstValue(answer.regular, [...SALARY_CURRENCY_KEYS.pick, ...(singleSalaryLabel ? [`${singleSalaryLabel} - Currency`] : [])]);
    const salaryAmount = pickFirstValue(answer.regular, [...SALARY_AMOUNT_KEYS.pick, ...(singleSalaryLabel ? [`${singleSalaryLabel} - Amount (Numbers only)`, `${singleSalaryLabel} - Amount`, singleSalaryLabel] : [])]);
    const salaryTimeFrame = pickFirstValue(answer.regular, [...SALARY_TIME_FRAME_KEYS.pick, ...(singleSalaryLabel ? [`${singleSalaryLabel} - Time Frame`] : [])]);
    const currencyText = salaryCurrency ? resolveSelectOptionText(salaryCurrency, SALARY_CURRENCY_SELECT_SELECTOR) : "";
    const amountText = ["undefined", "null"].includes(normalizeIcimsWhitespace(salaryAmount)) ? "" : normalizeIcimsWhitespace(salaryAmount);
    const timeFrameText = salaryTimeFrame ? resolveSelectOptionText(salaryTimeFrame, SALARY_TIME_FRAME_SELECT_SELECTOR) : "";
    if (currencyText) spreadValue(answer.regular, currencyText, SALARY_CURRENCY_KEYS.spread);
    if (amountText) spreadValue(answer.regular, amountText, SALARY_AMOUNT_KEYS.spread);
    if (timeFrameText) spreadValue(answer.regular, timeFrameText, SALARY_TIME_FRAME_KEYS.spread);
  }
  if (answer.workExperience?.length) for (const experience of answer.workExperience) {
    for (const fieldKey of Object.keys(experience)) {
      if (!/^(description|job description|job duties|responsibilities|summary)$/i.test(fieldKey)) continue;
      const stripPlaceholderSummary = description => typeof description === "string" ? description.split(/\r?\n/).filter(line => !/^\s*This is a placeholder for experience summary\s*$/i.test(line)).join("\n").trim() : description;
      experience[fieldKey] = Array.isArray(experience[fieldKey]) ? experience[fieldKey].map(stripPlaceholderSummary) : stripPlaceholderSummary(experience[fieldKey]);
    }
    const employer = pickFirstValue(experience, EMPLOYER_KEYS.pick) || "N/A";
    const jobTitle = pickFirstValue(experience, JOB_TITLE_KEYS.pick) || "N/A";
    const location = pickFirstValue(experience, EMPLOYMENT_LOCATION_KEYS.pick);
    const splitLocation: Record<string, any> = splitIcimsEmploymentLocation(location || "");
    const explicitCountry = pickFirstValue(experience, ["Country", "country"]);
    const country = explicitCountry || splitLocation.country;
    const canUseSplitState = !explicitCountry || splitLocation.country && resolveIso2FromCountryName(explicitCountry) === resolveIso2FromCountryName(splitLocation.country);
    const stateFromLocation = explicitCountry && resolveIso2FromCountryName(explicitCountry) === "us" && location ? STATE_MAP[location.trim().toUpperCase()] || Object.values(STATE_MAP).find(fullStateName => fullStateName.toLowerCase() === location.trim().toLowerCase()) : undefined;
    const state = pickFirstValue(experience, EMPLOYMENT_STATE_KEYS.pick) || (canUseSplitState ? splitLocation.state : undefined) || stateFromLocation;
    if (!explicitCountry && splitLocation.country) experience.Country = splitLocation.country;
    spreadValue(experience, employer, EMPLOYER_KEYS.spread);
    spreadValue(experience, jobTitle, JOB_TITLE_KEYS.spread);
    if (location) spreadValue(experience, normalizeLocationRegion(location, country), EMPLOYMENT_LOCATION_KEYS.spread);
    if (state) spreadValue(experience, normalizeLocationRegion(state, country), EMPLOYMENT_STATE_KEYS.spread);
    if (experience?.Start) experience["Start Date"] = experience.Start;
    if (experience?.End) {
      experience["End Date"] = experience.End;
      experience["End Date (Leave blank if current employer)"] = experience.End;
    }
  }
  if (answer.education?.length) for (const educationEntry of answer.education) {
    for (const stateKey of ["State", "State/Province", "Province"]) {
      const stateValue = pickFirstValue(educationEntry, [stateKey]);
      if (stateValue) educationEntry[stateKey] = expandStateAbbreviation(stateValue);
    }
    const rawSchool = pickFirstValue(educationEntry, RAW_SCHOOL_PICK_KEYS);
    if (rawSchool) educationEntry.rawSchool = rawSchool;
    const rawMajor = pickFirstValue(educationEntry, RAW_MAJOR_PICK_KEYS);
    if (rawMajor) educationEntry.rawMajor = rawMajor;else for (const majorKey of RAW_MAJOR_FALLBACK_KEYS) {
      const major = pickFirstValue(educationEntry, [majorKey]);
      if (major && !isOtherOption(major)) {
        educationEntry.rawMajor = major;
        break;
      }
    }
    const school = pickFirstValue(educationEntry, SCHOOL_PICK_KEYS);
    if (school) spreadValue(educationEntry, school, SCHOOL_SPREAD_KEYS);
    const study = pickFirstValue(educationEntry, MAJOR_PICK_KEYS);
    if (study) spreadValue(educationEntry, study, MAJOR_SPREAD_KEYS);
    if (educationEntry?.Start) educationEntry["Start Date"] = educationEntry.Start;
    if (educationEntry?.End) {
      educationEntry["End Date"] = educationEntry.End;
      educationEntry["School End Date"] = educationEntry.End;
      educationEntry["Graduation Date"] = educationEntry.End;
      educationEntry["Completion Date"] = educationEntry.End;
    }
  }
  if (typeof document !== "undefined" && Array.from(document.querySelectorAll(".iCIMS_Forms_DateOnlyField")).some(isIcimsDisabilityCompletionDate)) answer.regular = {
    ...answer.regular,
    Date: getIcimsLocalToday()
  };
  return applyIcimsSourceAnswerFallback(answer);
}
