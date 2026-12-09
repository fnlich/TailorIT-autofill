import { isSamePaycorApplicationUrl } from "./paycor-submission-attribution";
import { isSameBrassringApplicationUrl } from "./brassring-submission-network";
import { isIcimsSubmissionConfirmationUrl } from "./icims-submission-attribution";
import { isOraclecloudSubmissionConfirmationUrl } from "./oraclecloud-submission-attribution";
import { readTaleoCwsV2Job } from "./taleo-cws-v2-job";
import { ATS_SUBMISSION_SITES, ATS_SUBMISSION_TTL_MS, WORKFORCE_NOW_CONFIRMATION_PATHS, HUBSPOT_SUBMISSION_RECEIPT_PATH, UUID_PATTERN, WALMART_ORIGIN } from "../constants/core";
export function matchesCatsoneApplicationSender(senderUrl, pageUrl) {
  if (senderUrl.protocol !== "https:" || !/(^|\.)catsone\.com$/.test(senderUrl.hostname) || senderUrl.origin !== pageUrl.origin || senderUrl.username || senderUrl.password || pageUrl.username || pageUrl.password) return false;
  const senderMatch = senderUrl.pathname.match(/^\/careers\/(\d+)(?:-[^/]+)?\/jobs\/(\d+)(?:-[^/]+)?\/apply\/?$/);
  const pageMatch = pageUrl.pathname.match(/^\/careers\/(\d+)(?:-[^/]+)?\/jobs\/(\d+)(?:-[^/]+)?(?:\/apply)?\/?$/);
  return !!(senderMatch && pageMatch && senderMatch[1] === pageMatch[1] && senderMatch[2] === pageMatch[2]);
}
export { ATS_SUBMISSION_SITES };
export { ATS_SUBMISSION_TTL_MS };
export function matchesTaleoCwsV2Submission(sourceUrl, targetHref, expectedPage?) {
  try {
    const sourceJob = readTaleoCwsV2Job(sourceUrl);
    const targetJob = readTaleoCwsV2Job(new URL(targetHref));
    return sourceJob?.page === "applyRequisition" && targetJob?.identity === sourceJob.identity && (!expectedPage || targetJob.page === expectedPage);
  } catch {
    return false;
  }
}
export function matchesVizientApplicationSender(senderUrl, pageUrl) {
  if (senderUrl.origin !== "https://careers.vizientinc.com" || pageUrl.origin !== senderUrl.origin || senderUrl.username || senderUrl.password || pageUrl.username || pageUrl.password || senderUrl.hash || pageUrl.hash || !/^\/careers\/apply\/?$/.test(senderUrl.pathname)) return false;
  const senderPids = senderUrl.searchParams.getAll("pid");
  const pagePids = pageUrl.searchParams.getAll("pid");
  const senderJrIds = senderUrl.searchParams.getAll("ti_id");
  const pageJrIds = pageUrl.searchParams.getAll("ti_id");
  return senderPids.length === 1 && /^\d+$/.test(senderPids[0]) && pageUrl.pathname.replace(/\/$/, "") === `/careers/job/${senderPids[0]}` && (pagePids.length === 0 || pagePids.length === 1 && pagePids[0] === senderPids[0]) && senderJrIds.length === 1 && !!senderJrIds[0] && senderJrIds[0].trim() === senderJrIds[0] && pageJrIds.length === 1 && pageJrIds[0] === senderJrIds[0];
}
export function isSameDayforceApplicationUrl(applicationUrl, otherUrl) {
  const getJobPath = url => url.pathname.match(/^(?:\/[a-z]{2}-[A-Za-z]{2})?(\/[^/]+\/[^/]+\/jobs\/\d+)(?:\/apply(?:\/manualApplication)?)?\/?$/)?.[1];
  return applicationUrl.protocol === "https:" && applicationUrl.hostname === "jobs.dayforcehcm.com" && applicationUrl.origin === otherUrl.origin && !applicationUrl.port && !applicationUrl.username && !applicationUrl.password && !otherUrl.username && !otherUrl.password && !!(getJobPath(applicationUrl) && getJobPath(applicationUrl) === getJobPath(otherUrl));
}
export function isSameMyWorkdayApplicationUrl(applicationUrl, otherUrl) {
  if (applicationUrl.origin !== otherUrl.origin || applicationUrl.protocol !== "https:" || !/(^|\.)myworkday(jobs(?:-impl)?|site)?\.com$/.test(applicationUrl.hostname)) return false;
  const getJobPath = url => {
    const jobPathMatch = url.pathname.replace(/\/$/, "").match(/^(.*\/job\/.+?)(?:\/apply(?:\/[^/]+)?)?$/);
    return jobPathMatch?.[1];
  };
  return !!(getJobPath(applicationUrl) && getJobPath(applicationUrl) === getJobPath(otherUrl));
}
export function isSameWorkableApplicationUrl(applicationUrl, otherUrl) {
  const getJobPath = url => url.pathname.match(/^(\/[^/]+\/j\/[^/]+)(?:\/apply)?\/?$/)?.[1];
  return applicationUrl.protocol === "https:" && applicationUrl.hostname === "apply.workable.com" && applicationUrl.origin === otherUrl.origin && !!(getJobPath(applicationUrl) && getJobPath(applicationUrl) === getJobPath(otherUrl));
}
export function isSameRecruiteeApplicationUrl(applicationUrl, otherUrl) {
  const getOfferPath = url => url.pathname.match(/^(.*\/o\/[^/]+)(?:\/c\/new)?\/?$/)?.[1];
  return applicationUrl.protocol === "https:" && applicationUrl.origin === otherUrl.origin && !!(getOfferPath(applicationUrl) && getOfferPath(applicationUrl) === getOfferPath(otherUrl));
}
export function rememberRecruiteeSubmissionUrl(pageDocument, submissionUrl) {
  const documentState = pageDocument;
  try {
    const parsedUrl = new URL(submissionUrl);
    if (parsedUrl.href !== pageDocument.defaultView?.location.href) return;
    const jrIds = parsedUrl.searchParams.getAll("ti_id");
    if (!jrIds.length) return;
    const storedUrl = documentState.__tailoritRecruiteeSubmissionUrl;
    if (!isSameRecruiteeApplicationUrl(parsedUrl, parsedUrl) || jrIds.length !== 1 || !jrIds[0]?.trim() || jrIds[0] !== jrIds[0].trim() || storedUrl && new URL(storedUrl).searchParams.get("ti_id") !== jrIds[0]) {
      delete documentState.__tailoritRecruiteeSubmissionUrl;
      return;
    }
    documentState.__tailoritRecruiteeSubmissionUrl = parsedUrl.href;
  } catch {
    delete documentState.__tailoritRecruiteeSubmissionUrl;
  }
}
export function resolveRecruiteeSubmissionUrl(pageDocument, currentUrl) {
  const documentState = pageDocument;
  try {
    const parsedUrl = new URL(currentUrl);
    if (parsedUrl.href !== pageDocument.defaultView?.location.href) return null;
    const storedUrl = documentState.__tailoritRecruiteeSubmissionUrl;
    if (!storedUrl) return null;
    const storedParsedUrl = new URL(storedUrl);
    if (parsedUrl.searchParams.has("ti_id")) {
      const jrIds = parsedUrl.searchParams.getAll("ti_id");
      if (jrIds.length !== 1 || jrIds[0] !== storedParsedUrl.searchParams.get("ti_id")) delete documentState.__tailoritRecruiteeSubmissionUrl;
      return null;
    }
    if (!isSameRecruiteeApplicationUrl(storedParsedUrl, parsedUrl) || !/\/c\/new\/?$/.test(parsedUrl.pathname)) return null;
    parsedUrl.searchParams.set("ti_id", storedParsedUrl.searchParams.get("ti_id"));
    return parsedUrl.href;
  } catch {
    return null;
  }
}
function getSmartRecruitersJobPath(url) {
  if (url.protocol === "https:" && url.hostname === "jobs.smartrecruiters.com") return url.pathname.replace(/\/$/, "").match(/^(\/oneclick-ui\/company\/[^/]+\/(?:publication\/[^/]+|job\/[^/]+))(?:\/screening)?$/)?.[1];
}
export function isSameSmartRecruitersApplicationUrl(applicationUrl, otherUrl) {
  const jobPath = getSmartRecruitersJobPath(applicationUrl);
  return applicationUrl.origin === otherUrl.origin && !!(jobPath && jobPath === getSmartRecruitersJobPath(otherUrl));
}
export function getDoverSubmissionIdentity(url) {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" || !["app.dover.com", "jobs.dover.com"].includes(parsedUrl.hostname) || parsedUrl.port || parsedUrl.username || parsedUrl.password || parsedUrl.hash) return null;
    const applyPath = parsedUrl.hostname === "jobs.dover.com" ? `/apply${parsedUrl.pathname}` : parsedUrl.pathname;
    const pathMatch = applyPath.match(/^\/apply\/([^/]+)\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/?$/);
    if (!pathMatch) return null;
    const companySlug = decodeURIComponent(pathMatch[1]);
    if (!companySlug.trim() || /[\/\\\u0000-\u001f\u007f]/.test(companySlug)) return null;
    return `${parsedUrl.origin}/${companySlug}/${pathMatch[2]}`;
  } catch {
    return null;
  }
}
export function isDoverSubmissionConfirmationUrl(sourceUrl, targetUrl) {
  const sourceIdentity = getDoverSubmissionIdentity(sourceUrl);
  return sourceIdentity !== null && sourceIdentity === getDoverSubmissionIdentity(targetUrl);
}
export function isWorkforceNowConfirmationUrl(sourceUrl, targetUrl) {
  return sourceUrl.protocol === "https:" && sourceUrl.hostname === "workforcenow.adp.com" && sourceUrl.origin === targetUrl.origin && sourceUrl.pathname === targetUrl.pathname && !!WORKFORCE_NOW_CONFIRMATION_PATHS.has(sourceUrl.pathname) && !sourceUrl.port && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && ["cid", "ccId", "jobId", "requisitionId"].every(paramName => {
    const sourceValues = sourceUrl.searchParams.getAll(paramName);
    const targetValues = targetUrl.searchParams.getAll(paramName);
    return (paramName === "ccId" || paramName === "requisitionId") && sourceValues.length === 0 ? targetValues.length === 0 : sourceValues.length >= 1 && sourceValues.length <= (paramName === "jobId" ? 2 : 1) && targetValues.length === sourceValues.length && sourceValues.every((value, index) => value.trim().length > 0 && value === targetValues[index]);
  });
}
export function isAdpMyJobsConfirmationUrl(sourceUrl, targetUrl) {
  if (sourceUrl.username || sourceUrl.password || targetUrl.username || targetUrl.password || sourceUrl.origin !== "https://myjobs.adp.com" || targetUrl.origin !== sourceUrl.origin || targetUrl.pathname !== sourceUrl.pathname || !/^\/[^/]+\/cx\/job-application\/apply$/.test(sourceUrl.pathname)) return false;
  const sourceReqIds = sourceUrl.searchParams.getAll("reqId");
  const targetReqIds = targetUrl.searchParams.getAll("reqId");
  return sourceReqIds.length === 1 && targetReqIds.length === 1 && sourceReqIds[0].trim().length > 0 && sourceReqIds[0] === targetReqIds[0];
}
export { HUBSPOT_SUBMISSION_RECEIPT_PATH };
export function getWalmartApplicationGroupId(url) {
  const groupIds = url.searchParams.getAll("applicationGroupId");
  return groupIds.length === 1 && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(groupIds[0]) ? groupIds[0] : null;
}
export function getWalmartAssessmentGroupId(applyUrl, assessmentUrl, jrId) {
  const jrIds = assessmentUrl.searchParams.getAll("ti_id");
  const flowTypes = assessmentUrl.searchParams.getAll("flowType");
  return applyUrl.origin !== WALMART_ORIGIN || assessmentUrl.origin !== WALMART_ORIGIN || applyUrl.username || applyUrl.password || assessmentUrl.username || assessmentUrl.password || !/^\/us\/en\/jobs\/apply\/?$/.test(applyUrl.pathname) || assessmentUrl.pathname !== "/us/en/jobs/assessments" || assessmentUrl.hash || jrIds.length !== 1 || jrIds[0] !== jrId || flowTypes.length !== 1 || flowTypes[0] !== "APPLY_FLOW" || Array.from(assessmentUrl.searchParams.keys()).some(paramKey => !["applicationGroupId", "flowType", "ti_id"].includes(paramKey)) ? null : getWalmartApplicationGroupId(assessmentUrl);
}
export function isAtsSubmissionConfirmationUrl(site, sourceHref, targetHref) {
  try {
    const sourceUrl = new URL(sourceHref);
    const targetUrl = new URL(targetHref);
    if (sourceUrl.origin !== targetUrl.origin) return false;
    if (site === "hubspot") {
      const hubspotJobId = /^\/careers\/jobs\/(\d+)\/?$/.exec(sourceUrl.pathname)?.[1];
      return !!(hubspotJobId && sourceUrl.origin === "https://www.hubspot.com" && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && (targetUrl.pathname.replace(/\/$/, "") === `/careers/jobs/${hubspotJobId}` || HUBSPOT_SUBMISSION_RECEIPT_PATH.test(targetUrl.pathname)) && [sourceUrl, targetUrl].every(hubspotUrl => {
        const ghJids = hubspotUrl.searchParams.getAll("gh_jid");
        return ghJids.length === 0 || ghJids.length === 1 && ghJids[0] === hubspotJobId;
      }));
    }
    if (site === "paycomonline") {
      const isPaycomUrl = paycomUrl => paycomUrl.protocol === "https:" && /^www\.paycomonline\.(net|com)$/.test(paycomUrl.hostname) && !paycomUrl.port && !paycomUrl.username && !paycomUrl.password;
      if (!isPaycomUrl(sourceUrl) || !isPaycomUrl(targetUrl)) return false;
      if (/^\/v4\/ats\/web\.php\/portal\/[a-f0-9]{32}\/applications\/?$/i.test(sourceUrl.pathname)) return targetUrl.pathname === sourceUrl.pathname && /^#\/applications\/\d+$/.test(sourceUrl.hash) && targetUrl.hash === sourceUrl.hash;
      return /^\/v4\/ats\/web\.php\/portal\/[a-f0-9]{32}\/jobs\/\d+\/?$/i.test(sourceUrl.pathname) && targetUrl.pathname === sourceUrl.pathname && !sourceUrl.hash && !targetUrl.hash;
    }
    if (site === "lever" && sourceUrl.origin === "https://jobs.lever.co" && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password) {
      const leverPostingPath = sourceUrl.pathname.match(/^(\/[^/]+\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/apply\/?$/i)?.[1];
      if (leverPostingPath && targetUrl.pathname.replace(/\/$/, "") === `${leverPostingPath}/thanks`) return true;
    }
    if (site === "paycor") return isSamePaycorApplicationUrl(sourceHref, targetHref);
    if (site === "okta") {
      if (sourceUrl.origin !== "https://www.okta.com" || sourceUrl.username || sourceUrl.password || targetUrl.username || targetUrl.password || !/^\/company\/careers\/(?:ga\/)?[a-z0-9]+(?:-[a-z0-9]+)*-\d+\/$/.test(sourceUrl.pathname)) return false;
      return targetUrl.pathname === sourceUrl.pathname || targetUrl.pathname === "/company/careers/thankyou/" && !targetUrl.search && !targetUrl.hash;
    }
    if (site === "taleo") return matchesTaleoCwsV2Submission(sourceUrl, targetUrl);
    if (site === "icims") return isIcimsSubmissionConfirmationUrl(sourceUrl.href, targetUrl.href);
    if (site === "successfactors") {
      if (sourceUrl.protocol !== "https:" || sourceUrl.port || sourceUrl.username || sourceUrl.password || targetUrl.username || targetUrl.password || !/^career\d+\.successfactors\.(?:com|eu)$/.test(sourceUrl.hostname) || !["/career", "/portalcareer"].includes(sourceUrl.pathname)) return false;
      if (sourceUrl.href === targetUrl.href) return true;
      return sourceUrl.pathname === "/portalcareer" && targetUrl.pathname === sourceUrl.pathname && !targetUrl.hash && ["ti_id", "_s.crb"].every(successFactorsParam => {
        const sourceParamValues = sourceUrl.searchParams.getAll(successFactorsParam);
        const targetParamValues = targetUrl.searchParams.getAll(successFactorsParam);
        return sourceParamValues.length === 1 && targetParamValues.length === 1 && !!sourceParamValues[0] && sourceParamValues[0] === targetParamValues[0];
      }) && Array.from(targetUrl.searchParams.keys()).every(successFactorsKey => successFactorsKey === "ti_id" || successFactorsKey === "_s.crb");
    }
    if (site === "brassring") return isSameBrassringApplicationUrl(sourceUrl.href, targetUrl.href);
    if (site === "oraclecloud") return isOraclecloudSubmissionConfirmationUrl(sourceUrl, targetUrl);
    if (site === "adp-myjobs") return isAdpMyJobsConfirmationUrl(sourceUrl, targetUrl);
    if (site === "walmart") {
      const walmartApplyMatch = /^\/(us)\/(en)\/jobs\/apply\/?$/.exec(sourceUrl.pathname);
      const walmartSubmittedMatch = /^\/(us)\/(en)\/jobs\/submitted\/?$/.exec(targetUrl.pathname);
      return sourceUrl.protocol === "https:" && sourceUrl.hostname === "careers.walmart.com" && !sourceUrl.port && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && !!(walmartApplyMatch && walmartSubmittedMatch) && walmartApplyMatch?.[1] === walmartSubmittedMatch?.[1] && walmartApplyMatch?.[2] === walmartSubmittedMatch?.[2] && !!getWalmartApplicationGroupId(targetUrl);
    }
    if (site === "zohorecruit-v2") {
      const getZohoCareerId = zohoUrl => zohoUrl.pathname.match(/^\/jobs\/Careers\/(\d+)(?:\/[^/]+)?\/?$/)?.[1];
      return sourceUrl.protocol === "https:" && /^dealeralchemist\.zohorecruit\.(com|ca)$/.test(sourceUrl.hostname) && !sourceUrl.port && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && !!(getZohoCareerId(sourceUrl) && getZohoCareerId(sourceUrl) === getZohoCareerId(targetUrl));
    }
    if (site === "dover") return isDoverSubmissionConfirmationUrl(sourceUrl.href, targetUrl.href);
    if (site === "adp-workforcenow") return isWorkforceNowConfirmationUrl(sourceUrl, targetUrl);
    if (site === "jobdiva") {
      const getSearchWithoutJrId = jobdivaUrl => {
        const jobdivaParams = new URLSearchParams(jobdivaUrl.search);
        jobdivaParams.delete("ti_id");
        jobdivaParams.sort();
        return jobdivaParams.toString();
      };
      return sourceUrl.protocol === "https:" && /(^|\.)jobdiva\.com$/.test(sourceUrl.hostname) && !sourceUrl.port && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && sourceUrl.pathname === "/portal/" && targetUrl.pathname === sourceUrl.pathname && /^#\/jobs\/\d+(?:\/\d+)?$/.test(sourceUrl.hash) && targetUrl.hash === sourceUrl.hash && getSearchWithoutJrId(sourceUrl) === getSearchWithoutJrId(targetUrl);
    }
    if (site === "jobvite") {
      const jobviteApplyMatch = sourceUrl.pathname.match(/^(\/[^/]+\/job\/[^/]+)\/apply\/?$/);
      return sourceUrl.protocol === "https:" && sourceUrl.hostname === "jobs.jobvite.com" && !sourceUrl.port && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && !!(jobviteApplyMatch && [jobviteApplyMatch[1] + "/apply", jobviteApplyMatch[1] + "/applyConfirmation"].includes(targetUrl.pathname.replace(/\/$/, "")));
    }
    if (site === "avature") {
      if (sourceUrl.hostname === "intuit.avature.net") {
        const intuitPipelineIds = sourceUrl.searchParams.getAll("pipelineId");
        const intuitTargetPipelineIds = targetUrl.searchParams.getAll("pipelineId");
        return sourceUrl.protocol === "https:" && !sourceUrl.port && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && ["/en_US/externalCareers/Register", "/en_US/externalCareers/ApplicationConfirmation"].includes(sourceUrl.pathname) && [sourceUrl.pathname, "/en_US/externalCareers/Success"].includes(targetUrl.pathname) && !sourceUrl.searchParams.has("jobId") && !targetUrl.searchParams.has("jobId") && intuitPipelineIds.length === 1 && /^\d+$/.test(intuitPipelineIds[0]) && intuitTargetPipelineIds.length === 1 && intuitTargetPipelineIds[0] === intuitPipelineIds[0];
      }
      const insperityJobIds = sourceUrl.searchParams.getAll("jobId");
      const insperityTargetJobIds = targetUrl.searchParams.getAll("jobId");
      return sourceUrl.protocol === "https:" && sourceUrl.hostname === "insperity.avature.net" && !sourceUrl.port && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && ["/en_US/careers/Register", "/en_US/careers/ApplicationForm"].includes(sourceUrl.pathname) && [sourceUrl.pathname, "/en_US/careers/Success"].includes(targetUrl.pathname) && insperityJobIds.length === 1 && /^\d+$/.test(insperityJobIds[0]) && insperityTargetJobIds.length === 1 && insperityTargetJobIds[0] === insperityJobIds[0];
    }
    if (site === "careerplug") {
      const careerplugJobId = sourceUrl.pathname.match(/^\/jobs\/(\d+)\/apps\/new\/?$/)?.[1];
      const careerplugTargetJobId = targetUrl.pathname.match(/^\/jobs\/(\d+)\/apps\/\d+\/?$/)?.[1];
      return sourceUrl.protocol === "https:" && /(^|\.)careerplug\.com$/.test(sourceUrl.hostname) && !sourceUrl.port && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && !!(careerplugJobId && (sourceUrl.pathname === targetUrl.pathname || careerplugTargetJobId === careerplugJobId));
    }
    if (site === "phenom") {
      const phenomJobSeqPattern = sourceUrl.hostname === "careers.pentair.com" ? /^PEAPENUSR\d+EXTERNALENUS$/ : sourceUrl.hostname === "careers.dukehealth.org" ? /^DUHDUHUS\d+EXTERNALENUS$/ : sourceUrl.hostname === "careers.justeattakeaway.com" ? /^TAKEGLOBALR\d+ENGLOBAL$/ : sourceUrl.hostname === "opportunities.ledfaststart.com" ? /^LEFAGLOBALP\d+EXTERNALENGLOBAL$/ : null;
      const phenomApplyMatch = /^\/([^/]+)\/([^/]+)\/apply\/?$/.exec(sourceUrl.pathname);
      const phenomThankYouMatch = /^\/([^/]+)\/([^/]+)\/applythankyou\/?$/.exec(targetUrl.pathname);
      const phenomJobSeqNos = sourceUrl.searchParams.getAll("jobSeqNo");
      const phenomTargetJobSeqNos = targetUrl.searchParams.getAll("jobSeqNo");
      return sourceUrl.protocol === "https:" && !!phenomJobSeqPattern && !sourceUrl.port && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && !!phenomApplyMatch && !!(targetUrl.pathname === sourceUrl.pathname || phenomThankYouMatch && phenomApplyMatch?.[1] === phenomThankYouMatch[1] && phenomApplyMatch?.[2] === phenomThankYouMatch[2]) && phenomJobSeqNos.length === 1 && phenomJobSeqPattern.test(phenomJobSeqNos[0]) && phenomTargetJobSeqNos.length === 1 && phenomTargetJobSeqNos[0] === phenomJobSeqNos[0];
    }
    if (site === "gem") return sourceUrl.protocol === "https:" && sourceUrl.hostname === "jobs.gem.com" && !sourceUrl.port && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && /^\/[^/]+\/[^/]+\/?$/.test(sourceUrl.pathname) && sourceUrl.pathname.replace(/\/$/, "") === targetUrl.pathname.replace(/\/$/, "");
    if (site === "dayforce") {
      const dayforceApplyMatch = sourceUrl.pathname.match(/^(?:\/[a-z]{2}-[A-Za-z]{2})?(\/[^/]+\/[^/]+\/jobs\/\d+)\/apply\/manualApplication\/?$/);
      const dayforceSuccessMatch = targetUrl.pathname.match(/^(?:\/[a-z]{2}-[A-Za-z]{2})?(\/[^/]+\/[^/]+\/jobs\/\d+)\/apply\/success\/?$/);
      return sourceUrl.protocol === "https:" && sourceUrl.hostname === "jobs.dayforcehcm.com" && !sourceUrl.port && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && !!(dayforceApplyMatch && (/\/apply\/manualApplication\/?$/.test(targetUrl.pathname) && isSameDayforceApplicationUrl(sourceUrl, targetUrl) || dayforceSuccessMatch?.[1] === dayforceApplyMatch[1]));
    }
    if (site === "isolved") {
      if (sourceUrl.protocol !== "https:" || !/(^|\.)isolvedhire\.com$/.test(sourceUrl.hostname) || sourceUrl.port || sourceUrl.username || sourceUrl.password || targetUrl.username || targetUrl.password) return false;
      if (/^\/jobs\/\d+\/?$/.test(sourceUrl.pathname)) return sourceUrl.pathname === targetUrl.pathname;
      const isolvedApplyMatch = sourceUrl.pathname.match(/^\/apply\/(\d+)-\d+\.php$/);
      if (!isolvedApplyMatch) return false;
      if (targetUrl.pathname === sourceUrl.pathname) return true;
      const origJobApps = targetUrl.searchParams.getAll("orig_job_app");
      const origJobAppMatch = origJobApps.length === 1 ? origJobApps[0].match(/^(\d+)-(\d+)$/) : null;
      return targetUrl.pathname === "/apply/thanks.php" && !!(origJobAppMatch && origJobAppMatch[1] === isolvedApplyMatch[1]);
    }
    if (site === "jacobs") {
      const jacobsJobIds = sourceUrl.searchParams.getAll("jobId");
      const jacobsTargetJobIds = targetUrl.searchParams.getAll("jobId");
      return sourceUrl.protocol === "https:" && sourceUrl.hostname === "careers.jacobs.com" && !sourceUrl.port && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && sourceUrl.pathname === "/en_US/careers/ApplicationReview" && ["/en_US/careers/ApplicationReview", "/en_US/careers/Success"].includes(targetUrl.pathname) && jacobsJobIds.length === 1 && /^\d+$/.test(jacobsJobIds[0]) && jacobsTargetJobIds.length === 1 && jacobsTargetJobIds[0] === jacobsJobIds[0];
    }
    if (site === "hrmdirect") return isSameClearcompanyApplicationUrl(sourceUrl, targetUrl);
    const trimTrailingSlash = pathUrl => pathUrl.pathname.replace(/\/$/, "");
    if (["eightfold", "paylocity", "ycombinator", "careerstoasttab"].includes(site)) {
      if (sourceUrl.protocol !== "https:" || sourceUrl.port || sourceUrl.username || sourceUrl.password || targetUrl.username || targetUrl.password) return false;
      if (site === "eightfold") {
        const eightfoldPids = sourceUrl.searchParams.getAll("pid");
        const eightfoldTargetPids = targetUrl.searchParams.getAll("pid");
        return (/(^|\.)eightfold\.ai$/.test(sourceUrl.hostname) || sourceUrl.hostname === "careers.qualcomm.com" || sourceUrl.hostname === "careers.vizientinc.com") && trimTrailingSlash(sourceUrl) === "/careers/apply" && ["/careers/apply", "/careers/apply/success"].includes(trimTrailingSlash(targetUrl)) && eightfoldPids.length === 1 && /^\d+$/.test(eightfoldPids[0]) && eightfoldTargetPids.length === 1 && eightfoldTargetPids[0] === eightfoldPids[0];
      }
      if (site === "paylocity") {
        const paylocityApplyMatch = trimTrailingSlash(sourceUrl).match(/^\/recruiting\/jobs\/apply\/(\d+)(?:\/[^/]+)*$/i);
        const paylocityTargetMatch = trimTrailingSlash(targetUrl).match(/^\/recruiting\/jobs\/(?:apply|success)\/(\d+)(?:\/[^/]+)*$/i);
        return /(^|\.)paylocity\.com$/.test(sourceUrl.hostname) && !!(paylocityApplyMatch && paylocityTargetMatch && paylocityApplyMatch[1] === paylocityTargetMatch[1]);
      }
      if (site === "ycombinator") return sourceUrl.hostname === "www.ycombinator.com" && /^\/companies\/[^/]+\/jobs\/[^/]+$/.test(trimTrailingSlash(sourceUrl)) && trimTrailingSlash(targetUrl) === trimTrailingSlash(sourceUrl);
      const toasttabGhJids = sourceUrl.searchParams.getAll("gh_jid");
      const toasttabTargetGhJids = targetUrl.searchParams.getAll("gh_jid");
      return sourceUrl.hostname === "careers.toasttab.com" && /^\/jobs\/[^/]+$/.test(trimTrailingSlash(sourceUrl)) && trimTrailingSlash(targetUrl) === trimTrailingSlash(sourceUrl) && toasttabGhJids.length <= 1 && toasttabTargetGhJids.length <= 1 && (toasttabGhJids.length === 0 ? toasttabTargetGhJids.length === 0 : /^\d+$/.test(toasttabGhJids[0]) && toasttabTargetGhJids[0] === toasttabGhJids[0]);
    }
    if (site === "bytedance" || site === "tiktok") {
      const resumeApplyMatch = trimTrailingSlash(sourceUrl).match(/^(\/(?:en\/|usds\/)?resume)\/\d+\/apply$/);
      const isAllowedHost = site === "bytedance" ? sourceUrl.hostname === "jobs.bytedance.com" : ["lifeattiktok.com", "www.lifeattiktok.com", "careers.tiktok.com", "careers.tiktokusds.com"].includes(sourceUrl.hostname);
      return sourceUrl.protocol === "https:" && isAllowedHost && !!resumeApplyMatch && (trimTrailingSlash(sourceUrl) === trimTrailingSlash(targetUrl) || trimTrailingSlash(targetUrl) === `${resumeApplyMatch[1]}/applied`);
    }
    if (site === "jobscore") {
      const jobscoreJobIds = sourceUrl.searchParams.getAll("job_id");
      const jobscoreTargetJobIds = targetUrl.searchParams.getAll("job_id");
      if (sourceUrl.protocol !== "https:" || sourceUrl.hostname !== "careers.jobscore.com" || jobscoreJobIds.length !== 1 || !jobscoreJobIds[0] || jobscoreTargetJobIds.length !== 1 || jobscoreTargetJobIds[0] !== jobscoreJobIds[0]) return false;
      return trimTrailingSlash(sourceUrl) === trimTrailingSlash(targetUrl) || /^\/apply_flow\/(?:standard_applications\/apply|applications\/go|ofccp\/form)$/.test(trimTrailingSlash(sourceUrl)) && /^\/apply_flow\/applications\/[^/]+\/completed$/.test(trimTrailingSlash(targetUrl));
    }
    if (trimTrailingSlash(sourceUrl) === trimTrailingSlash(targetUrl)) return true;
    if (site === "trinethire") {
      const trinetJobMatch = trimTrailingSlash(sourceUrl).match(/^\/companies\/(\d+)(?:-[^/]+)?\/jobs\/(\d+)(?:-[^/]+)?$/);
      const trinetThankYouMatch = trimTrailingSlash(targetUrl).match(/^\/(?:companies\/(\d+)(?:-[^/]+)?|confidential)\/jobs\/(\d+)(?:-[^/]+)?\/thank_you$/);
      return sourceUrl.origin === "https://app.trinethire.com" && !sourceUrl.username && !sourceUrl.password && !targetUrl.username && !targetUrl.password && !!(trinetJobMatch && trinetThankYouMatch && trinetJobMatch[2] === trinetThankYouMatch[2] && (trinetThankYouMatch[1] === undefined || trinetJobMatch[1] === trinetThankYouMatch[1]));
    }
    if (site === "jazzhr") {
      const jazzhrApplyMatch = trimTrailingSlash(sourceUrl).match(/^\/apply\/([^/]+)\/[^/]+$/);
      return sourceUrl.protocol === "https:" && /(^|\.)applytojob\.com$/.test(sourceUrl.hostname) && !!(jazzhrApplyMatch && jazzhrApplyMatch[1] !== "confirm" && trimTrailingSlash(targetUrl) === `/apply/confirm/${jazzhrApplyMatch[1]}`) && !targetUrl.searchParams.has("c");
    }
    if (site === "recruitee") {
      const recruiteeApplyMatch = trimTrailingSlash(sourceUrl).match(/^(.*\/o\/[^/]+)\/c\/new$/);
      return !!(recruiteeApplyMatch && trimTrailingSlash(targetUrl) === `${recruiteeApplyMatch[1]}/applied`);
    }
    if (site === "smartrecruiters") {
      const smartRecruitersJobPath = getSmartRecruitersJobPath(sourceUrl);
      return !!(smartRecruitersJobPath && trimTrailingSlash(targetUrl) === `${smartRecruitersJobPath}/success`);
    }
    if (site === "catsone") {
      const catsoneApplyMatch = trimTrailingSlash(sourceUrl).match(/^\/careers\/(\d+)(?:-[^/]+)?\/jobs\/\d+(?:-[^/]+)?\/apply$/);
      const jobTitles = targetUrl.searchParams.getAll("jobTitle");
      return !!(catsoneApplyMatch && RegExp(`^/careers/${catsoneApplyMatch[1]}(?:-[^/]+)?/success$`).test(trimTrailingSlash(targetUrl)) && jobTitles.length === 1 && jobTitles[0]?.trim());
    }
    if (site === "pinpointhq") {
      const pinpointApplicationMatch = trimTrailingSlash(sourceUrl).match(/^(\/(?:[a-z]{2}(?:-[A-Za-z]{2})?\/)?(?:postings|jobs)\/[^/]+)\/applications(?:\/new)?$/);
      return !!(pinpointApplicationMatch && trimTrailingSlash(targetUrl) === `${pinpointApplicationMatch[1]}/applications/thanks`);
    }
    if (site === "myworkday") {
      const workdayApplyMatch = trimTrailingSlash(sourceUrl).match(/^(.*)\/job\/.+\/apply(?:\/[^/]+)?$/);
      const jobApplicationIds = targetUrl.searchParams.getAll("Job_Application_ID");
      if (/(^|\.)myworkday(jobs(?:-impl)?|site)?\.com$/.test(sourceUrl.hostname) && workdayApplyMatch && trimTrailingSlash(targetUrl) === `${workdayApplyMatch[1]}/jobTasks/completed/application`) {
        const sourceJrIds = sourceUrl.searchParams.getAll("ti_id");
        const targetJrIds = targetUrl.searchParams.getAll("ti_id");
        return sourceJrIds.length === 1 && !!sourceJrIds[0]?.trim() && sourceJrIds[0] === sourceJrIds[0].trim() && targetJrIds.length === 1 && targetJrIds[0] === sourceJrIds[0];
      }
      return !!(/(^|\.)myworkday(jobs(?:-impl)?|site)?\.com$/.test(sourceUrl.hostname) && workdayApplyMatch && trimTrailingSlash(targetUrl) === workdayApplyMatch[1] && jobApplicationIds.length === 1 && jobApplicationIds[0]?.trim() && jobApplicationIds[0] === jobApplicationIds[0].trim() && !sourceUrl.searchParams.has("Job_Application_ID"));
    }
    if (site === "greenhouse" && trimTrailingSlash(targetUrl) === `${trimTrailingSlash(sourceUrl)}/confirmation` || site === "breezy" && /^\/p\/[^/]+\/apply$/.test(trimTrailingSlash(sourceUrl)) && trimTrailingSlash(targetUrl) === `${trimTrailingSlash(sourceUrl)}/submitted` || site === "gusto" && sourceUrl.hostname === "jobs.gusto.com" && /^\/postings\/[^/]+\/applicants\/new$/.test(trimTrailingSlash(sourceUrl)) && trimTrailingSlash(targetUrl) === trimTrailingSlash(sourceUrl).replace(/\/new$/, "") || site === "hiringthing" && /(^|\.)(?:hiringthing\.com|rippling-ats\.com)$/.test(sourceUrl.hostname) && /^\/job\/\d+\/[^/]+$/.test(trimTrailingSlash(sourceUrl)) && /^\/jobs\/eop_survey\/\d+$/.test(trimTrailingSlash(targetUrl))) return true;
    if (site === "metacareers" && sourceUrl.hostname === "www.metacareers.com" && /^\/profile\/create_application\/\d+$/.test(trimTrailingSlash(sourceUrl)) && trimTrailingSlash(targetUrl) === "/resume/response") {
      const successParams = targetUrl.searchParams.getAll("success");
      const reqParams = targetUrl.searchParams.getAll("req");
      return successParams.length === 0 && reqParams.length === 0 || successParams.length === 1 && successParams[0] === "1" && reqParams.length === 1 && reqParams[0] === trimTrailingSlash(sourceUrl).split("/").pop();
    }
    return false;
  } catch {
    return false;
  }
}
const getClearcompanyJobId = href => {
  try {
    const parsedUrl = new URL(href);
    if (parsedUrl.protocol !== "https:" || parsedUrl.port || parsedUrl.username || parsedUrl.password || !/^[a-z0-9-]+\.clearcompany\.com$/.test(parsedUrl.hostname)) return null;
    return parsedUrl.pathname.match(RegExp(`^/careers/jobs/(${UUID_PATTERN})/apply(?:/${UUID_PATTERN})?(?:/\\d+)?/?$`))?.[1] || null;
  } catch {
    return null;
  }
};
export function isSameClearcompanyApplicationUrl(sourceUrl, targetUrl) {
  const jobId = getClearcompanyJobId(sourceUrl.href);
  return !!(jobId && sourceUrl.origin === targetUrl.origin && jobId === getClearcompanyJobId(targetUrl.href));
}
export function matchesClearcompanySubmissionSender(senderUrl, pageUrl) {
  if (isSameClearcompanyApplicationUrl(senderUrl, pageUrl)) return true;
  const jobId = getClearcompanyJobId(senderUrl.href);
  const senderJrIds = senderUrl.searchParams.getAll("ti_id");
  const pageJrIds = pageUrl.searchParams.getAll("ti_id");
  const requisitionIds = pageUrl.searchParams.getAll("requisitionId");
  return !!(jobId && senderUrl.origin === pageUrl.origin && !pageUrl.username && !pageUrl.password && RegExp(`^/careers/login/magic-link/${UUID_PATTERN}/${UUID_PATTERN}/?$`).test(pageUrl.pathname) && requisitionIds.length === 1 && requisitionIds[0] === jobId && senderJrIds.length === 1 && senderJrIds[0].trim() !== "" && senderJrIds[0] === senderJrIds[0].trim() && pageJrIds.length === 1 && pageJrIds[0] === senderJrIds[0]);
}
export function rememberClearcompanySubmissionUrl(pageDocument, submissionUrl) {
  const documentState = pageDocument;
  try {
    const parsedUrl = new URL(submissionUrl);
    if (parsedUrl.href !== pageDocument.defaultView?.location.href) return;
    const jrIds = parsedUrl.searchParams.getAll("ti_id");
    if (!jrIds.length) return;
    const storedUrl = documentState.__tailoritClearcompanyApplicationUrl;
    if (!getClearcompanyJobId(submissionUrl) || jrIds.length !== 1 || !jrIds[0].trim() || jrIds[0] !== jrIds[0].trim() || storedUrl && (!isSameClearcompanyApplicationUrl(new URL(storedUrl), parsedUrl) || new URL(storedUrl).searchParams.get("ti_id") !== jrIds[0])) {
      delete documentState.__tailoritClearcompanyApplicationUrl;
      return;
    }
    documentState.__tailoritClearcompanyApplicationUrl = parsedUrl.href;
  } catch {
    delete documentState.__tailoritClearcompanyApplicationUrl;
  }
}
export function resolveClearcompanySubmissionUrl(pageDocument, currentUrl) {
  const documentState = pageDocument;
  try {
    if (currentUrl !== pageDocument.defaultView?.location.href || !documentState.__tailoritClearcompanyApplicationUrl) return null;
    const parsedUrl = new URL(currentUrl);
    const storedUrl = new URL(documentState.__tailoritClearcompanyApplicationUrl);
    const jrIds = parsedUrl.searchParams.getAll("ti_id");
    if (!isSameClearcompanyApplicationUrl(storedUrl, parsedUrl) || jrIds.length && (jrIds.length !== 1 || jrIds[0] !== storedUrl.searchParams.get("ti_id"))) {
      delete documentState.__tailoritClearcompanyApplicationUrl;
      return null;
    }
    if (jrIds.length) return null;
    parsedUrl.searchParams.set("ti_id", storedUrl.searchParams.get("ti_id"));
    return parsedUrl.href;
  } catch {
    return null;
  }
}
