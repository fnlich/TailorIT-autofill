var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "syncExternalJobQueryToCurrentPage",
    () => syncExternalJobQueryToCurrentPage
  ),
  parcelHelpers.export(exports, "useExternalJobStore", () => useExternalJobStore);
var _ahooks = require("ahooks"),
  _zustand = require("zustand"),
  _messaging = require("@plasmohq/messaging"),
  _externalJob = require("~api/externalJob"),
  _brandedAtsEntry = require("~contents/shared/branded-ats-entry"),
  _markdownConverter = require("~core/markdownConverter"),
  _utils = require("~core/utils"),
  _http = require("~enums/http"),
  _joblist = require("~enums/jobs/joblist"),
  _url = require("~store/url"),
  _checkLinkedin = require("~utils/checkLinkedin"),
  _jobId = require("~utils/job-id"),
  _trace = require("~utils/trace"),
  _profile = require("./profile");
let initialState = {
  page: "init",
  jobId: null,
  jobInfo: null,
  matchedSkillCount: 0,
  totalSkillCount: 0,
  matchedScore: 0,
  missingJobSkills: false,
  formValues: {
    jobTitle: "",
    url: "",
    companyName: "",
    jobDescription: "",
    companyId: undefined
  },
  analyzeStatus: "idle",
  scrapeFallbackStatus: "idle",
  isAddingAnotherJob: false,
  manualOverrideJobId: null,
  pendingOverrideJobId: null
};
function syncExternalJobQueryToCurrentPage({
  jobId: jobId,
  currentUrl: currentUrl = window.location.href,
  topLevelUrl: topLevelUrl = window.top.location.href,
  history: browserHistory = window.history,
  setCurrentTabUrl: setCurrentTabUrl = (0, _url.useUrlStore).getState().setCurrentTabUrl
}) {
  if (!jobId || !currentUrl || (0, _checkLinkedin.isLinkedinDomain)(topLevelUrl)) return null;
  try {
    let nextUrl = (0, _jobId.setJobIdInUrl)(currentUrl, jobId);
    return nextUrl !== currentUrl && browserHistory.replaceState(browserHistory.state, "", nextUrl),
      setCurrentTabUrl(nextUrl),
      nextUrl
  } catch (error) {
    return console.warn("Failed to sync external job ti_id to current page url:", error),
      null
  }
}
let scrapeFallbackRequestId = 0,
  addJobRequestId = 0,
  useExternalJobStore = (0, _zustand.create)((setState, getState) => ({
    ...initialState,
    setPage: page => {
      getState().page !== page && setState({ page: page })
    },
    addExternalJob: async jobFormValues => {
      let requestId = ++addJobRequestId,
        startUrl = window.location.href,
        isRequestCurrent = () => requestId === addJobRequestId && window.location.href === startUrl;
      (0, _trace.trackEvent)("autofill_external_job_parse_started", {
        user_id: _profile.useProfileStore.getState().userStage?.userId,
        source: (0, _utils.checkSupportStatus)() ? "supported_page" : "unsupported_page",
        jobTitle: jobFormValues.jobTitle,
        companyName: jobFormValues.companyName,
        url: window.location.href
      }),
        getState().setAndBroadcastAnalyzeStatus("loading");
      let externalJobId = await (0, _messaging.sendToBackground)({ name: "postExternalJobImport", body: jobFormValues });
      if (isRequestCurrent()) {
        if ("string" != typeof externalJobId || !externalJobId.trim()) {
          getState().setAndBroadcastAnalyzeStatus("error"),
            getState().setIsAddingAnotherJob(false);
          return
        }
        externalJobId
          && ((0, _checkLinkedin.isLinkedinDomain)(window.top.location.href)
            && (0, _messaging.sendToBackground)({
              name: "saveExternalJobId",
              body: {
                linkedinJobId: (0, _checkLinkedin.getCurrentJobId)(),
                externalJobId: externalJobId
              }
            }),
            setState({ jobId: externalJobId })),
          (0, _externalJob.pollingExternalJob)({
            api: async() => (0, _messaging.sendToBackground)({ name: "getExternalJobStatus", body: { jobId: externalJobId } }),
            checkSuccess: importStatus => _joblist.EXTERNAL_JOB_IMPORT_STATUS.IMPORTED === importStatus,
            checkFailed: importStatus => _joblist.EXTERNAL_JOB_IMPORT_STATUS.FAILED === importStatus,
            onSuccess: async() => {
              if (!isRequestCurrent()) return;
              let jobBannerDetail = await (0, _messaging.sendToBackground)({ name: "getJobBannerDetail", body: { jobId: externalJobId } });
              if (!isRequestCurrent()) return;
              syncExternalJobQueryToCurrentPage({ jobId: externalJobId })
                && (0, _brandedAtsEntry.rewriteHomeDepotApplyAnchors)(
                  document,
                  externalJobId,
                  (0, _jobId.extractJobIdFromUrl)(startUrl)
                ),
                getState().setJobInfo(jobBannerDetail),
                getState().setFormValues(initialState.formValues);
              let pendingOverrideJobId = getState().pendingOverrideJobId;
              pendingOverrideJobId
                && (getState().setManualOverrideJobId(pendingOverrideJobId),
                  getState().setPendingOverrideJobId(null)),
                getState().setAndBroadcastAnalyzeStatus("success"),
                getState().setIsAddingAnotherJob(false),
                (0, _trace.trackEvent)("autofill_external_job_parse_end", {
                  user_id: _profile.useProfileStore.getState().userStage?.userId,
                  source: (0, _utils.checkSupportStatus)() ? "supported_page" : "unsupported_page",
                  current_url: window.location.href,
                  status: "success",
                  external_job_id: externalJobId
                })
            },
            onError: () => {
              isRequestCurrent()
                && (getState().setAndBroadcastAnalyzeStatus("error"),
                  getState().setIsAddingAnotherJob(false),
                  (0, _trace.trackEvent)("autofill_external_job_parse_end", {
                    user_id: _profile.useProfileStore.getState().userStage?.userId,
                    source: (0, _utils.checkSupportStatus)() ? "supported_page" : "unsupported_page",
                    current_url: window.location.href,
                    status: "failed",
                    external_job_id: externalJobId
                  }))
            }
          })
      }
    },
    setAndBroadcastAnalyzeStatus: analyzeStatus => {
      setState({ analyzeStatus: analyzeStatus }),
        window.top === window.self && broadcastAnalyzeStatus(analyzeStatus)
    },
    setFormValues: partialFormValues => {
      setState(state => ({ formValues: { ...state.formValues, ...partialFormValues } }))
    },
    resetFormValues: () => {
      scrapeFallbackRequestId += 1,
        setState({
          formValues: initialState.formValues,
          scrapeFallbackStatus: initialState.scrapeFallbackStatus
        })
    },
    parsePageWithMarkdown: async() => {
      let timeoutId;
      let requestId = ++scrapeFallbackRequestId,
        startUrl = window.location.href,
        isRequestCurrent = () => requestId === scrapeFallbackRequestId && window.location.href === startUrl;
      setState({ scrapeFallbackStatus: "loading" });
      try {
        let{ html: html, iframeSrcs: iframeSrcs } = (0, _markdownConverter.extractCleanedHtml)();
        if (!html && 0 === iframeSrcs.length) {
          setState({ scrapeFallbackStatus: "error" });
          return
        }
        let timeoutMs = 3e4,
          parseResult = await Promise.race([
            (0, _messaging.sendToBackground)({ name: "parsePageMarkdown", body: { html: html, iframeSrcs: iframeSrcs } }),
            new Promise(resolve => {
              timeoutId = setTimeout(() => resolve(null), timeoutMs)
            })
          ]);
        if (!isRequestCurrent()) return;
        if (parseResult === _http.HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR || !parseResult || "number" == typeof parseResult) {
          setState({ scrapeFallbackStatus: "error" });
          return
        }
        let parsedFormValues = {};
        parseResult.job_title && (parsedFormValues.jobTitle = parseResult.job_title),
          parseResult.company?.company_name && (parsedFormValues.companyName = parseResult.company.company_name),
          parseResult.job_description && (parsedFormValues.jobDescription = parseResult.job_description),
          parseResult.company?.company_id && (parsedFormValues.companyId = parseResult.company.company_id),
          Object.keys(parsedFormValues).length > 0 && getState().setFormValues(parsedFormValues),
          setState({ scrapeFallbackStatus: "success" })
      } catch (error) {
        if (!isRequestCurrent()) return;
        console.error("[MarkdownFallback] Error:", error),
          setState({ scrapeFallbackStatus: "error" })
      } finally {
        clearTimeout(timeoutId)
      }
    },
    setIsAddingAnotherJob: isAddingAnotherJob => {
      getState().isAddingAnotherJob !== isAddingAnotherJob && setState({ isAddingAnotherJob: isAddingAnotherJob })
    },
    setJobInfo: jobInfo => {
      setState({ jobInfo: jobInfo })
    },
    setMatchedSkillCount: matchedSkillCount => {
      setState({ matchedSkillCount: matchedSkillCount })
    },
    setTotalSkillCount: totalSkillCount => {
      setState({ totalSkillCount: totalSkillCount })
    },
    setMatchedScore: matchedScore => {
      setState({ matchedScore: matchedScore })
    },
    setMissingJobSkills: missingJobSkills => {
      getState().missingJobSkills !== missingJobSkills && setState({ missingJobSkills: missingJobSkills })
    },
    setJobId: jobId => {
      getState().jobId !== jobId && setState({ jobId: jobId })
    },
    setManualOverrideJobId: manualOverrideJobId => {
      getState().manualOverrideJobId !== manualOverrideJobId && setState({ manualOverrideJobId: manualOverrideJobId })
    },
    setPendingOverrideJobId: pendingOverrideJobId => {
      getState().pendingOverrideJobId !== pendingOverrideJobId && setState({ pendingOverrideJobId: pendingOverrideJobId })
    },
    useExternalJobDetailRequest: () => {
      (0, _ahooks.useRequest)(
        async() => {
          let jobDetail = await (0, _messaging.sendToBackground)({ name: "getJobBannerDetail", body: { jobId: getState().jobId } });
          return jobDetail
        },
        {
          ready: !getState().isAddingAnotherJob && "success" !== getState().analyzeStatus && !!getState().jobId,
          refreshDeps: [getState().jobId, getState().analyzeStatus, getState().page, getState().isAddingAnotherJob],
          onBefore: () => {},
          onSuccess: jobDetail => {
            jobDetail && (getState().setAndBroadcastAnalyzeStatus("success"),
              getState().setJobInfo(jobDetail))
          }
        }
      )
    }
  })),
  broadcastAnalyzeStatus = analyzeStatus => {
    let preloadIframe = document.querySelector('iframe[src="/preload/"]');
    preloadIframe
      && preloadIframe.contentWindow
      && preloadIframe.contentWindow.postMessage(
        { type: "ImportJobStatus", analyzeStatus: analyzeStatus },
        "https://www.linkedin.com"
      )
  }
