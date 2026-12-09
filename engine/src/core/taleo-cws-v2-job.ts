import { TALEO_TBE_HOST_REGEX, TALEO_CWS_V2_PATH_REGEX } from "../constants/core";
export function isTaleoCwsV2VoluntaryInfo(url) {
  return TALEO_TBE_HOST_REGEX.test(url.hostname) && TALEO_CWS_V2_PATH_REGEX.exec(url.pathname)?.[2] === "voluntaryInfo";
}
export function readTaleoCwsV2Job(url) {
  const hostZone = TALEO_TBE_HOST_REGEX.exec(url.hostname)?.[1];
  const pathMatch = TALEO_CWS_V2_PATH_REGEX.exec(url.pathname);
  if (!hostZone || !pathMatch || !pathMatch[1].startsWith(hostZone) || url.protocol !== "https:" || url.port || url.username || url.password) return null;
  const [orgCode] = url.searchParams.getAll("org");
  const [cwsId] = url.searchParams.getAll("cws");
  const [requisitionId] = url.searchParams.getAll("rid");
  return !orgCode || !/^[a-z0-9_]+$/i.test(orgCode) || !cwsId || !/^\d+$/.test(cwsId) || !requisitionId || !/^\d+$/.test(requisitionId) || ["org", "cws", "rid"].some(paramName => url.searchParams.getAll(paramName).length !== 1) ? null : {
    page: pathMatch[2],
    identity: JSON.stringify([url.origin, pathMatch[1], orgCode, cwsId, requisitionId])
  };
}
export function recoverTaleoVoluntaryInfoJobId(previousHref, currentUrl) {
  let previousUrl;
  if (currentUrl.searchParams.has("ti_id") || new URLSearchParams(currentUrl.hash.slice(1)).has("ti_id")) return null;
  const currentJob = readTaleoCwsV2Job(currentUrl);
  if (currentJob?.page !== "voluntaryInfo") return null;
  try {
    previousUrl = new URL(previousHref);
  } catch {
    return null;
  }
  const previousJob = readTaleoCwsV2Job(previousUrl);
  if (previousJob?.page !== "applyRequisition" || previousJob.identity !== currentJob.identity) return null;
  const jobRequisitionIds = previousUrl.searchParams.getAll("ti_id");
  return jobRequisitionIds.length !== 1 || new URLSearchParams(previousUrl.hash.slice(1)).has("ti_id") ? null : jobRequisitionIds[0].trim() || null;
}
