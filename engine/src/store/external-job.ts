import { useRequest } from "../platform/ahooks-stub";
import { create } from "zustand";
import { sendToBackground } from "../platform/messaging";
import { pollingExternalJob } from "../api/external-job";
import { rewriteHomeDepotApplyAnchors } from "../fill/shared/branded-ats-entry";
import { extractCleanedHtml } from "../core/markdown-converter";
import { checkSupportStatus } from "../core/utils";
import { HTTP_STATUS_CODES } from "../utils/http-status";
import { EXTERNAL_JOB_IMPORT_STATUS } from "../constants/jobs/joblist";
import { useUrlStore } from "./url";
import { isLinkedinDomain, getCurrentJobId } from "../utils/check-linkedin";
import { setJobIdInUrl, extractJobIdFromUrl } from "../utils/job-id";
import { trackEvent } from "../utils/trace";
import { useProfileStore } from "./profile";
import { EXTERNAL_JOB_INITIAL_STATE, TIMEOUT_MS } from "../constants/store";
export function syncExternalJobQueryToCurrentPage({
  jobId,
  currentUrl = window.location.href,
  topLevelUrl = window.top.location.href,
  history: browserHistory = window.history,
  setCurrentTabUrl = useUrlStore.getState().setCurrentTabUrl
}) {
  if (!jobId || !currentUrl || isLinkedinDomain(topLevelUrl)) return null;
  try {
    const nextUrl = setJobIdInUrl(currentUrl, jobId);
    if (nextUrl !== currentUrl) browserHistory.replaceState(browserHistory.state, "", nextUrl);
    setCurrentTabUrl(nextUrl);
    return nextUrl;
  } catch (error) {
    console.warn("Failed to sync external job ti_id to current page url:", error);
    return null;
  }
}
let scrapeFallbackRequestId = 0;
let addJobRequestId = 0;
export const useExternalJobStore = create<any>((setState, getState) => ({
  ...EXTERNAL_JOB_INITIAL_STATE,
  setPage: page => {
    if (getState().page !== page) setState({
      page
    });
  },
  addExternalJob: async jobFormValues => {
    const requestId = ++addJobRequestId;
    const startUrl = window.location.href;
    const isRequestCurrent = () => requestId === addJobRequestId && window.location.href === startUrl;
    trackEvent("autofill_external_job_parse_started", {
      user_id: useProfileStore.getState().userStage?.userId,
      source: checkSupportStatus() ? "supported_page" : "unsupported_page",
      jobTitle: jobFormValues.jobTitle,
      companyName: jobFormValues.companyName,
      url: window.location.href
    });
    getState().setAndBroadcastAnalyzeStatus("loading");
    const externalJobId = await sendToBackground({
      name: "postExternalJobImport",
      body: jobFormValues
    });
    if (isRequestCurrent()) {
      if (typeof externalJobId !== "string" || !externalJobId.trim()) {
        getState().setAndBroadcastAnalyzeStatus("error");
        getState().setIsAddingAnotherJob(false);
        return;
      }
      if (externalJobId) {
        if (isLinkedinDomain(window.top.location.href)) sendToBackground({
          name: "saveExternalJobId",
          body: {
            linkedinJobId: getCurrentJobId(),
            externalJobId
          }
        });
        setState({
          jobId: externalJobId
        });
      }
      pollingExternalJob({
        api: async () => sendToBackground({
          name: "getExternalJobStatus",
          body: {
            jobId: externalJobId
          }
        }),
        checkSuccess: importStatus => EXTERNAL_JOB_IMPORT_STATUS.IMPORTED === importStatus,
        checkFailed: importStatus => EXTERNAL_JOB_IMPORT_STATUS.FAILED === importStatus,
        onSuccess: async () => {
          if (!isRequestCurrent()) return;
          const jobBannerDetail = await sendToBackground({
            name: "getJobBannerDetail",
            body: {
              jobId: externalJobId
            }
          });
          if (!isRequestCurrent()) return;
          if (syncExternalJobQueryToCurrentPage({
            jobId: externalJobId
          })) rewriteHomeDepotApplyAnchors(document, externalJobId, extractJobIdFromUrl(startUrl));
          getState().setJobInfo(jobBannerDetail);
          getState().setFormValues(EXTERNAL_JOB_INITIAL_STATE.formValues);
          const pendingOverrideJobId = getState().pendingOverrideJobId;
          if (pendingOverrideJobId) {
            getState().setManualOverrideJobId(pendingOverrideJobId);
            getState().setPendingOverrideJobId(null);
          }
          getState().setAndBroadcastAnalyzeStatus("success");
          getState().setIsAddingAnotherJob(false);
          trackEvent("autofill_external_job_parse_end", {
            user_id: useProfileStore.getState().userStage?.userId,
            source: checkSupportStatus() ? "supported_page" : "unsupported_page",
            current_url: window.location.href,
            status: "success",
            external_job_id: externalJobId
          });
        },
        onError: () => {
          if (isRequestCurrent()) {
            getState().setAndBroadcastAnalyzeStatus("error");
            getState().setIsAddingAnotherJob(false);
            trackEvent("autofill_external_job_parse_end", {
              user_id: useProfileStore.getState().userStage?.userId,
              source: checkSupportStatus() ? "supported_page" : "unsupported_page",
              current_url: window.location.href,
              status: "failed",
              external_job_id: externalJobId
            });
          }
        }
      });
    }
  },
  setAndBroadcastAnalyzeStatus: analyzeStatus => {
    setState({
      analyzeStatus
    });
    if (window.top === window.self) broadcastAnalyzeStatus(analyzeStatus);
  },
  setFormValues: partialFormValues => {
    setState(state => ({
      formValues: {
        ...state.formValues,
        ...partialFormValues
      }
    }));
  },
  resetFormValues: () => {
    scrapeFallbackRequestId += 1;
    setState({
      formValues: EXTERNAL_JOB_INITIAL_STATE.formValues,
      scrapeFallbackStatus: EXTERNAL_JOB_INITIAL_STATE.scrapeFallbackStatus
    });
  },
  parsePageWithMarkdown: async () => {
    let timeoutId;
    const requestId = ++scrapeFallbackRequestId;
    const startUrl = window.location.href;
    const isRequestCurrent = () => requestId === scrapeFallbackRequestId && window.location.href === startUrl;
    setState({
      scrapeFallbackStatus: "loading"
    });
    try {
      const {
        html,
        iframeSrcs
      } = extractCleanedHtml();
      if (!html && iframeSrcs.length === 0) {
        setState({
          scrapeFallbackStatus: "error"
        });
        return;
      }
      const parseResult = await Promise.race([sendToBackground({
        name: "parsePageMarkdown",
        body: {
          html,
          iframeSrcs
        }
      }), new Promise(resolve => {
        timeoutId = setTimeout(() => resolve(null), TIMEOUT_MS);
      })]);
      if (!isRequestCurrent()) return;
      if (parseResult === HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR || !parseResult || typeof parseResult === "number") {
        setState({
          scrapeFallbackStatus: "error"
        });
        return;
      }
      const parsedFormValues: Record<string, any> = {};
      if (parseResult.job_title) parsedFormValues.jobTitle = parseResult.job_title;
      if (parseResult.company?.company_name) parsedFormValues.companyName = parseResult.company.company_name;
      if (parseResult.job_description) parsedFormValues.jobDescription = parseResult.job_description;
      if (parseResult.company?.company_id) parsedFormValues.companyId = parseResult.company.company_id;
      if (Object.keys(parsedFormValues).length > 0) getState().setFormValues(parsedFormValues);
      setState({
        scrapeFallbackStatus: "success"
      });
    } catch (error) {
      if (!isRequestCurrent()) return;
      console.error("[MarkdownFallback] Error:", error);
      setState({
        scrapeFallbackStatus: "error"
      });
    } finally {
      clearTimeout(timeoutId);
    }
  },
  setIsAddingAnotherJob: isAddingAnotherJob => {
    if (getState().isAddingAnotherJob !== isAddingAnotherJob) setState({
      isAddingAnotherJob
    });
  },
  setJobInfo: jobInfo => {
    setState({
      jobInfo
    });
  },
  setMatchedSkillCount: matchedSkillCount => {
    setState({
      matchedSkillCount
    });
  },
  setTotalSkillCount: totalSkillCount => {
    setState({
      totalSkillCount
    });
  },
  setMatchedScore: matchedScore => {
    setState({
      matchedScore
    });
  },
  setMissingJobSkills: missingJobSkills => {
    if (getState().missingJobSkills !== missingJobSkills) setState({
      missingJobSkills
    });
  },
  setJobId: jobId => {
    if (getState().jobId !== jobId) setState({
      jobId
    });
  },
  setManualOverrideJobId: manualOverrideJobId => {
    if (getState().manualOverrideJobId !== manualOverrideJobId) setState({
      manualOverrideJobId
    });
  },
  setPendingOverrideJobId: pendingOverrideJobId => {
    if (getState().pendingOverrideJobId !== pendingOverrideJobId) setState({
      pendingOverrideJobId
    });
  },
  useExternalJobDetailRequest: () => {
    useRequest(async () => {
      const jobDetail = await sendToBackground({
        name: "getJobBannerDetail",
        body: {
          jobId: getState().jobId
        }
      });
      return jobDetail;
    }, {
      ready: !getState().isAddingAnotherJob && getState().analyzeStatus !== "success" && !!getState().jobId,
      refreshDeps: [getState().jobId, getState().analyzeStatus, getState().page, getState().isAddingAnotherJob],
      onBefore: () => {},
      onSuccess: jobDetail => {
        if (jobDetail) {
          getState().setAndBroadcastAnalyzeStatus("success");
          getState().setJobInfo(jobDetail);
        }
      }
    });
  }
}));
const broadcastAnalyzeStatus = analyzeStatus => {
  const preloadIframe = document.querySelector<HTMLIFrameElement>('iframe[src="/preload/"]');
  if (preloadIframe && preloadIframe.contentWindow) preloadIframe.contentWindow.postMessage({
    type: "ImportJobStatus",
    analyzeStatus
  }, "https://www.linkedin.com");
};
