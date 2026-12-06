var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "ICIMS_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE",
    () => ICIMS_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_EDUCATION_SNAPSHOT_INDEX_KEY",
    () => ICIMS_EDUCATION_SNAPSHOT_INDEX_KEY
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_EDUCATION_TRACE_ATTRIBUTES",
    () => ICIMS_EDUCATION_TRACE_ATTRIBUTES
  ),
  parcelHelpers.export(
    exports,
    "alignIcimsEducationAnswerPairTrackingData",
    () => alignIcimsEducationAnswerPairTrackingData
  );
var _educationSnapshotTracking = require("../education-snapshot-tracking");
let ICIMS_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE = "data-ti-icims-education-snapshot-index",
  ICIMS_EDUCATION_SNAPSHOT_INDEX_KEY = "__jrIcimsEducationSnapshotIndex",
  ICIMS_EDUCATION_TRACE_ATTRIBUTES = {
    runId: "data-ti-icims-education-trace-run-id",
    traceItemId: "data-ti-icims-education-trace-item-id",
    traceRowId: "data-ti-icims-education-trace-row-id",
    sourceIndex: "data-ti-icims-education-trace-source-index",
    origin: "data-ti-icims-education-trace-origin"
  };
function alignIcimsEducationAnswerPairTrackingData(trackingData) {
  return (0,
    _educationSnapshotTracking.normalizeEducationSnapshotTrackingData)({
    trackingData: trackingData,
    snapshotIndexKey: ICIMS_EDUCATION_SNAPSHOT_INDEX_KEY
  })
}
