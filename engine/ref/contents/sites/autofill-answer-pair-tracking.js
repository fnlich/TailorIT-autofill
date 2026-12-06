let fieldProvider, answerProvider;
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "beginFalconResponseAnswerRequest",
    () => _falconAnswerTracking.beginFalconResponseAnswerRequest
  ),
  parcelHelpers.export(
    exports,
    "hasCurrentFalconResponseAnswer",
    () => _falconAnswerTracking.hasCurrentFalconResponseAnswer
  ),
  parcelHelpers.export(
    exports,
    "inheritFalconResponseAnswerMarker",
    () => _falconAnswerTracking.inheritFalconResponseAnswerMarker
  ),
  parcelHelpers.export(
    exports,
    "isCurrentFalconResponseAnswer",
    () => _falconAnswerTracking.isCurrentFalconResponseAnswer
  ),
  parcelHelpers.export(
    exports,
    "isFalconResponseAnswer",
    () => _falconAnswerTracking.isFalconResponseAnswer
  ),
  parcelHelpers.export(
    exports,
    "markFalconResponseAnswer",
    () => _falconAnswerTracking.markFalconResponseAnswer
  ),
  parcelHelpers.export(
    exports,
    "registerAutofillAnswerPairFieldProvider",
    () => registerAutofillAnswerPairFieldProvider
  ),
  parcelHelpers.export(
    exports,
    "registerAutofillAnswerPairAnswerProvider",
    () => registerAutofillAnswerPairAnswerProvider
  ),
  parcelHelpers.export(
    exports,
    "buildFalconAutofillAnswerPairData",
    () => buildFalconAutofillAnswerPairData
  ),
  parcelHelpers.export(
    exports,
    "buildAutofillAnswerPairEventPayload",
    () => buildAutofillAnswerPairEventPayload
  ),
  parcelHelpers.export(
    exports,
    "sendAutofillAnswerPairEvent",
    () => sendAutofillAnswerPairEvent
  );
var _autofillAnswerPair = require("../../utils/autofill-answer-pair"),
  _autofillInstallAttributionClient = require("../../utils/autofill-install-attribution-client"),
  _falconAnswerTracking = require("./falcon-answer-tracking");
function registerAutofillAnswerPairFieldProvider(provider) {
  return fieldProvider = provider,
    () => {
      fieldProvider === provider && (fieldProvider = undefined)
    }
}
function getProvidedFields() {
  try {
    return fieldProvider?.() ?? []
  } catch {
    return []
  }
}
function registerAutofillAnswerPairAnswerProvider(provider) {
  return answerProvider = provider,
    () => {
      answerProvider === provider && (answerProvider = undefined)
    }
}
function getProvidedAnswer() {
  try {
    return answerProvider?.()
  } catch {
    return
  }
}
let SECTION_KEY_MAPPINGS = [
    { sourceKey: "education", targetKey: "education" },
    { sourceKey: "Education", targetKey: "education" },
    { sourceKey: "employment", targetKey: "employment" },
    { sourceKey: "Employment", targetKey: "employment" },
    { sourceKey: "experience", targetKey: "employment" },
    { sourceKey: "Experience", targetKey: "employment" }
  ],
  EDUCATION_KEYS = ["education", "Education", "EDUCATION"],
  EMPLOYMENT_KEYS = [
    "Employment", "employment", "EMPLOYMENT", "workExperience", "work_experience", "Work Experience",
    "experience", "Experience"
  ];
function omitUndefinedValues(record) {
  return !record || "object" != typeof record || Array.isArray(record)
    ? {}
    : Object.fromEntries(Object.entries(record).filter(([, value]) => undefined !== value))
}
function toPlainObject(value) {
  return value && "object" == typeof value && !Array.isArray(value) ? value : {}
}
function findArrayByKeys(source, keys) {
  for (let key of keys) if (Array.isArray(source[key])) return source[key];
  return []
}
function toRecordList(list) {
  return Array.isArray(list)
    ? list.filter(item => !!item && "object" == typeof item && !Array.isArray(item)).map(omitUndefinedValues)
    : []
}
function formatFillValue(value) {
  return Array.isArray(value) && value.length > 0 && value.every(item => "string" == typeof item) ? value.join(", ") : value
}
function buildFalconAutofillAnswerPairData(answer) {
  let profileData = {
      ...toPlainObject(answer?.profile_data),
      ...toPlainObject(answer?.profileData)
    },
    normalSnapshot = Object.fromEntries((Array.isArray(answer?.fillDataList) ? answer.fillDataList : []).filter(fillData => "string" == typeof fillData?.name && "" !== fillData.name.trim() && undefined !== fillData.value)
      .map(fillData => [fillData.name, formatFillValue(fillData.value)]));
  undefined !== profileData.greenhouseLocation
    && (normalSnapshot.greenhouseLocation = profileData.greenhouseLocation);
  let normal = (0, _autofillAnswerPair.filterAutofillAnswerPairNormalSnapshot)(normalSnapshot),
    employment = toRecordList(findArrayByKeys(profileData, EMPLOYMENT_KEYS).length > 0
      ? findArrayByKeys(profileData, EMPLOYMENT_KEYS)
      : answer?.workExperience),
    education = toRecordList(findArrayByKeys(profileData, EDUCATION_KEYS).length > 0
      ? findArrayByKeys(profileData, EDUCATION_KEYS)
      : answer?.education),
    falconData = omitUndefinedValues({ normal: normal, employment: employment, education: education });
  return (0, _falconAnswerTracking.isFalconResponseAnswer)(answer)
    || Object.keys(falconData.normal).length
    || falconData.employment.length
    || falconData.education.length
    ? falconData
    : undefined
}
function extractSectionData(rawSnapshot, rawAdditionalData) {
  let snapshot = { ...toPlainObject(rawSnapshot) },
    additionalData = { ...omitUndefinedValues(rawAdditionalData) };
  for (let{ sourceKey: sourceKey, targetKey: targetKey }of SECTION_KEY_MAPPINGS) {
    let sectionEntries = snapshot[sourceKey];
    Array.isArray(sectionEntries)
      && (undefined === additionalData[targetKey] && (additionalData[targetKey] = sectionEntries),
        delete snapshot[sourceKey])
  }
  return { snapshot: snapshot, additionalData: additionalData }
}
function buildAutofillAnswerPairEventPayload({
  formUrl: formUrl,
  autofillSnapshot: autofillSnapshot,
  submitSnapshot: submitSnapshot,
  additionalAutofillData: additionalAutofillData = {},
  additionalSubmitData: additionalSubmitData = {},
  extraData: extraData = {},
  fields: fields = [],
  source: source
}) {
  let autofillData = extractSectionData(autofillSnapshot, additionalAutofillData),
    submitData = extractSectionData(submitSnapshot, additionalSubmitData);
  return (0, _autofillAnswerPair.sanitizeAutofillAnswerPairPayload)(
    {
      formUrl: formUrl,
      autofill: {
        normal: (0, _autofillAnswerPair.filterAutofillAnswerPairNormalSnapshot)(autofillData.snapshot),
        ...autofillData.additionalData
      },
      submit: {
        normal: (0, _autofillAnswerPair.filterAutofillAnswerPairNormalSnapshot)(submitData.snapshot),
        ...submitData.additionalData
      },
      ...omitUndefinedValues(extraData),
      source: source
    },
    fields
  )
}
let DEBUG_STORAGE_KEY = "tailorit:debugAutofillAnswerPair";
function isAnswerPairDebugEnabled() {
  try {
    let search = globalThis.location?.search || "";
    if (search.includes("ti_debug_autofill_answer_pair=1") || search.includes("tailorit_debug_autofill_answer_pair=1"))
      return true;
    return globalThis.localStorage?.getItem(DEBUG_STORAGE_KEY) === "1"
      || true === globalThis.__TAILORIT_DEBUG_AUTOFILL_ANSWER_PAIR__
  } catch {
    return false
  }
}
function debugLogAnswerPair(payload) {
  if (isAnswerPairDebugEnabled())
    try {
      console.info("[Tailorit][autofill_answer_pair]", JSON.stringify(payload))
    } catch (error) {
      console.info("[Tailorit][autofill_answer_pair]", payload)
    }
}
async function sendAutofillAnswerPairEvent(params, sendEvent, uploadAnswerPair = _autofillInstallAttributionClient.sendAutofillAnswerPairWithAttribution) {
  let extraData = params.extraData || {},
    resolvedExtraData = extraData;
  if (undefined === extraData.falcon) {
    let currentAnswer = getProvidedAnswer();
    if (currentAnswer && (0, _falconAnswerTracking.isCurrentFalconResponseAnswer)(currentAnswer)) {
      let falconData = buildFalconAutofillAnswerPairData(currentAnswer) ?? { normal: {}, employment: [], education: [] };
      falconData && (resolvedExtraData = { ...extraData, falcon: falconData })
    }
  }
  let payload = buildAutofillAnswerPairEventPayload({
    ...params,
    fields: params.fields ?? getProvidedFields(),
    extraData: resolvedExtraData
  });
  if (debugLogAnswerPair(payload), sendEvent) {
    sendEvent("autofill_answer_pair", payload);
    return
  }
  try {
    await uploadAnswerPair(payload)
  } catch {
    console.warn(
      "[AutofillInstallAttribution] answer pair upload failed",
      { reason: "event_upload_failed" }
    )
  }
}
