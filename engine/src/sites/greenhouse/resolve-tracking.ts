import { buildResolveTraceField, cloneAutofillOperationCommon, cloneAutofillOperation } from "../resolve-trace-tracking";
function getFirstSelectedValue(resolveResponse) {
  return resolveResponse?.result?.selected_values?.find(selectedValue => typeof selectedValue === "string" && selectedValue.trim())?.trim() ?? "";
}
export function getGreenhouseResolvedEducationValue(resolveResponse) {
  return getFirstSelectedValue(resolveResponse);
}
function pickOriginalAnswer(payload) {
  return payload ? {
    original_answer: String(payload.original_answer ?? "")
  } : null;
}
function buildEducationResolveTrace(educationRecords) {
  return Array.from({
    length: educationRecords.length
  }, (_item, recordIndex) => {
    const record = educationRecords[recordIndex];
    return {
      recordIndex,
      school: buildResolveTraceField("school", record?.schoolPayload, record?.school),
      discipline: buildResolveTraceField("discipline", record?.disciplinePayload, record?.discipline)
    };
  });
}
function buildEducationCommonPayload(educationRecords) {
  const recordWithSchoolPayload = educationRecords.find(record => record?.schoolPayload);
  const recordWithDisciplinePayload = educationRecords.find(record => record?.disciplinePayload);
  return {
    school: cloneAutofillOperationCommon(recordWithSchoolPayload?.schoolPayload),
    discipline: cloneAutofillOperationCommon(recordWithDisciplinePayload?.disciplinePayload)
  };
}
export function getGreenhouseResolveOperationPayload(resolveResponse) {
  return cloneAutofillOperation(resolveResponse?.operation);
}
export function buildGreenhouseResolveTrackingData(educationRecords) {
  return Array.isArray(educationRecords) && educationRecords.length !== 0 ? {
    resolve: {
      education: Array.from({
        length: educationRecords.length
      }, (_item, recordIndex) => {
        const record = educationRecords[recordIndex];
        return {
          school: String(record?.school ?? ""),
          discipline: String(record?.discipline ?? "")
        };
      })
    },
    resolvePayload: {
      educationCommon: buildEducationCommonPayload(educationRecords),
      education: Array.from({
        length: educationRecords.length
      }, (_entry, payloadIndex) => {
        const payloadRecord = educationRecords[payloadIndex];
        return {
          school: pickOriginalAnswer(payloadRecord?.schoolPayload),
          discipline: pickOriginalAnswer(payloadRecord?.disciplinePayload)
        };
      })
    },
    resolveTrace: {
      education: buildEducationResolveTrace(educationRecords)
    }
  } : {};
}
