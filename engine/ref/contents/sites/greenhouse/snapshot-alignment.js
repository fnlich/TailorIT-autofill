var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE",
    () => GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE
  ),
  parcelHelpers.export(
    exports,
    "GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_KEY",
    () => GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_KEY
  ),
  parcelHelpers.export(
    exports,
    "GREENHOUSE_EDUCATION_TRACE_ATTRIBUTES",
    () => GREENHOUSE_EDUCATION_TRACE_ATTRIBUTES
  ),
  parcelHelpers.export(
    exports,
    "alignGreenhouseEducationAnswerPairTrackingData",
    () => alignGreenhouseEducationAnswerPairTrackingData
  );
var _educationSnapshotTracking = require("../education-snapshot-tracking");
let GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE = "data-ti-education-snapshot-index",
  GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_KEY = "__jrEducationSnapshotIndex",
  GREENHOUSE_EDUCATION_TRACE_ATTRIBUTES = {
    runId: "data-ti-education-trace-run-id",
    traceItemId: "data-ti-education-trace-item-id",
    traceRowId: "data-ti-education-trace-row-id",
    sourceIndex: "data-ti-education-trace-source-index",
    origin: "data-ti-education-trace-origin"
  };
function alignGreenhouseEducationAnswerPairTrackingData(trackingData) {
  return (0,
    _educationSnapshotTracking.normalizeEducationSnapshotTrackingData)({
    trackingData: trackingData,
    snapshotIndexKey: GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_KEY
  })
}
