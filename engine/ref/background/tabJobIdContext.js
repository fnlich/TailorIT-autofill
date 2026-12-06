var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "TAB_JOB_ID_TTL_MS", () => TAB_JOB_ID_TTL_MS),
  parcelHelpers.export(
    exports,
    "captureTabJobIdRecoveryRevision",
    () => captureTabJobIdRecoveryRevision
  ),
  parcelHelpers.export(
    exports,
    "advanceTabJobIdRecoveryNavigation",
    () => advanceTabJobIdRecoveryNavigation
  ),
  parcelHelpers.export(exports, "setTabJobIdForTab", () => setTabJobIdForTab),
  parcelHelpers.export(exports, "bindTabJobIdFromUrl", () => bindTabJobIdFromUrl),
  parcelHelpers.export(exports, "getTabJobIdForTab", () => getTabJobIdForTab),
  parcelHelpers.export(exports, "clearTabJobIdForTab", () => clearTabJobIdForTab),
  parcelHelpers.export(exports, "clearAllTabJobIds", () => clearAllTabJobIds);
var _taleoCwsV2Job = require("~core/taleo-cws-v2-job"),
  _utils = require("~core/utils"),
  _workdayJobId = require("~core/workday-job-id"),
  _jobId = require("~utils/job-id");
let TAB_JOB_ID_TTL_MS = 18e5, tabJobIdContexts = new Map;
function readOracleJobIdentity(url) {
  if ("https:" !== url.protocol || !url.hostname.endsWith(".oraclecloud.com")) return null;
  let match = /^\/hcmUI\/CandidateExperience\/([^/]+)(?:\/sites\/([^/]+))?\/(?:job|jobs\/preview)\/([^/]+)(?:\/(?:apply|easy-apply)(?:\/.*)?|\/?)$/.exec(url.pathname);
  return match ? `${url.origin}/${match[1]}/${match[2] || "jobsearch"}/${match[3]}` : null
}
let tabJobIdRecoveryStates = new Map;
function captureTabJobIdRecoveryRevision({ tabId: tabId, pageUrl: pageUrl, frameId: frameId = 0 }) {
  let recoveryState = tabJobIdRecoveryStates.get(tabId);
  return (!recoveryState || recoveryState.sourceUrl && recoveryState.sourceUrl !== pageUrl)
    && (recoveryState = { revision: {} },
      tabJobIdRecoveryStates.set(tabId, recoveryState)),
    recoveryState.sourceUrl = pageUrl,
    recoveryState.frameId = frameId,
    recoveryState.revision
}
function resetTabJobIdRecoveryRevision(tabId) {
  tabJobIdRecoveryStates.set(tabId, { revision: {} })
}
function advanceTabJobIdRecoveryNavigation({ tabId: tabId, frameId: frameId, pageUrl: pageUrl }) {
  let recoveryState = tabJobIdRecoveryStates.get(tabId),
    sourceUrl = parseHttpUrl(recoveryState?.sourceUrl),
    navigatedUrl = parseHttpUrl(pageUrl),
    sourcePaycorJob = sourceUrl && readPaycorJobIdentity(sourceUrl);
  if (0 === frameId
    && recoveryState?.frameId === 0
    && !recoveryState.preservedPaycorRedirect
    && sourceUrl
    && navigatedUrl
    && sourcePaycorJob
    && isPaycorTailoritRedirect(navigatedUrl, sourceUrl.href, { paycor: sourcePaycorJob })) {
    recoveryState.preservedPaycorRedirect = true;
    return
  }
  resetTabJobIdRecoveryRevision(tabId)
}
let EQUIVALENT_HOST_GROUPS = [
    ["jobs.intuit.com", "intuit.avature.net", "intuit-quiz.app.intuit.com"],
    ["ultipro.com", "ultipro.ca", "rec.pro.ukg.net"]
  ],
  TAILORIT_DOMAINS = ["tailorit.org", "tailorit-inter.com"];
function parseHttpUrl(rawUrl) {
  if (!rawUrl) return null;
  try {
    let parsedUrl = new URL(rawUrl);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) return null;
    return parsedUrl
  } catch {
    return null
  }
}
function logAdpTabContext(eventName, tabId, pageUrl, reason) {
  let parsedUrl = parseHttpUrl(pageUrl),
    priorContext = tabJobIdContexts.get(tabId);
  if (!priorContext?.adp && !["myjobs.adp.com", "recruiting.adp.com"].includes(parsedUrl?.hostname ?? "")) return;
  let sanitizedPath = parsedUrl?.hostname === "recruiting.adp.com" && "/srccar/public/nghome.guid" === parsedUrl.pathname
    ? "/srccar/public/nghome.guid"
    : parsedUrl?.hostname === "myjobs.adp.com"
      && /^\/[a-zA-Z0-9_-]+\/(?:cx\/job-details|cx\/app|auth|login-redirect|legacy\/job\/\d+)$/.test(parsedUrl.pathname)
      ? parsedUrl.pathname.replace(/^\/[^/]+/, "/:tenant").replace(/\/job\/\d+$/, "/job/:req")
      : "other";
  console.info("[adp-attribution] tab context", {
    event: eventName,
    tabId: tabId,
    path: sanitizedPath,
    hasPriorContext: !!priorContext,
    hasPriorAdpContext: !!priorContext?.adp,
    reason: reason
  })
}
function normalizePathname(pathname) {
  let trimmedPathname = pathname.replace(/\/+$/, "");
  return trimmedPathname || "/"
}
function readGoogleApplicationIdentity(url) {
  if ("https:" !== url.protocol
    || !["www.google.com", "google.com"].includes(url.hostname)
    || url.port
    || url.username
    || url.password)
    return null;
  let match = url.pathname.match(/^\/about\/careers\/applications\/(?:u\/\d+\/)?apply\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/[a-z][a-z0-9_-]*)?\/?$/i);
  return match ? { origin: url.origin, applicationId: match[1].toLowerCase() } : null
}
function readPaycorJobIdentity(url) {
  if ("https:" !== url.protocol
    || "recruitingbypaycor.com" !== url.hostname
    || url.port
    || url.username
    || url.password
    || !/^\/career\/(?:JobIntroduction|SubmitResume|SubmitQuestionnaire|ShowVevraaForm|SubmitVevraaForm)\.action$/.test(url.pathname)
    || new URLSearchParams(url.hash.slice(1)).has("ti_id"))
    return null;
  let readSingleParam = paramName => {
      let paramValues = url.searchParams.getAll(paramName);
      return 1 === paramValues.length && /^[A-Za-z0-9_-]+$/.test(paramValues[0]) ? paramValues[0] : null
    },
    clientId = readSingleParam("clientId"),
    requisitionId = readSingleParam("id");
  return clientId && requisitionId ? { tenant: clientId, requisition: requisitionId } : null
}
function isPaycorTailoritRedirect(url, referrer, context) {
  if (!context.paycor || "https:" !== url.protocol) return false;
  let referrerUrl = parseHttpUrl(referrer),
    referrerPaycorJob = referrerUrl && readPaycorJobIdentity(referrerUrl),
    isPaycorRootReferrer = referrerUrl?.protocol === "https:"
      && "recruitingbypaycor.com" === referrerUrl.hostname
      && "/" === referrerUrl.pathname
      && !referrerUrl.search
      && !referrerUrl.hash;
  if (!isPaycorRootReferrer
    && (!referrerPaycorJob
      || referrerPaycorJob.tenant !== context.paycor.tenant
      || referrerPaycorJob.requisition !== context.paycor.requisition)) return false;
  let readSingleParam = paramName => {
    let paramValues = url.searchParams.getAll(paramName);
    return 1 === paramValues.length ? paramValues[0] : null
  };
  return "job" === readSingleParam("gnk")
    && readSingleParam("gni") === context.paycor.requisition
    && "tailorit" === readSingleParam("gns")
    && !url.searchParams.has("ti_id")
}
function readAdpJobIdentity(url) {
  if ("https:" !== url.protocol || url.port || url.username || url.password) return null;
  let readSingleParam = paramName => {
    let paramValues = url.searchParams.getAll(paramName);
    return 1 === paramValues.length && paramValues[0] && paramValues[0].trim() === paramValues[0] ? paramValues[0] : null
  };
  if ("myjobs.adp.com" === url.hostname) {
    let tenantMatch = url.pathname.match(/^\/([a-zA-Z0-9_-]+)\/cx\/(?:job-details|app)$/),
      reqId = readSingleParam("reqId");
    return tenantMatch && reqId && /^\d+$/.test(reqId) ? { tenant: tenantMatch[1], requisition: reqId } : null
  }
  if ("recruiting.adp.com" === url.hostname && "/srccar/public/nghome.guid" === url.pathname) {
    let tenant = readSingleParam("ncsp"),
      requisition = readSingleParam("r");
    return tenant
      && /^[a-zA-Z0-9_-]+$/.test(tenant)
      && requisition
      && /^\d+$/.test(requisition)
      && readSingleParam("_reqID") === requisition
      ? { tenant: tenant, requisition: requisition }
      : null
  }
  return null
}
function setTabJobIdForTab({
  tabId: tabId,
  jobId: jobId,
  pageUrl: pageUrl,
  recoveryRevision: recoveryRevision,
  now: now = Date.now()
}) {
  if (!Number.isFinite(tabId) || recoveryRevision && tabJobIdRecoveryStates.get(tabId)?.revision !== recoveryRevision) return false;
  let normalizedJobId = function (rawJobId) {
      if (null == rawJobId) return null;
      let trimmedJobId = String(rawJobId).trim();
      return trimmedJobId || null
    }(jobId),
    parsedUrl = parseHttpUrl(pageUrl);
  if (!normalizedJobId || !parsedUrl) return logAdpTabContext("set", tabId, pageUrl, "invalid_input"), false;
  resetTabJobIdRecoveryRevision(tabId);
  let googleApplication = readGoogleApplicationIdentity(parsedUrl),
    oracleIdentity = readOracleJobIdentity(parsedUrl),
    workdayIdentity = (0, _workdayJobId.readWorkdayJobIdentity)(parsedUrl);
  if ((0, _workdayJobId.isWorkdayCareerHost)(parsedUrl.hostname) && !workdayIdentity) return false;
  let taleoJob = (0, _taleoCwsV2Job.readTaleoCwsV2Job)(parsedUrl),
    taleoJobIdParams = taleoJob && parsedUrl.searchParams.getAll("ti_id"),
    taleoApplication = taleoJob
      && "thankYou" !== taleoJob.page
      && taleoJobIdParams?.length === 1
      && taleoJobIdParams[0] === normalizedJobId
      && !new URLSearchParams(parsedUrl.hash.slice(1)).has("ti_id")
      ? taleoJob.identity
      : undefined;
  if (parsedUrl.hostname.endsWith(".oraclecloud.com") && !oracleIdentity) return tabJobIdContexts.delete(tabId), false;
  let paycorIdentity = readPaycorJobIdentity(parsedUrl);
  if ("recruitingbypaycor.com" === parsedUrl.hostname) {
    let paycorJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    if (!paycorIdentity || 1 !== paycorJobIdParams.length || paycorJobIdParams[0] !== normalizedJobId) return tabJobIdContexts.delete(tabId), false
  }
  let adpIdentity = readAdpJobIdentity(parsedUrl);
  if (["myjobs.adp.com", "recruiting.adp.com"].includes(parsedUrl.hostname)) {
    let adpJobIdParams = parsedUrl.searchParams.getAll("ti_id"),
      priorContext = tabJobIdContexts.get(tabId);
    if (!adpIdentity
      && 1 === adpJobIdParams.length
      && adpJobIdParams[0] === normalizedJobId
      && priorContext
      && function (intermediateUrl, existingContext, expectedJobId, currentTime) {
        if (!existingContext.adp
          || existingContext.jobId !== expectedJobId
          || currentTime < existingContext.updatedAt
          || currentTime - existingContext.updatedAt >= TAB_JOB_ID_TTL_MS
          || "https:" !== intermediateUrl.protocol
          || "myjobs.adp.com" !== intermediateUrl.hostname
          || intermediateUrl.port
          || intermediateUrl.username
          || intermediateUrl.password)
          return false;
        let routeMatch = intermediateUrl.pathname.match(/^\/([a-zA-Z0-9_-]+)\/(?:auth|login-redirect|legacy\/job\/(\d+))$/);
        if (!routeMatch || routeMatch[1] !== existingContext.adp.tenant) return false;
        let hashParams = new URLSearchParams(intermediateUrl.hash.slice(1));
        if (routeMatch[2] && routeMatch[2] !== existingContext.adp.requisition) return false;
        for (let paramName of ["reqId", "r", "_reqID"]) {
          let paramValues = [...intermediateUrl.searchParams.getAll(paramName), ...hashParams.getAll(paramName)];
          if (paramValues.length > 1 || 1 === paramValues.length && paramValues[0] !== existingContext.adp.requisition) return false
        }
        return !hashParams.has("ti_id")
      }(
        parsedUrl,
        priorContext,
        normalizedJobId,
        now
      ))
      return logAdpTabContext("set", tabId, pageUrl, "preserved_intermediate"),
        true;
    if (!adpIdentity || 1 !== adpJobIdParams.length || adpJobIdParams[0] !== normalizedJobId)
      return logAdpTabContext(
        "set",
        tabId,
        pageUrl,
        adpIdentity ? "invalid_job_id_cleared" : "invalid_job_route_cleared"
      ),
        tabJobIdContexts.delete(tabId),
        false
  }
  return logAdpTabContext(
    "set",
    tabId,
    pageUrl,
    adpIdentity ? "bound_exact_job" : "replaced_by_other_host"
  ),
    tabJobIdContexts.set(tabId, {
      ...adpIdentity ? { adp: adpIdentity } : {},
      ...paycorIdentity ? { paycor: paycorIdentity } : {},
      ...googleApplication ? { googleApplication: googleApplication } : {},
      ...oracleIdentity ? { oracle: oracleIdentity } : {},
      ...workdayIdentity ? { workday: workdayIdentity } : {},
      ...taleoApplication ? { taleoApplication: taleoApplication } : {},
      host: parsedUrl.hostname.toLowerCase(),
      jobId: normalizedJobId,
      pathname: normalizePathname(parsedUrl.pathname),
      updatedAt: now
    }),
    true
}
function bindTabJobIdFromUrl({ tabId: tabId, pageUrl: pageUrl, now: now = Date.now() }) {
  let jobId = (0, _jobId.extractJobIdFromUrl)(pageUrl);
  return logAdpTabContext("bind", tabId, pageUrl, jobId ? "job_id_present" : "no_job_id_no_change"),
    !!jobId && setTabJobIdForTab({ tabId: tabId, jobId: jobId, pageUrl: pageUrl, now: now })
}
function getTabJobIdForTab({
  tabId: tabId,
  currentUrl: currentUrl,
  referrer: referrer,
  requireSamePath: requireSamePath = false,
  now: now = Date.now()
}) {
  var contextHost;
  let context = tabJobIdContexts.get(tabId);
  if (!context) return logAdpTabContext("get", tabId, currentUrl, "no_context"), null;
  if (now < context.updatedAt || now - context.updatedAt >= TAB_JOB_ID_TTL_MS)
    return logAdpTabContext("get", tabId, currentUrl, "expired_context_cleared"),
      tabJobIdContexts.delete(tabId),
      null;
  let parsedUrl = parseHttpUrl(currentUrl);
  if (!parsedUrl) return null;
  if ((0, _taleoCwsV2Job.isTaleoCwsV2VoluntaryInfo)(parsedUrl)) {
    let taleoJob = (0, _taleoCwsV2Job.readTaleoCwsV2Job)(parsedUrl),
      taleoJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    return taleoJob?.identity !== context.taleoApplication
      || !context.taleoApplication
      || taleoJobIdParams.length > 1
      || 1 === taleoJobIdParams.length && taleoJobIdParams[0] !== context.jobId
      || new URLSearchParams(parsedUrl.hash.slice(1)).has("ti_id")
      || requireSamePath && parsedUrl.pathname !== context.pathname
      ? null
      : context.jobId
  }
  let currentHost = parsedUrl.hostname.toLowerCase();
  if (TAILORIT_DOMAINS.some(domain => (0, _utils.isDomainMatch)(currentHost, domain))) return null;
  if (context.oracle || currentHost.endsWith(".oraclecloud.com")) {
    let oracleJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    return !context.oracle
      || readOracleJobIdentity(parsedUrl) !== context.oracle
      || oracleJobIdParams.length > 1
      || 1 === oracleJobIdParams.length && oracleJobIdParams[0] !== context.jobId
      || new URLSearchParams(parsedUrl.hash.slice(1)).has("ti_id")
      || requireSamePath && normalizePathname(parsedUrl.pathname) !== context.pathname
      ? null
      : context.jobId
  }
  if (context.workday || (0, _workdayJobId.isWorkdayCareerHost)(currentHost)) {
    let workdayJobIdParams = parsedUrl.searchParams.getAll("ti_id"),
      urlJobId = (0, _jobId.extractJobIdFromUrl)(parsedUrl.href);
    return !context.workday
      || (0, _workdayJobId.readWorkdayJobIdentity)(parsedUrl, referrer) !== context.workday
      || workdayJobIdParams.length > 1
      || 1 === workdayJobIdParams.length && workdayJobIdParams[0] !== context.jobId
      || urlJobId && urlJobId !== context.jobId
      || new URLSearchParams(parsedUrl.hash.slice(1)).has("ti_id")
      || requireSamePath && normalizePathname(parsedUrl.pathname) !== context.pathname
      ? null
      : context.jobId
  }
  if (context.googleApplication) {
    let googleApplication = readGoogleApplicationIdentity(parsedUrl),
      googleJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    return !googleApplication
      || googleApplication.origin !== context.googleApplication.origin
      || googleApplication.applicationId !== context.googleApplication.applicationId
      || googleJobIdParams.length > 1
      || 1 === googleJobIdParams.length && googleJobIdParams[0] !== context.jobId
      || new URLSearchParams(parsedUrl.hash.slice(1)).has("ti_id")
      || requireSamePath && normalizePathname(parsedUrl.pathname) !== context.pathname
      ? null
      : context.jobId
  }
  if (context.paycor || "recruitingbypaycor.com" === currentHost) {
    if ("recruitingbypaycor.com" !== currentHost && isPaycorTailoritRedirect(parsedUrl, referrer, context)) return context.jobId;
    let paycorIdentity = readPaycorJobIdentity(parsedUrl),
      paycorJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    return !context.paycor
      || !paycorIdentity
      || paycorIdentity.tenant !== context.paycor.tenant
      || paycorIdentity.requisition !== context.paycor.requisition
      || paycorJobIdParams.length > 1
      || 1 === paycorJobIdParams.length && paycorJobIdParams[0] !== context.jobId
      || requireSamePath && normalizePathname(parsedUrl.pathname) !== context.pathname
      ? null
      : context.jobId
  }
  if (context.adp || ["myjobs.adp.com", "recruiting.adp.com"].includes(currentHost)) {
    let adpIdentity = readAdpJobIdentity(parsedUrl),
      adpJobIdParams = parsedUrl.searchParams.getAll("ti_id");
    return !context.adp
      || !adpIdentity
      || adpIdentity.tenant !== context.adp.tenant
      || adpIdentity.requisition !== context.adp.requisition
      || adpJobIdParams.length > 1
      || 1 === adpJobIdParams.length && adpJobIdParams[0] !== context.jobId
      || requireSamePath && normalizePathname(parsedUrl.pathname) !== context.pathname
      ? (logAdpTabContext(
        "get",
        tabId,
        currentUrl,
        context.adp
          ? adpIdentity
            ? adpIdentity.tenant !== context.adp.tenant
              ? "tenant_mismatch"
              : adpIdentity.requisition !== context.adp.requisition
                ? "requisition_mismatch"
                : adpJobIdParams.length > 1 || 1 === adpJobIdParams.length && adpJobIdParams[0] !== context.jobId
                  ? "job_id_conflict"
                  : "path_mismatch"
            : "invalid_job_route"
          : "prior_not_adp"
      ),
        null)
      : (logAdpTabContext("get", tabId, currentUrl, "restored_exact_job"),
        context.jobId)
  }
  return (contextHost = context.host,
    !((0, _utils.isDomainMatch)(currentHost, contextHost)
        || (0, _utils.isDomainMatch)(contextHost, currentHost)
        || EQUIVALENT_HOST_GROUPS.some(hostGroup => (0, _utils.matchesAnyDomain)(currentHost, hostGroup) && (0, _utils.matchesAnyDomain)(contextHost, hostGroup)))
      || requireSamePath && normalizePathname(parsedUrl.pathname) !== context.pathname)
    ? null
    : context.jobId
}
function clearTabJobIdForTab(tabId) {
  tabJobIdContexts.delete(tabId),
    tabJobIdRecoveryStates.delete(tabId)
}
function clearAllTabJobIds() {
  tabJobIdContexts.clear(), tabJobIdRecoveryStates.clear()
}
