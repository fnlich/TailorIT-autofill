import { create } from "zustand";
import { sendToBackground } from "../platform/messaging";
import { isAutofillInfoRevision } from "../api/autofill-info";
import { STORAGE_KEY } from "../constants/storage";
import { diffPersonalFields, diffArrayFields, EDU_FIELD_MAP, WORK_FIELD_MAP } from "./autofill-diff";
import { createAutofillSnapshotStorage } from "./autofill-storage";
import { useResumeStore } from "./resume";
import { extractSkillList } from "../utils/skill-list";
import { setFillChoices } from "../fill/methods/fill-when";
const snapshotStorage = createAutofillSnapshotStorage();
let latestFetchRequestId = 0;
let pendingFetchPromise = null;
let pendingIsForceRefresh = false;
const EMPLOYMENT_FIELD_MAP = {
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
};
const diffObjectFields = (previousValues, nextValues, fieldMap, prefix, changedFields) => {
  for (const [fieldName, getFieldValue] of Object.entries(fieldMap)) if (getFieldValue(previousValues) !== getFieldValue(nextValues)) changedFields.push(`${prefix}.${fieldName}`);
};
const diffAutofillInfo = (previousInfo, nextInfo) => {
  const changedFields = [];
  diffPersonalFields(previousInfo, nextInfo, changedFields);
  diffObjectFields(previousInfo.employmentInfo ?? {}, nextInfo.employmentInfo ?? {}, EMPLOYMENT_FIELD_MAP, "equalEmployment", changedFields);
  const previousSexual = Array.isArray(previousInfo.employmentInfo?.sexual) ? previousInfo.employmentInfo.sexual : [];
  const nextSexual = Array.isArray(nextInfo.employmentInfo?.sexual) ? nextInfo.employmentInfo.sexual : [];
  if (JSON.stringify(previousSexual) !== JSON.stringify(nextSexual)) changedFields.push("equalEmployment.sexual");
  if ((previousInfo.pronouns ?? "") !== (nextInfo.pronouns ?? "")) changedFields.push("equalEmployment.pronouns");
  if ((previousInfo.salary ?? "") !== (nextInfo.salary ?? "")) changedFields.push("preference.salary");
  if ((previousInfo.hiringDate ?? "") !== (nextInfo.hiringDate ?? "")) changedFields.push("preference.hiringDate");
  if ((previousInfo.additionalApplicationInfo ?? "") !== (nextInfo.additionalApplicationInfo ?? "")) changedFields.push("preference.additionalApplicationInfo");
  if ((previousInfo.regenerationEmail ?? "") !== (nextInfo.regenerationEmail ?? "")) changedFields.push("signupInformation.registrationEmail");
  diffArrayFields(previousInfo.education ?? [], nextInfo.education ?? [], EDU_FIELD_MAP, "education", changedFields);
  diffArrayFields(previousInfo.workExperience ?? [], nextInfo.workExperience ?? [], WORK_FIELD_MAP, "workExperience", changedFields);
  const previousSkills = extractSkillList(previousInfo);
  const nextSkills = extractSkillList(nextInfo);
  if (JSON.stringify(previousSkills) !== JSON.stringify(nextSkills)) changedFields.push("skill");
  return changedFields;
};
export const useAutofillInfoStore = create<any>(setState => ({
  autofillInfo: null,
  country: "",
  city: "",
  autoUpdate: true,
  revision: null,
  fetchAutofillInfo: async (forceRefresh = false) => {
    if (!forceRefresh && pendingIsForceRefresh && pendingFetchPromise) return pendingFetchPromise;
    const requestId = ++latestFetchRequestId;
    pendingIsForceRefresh = forceRefresh;
    console.debug("[autofill-info:fetch] start", {
      requestId,
      forceRefresh
    });
    const isSuperseded = () => requestId !== latestFetchRequestId && (console.debug("[autofill-info:fetch] ignored superseded request", {
      requestId
    }), true);
    const fetchPromise = (async () => {
      try {
        const response = await sendToBackground({
          name: "getAutofillInfo",
          body: {
            withAutoUpdate: true,
            forceRefresh
          }
        });
        const autofillInfo = response?.data ?? null;
        console.debug("[autofill-info:fetch] response", {
          requestId,
          latestRequestId: latestFetchRequestId,
          hasData: !!autofillInfo
        });
        if (isSuperseded()) return pendingFetchPromise ?? useAutofillInfoStore.getState().autofillInfo;
        const autoUpdate = response?.autoUpdate ?? true;
        const revision = autofillInfo && isAutofillInfoRevision(response?.revision) ? response.revision : null;
        if (autofillInfo) {
          const snapshot = await snapshotStorage.get(STORAGE_KEY.AUTOFILL_INFO_SNAPSHOT);
          if (isSuperseded()) return pendingFetchPromise ?? useAutofillInfoStore.getState().autofillInfo;
          if (snapshot) {
            const changedFields = diffAutofillInfo(snapshot, autofillInfo);
            useResumeStore.getState().setAutofillChangedFields(changedFields);
          } else await snapshotStorage.set(STORAGE_KEY.AUTOFILL_INFO_SNAPSHOT, autofillInfo);
          if (isSuperseded()) return pendingFetchPromise ?? useAutofillInfoStore.getState().autofillInfo;
          // TailorIT (2026-12-16, §64): when the skills box and each job's description are written (fill-when.ts).
          setFillChoices(autofillInfo.fillWhen ?? null);
          setState({
            autofillInfo,
            revision,
            country: autofillInfo.location?.country ?? "",
            city: autofillInfo.location?.city ?? "",
            autoUpdate
          });
          return autofillInfo;
        }
        if (response) setState({
          autofillInfo: null,
          revision: null,
          country: "",
          city: "",
          autoUpdate
        });else setState({
          autofillInfo: null,
          revision: null,
          country: "",
          city: ""
        });
        return null;
      } catch {
        console.debug("[autofill-info:fetch] failed", {
          requestId,
          latestRequestId: latestFetchRequestId
        });
        if (isSuperseded()) return pendingFetchPromise ?? useAutofillInfoStore.getState().autofillInfo;
        setState({
          autofillInfo: null,
          revision: null,
          country: "",
          city: ""
        });
        return null;
      }
    })();
    pendingFetchPromise = fetchPromise;
    try {
      return await fetchPromise;
    } finally {
      if (requestId === latestFetchRequestId) {
        pendingFetchPromise = null;
        pendingIsForceRefresh = false;
      }
    }
  },
  saveSnapshotToStorage: async autofillInfo => {
    const snapshotInfo = autofillInfo ?? useAutofillInfoStore.getState().autofillInfo;
    if (snapshotInfo) await snapshotStorage.set(STORAGE_KEY.AUTOFILL_INFO_SNAPSHOT, snapshotInfo);
  }
}));
