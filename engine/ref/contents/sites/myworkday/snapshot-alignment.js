var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE",
    () => MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE
  ),
  parcelHelpers.export(
    exports,
    "MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY",
    () => MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY
  ),
  parcelHelpers.export(
    exports,
    "MYWORKDAY_EDUCATION_TRACE_ATTRIBUTES",
    () => MYWORKDAY_EDUCATION_TRACE_ATTRIBUTES
  ),
  parcelHelpers.export(
    exports,
    "alignMyWorkdayEducationAnswerPairTrackingData",
    () => alignMyWorkdayEducationAnswerPairTrackingData
  );
var _educationSnapshotTracking = require("../education-snapshot-tracking");
let MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE = "data-ti-workday-education-snapshot-index",
  MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY = "__jrWorkdayEducationSnapshotIndex",
  MYWORKDAY_EDUCATION_TRACE_ATTRIBUTES = {
    runId: "data-ti-workday-education-trace-run-id",
    traceItemId: "data-ti-workday-education-trace-item-id",
    traceRowId: "data-ti-workday-education-trace-row-id",
    sourceIndex: "data-ti-workday-education-trace-source-index",
    origin: "data-ti-workday-education-trace-origin"
  };
function alignMyWorkdayEducationAnswerPairTrackingData(trackingData) {
  return (0,
    _educationSnapshotTracking.normalizeEducationSnapshotTrackingData)({
    trackingData: trackingData,
    snapshotIndexKey: MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY
  })
}
