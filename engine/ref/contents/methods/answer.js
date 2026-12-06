var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "removeSpecialCharacters", () => removeSpecialCharacters),
  parcelHelpers.export(exports, "isMatched", () => isMatched),
  parcelHelpers.export(exports, "NO_RESUME_FOUND_ERROR", () => NO_RESUME_FOUND_ERROR),
  parcelHelpers.export(exports, "fetchPdfAsBlob", () => fetchPdfAsBlob),
  parcelHelpers.export(exports, "fetchCoverLetterPdfAsBlob", () => fetchCoverLetterPdfAsBlob),
  parcelHelpers.export(exports, "getSiteToken", () => getSiteToken),
  parcelHelpers.export(exports, "getSiteTokenResult", () => getSiteTokenResult),
  parcelHelpers.export(exports, "HTTPError", () => HTTPError),
  parcelHelpers.export(exports, "ResumeMissingCodeError", () => ResumeMissingCodeError),
  parcelHelpers.export(exports, "requestAutofillResults", () => requestAutofillResults),
  parcelHelpers.export(exports, "getElementRules", () => getElementRules),
  parcelHelpers.export(exports, "initUserData", () => initUserData),
  parcelHelpers.export(exports, "findValueInRecord", () => findValueInRecord),
  parcelHelpers.export(
    exports,
    "createSectionResultReporter",
    () => createSectionResultReporter
  ),
  parcelHelpers.export(exports, "sectionProgressCallbacks", () => sectionProgressCallbacks),
  parcelHelpers.export(exports, "getRegularOperations", () => getRegularOperations),
  parcelHelpers.export(exports, "getEducationOperations", () => getEducationOperations),
  parcelHelpers.export(exports, "getEmploymentOperations", () => getEmploymentOperations),
  parcelHelpers.export(exports, "ensureArray", () => ensureArray),
  parcelHelpers.export(
    exports,
    "buildAutocompleteAnswerCandidates",
    () => buildAutocompleteAnswerCandidates
  ),
  parcelHelpers.export(
    exports,
    "createOperationHandlerFactory",
    () => createOperationHandlerFactory
  ),
  parcelHelpers.export(exports, "parseDateParts", () => parseDateParts);
var _dataurlToBlob = require("dataurl-to-blob"),
  _dataurlToBlobDefault = parcelHelpers.interopDefault(_dataurlToBlob),
  _lodashEs = require("lodash-es"),
  _messaging = require("@plasmohq/messaging"),
  _contents = require("~contents"),
  _cancellation = require("~contents/methods/cancellation"),
  _filler = require("~contents/shared/filler"),
  _falconAnswerTracking = require("~contents/sites/falcon-answer-tracking"),
  _autofillOptions = require("~core/autofill-options"),
  _enums = require("~core/enums"),
  _utils = require("~core/utils"),
  _http = require("~enums/http"),
  _currentJobId = require("~utils/current-job-id"),
  _fieldLabel = require("~utils/fieldLabel"),
  _skillList = require("~utils/skill-list"),
  _autofillStreamClient = require("./autofill-stream-client"),
  _autofillStreamConfig = require("./autofill-stream-config");
let REQUEST_OMITTED_RULE_KEYS = [
  "$input", "$label", "$fieldRow", "children", "$checkboxs", "$radioParent", "$radios",
  "__careerHub", "__eightfoldConditional", "__zohoClusterRoot", "__zohoSemanticType",
  "__recruiteePhoneField", "__recruiteePhoneCountries", "__recruiteePhoneState",
  "__ultiproDialogSection", "optionsMode"
];
function serializeRuleForRequest(rule) {
  let serializedRule = (0, _lodashEs.omit)(rule, ...REQUEST_OMITTED_RULE_KEYS);
  if (rule?.optionsMode === "searchable" && delete serializedRule.options,
    "string" != typeof serializedRule.label) return serializedRule;
  let displayRule = {
    ...serializedRule,
    type: isNumberInputRule(rule) ? "number" : serializedRule.type,
    label: (0, _fieldLabel.formatFieldLabelForDisplay)(serializedRule.label)
  };
  return (0, _autofillOptions.withCheckboxTitleOption)(displayRule)
}
function isNumberInputRule(rule) {
  let input = rule?.$input,
    inputType = "function" == typeof input?.getAttribute ? input.getAttribute("type") : input?.type;
  return "string" == typeof inputType && "number" === inputType.toLowerCase()
}
let SPECIAL_CHARACTERS_REGEX = /[^\p{L}\p{M}\p{N}\s]/gu;
function removeSpecialCharacters(text) {
  return text.normalize("NFC").replace(SPECIAL_CHARACTERS_REGEX, "")
}
function isMatched(sourceText, targetText) {
  if (!sourceText || !targetText || "string" != typeof sourceText || "string" != typeof targetText) return false;
  let normalizedSource = removeSpecialCharacters(sourceText)
      ?.replace(/\s*\*\s*/g, "")
      ?.replace(/\s+/g, " ")
      ?.toLowerCase()
      .trim(),
    normalizedTarget = removeSpecialCharacters(targetText)
      ?.replace(/\s*\*\s*/g, "")
      ?.replace(/\s+/g, " ")
      ?.toLowerCase()
      .trim();
  return !!normalizedSource && !!normalizedTarget && normalizedSource === normalizedTarget
}
function createFileDataTransfer(dataUrl, filename, mimeType) {
  let dataBlob = (0, _dataurlToBlobDefault.default)(dataUrl),
    fileBlob = new Blob([dataBlob]),
    dataTransfer = new DataTransfer;
  return dataTransfer.items.add(new File([fileBlob], filename, { type: mimeType, lastModified: Date.now() })),
    dataTransfer
}
let NO_RESUME_FOUND_ERROR = "No resume found";
async function fetchPdfAsBlob(resumeInfo) {
  let response;
  let extension = "";
  if (console.log("[ResumeUploadDebug] fetchPdfAsBlob:start", {
    resumeId: resumeInfo?.id,
    tailorId: resumeInfo?.tailorId,
    hasTailor: !!resumeInfo?.tailor,
    hasTailorResume: !!resumeInfo?.tailorResume,
    diagnoseId: resumeInfo?.diagnoseId,
    template: resumeInfo?.template,
    resumeName: resumeInfo?.resumeName,
    useOriginalResume: resumeInfo?.useOriginalResume,
    agentOriginalResume: _contents.agentOriginalResume,
    agentResumeId: _contents.agentResumeId,
    agentTailorId: _contents.agentTailorId
  }),
    resumeInfo.useOriginalResume || _contents.agentOriginalResume && !_contents.agentTailorId && !resumeInfo.tailor) {
    let resumeId = resumeInfo.id || _contents.agentResumeId;
    console.log("[ResumeUploadDebug] fetchPdfAsBlob:branch-original", { resumeId: resumeId }),
      response = await (0, _messaging.sendToBackground)({ name: "getResumeBlob", body: { resumeId: resumeId } }),
      extension = response?.extension
  } else
    resumeInfo.tailor
      ? (console.log("[ResumeUploadDebug] fetchPdfAsBlob:branch-tailor", {
        tailorId: resumeInfo.tailorId,
        hasTailorResume: !!resumeInfo.tailorResume,
        template: resumeInfo.template
      }),
        response = await (0, _messaging.sendToBackground)({
          name: "getTailorResumeBlob",
          body: { tailorResume: resumeInfo.tailorResume, template: resumeInfo.template }
        }),
        extension = "pdf")
      : resumeInfo.diagnoseId
        ? (console.log("[ResumeUploadDebug] fetchPdfAsBlob:branch-base", {
          diagnoseId: resumeInfo.diagnoseId,
          resumeId: resumeInfo.id,
          template: resumeInfo.template
        }),
          response = await (0, _messaging.sendToBackground)({
            name: "getBaseResumeBlob",
            body: { resumeId: resumeInfo.id, template: resumeInfo.template }
          }),
          extension = "pdf")
        : resumeInfo.id
          && (console.log(
            "[ResumeUploadDebug] fetchPdfAsBlob:branch-id-fallback",
            { resumeId: resumeInfo.id }
          ),
            response = await (0, _messaging.sendToBackground)({ name: "getResumeBlob", body: { resumeId: resumeInfo.id } }),
            extension = response?.extension);
  if (!response)
    throw console.error("[ResumeUploadDebug] fetchPdfAsBlob:no-response", {
      resumeId: resumeInfo?.id,
      diagnoseId: resumeInfo?.diagnoseId,
      hasTailor: !!resumeInfo?.tailor,
      useOriginalResume: resumeInfo?.useOriginalResume
    }),
      Error(NO_RESUME_FOUND_ERROR);
  let base64URL = "string" == typeof response.base64URL ? response.base64URL : "",
    base64Data = base64URL.split(",")[1] || "";
  if (!base64Data)
    throw console.error("[ResumeUploadDebug] fetchPdfAsBlob:empty-blob", {
      resumeId: resumeInfo?.id,
      diagnoseId: resumeInfo?.diagnoseId,
      hasTailor: !!resumeInfo?.tailor,
      useOriginalResume: resumeInfo?.useOriginalResume,
      base64URLLength: base64URL.length
    }),
      Error(NO_RESUME_FOUND_ERROR);
  extension || (extension = "pdf");
  let baseFilename = resumeInfo.resumeName?.replace(/\.[^/.]+$/, "") || "resume";
  return console.log("[ResumeUploadDebug] fetchPdfAsBlob:success", {
    extension: extension,
    filename: `${baseFilename}.${extension}`,
    hasBase64URL: !!response.base64URL,
    base64Length: base64URL.length
  }),
    createFileDataTransfer(
      base64URL,
      `${baseFilename}.${extension}`,
      _enums.MIME_TYPE[extension] || _enums.MIME_TYPE.pdf
    )
}
async function fetchCoverLetterPdfAsBlob(coverLetterInfo) {
  let response;
  coverLetterInfo.coverLetterId
    && (response = await (0, _messaging.sendToBackground)({
      name: "getCoverLetterBlob",
      body: {
        coverLetterId: coverLetterInfo.coverLetterId,
        markdown: coverLetterInfo.markdown,
        useLegacyDownload: coverLetterInfo.useLegacyDownload
      }
    }));
  let base64URL = "string" == typeof response?.base64URL ? response.base64URL : "";
  if (!base64URL.split(",")[1]) throw Error("No cover letter found");
  let coverLetterName = coverLetterInfo.coverLetterName?.trim() || "cover-letter";
  return createFileDataTransfer(
    base64URL,
    /\.pdf$/i.test(coverLetterName) ? coverLetterName : `${coverLetterName}.pdf`,
    _enums.MIME_TYPE.pdf
  )
}
async function getSiteToken(url) {
  let siteToken = await (0, _messaging.sendToBackground)({
    name: "getSiteToken",
    body: { url: url ?? (0, _utils.removeEndStrings)(window.location.href) }
  });
  return siteToken
}
async function getSiteTokenResult(url) {
  return (0, _messaging.sendToBackground)({ name: "getSiteToken", body: { url: url, includeStatus: true } })
}
class HTTPError extends Error {
  constructor(message = "", errorCode, errorMsg) {
    super(message),
      this.errorCode = errorCode,
      this.errorMsg = errorMsg,
      this.name = "HTTPError"
  }
}
class ResumeMissingCodeError extends Error {
  constructor(message = "") {
    super(message), this.name = "ResumeMissingCodeError"
  }
}
async function requestAutofillResults(params, options = {}) {
  let response;
  let signal = options.signal ?? (0, _cancellation.getCurrentCancelSignal)();
  if (signal?.aborted) throw new _cancellation.CancelledError;
  let requestViaBackground = () => {
    if (signal?.aborted) throw new _cancellation.CancelledError;
    return (0, _messaging.sendToBackground)({
      name: "getGptResults",
      body: { params: params, ...options.sceneToken ? { sceneToken: options.sceneToken } : {} }
    })
  };
  try {
    let isStreamEnabled = false;
    if ("function" == typeof globalThis.chrome?.runtime?.connect
      && (isStreamEnabled = await (0, _autofillStreamConfig.readAutofillStreamEnabled)(
        () => (0, _messaging.sendToBackground)({ name: "getAutofillConfig" }),
        signal
      )),
      signal?.aborted)
      throw new _cancellation.CancelledError;
    response = isStreamEnabled
      ? await (0, _autofillStreamClient.requestStreamedGptResults)(params, { ...options, signal: signal })
      : await requestViaBackground()
  } catch (error) {
    if (!(error instanceof _autofillStreamClient.AutofillStreamRequestError)) throw error;
    if (404 === error.status || 405 === error.status) response = await requestViaBackground();
    else if (40008 === error.errorCode) throw new ResumeMissingCodeError(_http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY);
    else
      throw new HTTPError(
        String(error.status && 200 !== error.status ? error.status : 500),
        error.errorCode,
        error.errorMsg
      )
  }
  if (signal?.aborted) throw new _cancellation.CancelledError;
  return response
}
async function getElementRules(rules, source, token, fromAgent, resumeId, tailorId, url, options = {}) {
  let{ context: context, ...requestOptions } = options,
    signal = requestOptions.signal ?? (0, _cancellation.getCurrentCancelSignal)();
  if (signal?.aborted) throw new _cancellation.CancelledError;
  let falconAnswerRequest = (0, _falconAnswerTracking.beginFalconResponseAnswerRequest)(),
    jobId = (0, _currentJobId.resolveCurrentJobId)(),
    params = {
      elements: rules.map(serializeRuleForRequest),
      token: token,
      url: url ?? (0, _utils.removeEndStrings)(window.location.href),
      parser: "internal",
      source: source,
      fromAgent: !!(fromAgent || _contents.agentTailorId || _contents.agentResumeId),
      ...jobId && { jobId: jobId },
      ...context && { context: context },
      ...resumeId && { resumeId: resumeId },
      ...tailorId && { tailorId: tailorId }
    },
    response = await requestAutofillResults(params, { ...requestOptions, signal: signal });
  if (response?.data?.data === _http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY)
    throw new ResumeMissingCodeError(_http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY);
  if (response?.data?.HTTP_STATUS) throw new HTTPError(response?.data?.HTTP_STATUS);
  if ("icims" === source) {
    let describeEducationKeys = profileData => ["Education", "education", "EDUCATION"].map(key => ({
      key: key,
      kind: Array.isArray(profileData?.[key]) ? "array" : typeof profileData?.[key],
      rows: Array.isArray(profileData?.[key]) ? profileData[key].length : null
    }));
    console.info(`[IcimsEducationBoundary] ${JSON.stringify({
      stream: !!response?.streamCompletion,
      hasResumeId: !!params.resumeId,
      hasTailorId: !!params.tailorId,
      fromAgent: params.fromAgent,
      requested: params.elements.filter(element => "education" === element.type)
        .map(element => ({
          type: element.type,
          label: element.label,
          fields: Array.isArray(element.options)
            ? element.options.map(option => ({
              type: option?.type,
              label: option?.label,
              optionCount: Array.isArray(option?.options) ? option.options.length : null
            }))
            : null
        })),
      snake: describeEducationKeys(response?.data?.profile_data),
      camel: describeEducationKeys(response?.data?.profileData)
    })}`)
  }
  let userData = initUserData(response, falconAnswerRequest);
  if ("icims" === source) {
    let diagnosticLabels = [
        ...new Set([
          "Phone Type",
          "Legal First Name",
          "Last Name",
          "Address",
          "Zip/Postal Code",
          "State/Province",
          ...params.elements.filter(element => /^(?:please select the university\b|Employer \d+ - (?:Start|End) Date$|Initials(?: \d+)?$|Date$)/i.test(element.label ?? ""))
            .map(element => element.label)
        ])
      ],
      fillDataList = Array.isArray(response?.data?.fill_data_list) ? response.data.fill_data_list : [],
      hasAnswer = value => Array.isArray(value) ? value.some(hasAnswer) : null != value && "" !== String(value).trim();
    console.info(`[IcimsAnswerDiagnostics] ${JSON.stringify({
      requestedCount: params.elements.length,
      responseFieldCount: fillDataList.length,
      responseKeys: Object.keys(response?.data ?? {})
        .filter(key => ["fill_data_list", "profile_data", "profileData"].includes(key)),
      fields: diagnosticLabels.map(label => ({
        label: label,
        requested: params.elements.some(element => element.label === label),
        requestOptionsCount: params.elements.find(element => element.label === label)?.options?.length ?? null,
        rawValueKinds: fillDataList.filter(fillData => fillData?.name === label)
          .map(fillData => Array.isArray(fillData.value) ? "array" : null === fillData.value ? "null" : typeof fillData.value),
        returned: fillDataList.filter(fillData => fillData?.name === label).length,
        rawHasAnswer: fillDataList.some(fillData => fillData?.name === label && hasAnswer(fillData.value)),
        parsedHasAnswer: hasAnswer(userData.regular?.[label]),
        .../^Initials(?: \d+)?$/i.test(label)
          ? {
            requestType: params.elements.find(element => element.label === label)?.type,
            requestHasDescription: !!params.elements.find(element => element.label === label)?.description,
            rawStringLengths: fillDataList.filter(fillData => fillData?.name === label)
              .map(fillData => "string" == typeof fillData.value ? fillData.value.length : null),
            parsedStringLength: "string" == typeof userData.regular?.[label] ? userData.regular[label].length : null,
            parsedEqualsRaw: fillDataList.filter(fillData => fillData?.name === label)
              .map(fillData => (0, _lodashEs.isEqual)(fillData.value, userData.regular?.[label]))
          }
          : {}
      }))
    })}`)
  }
  return userData
}
function findArrayByKeys(record, keys) {
  for (let key of keys) {
    let value = record?.[key];
    if (Array.isArray(value)) return value
  }
  return []
}
function initUserData(response, falconAnswerRequest) {
  let snakeProfileData = response.data?.profile_data,
    camelProfileData = response.data?.profileData,
    isPlainObject = value => value && "object" == typeof value && !Array.isArray(value),
    profileData = isPlainObject(snakeProfileData) || isPlainObject(camelProfileData)
      ? {
        ...isPlainObject(snakeProfileData) ? snakeProfileData : {},
        ...isPlainObject(camelProfileData) ? camelProfileData : {}
      }
      : snakeProfileData ?? camelProfileData ?? {},
    userData = {
      profileData: profileData,
      profile_data: profileData,
      skills: (0, _skillList.extractSkillList)(profileData),
      education: findArrayByKeys(profileData, ["Education", "education", "EDUCATION"]),
      workExperience: findArrayByKeys(profileData, [
        "Employment", "employment", "EMPLOYMENT", "workExperience", "work_experience", "Work Experience",
        "experience", "Experience"
      ]),
      state: profileData?.state,
      country: profileData?.country ?? null,
      regular: null
    };
  if (Array.isArray(response.data?.fill_data_list)) {
    userData.fillDataList = response.data.fill_data_list;
    let valuesByName = new Map, conflictingNames = new Set;
    response.data?.fill_data_list.forEach(fillData => {
      if (fillData?.name) {
        let name = String(fillData.name);
        if (valuesByName.has(name) && !_lodashEs.isEqual(valuesByName.get(name), fillData.value)) {
          conflictingNames.add(name),
            userData.regular && (userData.regular[name] = null);
          return
        }
        valuesByName.set(name, fillData.value),
          conflictingNames.has(name) || (userData.regular = { ...userData.regular, [name]: fillData.value })
      }
    })
  }
  return response.streamCompletion && (userData.streamCompletion = response.streamCompletion),
    (0, _falconAnswerTracking.markFalconResponseAnswer)(userData, falconAnswerRequest)
}
function extractLabelSymbols(label) {
  return (label.normalize("NFKC").match(/[+#$\u20ac\u00a3\u00a5%]/g) || []).join("")
}
function isScalarAnswer(value) {
  return "string" == typeof value || "boolean" == typeof value || "number" == typeof value && Number.isFinite(value)
}
function findValueInRecord(label, record) {
  let value;
  if ("string" != typeof label || !label.trim() || !record || "object" != typeof record || Array.isArray(record))
    throw new _filler.ValueError(`No matching field for label: ${label}`);
  if (Object.prototype.hasOwnProperty.call(record, label)) value = record[label];
  else {
    let labelSymbols = extractLabelSymbols(label),
      matchedKeys = Object.keys(record).filter(key => isMatched(label, key) && extractLabelSymbols(key) === labelSymbols);
    if (matchedKeys.length > 1) throw new _filler.ValueError(`Ambiguous matching fields for label: ${label}`);
    1 === matchedKeys.length && (value = record[matchedKeys[0]])
  }
  if (null == value || "" === value) throw new _filler.ValueError(`No matching field for label: ${label}`);
  if (Array.isArray(value)) {
    if (0 === value.length) throw new _filler.ValueError(`No matching field for label: ${label}`);
    let isAllEmpty = value.every(item => "string" == typeof item && "" === item.trim());
    if (isAllEmpty)
      throw new _filler.ValueError(`No matching field for label: ${label} (array contains only empty values)`);
    if (!value.every(isScalarAnswer)) throw new _filler.ValueError(`Invalid answer array for label: ${label}`);
    let trimmedValues = value.map(item => String(item).trim()).filter(item => "" !== item);
    if (0 === trimmedValues.length) throw new _filler.ValueError(`No valid string values found for label: ${label}`);
    return trimmedValues
  }
  if (!isScalarAnswer(value)) throw new _filler.ValueError(`No valid scalar value for label: ${label}`);
  let trimmedValue = String(value).trim();
  if ("" === trimmedValue) throw new _filler.ValueError(`Field for label '${label}' resulted in an empty string`);
  return trimmedValue
}
let EDUCATION_TITLE_KEYS = [
    "School", "School Name", "School or University", "University", "Institution", "Institution Name",
    "Organization", "organization", "school", "rawSchool"
  ],
  EDUCATION_SUBTITLE_KEYS = ["Degree", "Field of Study", "Discipline", "Major", "Study", "degree", "major"],
  EMPLOYMENT_TITLE_KEYS = [
    "Company", "Company Name", "Employer Name", "Employer", "Organization", "organization", "company",
    "employerName"
  ],
  EMPLOYMENT_SUBTITLE_KEYS = ["Job Title", "Title", "Position", "Role", "jobTitle", "title"];
function formatDisplayValue(value) {
  let text;
  if (null == value) return;
  if (Array.isArray(value)) text = value.map(item => String(item).trim()).filter(Boolean).join(", ");
  else if ("object" == typeof value) try {
    text = JSON.stringify(value)
  } catch {
    return
  }
  else text = String(value);
  let normalizedText = text.replace(/\s+/g, " ").trim();
  if (normalizedText) return normalizedText.length > 80 ? `${normalizedText.slice(0, 77).trimEnd()}...` : normalizedText
}
function findDisplayValueByKeys(record, candidateKeys) {
  for (let candidateKey of candidateKeys)
    for (let recordKey of Object.keys(record))
      if (isMatched(candidateKey, recordKey)) {
        let displayValue = formatDisplayValue(record[recordKey]);
        if (displayValue) return displayValue
      }
}
function getFieldDisplayValue(label, record) {
  try {
    return formatDisplayValue(findValueInRecord(label, record))
  } catch {
    return
  }
}
function getSectionRowTitle(sectionType, record) {
  return findDisplayValueByKeys(
    record,
    "education" === sectionType ? EDUCATION_TITLE_KEYS : EMPLOYMENT_TITLE_KEYS
  )
}
function getSectionRowSubtitle(sectionType, record) {
  return findDisplayValueByKeys(
    record,
    "education" === sectionType ? EDUCATION_SUBTITLE_KEYS : EMPLOYMENT_SUBTITLE_KEYS
  )
}
function computeRowStatus(fields) {
  return fields.some(field => "skipped" === field.status)
    ? "skipped"
    : fields.some(field => "missed" === field.status)
      ? "missed"
      : fields.length > 0 && fields.every(field => "filled" === field.status) ? "filled" : "pending"
}
function createSectionResultReporter(sectionType, callbacks) {
  let rowsByIndex = new Map,
    sectionLabel = "education" === sectionType ? "Education" : "Employment",
    updateRow = (row, record) => {
      let title = getSectionRowTitle(sectionType, record),
        subtitle = getSectionRowSubtitle(sectionType, record);
      title ? row.title = title : delete row.title,
        subtitle ? row.subtitle = subtitle : delete row.subtitle
    },
    ensureRow = (index, record) => {
      let existingRow = rowsByIndex.get(index);
      if (existingRow) return updateRow(existingRow, record), existingRow;
      let newRow = {
        index: index,
        ...getSectionRowTitle(sectionType, record) ? { title: getSectionRowTitle(sectionType, record) } : {},
        ...getSectionRowSubtitle(sectionType, record) ? { subtitle: getSectionRowSubtitle(sectionType, record) } : {},
        status: "pending",
        fields: []
      };
      return rowsByIndex.set(index, newRow), newRow
    };
  return {
    setLabel: label => {
      sectionLabel = label
    },
    ensureRow: ensureRow,
    updateRow: updateRow,
    updateField: (row, label, value, status, required) => {
      let fieldResult = {
          label: (0, _fieldLabel.formatFieldLabelForDisplay)(label),
          ...value ? { value: value } : {},
          status: status,
          ..."boolean" == typeof required ? { required: required } : {}
        },
        existingIndex = row.fields.findIndex(field => isMatched(field.label, label) && extractLabelSymbols(field.label) === extractLabelSymbols(label));
      row.fields = -1 === existingIndex
        ? [...row.fields, fieldResult]
        : row.fields.map((field, index) => index === existingIndex ? fieldResult : field),
        row.status = computeRowStatus(row.fields)
    },
    emit: () => {
      callbacks?.onSectionResultChanged?.({
        type: sectionType,
        label: _fieldLabel.formatFieldLabelForDisplay(sectionLabel),
        rows: [...rowsByIndex.values()].sort((rowA, rowB) => rowA.index - rowB.index)
          .map(row => ({ ...row, fields: row.fields.map(field => ({ ...field })) }))
      })
    }
  }
}
function getOperationFieldType(operation) {
  let fieldType = operation?.field_type;
  return "string" == typeof fieldType ? fieldType.trim().toLowerCase() : ""
}
function getChangedOperations(baseOperations, nextOperations) {
  if (!Array.isArray(nextOperations)) return [];
  let baseOperationList = Array.isArray(baseOperations) ? baseOperations : [];
  return nextOperations.filter((operation, index) => {
    let fieldType = getOperationFieldType(operation),
      baseOperation = fieldType
        ? baseOperationList.find(candidate => getOperationFieldType(candidate) === fieldType)
        : baseOperationList[index];
    return !(0, _lodashEs.isEqual)(operation, baseOperation)
  })
}
function mergeOperations(currentOperations, changedOperations) {
  let mergedOperations = Array.isArray(currentOperations) ? [...currentOperations] : [];
  for (let changedOperation of changedOperations) {
    let fieldType = getOperationFieldType(changedOperation),
      existingIndex = fieldType ? mergedOperations.findIndex(operation => getOperationFieldType(operation) === fieldType) : -1;
    existingIndex >= 0
      ? mergedOperations.splice(existingIndex, 1, changedOperation)
      : mergedOperations.some(operation => (0, _lodashEs.isEqual)(operation, changedOperation))
        || mergedOperations.push(changedOperation)
  }
  return mergedOperations
}
function mergeTransformedRecord(baseRecord, currentRecord, transformedRecord) {
  let mergedRecord = { ...currentRecord };
  for (let key of Object.keys(transformedRecord)) {
    if ("operation" === key) {
      let changedOperations = getChangedOperations(baseRecord.operation, transformedRecord.operation);
      changedOperations.length > 0
        && (mergedRecord.operation = mergeOperations(currentRecord.operation, changedOperations));
      continue
    }
    (0, _lodashEs.isEqual)(transformedRecord[key], baseRecord[key]) || (mergedRecord[key] = transformedRecord[key])
  }
  return mergedRecord
}
async function fillReadyTransformedFieldsFirst({
  rules: rules,
  records: records,
  operationConfig: operationConfig,
  transformRecordByRule: transformRecordByRule,
  sectionReporter: sectionReporter,
  shouldSkipField: shouldSkipField
}) {
  let pendingEntries = [], hasUpdatedCurrentField = false;
  for (let[recordIndex, rule]of rules.entries()) {
    if (rule.type !== _enums.FIELD_TYPE.EDUCATION) continue;
    let record = records[recordIndex];
    if (!record) continue;
    sectionReporter?.setLabel(rule.label),
      sectionReporter?.ensureRow(recordIndex, record),
      hasUpdatedCurrentField || ((0, _cancellation.updateCurrentField)(rule.label),
        hasUpdatedCurrentField = true);
    let childRules = rule.children || [];
    for (let childRule of childRules) {
      let baseRecord = records[recordIndex] ?? record;
      pendingEntries.push({
        recordIndex: recordIndex,
        baseRecord: baseRecord,
        childRule: childRule,
        ready: Promise
          .resolve()
          .then(() => transformRecordByRule(childRule, baseRecord, recordIndex))
          .then(
            transformedRecord => ({ status: "fulfilled", record: transformedRecord }),
            error => ({ status: "rejected", error: error })
          )
      })
    }
    sectionReporter?.emit()
  }
  for (; pendingEntries.length > 0;) {
    let{ pendingIndex: pendingIndex, result: result } = await Promise.race(pendingEntries.map((pendingEntry, index) => pendingEntry.ready.then(settledResult => ({ pendingIndex: index, result: settledResult })))),
      [settledEntry] = pendingEntries.splice(pendingIndex, 1);
    if ("rejected" === result.status) throw result.error;
    if (shouldSkipField?.(settledEntry.childRule)) continue;
    let currentRecord = records[settledEntry.recordIndex] ?? settledEntry.baseRecord,
      mergedRecord = mergeTransformedRecord(settledEntry.baseRecord, currentRecord, result.record);
    records[settledEntry.recordIndex] = mergedRecord;
    let row = sectionReporter?.ensureRow(settledEntry.recordIndex, mergedRecord),
      displayValue = getFieldDisplayValue(settledEntry.childRule.label, mergedRecord);
    try {
      let operationHandler = operationConfig[settledEntry.childRule.type],
        fillResult = "function" == typeof operationHandler && await operationHandler(settledEntry.childRule, mergedRecord, false);
      row
        && (sectionReporter?.updateField(
          row,
          settledEntry.childRule.label,
          displayValue,
          false !== fillResult && displayValue ? "filled" : "missed",
          settledEntry.childRule.required
        ),
          sectionReporter?.emit())
    } catch (error) {
      throw row
        && error instanceof _cancellation.SkippedError
        && (sectionReporter?.updateField(
          row,
          settledEntry.childRule.label,
          displayValue,
          "skipped",
          settledEntry.childRule.required
        ),
          sectionReporter?.emit()),
        error
    }
  }
}
function sectionProgressCallbacks(fieldType, progressTracker) {
  return {
    onCompleted: () => progressTracker.updateFilledProgress(fieldType),
    onSkipped: () => progressTracker.updateMissedProgress(fieldType),
    onSectionResultChanged: progressTracker.updateSectionResult
  }
}
function getRegularOperations(rules, record, operationConfig, shouldTrackProgress = true) {
  let operations = [];
  for (let rule of rules) {
    if (rule.$input?.tagName === "INPUT" && "file" === rule.$input.type) continue;
    let operation = shouldTrackProgress
      ? async() => {
        await operationConfig[rule.type]?.(rule, record)
      }
      : async() => {
        await operationConfig[rule.type]?.(rule, record, false)
      };
    operation && operations.push(operation)
  }
  return operations
}
function getEducationOperations(rules, records, operationConfig, transformRecordByRule, callbacks, options) {
  let educationRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.EDUCATION);
  return [
    async() => {
      let sectionReporter = createSectionResultReporter("education", callbacks);
      try {
        if (options?.fillReadyTransformedFieldsFirst && options?.wrapTransformedFieldWithSkip)
          throw Error("Education fill cannot wrap ready-first transforms with Skip");
        if (transformRecordByRule && options?.fillReadyTransformedFieldsFirst) {
          await fillReadyTransformedFieldsFirst({
            rules: educationRules,
            records: records,
            operationConfig: operationConfig,
            transformRecordByRule: transformRecordByRule,
            sectionReporter: sectionReporter,
            shouldSkipField: options?.shouldSkipField
          }),
            callbacks?.onCompleted?.();
          return
        }
        for (let[recordIndex, educationRule]of educationRules.entries()) {
          let record = records[recordIndex];
          if (!record) continue;
          sectionReporter.setLabel(educationRule.label);
          let row = sectionReporter.ensureRow(recordIndex, record);
          (0, _cancellation.updateCurrentField)(educationRule.label),
            sectionReporter.emit();
          let childRules = educationRule.children || [];
          for (let childRule of childRules) {
            if (options?.shouldSkipField?.(childRule)) continue;
            let inapplicableField = Symbol("inapplicable section field"),
              fillChildField = async(shouldCheckpoint = false) => {
                if (shouldCheckpoint && (0, _cancellation.checkpoint)(),
                  transformRecordByRule) {
                  let transformedRecord = await transformRecordByRule(childRule, record, recordIndex);
                  shouldCheckpoint && (0, _cancellation.checkpoint)(),
                    record = transformedRecord,
                    records[recordIndex] = transformedRecord
                }
                if (options?.shouldSkipField?.(childRule)) return inapplicableField;
                let operationHandler = operationConfig[childRule.type];
                return "function" == typeof operationHandler && operationHandler(childRule, record, false)
              };
            try {
              let fillResult = transformRecordByRule && options?.wrapTransformedFieldWithSkip
                ? await (0, _cancellation.withSkip)(() => fillChildField(true))
                : await fillChildField();
              if (fillResult === inapplicableField) continue;
              sectionReporter.updateRow(row, record);
              let displayValue = getFieldDisplayValue(childRule.label, record);
              sectionReporter.updateField(
                row,
                childRule.label,
                displayValue,
                false !== fillResult && displayValue ? "filled" : "missed",
                childRule.required
              ),
                sectionReporter.emit()
            } catch (fieldError) {
              throw fieldError instanceof _cancellation.SkippedError
                && (sectionReporter.updateRow(row, record),
                  sectionReporter.updateField(
                    row,
                    childRule.label,
                    getFieldDisplayValue(childRule.label, record),
                    "skipped",
                    childRule.required
                  ),
                  sectionReporter.emit()),
                fieldError
            }
          }
        }
        callbacks?.onCompleted?.()
      } catch (error) {
        if (error instanceof _cancellation.SkippedError) {
          callbacks?.onSkipped?.();
          return
        }
        throw error
      } finally {
        options?.keepCurrentFieldOnExit || (0, _cancellation.updateCurrentField)(null)
      }
    }
  ]
}
function getEmploymentOperations(rules, records, operationConfig, transformRecordByRule, callbacks, options) {
  let employmentRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT);
  return [
    async() => {
      let sectionReporter = createSectionResultReporter("employment", callbacks),
        afterRowCallbacks = [];
      try {
        for (let[recordIndex, employmentRule]of employmentRules.entries()) {
          let record = records[recordIndex];
          if (!record) {
            console.warn(`No record found for employment rule at index ${recordIndex}. Total records: ${records.length}, Total rules: ${employmentRules.length}`);
            continue
          }
          sectionReporter.setLabel(employmentRule.label);
          let row = sectionReporter.ensureRow(recordIndex, record);
          (0, _cancellation.updateCurrentField)(employmentRule.label),
            sectionReporter.emit();
          let childRules = employmentRule.children || [];
          for (let childRule of childRules)
            if (!options?.shouldSkipField?.(childRule))
              try {
                if (transformRecordByRule
                  && (record = await transformRecordByRule(childRule, record, recordIndex),
                    records[recordIndex] = record),
                  options?.shouldSkipField?.(childRule)) continue;
                let operationHandler = operationConfig[childRule.type],
                  fillResult = "function" == typeof operationHandler && await operationHandler(childRule, record, false);
                sectionReporter.updateRow(row, record);
                let displayValue = getFieldDisplayValue(childRule.label, record);
                sectionReporter.updateField(
                  row,
                  childRule.label,
                  displayValue,
                  false !== fillResult && displayValue ? "filled" : "missed",
                  childRule.required
                ),
                  sectionReporter.emit()
              } catch (fieldError) {
                throw fieldError instanceof _cancellation.SkippedError
                  && (sectionReporter.updateRow(row, record),
                    sectionReporter.updateField(
                      row,
                      childRule.label,
                      getFieldDisplayValue(childRule.label, record),
                      "skipped",
                      childRule.required
                    ),
                    sectionReporter.emit()),
                  fieldError
              }
          if (options?.afterRow) {
            let afterRowCallback = await options.afterRow(recordIndex, record, (label, value, status, required) => {
              sectionReporter.updateField(row, label, formatDisplayValue(value), status, required),
                sectionReporter.emit()
            });
            afterRowCallback && afterRowCallbacks.push(afterRowCallback)
          }
        }
        for (let runAfterRowCallback of afterRowCallbacks) runAfterRowCallback();
        callbacks?.onCompleted?.()
      } catch (error) {
        if (error instanceof _cancellation.SkippedError) {
          callbacks?.onSkipped?.();
          return
        }
        throw error
      } finally {
        options?.keepCurrentFieldOnExit || (0, _cancellation.updateCurrentField)(null)
      }
    }
  ]
}
function ensureArray(value) {
  return Array.isArray(value) ? value : [value]
}
function normalizeCandidateText(text, shouldNormalizeCommas = false) {
  let normalizedText = text.replace(/\s+/g, " ").trim();
  return shouldNormalizeCommas ? normalizedText.replace(/\s*,\s*/g, ", ") : normalizedText
}
function buildAutocompleteAnswerCandidates(label, answer) {
  let lowerLabel = label.toLowerCase(),
    isLocationField = lowerLabel.includes("location"),
    answerTexts = ensureArray(answer).filter(item => "string" == typeof item),
    candidates = [],
    addCandidate = text => {
      let normalizedCandidate = normalizeCandidateText(text, isLocationField);
      normalizedCandidate && !candidates.includes(normalizedCandidate) && candidates.push(normalizedCandidate)
    };
  for (let answerText of answerTexts) {
    let candidateText = answerText;
    if (addCandidate(candidateText), isLocationField) {
      let cityPart = normalizeCandidateText(candidateText, true).split(",")[0]?.trim();
      cityPart && addCandidate(cityPart)
    }
  }
  return console.debug("[Greenhouse][Autocomplete] candidates prepared", {
    fieldKind: isLocationField ? "location" : "generic",
    inputCount: answerTexts.length,
    candidateCount: candidates.length
  }),
    candidates.length > 0 ? candidates : answerTexts
}
function createOperationHandlerFactory(onFilled, onMissed) {
  return function (fillHandler, handlerOptions = { expectArray: false }) {
    return async(rule, record, shouldTrackProgress = true) => {
      let label = rule.label;
      shouldTrackProgress && (0, _cancellation.updateCurrentField)(label);
      try {
        return await (0, _cancellation.withSkip)(async() => {
          let value = findValueInRecord(rule.label, record),
            answer = handlerOptions.expectArray ? ensureArray(value) : (0, _lodashEs.isArray)(value) ? value[0] : value,
            fillResult = await fillHandler(rule, answer, record);
          if (false === fillResult) throw new _filler.ValueError(`Failed to fill ${rule.label}`);
          shouldTrackProgress && onFilled(rule.label)
        }),
          true
      } catch (error) {
        if (error instanceof _cancellation.CancelledError) throw error;
        if (error instanceof _cancellation.SkippedError) {
          if (shouldTrackProgress) return onMissed(rule.label), false;
          throw error
        }
        return error instanceof _filler.ValueError
          ? console.warn(`[OperationHandler] "${rule.label}" ValueError:`, error.message)
          : console.error(`[OperationHandler] "${rule.label}" unexpected error:`, error),
          shouldTrackProgress && onMissed(rule.label),
          false
      }
    }
  }
}
function parseDateParts(dateString) {
  try {
    if (!dateString || "string" != typeof dateString) return { year: "", month: "", day: "" };
    let normalizedDate = dateString.replace(/[\/.]/g, "-").trim(),
      parts = normalizedDate.split("-");
    if (parts.length < 2) return { year: "", month: "", day: "" };
    let[year, month, day] = parts,
      monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      monthIndex = Number(month) - 1,
      monthName = monthIndex >= 0 && monthIndex < 12 ? monthNames[monthIndex] : "";
    return { year: year || "", month: monthName, day: day ? day.replace(/^0/, "") : "" }
  } catch (error) {
    return console.error("parseDateParts error:", error, dateString),
      { year: "", month: "", day: "" }
  }
}
