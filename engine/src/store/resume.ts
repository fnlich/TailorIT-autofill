import { create } from "zustand";
import { sendToBackground } from "../platform/messaging";
import { Storage } from "../platform/storage";
import { isAutofillInfoSaveSuccess } from "../api/autofill-info";
import { shouldUseLegacyAgentCoverLetterDownload } from "../api/resume-helpers";
import { getAutofillInstance, agentResumeId, agentTailorId } from "../fill/session";
import { onAutofillCoverLetterGenerated } from "../fill/methods/cover-letter";
import { TAILOR_RESUME_ID_PREFIX } from "../constants/tailorit-web";
import { updateIframeUserInfo } from "../core/utils";
import { TEMPLATE_ID } from "../constants/jobs/resume";
import { STORAGE_KEY } from "../constants/storage";
import { useUrlStore } from "./url";
import { resolveCurrentJobId } from "../utils/current-job-id";
import { extractJobIdFromUrl } from "../utils/job-id";
import { shouldSyncResumeToAutofillOnUrl } from "../utils/tailorit-agent-page";
import { resolveResumeJobId } from "../utils/resume-job-id";
import { getResumeUploadFilename } from "../utils/resume-upload-filename";
import { withStructuredSkillList, extractSkillList } from "../utils/skill-list";
import { diffArrayFields, EDU_FIELD_MAP, WORK_FIELD_MAP } from "./autofill-diff";
import { resolveCoverLetterRefreshPlan, resolveAgentCoverLetterViewRequest } from "./cover-letter";
import { buildDefaultCoverLetterName, getCoverLetterDisplayName, resolveCoverLetterState, resolveCoverLetterDownloadRequest, buildEditWithAiCoverLetterSeed } from "./cover-letter-state";
import { useProfileStore } from "./profile";
import { shouldRefreshResumeBeforeAutofill } from "./resume-autofill-ready";
import { resolveInitLastUsedResumeState } from "./resume-init";
import { createTailorResumeFileNameLoader, resolveTailorResumeName } from "./resume-name";
import { INITIAL_RESUME_STATE } from "../constants/store";
const storage = new Storage();
let activeInitResumeTask = null;
function logResumeUploadDebug(label, details) {
  console.log(`[ResumeUploadDebug] ${label}`, details ?? {});
}
const isResumeAutofillSyncDisabled = async () => {
  const disableSyncConfig = await storage.get(STORAGE_KEY.EVAL_DISABLE_RESUME_AUTOFILL_SYNC);
  return disableSyncConfig === true || !!disableSyncConfig && typeof disableSyncConfig === "object" && disableSyncConfig.disabled === true && (!disableSyncConfig.expiresAt || disableSyncConfig.expiresAt > Date.now());
};
export const mapResumeDiagnoseToAutofillSections = resumeDiagnose => {
  const workExperience = resumeDiagnose.workExperience?.workExperienceDetails?.map(workDetail => ({
    job_title: workDetail.jobTitle,
    organization: workDetail.organization,
    location: workDetail.location,
    dates: {
      start_date: workDetail.dates?.startDate,
      completion_date: workDetail.dates?.isCurrent ? null : workDetail.dates?.completionDate,
      is_current: workDetail.dates?.isCurrent
    },
    summary: workDetail.summary?.jobDescription,
    job_descriptions: workDetail.jobDescriptions?.map(descriptionItem => descriptionItem.jobDescription)
  })) ?? [];
  const education = resumeDiagnose.education?.educationDetails?.map(educationDetail => ({
    organization: educationDetail.organization,
    accreditation: educationDetail.accreditation,
    gpa: educationDetail.gpa,
    dates: {
      start_date: educationDetail.dates?.startDate,
      completion_date: educationDetail.dates?.completionDate,
      is_current: educationDetail.dates?.isCurrent
    }
  })) ?? [];
  const skills = resumeDiagnose.skills?.skills ?? {};
  return {
    workExperience,
    education,
    skills
  };
};
function getAgentDataKey(agentData) {
  return JSON.stringify([agentData?.jobId ?? null, agentData?.resumeId ?? null, agentData?.tailorId ?? null, agentData?.diagnoseId ?? null, !!agentData?.useOriginalResume]);
}
function getInitResumeKey(pageUrl, userStage, currentTabJob, agentDataKey) {
  return JSON.stringify([pageUrl, extractJobIdFromUrl(pageUrl) || currentTabJob?.jobResult?.jobId || null, userStage?.userId ?? null, !!userStage?.logined, agentDataKey]);
}
export const syncResumeToAutofill = async (resumeId, resumeMap) => {
  const syncFunction: any = syncResumeToAutofill;
  const generation = (syncFunction.generation ?? 0) + 1;
  syncFunction.generation = generation;
  const startUrl = window.location.href;
  const resumeState = useResumeStore.getState();
  const lastUsedResume = resumeState.lastUsedResume;
  const disableUploadResume = resumeState.disableUploadResume;
  const isStillCurrent = () => {
    const latestState = useResumeStore.getState();
    return syncFunction.generation === generation && window.location.href === startUrl && latestState.lastUsedResume === lastUsedResume && latestState.disableUploadResume === disableUploadResume;
  };
  if (!(!resumeId || !shouldSyncResumeToAutofillOnUrl(startUrl) || (await isResumeAutofillSyncDisabled())) && isStillCurrent()) try {
    const isTailorResume = resumeId.startsWith(TAILOR_RESUME_ID_PREFIX);
    let resumeDetail = null;
    if (isTailorResume) resumeDetail = resumeMap[resumeId]?.resumeTailor;else {
      const diagnoseId = resumeMap[resumeId]?.diagnoseId;
      if (diagnoseId) {
        const diagnoseResponse = await sendToBackground({
          name: "getResumeDiagnose",
          body: {
            diagnoseId,
            resumeId
          }
        });
        resumeDetail = diagnoseResponse?.resumeDiagnose;
      }
    }
    if (!isStillCurrent()) return;
    if (resumeDetail) {
      const autofillInfoResponse = await sendToBackground({
        name: "getAutofillInfo",
        body: {
          withAutoUpdate: true,
          forceRefresh: true
        }
      });
      if (!isStillCurrent() || autofillInfoResponse?.autoUpdate === false) return;
      if (!autofillInfoResponse?.data) {
        console.warn("[AutofillInfo] Resume sync skipped", {
          reason: "missing_snapshot"
        });
        return;
      }
      const previousAutofillInfo = autofillInfoResponse.data;
      const {
        workExperience,
        education,
        skills
      } = mapResumeDiagnoseToAutofillSections(resumeDetail);
      const saveResponse = await sendToBackground({
        name: "updateAutofillSection",
        body: {
          updateSection: "automaticResume",
          structuredData: withStructuredSkillList({
            workExperience,
            education
          }, skills)
        }
      });
      if (!isStillCurrent()) return;
      if (!isAutofillInfoSaveSuccess(saveResponse)) {
        console.warn("[AutofillInfo] Resume sync failed", {
          reason: "save_failed"
        });
        return;
      }
      const changedFields = [];
      const previousEducation = previousAutofillInfo.education ?? [];
      const previousWorkExperience = previousAutofillInfo.workExperience ?? [];
      const previousSkillList = extractSkillList(previousAutofillInfo);
      diffArrayFields(previousEducation, education, EDU_FIELD_MAP, "education", changedFields);
      diffArrayFields(previousWorkExperience, workExperience, WORK_FIELD_MAP, "workExperience", changedFields);
      const nextSkillList = extractSkillList({
        skills
      });
      if (JSON.stringify(previousSkillList) !== JSON.stringify(nextSkillList)) changedFields.push("skill");
      if (changedFields.length > 0) useResumeStore.getState().setAutofillChangedFields(changedFields);
    }
  } catch (error) {
    console.error("[AutofillInfo] Resume sync failed", {
      reason: "request_failed"
    });
  }
};
export const updateAutofillInstance = (instanceUpdates = {}) => {
  const autofillInstance = getAutofillInstance();
  if (autofillInstance) for (const [key, value] of Object.entries(instanceUpdates)) autofillInstance[key] = value;
  updateIframeUserInfo(instanceUpdates);
};
let hasInitializedLastUsedResume = false;
let currentJobCoverLetterRequestId = 0;
let agentCoverLetterRequestId = 0;
let resumeListRequestId = 0;
let resumeSelectionVersion = 0;
let fillingResumeRequestId = 0;
async function resolveCurrentResumeJobId(currentTabJob) {
  const fallbackJobId = extractJobIdFromUrl(useUrlStore.getState().currentTabUrl || window.location.href);
  return resolveResumeJobId({
    currentTabJob,
    fallbackJobId,
    currentJobContextId: resolveCurrentJobId({
      pageUrl: useUrlStore.getState().currentTabUrl || window.location.href
    })
  });
}
const loadTailorResumeFileName = createTailorResumeFileNameLoader(async jobId => {
  const fileName = await sendToBackground({
    name: "getTailorResumeFileName",
    body: {
      jobId
    }
  });
  return typeof fileName === "string" ? fileName.trim() : "";
});
export const useResumeStore = create<any>((setState, getState) => ({
  ...INITIAL_RESUME_STATE,
  setTailorResumeName: tailorResumeName => setState({
    tailorResumeName
  }),
  setUserEditedResumeName: (resumeId, resumeName) => setState(state => ({
    userEditedResumeNames: {
      ...state.userEditedResumeNames,
      [resumeId]: resumeName
    }
  })),
  refreshResumeList: async (userStage, currentTabJob, options: Record<string, any> = {}) => {
    if (options.shouldContinue?.() === false) return;
    const requestId = ++resumeListRequestId;
    const requestUrl = useUrlStore.getState().currentTabUrl || window.location.href;
    const {
      fetchResumeCollection,
      fetchTailorHistory,
      fetchAgentTailorResume
    } = getState();
    const jobId = await resolveCurrentResumeJobId(currentTabJob);
    if (options.shouldContinue?.() === false) return;
    const [resumeCollection, tailorHistory, agentTailorResume, tailorResumeFileName] = await Promise.all([fetchResumeCollection(), fetchTailorHistory(jobId), fetchAgentTailorResume(jobId), loadTailorResumeFileName(jobId)]);
    if (options.shouldContinue?.() === false) return;
    const tailorResume = agentTailorResume || tailorHistory;
    const resumeMap = resumeCollection.reduce((resumeMapAccumulator, resume) => {
      resumeMapAccumulator[resume.resumeId + ""] = resume;
      return resumeMapAccumulator;
    }, {});
    let template = await storage.get(STORAGE_KEY.RESUME_TEMPLATE);
    if (options.shouldContinue?.() === false) return;
    if (!template) template = TEMPLATE_ID.standard;
    const personalInfo = useProfileStore.getState().userProfile?.profile?.personalInfo;
    const defaultTailorResumeName = resolveTailorResumeName({
      userStage,
      currentTabJob,
      firstName: personalInfo?.firstName,
      lastName: personalInfo?.lastName,
      apiName: tailorResumeFileName
    });
    if (tailorResume) {
      const tailorResumeKey = TAILOR_RESUME_ID_PREFIX + tailorResume?.tailorId;
      resumeMap[tailorResumeKey] = tailorResume;
      resumeCollection.unshift({
        ...tailorResume,
        resumeId: tailorResumeKey
      });
      template = tailorResume?.style?.template ?? TEMPLATE_ID.standard;
    }
    const {
      userEditedResumeNames
    } = getState();
    for (const resumeItem of resumeCollection) {
      const editedResumeName = userEditedResumeNames[resumeItem.resumeId];
      if (editedResumeName) {
        resumeItem.resumeName = editedResumeName;
        if (resumeMap[resumeItem.resumeId]) resumeMap[resumeItem.resumeId] = {
          ...resumeMap[resumeItem.resumeId],
          resumeName: editedResumeName
        };
      }
    }
    const tailorResumeId = tailorResume ? TAILOR_RESUME_ID_PREFIX + tailorResume.tailorId : null;
    const userEditedTailorName = tailorResumeId ? userEditedResumeNames[tailorResumeId] : undefined;
    const tailorResumeName = userEditedTailorName ?? defaultTailorResumeName ?? undefined;
    if (tailorResumeId && tailorResumeName !== undefined) {
      resumeMap[tailorResumeId].resumeName = tailorResumeName;
      resumeCollection[0].resumeName = tailorResumeName;
    }
    if (options.shouldContinue?.() !== false && requestId === resumeListRequestId && requestUrl === (useUrlStore.getState().currentTabUrl || window.location.href)) setState({
      tailorResume,
      template,
      resumeMap,
      resumeCollection,
      ...(tailorResumeName !== undefined ? {
        tailorResumeName
      } : {})
    });
  },
  setAgentTailorResume: async (tailorId, tailorResumeName) => {
    const requestId = ++resumeSelectionVersion;
    const requestUrl = useUrlStore.getState().currentTabUrl || window.location.href;
    const tailorResume = await sendToBackground({
      name: "getAgentTailorResume",
      body: {
        tailorId
      }
    });
    if (!tailorResume || requestId !== resumeSelectionVersion || requestUrl !== (useUrlStore.getState().currentTabUrl || window.location.href)) return;
    const {
      resumeMap,
      resumeCollection
    } = getState();
    const nextResumeMap = Object.fromEntries(Object.entries(resumeMap).filter(([resumeKey]) => !resumeKey.startsWith(TAILOR_RESUME_ID_PREFIX)));
    const tailorResumeId = TAILOR_RESUME_ID_PREFIX + tailorId;
    nextResumeMap[tailorResumeId] = tailorResume;
    const baseResumes = resumeCollection.filter(resume => !String(resume.resumeId ?? "").startsWith(TAILOR_RESUME_ID_PREFIX));
    const nextResumeCollection = [{
      ...tailorResume,
      resumeId: tailorResumeId
    }, ...baseResumes];
    setState({
      resumeMap: nextResumeMap,
      resumeCollection: nextResumeCollection,
      tailorResume,
      tailorResumeName: tailorResumeName ?? ""
    });
    getState().setLastUsedResume(tailorResumeId);
    syncResumeToAutofill(tailorResumeId, nextResumeMap);
  },
  initResume: async (isResumeRefresh, userState, currentTabJob, options: Record<string, any> = {}) => {
    if (options.shouldContinue?.() === false) return false;
    const requestUrl = useUrlStore.getState().currentTabUrl || window.location.href;
    const userStage = userState ?? useProfileStore.getState().userStage;
    const agentDataKey = getState().fromAgent ? getAgentDataKey(getState().agentData) : null;
    const initKey = getInitResumeKey(requestUrl, userStage, currentTabJob, agentDataKey);
    const isStillRelevant = () => {
      const latestUserStage = useProfileStore.getState().userStage;
      return options.shouldContinue?.() !== false && requestUrl === (useUrlStore.getState().currentTabUrl || window.location.href) && (!latestUserStage || latestUserStage.userId === userStage?.userId && !!latestUserStage.logined == !!userStage?.logined) && (agentDataKey === null ? !getState().fromAgent : getState().fromAgent && getAgentDataKey(getState().agentData) === agentDataKey);
    };
    if (!isStillRelevant()) return false;
    let sharedTask = activeInitResumeTask;
    if (sharedTask && sharedTask.key === initKey && sharedTask.shouldContinue() && !isResumeRefresh) sharedTask.owners.add(isStillRelevant);else {
      let resolveReplacement;
      const replacedPromise = new Promise(resolve => {
        resolveReplacement = resolve;
      });
      const newTask = {
        key: initKey,
        owners: new Set([isStillRelevant]),
        replaced: replacedPromise,
        replace: resolveReplacement,
        promise: Promise.resolve(false),
        shouldContinue: () => activeInitResumeTask === newTask && [...newTask.owners].some(owner => owner())
      };
      activeInitResumeTask = newTask;
      sharedTask?.replace(newTask);
      sharedTask = newTask;
      const continueOptions = {
        shouldContinue: newTask.shouldContinue
      };
      newTask.promise = (async () => {
        logResumeUploadDebug("initResume:start", {
          isResumeRefresh,
          userLoggedIn: !!userStage?.logined,
          jobId: currentTabJob?.jobResult?.jobId
        });
        const expectedRequestId = resumeListRequestId + 1;
        await getState().refreshResumeList(userStage, currentTabJob, continueOptions);
        const isLatestRequest = () => newTask.shouldContinue() && expectedRequestId === resumeListRequestId;
        if (!isLatestRequest() || (await getState().initLastUsedResume(isResumeRefresh, continueOptions), !isLatestRequest()) || (await getState().refreshCoverLetterState(currentTabJob, continueOptions), !isLatestRequest())) return false;
        const finalState = getState();
        logResumeUploadDebug("initResume:done", {
          resumeCollectionLength: finalState.resumeCollection.length,
          lastUsedResume: finalState.lastUsedResume,
          disableUploadResume: finalState.disableUploadResume,
          hasLastUsedResumeInMap: !!finalState.lastUsedResume && !!finalState.resumeMap[finalState.lastUsedResume]
        });
        return true;
      })().finally(() => {
        if (activeInitResumeTask === newTask) activeInitResumeTask = null;
      });
    }
    let waitingTask = sharedTask;
    try {
      while (isStillRelevant()) {
        const raceResult = await Promise.race([waitingTask.promise.then(ready => ({
          ready
        })), waitingTask.replaced.then(nextTask => ({
          next: nextTask
        }))]);
        if ("ready" in raceResult) return raceResult.ready && isStillRelevant();
        waitingTask.owners.delete(isStillRelevant);
        if (raceResult.next.key !== initKey) break;
        (waitingTask = raceResult.next).owners.add(isStillRelevant);
      }
      return false;
    } finally {
      waitingTask.owners.delete(isStillRelevant);
    }
  },
  ensureResumeReadyForAutofill: async (options: Record<string, any> = {}) => {
    const state = getState();
    const userStage = options.userState ?? useProfileStore.getState().userStage;
    const requestUrl = useUrlStore.getState().currentTabUrl || window.location.href;
    const agentDataKey = state.fromAgent ? getAgentDataKey(state.agentData) : undefined;
    const shouldContinue = () => options.shouldContinue?.() !== false && (agentDataKey === undefined || getState().fromAgent && getAgentDataKey(getState().agentData) === agentDataKey);
    if (!shouldContinue()) return;
    const continueOptions = {
      shouldContinue
    };
    const shouldRefresh = shouldRefreshResumeBeforeAutofill({
      disableUploadResume: state.disableUploadResume,
      userLoggedIn: !!userStage?.logined,
      fromAgent: state.fromAgent,
      agentData: state.agentData,
      lastUsedResume: state.lastUsedResume,
      resumeMap: state.resumeMap,
      resumeCollectionLength: state.resumeCollection.length
    });
    logResumeUploadDebug("ensure:start", {
      shouldRefresh,
      userLoggedIn: !!userStage?.logined,
      disableUploadResume: state.disableUploadResume,
      lastUsedResume: state.lastUsedResume,
      resumeCollectionLength: state.resumeCollection.length,
      resumeMapHasLastUsedResume: !!state.lastUsedResume && !!state.resumeMap[state.lastUsedResume],
      fromAgent: state.fromAgent,
      hasAgentResumeId: !!state.agentData?.resumeId,
      hasAgentTailorId: !!state.agentData?.tailorId
    });
    const hasPendingInit = activeInitResumeTask?.key === getInitResumeKey(requestUrl, userStage, options.currentTabJob, agentDataKey ?? null) && activeInitResumeTask.shouldContinue();
    if (shouldRefresh || hasPendingInit) {
      const isReady = await getState().initResume(false, userStage, options.currentTabJob, continueOptions);
      const latestUserStage = useProfileStore.getState().userStage;
      if (!isReady || !shouldContinue() || latestUserStage && (latestUserStage.userId !== userStage?.userId || !!latestUserStage.logined != !!userStage?.logined) || requestUrl !== (useUrlStore.getState().currentTabUrl || window.location.href)) return;
    }
    if (shouldContinue()) await getState().updateFillingResume(continueOptions);
  },
  refreshCoverLetterState: async (currentTabJob, options: Record<string, any> = {}) => {
    if (options.shouldContinue?.() === false) return;
    const jobId = await resolveCurrentResumeJobId(currentTabJob);
    if (options.shouldContinue?.() === false) return;
    const refreshPlan = resolveCoverLetterRefreshPlan({
      jobId: jobId ?? undefined
    });
    if (refreshPlan.currentJobId) await getState().refreshCurrentJobCoverLetter(refreshPlan.currentJobId, currentTabJob?.jobResult?.jobTitle, options);
    if (options.shouldContinue?.() !== false) await getState().refreshAgentCoverLetter(currentTabJob, options);
  },
  refreshAgentCoverLetter: async (currentTabJob, options: Record<string, any> = {}) => {
    if (options.shouldContinue?.() === false) return;
    const requestId = ++agentCoverLetterRequestId;
    const requestUrl = window.location.href;
    const {
      disableUploadResume,
      agentCoverLetter,
      setAgentCoverLetter
    } = getState();
    if (disableUploadResume) {
      setAgentCoverLetter(null);
      return;
    }
    const viewRequest = resolveAgentCoverLetterViewRequest({
      url: window.location.href,
      agentCoverLetter
    });
    if (!viewRequest) {
      setAgentCoverLetter(null);
      return;
    }
    try {
      let coverLetter = await sendToBackground({
        name: "getAgentCoverLetter",
        body: viewRequest
      });
      if (options.shouldContinue?.() === false || requestId !== agentCoverLetterRequestId || window.location.href !== requestUrl || getState().disableUploadResume !== disableUploadResume) return;
      if (coverLetter?.coverLetterId) {
        const personalInfo = useProfileStore.getState().userProfile?.profile?.personalInfo;
        const fullName = [personalInfo?.firstName, personalInfo?.lastName].filter(Boolean).join(" ");
        const defaultCoverLetterName = buildDefaultCoverLetterName(fullName, currentTabJob?.jobResult?.jobTitle);
        coverLetter = {
          ...coverLetter,
          coverLetterName: getCoverLetterDisplayName(coverLetter.coverLetterName, defaultCoverLetterName)
        };
      }
      setAgentCoverLetter(coverLetter ?? null);
    } catch (error) {
      console.error("Failed to refresh agent cover letter", error);
    }
  },
  initLastUsedResume: async (isResumeRefresh = false, options: Record<string, any> = {}) => {
    if (options.shouldContinue?.() === false) return;
    const requestId = resumeListRequestId;
    const requestUrl = useUrlStore.getState().currentTabUrl || window.location.href;
    const isStillCurrent = () => options.shouldContinue?.() !== false && requestId === resumeListRequestId && requestUrl === (useUrlStore.getState().currentTabUrl || window.location.href);
    const isFirstLoad = !hasInitializedLastUsedResume;
    const disableUploadResume = (await storage.get(STORAGE_KEY.DISABLE_RESUME_UPLOAD)) ?? false;
    const storedLastUsedResume = (await storage.get(STORAGE_KEY.LAST_USED_RESUME)) ?? undefined;
    const lastUsedOriginalResume = (await storage.get(STORAGE_KEY.LAST_USED_ORIGINAL_RESUME)) ?? false;
    if (!isStillCurrent()) return;
    const state = getState();
    const previousLastUsedResume = state.lastUsedResume;
    const {
      lastUsedResume,
      shouldSyncResumeToAutofill,
      shouldPersistLastUsedResume
    } = resolveInitLastUsedResumeState({
      isFirstLoad,
      isResumeRefresh,
      disableUploadResume,
      storedLastUsedResume,
      previousLastUsedResumeInState: previousLastUsedResume,
      resumeCollection: state.resumeCollection,
      tailorResume: state.tailorResume,
      agentResumeId,
      agentTailorId
    });
    setState({
      disableUploadResume,
      lastUsedResume,
      lastUsedOriginalResume
    });
    if (shouldPersistLastUsedResume) await storage.set(STORAGE_KEY.LAST_USED_RESUME, lastUsedResume);
    if (isStillCurrent()) {
      if (shouldSyncResumeToAutofill) syncResumeToAutofill(lastUsedResume, state.resumeMap);
      if (isFirstLoad) hasInitializedLastUsedResume = true;
    }
  },
  fetchResumeCollection: async () => {
    const resumeCollection = await sendToBackground({
      name: "getResumeCollection"
    });
    return resumeCollection;
  },
  fetchAgentTailorResume: async jobId => {
    if (!agentTailorId && !jobId) return null;
    try {
      const agentTailorResume = await sendToBackground({
        name: "getAgentTailorResume",
        body: agentTailorId ? {
          tailorId: agentTailorId
        } : {
          jobId
        }
      });
      return agentTailorResume;
    } catch {
      return null;
    }
  },
  fetchTailorHistory: async jobId => {
    if (!jobId) return null;
    try {
      const tailorHistory = await sendToBackground({
        name: "getTailorResume",
        body: {
          jobId
        }
      });
      return tailorHistory;
    } catch {
      return null;
    }
  },
  setLastUsedResume: lastUsedResume => {
    ++resumeSelectionVersion;
    setState({
      lastUsedResume
    });
    storage.set(STORAGE_KEY.LAST_USED_RESUME, lastUsedResume);
  },
  setLastUsedOriginalResume: lastUsedOriginalResume => {
    ++resumeSelectionVersion;
    setState({
      lastUsedOriginalResume
    });
    storage.set(STORAGE_KEY.LAST_USED_ORIGINAL_RESUME, lastUsedOriginalResume);
  },
  setDisableUploadResume: disableUploadResume => {
    setState({
      disableUploadResume
    });
    storage.set(STORAGE_KEY.DISABLE_RESUME_UPLOAD, disableUploadResume);
  },
  setTemplate: template => {
    setState({
      template
    });
    storage.set(STORAGE_KEY.RESUME_TEMPLATE, template);
  },
  setOpenResumeSelector: openResumeSelector => {
    setState({
      openResumeSelector
    });
  },
  setOpenAutofillInfo: (openAutofillInfo, initialSection = null) => {
    setState({
      openAutofillInfo,
      autofillInfoInitialSection: openAutofillInfo ? initialSection : null
    });
  },
  setAutofillChangedFields: changedFields => {
    setState({
      autofillChangedFields: changedFields
    });
  },
  clearAutofillChangedField: fieldToClear => {
    setState(state => ({
      autofillChangedFields: state.autofillChangedFields.filter(changedField => changedField !== fieldToClear)
    }));
  },
  setFromAgent: fromAgent => setState({
    fromAgent
  }),
  setAgentData: agentData => {
    ++resumeSelectionVersion;
    setState({
      agentData
    });
  },
  setAgentCoverLetter: agentCoverLetter => {
    agentCoverLetterRequestId += 1;
    setState({
      agentCoverLetter
    });
  },
  setCurrentJobCoverLetter: currentJobCoverLetter => {
    currentJobCoverLetterRequestId += 1;
    setState({
      currentJobCoverLetter
    });
  },
  setEditWithAiCoverLetterSeed: coverLetterSeed => setState({
    editWithAiCoverLetterSeed: coverLetterSeed
  }),
  setCoverLetterDetectionStatus: detectionStatus => setState({
    coverLetterDetectionStatus: detectionStatus
  }),
  setOpenCoverLetterPreview: openCoverLetterPreview => setState({
    openCoverLetterPreview
  }),
  refreshCurrentJobCoverLetter: async (jobId, jobTitle, options: Record<string, any> = {}) => {
    if (options.shouldContinue?.() === false) return;
    const requestId = ++currentJobCoverLetterRequestId;
    const requestJobId = extractJobIdFromUrl(useUrlStore.getState().currentTabUrl || window.location.href);
    setState({
      currentJobCoverLetter: null
    });
    if (!jobId) return;
    let coverLetter = null;
    coverLetter = await sendToBackground({
      name: "getCurrentCoverLetter",
      body: {
        jobId
      }
    });
    if (options.shouldContinue?.() !== false && requestId === currentJobCoverLetterRequestId && requestJobId === extractJobIdFromUrl(useUrlStore.getState().currentTabUrl || window.location.href)) {
      if (coverLetter?.coverLetterId) {
        const personalInfo = useProfileStore.getState().userProfile?.profile?.personalInfo;
        const fullName = [personalInfo?.firstName, personalInfo?.lastName].filter(Boolean).join(" ");
        const defaultCoverLetterName = buildDefaultCoverLetterName(fullName, jobTitle);
        coverLetter = {
          ...coverLetter,
          coverLetterName: getCoverLetterDisplayName(coverLetter.coverLetterName, defaultCoverLetterName)
        };
      }
      setState({
        currentJobCoverLetter: coverLetter
      });
    }
  },
  updateFillingResume: async (options: Record<string, any> = {}) => {
    if (options.shouldContinue?.() === false) return;
    const requestId = ++fillingResumeRequestId;
    const requestUrl = useUrlStore.getState().currentTabUrl || window.location.href;
    const {
      fromAgent,
      agentData,
      disableUploadResume,
      resumeMap,
      lastUsedResume,
      lastUsedOriginalResume,
      template,
      tailorResumeName,
      agentCoverLetter,
      currentJobCoverLetter
    } = getState();
    const agentDataKey = fromAgent ? getAgentDataKey(agentData) : undefined;
    const applyInstanceUpdate = instanceUpdates => {
      if (options.shouldContinue?.() !== false && (agentDataKey === undefined || getState().fromAgent && getAgentDataKey(getState().agentData) === agentDataKey)) updateAutofillInstance(instanceUpdates);
    };
    logResumeUploadDebug("updateFillingResume:start", {
      fromAgent,
      disableUploadResume,
      lastUsedResume,
      lastUsedOriginalResume,
      resumeCollectionLength: getState().resumeCollection.length,
      resumeMapHasLastUsedResume: !!lastUsedResume && !!resumeMap[lastUsedResume],
      hasAgentResumeId: !!agentData?.resumeId,
      hasAgentTailorId: !!agentData?.tailorId
    });
    if (fromAgent && agentData && agentData.tailorId) {
      const agentTailorResume = await sendToBackground({
        name: "getAgentTailorResume",
        body: {
          tailorId: agentData.tailorId
        }
      }).catch(() => null);
      const latestState = getState();
      if (options.shouldContinue?.() === false || requestId !== fillingResumeRequestId || requestUrl !== (useUrlStore.getState().currentTabUrl || window.location.href) || latestState.fromAgent !== fromAgent || latestState.agentData?.tailorId !== agentData.tailorId || latestState.disableUploadResume !== disableUploadResume || latestState.lastUsedResume !== lastUsedResume || latestState.template !== template) return;
      if (agentTailorResume?.resumeTailor && Array.isArray(agentTailorResume.resumeTailor.sections)) {
        applyInstanceUpdate({
          disableUploadResume: false,
          resumeInfo: {
            tailorId: agentData.tailorId,
            tailor: true,
            tailorResume: agentTailorResume,
            template,
            resumeName: getResumeUploadFilename({
              selectedResume: agentTailorResume,
              isTailorResume: true,
              tailorResumeName
            })
          }
        });
        logResumeUploadDebug("updateFillingResume:set-tailor-agent", {
          tailorId: agentData.tailorId,
          hasTailorResume: !!agentTailorResume
        });
      } else applyInstanceUpdate({
        disableUploadResume: true,
        resumeInfo: {
          template,
          resumeName: undefined
        }
      });
    } else if (fromAgent && agentData && agentData.resumeId) {
      applyInstanceUpdate({
        disableUploadResume: false,
        resumeInfo: {
          id: agentData.resumeId,
          diagnoseId: agentData.diagnoseId ?? resumeMap[agentData.resumeId]?.diagnoseId,
          template,
          resumeName: getResumeUploadFilename({
            selectedResume: resumeMap[agentData.resumeId],
            isTailorResume: false
          }),
          useOriginalResume: agentData.useOriginalResume
        }
      });
      logResumeUploadDebug("updateFillingResume:set-base-agent", {
        resumeId: agentData.resumeId,
        diagnoseId: agentData.diagnoseId ?? resumeMap[agentData.resumeId]?.diagnoseId,
        hasResumeInMap: !!resumeMap[agentData.resumeId]
      });
    } else if (fromAgent) {
      applyInstanceUpdate({
        disableUploadResume: true,
        resumeInfo: {
          id: undefined,
          tailorId: undefined,
          diagnoseId: undefined,
          template,
          resumeName: undefined
        }
      });
      logResumeUploadDebug("updateFillingResume:block-missing-agent-resume", {
        reason: "agent resume snapshot is missing"
      });
    } else if (lastUsedResume === undefined) {
      applyInstanceUpdate({
        disableUploadResume,
        resumeInfo: {
          id: undefined,
          tailorId: undefined,
          diagnoseId: undefined,
          template,
          resumeName: undefined
        }
      });
      logResumeUploadDebug("updateFillingResume:set-empty", {
        reason: "lastUsedResume is undefined"
      });
    } else if (lastUsedResume && lastUsedResume.startsWith(TAILOR_RESUME_ID_PREFIX)) {
      applyInstanceUpdate({
        disableUploadResume,
        resumeInfo: {
          tailorId: lastUsedResume.replace(TAILOR_RESUME_ID_PREFIX, ""),
          tailor: true,
          tailorResume: resumeMap[lastUsedResume],
          template,
          resumeName: getResumeUploadFilename({
            selectedResume: resumeMap[lastUsedResume],
            isTailorResume: true,
            tailorResumeName
          })
        }
      });
      logResumeUploadDebug("updateFillingResume:set-tailor", {
        lastUsedResume,
        tailorId: lastUsedResume.replace(TAILOR_RESUME_ID_PREFIX, ""),
        hasTailorResume: !!resumeMap[lastUsedResume]
      });
    } else {
      applyInstanceUpdate({
        disableUploadResume,
        resumeInfo: {
          id: lastUsedResume,
          diagnoseId: resumeMap[lastUsedResume]?.diagnoseId,
          template,
          resumeName: getResumeUploadFilename({
            selectedResume: resumeMap[lastUsedResume],
            isTailorResume: false
          }),
          useOriginalResume: lastUsedOriginalResume
        }
      });
      logResumeUploadDebug("updateFillingResume:set-base", {
        resumeId: lastUsedResume,
        diagnoseId: resumeMap[lastUsedResume]?.diagnoseId,
        hasResumeInMap: !!resumeMap[lastUsedResume],
        useOriginalResume: lastUsedOriginalResume
      });
    }
    const {
      activeCoverLetter
    } = resolveCoverLetterState({
      detectionStatus: "",
      agentCoverLetter,
      currentJobCoverLetter
    });
    const downloadRequest = resolveCoverLetterDownloadRequest({
      useLegacyDownload: shouldUseLegacyAgentCoverLetterDownload(window.location.href),
      agentCoverLetter,
      currentJobCoverLetter
    });
    const fillingCoverLetter = activeCoverLetter ? {
      ...activeCoverLetter,
      markdown: downloadRequest?.markdown || activeCoverLetter.markdown || "",
      useLegacyDownload: downloadRequest?.useLegacyDownload || false
    } : null;
    applyInstanceUpdate({
      coverLetter: fillingCoverLetter
    });
  }
}));
onAutofillCoverLetterGenerated(generatedCoverLetter => {
  const coverLetterSeed = buildEditWithAiCoverLetterSeed(generatedCoverLetter);
  if (coverLetterSeed) useResumeStore.getState().setEditWithAiCoverLetterSeed(coverLetterSeed);
});
