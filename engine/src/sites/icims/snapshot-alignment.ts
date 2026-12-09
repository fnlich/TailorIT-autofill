import { normalizeEducationSnapshotTrackingData } from "../education-snapshot-tracking";
import { ICIMS_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE, ICIMS_EDUCATION_SNAPSHOT_INDEX_KEY, ICIMS_EDUCATION_TRACE_ATTRIBUTES } from "../../constants/sites/icims";
export { ICIMS_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE };
export { ICIMS_EDUCATION_SNAPSHOT_INDEX_KEY };
export { ICIMS_EDUCATION_TRACE_ATTRIBUTES };
export function alignIcimsEducationAnswerPairTrackingData(trackingData) {
  return normalizeEducationSnapshotTrackingData({
    trackingData,
    snapshotIndexKey: ICIMS_EDUCATION_SNAPSHOT_INDEX_KEY
  });
}
