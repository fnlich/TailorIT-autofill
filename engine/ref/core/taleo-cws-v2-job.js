var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isTaleoCwsV2VoluntaryInfo", () => isTaleoCwsV2VoluntaryInfo),
  parcelHelpers.export(exports, "readTaleoCwsV2Job", () => readTaleoCwsV2Job),
  parcelHelpers.export(
    exports,
    "recoverTaleoVoluntaryInfoJobId",
    () => recoverTaleoVoluntaryInfoJobId
  );
let TALEO_TBE_HOST_REGEX = /^(ph[a-z])\.tbe\.taleo\.net$/,
  TALEO_CWS_V2_PATH_REGEX = /^\/(ph[a-z]\d{2})\/ats\/careers\/v2\/(applyRequisition|voluntaryInfo|thankYou)$/;
function isTaleoCwsV2VoluntaryInfo(url) {
  return TALEO_TBE_HOST_REGEX.test(url.hostname) && TALEO_CWS_V2_PATH_REGEX.exec(url.pathname)?.[2] === "voluntaryInfo"
}
function readTaleoCwsV2Job(url) {
  let hostZone = TALEO_TBE_HOST_REGEX.exec(url.hostname)?.[1],
    pathMatch = TALEO_CWS_V2_PATH_REGEX.exec(url.pathname);
  if (!hostZone
    || !pathMatch
    || !pathMatch[1].startsWith(hostZone)
    || "https:" !== url.protocol
    || url.port
    || url.username
    || url.password)
    return null;
  let[orgCode] = url.searchParams.getAll("org"),
    [cwsId] = url.searchParams.getAll("cws"),
    [requisitionId] = url.searchParams.getAll("rid");
  return !orgCode
    || !/^[a-z0-9_]+$/i.test(orgCode)
    || !cwsId
    || !/^\d+$/.test(cwsId)
    || !requisitionId
    || !/^\d+$/.test(requisitionId)
    || ["org", "cws", "rid"].some(paramName => 1 !== url.searchParams.getAll(paramName).length)
    ? null
    : {
      page: pathMatch[2],
      identity: JSON.stringify([url.origin, pathMatch[1], orgCode, cwsId, requisitionId])
    }
}
function recoverTaleoVoluntaryInfoJobId(previousHref, currentUrl) {
  let previousUrl;
  if (currentUrl.searchParams.has("ti_id") || new URLSearchParams(currentUrl.hash.slice(1)).has("ti_id"))
    return null;
  let currentJob = readTaleoCwsV2Job(currentUrl);
  if (currentJob?.page !== "voluntaryInfo") return null;
  try {
    previousUrl = new URL(previousHref)
  } catch {
    return null
  }
  let previousJob = readTaleoCwsV2Job(previousUrl);
  if (previousJob?.page !== "applyRequisition" || previousJob.identity !== currentJob.identity) return null;
  let jobRequisitionIds = previousUrl.searchParams.getAll("ti_id");
  return 1 !== jobRequisitionIds.length || new URLSearchParams(previousUrl.hash.slice(1)).has("ti_id")
    ? null
    : jobRequisitionIds[0].trim() || null
}
