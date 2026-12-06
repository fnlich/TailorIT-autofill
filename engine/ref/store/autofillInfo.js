var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "useAutofillInfoStore", () => useAutofillInfoStore);
var _zustand = require("zustand"),
  _messaging = require("@plasmohq/messaging"),
  _autofillInfo = require("~api/autofill-info"),
  _storage = require("~enums/storage"),
  _autofillDiff = require("~store/autofill-diff"),
  _autofillStorage = require("~store/autofill-storage"),
  _resume = require("~store/resume"),
  _skillList = require("~utils/skill-list");
let snapshotStorage = (0, _autofillStorage.createAutofillSnapshotStorage)(),
  latestFetchRequestId = 0,
  pendingFetchPromise = null,
  pendingIsForceRefresh = false,
  EMPLOYMENT_FIELD_MAP = {
    gender: employmentInfo => employmentInfo.gender ?? "",
    ethnicity: employmentInfo => employmentInfo.race ?? "",
    veteran: employmentInfo => employmentInfo.veteran ?? "",
    veteranType: employmentInfo => employmentInfo.veteranType ?? "",
    veteranCategories: employmentInfo => JSON.stringify(employmentInfo.veteranCategories ?? []),
    disability: employmentInfo => employmentInfo.disability ?? "",
    workAuthorization: employmentInfo => employmentInfo.workAuthorization ?? "",
    sponsorshipStatus: employmentInfo => employmentInfo.sponsorshipStatus ?? "",
    workAuthorizations: employmentInfo => JSON.stringify(employmentInfo.workAuthorizations),
    lgbt: employmentInfo => employmentInfo.lgbt ?? "",
    hispanic: employmentInfo => employmentInfo.hispanic ?? ""
  },
  diffObjectFields = (previousValues, nextValues, fieldMap, prefix, changedFields) => {
    for (let[fieldName, getFieldValue]of Object.entries(fieldMap))
      getFieldValue(previousValues) !== getFieldValue(nextValues) && changedFields.push(`${prefix}.${fieldName}`)
  },
  diffAutofillInfo = (previousInfo, nextInfo) => {
    let changedFields = [];
    (0, _autofillDiff.diffPersonalFields)(previousInfo, nextInfo, changedFields),
      diffObjectFields(
        previousInfo.employmentInfo ?? {},
        nextInfo.employmentInfo ?? {},
        EMPLOYMENT_FIELD_MAP,
        "equalEmployment",
        changedFields
      );
    let previousSexual = Array.isArray(previousInfo.employmentInfo?.sexual) ? previousInfo.employmentInfo.sexual : [],
      nextSexual = Array.isArray(nextInfo.employmentInfo?.sexual) ? nextInfo.employmentInfo.sexual : [];
    JSON.stringify(previousSexual) !== JSON.stringify(nextSexual) && changedFields.push("equalEmployment.sexual"),
      (previousInfo.pronouns ?? "") !== (nextInfo.pronouns ?? "") && changedFields.push("equalEmployment.pronouns"),
      (previousInfo.salary ?? "") !== (nextInfo.salary ?? "") && changedFields.push("preference.salary"),
      (previousInfo.hiringDate ?? "") !== (nextInfo.hiringDate ?? "") && changedFields.push("preference.hiringDate"),
      (previousInfo.additionalApplicationInfo ?? "") !== (nextInfo.additionalApplicationInfo ?? "")
        && changedFields.push("preference.additionalApplicationInfo"),
      (previousInfo.regenerationEmail ?? "") !== (nextInfo.regenerationEmail ?? "")
        && changedFields.push("signupInformation.registrationEmail"),
      (0, _autofillDiff.diffArrayFields)(
        previousInfo.education ?? [],
        nextInfo.education ?? [],
        _autofillDiff.EDU_FIELD_MAP,
        "education",
        changedFields
      ),
      (0, _autofillDiff.diffArrayFields)(
        previousInfo.workExperience ?? [],
        nextInfo.workExperience ?? [],
        _autofillDiff.WORK_FIELD_MAP,
        "workExperience",
        changedFields
      );
    let previousSkills = (0, _skillList.extractSkillList)(previousInfo),
      nextSkills = (0, _skillList.extractSkillList)(nextInfo);
    return JSON.stringify(previousSkills) !== JSON.stringify(nextSkills) && changedFields.push("skill"),
      changedFields
  },
  useAutofillInfoStore = (0, _zustand.create)(setState => ({
    autofillInfo: null,
    country: "",
    city: "",
    autoUpdate: true,
    revision: null,
    fetchAutofillInfo: async(forceRefresh = false) => {
      if (!forceRefresh && pendingIsForceRefresh && pendingFetchPromise) return pendingFetchPromise;
      let requestId = ++latestFetchRequestId;
      pendingIsForceRefresh = forceRefresh,
        console.debug(
          "[autofill-info:fetch] start",
          { requestId: requestId, forceRefresh: forceRefresh }
        );
      let isSuperseded = () => requestId !== latestFetchRequestId
          && (console.debug("[autofill-info:fetch] ignored superseded request", { requestId: requestId }),
            true),
        fetchPromise = (async() => {
          try {
            let response = await (0, _messaging.sendToBackground)({
                name: "getAutofillInfo",
                body: { withAutoUpdate: true, forceRefresh: forceRefresh }
              }),
              autofillInfo = response?.data ?? null;
            if (console.debug("[autofill-info:fetch] response", {
              requestId: requestId,
              latestRequestId: latestFetchRequestId,
              hasData: !!autofillInfo
            }),
              isSuperseded())
              return pendingFetchPromise ?? useAutofillInfoStore.getState().autofillInfo;
            let autoUpdate = response?.autoUpdate ?? true,
              revision = autofillInfo && (0, _autofillInfo.isAutofillInfoRevision)(response?.revision) ? response.revision : null;
            if (autofillInfo) {
              let snapshot = await snapshotStorage.get(_storage.STORAGE_KEY.AUTOFILL_INFO_SNAPSHOT);
              if (isSuperseded()) return pendingFetchPromise ?? useAutofillInfoStore.getState().autofillInfo;
              if (snapshot) {
                let changedFields = diffAutofillInfo(snapshot, autofillInfo);
                (0, _resume.useResumeStore).getState().setAutofillChangedFields(changedFields)
              } else
                await snapshotStorage.set(_storage.STORAGE_KEY.AUTOFILL_INFO_SNAPSHOT, autofillInfo);
              if (isSuperseded()) return pendingFetchPromise ?? useAutofillInfoStore.getState().autofillInfo;
              return setState({
                autofillInfo: autofillInfo,
                revision: revision,
                country: autofillInfo.location?.country ?? "",
                city: autofillInfo.location?.city ?? "",
                autoUpdate: autoUpdate
              }),
                autofillInfo
            }
            return response
              ? setState({
                autofillInfo: null,
                revision: null,
                country: "",
                city: "",
                autoUpdate: autoUpdate
              })
              : setState({ autofillInfo: null, revision: null, country: "", city: "" }),
              null
          } catch {
            if (console.debug(
              "[autofill-info:fetch] failed",
              { requestId: requestId, latestRequestId: latestFetchRequestId }
            ),
              isSuperseded())
              return pendingFetchPromise ?? useAutofillInfoStore.getState().autofillInfo;
            return setState({ autofillInfo: null, revision: null, country: "", city: "" }),
              null
          }
        })();
      pendingFetchPromise = fetchPromise;
      try {
        return await fetchPromise
      } finally {
        requestId === latestFetchRequestId && (pendingFetchPromise = null, pendingIsForceRefresh = false)
      }
    },
    saveSnapshotToStorage: async autofillInfo => {
      let snapshotInfo = autofillInfo ?? useAutofillInfoStore.getState().autofillInfo;
      snapshotInfo && await snapshotStorage.set(_storage.STORAGE_KEY.AUTOFILL_INFO_SNAPSHOT, snapshotInfo)
    }
  }))
