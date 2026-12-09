import { filterAutofillAnswerPairNormalSnapshot, sanitizeAutofillAnswerPairPayload } from "../utils/autofill-answer-pair";
import { sendAutofillAnswerPairWithAttribution } from "../utils/autofill-install-attribution-client";
import { isCurrentFalconResponseAnswer, isFalconResponseAnswer } from "./falcon-answer-tracking";
import { SECTION_KEY_MAPPINGS, EDUCATION_KEYS, EMPLOYMENT_KEYS, DEBUG_STORAGE_KEY } from "../constants/sites/shared";
export { beginFalconResponseAnswerRequest, hasCurrentFalconResponseAnswer, inheritFalconResponseAnswerMarker, isCurrentFalconResponseAnswer, isFalconResponseAnswer, markFalconResponseAnswer } from "./falcon-answer-tracking";
let fieldProvider;
let answerProvider;
export function registerAutofillAnswerPairFieldProvider(provider) {
  fieldProvider = provider;
  return () => {
    if (fieldProvider === provider) fieldProvider = undefined;
  };
}
function getProvidedFields() {
  try {
    return fieldProvider?.() ?? [];
  } catch {
    return [];
  }
}
export function registerAutofillAnswerPairAnswerProvider(provider) {
  answerProvider = provider;
  return () => {
    if (answerProvider === provider) answerProvider = undefined;
  };
}
function getProvidedAnswer() {
  try {
    return answerProvider?.();
  } catch {
    return;
  }
}
function omitUndefinedValues(record) {
  return !record || typeof record !== "object" || Array.isArray(record) ? {} : Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined));
}
function toPlainObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function findArrayByKeys(source, keys) {
  for (const key of keys) if (Array.isArray(source[key])) return source[key];
  return [];
}
function toRecordList(list) {
  return Array.isArray(list) ? list.filter(item => !!item && typeof item === "object" && !Array.isArray(item)).map(omitUndefinedValues) : [];
}
function formatFillValue(value) {
  return Array.isArray(value) && value.length > 0 && value.every(item => typeof item === "string") ? value.join(", ") : value;
}
export function buildFalconAutofillAnswerPairData(answer) {
  const profileData = {
    ...toPlainObject(answer?.profile_data),
    ...toPlainObject(answer?.profileData)
  };
  const normalSnapshot = Object.fromEntries((Array.isArray(answer?.fillDataList) ? answer.fillDataList : []).filter(fillData => typeof fillData?.name === "string" && fillData.name.trim() !== "" && fillData.value !== undefined).map(fillData => [fillData.name, formatFillValue(fillData.value)]));
  if (profileData.greenhouseLocation !== undefined) normalSnapshot.greenhouseLocation = profileData.greenhouseLocation;
  const normal = filterAutofillAnswerPairNormalSnapshot(normalSnapshot);
  const employment = toRecordList(findArrayByKeys(profileData, EMPLOYMENT_KEYS).length > 0 ? findArrayByKeys(profileData, EMPLOYMENT_KEYS) : answer?.workExperience);
  const education = toRecordList(findArrayByKeys(profileData, EDUCATION_KEYS).length > 0 ? findArrayByKeys(profileData, EDUCATION_KEYS) : answer?.education);
  const falconData = omitUndefinedValues({
    normal,
    employment,
    education
  });
  return isFalconResponseAnswer(answer) || Object.keys(falconData.normal).length || falconData.employment.length || falconData.education.length ? falconData : undefined;
}
function extractSectionData(rawSnapshot, rawAdditionalData) {
  const snapshot = {
    ...toPlainObject(rawSnapshot)
  };
  const additionalData = {
    ...omitUndefinedValues(rawAdditionalData)
  };
  for (const {
    sourceKey,
    targetKey
  } of SECTION_KEY_MAPPINGS) {
    const sectionEntries = snapshot[sourceKey];
    if (Array.isArray(sectionEntries)) {
      if (additionalData[targetKey] === undefined) additionalData[targetKey] = sectionEntries;
      delete snapshot[sourceKey];
    }
  }
  return {
    snapshot,
    additionalData
  };
}
export function buildAutofillAnswerPairEventPayload({
  formUrl,
  autofillSnapshot,
  submitSnapshot,
  additionalAutofillData = {},
  additionalSubmitData = {},
  extraData = {},
  fields = [],
  source
}) {
  const autofillData = extractSectionData(autofillSnapshot, additionalAutofillData);
  const submitData = extractSectionData(submitSnapshot, additionalSubmitData);
  return sanitizeAutofillAnswerPairPayload({
    formUrl,
    autofill: {
      normal: filterAutofillAnswerPairNormalSnapshot(autofillData.snapshot),
      ...autofillData.additionalData
    },
    submit: {
      normal: filterAutofillAnswerPairNormalSnapshot(submitData.snapshot),
      ...submitData.additionalData
    },
    ...omitUndefinedValues(extraData),
    source
  }, fields);
}
function isAnswerPairDebugEnabled() {
  try {
    const search = globalThis.location?.search || "";
    if (search.includes("ti_debug_autofill_answer_pair=1") || search.includes("tailorit_debug_autofill_answer_pair=1")) return true;
    return globalThis.localStorage?.getItem(DEBUG_STORAGE_KEY) === "1" || globalThis.__TAILORIT_DEBUG_AUTOFILL_ANSWER_PAIR__ === true;
  } catch {
    return false;
  }
}
function debugLogAnswerPair(payload) {
  if (isAnswerPairDebugEnabled()) try {
    console.info("[Tailorit][autofill_answer_pair]", JSON.stringify(payload));
  } catch (error) {
    console.info("[Tailorit][autofill_answer_pair]", payload);
  }
}
export async function sendAutofillAnswerPairEvent(params, sendEvent?, uploadAnswerPair = sendAutofillAnswerPairWithAttribution) {
  const extraData = params.extraData || {};
  let resolvedExtraData = extraData;
  if (extraData.falcon === undefined) {
    const currentAnswer = getProvidedAnswer();
    if (currentAnswer && isCurrentFalconResponseAnswer(currentAnswer)) {
      const falconData = buildFalconAutofillAnswerPairData(currentAnswer) ?? {
        normal: {},
        employment: [],
        education: []
      };
      if (falconData) resolvedExtraData = {
        ...extraData,
        falcon: falconData
      };
    }
  }
  const payload = buildAutofillAnswerPairEventPayload({
    ...params,
    fields: params.fields ?? getProvidedFields(),
    extraData: resolvedExtraData
  });
  debugLogAnswerPair(payload);
  if (sendEvent) {
    sendEvent("autofill_answer_pair", payload);
    return;
  }
  try {
    await uploadAnswerPair(payload);
  } catch {
    console.warn("[AutofillInstallAttribution] answer pair upload failed", {
      reason: "event_upload_failed"
    });
  }
}
