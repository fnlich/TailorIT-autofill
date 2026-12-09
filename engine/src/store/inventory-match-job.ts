import { create } from "zustand";
import { INVENTORY_MATCH_JOB_INITIAL_STATE } from "../constants/store";
const normalizeJobId = rawJobId => {
  if (rawJobId == null) return null;
  const trimmedJobId = String(rawJobId).trim();
  return trimmedJobId || null;
};
export const useInventoryMatchJobStore = create<any>(setState => ({
  ...INVENTORY_MATCH_JOB_INITIAL_STATE,
  setInventoryMatchJob: ({
    jobInfo = null
  }) => {
    if (normalizeJobId(jobInfo?.jobResult?.jobId)) setState({
      jobInfo
    });
  },
  clearInventoryMatchJob: () => {
    setState({
      ...INVENTORY_MATCH_JOB_INITIAL_STATE
    });
  },
  resetInventoryMatchJob: () => {
    setState(INVENTORY_MATCH_JOB_INITIAL_STATE);
  }
}));
