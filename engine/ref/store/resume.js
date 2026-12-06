var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "mapResumeDiagnoseToAutofillSections",
    () => mapResumeDiagnoseToAutofillSections
  ),
  parcelHelpers.export(exports, "syncResumeToAutofill", () => syncResumeToAutofill),
  parcelHelpers.export(exports, "updateAutofillInstance", () => updateAutofillInstance),
  parcelHelpers.export(exports, "useResumeStore", () => useResumeStore);
var _zustand = require("zustand"),
  _messaging = require("@plasmohq/messaging"),
  _storage = require("@plasmohq/storage"),
  _autofillInfo = require("~api/autofill-info"),
  _resumeHelpers = require("~api/resume-helpers"),
  _contents = require("~contents"),
  _coverLetter = require("~contents/methods/cover-letter"),
  _constants = require("~contents/shared/constants"),
  _utils = require("~core/utils"),
  _resume = require("~enums/jobs/resume"),
  _storage2 = require("~enums/storage"),
  _url = require("~store/url"),
  _currentJobId = require("~utils/current-job-id"),
  _jobId = require("~utils/job-id"),
  _tailoritAgentPage = require("~utils/tailorit-agent-page"),
  _resumeJobId = require("~utils/resume-job-id"),
  _resumeUploadFilename = require("~utils/resume-upload-filename"),
  _skillList = require("~utils/skill-list"),
  _autofillDiff = require("./autofill-diff"),
  _coverLetter2 = require("./cover-letter"),
  _coverLetterState = require("./cover-letter-state"),
  _profile = require("./profile"),
  _resumeAutofillReady = require("./resume-autofill-ready"),
  _resumeInit = require("./resume-init"),
  _resumeName = require("./resume-name");
let storage = new _storage.Storage, activeInitResumeTask = null;
function logResumeUploadDebug(label, details) {
  console.log(`[ResumeUploadDebug] ${label}`, details ?? {})
}
let isResumeAutofillSyncDisabled = async() => {
    let disableSyncConfig = await storage.get(_storage2.STORAGE_KEY.EVAL_DISABLE_RESUME_AUTOFILL_SYNC);
    return true === disableSyncConfig
      || !!disableSyncConfig
        && "object" == typeof disableSyncConfig
        && true === disableSyncConfig.disabled
        && (!disableSyncConfig.expiresAt || disableSyncConfig.expiresAt > Date.now())
  },
  mapResumeDiagnoseToAutofillSections = resumeDiagnose => {
    let workExperience = resumeDiagnose.workExperience?.workExperienceDetails?.map(workDetail => ({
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
        }))
        ?? [],
      education = resumeDiagnose.education?.educationDetails?.map(educationDetail => ({
          organization: educationDetail.organization,
          accreditation: educationDetail.accreditation,
          gpa: educationDetail.gpa,
          dates: {
            start_date: educationDetail.dates?.startDate,
            completion_date: educationDetail.dates?.completionDate,
            is_current: educationDetail.dates?.isCurrent
          }
        }))
        ?? [],
      skills = resumeDiagnose.skills?.skills ?? {};
    return { workExperience: workExperience, education: education, skills: skills }
  };
function getAgentDataKey(agentData) {
  return JSON.stringify([
    agentData?.jobId ?? null,
    agentData?.resumeId ?? null,
    agentData?.tailorId ?? null,
    agentData?.diagnoseId ?? null,
    !!agentData?.useOriginalResume
  ])
}
function getInitResumeKey(pageUrl, userStage, currentTabJob, agentDataKey) {
  return JSON.stringify([
    pageUrl,
    (0, _jobId.extractJobIdFromUrl)(pageUrl) || currentTabJob?.jobResult?.jobId || null,
    userStage?.userId ?? null,
    !!userStage?.logined,
    agentDataKey
  ])
}
let syncResumeToAutofill = async(resumeId, resumeMap) => {
    let syncFunction = syncResumeToAutofill,
      generation = (syncFunction.generation ?? 0) + 1;
    syncFunction.generation = generation;
    let startUrl = window.location.href,
      resumeState = useResumeStore.getState(),
      lastUsedResume = resumeState.lastUsedResume,
      disableUploadResume = resumeState.disableUploadResume,
      isStillCurrent = () => {
        let latestState = useResumeStore.getState();
        return syncFunction.generation === generation
          && window.location.href === startUrl
          && latestState.lastUsedResume === lastUsedResume
          && latestState.disableUploadResume === disableUploadResume
      };
    if (!(!resumeId
        || !(0, _tailoritAgentPage.shouldSyncResumeToAutofillOnUrl)(startUrl)
        || await isResumeAutofillSyncDisabled())
      && isStillCurrent())
      try {
        let isTailorResume = resumeId.startsWith(_constants.TAILOR_RESUME_ID_PREFIX),
          resumeDetail = null;
        if (isTailorResume) resumeDetail = resumeMap[resumeId]?.resumeTailor;
        else {
          let diagnoseId = resumeMap[resumeId]?.diagnoseId;
          if (diagnoseId) {
            let diagnoseResponse = await (0, _messaging.sendToBackground)({
              name: "getResumeDiagnose",
              body: { diagnoseId: diagnoseId, resumeId: resumeId }
            });
            resumeDetail = diagnoseResponse?.resumeDiagnose
          }
        }
        if (!isStillCurrent()) return;
        if (resumeDetail) {
          let autofillInfoResponse = await (0, _messaging.sendToBackground)({ name: "getAutofillInfo", body: { withAutoUpdate: true, forceRefresh: true } });
          if (!isStillCurrent() || autofillInfoResponse?.autoUpdate === false) return;
          if (!autofillInfoResponse?.data) {
            console.warn("[AutofillInfo] Resume sync skipped", { reason: "missing_snapshot" });
            return
          }
          let previousAutofillInfo = autofillInfoResponse.data,
            { workExperience: workExperience, education: education, skills: skills } = mapResumeDiagnoseToAutofillSections(resumeDetail),
            saveResponse = await (0, _messaging.sendToBackground)({
              name: "updateAutofillSection",
              body: {
                updateSection: "automaticResume",
                structuredData: (0, _skillList.withStructuredSkillList)(
                  { workExperience: workExperience, education: education },
                  skills
                )
              }
            });
          if (!isStillCurrent()) return;
          if (!(0, _autofillInfo.isAutofillInfoSaveSuccess)(saveResponse)) {
            console.warn("[AutofillInfo] Resume sync failed", { reason: "save_failed" });
            return
          }
          let changedFields = [],
            previousEducation = previousAutofillInfo.education ?? [],
            previousWorkExperience = previousAutofillInfo.workExperience ?? [],
            previousSkillList = (0, _skillList.extractSkillList)(previousAutofillInfo);
          (0, _autofillDiff.diffArrayFields)(
            previousEducation,
            education,
            _autofillDiff.EDU_FIELD_MAP,
            "education",
            changedFields
          ),
            (0, _autofillDiff.diffArrayFields)(
              previousWorkExperience,
              workExperience,
              _autofillDiff.WORK_FIELD_MAP,
              "workExperience",
              changedFields
            );
          let nextSkillList = (0, _skillList.extractSkillList)({ skills: skills });
          JSON.stringify(previousSkillList) !== JSON.stringify(nextSkillList) && changedFields.push("skill"),
            changedFields.length > 0 && useResumeStore.getState().setAutofillChangedFields(changedFields)
        }
      } catch (error) {
        console.error("[AutofillInfo] Resume sync failed", { reason: "request_failed" })
      }
  },
  updateAutofillInstance = (instanceUpdates = {}) => {
    let autofillInstance = (0, _contents.getAutofillInstance)();
    if (autofillInstance) for (let[key, value]of Object.entries(instanceUpdates)) autofillInstance[key] = value;
    (0, _utils.updateIframeUserInfo)(instanceUpdates)
  },
  INITIAL_RESUME_STATE = {
    resumeMap: {},
    resumeCollection: [],
    tailorResume: null,
    lastUsedResume: undefined,
    lastUsedOriginalResume: false,
    tailorResumeName: "",
    disableUploadResume: false,
    template: _resume.TEMPLATE_ID.standard,
    openResumeSelector: false,
    openAutofillInfo: false,
    autofillInfoInitialSection: null,
    autofillChangedFields: [],
    enableUploadResume: true,
    fromAgent: false,
    agentData: null,
    agentCoverLetter: null,
    currentJobCoverLetter: null,
    editWithAiCoverLetterSeed: null,
    coverLetterDetectionStatus: "",
    openCoverLetterPreview: false,
    userEditedResumeNames: {}
  },
  hasInitializedLastUsedResume = false,
  currentJobCoverLetterRequestId = 0,
  agentCoverLetterRequestId = 0,
  resumeListRequestId = 0,
  resumeSelectionVersion = 0,
  fillingResumeRequestId = 0;
async function resolveCurrentResumeJobId(currentTabJob) {
  let fallbackJobId = (0, _jobId.extractJobIdFromUrl)((0, _url.useUrlStore).getState().currentTabUrl || window.location.href);
  return (0, _resumeJobId.resolveResumeJobId)({
    currentTabJob: currentTabJob,
    fallbackJobId: fallbackJobId,
    currentJobContextId: (0, _currentJobId.resolveCurrentJobId)({
      pageUrl: (0, _url.useUrlStore).getState().currentTabUrl || window.location.href
    })
  })
}
let loadTailorResumeFileName = (0, _resumeName.createTailorResumeFileNameLoader)(async jobId => {
    let fileName = await (0, _messaging.sendToBackground)({ name: "getTailorResumeFileName", body: { jobId: jobId } });
    return "string" == typeof fileName ? fileName.trim() : ""
  }),
  useResumeStore = (0, _zustand.create)((setState, getState) => ({
    ...INITIAL_RESUME_STATE,
    setTailorResumeName: tailorResumeName => setState({ tailorResumeName: tailorResumeName }),
    setUserEditedResumeName: (resumeId, resumeName) => setState(state => ({
      userEditedResumeNames: { ...state.userEditedResumeNames, [resumeId]: resumeName }
    })),
    refreshResumeList: async(userStage, currentTabJob, options = {}) => {
      if (options.shouldContinue?.() === false) return;
      let requestId = ++resumeListRequestId,
        requestUrl = (0, _url.useUrlStore).getState().currentTabUrl || window.location.href,
        {
          fetchResumeCollection: fetchResumeCollection,
          fetchTailorHistory: fetchTailorHistory,
          fetchAgentTailorResume: fetchAgentTailorResume
        } = getState(),
        jobId = await resolveCurrentResumeJobId(currentTabJob);
      if (options.shouldContinue?.() === false) return;
      let[resumeCollection, tailorHistory, agentTailorResume, tailorResumeFileName] = await Promise.all([
        fetchResumeCollection(),
        fetchTailorHistory(jobId),
        fetchAgentTailorResume(jobId),
        loadTailorResumeFileName(jobId)
      ]);
      if (options.shouldContinue?.() === false) return;
      let tailorResume = agentTailorResume || tailorHistory,
        resumeMap = resumeCollection.reduce(
          (resumeMapAccumulator, resume) => (resumeMapAccumulator[resume.resumeId + ""] = resume,
            resumeMapAccumulator),
          {}
        ),
        template = await storage.get(_storage2.STORAGE_KEY.RESUME_TEMPLATE);
      if (options.shouldContinue?.() === false) return;
      template || (template = _resume.TEMPLATE_ID.standard);
      let personalInfo = _profile.useProfileStore.getState().userProfile?.profile?.personalInfo,
        defaultTailorResumeName = (0, _resumeName.resolveTailorResumeName)({
          userStage: userStage,
          currentTabJob: currentTabJob,
          firstName: personalInfo?.firstName,
          lastName: personalInfo?.lastName,
          apiName: tailorResumeFileName
        });
      if (tailorResume) {
        let tailorResumeKey = _constants.TAILOR_RESUME_ID_PREFIX + tailorResume?.tailorId;
        resumeMap[tailorResumeKey] = tailorResume,
          resumeCollection.unshift({ ...tailorResume, resumeId: tailorResumeKey }),
          template = tailorResume?.style?.template ?? _resume.TEMPLATE_ID.standard
      }
      let{ userEditedResumeNames: userEditedResumeNames } = getState();
      for (let resumeItem of resumeCollection) {
        let editedResumeName = userEditedResumeNames[resumeItem.resumeId];
        editedResumeName
          && (resumeItem.resumeName = editedResumeName,
            resumeMap[resumeItem.resumeId]
              && (resumeMap[resumeItem.resumeId] = { ...resumeMap[resumeItem.resumeId], resumeName: editedResumeName }))
      }
      let tailorResumeId = tailorResume ? _constants.TAILOR_RESUME_ID_PREFIX + tailorResume.tailorId : null,
        userEditedTailorName = tailorResumeId ? userEditedResumeNames[tailorResumeId] : undefined,
        tailorResumeName = userEditedTailorName ?? defaultTailorResumeName ?? undefined;
      tailorResumeId
        && undefined !== tailorResumeName
        && (resumeMap[tailorResumeId].resumeName = tailorResumeName,
          resumeCollection[0].resumeName = tailorResumeName),
        options.shouldContinue?.() !== false
          && requestId === resumeListRequestId
          && requestUrl === ((0, _url.useUrlStore).getState().currentTabUrl || window.location.href)
          && setState({
            tailorResume: tailorResume,
            template: template,
            resumeMap: resumeMap,
            resumeCollection: resumeCollection,
            ...undefined !== tailorResumeName ? { tailorResumeName: tailorResumeName } : {}
          })
    },
    setAgentTailorResume: async(tailorId, tailorResumeName) => {
      let requestId = ++resumeSelectionVersion,
        requestUrl = (0, _url.useUrlStore).getState().currentTabUrl || window.location.href,
        tailorResume = await (0, _messaging.sendToBackground)({ name: "getAgentTailorResume", body: { tailorId: tailorId } });
      if (!tailorResume
        || requestId !== resumeSelectionVersion
        || requestUrl !== ((0, _url.useUrlStore).getState().currentTabUrl || window.location.href))
        return;
      let{ resumeMap: resumeMap, resumeCollection: resumeCollection } = getState(),
        nextResumeMap = Object.fromEntries(Object.entries(resumeMap)
          .filter(([resumeKey]) => !resumeKey.startsWith(_constants.TAILOR_RESUME_ID_PREFIX))),
        tailorResumeId = _constants.TAILOR_RESUME_ID_PREFIX + tailorId;
      nextResumeMap[tailorResumeId] = tailorResume;
      let baseResumes = resumeCollection.filter(resume => !String(resume.resumeId ?? "").startsWith(_constants.TAILOR_RESUME_ID_PREFIX)),
        nextResumeCollection = [{ ...tailorResume, resumeId: tailorResumeId }, ...baseResumes];
      setState({
        resumeMap: nextResumeMap,
        resumeCollection: nextResumeCollection,
        tailorResume: tailorResume,
        tailorResumeName: tailorResumeName ?? ""
      }),
        getState().setLastUsedResume(tailorResumeId),
        syncResumeToAutofill(tailorResumeId, nextResumeMap)
    },
    initResume: async(isResumeRefresh, userState, currentTabJob, options = {}) => {
      if (options.shouldContinue?.() === false) return false;
      let requestUrl = (0, _url.useUrlStore).getState().currentTabUrl || window.location.href,
        userStage = userState ?? (0, _profile.useProfileStore).getState().userStage,
        agentDataKey = getState().fromAgent ? getAgentDataKey(getState().agentData) : null,
        initKey = getInitResumeKey(requestUrl, userStage, currentTabJob, agentDataKey),
        isStillRelevant = () => {
          let latestUserStage = (0, _profile.useProfileStore).getState().userStage;
          return options.shouldContinue?.() !== false
            && requestUrl === ((0, _url.useUrlStore).getState().currentTabUrl || window.location.href)
            && (!latestUserStage || latestUserStage.userId === userStage?.userId && !!latestUserStage.logined == !!userStage?.logined)
            && (null === agentDataKey
              ? !getState().fromAgent
              : getState().fromAgent && getAgentDataKey(getState().agentData) === agentDataKey)
        };
      if (!isStillRelevant()) return false;
      let sharedTask = activeInitResumeTask;
      if (sharedTask && sharedTask.key === initKey && sharedTask.shouldContinue() && !isResumeRefresh) sharedTask.owners.add(isStillRelevant);
      else {
        let resolveReplacement;
        let replacedPromise = new Promise(resolve => {
            resolveReplacement = resolve
          }),
          newTask = {
            key: initKey,
            owners: new Set([isStillRelevant]),
            replaced: replacedPromise,
            replace: resolveReplacement,
            promise: Promise.resolve(false),
            shouldContinue: () => activeInitResumeTask === newTask && [...newTask.owners].some(owner => owner())
          };
        activeInitResumeTask = newTask,
          sharedTask?.replace(newTask),
          sharedTask = newTask;
        let continueOptions = { shouldContinue: newTask.shouldContinue };
        newTask.promise = (async() => {
            logResumeUploadDebug("initResume:start", {
              isResumeRefresh: isResumeRefresh,
              userLoggedIn: !!userStage?.logined,
              jobId: currentTabJob?.jobResult?.jobId
            });
            let expectedRequestId = resumeListRequestId + 1;
            await getState().refreshResumeList(userStage, currentTabJob, continueOptions);
            let isLatestRequest = () => newTask.shouldContinue() && expectedRequestId === resumeListRequestId;
            if (!isLatestRequest()
              || (await getState().initLastUsedResume(isResumeRefresh, continueOptions),
                !isLatestRequest())
              || (await getState().refreshCoverLetterState(currentTabJob, continueOptions),
                !isLatestRequest()))
              return false;
            let finalState = getState();
            return logResumeUploadDebug("initResume:done", {
              resumeCollectionLength: finalState.resumeCollection.length,
              lastUsedResume: finalState.lastUsedResume,
              disableUploadResume: finalState.disableUploadResume,
              hasLastUsedResumeInMap: !!finalState.lastUsedResume && !!finalState.resumeMap[finalState.lastUsedResume]
            }),
              true
          })()
          .finally(() => {
            activeInitResumeTask === newTask && (activeInitResumeTask = null)
          })
      }
      let waitingTask = sharedTask;
      try {
        for (; isStillRelevant();) {
          let raceResult = await Promise.race([
            waitingTask.promise.then(ready => ({ ready: ready })),
            waitingTask.replaced.then(nextTask => ({ next: nextTask }))
          ]);
          if ("ready" in raceResult) return raceResult.ready && isStillRelevant();
          if (waitingTask.owners.delete(isStillRelevant),
            raceResult.next.key !== initKey) break;
          (waitingTask = raceResult.next).owners.add(isStillRelevant)
        }
        return false
      } finally {
        waitingTask.owners.delete(isStillRelevant)
      }
    },
    ensureResumeReadyForAutofill: async(options = {}) => {
      let state = getState(),
        userStage = options.userState ?? (0, _profile.useProfileStore).getState().userStage,
        requestUrl = (0, _url.useUrlStore).getState().currentTabUrl || window.location.href,
        agentDataKey = state.fromAgent ? getAgentDataKey(state.agentData) : undefined,
        shouldContinue = () => options.shouldContinue?.() !== false
          && (undefined === agentDataKey || getState().fromAgent && getAgentDataKey(getState().agentData) === agentDataKey);
      if (!shouldContinue()) return;
      let continueOptions = { shouldContinue: shouldContinue },
        shouldRefresh = (0, _resumeAutofillReady.shouldRefreshResumeBeforeAutofill)({
          disableUploadResume: state.disableUploadResume,
          userLoggedIn: !!userStage?.logined,
          fromAgent: state.fromAgent,
          agentData: state.agentData,
          lastUsedResume: state.lastUsedResume,
          resumeMap: state.resumeMap,
          resumeCollectionLength: state.resumeCollection.length
        });
      logResumeUploadDebug("ensure:start", {
        shouldRefresh: shouldRefresh,
        userLoggedIn: !!userStage?.logined,
        disableUploadResume: state.disableUploadResume,
        lastUsedResume: state.lastUsedResume,
        resumeCollectionLength: state.resumeCollection.length,
        resumeMapHasLastUsedResume: !!state.lastUsedResume && !!state.resumeMap[state.lastUsedResume],
        fromAgent: state.fromAgent,
        hasAgentResumeId: !!state.agentData?.resumeId,
        hasAgentTailorId: !!state.agentData?.tailorId
      });
      let hasPendingInit = activeInitResumeTask?.key === getInitResumeKey(requestUrl, userStage, options.currentTabJob, agentDataKey ?? null)
        && activeInitResumeTask.shouldContinue();
      if (shouldRefresh || hasPendingInit) {
        let isReady = await getState().initResume(false, userStage, options.currentTabJob, continueOptions),
          latestUserStage = (0, _profile.useProfileStore).getState().userStage;
        if (!isReady
          || !shouldContinue()
          || latestUserStage && (latestUserStage.userId !== userStage?.userId || !!latestUserStage.logined != !!userStage?.logined)
          || requestUrl !== ((0, _url.useUrlStore).getState().currentTabUrl || window.location.href))
          return
      }
      shouldContinue() && await getState().updateFillingResume(continueOptions)
    },
    refreshCoverLetterState: async(currentTabJob, options = {}) => {
      if (options.shouldContinue?.() === false) return;
      let jobId = await resolveCurrentResumeJobId(currentTabJob);
      if (options.shouldContinue?.() === false) return;
      let refreshPlan = (0, _coverLetter2.resolveCoverLetterRefreshPlan)({ jobId: jobId ?? undefined });
      refreshPlan.currentJobId
        && await getState()
          .refreshCurrentJobCoverLetter(
            refreshPlan.currentJobId,
            currentTabJob?.jobResult?.jobTitle,
            options
          ),
        options.shouldContinue?.() !== false && await getState().refreshAgentCoverLetter(currentTabJob, options)
    },
    refreshAgentCoverLetter: async(currentTabJob, options = {}) => {
      if (options.shouldContinue?.() === false) return;
      let requestId = ++agentCoverLetterRequestId,
        requestUrl = window.location.href,
        {
          disableUploadResume: disableUploadResume,
          agentCoverLetter: agentCoverLetter,
          setAgentCoverLetter: setAgentCoverLetter
        } = getState();
      if (disableUploadResume) {
        setAgentCoverLetter(null);
        return
      }
      let viewRequest = (0, _coverLetter2.resolveAgentCoverLetterViewRequest)({ url: window.location.href, agentCoverLetter: agentCoverLetter });
      if (!viewRequest) {
        setAgentCoverLetter(null);
        return
      }
      try {
        let coverLetter = await (0, _messaging.sendToBackground)({ name: "getAgentCoverLetter", body: viewRequest });
        if (options.shouldContinue?.() === false
          || requestId !== agentCoverLetterRequestId
          || window.location.href !== requestUrl
          || getState().disableUploadResume !== disableUploadResume)
          return;
        if (coverLetter?.coverLetterId) {
          let personalInfo = _profile.useProfileStore.getState().userProfile?.profile?.personalInfo,
            fullName = [personalInfo?.firstName, personalInfo?.lastName].filter(Boolean).join(" "),
            defaultCoverLetterName = (0, _coverLetterState.buildDefaultCoverLetterName)(
              fullName,
              currentTabJob?.jobResult?.jobTitle
            );
          coverLetter = {
            ...coverLetter,
            coverLetterName: (0, _coverLetterState.getCoverLetterDisplayName)(
              coverLetter.coverLetterName,
              defaultCoverLetterName
            )
          }
        }
        setAgentCoverLetter(coverLetter ?? null)
      } catch (error) {
        console.error("Failed to refresh agent cover letter", error)
      }
    },
    initLastUsedResume: async(isResumeRefresh = false, options = {}) => {
      if (options.shouldContinue?.() === false) return;
      let requestId = resumeListRequestId,
        requestUrl = (0, _url.useUrlStore).getState().currentTabUrl || window.location.href,
        isStillCurrent = () => options.shouldContinue?.() !== false
          && requestId === resumeListRequestId
          && requestUrl === ((0, _url.useUrlStore).getState().currentTabUrl || window.location.href),
        isFirstLoad = !hasInitializedLastUsedResume,
        disableUploadResume = await storage.get(_storage2.STORAGE_KEY.DISABLE_RESUME_UPLOAD) ?? false,
        storedLastUsedResume = await storage.get(_storage2.STORAGE_KEY.LAST_USED_RESUME) ?? undefined,
        lastUsedOriginalResume = await storage.get(_storage2.STORAGE_KEY.LAST_USED_ORIGINAL_RESUME) ?? false;
      if (!isStillCurrent()) return;
      let state = getState(),
        previousLastUsedResume = state.lastUsedResume,
        {
          lastUsedResume: lastUsedResume,
          shouldSyncResumeToAutofill: shouldSyncResumeToAutofill,
          shouldPersistLastUsedResume: shouldPersistLastUsedResume
        } = (0, _resumeInit.resolveInitLastUsedResumeState)({
          isFirstLoad: isFirstLoad,
          isResumeRefresh: isResumeRefresh,
          disableUploadResume: disableUploadResume,
          storedLastUsedResume: storedLastUsedResume,
          previousLastUsedResumeInState: previousLastUsedResume,
          resumeCollection: state.resumeCollection,
          tailorResume: state.tailorResume,
          agentResumeId: _contents.agentResumeId,
          agentTailorId: _contents.agentTailorId
        });
      setState({
        disableUploadResume: disableUploadResume,
        lastUsedResume: lastUsedResume,
        lastUsedOriginalResume: lastUsedOriginalResume
      }),
        shouldPersistLastUsedResume && await storage.set(_storage2.STORAGE_KEY.LAST_USED_RESUME, lastUsedResume),
        isStillCurrent()
          && (shouldSyncResumeToAutofill && syncResumeToAutofill(lastUsedResume, state.resumeMap),
            isFirstLoad && (hasInitializedLastUsedResume = true))
    },
    fetchResumeCollection: async() => {
      let resumeCollection = await (0, _messaging.sendToBackground)({ name: "getResumeCollection" });
      return resumeCollection
    },
    fetchAgentTailorResume: async jobId => {
      if (!_contents.agentTailorId && !jobId) return null;
      try {
        let agentTailorResume = await (0, _messaging.sendToBackground)({
          name: "getAgentTailorResume",
          body: _contents.agentTailorId ? { tailorId: _contents.agentTailorId } : { jobId: jobId }
        });
        return agentTailorResume
      } catch {
        return null
      }
    },
    fetchTailorHistory: async jobId => {
      if (!jobId) return null;
      try {
        let tailorHistory = await (0, _messaging.sendToBackground)({ name: "getTailorResume", body: { jobId: jobId } });
        return tailorHistory
      } catch {
        return null
      }
    },
    setLastUsedResume: lastUsedResume => {
      ++resumeSelectionVersion,
        setState({ lastUsedResume: lastUsedResume }),
        storage.set(_storage2.STORAGE_KEY.LAST_USED_RESUME, lastUsedResume)
    },
    setLastUsedOriginalResume: lastUsedOriginalResume => {
      ++resumeSelectionVersion,
        setState({ lastUsedOriginalResume: lastUsedOriginalResume }),
        storage.set(_storage2.STORAGE_KEY.LAST_USED_ORIGINAL_RESUME, lastUsedOriginalResume)
    },
    setDisableUploadResume: disableUploadResume => {
      setState({ disableUploadResume: disableUploadResume }),
        storage.set(_storage2.STORAGE_KEY.DISABLE_RESUME_UPLOAD, disableUploadResume)
    },
    setTemplate: template => {
      setState({ template: template }),
        storage.set(_storage2.STORAGE_KEY.RESUME_TEMPLATE, template)
    },
    setOpenResumeSelector: openResumeSelector => {
      setState({ openResumeSelector: openResumeSelector })
    },
    setOpenAutofillInfo: (openAutofillInfo, initialSection = null) => {
      setState({
        openAutofillInfo: openAutofillInfo,
        autofillInfoInitialSection: openAutofillInfo ? initialSection : null
      })
    },
    setAutofillChangedFields: changedFields => {
      setState({ autofillChangedFields: changedFields })
    },
    clearAutofillChangedField: fieldToClear => {
      setState(state => ({
        autofillChangedFields: state.autofillChangedFields.filter(changedField => changedField !== fieldToClear)
      }))
    },
    setFromAgent: fromAgent => setState({ fromAgent: fromAgent }),
    setAgentData: agentData => {
      ++resumeSelectionVersion, setState({ agentData: agentData })
    },
    setAgentCoverLetter: agentCoverLetter => {
      agentCoverLetterRequestId += 1,
        setState({ agentCoverLetter: agentCoverLetter })
    },
    setCurrentJobCoverLetter: currentJobCoverLetter => {
      currentJobCoverLetterRequestId += 1,
        setState({ currentJobCoverLetter: currentJobCoverLetter })
    },
    setEditWithAiCoverLetterSeed: coverLetterSeed => setState({ editWithAiCoverLetterSeed: coverLetterSeed }),
    setCoverLetterDetectionStatus: detectionStatus => setState({ coverLetterDetectionStatus: detectionStatus }),
    setOpenCoverLetterPreview: openCoverLetterPreview => setState({ openCoverLetterPreview: openCoverLetterPreview }),
    refreshCurrentJobCoverLetter: async(jobId, jobTitle, options = {}) => {
      if (options.shouldContinue?.() === false) return;
      let requestId = ++currentJobCoverLetterRequestId,
        requestJobId = (0, _jobId.extractJobIdFromUrl)((0, _url.useUrlStore).getState().currentTabUrl || window.location.href);
      if (setState({ currentJobCoverLetter: null }), !jobId) return;
      let coverLetter = null;
      if (coverLetter = await (0, _messaging.sendToBackground)({ name: "getCurrentCoverLetter", body: { jobId: jobId } }),
        options.shouldContinue?.() !== false
          && requestId === currentJobCoverLetterRequestId
          && requestJobId === (0, _jobId.extractJobIdFromUrl)((0, _url.useUrlStore).getState().currentTabUrl || window.location.href)) {
        if (coverLetter?.coverLetterId) {
          let personalInfo = _profile.useProfileStore.getState().userProfile?.profile?.personalInfo,
            fullName = [personalInfo?.firstName, personalInfo?.lastName].filter(Boolean).join(" "),
            defaultCoverLetterName = (0, _coverLetterState.buildDefaultCoverLetterName)(fullName, jobTitle);
          coverLetter = {
            ...coverLetter,
            coverLetterName: (0, _coverLetterState.getCoverLetterDisplayName)(
              coverLetter.coverLetterName,
              defaultCoverLetterName
            )
          }
        }
        setState({ currentJobCoverLetter: coverLetter })
      }
    },
    updateFillingResume: async(options = {}) => {
      if (options.shouldContinue?.() === false) return;
      let requestId = ++fillingResumeRequestId,
        requestUrl = (0, _url.useUrlStore).getState().currentTabUrl || window.location.href,
        {
          fromAgent: fromAgent,
          agentData: agentData,
          disableUploadResume: disableUploadResume,
          resumeMap: resumeMap,
          lastUsedResume: lastUsedResume,
          lastUsedOriginalResume: lastUsedOriginalResume,
          template: template,
          tailorResumeName: tailorResumeName,
          agentCoverLetter: agentCoverLetter,
          currentJobCoverLetter: currentJobCoverLetter
        } = getState(),
        agentDataKey = fromAgent ? getAgentDataKey(agentData) : undefined,
        applyInstanceUpdate = instanceUpdates => {
          options.shouldContinue?.() !== false
            && (undefined === agentDataKey || getState().fromAgent && getAgentDataKey(getState().agentData) === agentDataKey)
            && updateAutofillInstance(instanceUpdates)
        };
      if (logResumeUploadDebug("updateFillingResume:start", {
        fromAgent: fromAgent,
        disableUploadResume: disableUploadResume,
        lastUsedResume: lastUsedResume,
        lastUsedOriginalResume: lastUsedOriginalResume,
        resumeCollectionLength: getState().resumeCollection.length,
        resumeMapHasLastUsedResume: !!lastUsedResume && !!resumeMap[lastUsedResume],
        hasAgentResumeId: !!agentData?.resumeId,
        hasAgentTailorId: !!agentData?.tailorId
      }),
        fromAgent && agentData && agentData.tailorId) {
        let agentTailorResume = await (0, _messaging.sendToBackground)({ name: "getAgentTailorResume", body: { tailorId: agentData.tailorId } })
            .catch(() => null),
          latestState = getState();
        if (options.shouldContinue?.() === false
          || requestId !== fillingResumeRequestId
          || requestUrl !== ((0, _url.useUrlStore).getState().currentTabUrl || window.location.href)
          || latestState.fromAgent !== fromAgent
          || latestState.agentData?.tailorId !== agentData.tailorId
          || latestState.disableUploadResume !== disableUploadResume
          || latestState.lastUsedResume !== lastUsedResume
          || latestState.template !== template)
          return;
        agentTailorResume?.resumeTailor && Array.isArray(agentTailorResume.resumeTailor.sections)
          ? (applyInstanceUpdate({
            disableUploadResume: false,
            resumeInfo: {
              tailorId: agentData.tailorId,
              tailor: true,
              tailorResume: agentTailorResume,
              template: template,
              resumeName: (0, _resumeUploadFilename.getResumeUploadFilename)({
                selectedResume: agentTailorResume,
                isTailorResume: true,
                tailorResumeName: tailorResumeName
              })
            }
          }),
            logResumeUploadDebug(
              "updateFillingResume:set-tailor-agent",
              { tailorId: agentData.tailorId, hasTailorResume: !!agentTailorResume }
            ))
          : applyInstanceUpdate({
            disableUploadResume: true,
            resumeInfo: { template: template, resumeName: undefined }
          })
      } else
        fromAgent && agentData && agentData.resumeId
          ? (applyInstanceUpdate({
            disableUploadResume: false,
            resumeInfo: {
              id: agentData.resumeId,
              diagnoseId: agentData.diagnoseId ?? resumeMap[agentData.resumeId]?.diagnoseId,
              template: template,
              resumeName: (0, _resumeUploadFilename.getResumeUploadFilename)({ selectedResume: resumeMap[agentData.resumeId], isTailorResume: false }),
              useOriginalResume: agentData.useOriginalResume
            }
          }),
            logResumeUploadDebug("updateFillingResume:set-base-agent", {
              resumeId: agentData.resumeId,
              diagnoseId: agentData.diagnoseId ?? resumeMap[agentData.resumeId]?.diagnoseId,
              hasResumeInMap: !!resumeMap[agentData.resumeId]
            }))
          : fromAgent
            ? (applyInstanceUpdate({
              disableUploadResume: true,
              resumeInfo: {
                id: undefined,
                tailorId: undefined,
                diagnoseId: undefined,
                template: template,
                resumeName: undefined
              }
            }),
              logResumeUploadDebug(
                "updateFillingResume:block-missing-agent-resume",
                { reason: "agent resume snapshot is missing" }
              ))
            : undefined === lastUsedResume
              ? (applyInstanceUpdate({
                disableUploadResume: disableUploadResume,
                resumeInfo: {
                  id: undefined,
                  tailorId: undefined,
                  diagnoseId: undefined,
                  template: template,
                  resumeName: undefined
                }
              }),
                logResumeUploadDebug(
                  "updateFillingResume:set-empty",
                  { reason: "lastUsedResume is undefined" }
                ))
              : lastUsedResume && lastUsedResume.startsWith(_constants.TAILOR_RESUME_ID_PREFIX)
                ? (applyInstanceUpdate({
                  disableUploadResume: disableUploadResume,
                  resumeInfo: {
                    tailorId: lastUsedResume.replace(_constants.TAILOR_RESUME_ID_PREFIX, ""),
                    tailor: true,
                    tailorResume: resumeMap[lastUsedResume],
                    template: template,
                    resumeName: (0, _resumeUploadFilename.getResumeUploadFilename)({
                      selectedResume: resumeMap[lastUsedResume],
                      isTailorResume: true,
                      tailorResumeName: tailorResumeName
                    })
                  }
                }),
                  logResumeUploadDebug("updateFillingResume:set-tailor", {
                    lastUsedResume: lastUsedResume,
                    tailorId: lastUsedResume.replace(_constants.TAILOR_RESUME_ID_PREFIX, ""),
                    hasTailorResume: !!resumeMap[lastUsedResume]
                  }))
                : (applyInstanceUpdate({
                  disableUploadResume: disableUploadResume,
                  resumeInfo: {
                    id: lastUsedResume,
                    diagnoseId: resumeMap[lastUsedResume]?.diagnoseId,
                    template: template,
                    resumeName: (0, _resumeUploadFilename.getResumeUploadFilename)({ selectedResume: resumeMap[lastUsedResume], isTailorResume: false }),
                    useOriginalResume: lastUsedOriginalResume
                  }
                }),
                  logResumeUploadDebug("updateFillingResume:set-base", {
                    resumeId: lastUsedResume,
                    diagnoseId: resumeMap[lastUsedResume]?.diagnoseId,
                    hasResumeInMap: !!resumeMap[lastUsedResume],
                    useOriginalResume: lastUsedOriginalResume
                  }));
      let{ activeCoverLetter: activeCoverLetter } = (0, _coverLetterState.resolveCoverLetterState)({
          detectionStatus: "",
          agentCoverLetter: agentCoverLetter,
          currentJobCoverLetter: currentJobCoverLetter
        }),
        downloadRequest = (0, _coverLetterState.resolveCoverLetterDownloadRequest)({
          useLegacyDownload: (0, _resumeHelpers.shouldUseLegacyAgentCoverLetterDownload)(window.location.href),
          agentCoverLetter: agentCoverLetter,
          currentJobCoverLetter: currentJobCoverLetter
        }),
        fillingCoverLetter = activeCoverLetter
          ? {
            ...activeCoverLetter,
            markdown: downloadRequest?.markdown || activeCoverLetter.markdown || "",
            useLegacyDownload: downloadRequest?.useLegacyDownload || false
          }
          : null;
      applyInstanceUpdate({ coverLetter: fillingCoverLetter })
    }
  }));
(0, _coverLetter.onAutofillCoverLetterGenerated)(generatedCoverLetter => {
  let coverLetterSeed = (0, _coverLetterState.buildEditWithAiCoverLetterSeed)(generatedCoverLetter);
  coverLetterSeed && useResumeStore.getState().setEditWithAiCoverLetterSeed(coverLetterSeed)
})
