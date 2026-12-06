var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "GOOGLE_PREFERRED_LOCATIONS_DESCRIPTION",
    () => GOOGLE_PREFERRED_LOCATIONS_DESCRIPTION
  ),
  parcelHelpers.export(exports, "getGoogleFieldDescription", () => getGoogleFieldDescription),
  parcelHelpers.export(exports, "serializeRulesForApi", () => serializeRulesForApi),
  parcelHelpers.export(exports, "getRawValueInRecord", () => getRawValueInRecord),
  parcelHelpers.export(exports, "normalizeGoogleSkillsItems", () => normalizeGoogleSkillsItems),
  parcelHelpers.export(
    exports,
    "isPreferredWorkLocationLabel",
    () => isPreferredWorkLocationLabel
  ),
  parcelHelpers.export(
    exports,
    "findPreferredWorkLocationOptionIndex",
    () => findPreferredWorkLocationOptionIndex
  ),
  parcelHelpers.export(
    exports,
    "attachGoogleEmploymentRuleContext",
    () => attachGoogleEmploymentRuleContext
  ),
  parcelHelpers.export(exports, "resolveCountryDataValue", () => resolveCountryDataValue),
  parcelHelpers.export(
    exports,
    "getGoogleOperationConfigOverrides",
    () => getGoogleOperationConfigOverrides
  ),
  parcelHelpers.export(exports, "requestGoogleFormAnswers", () => requestGoogleFormAnswers),
  parcelHelpers.export(
    exports,
    "STATE_PROVINCE_NAME_TO_CODE",
    () => STATE_PROVINCE_NAME_TO_CODE
  ),
  parcelHelpers.export(
    exports,
    "mapEducationRecordToRegular",
    () => mapEducationRecordToRegular
  ),
  parcelHelpers.export(
    exports,
    "normalizeEmailsForContactDetails",
    () => normalizeEmailsForContactDetails
  ),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _lodashEs = require("lodash-es"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _coverLetter = require("~contents/methods/cover-letter"),
  _enums = require("~core/enums"),
  _country = require("~constants/country"),
  _utils = require("~core/utils"),
  _http = require("~enums/http"),
  _currentJobId = require("~utils/current-job-id"),
  _skillsOperation = require("./skills-operation");
let RULE_INTERNAL_KEYS = ["$input", "$label", "children", "$checkboxs", "$radioParent", "__originalRowIndex"],
  GOOGLE_PREFERRED_LOCATIONS_DESCRIPTION = "The role is offered in multiple locations. Please select one preferred location from the list below. *";
function normalizeWhitespace(text) {
  return (text || "").replace(/\s+/g, " ").trim()
}
function isGoogleFormsPage() {
  return "docs.google.com" === window.location.hostname && window.location.pathname.startsWith("/forms/")
}
function getGoogleFieldDescription(label) {
  let normalizedLabel = normalizeWhitespace(label).toLowerCase();
  if ("preferred location" === normalizedLabel || "preferred locations" === normalizedLabel) return GOOGLE_PREFERRED_LOCATIONS_DESCRIPTION
}
function serializeRulesForApi(rules) {
  return rules.map(rule => {
    let serializedRule = (0, _lodashEs.omit)(rule, ...RULE_INTERNAL_KEYS);
    return (rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT)
      && Array.isArray(rule.children)
      && rule.children.length > 0
      && (serializedRule.options = rule.children.map(child => (0, _lodashEs.omit)(child, ...RULE_INTERNAL_KEYS))),
      "State / province" === rule.label
        && rule.type !== _enums.FIELD_TYPE.EDUCATION
        && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
        && (serializedRule.label = "State"),
      serializedRule
  })
}
let LABEL_ALIASES = {
    "Do you currently need, or will you someday require, Google to sponsor work authorization for you to work in the country of employment?": "Do you need work sponsor in the country of employment?",
    "Have you worked at Alphabet before?": "Alphabet experience",
    "State / province": "State"
  },
  PREFERRED_WORK_LOCATION_LABELS = [
    "Which locations(s) do you prefer working out of?",
    "Which location(s) do you prefer working out of?"
  ];
function getRawValueInRecord(label, record) {
  for (let key in record)
    if ((0, _answer.isMatched)(label, key)) return { found: true, value: record[key] };
  let aliasLabel = LABEL_ALIASES[label];
  return aliasLabel && undefined !== record[aliasLabel] ? { found: true, value: record[aliasLabel] } : { found: false }
}
function isEmptyAnswerValue(value) {
  return !!("" === value
    || null == value
    || "string" == typeof value && "" === value.trim()
    || Array.isArray(value) && (0 === value.length || value.every(item => null == item || "" === String(item).trim())))
}
function cleanStringItems(items) {
  return items.filter(item => "string" == typeof item).map(item => item.trim()).filter(Boolean)
}
function normalizeGoogleSkillsItems(skills) {
  return Array.isArray(skills) ? cleanStringItems(skills) : "string" == typeof skills ? cleanStringItems(skills.split(",")) : []
}
function normalizeItemKey(item) {
  return item.trim().toLowerCase()
}
function isFieldItemProgressResult(result) {
  if (!result || "object" != typeof result || Array.isArray(result)) return false;
  let itemProgress = result;
  if ("filled" !== itemProgress.status && "partial" !== itemProgress.status && "missing" !== itemProgress.status) return false;
  let itemLists = [itemProgress.requestedItems, itemProgress.succeededItems, itemProgress.failedItems];
  if (!itemLists.every(list => Array.isArray(list) && list.every(item => "string" == typeof item))) return false;
  let[requestedItems, succeededItems, failedItems] = itemLists,
    requestedKeys = requestedItems.map(normalizeItemKey);
  if (requestedKeys.some(key => !key) || new Set(requestedKeys).size !== requestedKeys.length) return false;
  let requestedSet = new Set(requestedKeys),
    succeededKeys = succeededItems.map(normalizeItemKey),
    failedKeys = failedItems.map(normalizeItemKey),
    succeededSet = new Set(succeededKeys),
    failedSet = new Set(failedKeys);
  if (succeededSet.size !== succeededKeys.length || failedSet.size !== failedKeys.length) return false;
  let isSubsetOfRequested = keySet => [...keySet].every(key => requestedSet.has(key));
  if (!isSubsetOfRequested(succeededSet)
    || !isSubsetOfRequested(failedSet)
    || [...succeededSet].some(key => failedSet.has(key))) return false;
  let settledSet = new Set([...succeededSet, ...failedSet]);
  return !!(settledSet.size === requestedSet.size && [...requestedSet].every(key => settledSet.has(key)))
    && ("filled" === itemProgress.status
      ? requestedSet.size > 0 && 0 === failedSet.size && succeededSet.size === requestedSet.size
      : "partial" === itemProgress.status ? succeededSet.size > 0 && failedSet.size > 0 : 0 === succeededSet.size)
}
function isPreferredWorkLocationLabel(label) {
  let normalizedLabel = String(label ?? "").trim().toLowerCase();
  return PREFERRED_WORK_LOCATION_LABELS.some(candidateLabel => candidateLabel.trim().toLowerCase() === normalizedLabel)
}
function normalizeLocationText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function buildLocationCandidates(location) {
  let normalizedLocation = normalizeLocationText(location);
  if (!normalizedLocation) return [];
  let parts = normalizedLocation.split(",").map(part => part.trim()).filter(Boolean),
    candidates = [normalizedLocation];
  return parts.length >= 2 && candidates.push(parts.slice(0, 2).join(", ")),
    parts.length >= 1 && candidates.push(parts[0]),
    Array.from(new Set(candidates.filter(Boolean)))
}
function findPreferredWorkLocationOptionIndex(optionLabels, targetLocation) {
  let normalizedTarget = normalizeLocationText(targetLocation);
  for (let i = 0; i < optionLabels.length; i++) {
    let optionText = normalizeLocationText(optionLabels[i] ?? "");
    if (optionText && optionText === normalizedTarget) return { index: i, matchMode: "exact" }
  }
  let candidates = buildLocationCandidates(targetLocation);
  for (let candidate of candidates)
    for (let i = 0; i < optionLabels.length; i++) {
      let optionText = normalizeLocationText(optionLabels[i] ?? "");
      if (optionText && (optionText.startsWith(candidate) || candidate.startsWith(optionText))) return { index: i, matchMode: "prefix" }
    }
  for (let candidate of candidates)
    for (let i = 0; i < optionLabels.length; i++) {
      let optionText = normalizeLocationText(optionLabels[i] ?? "");
      if (optionText && (optionText.includes(candidate) || candidate.includes(optionText))) return { index: i, matchMode: "partial" }
    }
  return { index: -1, matchMode: "none" }
}
function attachGoogleEmploymentRuleContext(rules, employmentRecords) {
  let isEmploymentRule = rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT && Array.isArray(rule.children),
    withDebugWorkCountry = (childRule, workCountryContext) => {
      let clonedRule = { ...childRule };
      return clonedRule.__debugWorkCountry = workCountryContext, clonedRule
    };
  return rules.map((rule, rowIndex) => {
    if (!isEmploymentRule(rule)) return rule;
    let employmentRecord = employmentRecords[rowIndex];
    if (!employmentRecord) return rule;
    let children = rule.children.map(child => {
      let childLabel = String(child.label ?? "").trim().toLowerCase(),
        isCountryField = "country / region" === childLabel || "country" === childLabel || "country/region" === childLabel;
      return isCountryField
        ? withDebugWorkCountry(child, {
          rowIndex: rowIndex,
          employer: String(employmentRecord["Employer name"] ?? employmentRecord.Company ?? "").trim(),
          country: String(employmentRecord["Country / Region"] ?? employmentRecord.Country ?? employmentRecord.country ?? "")
            .trim(),
          state: String(employmentRecord.State ?? employmentRecord["State / province"] ?? "").trim()
        })
        : child
    });
    return { ...rule, children: children }
  })
}
function shortenLocationToCityState(value) {
  let locationText = String(Array.isArray(value) ? value[0] ?? "" : value ?? "").replace(/\s+/g, " ").trim();
  if (!locationText) return "";
  let parts = locationText.split(/[\uff0c,]/).map(part => part.replace(/\s+/g, " ").trim()).filter(Boolean);  // \uff0c = full-width ,
  return parts.length >= 3 ? parts.slice(0, 2).join(", ") : locationText
}
function normalizePreferredWorkLocationValue(label, value) {
  if (!isPreferredWorkLocationLabel(label)) return value;
  if (Array.isArray(value)) {
    let firstLocation = shortenLocationToCityState(value[0]);
    return firstLocation ? [firstLocation] : value
  }
  let shortenedLocation = shortenLocationToCityState(value);
  return shortenedLocation || value
}
function normalizeCountryKey(text) {
  return (text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(
      /['\u2019]/g,
      ""
    )
    .replace(
      /[^a-z0-9]+/gi,
      " "
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
function isCountryRegionKey(key) {
  let compactKey = String(key ?? "").replace(/[^a-z0-9]/gi, "").toLowerCase();
  return "country" === compactKey || "countryregion" === compactKey
}
let COUNTRY_BY_CODE = new Map,
  COUNTRY_BY_NORMALIZED_NAME = new Map;
for (let countryOption of _country.COUNTRY_OPTIONS) {
  let code = String(countryOption.code ?? "").trim().toUpperCase(),
    label = String(countryOption.label ?? countryOption.value ?? "").trim();
  if (!code || !label) continue;
  let countryEntry = { code: code, label: label };
  for (let name of (COUNTRY_BY_CODE.set(code, countryEntry),
    [label, countryOption.value])) {
    let normalizedName = normalizeCountryKey(String(name ?? ""));
    !normalizedName
      || COUNTRY_BY_NORMALIZED_NAME.has(normalizedName)
      || COUNTRY_BY_NORMALIZED_NAME.set(normalizedName, countryEntry)
  }
}
let COUNTRY_ALIAS_TO_CODE = {
  [normalizeCountryKey("United States of America")]: "US",
  [normalizeCountryKey("US")]: "US",
  [normalizeCountryKey("USA")]: "US",
  [normalizeCountryKey("Canada")]: "CA",
  [normalizeCountryKey("CA")]: "CA",
  [normalizeCountryKey("CAN")]: "CA",
  [normalizeCountryKey("United Kingdom")]: "GB",
  [normalizeCountryKey("UK")]: "GB",
  [normalizeCountryKey("Great Britain")]: "GB"
};
function resolveCountryDataValue(country) {
  let trimmedCountry = (country || "").trim();
  if (!trimmedCountry) return "";
  let countryByCode = COUNTRY_BY_CODE.get(trimmedCountry.toUpperCase());
  if (countryByCode) return countryByCode.code;
  let normalizedCountry = normalizeCountryKey(trimmedCountry),
    aliasCode = COUNTRY_ALIAS_TO_CODE[normalizedCountry];
  return aliasCode || (COUNTRY_BY_NORMALIZED_NAME.get(normalizedCountry)?.code ?? "")
}
function getGoogleOperationConfigOverrides(options) {
  let{
      handlers: handlers,
      progressTracker: progressTracker,
      createOperationHandler: createOperationHandler
    } = options,
    overrides = {},
    runWithProgress = async(rule, value, shouldTrackProgress, operation) => {
      shouldTrackProgress && (0, _cancellation.updateCurrentField)(rule.label);
      try {
        let result = await (0, _cancellation.withSkip)(operation);
        shouldTrackProgress
          && (rule.label === _skillsOperation.GOOGLE_SKILLS_LABEL
            ? isFieldItemProgressResult(result)
              ? progressTracker.updateFieldItemProgress(rule.label, result)
              : progressTracker.updateMissedProgress(rule.label)
            : isFieldItemProgressResult(result)
              ? progressTracker.updateFieldItemProgress(rule.label, result)
              : isEmptyAnswerValue(value) || false === result
                ? progressTracker.updateMissedProgress(rule.label)
                : progressTracker.updateFilledProgress(rule.label))
      } catch (error) {
        if (error instanceof _cancellation.CancelledError) throw error;
        if (error instanceof _cancellation.SkippedError) {
          if (shouldTrackProgress) {
            progressTracker.updateMissedProgress(rule.label);
            return
          }
          throw error
        }
        shouldTrackProgress && progressTracker.updateMissedProgress(rule.label)
      }
    },
    textHandlerConfig = handlers[_enums.FIELD_TYPE.TEXT],
    textHandler = "function" == typeof textHandlerConfig ? textHandlerConfig : textHandlerConfig?.handler,
    textExpectsArray = "object" == typeof textHandlerConfig && textHandlerConfig.options?.expectArray !== false;
  overrides[_enums.FIELD_TYPE.TEXT] = async(rule, record, shouldTrackProgress = true) => {
    let rawMatch = getRawValueInRecord(rule.label, record);
    if (rawMatch.found) {
      let shouldPreferStateSelect = "state" === String(rule?.label ?? "").trim().toLowerCase()
          && "" !== resolveCountryDataValue(String(record?.["Country / Region"] ?? record?.Country ?? record?.country ?? "").trim()),
        ruleForHandler = shouldPreferStateSelect ? { ...rule, __preferStateSelect: true } : rule,
        textValue = rule.label === _skillsOperation.GOOGLE_SKILLS_LABEL && Array.isArray(rawMatch.value)
          ? rawMatch.value
          : textExpectsArray
            ? Array.isArray(rawMatch.value) ? rawMatch.value : [rawMatch.value]
            : Array.isArray(rawMatch.value) ? rawMatch.value[0] : rawMatch.value,
        normalizedValue = normalizePreferredWorkLocationValue(rule.label, textValue);
      await runWithProgress(
        rule,
        normalizedValue,
        shouldTrackProgress,
        async() => textHandler(ruleForHandler, normalizedValue)
      );
      return
    }
    await createOperationHandler(textHandler, { expectArray: textExpectsArray })(
      rule,
      record,
      shouldTrackProgress
    )
  };
  let selectHandler = handlers[_enums.FIELD_TYPE.SELECT];
  if (overrides[_enums.FIELD_TYPE.SELECT] = async(rule, record, shouldTrackProgress = true) => {
    let rawMatch = getRawValueInRecord(rule.label, record);
    if (rawMatch.found) {
      let selectValue = Array.isArray(rawMatch.value) ? rawMatch.value[0] : rawMatch.value;
      await runWithProgress(
        rule,
        selectValue,
        shouldTrackProgress,
        async() => selectHandler(rule, selectValue)
      );
      return
    }
    await createOperationHandler(selectHandler, { expectArray: true })(rule, record, shouldTrackProgress)
  },
    isGoogleFormsPage()) {
    let checkboxHandler = handlers[_enums.FIELD_TYPE.CHECKBOX];
    overrides[_enums.FIELD_TYPE.CHECKBOX] = async(rule, record, shouldTrackProgress = true) => {
      let rawMatch = getRawValueInRecord(rule.label, record);
      if (rawMatch.found) {
        let checkboxValues = Array.isArray(rawMatch.value) ? rawMatch.value : [rawMatch.value];
        await runWithProgress(
          rule,
          checkboxValues,
          shouldTrackProgress,
          async() => checkboxHandler(rule, checkboxValues)
        );
        return
      }
      await createOperationHandler(checkboxHandler, { expectArray: true })(
        rule,
        record,
        shouldTrackProgress
      )
    };
    let radioGroupHandler = handlers[_enums.FIELD_TYPE.RADIOGROUP];
    overrides[_enums.FIELD_TYPE.RADIOGROUP] = async(rule, record, shouldTrackProgress = true) => {
      let rawMatch = getRawValueInRecord(rule.label, record);
      if (rawMatch.found) {
        let radioValues = Array.isArray(rawMatch.value) ? rawMatch.value : [rawMatch.value];
        await runWithProgress(
          rule,
          radioValues,
          shouldTrackProgress,
          async() => radioGroupHandler(rule, radioValues)
        );
        return
      }
      await createOperationHandler(radioGroupHandler, { expectArray: true })(
        rule,
        record,
        shouldTrackProgress
      )
    }
  }
  if (!isGoogleFormsPage()) {
    let radioGroupHandler = handlers[_enums.FIELD_TYPE.RADIOGROUP];
    overrides[_enums.FIELD_TYPE.RADIOGROUP] = async(rule, record, shouldTrackProgress = true) => {
      let rawMatch = getRawValueInRecord(rule.label, record);
      if (rawMatch.found) {
        let radioValues = Array.isArray(rawMatch.value) ? rawMatch.value : [rawMatch.value];
        await runWithProgress(
          rule,
          radioValues,
          shouldTrackProgress,
          async() => radioGroupHandler(rule, radioValues)
        );
        return
      }
      await createOperationHandler(radioGroupHandler, { expectArray: true })(
        rule,
        record,
        shouldTrackProgress
      )
    }
  }
  return overrides
}
async function requestGoogleFormAnswers(params) {
  let{
      elements: elements,
      token: token,
      getSiteName: getSiteName,
      fromAgent: fromAgent,
      resumeId: resumeId,
      tailorId: tailorId
    } = params,
    jobId = (0, _currentJobId.resolveCurrentJobId)(),
    response = await (0, _answer.requestAutofillResults)({
      elements: elements,
      token: token,
      ...jobId && { jobId: jobId },
      url: (0, _utils.removeEndStrings)("undefined" != typeof window ? window.location.href : ""),
      parser: "internal",
      source: getSiteName,
      fromAgent: !!fromAgent,
      ...resumeId && { resumeId: resumeId },
      ...tailorId && { tailorId: tailorId }
    });
  if (response?.data?.data === _http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY)
    throw new _answer.ResumeMissingCodeError(_http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY);
  if (response?.data?.HTTP_STATUS) throw new _answer.HTTPError(response?.data?.HTTP_STATUS);
  return response
}
function isPostalCodeLike(value) {
  let trimmedValue = value.trim();
  return !!trimmedValue
    && !!(/^\d+$/.test(trimmedValue)
      || /^\d{5}-\d{4}$/.test(trimmedValue)
      || /^[A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d$/.test(trimmedValue)
      || /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s?\d[A-Za-z]{2}$/.test(trimmedValue))
}
function pickFirstValue(record, keys) {
  for (let key of keys) {
    let value = record?.[key];
    if (null != value) {
      if (Array.isArray(value)) {
        let firstNonEmpty = value.find(item => "" !== String(item ?? "").trim());
        if (null != firstNonEmpty) return firstNonEmpty;
        continue
      }
      if ("" !== String(value).trim()) return value
    }
  }
  return ""
}
let US_STATE_CODES = new Set([
    "al", "ak", "az", "ar", "ca", "co", "ct", "de", "fl", "ga", "hi", "id", "il", "in", "ia", "ks",
    "ky", "la", "me", "md", "ma", "mi", "mn", "ms", "mo", "mt", "ne", "nv", "nh", "nj", "nm", "ny",
    "nc", "nd", "oh", "ok", "or", "pa", "ri", "sc", "sd", "tn", "tx", "ut", "vt", "va", "wa", "wv",
    "wi", "wy", "dc"
  ]),
  CA_PROVINCE_CODES = new Set(["ab", "bc", "mb", "nb", "nl", "ns", "on", "pe", "qc", "sk", "nt", "nu", "yt"]),
  STATE_PROVINCE_NAME_TO_CODE = {
    alabama: "al",
    alaska: "ak",
    arizona: "az",
    arkansas: "ar",
    california: "ca",
    colorado: "co",
    connecticut: "ct",
    delaware: "de",
    florida: "fl",
    georgia: "ga",
    hawaii: "hi",
    idaho: "id",
    illinois: "il",
    indiana: "in",
    iowa: "ia",
    kansas: "ks",
    kentucky: "ky",
    louisiana: "la",
    maine: "me",
    maryland: "md",
    massachusetts: "ma",
    michigan: "mi",
    minnesota: "mn",
    mississippi: "ms",
    missouri: "mo",
    montana: "mt",
    nebraska: "ne",
    nevada: "nv",
    "new hampshire": "nh",
    "new jersey": "nj",
    "new mexico": "nm",
    "new york": "ny",
    "north carolina": "nc",
    "north dakota": "nd",
    ohio: "oh",
    oklahoma: "ok",
    oregon: "or",
    pennsylvania: "pa",
    "rhode island": "ri",
    "south carolina": "sc",
    "south dakota": "sd",
    tennessee: "tn",
    texas: "tx",
    utah: "ut",
    vermont: "vt",
    virginia: "va",
    washington: "wa",
    "west virginia": "wv",
    wisconsin: "wi",
    wyoming: "wy",
    "district of columbia": "dc",
    alberta: "ab",
    "british columbia": "bc",
    manitoba: "mb",
    "new brunswick": "nb",
    "newfoundland and labrador": "nl",
    "nova scotia": "ns",
    ontario: "on",
    "prince edward island": "pe",
    quebec: "qc",
    saskatchewan: "sk",
    "northwest territories": "nt",
    nunavut: "nu",
    yukon: "yt"
  };
function inferCountryFromState(state) {
  let normalizedState = state.trim().toLowerCase().replace(/\s+/g, " ");
  if (!normalizedState) return "";
  let stateCode = 2 === normalizedState.length ? normalizedState : STATE_PROVINCE_NAME_TO_CODE[normalizedState] ?? "";
  return stateCode ? US_STATE_CODES.has(stateCode) ? "United States" : CA_PROVINCE_CODES.has(stateCode) ? "Canada" : "" : ""
}
function extractStateFromLocation(location) {
  if (!location || !location.trim()) return "";
  let parts = location.split(",").map(part => part.trim()).filter(Boolean);
  if (parts.length >= 2) {
    let lastPart = parts[parts.length - 1].toLowerCase(),
      isUnitedStates = "usa" === lastPart || "us" === lastPart || "united states" === lastPart,
      isCanada = "canada" === lastPart || "ca" === lastPart;
    if (isUnitedStates || isCanada) {
      let statePart = parts.length >= 3 ? parts[parts.length - 2] : parts[0],
        normalizedState = statePart.trim().toLowerCase().replace(/\s+/g, " ");
      if (!normalizedState) return "";
      let stateCode = 2 === normalizedState.length ? normalizedState : STATE_PROVINCE_NAME_TO_CODE[normalizedState] ?? "";
      if (stateCode && (US_STATE_CODES.has(stateCode) || CA_PROVINCE_CODES.has(stateCode))) return statePart.trim()
    }
  }
  return ""
}
function resolveCountryLabel(country) {
  if (!country || !country.trim()) return country;
  let trimmedCountry = country.trim(),
    countryByCode = COUNTRY_BY_CODE.get(trimmedCountry.toUpperCase());
  if (countryByCode) return countryByCode.label;
  let normalizedCountry = normalizeCountryKey(trimmedCountry),
    aliasCode = COUNTRY_ALIAS_TO_CODE[normalizedCountry];
  if (aliasCode) return COUNTRY_BY_CODE.get(aliasCode)?.label ?? trimmedCountry;
  let countryByName = COUNTRY_BY_NORMALIZED_NAME.get(normalizedCountry);
  return countryByName ? countryByName.label : trimmedCountry
}
function mapEducationRecordToRegular(educationRecord) {
  let rawCountry = String(pickFirstValue(
        educationRecord,
        ["Country / Region", "Country", "country", "CountryRegion", "country_region"]
      ) ?? "")
      .trim(),
    countryLabel = /^\d+$/.test(rawCountry) ? "" : rawCountry ? resolveCountryLabel(rawCountry) : "";
  return {
    "School name": String(pickFirstValue(educationRecord, ["School name", "School", "school", "schoolName"]) ?? "").trim(),
    Degree: String(pickFirstValue(educationRecord, ["Degree", "degree"]) ?? "").trim(),
    "Degree Status": String(pickFirstValue(
        educationRecord,
        ["Degree Status", "DegreeStatus", "degreeStatus", "status", "Status"]
      ) ?? "")
      .trim(),
    "Major / area of study": String(pickFirstValue(educationRecord, ["Major / area of study", "Major", "major", "fieldOfStudy"]) ?? "")
      .trim(),
    "Country / Region": countryLabel
  }
}
function countAdditionalEmails(regular) {
  let emails = regular?.Email;
  if (Array.isArray(emails)) return Math.max(0, emails.length - 1);
  let additionalCount = 0;
  for (let index of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    "" !== (regular?.[`Additional email address ${index}`] ?? "").toString().trim() && additionalCount++;
  return additionalCount
}
function normalizeEmailsForContactDetails(regular, primaryEmail) {
  let emails = Array.isArray(regular.Email) ? regular.Email.map(email => String(email ?? "").trim()).filter(Boolean) : [],
    emailAddress = String(regular["Email address"] ?? "").trim();
  emailAddress && !emails.length && emails.push(emailAddress);
  let seenEmails = new Set(emails.map(email => email.toLowerCase()));
  for (let i = 1; i <= 20; i++) {
    let additionalEmail = String(regular[`Additional email address ${i}`] ?? "").trim();
    additionalEmail
      && !seenEmails.has(additionalEmail.toLowerCase())
      && (emails.push(additionalEmail),
        seenEmails.add(additionalEmail.toLowerCase()))
  }
  let normalizedPrimaryEmail = primaryEmail.trim().toLowerCase(),
    normalizedEmailAddress = emailAddress.toLowerCase(),
    additionalEmails = [],
    seenAdditionalEmails = new Set;
  for (let email of emails) {
    if (primaryEmail && email.toLowerCase() === normalizedPrimaryEmail
      || !primaryEmail && emailAddress && email.toLowerCase() === normalizedEmailAddress) continue;
    let emailKey = email.toLowerCase();
    seenAdditionalEmails.has(emailKey) || (seenAdditionalEmails.add(emailKey),
      additionalEmails.push(email))
  }
  if (0 === additionalEmails.length) return { regular: regular, additionalEmailCount: countAdditionalEmails(regular) };
  let firstEmail = primaryEmail || emailAddress || "",
    orderedEmails = [firstEmail, ...additionalEmails],
    additionalEmailCount = Math.max(0, orderedEmails.length - 1),
    isAllowedKey = key => {
      let match = key.match(/^Additional email address (\d+)$/);
      return !match || parseInt(match[1], 10) <= additionalEmailCount
    },
    normalizedRegular = {};
  Object.keys(regular).filter(isAllowedKey).forEach(key => {
    normalizedRegular[key] = regular[key]
  }),
    normalizedRegular.Email = orderedEmails.length ? orderedEmails : regular.Email,
    normalizedRegular["Email address"] = orderedEmails[0] ?? regular["Email address"] ?? "";
  for (let i = 1; i <= additionalEmailCount; i++)
    normalizedRegular[`Additional email address ${i}`] = orderedEmails[i];
  return { regular: normalizedRegular, additionalEmailCount: additionalEmailCount }
}
let MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
  "November", "December"
];
function parseYearMonth(dateValue) {
  let dateText = String(dateValue ?? "").trim();
  if (!dateText) return null;
  let match = dateText.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?/);
  if (!match) return null;
  let year = match[1], monthNumber = parseInt(match[2], 10);
  if (monthNumber < 1 || monthNumber > 12) return null;
  let monthName = MONTH_NAMES[monthNumber - 1] ?? String(monthNumber);
  return { month: monthName, year: year }
}
function normalizeMonthName(monthValue) {
  let monthText = String(monthValue ?? "").trim();
  if (!monthText) return "";
  if (MONTH_NAMES.some(monthName => monthName.toLowerCase() === monthText.toLowerCase())) return monthText;
  let monthNumber = parseInt(monthText, 10);
  return isNaN(monthNumber)
    ? monthText
    : 0 === monthNumber ? "" : monthNumber >= 1 && monthNumber <= 12 ? MONTH_NAMES[monthNumber - 1] : monthText
}
function normalizeEducationRecord(education) {
  let school = pickFirstValue(education, [
      "School", "school", "schoolName", "School Name", "Institution", "Institution Name", "University",
      "College"
    ]),
    degree = pickFirstValue(education, ["Degree", "degree"]),
    major = pickFirstValue(
      education,
      ["Major", "major", "Major / area of study", "Field Of Study", "fieldOfStudy", "Study", "study"]
    ),
    countryValue = pickFirstValue(
      education,
      ["Country / Region", "Country", "country", "CountryRegion", "country_region"]
    ),
    countryText = String(countryValue ?? "").trim(),
    stateValue = pickFirstValue(education, ["State", "state", "State / province"]),
    stateText = String(stateValue ?? "").trim();
  education.School = String(school ?? "").trim(),
    education.Degree = String(degree ?? "").trim(),
    education.Major = String(major ?? "").trim();
  let country = /^\d+$/.test(countryText) ? "" : countryText;
  if (!country && stateText) {
    let inferredCountry = inferCountryFromState(stateText);
    inferredCountry && (country = inferredCountry)
  }
  education["Country / Region"] = country ? resolveCountryLabel(country) : ""
}
function normalizeWorkExperienceRecord(workExperience) {
  let company = pickFirstValue(
      workExperience,
      ["Company", "company", "companyName", "Employer", "Employer name"]
    ),
    position = pickFirstValue(workExperience, ["Position", "position", "title", "Title", "Job title"]);
  workExperience.Company = String(company ?? "").trim(),
    workExperience.Position = String(position ?? "").trim(),
    workExperience["Employer name"] = workExperience.Company,
    workExperience["Job title"] = workExperience.Position;
  let startDate = pickFirstValue(workExperience, ["Start", "start", "startDate"]),
    parsedStart = parseYearMonth(String(startDate ?? "").trim()),
    startMonth = pickFirstValue(
      workExperience,
      ["Start Date - Month", "Start Month", "StartDateMonth", "Month", "month", "startMonth"]
    ),
    startYear = pickFirstValue(
      workExperience,
      ["Start Date - Year", "Start Year", "StartDateYear", "Year", "year", "startYear"]
    );
  parsedStart
    ? (workExperience["Start Month"] = parsedStart.month,
      workExperience["Start Year"] = parsedStart.year)
    : (workExperience["Start Month"] = normalizeMonthName(startMonth),
      workExperience["Start Year"] = String(workExperience["Start Year"] ?? startYear ?? "").trim());
  let isCurrentValue = workExperience.isCurrent ?? workExperience.is_current,
    hasIsCurrent = null != isCurrentValue && "" !== String(isCurrentValue).trim(),
    isCurrentFlag = true === isCurrentValue
      || "yes" === String(isCurrentValue ?? "").toLowerCase()
      || "true" === String(isCurrentValue ?? "").toLowerCase(),
    currentJobValue = pickFirstValue(workExperience, ["This is your current job", "currentJob", "current_job"]),
    isCurrentJobTrue = true === currentJobValue
      || "yes" === String(currentJobValue ?? "").toLowerCase()
      || "true" === String(currentJobValue ?? "").toLowerCase(),
    isCurrentJobFalse = "0" === String(currentJobValue ?? "") || "false" === String(currentJobValue ?? "").toLowerCase(),
    isCurrentJob = hasIsCurrent ? isCurrentFlag : !isCurrentJobFalse && isCurrentJobTrue;
  if (workExperience["This is your current job"] = isCurrentJob,
    workExperience.isCurrent = isCurrentJob,
    workExperience.is_current = isCurrentJob,
    workExperience.currentJob = isCurrentJob,
    workExperience.current_job = isCurrentJob,
    isCurrentJob)
    workExperience["End Month"] = "", workExperience["End Year"] = "";
  else {
    let endDate = pickFirstValue(workExperience, ["End", "end", "endDate"]),
      parsedEnd = parseYearMonth(String(endDate ?? "").trim()),
      endMonth = pickFirstValue(workExperience, ["End Date - Month", "End Month", "EndDateMonth", "endMonth"]),
      endYear = pickFirstValue(workExperience, ["End Date - Year", "End Year", "EndDateYear", "endYear"]);
    parsedEnd
      ? (workExperience["End Month"] = parsedEnd.month,
        workExperience["End Year"] = parsedEnd.year)
      : (workExperience["End Month"] = normalizeMonthName(endMonth),
        workExperience["End Year"] = String(endYear ?? "").trim())
  }
  let countryValue = pickFirstValue(
      workExperience,
      ["Country / Region", "Country", "country", "CountryRegion", "country_region"]
    ),
    city = pickFirstValue(workExperience, ["City", "city"]),
    stateValue = pickFirstValue(workExperience, ["State", "state", "State / province"]),
    countryText = String(countryValue ?? "").trim(),
    stateText = String(stateValue ?? "").trim(),
    country = /^\d+$/.test(countryText) ? "" : countryText;
  if (!country && stateText) {
    let inferredCountry = inferCountryFromState(stateText);
    inferredCountry && (country = inferredCountry)
  }
  workExperience["Country / Region"] = country ? resolveCountryLabel(country) : "",
    workExperience.City = String(city ?? "").trim(),
    workExperience.State = stateText,
    workExperience["State / province"] = stateText
}
function normalizeEducationAndWorkRecords(answer) {
  Array.isArray(answer.education)
    && answer.education.forEach(education => {
      education && "object" == typeof education && normalizeEducationRecord(education)
    }),
    Array.isArray(answer.workExperience)
      && answer.workExperience.forEach(workExperience => {
        workExperience && "object" == typeof workExperience && normalizeWorkExperienceRecord(workExperience)
      })
}
function isSameAsPersonName(value, firstName, lastName) {
  if (!value || !value.trim()) return false;
  let trimmedValue = value.trim(),
    fullName = [firstName, lastName].filter(Boolean).join(" "),
    reversedFullName = [lastName, firstName].filter(Boolean).join(" ");
  return trimmedValue === firstName || trimmedValue === lastName || trimmedValue === fullName || trimmedValue === reversedFullName
}
function pickSchoolName(education, firstName, lastName) {
  let schoolKeys = [
    "School", "school", "schoolName", "School Name", "Institution", "Institution Name", "University",
    "College"
  ];
  for (let key of schoolKeys) {
    let rawValue = education?.[key];
    if (null == rawValue) continue;
    let firstValue = Array.isArray(rawValue) ? rawValue[0] : rawValue,
      schoolName = String(firstValue ?? "").trim();
    if (schoolName && !isSameAsPersonName(schoolName, firstName, lastName)) return schoolName
  }
  return ""
}
function pickEmployerName(workExperience, firstName, lastName) {
  let employerKeys = ["Company", "company", "Employer", "Employer name", "companyName"];
  for (let key of employerKeys) {
    let rawValue = workExperience?.[key];
    if (null == rawValue) continue;
    let firstValue = Array.isArray(rawValue) ? rawValue[0] : rawValue,
      employerName = String(firstValue ?? "").trim();
    if (employerName && !isSameAsPersonName(employerName, firstName, lastName)) return employerName
  }
  return ""
}
let DEGREE_STATUS_OPTIONS = ["Graduated", "Incomplete", "Now attending"],
  DEGREE_KEYWORDS = [
    "bachelor", "master", "phd", "doctorate", "associate", "b.s.", "m.s.", "b.a.", "m.a.",
    "bachelor's", "master's", "ph.d.", "mba", "bs", "ms", "ba", "ma"
  ];
function toTrimmedString(value) {
  return null == value ? "" : Array.isArray(value) ? String(value[0] ?? "").trim() : String(value).trim()
}
function looksLikeDegree(text) {
  if (!text || !text.trim()) return false;
  let normalizedText = text.trim().toLowerCase();
  return DEGREE_KEYWORDS.some(keyword => normalizedText === keyword || normalizedText.startsWith(keyword + " ") || normalizedText.includes(" " + keyword))
}
function normalizeDegreeStatus(regular, answer) {
  let degreeStatus = toTrimmedString(regular["Degree Status"]),
    isValidDegreeStatus = DEGREE_STATUS_OPTIONS.some(option => option.toLowerCase() === degreeStatus.toLowerCase());
  if (!isValidDegreeStatus) {
    if (Array.isArray(answer.education) && answer.education.length > 0) {
      let firstEducation = answer.education[0],
        educationStatus = toTrimmedString(firstEducation?.DegreeStatus
          ?? firstEducation?.["Degree Status"]
          ?? firstEducation?.status
          ?? firstEducation?.Status);
      if (DEGREE_STATUS_OPTIONS.some(option => option.toLowerCase() === educationStatus.toLowerCase())) {
        regular["Degree Status"] = educationStatus;
        return
      }
    }
    if (degreeStatus && looksLikeDegree(degreeStatus)) {
      let degree = toTrimmedString(regular.Degree);
      degree || (regular.Degree = degreeStatus.trim()),
        regular["Degree Status"] = "";
      return
    }
    regular["Degree Status"] = ""
  }
}
function normalizeRegularAnswers(answer, autofillCountry) {
  let regular = answer?.regular;
  if (!regular || "object" != typeof regular) return;
  let firstName = String(toTrimmedString(regular["First name"])).trim(),
    lastName = String(toTrimmedString(regular["Last name"])).trim(),
    middleNameValue = pickFirstValue(regular, [
      "Middle name", "Middle Name", "Middle", "Middle initial", "middleName", "middle_name",
      "middleInitial", "middle_initial"
    ]),
    middleName = String(middleNameValue ?? "").trim();
  regular["Middle name"] = middleName && isSameAsPersonName(middleName, firstName, lastName) ? "" : middleName;
  let suffix = pickFirstValue(regular, ["Suffix", "suffix", "Name suffix", "nameSuffix", "name_suffix"]);
  regular.Suffix = String(suffix ?? "").trim();
  let addressValue = pickFirstValue(
      regular,
      ["Address", "address", "street", "streetAddress", "street_address", "Address Line 1", "addressLine1"]
    ),
    zipValue = pickFirstValue(
      regular,
      ["Zip/postal code", "Zip", "zip", "postalCode", "postal_code", "Zip code"]
    ),
    zipCode = String(zipValue ?? "").trim();
  regular["Zip/postal code"] = zipCode;
  let address = String(addressValue ?? "").trim();
  address && zipCode && address === zipCode && (address = ""),
    address && isPostalCodeLike(address) && (address = ""),
    regular.Address = address;
  let countryText = String(autofillCountry ?? "").trim(),
    countryLabel = countryText ? resolveCountryLabel(countryText) : "";
  for (let key of (regular["Country / Region"] = countryLabel,
    Object.keys(regular)))
    isCountryRegionKey(key) && (regular[key] = countryLabel);
  let city = pickFirstValue(regular, ["City", "city"]);
  regular.City = String(city ?? "").trim();
  let stateValue = pickFirstValue(
      regular,
      ["State / province", "State", "state", "stateProvince", "state_province"]
    ),
    state = String(stateValue ?? "").trim();
  if (!state && ("United States" === regular["Country / Region"] || "Canada" === regular["Country / Region"])) {
    let preferredLocations = String(pickFirstValue(regular, [
            "Which locations(s) do you prefer working out of?",
            "Which location(s) do you prefer working out of?", "locations", "Locations", "preferred_locations",
            "preferredLocations"
          ])
          ?? "")
        .trim(),
      stateFromLocation = extractStateFromLocation(preferredLocations);
    stateFromLocation && (state = stateFromLocation)
  }
  if (regular["State / province"] = state,
    regular.State = state,
    Array.isArray(answer.education) && answer.education.length > 0) {
    let firstEducation = answer.education[0],
      schoolName = pickSchoolName(firstEducation, firstName, lastName);
    schoolName && (regular["School name"] = schoolName),
      firstEducation?.Degree && (regular.Degree = firstEducation.Degree),
      firstEducation?.Major && (regular["Major / area of study"] = firstEducation.Major)
  }
  if (Array.isArray(answer.workExperience) && answer.workExperience.length > 0) {
    let firstWorkExperience = answer.workExperience[0],
      employerName = pickEmployerName(firstWorkExperience, firstName, lastName);
    employerName && (regular["Employer name"] = employerName),
      firstWorkExperience?.Position && (regular["Job title"] = firstWorkExperience.Position)
  }
  normalizeDegreeStatus(regular, answer);
  let alphabetExperienceValue = pickFirstValue(regular, [
      "Have you worked at Alphabet before?", "Alphabet experience", "alphabetExperience",
      "alphabet_experience", "workedAtAlphabet"
    ]),
    alphabetExperienceText = String(alphabetExperienceValue ?? "").trim().toLowerCase(),
    alphabetExperience = "yes" === alphabetExperienceText
      || "true" === alphabetExperienceText
      || "1" === alphabetExperienceText
      || "y" === alphabetExperienceText
      ? "yes"
      : "no";
  if (regular["Have you worked at Alphabet before?"] = alphabetExperience,
    !toTrimmedString(regular.Month) && Array.isArray(answer.education) && answer.education.length > 0) {
    let educationRecord = answer.education[0],
      educationMonth = pickFirstValue(educationRecord, ["Month", "month", "Start Date - Month", "StartDateMonth"]);
    educationMonth && (regular.Month = educationMonth)
  }
  let currentSchoolName = toTrimmedString(regular["School name"]);
  currentSchoolName && isSameAsPersonName(currentSchoolName, firstName, lastName) && (regular["School name"] = "");
  let currentEmployerName = toTrimmedString(regular["Employer name"]);
  currentEmployerName && isSameAsPersonName(currentEmployerName, firstName, lastName) && (regular["Employer name"] = "");
  let workExperiences = [];
  Array.isArray(answer.workExperience)
    && answer.workExperience.length > 0
    && (workExperiences = answer.workExperience.filter(entry => entry && "object" == typeof entry)
      .map(entry => {
        let workExperience = { ...entry },
          resolvedEmployerName = pickEmployerName(workExperience, firstName, lastName);
        return resolvedEmployerName && (workExperience["Employer name"] = resolvedEmployerName),
          workExperience
      })),
    regular["Work experience"] = workExperiences,
    regular["Applying for your first job?"] = (workExperiences.length, "no");
  for (let i = 1; i <= workExperiences.length; i++) {
    let experience = workExperiences[i - 1];
    experience
      && (regular[`Work experience ${i} - Employer name`] = toTrimmedString(experience["Employer name"]) ?? "",
        regular[`Work experience ${i} - Job title`] = toTrimmedString(experience["Job title"]) ?? "")
  }
  let skillsLabel = _skillsOperation.GOOGLE_SKILLS_LABEL,
    skills = Array.isArray(answer.skills) ? cleanStringItems(answer.skills) : [];
  if (skills.length > 0) regular[skillsLabel] = skills;
  else {
    let existingSkills = regular[skillsLabel];
    Array.isArray(existingSkills)
      ? regular[skillsLabel] = cleanStringItems(existingSkills)
      : "string" == typeof existingSkills && existingSkills.trim() && (regular[skillsLabel] = existingSkills.trim())
  }
  let preferredWorkLocationLabels = [
      "Which locations(s) do you prefer working out of?",
      "Which location(s) do you prefer working out of?"
    ],
    locationsValue = pickFirstValue(
      regular,
      ["locations", "Locations", "preferred_locations", "preferredLocations", ...preferredWorkLocationLabels]
    );
  if (null != locationsValue && "" !== locationsValue) {
    let locationsText = Array.isArray(locationsValue)
      ? locationsValue.map(location => String(location ?? "").trim()).filter(Boolean).join(", ")
      : String(locationsValue).trim();
    if (locationsText) for (let locationLabel of preferredWorkLocationLabels) regular[locationLabel] = locationsText
  }
  let preferredLocation = pickFirstValue(
    regular,
    ["Preferred Location", "preferredLocation", "Preferred location", "preferred_location"]
  );
  preferredLocation && (regular["Preferred Location"] = String(preferredLocation).trim());
  let additionalLocationKeys = ["Additional location(s)", "additionalLocations", "Additional locations", "additional_locations"],
    additionalLocations = regular["Additional location(s)"];
  if (null == additionalLocations || "" === additionalLocations) {
    for (let locationKey of additionalLocationKeys) {
      let candidate = regular?.[locationKey];
      if (null != candidate) {
        if (Array.isArray(candidate) && candidate.length > 0) {
          additionalLocations = candidate;
          break
        }
        if ("string" == typeof candidate && "" !== candidate.trim()) {
          additionalLocations = candidate.trim();
          break
        }
      }
    }
    null != additionalLocations && "" !== additionalLocations && (regular["Additional location(s)"] = additionalLocations)
  }
  let gender = pickFirstValue(regular, ["Gender", "gender", "genderIdentity"]);
  gender && (regular.Gender = String(gender).trim());
  let veteranStatus = pickFirstValue(regular, ["Veteran status", "veteranStatus", "veteran_status"]);
  veteranStatus && (regular["Veteran status"] = String(veteranStatus).trim());
  let disability = pickFirstValue(regular, ["Disability", "disability", "disabilityStatus"]);
  disability && (regular.Disability = String(disability).trim());
  let raceEthnicGroup = regular["Race / ethnic group"];
  if (null == raceEthnicGroup || "" === raceEthnicGroup) {
    let raceValue = pickFirstValue(
      regular,
      ["Race / ethnic group", "raceEthnicGroup", "race_ethnic_group", "race"]
    );
    "" !== raceValue && (regular["Race / ethnic group"] = Array.isArray(raceValue) ? raceValue : String(raceValue).trim())
  }
  let privacyConsent = pickFirstValue(
    regular,
    ["Privacy policy consent", "privacyPolicyConsent", "consent", "privacy_consent"]
  );
  "" !== privacyConsent && (regular["Privacy policy consent"] = privacyConsent),
    (undefined === regular["Consent terms"]
        || null === regular["Consent terms"]
        || "" === String(regular["Consent terms"] ?? "").trim())
      && (regular["Consent terms"] = "true");
  let emails = [];
  if (Array.isArray(regular.Email) && regular.Email.length > 0)
    emails = regular.Email.map(email => String(email ?? "").trim()).filter(email => "" !== email);
  else {
    let primaryEmail = String(pickFirstValue(regular, ["Email address", "email", "primaryEmail", "primary_email"]) ?? "").trim(),
      additionalEmailValue = pickFirstValue(
        regular,
        ["Additional email", "additional_emails", "additionalEmails", "Additional emails"]
      ),
      additionalEmails = [];
    if (Array.isArray(additionalEmailValue) && additionalEmailValue.length > 0) additionalEmails = additionalEmailValue.map(email => String(email ?? "").trim()).filter(email => "" !== email);
    else if ("string" == typeof additionalEmailValue && additionalEmailValue.trim()) additionalEmails = [additionalEmailValue.trim()];
    else
      for (let i = 1; i <= 20; i++) {
        let additionalEmail = String(regular[`Additional email address ${i}`] ?? "").trim();
        "" !== additionalEmail && additionalEmails.push(additionalEmail)
      }
    let seenEmails = new Set,
      primaryEmailKey = primaryEmail.toLowerCase();
    for (let extraEmail of (primaryEmailKey && (emails.push(primaryEmail), seenEmails.add(primaryEmailKey)),
      additionalEmails)) {
      let extraEmailKey = extraEmail.toLowerCase();
      seenEmails.has(extraEmailKey) || (seenEmails.add(extraEmailKey), emails.push(extraEmail))
    }
  }
  let additionalEmailCount = Math.max(0, emails.length - 1),
    isAllowedEmailKey = key => {
      let match = key.match(/^Additional email address (\d+)$/);
      return !match || parseInt(match[1], 10) <= additionalEmailCount
    },
    regularWithEmails = {};
  Object.keys(regular).filter(isAllowedEmailKey).forEach(key => {
    regularWithEmails[key] = regular[key]
  }),
    regularWithEmails.Email = emails,
    regularWithEmails["Email address"] = emails[0] ?? "";
  for (let i = 1; i <= additionalEmailCount; i++)
    regularWithEmails[`Additional email address ${i}`] = emails[i];
  answer.regular = regularWithEmails;
  let phones = [];
  if (Array.isArray((regular = answer.regular).Phone) && regular.Phone.length > 0) {
    let seenPhones = new Set;
    for (let phone of regular.Phone) {
      let normalizedPhone = normalizePhoneNumber(phone) ?? ("string" == typeof phone ? phone.trim() : "");
      !normalizedPhone
        || seenPhones.has(normalizedPhone)
        || (seenPhones.add(normalizedPhone), phones.push(normalizedPhone))
    }
  } else {
    let primaryPhoneValue = pickFirstValue(regular, [
        "Phone number", "Primary phone", "Mobile phone number", "Phone", "phone number",
        "Primary phone number", "phone", "primary_phone", "mobile"
      ]),
      additionalPhoneValue = pickFirstValue(
        regular,
        ["Additional phone", "additional_phones", "additionalPhones", "Additional phones"]
      ),
      additionalPhones = [];
    if (Array.isArray(additionalPhoneValue) && additionalPhoneValue.length > 0) additionalPhones = additionalPhoneValue.map(phone => String(phone ?? "").trim()).filter(phone => "" !== phone);
    else if ("string" == typeof additionalPhoneValue && additionalPhoneValue.trim()) additionalPhones = [additionalPhoneValue.trim()];
    else
      for (let i = 1; i <= 20; i++) {
        let additionalPhone = String(regular[`Additional phone number ${i}`] ?? "").trim();
        "" !== additionalPhone && additionalPhones.push(additionalPhone)
      }
    let normalizedPrimaryPhone = normalizePhoneNumber(primaryPhoneValue);
    normalizedPrimaryPhone && phones.push(normalizedPrimaryPhone);
    let seenPhoneNumbers = new Set;
    for (let extraPhone of (normalizedPrimaryPhone && seenPhoneNumbers.add(normalizedPrimaryPhone),
      additionalPhones)) {
      let normalizedExtraPhone = normalizePhoneNumber(extraPhone);
      !normalizedExtraPhone
        || seenPhoneNumbers.has(normalizedExtraPhone)
        || (seenPhoneNumbers.add(normalizedExtraPhone),
          phones.push(normalizedExtraPhone))
    }
  }
  let primaryPhone = phones[0] ?? "",
    additionalPhoneCount = Math.max(0, phones.length - 1),
    isAllowedPhoneKey = key => {
      let match = key.match(/^Additional phone number (\d+)$/);
      return !match || parseInt(match[1], 10) <= additionalPhoneCount
    },
    regularWithPhones = {};
  Object.keys(regular).filter(isAllowedPhoneKey).forEach(key => {
    regularWithPhones[key] = regular[key]
  }),
    regularWithPhones.Phone = phones,
    regularWithPhones["Primary phone"] = primaryPhone,
    regularWithPhones["Phone number"] = primaryPhone;
  for (let i = 1; i <= additionalPhoneCount; i++)
    regularWithPhones[`Additional phone number ${i}`] = phones[i];
  answer.regular = regularWithPhones
}
let PHONE_COUNTRY_PREFIXES = [
  { prefix: "1", minTotal: 11 },
  { prefix: "86", minTotal: 13 },
  { prefix: "44", minTotal: 12 },
  { prefix: "372", minTotal: 10 },
  { prefix: "33", minTotal: 11 },
  { prefix: "49", minTotal: 12 },
  { prefix: "81", minTotal: 12 },
  { prefix: "91", minTotal: 12 },
  { prefix: "353", minTotal: 12 },
  { prefix: "358", minTotal: 12 },
  { prefix: "370", minTotal: 11 },
  { prefix: "371", minTotal: 11 },
  { prefix: "32", minTotal: 11 },
  { prefix: "31", minTotal: 11 },
  { prefix: "61", minTotal: 11 },
  { prefix: "82", minTotal: 12 },
  { prefix: "65", minTotal: 10 },
  { prefix: "852", minTotal: 11 },
  { prefix: "886", minTotal: 12 }
];
function normalizePhoneNumber(phone) {
  let phoneText;
  if (null == phone) return null;
  if (Array.isArray(phone) && phone.length > 0) phoneText = String(phone[0] ?? "").trim();
  else {
    if ("string" != typeof phone) return null;
    phoneText = phone.trim()
  }
  if (!phoneText) return null;
  let digits = phoneText.replace(/\D/g, "");
  if (!digits.length) return null;
  let hasPlusPrefix = phoneText.includes("+");
  if (hasPlusPrefix) {
    let sortedPrefixes = [...PHONE_COUNTRY_PREFIXES].sort((left, right) => right.prefix.length - left.prefix.length);
    for (let{ prefix: prefix, minTotal: minTotal }of sortedPrefixes)
      if (digits.length >= minTotal && digits.startsWith(prefix)) {
        let nationalNumber = digits.slice(prefix.length);
        if (nationalNumber.length >= 6 && nationalNumber.length <= 15) return nationalNumber
      }
  }
  return digits
}
let PHONE_FIELD_KEYS = ["Phone number", "Primary phone", "Mobile phone number", "Phone", "phone number", "Primary phone number"];
function formatAnswer(answer, options = {}) {
  if (!answer) return answer;
  try {
    let{ coverLetter: coverLetter, autofillCountry: autofillCountry } = options,
      answerWithCoverLetter = (0, _coverLetter.applyCoverLetterTextToAnswer)(
        answer,
        coverLetter,
        ["Cover letter", "Cover Letter"]
      ),
      coverLetterText = (0, _coverLetter.formatCoverLetterMarkdownAsText)(coverLetter?.markdown);
    (answer = answerWithCoverLetter).regular && "object" == typeof answer.regular || (answer.regular = {});
    let regular = { ...answer.regular };
    for (let key of (!coverLetterText || regular["Cover letter"] || regular["Cover Letter"] || (regular["Cover letter"] = coverLetterText),
      Object.keys(regular))) {
      let value = regular[key];
      null != value && "string" == typeof value && (regular[key] = value.trim())
    }
    for (let phoneKey of PHONE_FIELD_KEYS) {
      let phoneValue = regular[phoneKey],
        normalizedPhone = normalizePhoneNumber(phoneValue);
      if (null !== normalizedPhone) {
        regular[phoneKey] = normalizedPhone;
        break
      }
    }
    return normalizeEducationAndWorkRecords(answer),
      answer.regular = regular,
      normalizeRegularAnswers(answer, autofillCountry),
      answer
  } catch (error) {
    return answer
  }
}
