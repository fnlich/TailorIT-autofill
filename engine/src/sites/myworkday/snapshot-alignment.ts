import { normalizeEducationSnapshotTrackingData } from "../education-snapshot-tracking";
import { MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE, MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY, MYWORKDAY_EDUCATION_TRACE_ATTRIBUTES } from "../../constants/sites/myworkday";
export { MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE };
export { MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY };
export { MYWORKDAY_EDUCATION_TRACE_ATTRIBUTES };
export function alignMyWorkdayEducationAnswerPairTrackingData(trackingData) {
  return normalizeEducationSnapshotTrackingData({
    trackingData,
    snapshotIndexKey: MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY
  });
}
