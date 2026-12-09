import { AUTOFILL_PROGRESS_PROTOCOL_VERSION } from "../constants/core";
export { AUTOFILL_PROGRESS_PROTOCOL_VERSION };
let sessionCounter = 0;
export function createAutofillProgressSessionId() {
  sessionCounter += 1;
  return `autofill-${Date.now()}-${sessionCounter}`;
}
export function isAutofillProgressMessage(message) {
  if (!message || typeof message !== "object") return false;
  const candidate = message;
  return candidate.version === AUTOFILL_PROGRESS_PROTOCOL_VERSION && (candidate.kind === "snapshot" || candidate.kind === "patch") && typeof candidate.sessionId === "string";
}
function normalizeFieldLabel(label) {
  return label.replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function cloneItemResult(itemResult) {
  return {
    status: itemResult.status,
    requestedItems: [...itemResult.requestedItems],
    succeededItems: [...itemResult.succeededItems],
    failedItems: [...itemResult.failedItems]
  };
}
function cloneSectionResults(sectionResults) {
  return sectionResults.map(section => ({
    type: section.type,
    label: section.label,
    rows: section.rows.map(row => ({
      index: row.index,
      ...(row.title ? {
        title: row.title
      } : {}),
      ...(row.subtitle ? {
        subtitle: row.subtitle
      } : {}),
      status: row.status,
      fields: row.fields.map(field => ({
        label: field.label,
        ...(field.value ? {
          value: field.value
        } : {}),
        status: field.status,
        ...(typeof field.required === "boolean" ? {
          required: field.required
        } : {})
      }))
    }))
  }));
}
function cloneProgressData(progressData) {
  return {
    filledFields: [...(progressData.filledFields ?? [])],
    missingFields: [...(progressData.missingFields ?? [])],
    fieldRequiredStatus: (progressData.fieldRequiredStatus ?? []).map(requiredStatus => ({
      label: requiredStatus.label,
      required: requiredStatus.required,
      ...(requiredStatus.metadata?.localCredential ? {
        metadata: {
          localCredential: {
            setupRequired: requiredStatus.metadata.localCredential.setupRequired === true
          }
        }
      } : {})
    })),
    fieldItemResults: Object.fromEntries(Object.entries(progressData.fieldItemResults ?? {}).map(([fieldKey, itemResult]) => [fieldKey, cloneItemResult(itemResult)])),
    ...(progressData.sectionResults ? {
      sectionResults: cloneSectionResults(progressData.sectionResults)
    } : {}),
    currentField: progressData.currentField ?? null,
    userAutoFillResponse: progressData.userAutoFillResponse ?? {}
  };
}
function isLegacyProgressData(payload) {
  if (!payload || typeof payload !== "object") return false;
  const candidate = payload;
  return Array.isArray(candidate.filledFields) && Array.isArray(candidate.missingFields) && Array.isArray(candidate.fieldRequiredStatus);
}
export function applyAutofillProgressMessage(state, message) {
  if (!isAutofillProgressMessage(message)) return isLegacyProgressData(message) ? {
    sessionId: null,
    data: cloneProgressData(message)
  } : state;
  if (message.kind === "snapshot") return {
    sessionId: message.sessionId,
    data: cloneProgressData(message.data)
  };
  if (!state.data || state.sessionId !== message.sessionId) return state;
  let nextData = state.data;
  if ("sectionResults" in message) nextData = {
    ...nextData,
    ...(message.sectionResults ? {
      sectionResults: cloneSectionResults(message.sectionResults)
    } : {
      sectionResults: undefined
    })
  };
  if ("currentField" in message) nextData = {
    ...nextData,
    currentField: message.currentField ?? null
  };
  if (message.fieldResult) {
    const {
      fieldResult
    } = message;
    const normalizedLabel = normalizeFieldLabel(fieldResult.label);
    const withoutField = labels => labels.filter(label => normalizeFieldLabel(label) !== normalizedLabel);
    const filledFields = withoutField(nextData.filledFields);
    const missingFields = withoutField(nextData.missingFields);
    const fieldItemResults = fieldResult.itemResult ? {
      ...nextData.fieldItemResults,
      [normalizedLabel]: cloneItemResult(fieldResult.itemResult)
    } : nextData.fieldItemResults;
    nextData = {
      ...nextData,
      filledFields: fieldResult.status === "filled" ? [...filledFields, fieldResult.label] : filledFields,
      missingFields: fieldResult.status === "missing" ? [...missingFields, fieldResult.label] : missingFields,
      fieldItemResults
    };
  }
  if (message.requiredField) {
    const requiredLabel = normalizeFieldLabel(message.requiredField.label);
    const existingIndex = nextData.fieldRequiredStatus.findIndex(requiredEntry => normalizeFieldLabel(requiredEntry.label) === requiredLabel);
    const fieldRequiredStatus = existingIndex === -1 ? [...nextData.fieldRequiredStatus, message.requiredField] : nextData.fieldRequiredStatus.map((statusEntry, index) => index === existingIndex ? {
      ...statusEntry,
      required: message.requiredField.required,
      ...(message.requiredField.metadata?.localCredential ? {
        metadata: {
          localCredential: {
            setupRequired: message.requiredField.metadata.localCredential.setupRequired === true
          }
        }
      } : {})
    } : statusEntry);
    nextData = {
      ...nextData,
      fieldRequiredStatus
    };
  }
  return nextData === state.data ? state : {
    ...state,
    data: nextData
  };
}
