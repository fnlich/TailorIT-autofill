import { ICIMS_SUBMIT_REQUEST_TTL_MS } from "../constants/core";
export { ICIMS_SUBMIT_REQUEST_TTL_MS };
export function isIcimsPacketTicketForFrame(parentUrl, frameUrl, ticket, now = Date.now()) {
  return !!(ticket && ticket.parentUrl === parentUrl && isIcimsPacketLeaf(parentUrl, frameUrl) && isIcimsPacketLeaf(parentUrl, ticket.leafUrl) && new URL(frameUrl).origin === new URL(ticket.leafUrl).origin && /^[A-Za-z0-9_-]{16,128}$/.test(ticket.token) && Number.isFinite(ticket.requestedAt) && ticket.requestedAt <= now && now - ticket.requestedAt <= ICIMS_SUBMIT_REQUEST_TTL_MS);
}
export function isIcimsPacketDocumentUrl(url) {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" || parsedUrl.port || parsedUrl.username || parsedUrl.password || !/^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname)) return false;
    if (/^\/forms\/?$/.test(parsedUrl.pathname)) return true;
    return parsedUrl.pathname === "/icims2/servlet/icims2" && parsedUrl.searchParams.getAll("module").length === 1 && parsedUrl.searchParams.get("module") === "Root" && parsedUrl.searchParams.getAll("action").length === 1 && parsedUrl.searchParams.get("action") === "showForm";
  } catch {
    return false;
  }
}
export function isIcimsPacketLeaf(parentUrl, leafUrl) {
  const parentFrame = getIcimsJobFrameIdentity(parentUrl);
  if (!parentFrame || parentFrame.step !== "form") return false;
  try {
    const parsedLeafUrl = new URL(leafUrl);
    if (!isIcimsPacketDocumentUrl(leafUrl)) return false;
    for (const paramName of ["form", "step", "isPacket"]) {
      const parentValues = parentFrame.url.searchParams.getAll(paramName);
      const leafValues = parsedLeafUrl.searchParams.getAll(paramName);
      if (parentValues.length > 1 || leafValues.length > 1 || parentValues.length && leafValues.length && parentValues[0] !== leafValues[0]) return false;
      for (const paramValue of [...parentValues, ...leafValues]) if (!paramValue || paramName === "step" && !/^[1-9]\d*$/.test(paramValue) || paramName === "isPacket" && !/^(1|true)$/.test(paramValue)) return false;
    }
    for (const jobParamName of ["jobId", "jobid", "job_id", "job"]) {
      const jobParamValues = parsedLeafUrl.searchParams.getAll(jobParamName);
      if (jobParamValues.length > 1 || jobParamValues.length && jobParamValues[0] !== parentFrame.job) return false;
    }
    const leafJrIds = parsedLeafUrl.searchParams.getAll("ti_id");
    const parentJrIds = parentFrame.url.searchParams.getAll("ti_id");
    return leafJrIds.length <= 1 && parentJrIds.length <= 1 && (!leafJrIds.length || !parentJrIds.length || leafJrIds[0] === parentJrIds[0]);
  } catch {
    return false;
  }
}
export function getIcimsJobFrameIdentity(url) {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" || parsedUrl.port || parsedUrl.username || parsedUrl.password || !/^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname)) return null;
    const pathMatch = parsedUrl.pathname.match(/^\/jobs\/([1-9]\d*)\/[^/]+\/(job|candidate|profile|questions|eeo|form|login|resume)\/?$/);
    return pathMatch ? {
      origin: parsedUrl.origin,
      job: pathMatch[1],
      step: pathMatch[2],
      url: parsedUrl
    } : null;
  } catch {
    return null;
  }
}
export function sameIcimsJobFrame(url, otherUrl) {
  const frame = getIcimsJobFrameIdentity(url);
  const otherFrame = getIcimsJobFrameIdentity(otherUrl);
  if (!frame || !otherFrame || frame.origin !== otherFrame.origin || frame.job !== otherFrame.job) return false;
  const jrIds = frame.url.searchParams.getAll("ti_id");
  const otherJrIds = otherFrame.url.searchParams.getAll("ti_id");
  return jrIds.length <= 1 && otherJrIds.length <= 1 && (!jrIds.length || !otherJrIds.length || jrIds[0] === otherJrIds[0]);
}
export function isFreshIcimsSubmitRequest(message, now = Date.now()) {
  const request = message;
  return !!(request && request.source === "sidebar" && typeof request.pageUrl === "string" && typeof request.requestId === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(request.requestId) && Number.isFinite(request.requestedAt) && request.requestedAt <= now && now - request.requestedAt <= ICIMS_SUBMIT_REQUEST_TTL_MS);
}
