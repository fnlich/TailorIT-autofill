import { useExternalJobStore } from "../store/external-job";
import { useInventoryMatchJobStore } from "../store/inventory-match-job";
import { useUrlStore } from "../store/url";
import { extractJobIdFromUrl } from "./job-id";
const normalizeJobId = jobId => {
  if (jobId == null) return null;
  const trimmedJobId = String(jobId).trim();
  return trimmedJobId || null;
};
const getCurrentPageUrl = () => typeof window === "undefined" ? null : window.location.href || null;
export const resolveCurrentJobId = ({
  explicitJobId,
  pageUrl
}: Record<string, any> = {}) => {
  const resolvedPageUrl = pageUrl || getCurrentPageUrl();
  const currentTabUrl = useUrlStore.getState().currentTabUrl;
  const externalJobState = useExternalJobStore.getState();
  const inventoryMatchJobState = useInventoryMatchJobStore.getState();
  return extractJobIdFromUrl(resolvedPageUrl) || extractJobIdFromUrl(currentTabUrl) || normalizeJobId(explicitJobId) || normalizeJobId(inventoryMatchJobState.jobInfo?.jobResult?.jobId) || normalizeJobId(externalJobState.jobInfo?.jobResult?.jobId) || normalizeJobId(externalJobState.jobId);
};
