var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "ICIMS_SUBMIT_REQUEST_TTL_MS",
    () => ICIMS_SUBMIT_REQUEST_TTL_MS
  ),
  parcelHelpers.export(
    exports,
    "isIcimsPacketTicketForFrame",
    () => isIcimsPacketTicketForFrame
  ),
  parcelHelpers.export(exports, "isIcimsPacketDocumentUrl", () => isIcimsPacketDocumentUrl),
  parcelHelpers.export(exports, "isIcimsPacketLeaf", () => isIcimsPacketLeaf),
  parcelHelpers.export(exports, "getIcimsJobFrameIdentity", () => getIcimsJobFrameIdentity),
  parcelHelpers.export(exports, "sameIcimsJobFrame", () => sameIcimsJobFrame),
  parcelHelpers.export(exports, "isFreshIcimsSubmitRequest", () => isFreshIcimsSubmitRequest);
let ICIMS_SUBMIT_REQUEST_TTL_MS = 5e3;
function isIcimsPacketTicketForFrame(parentUrl, frameUrl, ticket, now = Date.now()) {
  return !!(ticket
    && ticket.parentUrl === parentUrl
    && isIcimsPacketLeaf(parentUrl, frameUrl)
    && isIcimsPacketLeaf(parentUrl, ticket.leafUrl)
    && new URL(frameUrl).origin === new URL(ticket.leafUrl).origin
    && /^[A-Za-z0-9_-]{16,128}$/.test(ticket.token)
    && Number.isFinite(ticket.requestedAt)
    && ticket.requestedAt <= now
    && now - ticket.requestedAt <= ICIMS_SUBMIT_REQUEST_TTL_MS)
}
function isIcimsPacketDocumentUrl(url) {
  try {
    let parsedUrl = new URL(url);
    if ("https:" !== parsedUrl.protocol
      || parsedUrl.port
      || parsedUrl.username
      || parsedUrl.password
      || !/^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname))
      return false;
    if (/^\/forms\/?$/.test(parsedUrl.pathname)) return true;
    return "/icims2/servlet/icims2" === parsedUrl.pathname
      && 1 === parsedUrl.searchParams.getAll("module").length
      && "Root" === parsedUrl.searchParams.get("module")
      && 1 === parsedUrl.searchParams.getAll("action").length
      && "showForm" === parsedUrl.searchParams.get("action")
  } catch {
    return false
  }
}
function isIcimsPacketLeaf(parentUrl, leafUrl) {
  let parentFrame = getIcimsJobFrameIdentity(parentUrl);
  if (!parentFrame || "form" !== parentFrame.step) return false;
  try {
    let parsedLeafUrl = new URL(leafUrl);
    if (!isIcimsPacketDocumentUrl(leafUrl)) return false;
    for (let paramName of ["form", "step", "isPacket"]) {
      let parentValues = parentFrame.url.searchParams.getAll(paramName),
        leafValues = parsedLeafUrl.searchParams.getAll(paramName);
      if (parentValues.length > 1
        || leafValues.length > 1
        || parentValues.length && leafValues.length && parentValues[0] !== leafValues[0]) return false;
      for (let paramValue of [...parentValues, ...leafValues])
        if (!paramValue
          || "step" === paramName && !/^[1-9]\d*$/.test(paramValue)
          || "isPacket" === paramName && !/^(1|true)$/.test(paramValue)) return false
    }
    for (let jobParamName of ["jobId", "jobid", "job_id", "job"]) {
      let jobParamValues = parsedLeafUrl.searchParams.getAll(jobParamName);
      if (jobParamValues.length > 1 || jobParamValues.length && jobParamValues[0] !== parentFrame.job) return false
    }
    let leafJrIds = parsedLeafUrl.searchParams.getAll("ti_id"),
      parentJrIds = parentFrame.url.searchParams.getAll("ti_id");
    return leafJrIds.length <= 1
      && parentJrIds.length <= 1
      && (!leafJrIds.length || !parentJrIds.length || leafJrIds[0] === parentJrIds[0])
  } catch {
    return false
  }
}
function getIcimsJobFrameIdentity(url) {
  try {
    let parsedUrl = new URL(url);
    if ("https:" !== parsedUrl.protocol
      || parsedUrl.port
      || parsedUrl.username
      || parsedUrl.password
      || !/^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname))
      return null;
    let pathMatch = parsedUrl.pathname.match(/^\/jobs\/([1-9]\d*)\/[^/]+\/(job|candidate|profile|questions|eeo|form|login|resume)\/?$/);
    return pathMatch ? {
      origin: parsedUrl.origin,
      job: pathMatch[1],
      step: pathMatch[2],
      url: parsedUrl
    } : null
  } catch {
    return null
  }
}
function sameIcimsJobFrame(url, otherUrl) {
  let frame = getIcimsJobFrameIdentity(url),
    otherFrame = getIcimsJobFrameIdentity(otherUrl);
  if (!frame || !otherFrame || frame.origin !== otherFrame.origin || frame.job !== otherFrame.job) return false;
  let jrIds = frame.url.searchParams.getAll("ti_id"),
    otherJrIds = otherFrame.url.searchParams.getAll("ti_id");
  return jrIds.length <= 1 && otherJrIds.length <= 1 && (!jrIds.length || !otherJrIds.length || jrIds[0] === otherJrIds[0])
}
function isFreshIcimsSubmitRequest(message, now = Date.now()) {
  let request = message;
  return !!(request
    && "sidebar" === request.source
    && "string" == typeof request.pageUrl
    && "string" == typeof request.requestId
    && /^[A-Za-z0-9_-]{8,128}$/.test(request.requestId)
    && Number.isFinite(request.requestedAt)
    && request.requestedAt <= now
    && now - request.requestedAt <= ICIMS_SUBMIT_REQUEST_TTL_MS)
}
