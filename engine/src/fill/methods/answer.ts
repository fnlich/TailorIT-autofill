import dataurlToBlob from "dataurl-to-blob";
import { omit, isEqual, isArray } from "lodash-es";
import { sendToBackground } from "../../platform/messaging";
import { agentOriginalResume, agentResumeId, agentTailorId } from "../session";
import { getCurrentCancelSignal, CancelledError, updateCurrentField, SkippedError, checkpoint, withSkip } from "./cancellation";
import { ValueError } from "../shared/filler";
import { beginFalconResponseAnswerRequest, markFalconResponseAnswer } from "../../sites/falcon-answer-tracking";
import { withCheckboxTitleOption } from "../../core/autofill-options";
import { MIME_TYPE, FIELD_TYPE } from "../../constants/core-enums";
import { removeEndStrings } from "../../core/utils";
import { CUSTOM_ERROR_CODES } from "../../utils/http-status";
import { resolveCurrentJobId } from "../../utils/current-job-id";
import { formatFieldLabelForDisplay } from "../../utils/field-label";
import { extractSkillList } from "../../utils/skill-list";
import { boxText, fillChoicesNow, fillsWhen, heldDescriptionOf, isRoleDescriptionLabel, setFillChoices } from "./fill-when";
import { requestStreamedGptResults, AutofillStreamRequestError } from "./autofill-stream-client";
import { MONTH_ABBREVIATIONS, REQUEST_OMITTED_RULE_KEYS, SPECIAL_CHARACTERS_REGEX, NO_RESUME_FOUND_ERROR, EDUCATION_TITLE_KEYS, EDUCATION_SUBTITLE_KEYS, EMPLOYMENT_TITLE_KEYS, EMPLOYMENT_SUBTITLE_KEYS, TEXT_INPUT_TYPE_REGEX } from "../../constants/fill/methods";
function serializeRuleForRequest(rule) {
  const serializedRule = omit(rule, ...REQUEST_OMITTED_RULE_KEYS);
  if (Array.isArray(rule?.$checkboxs) && rule.$checkboxs.length > 1 && rule.$checkboxs.every(box => box?.type === "radio")) serializedRule.inputType = "radio";
  // 2026-12-09 (TailorIT, engine/README.md "Changes since v4.0"; the owner's decision on AI answers: "Never more
  // characters than the box allows"): the request's copy keeps what it dropped with $input and the worker needs, the
  // box's own maxlength, and whether the box is a text area ("textarea"), so a one-line box is answered on one line.
  const textBox = rule?.$input;
  const textBoxTag = typeof textBox?.tagName === "string" ? textBox.tagName.toUpperCase() : "";
  if (textBoxTag === "TEXTAREA" || textBoxTag === "INPUT" && TEXT_INPUT_TYPE_REGEX.test(String(textBox.type ?? ""))) {
    if (Number.isInteger(textBox.maxLength) && textBox.maxLength > 0 && serializedRule.maxLength === undefined) serializedRule.maxLength = textBox.maxLength;
    if (textBoxTag === "TEXTAREA" && serializedRule.inputType === undefined) serializedRule.inputType = "textarea";
  } else if ((textBox?.isContentEditable === true || typeof textBox?.getAttribute === "function" && textBox.getAttribute("aria-multiline") === "true") && serializedRule.inputType === undefined) serializedRule.inputType = "textarea";
  if (rule?.optionsMode === "searchable") delete serializedRule.options;
  if (typeof serializedRule.label !== "string") return serializedRule;
  const displayRule = {
    ...serializedRule,
    type: isNumberInputRule(rule) ? "number" : serializedRule.type,
    label: formatFieldLabelForDisplay(serializedRule.label)
  };
  return withCheckboxTitleOption(displayRule);
}
function isNumberInputRule(rule) {
  const input = rule?.$input;
  const inputType = typeof input?.getAttribute === "function" ? input.getAttribute("type") : input?.type;
  return typeof inputType === "string" && inputType.toLowerCase() === "number";
}
export function removeSpecialCharacters(text) {
  return text.normalize("NFC").replace(SPECIAL_CHARACTERS_REGEX, "");
}
export function isMatched(sourceText, targetText) {
  if (!sourceText || !targetText || typeof sourceText !== "string" || typeof targetText !== "string") return false;
  const normalizedSource = removeSpecialCharacters(sourceText)?.replace(/\s*\*\s*/g, "")?.replace(/\s+/g, " ")?.toLowerCase().trim();
  const normalizedTarget = removeSpecialCharacters(targetText)?.replace(/\s*\*\s*/g, "")?.replace(/\s+/g, " ")?.toLowerCase().trim();
  return !!normalizedSource && !!normalizedTarget && normalizedSource === normalizedTarget;
}
function createFileDataTransfer(dataUrl, filename, mimeType) {
  const dataBlob = dataurlToBlob(dataUrl);
  const fileBlob = new Blob([dataBlob]);
  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(new File([fileBlob], filename, {
    type: mimeType,
    lastModified: Date.now()
  }));
  return dataTransfer;
}
export { NO_RESUME_FOUND_ERROR };
export async function fetchPdfAsBlob(resumeInfo) {
  let response;
  let extension = "";
  console.log("[ResumeUploadDebug] fetchPdfAsBlob:start", {
    resumeId: resumeInfo?.id,
    tailorId: resumeInfo?.tailorId,
    hasTailor: !!resumeInfo?.tailor,
    hasTailorResume: !!resumeInfo?.tailorResume,
    diagnoseId: resumeInfo?.diagnoseId,
    template: resumeInfo?.template,
    resumeName: resumeInfo?.resumeName,
    useOriginalResume: resumeInfo?.useOriginalResume,
    agentOriginalResume,
    agentResumeId,
    agentTailorId
  });
  if (resumeInfo.useOriginalResume || agentOriginalResume && !agentTailorId && !resumeInfo.tailor) {
    const resumeId = resumeInfo.id || agentResumeId;
    console.log("[ResumeUploadDebug] fetchPdfAsBlob:branch-original", {
      resumeId
    });
    response = await sendToBackground({
      name: "getResumeBlob",
      body: {
        resumeId
      }
    });
    extension = response?.extension;
  } else if (resumeInfo.tailor) {
    console.log("[ResumeUploadDebug] fetchPdfAsBlob:branch-tailor", {
      tailorId: resumeInfo.tailorId,
      hasTailorResume: !!resumeInfo.tailorResume,
      template: resumeInfo.template
    });
    response = await sendToBackground({
      name: "getTailorResumeBlob",
      body: {
        tailorResume: resumeInfo.tailorResume,
        template: resumeInfo.template
      }
    });
    extension = "pdf";
  } else if (resumeInfo.diagnoseId) {
    console.log("[ResumeUploadDebug] fetchPdfAsBlob:branch-base", {
      diagnoseId: resumeInfo.diagnoseId,
      resumeId: resumeInfo.id,
      template: resumeInfo.template
    });
    response = await sendToBackground({
      name: "getBaseResumeBlob",
      body: {
        resumeId: resumeInfo.id,
        template: resumeInfo.template
      }
    });
    extension = "pdf";
  } else if (resumeInfo.id) {
    console.log("[ResumeUploadDebug] fetchPdfAsBlob:branch-id-fallback", {
      resumeId: resumeInfo.id
    });
    response = await sendToBackground({
      name: "getResumeBlob",
      body: {
        resumeId: resumeInfo.id
      }
    });
    extension = response?.extension;
  }
  if (!response) {
    console.error("[ResumeUploadDebug] fetchPdfAsBlob:no-response", {
      resumeId: resumeInfo?.id,
      diagnoseId: resumeInfo?.diagnoseId,
      hasTailor: !!resumeInfo?.tailor,
      useOriginalResume: resumeInfo?.useOriginalResume
    });
    throw Error(NO_RESUME_FOUND_ERROR);
  }
  const base64URL = typeof response.base64URL === "string" ? response.base64URL : "";
  const base64Data = base64URL.split(",")[1] || "";
  if (!base64Data) {
    console.error("[ResumeUploadDebug] fetchPdfAsBlob:empty-blob", {
      resumeId: resumeInfo?.id,
      diagnoseId: resumeInfo?.diagnoseId,
      hasTailor: !!resumeInfo?.tailor,
      useOriginalResume: resumeInfo?.useOriginalResume,
      base64URLLength: base64URL.length
    });
    throw Error(NO_RESUME_FOUND_ERROR);
  }
  if (!extension) extension = "pdf";
  const baseFilename = resumeInfo.resumeName?.replace(/\.[^/.]+$/, "") || "resume";
  console.log("[ResumeUploadDebug] fetchPdfAsBlob:success", {
    extension,
    filename: `${baseFilename}.${extension}`,
    hasBase64URL: !!response.base64URL,
    base64Length: base64URL.length
  });
  return createFileDataTransfer(base64URL, `${baseFilename}.${extension}`, MIME_TYPE[extension] || MIME_TYPE.pdf);
}
export async function fetchCoverLetterPdfAsBlob(coverLetterInfo) {
  let response;
  if (coverLetterInfo.coverLetterId) response = await sendToBackground({
    name: "getCoverLetterBlob",
    body: {
      coverLetterId: coverLetterInfo.coverLetterId,
      markdown: coverLetterInfo.markdown,
      useLegacyDownload: coverLetterInfo.useLegacyDownload
    }
  });
  const base64URL = typeof response?.base64URL === "string" ? response.base64URL : "";
  if (!base64URL.split(",")[1]) throw Error("No cover letter found");
  const coverLetterName = coverLetterInfo.coverLetterName?.trim() || "cover-letter";
  return createFileDataTransfer(base64URL, /\.pdf$/i.test(coverLetterName) ? coverLetterName : `${coverLetterName}.pdf`, MIME_TYPE.pdf);
}
export async function getSiteToken(url?) {
  const siteToken = await sendToBackground({
    name: "getSiteToken",
    body: {
      url: url ?? removeEndStrings(window.location.href)
    }
  });
  return siteToken;
}
export async function getSiteTokenResult(url) {
  return sendToBackground({
    name: "getSiteToken",
    body: {
      url,
      includeStatus: true
    }
  });
}
export class HTTPError extends Error {
  declare errorCode: any;
  declare errorMsg: any;
  constructor(message = "", errorCode?, errorMsg?) {
    super(message);
    this.errorCode = errorCode;
    this.errorMsg = errorMsg;
    this.name = "HTTPError";
  }
}
export class ResumeMissingCodeError extends Error {
  constructor(message = "") {
    super(message);
    this.name = "ResumeMissingCodeError";
  }
}
export async function requestAutofillResults(params, options: Record<string, any> = {}) {
  let response;
  const signal = options.signal ?? getCurrentCancelSignal();
  if (signal?.aborted) throw new CancelledError();
  const requestViaBackground = () => {
    if (signal?.aborted) throw new CancelledError();
    return sendToBackground({
      name: "getGptResults",
      body: {
        params,
        ...(options.sceneToken ? {
          sceneToken: options.sceneToken
        } : {})
      }
    });
  };
  try {
    // 2026-12-10 (TailorIT, engine/README.md "Changes since v4.0"; the audit's S6-04): never streamed. The worker serves
    // no stream (its port refuses getGptResultsStream, and its getAutofillConfig says autofillStreamEnabled: false), and
    // the reference's read of that answer (readAutofillStreamEnabled) took streaming as on when the answer came after
    // 1 s or failed, which lost a whole batch's answers as a server error.
    const isStreamEnabled = false;
    if (signal?.aborted) throw new CancelledError();
    response = isStreamEnabled ? await requestStreamedGptResults(params, {
      ...options,
      signal
    }) : await requestViaBackground();
  } catch (error) {
    if (!(error instanceof AutofillStreamRequestError)) throw error;
    if (error.status === 404 || error.status === 405) response = await requestViaBackground();else if (error.errorCode === 40008) throw new ResumeMissingCodeError(CUSTOM_ERROR_CODES.RESUME_MISSING_KEY);else throw new HTTPError(String(error.status && error.status !== 200 ? error.status : 500), error.errorCode, error.errorMsg);
  }
  if (signal?.aborted) throw new CancelledError();
  return response;
}
export async function getElementRules(rules, source, token, fromAgent, resumeId, tailorId, url?, options = {}) {
  const {
    context,
    ...requestOptions
  } = (options as any);
  const signal = requestOptions.signal ?? getCurrentCancelSignal();
  if (signal?.aborted) throw new CancelledError();
  const falconAnswerRequest = beginFalconResponseAnswerRequest();
  const jobId = resolveCurrentJobId();
  const params = {
    elements: rules.map(serializeRuleForRequest),
    token,
    url: url ?? removeEndStrings(window.location.href),
    parser: "internal",
    source,
    fromAgent: !!(fromAgent || agentTailorId || agentResumeId),
    ...(jobId && {
      jobId
    }),
    ...(context && {
      context
    }),
    ...(resumeId && {
      resumeId
    }),
    ...(tailorId && {
      tailorId
    })
  };
  const response = await requestAutofillResults(params, {
    ...requestOptions,
    signal
  });
  if (response?.data?.data === CUSTOM_ERROR_CODES.RESUME_MISSING_KEY) throw new ResumeMissingCodeError(CUSTOM_ERROR_CODES.RESUME_MISSING_KEY);
  if (response?.data?.HTTP_STATUS) throw new HTTPError(response?.data?.HTTP_STATUS);
  if (source === "icims") {
    const describeEducationKeys = profileData => ["Education", "education", "EDUCATION"].map(key => ({
      key,
      kind: Array.isArray(profileData?.[key]) ? "array" : typeof profileData?.[key],
      rows: Array.isArray(profileData?.[key]) ? profileData[key].length : null
    }));
    console.info(`[IcimsEducationBoundary] ${JSON.stringify({
      stream: !!response?.streamCompletion,
      hasResumeId: !!params.resumeId,
      hasTailorId: !!params.tailorId,
      fromAgent: params.fromAgent,
      requested: params.elements.filter(element => element.type === "education").map(element => ({
        type: element.type,
        label: element.label,
        fields: Array.isArray(element.options) ? element.options.map(option => ({
          type: option?.type,
          label: option?.label,
          optionCount: Array.isArray(option?.options) ? option.options.length : null
        })) : null
      })),
      snake: describeEducationKeys(response?.data?.profile_data),
      camel: describeEducationKeys(response?.data?.profileData)
    })}`);
  }
  const userData = initUserData(response, falconAnswerRequest);
  if (source === "icims") {
    const diagnosticLabels = [...new Set(["Phone Type", "Legal First Name", "Last Name", "Address", "Zip/Postal Code", "State/Province", ...params.elements.filter(element => /^(?:please select the university\b|Employer \d+ - (?:Start|End) Date$|Initials(?: \d+)?$|Date$)/i.test(element.label ?? "")).map(element => element.label)])];
    const fillDataList = Array.isArray(response?.data?.fill_data_list) ? response.data.fill_data_list : [];
    const hasAnswer = value => Array.isArray(value) ? value.some(hasAnswer) : value != null && String(value).trim() !== "";
    console.info(`[IcimsAnswerDiagnostics] ${JSON.stringify({
      requestedCount: params.elements.length,
      responseFieldCount: fillDataList.length,
      responseKeys: Object.keys(response?.data ?? {}).filter(key => ["fill_data_list", "profile_data", "profileData"].includes(key)),
      fields: diagnosticLabels.map(label => ({
        label,
        requested: params.elements.some(element => element.label === label),
        requestOptionsCount: params.elements.find(element => element.label === label)?.options?.length ?? null,
        rawValueKinds: fillDataList.filter(fillData => fillData?.name === label).map(fillData => Array.isArray(fillData.value) ? "array" : fillData.value === null ? "null" : typeof fillData.value),
        returned: fillDataList.filter(fillData => fillData?.name === label).length,
        rawHasAnswer: fillDataList.some(fillData => fillData?.name === label && hasAnswer(fillData.value)),
        parsedHasAnswer: hasAnswer(userData.regular?.[label]),
        ...(/^Initials(?: \d+)?$/i.test(label) ? {
          requestType: params.elements.find(element => element.label === label)?.type,
          requestHasDescription: !!params.elements.find(element => element.label === label)?.description,
          rawStringLengths: fillDataList.filter(fillData => fillData?.name === label).map(fillData => typeof fillData.value === "string" ? fillData.value.length : null),
          parsedStringLength: typeof userData.regular?.[label] === "string" ? userData.regular[label].length : null,
          parsedEqualsRaw: fillDataList.filter(fillData => fillData?.name === label).map(fillData => isEqual(fillData.value, userData.regular?.[label]))
        } : {})
      }))
    })}`);
  }
  return userData;
}
function findArrayByKeys(record, keys) {
  for (const key of keys) {
    const value = record?.[key];
    if (Array.isArray(value)) return value;
  }
  return [];
}
export function initUserData(response, falconAnswerRequest?) {
  const snakeProfileData = response.data?.profile_data;
  const camelProfileData = response.data?.profileData;
  const isPlainObject = value => value && typeof value === "object" && !Array.isArray(value);
  const profileData = isPlainObject(snakeProfileData) || isPlainObject(camelProfileData) ? {
    ...(isPlainObject(snakeProfileData) ? snakeProfileData : {}),
    ...(isPlainObject(camelProfileData) ? camelProfileData : {})
  } : snakeProfileData ?? camelProfileData ?? {};
  const userData: Record<string, any> = {
    profileData,
    profile_data: profileData,
    skills: extractSkillList(profileData),
    education: findArrayByKeys(profileData, ["Education", "education", "EDUCATION"]),
    workExperience: findArrayByKeys(profileData, ["Employment", "employment", "EMPLOYMENT", "workExperience", "work_experience", "Work Experience", "experience", "Experience"]),
    state: profileData?.state,
    country: profileData?.country ?? null,
    regular: null
  };
  if (Array.isArray(response.data?.fill_data_list)) {
    userData.fillDataList = response.data.fill_data_list;
    const valuesByName = new Map();
    const conflictingNames = new Set();
    response.data?.fill_data_list.forEach(fillData => {
      if (fillData?.name) {
        const name = String(fillData.name);
        if (valuesByName.has(name) && !isEqual(valuesByName.get(name), fillData.value)) {
          conflictingNames.add(name);
          if (userData.regular) userData.regular[name] = null;
          return;
        }
        valuesByName.set(name, fillData.value);
        if (!conflictingNames.has(name)) userData.regular = {
          ...userData.regular,
          [name]: fillData.value
        };
      }
    });
  }
  if (response.streamCompletion) userData.streamCompletion = response.streamCompletion;
  // TailorIT (2026-12-16, §64): when the skills box and each job's description are written (fill-when.ts).
  if (response.data && "fill_when" in response.data) setFillChoices(response.data.fill_when);
  return markFalconResponseAnswer(userData, falconAnswerRequest);
}
function extractLabelSymbols(label) {
  return (label.normalize("NFKC").match(/[+#$\u20ac\u00a3\u00a5%]/g) || []).join("");
}
function isScalarAnswer(value) {
  return typeof value === "string" || typeof value === "boolean" || typeof value === "number" && Number.isFinite(value);
}
export function findValueInRecord(label, record) {
  let value;
  if (typeof label !== "string" || !label.trim() || !record || typeof record !== "object" || Array.isArray(record)) throw new ValueError(`No matching field for label: ${label}`);
  if (Object.prototype.hasOwnProperty.call(record, label)) value = record[label];else {
    const labelSymbols = extractLabelSymbols(label);
    const matchedKeys = Object.keys(record).filter(key => isMatched(label, key) && extractLabelSymbols(key) === labelSymbols);
    if (matchedKeys.length > 1) throw new ValueError(`Ambiguous matching fields for label: ${label}`);
    if (matchedKeys.length === 1) value = record[matchedKeys[0]];
  }
  if (value == null || value === "") throw new ValueError(`No matching field for label: ${label}`);
  if (Array.isArray(value)) {
    if (value.length === 0) throw new ValueError(`No matching field for label: ${label}`);
    const isAllEmpty = value.every(item => typeof item === "string" && item.trim() === "");
    if (isAllEmpty) throw new ValueError(`No matching field for label: ${label} (array contains only empty values)`);
    if (!value.every(isScalarAnswer)) throw new ValueError(`Invalid answer array for label: ${label}`);
    const trimmedValues = value.map(item => String(item).trim()).filter(item => item !== "");
    if (trimmedValues.length === 0) throw new ValueError(`No valid string values found for label: ${label}`);
    return trimmedValues;
  }
  if (!isScalarAnswer(value)) throw new ValueError(`No valid scalar value for label: ${label}`);
  const trimmedValue = String(value).trim();
  if (trimmedValue === "") throw new ValueError(`Field for label '${label}' resulted in an empty string`);
  return trimmedValue;
}
function formatDisplayValue(value) {
  let text;
  if (value == null) return;
  if (Array.isArray(value)) text = value.map(item => String(item).trim()).filter(Boolean).join(", ");else if (typeof value === "object") try {
    text = JSON.stringify(value);
  } catch {
    return;
  } else text = String(value);
  const normalizedText = text.replace(/\s+/g, " ").trim();
  if (normalizedText) return normalizedText.length > 80 ? `${normalizedText.slice(0, 77).trimEnd()}...` : normalizedText;
}
function findDisplayValueByKeys(record, candidateKeys) {
  for (const candidateKey of candidateKeys) for (const recordKey of Object.keys(record)) if (isMatched(candidateKey, recordKey)) {
    const displayValue = formatDisplayValue(record[recordKey]);
    if (displayValue) return displayValue;
  }
}
function getFieldDisplayValue(label, record) {
  try {
    return formatDisplayValue(findValueInRecord(label, record));
  } catch {
    return;
  }
}
function getSectionRowTitle(sectionType, record) {
  return findDisplayValueByKeys(record, sectionType === "education" ? EDUCATION_TITLE_KEYS : EMPLOYMENT_TITLE_KEYS);
}
function getSectionRowSubtitle(sectionType, record) {
  return findDisplayValueByKeys(record, sectionType === "education" ? EDUCATION_SUBTITLE_KEYS : EMPLOYMENT_SUBTITLE_KEYS);
}
function computeRowStatus(fields) {
  return fields.some(field => field.status === "skipped") ? "skipped" : fields.some(field => field.status === "missed") ? "missed" : fields.length > 0 && fields.every(field => field.status === "filled") ? "filled" : "pending";
}
export function createSectionResultReporter(sectionType, callbacks) {
  const rowsByIndex = new Map();
  let sectionLabel = sectionType === "education" ? "Education" : "Employment";
  const updateRow = (row, record) => {
    const title = getSectionRowTitle(sectionType, record);
    const subtitle = getSectionRowSubtitle(sectionType, record);
    if (title) row.title = title;else delete row.title;
    if (subtitle) row.subtitle = subtitle;else delete row.subtitle;
  };
  const ensureRow = (index, record) => {
    const existingRow = rowsByIndex.get(index);
    if (existingRow) {
      updateRow(existingRow, record);
      return existingRow;
    }
    const newRow = {
      index,
      ...(getSectionRowTitle(sectionType, record) ? {
        title: getSectionRowTitle(sectionType, record)
      } : {}),
      ...(getSectionRowSubtitle(sectionType, record) ? {
        subtitle: getSectionRowSubtitle(sectionType, record)
      } : {}),
      status: "pending",
      fields: []
    };
    rowsByIndex.set(index, newRow);
    return newRow;
  };
  return {
    setLabel: label => {
      sectionLabel = label;
    },
    ensureRow,
    updateRow,
    updateField: (row, label, value, status, required?) => {
      const fieldResult = {
        label: formatFieldLabelForDisplay(label),
        ...(value ? {
          value
        } : {}),
        status,
        ...(typeof required === "boolean" ? {
          required
        } : {})
      };
      const existingIndex = row.fields.findIndex(field => isMatched(field.label, label) && extractLabelSymbols(field.label) === extractLabelSymbols(label));
      row.fields = existingIndex === -1 ? [...row.fields, fieldResult] : row.fields.map((field, index) => index === existingIndex ? fieldResult : field);
      row.status = computeRowStatus(row.fields);
    },
    emit: () => {
      callbacks?.onSectionResultChanged?.({
        type: sectionType,
        label: formatFieldLabelForDisplay(sectionLabel),
        rows: [...rowsByIndex.values()].sort((rowA, rowB) => rowA.index - rowB.index).map(row => ({
          ...row,
          fields: row.fields.map(field => ({
            ...field
          }))
        }))
      });
    }
  };
}
function getOperationFieldType(operation) {
  const fieldType = operation?.field_type;
  return typeof fieldType === "string" ? fieldType.trim().toLowerCase() : "";
}
function getChangedOperations(baseOperations, nextOperations) {
  if (!Array.isArray(nextOperations)) return [];
  const baseOperationList = Array.isArray(baseOperations) ? baseOperations : [];
  return nextOperations.filter((operation, index) => {
    const fieldType = getOperationFieldType(operation);
    const baseOperation = fieldType ? baseOperationList.find(candidate => getOperationFieldType(candidate) === fieldType) : baseOperationList[index];
    return !isEqual(operation, baseOperation);
  });
}
function mergeOperations(currentOperations, changedOperations) {
  const mergedOperations = Array.isArray(currentOperations) ? [...currentOperations] : [];
  for (const changedOperation of changedOperations) {
    const fieldType = getOperationFieldType(changedOperation);
    const existingIndex = fieldType ? mergedOperations.findIndex(operation => getOperationFieldType(operation) === fieldType) : -1;
    if (existingIndex >= 0) mergedOperations.splice(existingIndex, 1, changedOperation);else if (!mergedOperations.some(operation => isEqual(operation, changedOperation))) mergedOperations.push(changedOperation);
  }
  return mergedOperations;
}
function mergeTransformedRecord(baseRecord, currentRecord, transformedRecord) {
  const mergedRecord = {
    ...currentRecord
  };
  for (const key of Object.keys(transformedRecord)) {
    if (key === "operation") {
      const changedOperations = getChangedOperations(baseRecord.operation, transformedRecord.operation);
      if (changedOperations.length > 0) mergedRecord.operation = mergeOperations(currentRecord.operation, changedOperations);
      continue;
    }
    if (!isEqual(transformedRecord[key], baseRecord[key])) mergedRecord[key] = transformedRecord[key];
  }
  return mergedRecord;
}
async function fillReadyTransformedFieldsFirst({
  rules,
  records,
  operationConfig,
  transformRecordByRule,
  sectionReporter,
  shouldSkipField
}) {
  const pendingEntries = [];
  let hasUpdatedCurrentField = false;
  for (const [recordIndex, rule] of rules.entries()) {
    if (rule.type !== FIELD_TYPE.EDUCATION) continue;
    const record = records[recordIndex];
    if (!record) continue;
    sectionReporter?.setLabel(rule.label);
    sectionReporter?.ensureRow(recordIndex, record);
    if (!hasUpdatedCurrentField) {
      updateCurrentField(rule.label);
      hasUpdatedCurrentField = true;
    }
    const childRules = rule.children || [];
    for (const childRule of childRules) {
      const baseRecord = records[recordIndex] ?? record;
      pendingEntries.push({
        recordIndex,
        baseRecord,
        childRule,
        ready: Promise.resolve().then(() => transformRecordByRule(childRule, baseRecord, recordIndex)).then(transformedRecord => ({
          status: "fulfilled",
          record: transformedRecord
        }), error => ({
          status: "rejected",
          error
        }))
      });
    }
    sectionReporter?.emit();
  }
  while (pendingEntries.length > 0) {
    const {
      pendingIndex,
      result
    } = await Promise.race(pendingEntries.map((pendingEntry, index) => pendingEntry.ready.then(settledResult => ({
      pendingIndex: index,
      result: settledResult
    }))));
    const [settledEntry] = pendingEntries.splice(pendingIndex, 1);
    if (result.status === "rejected") throw result.error;
    if (shouldSkipField?.(settledEntry.childRule)) continue;
    const currentRecord = records[settledEntry.recordIndex] ?? settledEntry.baseRecord;
    const mergedRecord = mergeTransformedRecord(settledEntry.baseRecord, currentRecord, result.record);
    records[settledEntry.recordIndex] = mergedRecord;
    const row = sectionReporter?.ensureRow(settledEntry.recordIndex, mergedRecord);
    const displayValue = getFieldDisplayValue(settledEntry.childRule.label, mergedRecord);
    try {
      const operationHandler = operationConfig[settledEntry.childRule.type];
      const fillResult = typeof operationHandler === "function" && (await operationHandler(settledEntry.childRule, mergedRecord, false));
      if (row) {
        sectionReporter?.updateField(row, settledEntry.childRule.label, displayValue, fillResult !== false && displayValue ? "filled" : "missed", settledEntry.childRule.required);
        sectionReporter?.emit();
      }
    } catch (error) {
      if (row && error instanceof SkippedError) {
        sectionReporter?.updateField(row, settledEntry.childRule.label, displayValue, "skipped", settledEntry.childRule.required);
        sectionReporter?.emit();
      }
      throw error;
    }
  }
}
export function sectionProgressCallbacks(fieldType, progressTracker) {
  return {
    onCompleted: () => progressTracker.updateFilledProgress(fieldType),
    onSkipped: () => progressTracker.updateMissedProgress(fieldType),
    onSectionResultChanged: progressTracker.updateSectionResult
  };
}
export function getRegularOperations(rules, record, operationConfig, shouldTrackProgress = true) {
  const operations = [];
  for (const rule of rules) {
    if (rule.$input?.tagName === "INPUT" && rule.$input.type === "file") continue;
    const operation = shouldTrackProgress ? async () => {
      await operationConfig[rule.type]?.(rule, record);
    } : async () => {
      await operationConfig[rule.type]?.(rule, record, false);
    };
    if (operation) operations.push(operation);
  }
  return operations;
}
export function getEducationOperations(rules, records, operationConfig, transformRecordByRule, callbacks, options?) {
  const educationRules = rules.filter(rule => rule.type === FIELD_TYPE.EDUCATION);
  return [async () => {
    const sectionReporter = createSectionResultReporter("education", callbacks);
    try {
      if (options?.fillReadyTransformedFieldsFirst && options?.wrapTransformedFieldWithSkip) throw Error("Education fill cannot wrap ready-first transforms with Skip");
      if (transformRecordByRule && options?.fillReadyTransformedFieldsFirst) {
        await fillReadyTransformedFieldsFirst({
          rules: educationRules,
          records,
          operationConfig,
          transformRecordByRule,
          sectionReporter,
          shouldSkipField: options?.shouldSkipField
        });
        callbacks?.onCompleted?.();
        return;
      }
      for (const [recordIndex, educationRule] of educationRules.entries()) {
        let record = records[recordIndex];
        if (!record) continue;
        sectionReporter.setLabel(educationRule.label);
        const row = sectionReporter.ensureRow(recordIndex, record);
        updateCurrentField(educationRule.label);
        sectionReporter.emit();
        const childRules = educationRule.children || [];
        for (const childRule of childRules) {
          if (options?.shouldSkipField?.(childRule)) continue;
          const inapplicableField = Symbol("inapplicable section field");
          const fillChildField = async (shouldCheckpoint = false) => {
            if (shouldCheckpoint) checkpoint();
            if (transformRecordByRule) {
              const transformedRecord = await transformRecordByRule(childRule, record, recordIndex);
              if (shouldCheckpoint) checkpoint();
              record = transformedRecord;
              records[recordIndex] = transformedRecord;
            }
            if (options?.shouldSkipField?.(childRule)) return inapplicableField;
            const operationHandler = operationConfig[childRule.type];
            return typeof operationHandler === "function" && operationHandler(childRule, record, false);
          };
          try {
            const fillResult = transformRecordByRule && options?.wrapTransformedFieldWithSkip ? await withSkip(() => fillChildField(true)) : await fillChildField();
            if (fillResult === inapplicableField) continue;
            sectionReporter.updateRow(row, record);
            const displayValue = getFieldDisplayValue(childRule.label, record);
            sectionReporter.updateField(row, childRule.label, displayValue, fillResult !== false && displayValue ? "filled" : "missed", childRule.required);
            sectionReporter.emit();
          } catch (fieldError) {
            if (fieldError instanceof SkippedError) {
              sectionReporter.updateRow(row, record);
              sectionReporter.updateField(row, childRule.label, getFieldDisplayValue(childRule.label, record), "skipped", childRule.required);
              sectionReporter.emit();
            }
            throw fieldError;
          }
        }
      }
      callbacks?.onCompleted?.();
    } catch (error) {
      if (error instanceof SkippedError) {
        callbacks?.onSkipped?.();
        return;
      }
      throw error;
    } finally {
      if (!options?.keepCurrentFieldOnExit) updateCurrentField(null);
    }
  }];
}
/**
 * TailorIT (2026-12-16, docs/SPEC-AMENDMENTS.md §64; fill-when.ts): whether a job row's field is written, and from what
 * record. Any field but the row's description box (isRoleDescriptionLabel), or a description under "always": as
 * before. Otherwise the box is judged by the text it holds now, or the text its job's row held before the filler
 * cleared it (Workday's My Experience: heldDescriptionOf), and whether the form requires it (fillsWhen): written from
 * the record when the setting allows it; else that earlier text is written back, so a cleared row keeps its own
 * description, and a box with nothing to keep is left as it is.
 */
export function descriptionPlan(childRule, record): { skip: boolean; record: any } {
  const when = fillChoicesNow().descriptions;
  if (when === "always" || !isRoleDescriptionLabel(childRule?.label)) return { skip: false, record };
  const now = boxText(childRule?.$input);
  const before = now === "" ? heldDescriptionOf(recordPart(record, EMPLOYMENT_SUBTITLE_KEYS), recordPart(record, EMPLOYMENT_TITLE_KEYS)) : "";
  if (fillsWhen(when, now !== "" || before !== "", childRule?.required === true)) return { skip: false, record };
  if (before === "") return { skip: true, record };
  const kept = { ...record };
  for (const key of Object.keys(kept)) if (isMatched(childRule.label, key)) delete kept[key];
  kept[childRule.label] = before;
  return { skip: false, record: kept };
}

/** The first of `keys` a record names a value for (EMPLOYMENT_SUBTITLE_KEYS: its job title; EMPLOYMENT_TITLE_KEYS: its
 *  company), or "". */
function recordPart(record, keys): string {
  for (const key of keys ?? []) {
    try {
      const value = findValueInRecord(key, record);
      if (typeof value === "string" && value !== "") return value;
    } catch {
      // Not in this record.
    }
  }
  return "";
}
export function getEmploymentOperations(rules, records, operationConfig, transformRecordByRule, callbacks, options?) {
  const employmentRules = rules.filter(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
  return [async () => {
    const sectionReporter = createSectionResultReporter("employment", callbacks);
    const afterRowCallbacks = [];
    try {
      for (const [recordIndex, employmentRule] of employmentRules.entries()) {
        let record = records[recordIndex];
        if (!record) {
          console.warn(`No record found for employment rule at index ${recordIndex}. Total records: ${records.length}, Total rules: ${employmentRules.length}`);
          continue;
        }
        sectionReporter.setLabel(employmentRule.label);
        const row = sectionReporter.ensureRow(recordIndex, record);
        updateCurrentField(employmentRule.label);
        sectionReporter.emit();
        const childRules = employmentRule.children || [];
        for (const childRule of childRules) if (!options?.shouldSkipField?.(childRule)) try {
          if (transformRecordByRule) {
            record = await transformRecordByRule(childRule, record, recordIndex);
            records[recordIndex] = record;
          }
          if (options?.shouldSkipField?.(childRule)) continue;
          // TailorIT (2026-12-16, §64): a job's description box as the person's Advanced settings say (descriptionPlan).
          const described = descriptionPlan(childRule, record);
          if (described.skip) {
            sectionReporter.updateField(row, childRule.label, undefined, "skipped", childRule.required);
            sectionReporter.emit();
            continue;
          }
          const operationHandler = operationConfig[childRule.type];
          const fillResult = typeof operationHandler === "function" && (await operationHandler(childRule, described.record, false));
          sectionReporter.updateRow(row, record);
          const displayValue = getFieldDisplayValue(childRule.label, record);
          sectionReporter.updateField(row, childRule.label, displayValue, fillResult !== false && displayValue ? "filled" : "missed", childRule.required);
          sectionReporter.emit();
        } catch (fieldError) {
          if (fieldError instanceof SkippedError) {
            sectionReporter.updateRow(row, record);
            sectionReporter.updateField(row, childRule.label, getFieldDisplayValue(childRule.label, record), "skipped", childRule.required);
            sectionReporter.emit();
          }
          throw fieldError;
        }
        if (options?.afterRow) {
          const afterRowCallback = await options.afterRow(recordIndex, record, (label, value, status, required) => {
            sectionReporter.updateField(row, label, formatDisplayValue(value), status, required);
            sectionReporter.emit();
          });
          if (afterRowCallback) afterRowCallbacks.push(afterRowCallback);
        }
      }
      for (const runAfterRowCallback of afterRowCallbacks) runAfterRowCallback();
      callbacks?.onCompleted?.();
    } catch (error) {
      if (error instanceof SkippedError) {
        callbacks?.onSkipped?.();
        return;
      }
      throw error;
    } finally {
      if (!options?.keepCurrentFieldOnExit) updateCurrentField(null);
    }
  }];
}
export function ensureArray(value) {
  return Array.isArray(value) ? value : [value];
}
function normalizeCandidateText(text, shouldNormalizeCommas = false) {
  const normalizedText = text.replace(/\s+/g, " ").trim();
  return shouldNormalizeCommas ? normalizedText.replace(/\s*,\s*/g, ", ") : normalizedText;
}
export function buildAutocompleteAnswerCandidates(label, answer) {
  const lowerLabel = label.toLowerCase();
  const isLocationField = lowerLabel.includes("location");
  const answerTexts = ensureArray(answer).filter(item => typeof item === "string");
  const candidates = [];
  const addCandidate = text => {
    const normalizedCandidate = normalizeCandidateText(text, isLocationField);
    if (normalizedCandidate && !candidates.includes(normalizedCandidate)) candidates.push(normalizedCandidate);
  };
  for (const answerText of answerTexts) {
    const candidateText = answerText;
    addCandidate(candidateText);
    if (isLocationField) {
      const cityPart = normalizeCandidateText(candidateText, true).split(",")[0]?.trim();
      if (cityPart) addCandidate(cityPart);
    }
  }
  console.debug("[Greenhouse][Autocomplete] candidates prepared", {
    fieldKind: isLocationField ? "location" : "generic",
    inputCount: answerTexts.length,
    candidateCount: candidates.length
  });
  return candidates.length > 0 ? candidates : answerTexts;
}
export function createOperationHandlerFactory(onFilled, onMissed) {
  return function (fillHandler, handlerOptions = {
    expectArray: false
  }) {
    return async (rule, record, shouldTrackProgress = true) => {
      const label = rule.label;
      if (shouldTrackProgress) updateCurrentField(label);
      try {
        await withSkip(async () => {
          const value = findValueInRecord(rule.label, record);
          const answer = handlerOptions.expectArray ? ensureArray(value) : isArray(value) ? value[0] : value;
          const fillResult = await fillHandler(rule, answer, record);
          if (fillResult === false) throw new ValueError(`Failed to fill ${rule.label}`);
          if (shouldTrackProgress) onFilled(rule.label);
        });
        return true;
      } catch (error) {
        if (error instanceof CancelledError) throw error;
        if (error instanceof SkippedError) {
          if (shouldTrackProgress) {
            onMissed(rule.label);
            return false;
          }
          throw error;
        }
        if (error instanceof ValueError) console.warn(`[OperationHandler] "${rule.label}" ValueError:`, error.message);else console.error(`[OperationHandler] "${rule.label}" unexpected error:`, error);
        if (shouldTrackProgress) onMissed(rule.label);
        return false;
      }
    };
  };
}
export function parseDateParts(dateString) {
  try {
    if (!dateString || typeof dateString !== "string") return {
      year: "",
      month: "",
      day: ""
    };
    const normalizedDate = dateString.replace(/[\/.]/g, "-").trim();
    const parts = normalizedDate.split("-");
    if (parts.length < 2) return {
      year: "",
      month: "",
      day: ""
    };
    const [year, month, day] = parts;
    const monthIndex = Number(month) - 1;
    const monthName = monthIndex >= 0 && monthIndex < 12 ? MONTH_ABBREVIATIONS[monthIndex] : "";
    return {
      year: year || "",
      month: monthName,
      day: day ? day.replace(/^0/, "") : ""
    };
  } catch (error) {
    console.error("parseDateParts error:", error, dateString);
    return {
      year: "",
      month: "",
      day: ""
    };
  }
}
