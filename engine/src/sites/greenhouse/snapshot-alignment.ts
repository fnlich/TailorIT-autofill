import { normalizeEducationSnapshotTrackingData } from "../education-snapshot-tracking";
import { GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE, GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_KEY, GREENHOUSE_EDUCATION_TRACE_ATTRIBUTES } from "../../constants/sites/greenhouse";
export { GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE };
export { GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_KEY };
export { GREENHOUSE_EDUCATION_TRACE_ATTRIBUTES };
export function alignGreenhouseEducationAnswerPairTrackingData(trackingData) {
  return normalizeEducationSnapshotTrackingData({
    trackingData,
    snapshotIndexKey: GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_KEY
  });
}
