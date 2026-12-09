import { readTaleoCwsV2Job, isTaleoCwsV2VoluntaryInfo } from "../core/taleo-cws-v2-job";
import { isDomainMatch, matchesAnyDomain } from "../core/utils";
import { readWorkdayJobIdentity, isWorkdayCareerHost } from "../core/workday-job-id";
import { extractJobIdFromUrl } from "../utils/job-id";
import { TAB_JOB_ID_TTL_MS, EQUIVALENT_HOST_GROUPS, TAILORIT_DOMAINS } from "../constants/background";
export { TAB_JOB_ID_TTL_MS };
const tabJobIdContexts = new Map();
function readOracleJobIdentity(url) {
  if (url.protocol !== "https:" || !url.hostname.endsWith(".oraclecloud.com")) return null;
  const match = /^\/hcmUI\/CandidateExperience\/([^/]+)(?:\/sites\/([^/]+))?\/(?:job|jobs\/preview)\/([^/]+)(?:\/(?:apply|easy-apply)(?:\/.*)?|\/?)$/.exec(url.pathname);
  return match ? `${url.origin}/${match[1]}/${match[2] || "jobsearch"}/${match[3]}` : null;
}
const tabJobIdRecoveryStates = new Map();
export function captureTabJobIdRecoveryRevision({
  tabId,
  pageUrl,
  frameId = 0
}) {
  let recoveryState = tabJobIdRecoveryStates.get(tabId);
  if (!recoveryState || recoveryState.sourceUrl && recoveryState.sourceUrl !== pageUrl) {
    recoveryState = {
      revision: {}
    };
    tabJobIdRecoveryStates.set(tabId, recoveryState);
  }
  recoveryState.sourceUrl = pageUrl;
  recoveryState.frameId = frameId;
  return recoveryState.revision;
}
function resetTabJobIdRecoveryRevision(tabId) {
  tabJobIdRecoveryStates.set(tabId, {
    revision: {}
  });
}
export function advanceTabJobIdRecoveryNavigation({
  tabId,
  frameId,
  pageUrl
}) {
  const recoveryState = tabJobIdRecoveryStates.get(tabId);
  const sourceUrl = parseHttpUrl(recoveryState?.sourceUrl);
  const navigatedUrl = parseHttpUrl(pageUrl);
  const sourcePaycorJob = sourceUrl && readPaycorJobIdentity(sourceUrl);
  if (frameId === 0 && recoveryState?.frameId === 0 && !recoveryState.preservedPaycorRedirect && sourceUrl && navigatedUrl && sourcePaycorJob && isPaycorTailoritRedirect(navigatedUrl, sourceUrl.href, {
    paycor: sourcePaycorJob
  })) {
    recoveryState.preservedPaycorRedirect = true;
    return;
  }
  resetTabJobIdRecoveryRevision(tabId);
}
function parseHttpUrl(rawUrl) {
  if (!rawUrl) return null;
  try {
    const parsedUrl = new URL(rawUrl);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) return null;
    return parsedUrl;
  } catch {
    return null;
  }
}
function logAdpTabContext(eventName, tabId, pageUrl, reason) {
  const parsedUrl = parseHttpUrl(pageUrl);
  const priorContext = tabJobIdContexts.get(tabId);
  if (!priorContext?.adp && !["myjobs.adp.com", "recruiting.adp.com"].includes(parsedUrl?.hostname ?? "")) return;
  const sanitizedPath = parsedUrl?.hostname === "recruiting.adp.com" && parsedUrl.pathname === "/srccar/public/nghome.guid" ? "/srccar/public/nghome.guid" : parsedUrl?.hostname === "myjobs.adp.com" && /^\/[a-zA-Z0-9_-]+\/(?:cx\/job-details|cx\/app|auth|login-redirect|legacy\/job\/\d+)$/.test(parsedUrl.pathname) ? parsedUrl.pathname.replace(/^\/[^/]+/, "/:tenant").replace(/\/job\/\d+$/, "/job/:req") : "other";
  console.info("[adp-attribution] tab context", {
    event: eventName,
    tabId,
    path: sanitizedPath,
    hasPriorContext: !!priorContext,
    hasPriorAdpContext: !!priorContext?.adp,
    reason
  });
}
function normalizePathname(pathname) {
  const trimmedPathname = pathname.replace(/\/+$/, "");
  return trimmedPathname || "/";
}
function readGoogleApplicationIdentity(url) {
  if (url.protocol !== "https:" || !["www.google.com", "google.com"].includes(url.hostname) || url.port || url.username || url.password) return null;
  const match = url.pathname.match(/^\/about\/careers\/applications\/(?:u\/\d+\/)?apply\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/[a-z][a-z0-9_-]*)?\/?$/i);
  return match ? {
    origin: url.origin,
    applicationId: match[1].toLowerCase()
  } : null;
}
function readPaycorJobIdentity(url) {
  if (url.protocol !== "https:" || url.hostname !== "recruitingbypaycor.com" || url.port || url.username || url.password || !/^\/career\/(?:JobIntroduction|SubmitResume|SubmitQuestionnaire|ShowVevraaForm|SubmitVevraaForm)\.action$/.test(url.pathname) || new URLSearchParams(url.hash.slice(1)).has("ti_id")) return null;
  const readSingleParam = paramName => {
    const paramValues = url.searchParams.getAll(paramName);
    return paramValues.length === 1 && /^[A-Za-z0-9_-]+$/.test(paramValues[0]) ? paramValues[0] : null;
  };
  const clientId = readSingleParam("clientId");
  const requisitionId = readSingleParam("id");
  return clientId && requisitionId ? {
    tenant: clientId,
    requisition: requisitionId
  } : null;
}
function isPaycorTailoritRedirect(url, referrer, context) {
  if (!context.paycor || url.protocol !== "https:") return false;
  const referrerUrl = parseHttpUrl(referrer);
  const referrerPaycorJob = referrerUrl && readPaycorJobIdentity(referrerUrl);
  const isPaycorRootReferrer = referrerUrl?.protocol === "https:" && referrerUrl.hostname === "recruitingbypaycor.com" && referrerUrl.pathname === "/" && !referrerUrl.search && !referrerUrl.hash;
  if (!isPaycorRootReferrer && (!referrerPaycorJob || referrerPaycorJob.tenant !== context.paycor.tenant || referrerPaycorJob.requisition !== context.paycor.requisition)) return false;
  const readSingleParam = paramName => {
    const paramValues = url.searchParams.getAll(paramName);
    return paramValues.length === 1 ? paramValues[0] : null;
  };
  return readSingleParam("gnk") === "job" && readSingleParam("gni") === context.paycor.requisition && readSingleParam("gns") === "tailorit" && !url.searchParams.has("ti_id");
}
function readAdpJobIdentity(url) {
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
  const readSingleParam = paramName => {
    const paramValues = url.searchParams.getAll(paramName);
    return paramValues.length === 1 && paramValues[0] && paramValues[0].trim() === paramValues[0] ? paramValues[0] : null;
  };
  if (url.hostname === "myjobs.adp.com") {
    const tenantMatch = url.pathname.match(/^\/([a-zA-Z0-9_-]+)\/cx\/(?:job-details|app)$/);
    const reqId = readSingleParam("reqId");
    return tenantMatch && reqId && /^\d+$/.test(reqId) ? {
      tenant: tenantMatch[1],
      requisition: reqId
    } : null;
  }
  if (url.hostname === "recruiting.adp.com" && url.pathname === "/srccar/public/nghome.guid") {
    const tenant = readSingleParam("ncsp");
    const requisition = readSingleParam("r");
    return tenant && /^[a-zA-Z0-9_-]+$/.test(tenant) && requisition && /^\d+$/.test(requisition) && readSingleParam("_reqID") === requisition ? {
      tenant,
      requisition
    } : null;
  }
  return null;
}
export function setTabJobIdForTab({
  tabId,
  jobId,
  pageUrl,
  recoveryRevision,
  now = Date.now()
}: Record<string, any>) {
  if (!Number.isFinite(tabId) || recoveryRevision && tabJobIdRecoveryStates.get(tabId)?.revision !== recoveryRevision) return false;
  const normalizedJobId = function (rawJobId) {
    if (rawJobId == null) return null;
    const trimmedJobId = String(rawJobId).trim();
    return trimmedJobId || null;
  }(jobId);
  const parsedUrl = parseHttpUrl(pageUrl);
  if (!normalizedJobId || !parsedUrl) {
    logAdpTabContext("set", tabId, pageUrl, "invalid_input");
    return false;
  }
  resetTabJobIdRecoveryRevision(tabId);
  const googleApplication = readGoogleApplicationIdentity(parsedUrl);
  const oracleIdentity = readOracleJobIdentity(parsedUrl);
  const workdayIdentity = readWorkdayJobIdentity(parsedUrl);
  if (isWorkdayCareerHost(parsedUrl.hostname) && !workdayIdentity) return false;
  const taleoJob = readTaleoCwsV2Job(parsedUrl);
  const taleoJobIdParams = taleoJob && parsedUrl.searchParams.getAll("ti_id");
  const taleoApplication = taleoJob && taleoJob.page !== "thankYou" && taleoJobIdParams?.length === 1 && taleoJobIdParams[0] === normalizedJobId && !new URLSearchParams(parsedUrl.hash.slice(1)).has("ti_id") ? taleoJob.identity : undefined;
  if (parsedUrl.hostname.endsWith(".oraclecloud.com") && !oracleIdentity) {
    tabJobIdContexts.delete(tabId);
    return false;
  }
  const paycorIdentity = readPaycorJobIdentity(parsedUrl);
  if (parsedUrl.hostname === "recruitingbypaycor.com") {
    const paycorJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    if (!paycorIdentity || paycorJobIdParams.length !== 1 || paycorJobIdParams[0] !== normalizedJobId) {
      tabJobIdContexts.delete(tabId);
      return false;
    }
  }
  const adpIdentity = readAdpJobIdentity(parsedUrl);
  if (["myjobs.adp.com", "recruiting.adp.com"].includes(parsedUrl.hostname)) {
    const adpJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    const priorContext = tabJobIdContexts.get(tabId);
    if (!adpIdentity && adpJobIdParams.length === 1 && adpJobIdParams[0] === normalizedJobId && priorContext && function (intermediateUrl, existingContext, expectedJobId, currentTime) {
      if (!existingContext.adp || existingContext.jobId !== expectedJobId || currentTime < existingContext.updatedAt || currentTime - existingContext.updatedAt >= TAB_JOB_ID_TTL_MS || intermediateUrl.protocol !== "https:" || intermediateUrl.hostname !== "myjobs.adp.com" || intermediateUrl.port || intermediateUrl.username || intermediateUrl.password) return false;
      const routeMatch = intermediateUrl.pathname.match(/^\/([a-zA-Z0-9_-]+)\/(?:auth|login-redirect|legacy\/job\/(\d+))$/);
      if (!routeMatch || routeMatch[1] !== existingContext.adp.tenant) return false;
      const hashParams = new URLSearchParams(intermediateUrl.hash.slice(1));
      if (routeMatch[2] && routeMatch[2] !== existingContext.adp.requisition) return false;
      for (const paramName of ["reqId", "r", "_reqID"]) {
        const paramValues = [...intermediateUrl.searchParams.getAll(paramName), ...hashParams.getAll(paramName)];
        if (paramValues.length > 1 || paramValues.length === 1 && paramValues[0] !== existingContext.adp.requisition) return false;
      }
      return !hashParams.has("ti_id");
    }(parsedUrl, priorContext, normalizedJobId, now)) {
      logAdpTabContext("set", tabId, pageUrl, "preserved_intermediate");
      return true;
    }
    if (!adpIdentity || adpJobIdParams.length !== 1 || adpJobIdParams[0] !== normalizedJobId) {
      logAdpTabContext("set", tabId, pageUrl, adpIdentity ? "invalid_job_id_cleared" : "invalid_job_route_cleared");
      tabJobIdContexts.delete(tabId);
      return false;
    }
  }
  logAdpTabContext("set", tabId, pageUrl, adpIdentity ? "bound_exact_job" : "replaced_by_other_host");
  tabJobIdContexts.set(tabId, {
    ...(adpIdentity ? {
      adp: adpIdentity
    } : {}),
    ...(paycorIdentity ? {
      paycor: paycorIdentity
    } : {}),
    ...(googleApplication ? {
      googleApplication
    } : {}),
    ...(oracleIdentity ? {
      oracle: oracleIdentity
    } : {}),
    ...(workdayIdentity ? {
      workday: workdayIdentity
    } : {}),
    ...(taleoApplication ? {
      taleoApplication
    } : {}),
    host: parsedUrl.hostname.toLowerCase(),
    jobId: normalizedJobId,
    pathname: normalizePathname(parsedUrl.pathname),
    updatedAt: now
  });
  return true;
}
export function bindTabJobIdFromUrl({
  tabId,
  pageUrl,
  now = Date.now()
}) {
  const jobId = extractJobIdFromUrl(pageUrl);
  logAdpTabContext("bind", tabId, pageUrl, jobId ? "job_id_present" : "no_job_id_no_change");
  return !!jobId && setTabJobIdForTab({
    tabId,
    jobId,
    pageUrl,
    now
  });
}
export function getTabJobIdForTab({
  tabId,
  currentUrl,
  referrer,
  requireSamePath = false,
  now = Date.now()
}) {
  var contextHost;
  const context = tabJobIdContexts.get(tabId);
  if (!context) {
    logAdpTabContext("get", tabId, currentUrl, "no_context");
    return null;
  }
  if (now < context.updatedAt || now - context.updatedAt >= TAB_JOB_ID_TTL_MS) {
    logAdpTabContext("get", tabId, currentUrl, "expired_context_cleared");
    tabJobIdContexts.delete(tabId);
    return null;
  }
  const parsedUrl = parseHttpUrl(currentUrl);
  if (!parsedUrl) return null;
  if (isTaleoCwsV2VoluntaryInfo(parsedUrl)) {
    const taleoJob = readTaleoCwsV2Job(parsedUrl);
    const taleoJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    return taleoJob?.identity !== context.taleoApplication || !context.taleoApplication || taleoJobIdParams.length > 1 || taleoJobIdParams.length === 1 && taleoJobIdParams[0] !== context.jobId || new URLSearchParams(parsedUrl.hash.slice(1)).has("ti_id") || requireSamePath && parsedUrl.pathname !== context.pathname ? null : context.jobId;
  }
  const currentHost = parsedUrl.hostname.toLowerCase();
  if (TAILORIT_DOMAINS.some(domain => isDomainMatch(currentHost, domain))) return null;
  if (context.oracle || currentHost.endsWith(".oraclecloud.com")) {
    const oracleJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    return !context.oracle || readOracleJobIdentity(parsedUrl) !== context.oracle || oracleJobIdParams.length > 1 || oracleJobIdParams.length === 1 && oracleJobIdParams[0] !== context.jobId || new URLSearchParams(parsedUrl.hash.slice(1)).has("ti_id") || requireSamePath && normalizePathname(parsedUrl.pathname) !== context.pathname ? null : context.jobId;
  }
  if (context.workday || isWorkdayCareerHost(currentHost)) {
    const workdayJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    const urlJobId = extractJobIdFromUrl(parsedUrl.href);
    return !context.workday || readWorkdayJobIdentity(parsedUrl, referrer) !== context.workday || workdayJobIdParams.length > 1 || workdayJobIdParams.length === 1 && workdayJobIdParams[0] !== context.jobId || urlJobId && urlJobId !== context.jobId || new URLSearchParams(parsedUrl.hash.slice(1)).has("ti_id") || requireSamePath && normalizePathname(parsedUrl.pathname) !== context.pathname ? null : context.jobId;
  }
  if (context.googleApplication) {
    const googleApplication = readGoogleApplicationIdentity(parsedUrl);
    const googleJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    return !googleApplication || googleApplication.origin !== context.googleApplication.origin || googleApplication.applicationId !== context.googleApplication.applicationId || googleJobIdParams.length > 1 || googleJobIdParams.length === 1 && googleJobIdParams[0] !== context.jobId || new URLSearchParams(parsedUrl.hash.slice(1)).has("ti_id") || requireSamePath && normalizePathname(parsedUrl.pathname) !== context.pathname ? null : context.jobId;
  }
  if (context.paycor || currentHost === "recruitingbypaycor.com") {
    if (currentHost !== "recruitingbypaycor.com" && isPaycorTailoritRedirect(parsedUrl, referrer, context)) return context.jobId;
    const paycorIdentity = readPaycorJobIdentity(parsedUrl);
    const paycorJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    return !context.paycor || !paycorIdentity || paycorIdentity.tenant !== context.paycor.tenant || paycorIdentity.requisition !== context.paycor.requisition || paycorJobIdParams.length > 1 || paycorJobIdParams.length === 1 && paycorJobIdParams[0] !== context.jobId || requireSamePath && normalizePathname(parsedUrl.pathname) !== context.pathname ? null : context.jobId;
  }
  if (context.adp || ["myjobs.adp.com", "recruiting.adp.com"].includes(currentHost)) {
    const adpIdentity = readAdpJobIdentity(parsedUrl);
    const adpJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    return !context.adp || !adpIdentity || adpIdentity.tenant !== context.adp.tenant || adpIdentity.requisition !== context.adp.requisition || adpJobIdParams.length > 1 || adpJobIdParams.length === 1 && adpJobIdParams[0] !== context.jobId || requireSamePath && normalizePathname(parsedUrl.pathname) !== context.pathname ? (logAdpTabContext("get", tabId, currentUrl, context.adp ? adpIdentity ? adpIdentity.tenant !== context.adp.tenant ? "tenant_mismatch" : adpIdentity.requisition !== context.adp.requisition ? "requisition_mismatch" : adpJobIdParams.length > 1 || adpJobIdParams.length === 1 && adpJobIdParams[0] !== context.jobId ? "job_id_conflict" : "path_mismatch" : "invalid_job_route" : "prior_not_adp"), null) : (logAdpTabContext("get", tabId, currentUrl, "restored_exact_job"), context.jobId);
  }
  return (contextHost = context.host, !(isDomainMatch(currentHost, contextHost) || isDomainMatch(contextHost, currentHost) || EQUIVALENT_HOST_GROUPS.some(hostGroup => matchesAnyDomain(currentHost, hostGroup) && matchesAnyDomain(contextHost, hostGroup))) || requireSamePath && normalizePathname(parsedUrl.pathname) !== context.pathname) ? null : context.jobId;
}
export function clearTabJobIdForTab(tabId) {
  tabJobIdContexts.delete(tabId);
  tabJobIdRecoveryStates.delete(tabId);
}
export function clearAllTabJobIds() {
  tabJobIdContexts.clear();
  tabJobIdRecoveryStates.clear();
}
