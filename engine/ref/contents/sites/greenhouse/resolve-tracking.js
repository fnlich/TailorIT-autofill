var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getGreenhouseResolvedEducationValue",
    () => getGreenhouseResolvedEducationValue
  ),
  parcelHelpers.export(
    exports,
    "getGreenhouseResolveOperationPayload",
    () => getGreenhouseResolveOperationPayload
  ),
  parcelHelpers.export(
    exports,
    "buildGreenhouseResolveTrackingData",
    () => buildGreenhouseResolveTrackingData
  );
var _resolveTraceTracking = require("~contents/sites/resolve-trace-tracking");
function getFirstSelectedValue(resolveResponse) {
  return resolveResponse?.result?.selected_values?.find(selectedValue => "string" == typeof selectedValue && selectedValue.trim())
      ?.trim()
    ?? ""
}
function getGreenhouseResolvedEducationValue(resolveResponse) {
  return getFirstSelectedValue(resolveResponse)
}
function pickOriginalAnswer(payload) {
  return payload ? { original_answer: String(payload.original_answer ?? "") } : null
}
function buildEducationResolveTrace(educationRecords) {
  return Array.from({ length: educationRecords.length }, (_item, recordIndex) => {
    let record = educationRecords[recordIndex];
    return {
      recordIndex: recordIndex,
      school: (0, _resolveTraceTracking.buildResolveTraceField)(
        "school",
        record?.schoolPayload,
        record?.school
      ),
      discipline: (0, _resolveTraceTracking.buildResolveTraceField)(
        "discipline",
        record?.disciplinePayload,
        record?.discipline
      )
    }
  })
}
function buildEducationCommonPayload(educationRecords) {
  let recordWithSchoolPayload = educationRecords.find(record => record?.schoolPayload),
    recordWithDisciplinePayload = educationRecords.find(record => record?.disciplinePayload);
  return {
    school: (0, _resolveTraceTracking.cloneAutofillOperationCommon)(recordWithSchoolPayload?.schoolPayload),
    discipline: (0, _resolveTraceTracking.cloneAutofillOperationCommon)(recordWithDisciplinePayload?.disciplinePayload)
  }
}
function getGreenhouseResolveOperationPayload(resolveResponse) {
  return (0, _resolveTraceTracking.cloneAutofillOperation)(resolveResponse?.operation)
}
function buildGreenhouseResolveTrackingData(educationRecords) {
  return Array.isArray(educationRecords) && 0 !== educationRecords.length
    ? {
      resolve: {
        education: Array.from({ length: educationRecords.length }, (_item, recordIndex) => {
          let record = educationRecords[recordIndex];
          return {
            school: String(record?.school ?? ""),
            discipline: String(record?.discipline ?? "")
          }
        })
      },
      resolvePayload: {
        educationCommon: buildEducationCommonPayload(educationRecords),
        education: Array.from({ length: educationRecords.length }, (_entry, payloadIndex) => {
          let payloadRecord = educationRecords[payloadIndex];
          return {
            school: pickOriginalAnswer(payloadRecord?.schoolPayload),
            discipline: pickOriginalAnswer(payloadRecord?.disciplinePayload)
          }
        })
      },
      resolveTrace: { education: buildEducationResolveTrace(educationRecords) }
    }
    : {}
}
