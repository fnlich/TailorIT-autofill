var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "matchesCatsoneApplicationSender",
    () => matchesCatsoneApplicationSender
  ),
  parcelHelpers.export(exports, "ATS_SUBMISSION_SITES", () => ATS_SUBMISSION_SITES),
  parcelHelpers.export(exports, "ATS_SUBMISSION_TTL_MS", () => ATS_SUBMISSION_TTL_MS),
  parcelHelpers.export(
    exports,
    "matchesTaleoCwsV2Submission",
    () => matchesTaleoCwsV2Submission
  ),
  parcelHelpers.export(
    exports,
    "matchesVizientApplicationSender",
    () => matchesVizientApplicationSender
  ),
  parcelHelpers.export(
    exports,
    "isSameDayforceApplicationUrl",
    () => isSameDayforceApplicationUrl
  ),
  parcelHelpers.export(
    exports,
    "isSameMyWorkdayApplicationUrl",
    () => isSameMyWorkdayApplicationUrl
  ),
  parcelHelpers.export(
    exports,
    "isSameWorkableApplicationUrl",
    () => isSameWorkableApplicationUrl
  ),
  parcelHelpers.export(
    exports,
    "isSameRecruiteeApplicationUrl",
    () => isSameRecruiteeApplicationUrl
  ),
  parcelHelpers.export(
    exports,
    "rememberRecruiteeSubmissionUrl",
    () => rememberRecruiteeSubmissionUrl
  ),
  parcelHelpers.export(
    exports,
    "resolveRecruiteeSubmissionUrl",
    () => resolveRecruiteeSubmissionUrl
  ),
  parcelHelpers.export(
    exports,
    "isSameSmartRecruitersApplicationUrl",
    () => isSameSmartRecruitersApplicationUrl
  ),
  parcelHelpers.export(exports, "getDoverSubmissionIdentity", () => getDoverSubmissionIdentity),
  parcelHelpers.export(
    exports,
    "isDoverSubmissionConfirmationUrl",
    () => isDoverSubmissionConfirmationUrl
  ),
  parcelHelpers.export(
    exports,
    "isWorkforceNowConfirmationUrl",
    () => isWorkforceNowConfirmationUrl
  ),
  parcelHelpers.export(exports, "isAdpMyJobsConfirmationUrl", () => isAdpMyJobsConfirmationUrl),
  parcelHelpers.export(
    exports,
    "HUBSPOT_SUBMISSION_RECEIPT_PATH",
    () => HUBSPOT_SUBMISSION_RECEIPT_PATH
  ),
  parcelHelpers.export(
    exports,
    "getWalmartApplicationGroupId",
    () => getWalmartApplicationGroupId
  ),
  parcelHelpers.export(
    exports,
    "getWalmartAssessmentGroupId",
    () => getWalmartAssessmentGroupId
  ),
  parcelHelpers.export(
    exports,
    "isAtsSubmissionConfirmationUrl",
    () => isAtsSubmissionConfirmationUrl
  ),
  parcelHelpers.export(
    exports,
    "isSameClearcompanyApplicationUrl",
    () => isSameClearcompanyApplicationUrl
  ),
  parcelHelpers.export(
    exports,
    "matchesClearcompanySubmissionSender",
    () => matchesClearcompanySubmissionSender
  ),
  parcelHelpers.export(
    exports,
    "rememberClearcompanySubmissionUrl",
    () => rememberClearcompanySubmissionUrl
  ),
  parcelHelpers.export(
    exports,
    "resolveClearcompanySubmissionUrl",
    () => resolveClearcompanySubmissionUrl
  );
var _paycorSubmissionAttribution = require("./paycor-submission-attribution"),
  _brassringSubmissionNetwork = require("./brassring-submission-network"),
  _icimsSubmissionAttribution = require("./icims-submission-attribution"),
  _oraclecloudSubmissionAttribution = require("./oraclecloud-submission-attribution"),
  _taleoCwsV2Job = require("./taleo-cws-v2-job");
function matchesCatsoneApplicationSender(senderUrl, pageUrl) {
  if ("https:" !== senderUrl.protocol
    || !/(^|\.)catsone\.com$/.test(senderUrl.hostname)
    || senderUrl.origin !== pageUrl.origin
    || senderUrl.username
    || senderUrl.password
    || pageUrl.username
    || pageUrl.password)
    return false;
  let senderMatch = senderUrl.pathname.match(/^\/careers\/(\d+)(?:-[^/]+)?\/jobs\/(\d+)(?:-[^/]+)?\/apply\/?$/),
    pageMatch = pageUrl.pathname.match(/^\/careers\/(\d+)(?:-[^/]+)?\/jobs\/(\d+)(?:-[^/]+)?(?:\/apply)?\/?$/);
  return !!(senderMatch && pageMatch && senderMatch[1] === pageMatch[1] && senderMatch[2] === pageMatch[2])
}
let ATS_SUBMISSION_SITES = [
    "paycor", "okta", "taleo", "icims", "successfactors", "brassring", "oraclecloud", "zohorecruit-v2",
    "adp-myjobs", "dover", "adp-workforcenow", "jobvite", "jobdiva", "avature", "careerplug", "phenom",
    "gem", "dayforce", "eightfold", "paylocity", "ycombinator", "careerstoasttab", "jacobs",
    "hrmdirect", "paycomonline", "isolved", "bytedance", "tiktok", "jobscore", "teamtailor",
    "trinethire", "jazzhr", "tesla", "recruitee", "gohire", "greenhouse", "lever", "ashby", "bamboohr",
    "breezy", "careers-page", "careers-withwaymo", "comeet", "catsone", "pinpointhq", "workable",
    "polymer", "freshteam", "smartrecruiters", "gusto", "hiringthing", "hubspot", "kula",
    "metacareers", "myworkday", "personio", "recruiterflow", "ripplehire", "rippling", "trakstar",
    "walmart", "ultipro", "xcompany", "zohorecruit"
  ],
  ATS_SUBMISSION_TTL_MS = 3e5;
function matchesTaleoCwsV2Submission(sourceUrl, targetHref, expectedPage) {
  try {
    let sourceJob = (0, _taleoCwsV2Job.readTaleoCwsV2Job)(sourceUrl),
      targetJob = (0, _taleoCwsV2Job.readTaleoCwsV2Job)(new URL(targetHref));
    return sourceJob?.page === "applyRequisition"
      && targetJob?.identity === sourceJob.identity
      && (!expectedPage || targetJob.page === expectedPage)
  } catch {
    return false
  }
}
function matchesVizientApplicationSender(senderUrl, pageUrl) {
  if ("https://careers.vizientinc.com" !== senderUrl.origin
    || pageUrl.origin !== senderUrl.origin
    || senderUrl.username
    || senderUrl.password
    || pageUrl.username
    || pageUrl.password
    || senderUrl.hash
    || pageUrl.hash
    || !/^\/careers\/apply\/?$/.test(senderUrl.pathname))
    return false;
  let senderPids = senderUrl.searchParams.getAll("pid"),
    pagePids = pageUrl.searchParams.getAll("pid"),
    senderJrIds = senderUrl.searchParams.getAll("ti_id"),
    pageJrIds = pageUrl.searchParams.getAll("ti_id");
  return 1 === senderPids.length
    && /^\d+$/.test(senderPids[0])
    && pageUrl.pathname.replace(/\/$/, "") === `/careers/job/${senderPids[0]}`
    && (0 === pagePids.length || 1 === pagePids.length && pagePids[0] === senderPids[0])
    && 1 === senderJrIds.length
    && !!senderJrIds[0]
    && senderJrIds[0].trim() === senderJrIds[0]
    && 1 === pageJrIds.length
    && pageJrIds[0] === senderJrIds[0]
}
function isSameDayforceApplicationUrl(applicationUrl, otherUrl) {
  let getJobPath = url => url.pathname.match(/^(?:\/[a-z]{2}-[A-Za-z]{2})?(\/[^/]+\/[^/]+\/jobs\/\d+)(?:\/apply(?:\/manualApplication)?)?\/?$/)?.[1];
  return "https:" === applicationUrl.protocol
    && "jobs.dayforcehcm.com" === applicationUrl.hostname
    && applicationUrl.origin === otherUrl.origin
    && !applicationUrl.port
    && !applicationUrl.username
    && !applicationUrl.password
    && !otherUrl.username
    && !otherUrl.password
    && !!(getJobPath(applicationUrl) && getJobPath(applicationUrl) === getJobPath(otherUrl))
}
function isSameMyWorkdayApplicationUrl(applicationUrl, otherUrl) {
  if (applicationUrl.origin !== otherUrl.origin
    || "https:" !== applicationUrl.protocol
    || !/(^|\.)myworkday(jobs(?:-impl)?|site)?\.com$/.test(applicationUrl.hostname))
    return false;
  let getJobPath = url => {
    let jobPathMatch = url.pathname.replace(/\/$/, "").match(/^(.*\/job\/.+?)(?:\/apply(?:\/[^/]+)?)?$/);
    return jobPathMatch?.[1]
  };
  return !!(getJobPath(applicationUrl) && getJobPath(applicationUrl) === getJobPath(otherUrl))
}
function isSameWorkableApplicationUrl(applicationUrl, otherUrl) {
  let getJobPath = url => url.pathname.match(/^(\/[^/]+\/j\/[^/]+)(?:\/apply)?\/?$/)?.[1];
  return "https:" === applicationUrl.protocol
    && "apply.workable.com" === applicationUrl.hostname
    && applicationUrl.origin === otherUrl.origin
    && !!(getJobPath(applicationUrl) && getJobPath(applicationUrl) === getJobPath(otherUrl))
}
function isSameRecruiteeApplicationUrl(applicationUrl, otherUrl) {
  let getOfferPath = url => url.pathname.match(/^(.*\/o\/[^/]+)(?:\/c\/new)?\/?$/)?.[1];
  return "https:" === applicationUrl.protocol
    && applicationUrl.origin === otherUrl.origin
    && !!(getOfferPath(applicationUrl) && getOfferPath(applicationUrl) === getOfferPath(otherUrl))
}
function rememberRecruiteeSubmissionUrl(pageDocument, submissionUrl) {
  let documentState = pageDocument;
  try {
    let parsedUrl = new URL(submissionUrl);
    if (parsedUrl.href !== pageDocument.defaultView?.location.href) return;
    let jrIds = parsedUrl.searchParams.getAll("ti_id");
    if (!jrIds.length) return;
    let storedUrl = documentState.__tailoritRecruiteeSubmissionUrl;
    if (!isSameRecruiteeApplicationUrl(parsedUrl, parsedUrl)
      || 1 !== jrIds.length
      || !jrIds[0]?.trim()
      || jrIds[0] !== jrIds[0].trim()
      || storedUrl && new URL(storedUrl).searchParams.get("ti_id") !== jrIds[0]) {
      delete documentState.__tailoritRecruiteeSubmissionUrl;
      return
    }
    documentState.__tailoritRecruiteeSubmissionUrl = parsedUrl.href
  } catch {
    delete documentState.__tailoritRecruiteeSubmissionUrl
  }
}
function resolveRecruiteeSubmissionUrl(pageDocument, currentUrl) {
  let documentState = pageDocument;
  try {
    let parsedUrl = new URL(currentUrl);
    if (parsedUrl.href !== pageDocument.defaultView?.location.href) return null;
    let storedUrl = documentState.__tailoritRecruiteeSubmissionUrl;
    if (!storedUrl) return null;
    let storedParsedUrl = new URL(storedUrl);
    if (parsedUrl.searchParams.has("ti_id")) {
      let jrIds = parsedUrl.searchParams.getAll("ti_id");
      return (1 !== jrIds.length || jrIds[0] !== storedParsedUrl.searchParams.get("ti_id"))
        && delete documentState.__tailoritRecruiteeSubmissionUrl,
        null
    }
    if (!isSameRecruiteeApplicationUrl(storedParsedUrl, parsedUrl) || !/\/c\/new\/?$/.test(parsedUrl.pathname)) return null;
    return parsedUrl.searchParams.set("ti_id", storedParsedUrl.searchParams.get("ti_id")),
      parsedUrl.href
  } catch {
    return null
  }
}
function getSmartRecruitersJobPath(url) {
  if ("https:" === url.protocol && "jobs.smartrecruiters.com" === url.hostname)
    return url.pathname.replace(/\/$/, "").match(/^(\/oneclick-ui\/company\/[^/]+\/(?:publication\/[^/]+|job\/[^/]+))(?:\/screening)?$/)?.[1]
}
function isSameSmartRecruitersApplicationUrl(applicationUrl, otherUrl) {
  let jobPath = getSmartRecruitersJobPath(applicationUrl);
  return applicationUrl.origin === otherUrl.origin && !!(jobPath && jobPath === getSmartRecruitersJobPath(otherUrl))
}
let WORKFORCE_NOW_CONFIRMATION_PATHS = new Set([
  "/mascsr/default/mdf/recruitment/postLogin.html",
  "/mascsr/applicant/mdf/recruitment/postLogin.html",
  "/mascsr/default/mdf/recruitment/recruitment.html"
]);
function getDoverSubmissionIdentity(url) {
  try {
    let parsedUrl = new URL(url);
    if ("https:" !== parsedUrl.protocol
      || !["app.dover.com", "jobs.dover.com"].includes(parsedUrl.hostname)
      || parsedUrl.port
      || parsedUrl.username
      || parsedUrl.password
      || parsedUrl.hash)
      return null;
    let applyPath = "jobs.dover.com" === parsedUrl.hostname ? `/apply${parsedUrl.pathname}` : parsedUrl.pathname,
      pathMatch = applyPath.match(/^\/apply\/([^/]+)\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/?$/);
    if (!pathMatch) return null;
    let companySlug = decodeURIComponent(pathMatch[1]);
    if (!companySlug.trim() || /[\/\\\u0000-\u001f\u007f]/.test(companySlug)) return null;
    return`${parsedUrl.origin}/${companySlug}/${pathMatch[2]}`
  } catch {
    return null
  }
}
function isDoverSubmissionConfirmationUrl(sourceUrl, targetUrl) {
  let sourceIdentity = getDoverSubmissionIdentity(sourceUrl);
  return null !== sourceIdentity && sourceIdentity === getDoverSubmissionIdentity(targetUrl)
}
function isWorkforceNowConfirmationUrl(sourceUrl, targetUrl) {
  return "https:" === sourceUrl.protocol
    && "workforcenow.adp.com" === sourceUrl.hostname
    && sourceUrl.origin === targetUrl.origin
    && sourceUrl.pathname === targetUrl.pathname
    && !!WORKFORCE_NOW_CONFIRMATION_PATHS.has(sourceUrl.pathname)
    && !sourceUrl.port
    && !sourceUrl.username
    && !sourceUrl.password
    && !targetUrl.username
    && !targetUrl.password
    && ["cid", "ccId", "jobId", "requisitionId"].every(paramName => {
      let sourceValues = sourceUrl.searchParams.getAll(paramName),
        targetValues = targetUrl.searchParams.getAll(paramName);
      return ("ccId" === paramName || "requisitionId" === paramName) && 0 === sourceValues.length
        ? 0 === targetValues.length
        : sourceValues.length >= 1
          && sourceValues.length <= ("jobId" === paramName ? 2 : 1)
          && targetValues.length === sourceValues.length
          && sourceValues.every((value, index) => value.trim().length > 0 && value === targetValues[index])
    })
}
function isAdpMyJobsConfirmationUrl(sourceUrl, targetUrl) {
  if (sourceUrl.username
    || sourceUrl.password
    || targetUrl.username
    || targetUrl.password
    || "https://myjobs.adp.com" !== sourceUrl.origin
    || targetUrl.origin !== sourceUrl.origin
    || targetUrl.pathname !== sourceUrl.pathname
    || !/^\/[^/]+\/cx\/job-application\/apply$/.test(sourceUrl.pathname))
    return false;
  let sourceReqIds = sourceUrl.searchParams.getAll("reqId"),
    targetReqIds = targetUrl.searchParams.getAll("reqId");
  return 1 === sourceReqIds.length
    && 1 === targetReqIds.length
    && sourceReqIds[0].trim().length > 0
    && sourceReqIds[0] === targetReqIds[0]
}
let HUBSPOT_SUBMISSION_RECEIPT_PATH = /^\/careers\/success\/?$/;
function getWalmartApplicationGroupId(url) {
  let groupIds = url.searchParams.getAll("applicationGroupId");
  return 1 === groupIds.length
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(groupIds[0])
    ? groupIds[0]
    : null
}
function getWalmartAssessmentGroupId(applyUrl, assessmentUrl, jrId) {
  let walmartOrigin = "https://careers.walmart.com",
    jrIds = assessmentUrl.searchParams.getAll("ti_id"),
    flowTypes = assessmentUrl.searchParams.getAll("flowType");
  return applyUrl.origin !== walmartOrigin
    || assessmentUrl.origin !== walmartOrigin
    || applyUrl.username
    || applyUrl.password
    || assessmentUrl.username
    || assessmentUrl.password
    || !/^\/us\/en\/jobs\/apply\/?$/.test(applyUrl.pathname)
    || "/us/en/jobs/assessments" !== assessmentUrl.pathname
    || assessmentUrl.hash
    || 1 !== jrIds.length
    || jrIds[0] !== jrId
    || 1 !== flowTypes.length
    || "APPLY_FLOW" !== flowTypes[0]
    || Array.from(assessmentUrl.searchParams.keys())
      .some(paramKey => !["applicationGroupId", "flowType", "ti_id"].includes(paramKey))
    ? null
    : getWalmartApplicationGroupId(assessmentUrl)
}
function isAtsSubmissionConfirmationUrl(site, sourceHref, targetHref) {
  try {
    let sourceUrl = new URL(sourceHref),
      targetUrl = new URL(targetHref);
    if (sourceUrl.origin !== targetUrl.origin) return false;
    if ("hubspot" === site) {
      let hubspotJobId = /^\/careers\/jobs\/(\d+)\/?$/.exec(sourceUrl.pathname)?.[1];
      return !!(hubspotJobId
        && "https://www.hubspot.com" === sourceUrl.origin
        && !sourceUrl.username
        && !sourceUrl.password
        && !targetUrl.username
        && !targetUrl.password
        && (targetUrl.pathname.replace(/\/$/, "") === `/careers/jobs/${hubspotJobId}`
          || HUBSPOT_SUBMISSION_RECEIPT_PATH.test(targetUrl.pathname))
        && [sourceUrl, targetUrl].every(hubspotUrl => {
          let ghJids = hubspotUrl.searchParams.getAll("gh_jid");
          return 0 === ghJids.length || 1 === ghJids.length && ghJids[0] === hubspotJobId
        }))
    }
    if ("paycomonline" === site) {
      let isPaycomUrl = paycomUrl => "https:" === paycomUrl.protocol
        && /^www\.paycomonline\.(net|com)$/.test(paycomUrl.hostname)
        && !paycomUrl.port
        && !paycomUrl.username
        && !paycomUrl.password;
      if (!isPaycomUrl(sourceUrl) || !isPaycomUrl(targetUrl)) return false;
      if (/^\/v4\/ats\/web\.php\/portal\/[a-f0-9]{32}\/applications\/?$/i.test(sourceUrl.pathname))
        return targetUrl.pathname === sourceUrl.pathname
          && /^#\/applications\/\d+$/.test(sourceUrl.hash)
          && targetUrl.hash === sourceUrl.hash;
      return /^\/v4\/ats\/web\.php\/portal\/[a-f0-9]{32}\/jobs\/\d+\/?$/i.test(sourceUrl.pathname)
        && targetUrl.pathname === sourceUrl.pathname
        && !sourceUrl.hash
        && !targetUrl.hash
    }
    if ("lever" === site
      && "https://jobs.lever.co" === sourceUrl.origin
      && !sourceUrl.username
      && !sourceUrl.password
      && !targetUrl.username
      && !targetUrl.password) {
      let leverPostingPath = sourceUrl.pathname.match(/^(\/[^/]+\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/apply\/?$/i)?.[1];
      if (leverPostingPath && targetUrl.pathname.replace(/\/$/, "") === `${leverPostingPath}/thanks`) return true
    }
    if ("paycor" === site) return (0, _paycorSubmissionAttribution.isSamePaycorApplicationUrl)(sourceHref, targetHref);
    if ("okta" === site) {
      if ("https://www.okta.com" !== sourceUrl.origin
        || sourceUrl.username
        || sourceUrl.password
        || targetUrl.username
        || targetUrl.password
        || !/^\/company\/careers\/(?:ga\/)?[a-z0-9]+(?:-[a-z0-9]+)*-\d+\/$/.test(sourceUrl.pathname))
        return false;
      return targetUrl.pathname === sourceUrl.pathname
        || "/company/careers/thankyou/" === targetUrl.pathname && !targetUrl.search && !targetUrl.hash
    }
    if ("taleo" === site) return matchesTaleoCwsV2Submission(sourceUrl, targetUrl);
    if ("icims" === site) return (0,
      _icimsSubmissionAttribution.isIcimsSubmissionConfirmationUrl)(
      sourceUrl.href,
      targetUrl.href
    );
    if ("successfactors" === site) {
      if ("https:" !== sourceUrl.protocol
        || sourceUrl.port
        || sourceUrl.username
        || sourceUrl.password
        || targetUrl.username
        || targetUrl.password
        || !/^career\d+\.successfactors\.(?:com|eu)$/.test(sourceUrl.hostname)
        || !["/career", "/portalcareer"].includes(sourceUrl.pathname))
        return false;
      if (sourceUrl.href === targetUrl.href) return true;
      return "/portalcareer" === sourceUrl.pathname
        && targetUrl.pathname === sourceUrl.pathname
        && !targetUrl.hash
        && ["ti_id", "_s.crb"].every(successFactorsParam => {
          let sourceParamValues = sourceUrl.searchParams.getAll(successFactorsParam),
            targetParamValues = targetUrl.searchParams.getAll(successFactorsParam);
          return 1 === sourceParamValues.length
            && 1 === targetParamValues.length
            && !!sourceParamValues[0]
            && sourceParamValues[0] === targetParamValues[0]
        })
        && Array.from(targetUrl.searchParams.keys())
          .every(successFactorsKey => "ti_id" === successFactorsKey || "_s.crb" === successFactorsKey)
    }
    if ("brassring" === site) return (0, _brassringSubmissionNetwork.isSameBrassringApplicationUrl)(
      sourceUrl.href,
      targetUrl.href
    );
    if ("oraclecloud" === site) return (0,
      _oraclecloudSubmissionAttribution.isOraclecloudSubmissionConfirmationUrl)(
      sourceUrl,
      targetUrl
    );
    if ("adp-myjobs" === site) return isAdpMyJobsConfirmationUrl(sourceUrl, targetUrl);
    if ("walmart" === site) {
      let walmartApplyMatch = /^\/(us)\/(en)\/jobs\/apply\/?$/.exec(sourceUrl.pathname),
        walmartSubmittedMatch = /^\/(us)\/(en)\/jobs\/submitted\/?$/.exec(targetUrl.pathname);
      return "https:" === sourceUrl.protocol
        && "careers.walmart.com" === sourceUrl.hostname
        && !sourceUrl.port
        && !sourceUrl.username
        && !sourceUrl.password
        && !targetUrl.username
        && !targetUrl.password
        && !!(walmartApplyMatch && walmartSubmittedMatch)
        && walmartApplyMatch?.[1] === walmartSubmittedMatch?.[1]
        && walmartApplyMatch?.[2] === walmartSubmittedMatch?.[2]
        && !!getWalmartApplicationGroupId(targetUrl)
    }
    if ("zohorecruit-v2" === site) {
      let getZohoCareerId = zohoUrl => zohoUrl.pathname.match(/^\/jobs\/Careers\/(\d+)(?:\/[^/]+)?\/?$/)?.[1];
      return "https:" === sourceUrl.protocol
        && /^dealeralchemist\.zohorecruit\.(com|ca)$/.test(sourceUrl.hostname)
        && !sourceUrl.port
        && !sourceUrl.username
        && !sourceUrl.password
        && !targetUrl.username
        && !targetUrl.password
        && !!(getZohoCareerId(sourceUrl) && getZohoCareerId(sourceUrl) === getZohoCareerId(targetUrl))
    }
    if ("dover" === site) return isDoverSubmissionConfirmationUrl(sourceUrl.href, targetUrl.href);
    if ("adp-workforcenow" === site) return isWorkforceNowConfirmationUrl(sourceUrl, targetUrl);
    if ("jobdiva" === site) {
      let getSearchWithoutJrId = jobdivaUrl => {
        let jobdivaParams = new URLSearchParams(jobdivaUrl.search);
        return jobdivaParams.delete("ti_id"),
          jobdivaParams.sort(),
          jobdivaParams.toString()
      };
      return "https:" === sourceUrl.protocol
        && /(^|\.)jobdiva\.com$/.test(sourceUrl.hostname)
        && !sourceUrl.port
        && !sourceUrl.username
        && !sourceUrl.password
        && !targetUrl.username
        && !targetUrl.password
        && "/portal/" === sourceUrl.pathname
        && targetUrl.pathname === sourceUrl.pathname
        && /^#\/jobs\/\d+(?:\/\d+)?$/.test(sourceUrl.hash)
        && targetUrl.hash === sourceUrl.hash
        && getSearchWithoutJrId(sourceUrl) === getSearchWithoutJrId(targetUrl)
    }
    if ("jobvite" === site) {
      let jobviteApplyMatch = sourceUrl.pathname.match(/^(\/[^/]+\/job\/[^/]+)\/apply\/?$/);
      return "https:" === sourceUrl.protocol
        && "jobs.jobvite.com" === sourceUrl.hostname
        && !sourceUrl.port
        && !sourceUrl.username
        && !sourceUrl.password
        && !targetUrl.username
        && !targetUrl.password
        && !!(jobviteApplyMatch
          && [jobviteApplyMatch[1] + "/apply", jobviteApplyMatch[1] + "/applyConfirmation"].includes(targetUrl.pathname.replace(/\/$/, "")))
    }
    if ("avature" === site) {
      if ("intuit.avature.net" === sourceUrl.hostname) {
        let intuitPipelineIds = sourceUrl.searchParams.getAll("pipelineId"),
          intuitTargetPipelineIds = targetUrl.searchParams.getAll("pipelineId");
        return "https:" === sourceUrl.protocol
          && !sourceUrl.port
          && !sourceUrl.username
          && !sourceUrl.password
          && !targetUrl.username
          && !targetUrl.password
          && ["/en_US/externalCareers/Register", "/en_US/externalCareers/ApplicationConfirmation"].includes(sourceUrl.pathname)
          && [sourceUrl.pathname, "/en_US/externalCareers/Success"].includes(targetUrl.pathname)
          && !sourceUrl.searchParams.has("jobId")
          && !targetUrl.searchParams.has("jobId")
          && 1 === intuitPipelineIds.length
          && /^\d+$/.test(intuitPipelineIds[0])
          && 1 === intuitTargetPipelineIds.length
          && intuitTargetPipelineIds[0] === intuitPipelineIds[0]
      }
      let insperityJobIds = sourceUrl.searchParams.getAll("jobId"),
        insperityTargetJobIds = targetUrl.searchParams.getAll("jobId");
      return "https:" === sourceUrl.protocol
        && "insperity.avature.net" === sourceUrl.hostname
        && !sourceUrl.port
        && !sourceUrl.username
        && !sourceUrl.password
        && !targetUrl.username
        && !targetUrl.password
        && ["/en_US/careers/Register", "/en_US/careers/ApplicationForm"].includes(sourceUrl.pathname)
        && [sourceUrl.pathname, "/en_US/careers/Success"].includes(targetUrl.pathname)
        && 1 === insperityJobIds.length
        && /^\d+$/.test(insperityJobIds[0])
        && 1 === insperityTargetJobIds.length
        && insperityTargetJobIds[0] === insperityJobIds[0]
    }
    if ("careerplug" === site) {
      let careerplugJobId = sourceUrl.pathname.match(/^\/jobs\/(\d+)\/apps\/new\/?$/)?.[1],
        careerplugTargetJobId = targetUrl.pathname.match(/^\/jobs\/(\d+)\/apps\/\d+\/?$/)?.[1];
      return "https:" === sourceUrl.protocol
        && /(^|\.)careerplug\.com$/.test(sourceUrl.hostname)
        && !sourceUrl.port
        && !sourceUrl.username
        && !sourceUrl.password
        && !targetUrl.username
        && !targetUrl.password
        && !!(careerplugJobId && (sourceUrl.pathname === targetUrl.pathname || careerplugTargetJobId === careerplugJobId))
    }
    if ("phenom" === site) {
      let phenomJobSeqPattern = "careers.pentair.com" === sourceUrl.hostname
          ? /^PEAPENUSR\d+EXTERNALENUS$/
          : "careers.dukehealth.org" === sourceUrl.hostname
            ? /^DUHDUHUS\d+EXTERNALENUS$/
            : "careers.justeattakeaway.com" === sourceUrl.hostname
              ? /^TAKEGLOBALR\d+ENGLOBAL$/
              : "opportunities.ledfaststart.com" === sourceUrl.hostname ? /^LEFAGLOBALP\d+EXTERNALENGLOBAL$/ : null,
        phenomApplyMatch = /^\/([^/]+)\/([^/]+)\/apply\/?$/.exec(sourceUrl.pathname),
        phenomThankYouMatch = /^\/([^/]+)\/([^/]+)\/applythankyou\/?$/.exec(targetUrl.pathname),
        phenomJobSeqNos = sourceUrl.searchParams.getAll("jobSeqNo"),
        phenomTargetJobSeqNos = targetUrl.searchParams.getAll("jobSeqNo");
      return "https:" === sourceUrl.protocol
        && !!phenomJobSeqPattern
        && !sourceUrl.port
        && !sourceUrl.username
        && !sourceUrl.password
        && !targetUrl.username
        && !targetUrl.password
        && !!phenomApplyMatch
        && !!(targetUrl.pathname === sourceUrl.pathname
          || phenomThankYouMatch
            && phenomApplyMatch?.[1] === phenomThankYouMatch[1]
            && phenomApplyMatch?.[2] === phenomThankYouMatch[2])
        && 1 === phenomJobSeqNos.length
        && phenomJobSeqPattern.test(phenomJobSeqNos[0])
        && 1 === phenomTargetJobSeqNos.length
        && phenomTargetJobSeqNos[0] === phenomJobSeqNos[0]
    }
    if ("gem" === site)
      return "https:" === sourceUrl.protocol
        && "jobs.gem.com" === sourceUrl.hostname
        && !sourceUrl.port
        && !sourceUrl.username
        && !sourceUrl.password
        && !targetUrl.username
        && !targetUrl.password
        && /^\/[^/]+\/[^/]+\/?$/.test(sourceUrl.pathname)
        && sourceUrl.pathname.replace(/\/$/, "") === targetUrl.pathname.replace(/\/$/, "");
    if ("dayforce" === site) {
      let dayforceApplyMatch = sourceUrl.pathname.match(/^(?:\/[a-z]{2}-[A-Za-z]{2})?(\/[^/]+\/[^/]+\/jobs\/\d+)\/apply\/manualApplication\/?$/),
        dayforceSuccessMatch = targetUrl.pathname.match(/^(?:\/[a-z]{2}-[A-Za-z]{2})?(\/[^/]+\/[^/]+\/jobs\/\d+)\/apply\/success\/?$/);
      return "https:" === sourceUrl.protocol
        && "jobs.dayforcehcm.com" === sourceUrl.hostname
        && !sourceUrl.port
        && !sourceUrl.username
        && !sourceUrl.password
        && !targetUrl.username
        && !targetUrl.password
        && !!(dayforceApplyMatch
          && (/\/apply\/manualApplication\/?$/.test(targetUrl.pathname) && isSameDayforceApplicationUrl(sourceUrl, targetUrl)
            || dayforceSuccessMatch?.[1] === dayforceApplyMatch[1]))
    }
    if ("isolved" === site) {
      if ("https:" !== sourceUrl.protocol
        || !/(^|\.)isolvedhire\.com$/.test(sourceUrl.hostname)
        || sourceUrl.port
        || sourceUrl.username
        || sourceUrl.password
        || targetUrl.username
        || targetUrl.password)
        return false;
      if (/^\/jobs\/\d+\/?$/.test(sourceUrl.pathname)) return sourceUrl.pathname === targetUrl.pathname;
      let isolvedApplyMatch = sourceUrl.pathname.match(/^\/apply\/(\d+)-\d+\.php$/);
      if (!isolvedApplyMatch) return false;
      if (targetUrl.pathname === sourceUrl.pathname) return true;
      let origJobApps = targetUrl.searchParams.getAll("orig_job_app"),
        origJobAppMatch = 1 === origJobApps.length ? origJobApps[0].match(/^(\d+)-(\d+)$/) : null;
      return "/apply/thanks.php" === targetUrl.pathname && !!(origJobAppMatch && origJobAppMatch[1] === isolvedApplyMatch[1])
    }
    if ("jacobs" === site) {
      let jacobsJobIds = sourceUrl.searchParams.getAll("jobId"),
        jacobsTargetJobIds = targetUrl.searchParams.getAll("jobId");
      return "https:" === sourceUrl.protocol
        && "careers.jacobs.com" === sourceUrl.hostname
        && !sourceUrl.port
        && !sourceUrl.username
        && !sourceUrl.password
        && !targetUrl.username
        && !targetUrl.password
        && "/en_US/careers/ApplicationReview" === sourceUrl.pathname
        && ["/en_US/careers/ApplicationReview", "/en_US/careers/Success"].includes(targetUrl.pathname)
        && 1 === jacobsJobIds.length
        && /^\d+$/.test(jacobsJobIds[0])
        && 1 === jacobsTargetJobIds.length
        && jacobsTargetJobIds[0] === jacobsJobIds[0]
    }
    if ("hrmdirect" === site) return isSameClearcompanyApplicationUrl(sourceUrl, targetUrl);
    let trimTrailingSlash = pathUrl => pathUrl.pathname.replace(/\/$/, "");
    if (["eightfold", "paylocity", "ycombinator", "careerstoasttab"].includes(site)) {
      if ("https:" !== sourceUrl.protocol
        || sourceUrl.port
        || sourceUrl.username
        || sourceUrl.password
        || targetUrl.username
        || targetUrl.password) return false;
      if ("eightfold" === site) {
        let eightfoldPids = sourceUrl.searchParams.getAll("pid"),
          eightfoldTargetPids = targetUrl.searchParams.getAll("pid");
        return (/(^|\.)eightfold\.ai$/.test(sourceUrl.hostname)
            || "careers.qualcomm.com" === sourceUrl.hostname
            || "careers.vizientinc.com" === sourceUrl.hostname)
          && "/careers/apply" === trimTrailingSlash(sourceUrl)
          && ["/careers/apply", "/careers/apply/success"].includes(trimTrailingSlash(targetUrl))
          && 1 === eightfoldPids.length
          && /^\d+$/.test(eightfoldPids[0])
          && 1 === eightfoldTargetPids.length
          && eightfoldTargetPids[0] === eightfoldPids[0]
      }
      if ("paylocity" === site) {
        let paylocityApplyMatch = trimTrailingSlash(sourceUrl).match(/^\/recruiting\/jobs\/apply\/(\d+)(?:\/[^/]+)*$/i),
          paylocityTargetMatch = trimTrailingSlash(targetUrl).match(/^\/recruiting\/jobs\/(?:apply|success)\/(\d+)(?:\/[^/]+)*$/i);
        return /(^|\.)paylocity\.com$/.test(sourceUrl.hostname)
          && !!(paylocityApplyMatch && paylocityTargetMatch && paylocityApplyMatch[1] === paylocityTargetMatch[1])
      }
      if ("ycombinator" === site)
        return "www.ycombinator.com" === sourceUrl.hostname
          && /^\/companies\/[^/]+\/jobs\/[^/]+$/.test(trimTrailingSlash(sourceUrl))
          && trimTrailingSlash(targetUrl) === trimTrailingSlash(sourceUrl);
      let toasttabGhJids = sourceUrl.searchParams.getAll("gh_jid"),
        toasttabTargetGhJids = targetUrl.searchParams.getAll("gh_jid");
      return "careers.toasttab.com" === sourceUrl.hostname
        && /^\/jobs\/[^/]+$/.test(trimTrailingSlash(sourceUrl))
        && trimTrailingSlash(targetUrl) === trimTrailingSlash(sourceUrl)
        && toasttabGhJids.length <= 1
        && toasttabTargetGhJids.length <= 1
        && (0 === toasttabGhJids.length
          ? 0 === toasttabTargetGhJids.length
          : /^\d+$/.test(toasttabGhJids[0]) && toasttabTargetGhJids[0] === toasttabGhJids[0])
    }
    if ("bytedance" === site || "tiktok" === site) {
      let resumeApplyMatch = trimTrailingSlash(sourceUrl).match(/^(\/(?:en\/|usds\/)?resume)\/\d+\/apply$/),
        isAllowedHost = "bytedance" === site
          ? "jobs.bytedance.com" === sourceUrl.hostname
          : ["lifeattiktok.com", "www.lifeattiktok.com", "careers.tiktok.com", "careers.tiktokusds.com"].includes(sourceUrl.hostname);
      return "https:" === sourceUrl.protocol
        && isAllowedHost
        && !!resumeApplyMatch
        && (trimTrailingSlash(sourceUrl) === trimTrailingSlash(targetUrl)
          || trimTrailingSlash(targetUrl) === `${resumeApplyMatch[1]}/applied`)
    }
    if ("jobscore" === site) {
      let jobscoreJobIds = sourceUrl.searchParams.getAll("job_id"),
        jobscoreTargetJobIds = targetUrl.searchParams.getAll("job_id");
      if ("https:" !== sourceUrl.protocol
        || "careers.jobscore.com" !== sourceUrl.hostname
        || 1 !== jobscoreJobIds.length
        || !jobscoreJobIds[0]
        || 1 !== jobscoreTargetJobIds.length
        || jobscoreTargetJobIds[0] !== jobscoreJobIds[0])
        return false;
      return trimTrailingSlash(sourceUrl) === trimTrailingSlash(targetUrl)
        || /^\/apply_flow\/(?:standard_applications\/apply|applications\/go|ofccp\/form)$/.test(trimTrailingSlash(sourceUrl))
          && /^\/apply_flow\/applications\/[^/]+\/completed$/.test(trimTrailingSlash(targetUrl))
    }
    if (trimTrailingSlash(sourceUrl) === trimTrailingSlash(targetUrl)) return true;
    if ("trinethire" === site) {
      let trinetJobMatch = trimTrailingSlash(sourceUrl).match(/^\/companies\/(\d+)(?:-[^/]+)?\/jobs\/(\d+)(?:-[^/]+)?$/),
        trinetThankYouMatch = trimTrailingSlash(targetUrl)
          .match(/^\/(?:companies\/(\d+)(?:-[^/]+)?|confidential)\/jobs\/(\d+)(?:-[^/]+)?\/thank_you$/);
      return "https://app.trinethire.com" === sourceUrl.origin
        && !sourceUrl.username
        && !sourceUrl.password
        && !targetUrl.username
        && !targetUrl.password
        && !!(trinetJobMatch
          && trinetThankYouMatch
          && trinetJobMatch[2] === trinetThankYouMatch[2]
          && (undefined === trinetThankYouMatch[1] || trinetJobMatch[1] === trinetThankYouMatch[1]))
    }
    if ("jazzhr" === site) {
      let jazzhrApplyMatch = trimTrailingSlash(sourceUrl).match(/^\/apply\/([^/]+)\/[^/]+$/);
      return "https:" === sourceUrl.protocol
        && /(^|\.)applytojob\.com$/.test(sourceUrl.hostname)
        && !!(jazzhrApplyMatch
          && "confirm" !== jazzhrApplyMatch[1]
          && trimTrailingSlash(targetUrl) === `/apply/confirm/${jazzhrApplyMatch[1]}`)
        && !targetUrl.searchParams.has("c")
    }
    if ("recruitee" === site) {
      let recruiteeApplyMatch = trimTrailingSlash(sourceUrl).match(/^(.*\/o\/[^/]+)\/c\/new$/);
      return !!(recruiteeApplyMatch && trimTrailingSlash(targetUrl) === `${recruiteeApplyMatch[1]}/applied`)
    }
    if ("smartrecruiters" === site) {
      let smartRecruitersJobPath = getSmartRecruitersJobPath(sourceUrl);
      return !!(smartRecruitersJobPath && trimTrailingSlash(targetUrl) === `${smartRecruitersJobPath}/success`)
    }
    if ("catsone" === site) {
      let catsoneApplyMatch = trimTrailingSlash(sourceUrl).match(/^\/careers\/(\d+)(?:-[^/]+)?\/jobs\/\d+(?:-[^/]+)?\/apply$/),
        jobTitles = targetUrl.searchParams.getAll("jobTitle");
      return !!(catsoneApplyMatch
        && RegExp(`^/careers/${catsoneApplyMatch[1]}(?:-[^/]+)?/success$`).test(trimTrailingSlash(targetUrl))
        && 1 === jobTitles.length
        && jobTitles[0]?.trim())
    }
    if ("pinpointhq" === site) {
      let pinpointApplicationMatch = trimTrailingSlash(sourceUrl)
        .match(/^(\/(?:[a-z]{2}(?:-[A-Za-z]{2})?\/)?(?:postings|jobs)\/[^/]+)\/applications(?:\/new)?$/);
      return !!(pinpointApplicationMatch && trimTrailingSlash(targetUrl) === `${pinpointApplicationMatch[1]}/applications/thanks`)
    }
    if ("myworkday" === site) {
      let workdayApplyMatch = trimTrailingSlash(sourceUrl).match(/^(.*)\/job\/.+\/apply(?:\/[^/]+)?$/),
        jobApplicationIds = targetUrl.searchParams.getAll("Job_Application_ID");
      if (/(^|\.)myworkday(jobs(?:-impl)?|site)?\.com$/.test(sourceUrl.hostname)
        && workdayApplyMatch
        && trimTrailingSlash(targetUrl) === `${workdayApplyMatch[1]}/jobTasks/completed/application`) {
        let sourceJrIds = sourceUrl.searchParams.getAll("ti_id"),
          targetJrIds = targetUrl.searchParams.getAll("ti_id");
        return 1 === sourceJrIds.length
          && !!sourceJrIds[0]?.trim()
          && sourceJrIds[0] === sourceJrIds[0].trim()
          && 1 === targetJrIds.length
          && targetJrIds[0] === sourceJrIds[0]
      }
      return !!(/(^|\.)myworkday(jobs(?:-impl)?|site)?\.com$/.test(sourceUrl.hostname)
        && workdayApplyMatch
        && trimTrailingSlash(targetUrl) === workdayApplyMatch[1]
        && 1 === jobApplicationIds.length
        && jobApplicationIds[0]?.trim()
        && jobApplicationIds[0] === jobApplicationIds[0].trim()
        && !sourceUrl.searchParams.has("Job_Application_ID"))
    }
    if ("greenhouse" === site && trimTrailingSlash(targetUrl) === `${trimTrailingSlash(sourceUrl)}/confirmation`
      || "breezy" === site
        && /^\/p\/[^/]+\/apply$/.test(trimTrailingSlash(sourceUrl))
        && trimTrailingSlash(targetUrl) === `${trimTrailingSlash(sourceUrl)}/submitted`
      || "gusto" === site
        && "jobs.gusto.com" === sourceUrl.hostname
        && /^\/postings\/[^/]+\/applicants\/new$/.test(trimTrailingSlash(sourceUrl))
        && trimTrailingSlash(targetUrl) === trimTrailingSlash(sourceUrl).replace(/\/new$/, "")
      || "hiringthing" === site
        && /(^|\.)(?:hiringthing\.com|rippling-ats\.com)$/.test(sourceUrl.hostname)
        && /^\/job\/\d+\/[^/]+$/.test(trimTrailingSlash(sourceUrl))
        && /^\/jobs\/eop_survey\/\d+$/.test(trimTrailingSlash(targetUrl)))
      return true;
    if ("metacareers" === site
      && "www.metacareers.com" === sourceUrl.hostname
      && /^\/profile\/create_application\/\d+$/.test(trimTrailingSlash(sourceUrl))
      && "/resume/response" === trimTrailingSlash(targetUrl)) {
      let successParams = targetUrl.searchParams.getAll("success"),
        reqParams = targetUrl.searchParams.getAll("req");
      return 0 === successParams.length && 0 === reqParams.length
        || 1 === successParams.length
          && "1" === successParams[0]
          && 1 === reqParams.length
          && reqParams[0] === trimTrailingSlash(sourceUrl).split("/").pop()
    }
    return false
  } catch {
    return false
  }
}
let getClearcompanyJobId = href => {
  try {
    let parsedUrl = new URL(href);
    if ("https:" !== parsedUrl.protocol
      || parsedUrl.port
      || parsedUrl.username
      || parsedUrl.password
      || !/^[a-z0-9-]+\.clearcompany\.com$/.test(parsedUrl.hostname))
      return null;
    let uuidPattern = "[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}";
    return parsedUrl.pathname.match(RegExp(`^/careers/jobs/(${uuidPattern})/apply(?:/${uuidPattern})?(?:/\\d+)?/?$`))?.[1]
      || null
  } catch {
    return null
  }
};
function isSameClearcompanyApplicationUrl(sourceUrl, targetUrl) {
  let jobId = getClearcompanyJobId(sourceUrl.href);
  return !!(jobId && sourceUrl.origin === targetUrl.origin && jobId === getClearcompanyJobId(targetUrl.href))
}
function matchesClearcompanySubmissionSender(senderUrl, pageUrl) {
  if (isSameClearcompanyApplicationUrl(senderUrl, pageUrl)) return true;
  let jobId = getClearcompanyJobId(senderUrl.href),
    uuidPattern = "[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}",
    senderJrIds = senderUrl.searchParams.getAll("ti_id"),
    pageJrIds = pageUrl.searchParams.getAll("ti_id"),
    requisitionIds = pageUrl.searchParams.getAll("requisitionId");
  return !!(jobId
    && senderUrl.origin === pageUrl.origin
    && !pageUrl.username
    && !pageUrl.password
    && RegExp(`^/careers/login/magic-link/${uuidPattern}/${uuidPattern}/?$`).test(pageUrl.pathname)
    && 1 === requisitionIds.length
    && requisitionIds[0] === jobId
    && 1 === senderJrIds.length
    && "" !== senderJrIds[0].trim()
    && senderJrIds[0] === senderJrIds[0].trim()
    && 1 === pageJrIds.length
    && pageJrIds[0] === senderJrIds[0])
}
function rememberClearcompanySubmissionUrl(pageDocument, submissionUrl) {
  let documentState = pageDocument;
  try {
    let parsedUrl = new URL(submissionUrl);
    if (parsedUrl.href !== pageDocument.defaultView?.location.href) return;
    let jrIds = parsedUrl.searchParams.getAll("ti_id");
    if (!jrIds.length) return;
    let storedUrl = documentState.__tailoritClearcompanyApplicationUrl;
    if (!getClearcompanyJobId(submissionUrl)
      || 1 !== jrIds.length
      || !jrIds[0].trim()
      || jrIds[0] !== jrIds[0].trim()
      || storedUrl
        && (!isSameClearcompanyApplicationUrl(new URL(storedUrl), parsedUrl)
          || new URL(storedUrl).searchParams.get("ti_id") !== jrIds[0])) {
      delete documentState.__tailoritClearcompanyApplicationUrl;
      return
    }
    documentState.__tailoritClearcompanyApplicationUrl = parsedUrl.href
  } catch {
    delete documentState.__tailoritClearcompanyApplicationUrl
  }
}
function resolveClearcompanySubmissionUrl(pageDocument, currentUrl) {
  let documentState = pageDocument;
  try {
    if (currentUrl !== pageDocument.defaultView?.location.href || !documentState.__tailoritClearcompanyApplicationUrl) return null;
    let parsedUrl = new URL(currentUrl),
      storedUrl = new URL(documentState.__tailoritClearcompanyApplicationUrl),
      jrIds = parsedUrl.searchParams.getAll("ti_id");
    if (!isSameClearcompanyApplicationUrl(storedUrl, parsedUrl)
      || jrIds.length && (1 !== jrIds.length || jrIds[0] !== storedUrl.searchParams.get("ti_id")))
      return delete documentState.__tailoritClearcompanyApplicationUrl,
        null;
    if (jrIds.length) return null;
    return parsedUrl.searchParams.set("ti_id", storedUrl.searchParams.get("ti_id")),
      parsedUrl.href
  } catch {
    return null
  }
}
