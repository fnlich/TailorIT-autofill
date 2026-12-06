var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "AUTOFILL_PROGRESS_PROTOCOL_VERSION",
    () => AUTOFILL_PROGRESS_PROTOCOL_VERSION
  ),
  parcelHelpers.export(
    exports,
    "createAutofillProgressSessionId",
    () => createAutofillProgressSessionId
  ),
  parcelHelpers.export(exports, "isAutofillProgressMessage", () => isAutofillProgressMessage),
  parcelHelpers.export(
    exports,
    "applyAutofillProgressMessage",
    () => applyAutofillProgressMessage
  );
let AUTOFILL_PROGRESS_PROTOCOL_VERSION = 2, sessionCounter = 0;
function createAutofillProgressSessionId() {
  return sessionCounter += 1,`autofill-${Date.now()}-${sessionCounter}`
}
function isAutofillProgressMessage(message) {
  if (!message || "object" != typeof message) return false;
  let candidate = message;
  return candidate.version === AUTOFILL_PROGRESS_PROTOCOL_VERSION
    && ("snapshot" === candidate.kind || "patch" === candidate.kind)
    && "string" == typeof candidate.sessionId
}
function normalizeFieldLabel(label) {
  return label.replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function cloneItemResult(itemResult) {
  return {
    status: itemResult.status,
    requestedItems: [...itemResult.requestedItems],
    succeededItems: [...itemResult.succeededItems],
    failedItems: [...itemResult.failedItems]
  }
}
function cloneSectionResults(sectionResults) {
  return sectionResults.map(section => ({
    type: section.type,
    label: section.label,
    rows: section.rows.map(row => ({
      index: row.index,
      ...row.title ? { title: row.title } : {},
      ...row.subtitle ? { subtitle: row.subtitle } : {},
      status: row.status,
      fields: row.fields.map(field => ({
        label: field.label,
        ...field.value ? { value: field.value } : {},
        status: field.status,
        ..."boolean" == typeof field.required ? { required: field.required } : {}
      }))
    }))
  }))
}
function cloneProgressData(progressData) {
  return {
    filledFields: [...progressData.filledFields ?? []],
    missingFields: [...progressData.missingFields ?? []],
    fieldRequiredStatus: (progressData.fieldRequiredStatus ?? []).map(requiredStatus => ({
      label: requiredStatus.label,
      required: requiredStatus.required,
      ...requiredStatus.metadata?.localCredential
        ? {
          metadata: {
            localCredential: {
              setupRequired: true === requiredStatus.metadata.localCredential.setupRequired
            }
          }
        }
        : {}
    })),
    fieldItemResults: Object.fromEntries(Object.entries(progressData.fieldItemResults ?? {})
      .map(([fieldKey, itemResult]) => [fieldKey, cloneItemResult(itemResult)])),
    ...progressData.sectionResults ? { sectionResults: cloneSectionResults(progressData.sectionResults) } : {},
    currentField: progressData.currentField ?? null,
    userAutoFillResponse: progressData.userAutoFillResponse ?? {}
  }
}
function isLegacyProgressData(payload) {
  if (!payload || "object" != typeof payload) return false;
  let candidate = payload;
  return Array.isArray(candidate.filledFields)
    && Array.isArray(candidate.missingFields)
    && Array.isArray(candidate.fieldRequiredStatus)
}
function applyAutofillProgressMessage(state, message) {
  if (!isAutofillProgressMessage(message)) return isLegacyProgressData(message) ? { sessionId: null, data: cloneProgressData(message) } : state;
  if ("snapshot" === message.kind) return { sessionId: message.sessionId, data: cloneProgressData(message.data) };
  if (!state.data || state.sessionId !== message.sessionId) return state;
  let nextData = state.data;
  if ("sectionResults" in message
    && (nextData = {
      ...nextData,
      ...message.sectionResults
        ? { sectionResults: cloneSectionResults(message.sectionResults) }
        : { sectionResults: undefined }
    }),
    "currentField" in message && (nextData = { ...nextData, currentField: message.currentField ?? null }),
    message.fieldResult) {
    let{ fieldResult: fieldResult } = message,
      normalizedLabel = normalizeFieldLabel(fieldResult.label),
      withoutField = labels => labels.filter(label => normalizeFieldLabel(label) !== normalizedLabel),
      filledFields = withoutField(nextData.filledFields),
      missingFields = withoutField(nextData.missingFields),
      fieldItemResults = fieldResult.itemResult
        ? {
          ...nextData.fieldItemResults,
          [normalizedLabel]: cloneItemResult(fieldResult.itemResult)
        }
        : nextData.fieldItemResults;
    nextData = {
      ...nextData,
      filledFields: "filled" === fieldResult.status ? [...filledFields, fieldResult.label] : filledFields,
      missingFields: "missing" === fieldResult.status ? [...missingFields, fieldResult.label] : missingFields,
      fieldItemResults: fieldItemResults
    }
  }
  if (message.requiredField) {
    let requiredLabel = normalizeFieldLabel(message.requiredField.label),
      existingIndex = nextData.fieldRequiredStatus.findIndex(requiredEntry => normalizeFieldLabel(requiredEntry.label) === requiredLabel),
      fieldRequiredStatus = -1 === existingIndex
        ? [...nextData.fieldRequiredStatus, message.requiredField]
        : nextData.fieldRequiredStatus.map((statusEntry, index) => index === existingIndex
          ? {
            ...statusEntry,
            required: message.requiredField.required,
            ...message.requiredField.metadata?.localCredential
              ? {
                metadata: {
                  localCredential: {
                    setupRequired: true === message.requiredField.metadata.localCredential.setupRequired
                  }
                }
              }
              : {}
          }
          : statusEntry);
    nextData = { ...nextData, fieldRequiredStatus: fieldRequiredStatus }
  }
  return nextData === state.data ? state : { ...state, data: nextData }
}
