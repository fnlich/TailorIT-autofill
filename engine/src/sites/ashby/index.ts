import { sendToBackground } from "../../platform/messaging";
import { checkpoint, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { getEducationOperations, sectionProgressCallbacks } from "../../fill/methods/answer";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { formatAnswer } from "./answer";
import { clearAshbyCanonicalSchoolCache, prefetchAshbySchoolCanonicalNames } from "./canonical-search";
import { isAshbyGeoLocationRule, getAshbyGeoLocationTypes, buildAshbyLocationOperation, getAshbyResolvedLocationValue } from "./location-operation";
import { fillInputTextField, fillCheckboxField, fillSelectField, fillComboboxField, fillResolvedLocationCombobox, preFillForm, fillAshbyCountryCombobox, clearExistingResume, getAshbyResumeInput, uploadResume, getAshbyCoverLetterInput, uploadCoverLetter, syncEducationHistorySections, getAshbyCoverLetterStatus } from "./operations";
import { extractRules, getFormSnapshot, getAshbyEducationSnapshot, getEducationRules } from "./rules";
import { locationResolve, submit, upload, countryFill, tracks } from "./rules-contract";
import { AshbySaveError, continueAshbySaveSession, confirmAshbyFieldSaved, reconcileAshbySavedFields, beginAshbySaveSession, endAshbySaveSession, verifyAshbySavedFields, waitForAshbySaveIdle } from "./save-commit";
import { reportAshbySaveFailure } from "./failure-telemetry";
import { createAshbyDomField, readAshbyDomField, isAshbyProgressLabel, reconcileAshbyDomProgress, watchAshbyDomProgress, ASHBY_DOM_FIELD_SELECTOR } from "./dom-progress";
import { BaseFiller } from "../base-filler";
import { getAshbyProfileLocation, getAshbyRegularLocation, isAshbyRegularLocationCompatible } from "./profile-location";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE, MESSAGE_EVENTS } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { formatFieldLabelForDisplay } from "../../utils/field-label";
import { cleanObject } from "../../utils/string";
function isPreferredLocationRule(rule) {
  const normalizedLabel = rule.label.replace(/\s+/g, " ");
  const labelWithDescription = `${normalizedLabel} ${rule.description ?? ""}`;
  const hasWorkFromIntent = locationResolve.workFromIntentPattern().test(normalizedLabel) || locationResolve.futureWorkFromIntentPattern().test(normalizedLabel);
  return !!(hasWorkFromIntent && (/^where\b/i.test(normalizedLabel.trimStart()) || locationResolve.preferredGeoPattern().test(labelWithDescription))) || !rule.$input.closest(locationResolve.systemFieldPathCss()) && locationResolve.preferredIntentPattern().test(rule.label) && locationResolve.preferredGeoPattern().test(rule.label);
}
export class Ashby extends BaseFiller {
  declare currentRunCountry: any;
  declare disableUploadResume: any;
  declare domFields: any;
  declare initialCoverLetterObserver: any;
  declare saveBlocked: any;
  declare savedFields: any;
  declare saveFailureError: any;
  declare saveFailureStage: any;
  declare saveSessionStarted: any;
  declare stopDomProgress: any;
  declare verificationRouteLeft: any;
  get submitDOMQuery() {
    return submit.buttonXp();
  }
  constructor() {
    super();
    this.initialCoverLetterObserver = null;
    this.currentRunCountry = "";
    this.saveBlocked = false;
    this.saveSessionStarted = false;
    this.verificationRouteLeft = false;
    this.saveFailureError = null;
    this.saveFailureStage = "run";
    this.savedFields = new Map();
    this.domFields = new Map();
    this.scheduleInitialCoverLetterCheck();
  }
  getFieldHandlers() {
    const fieldHandlers = {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, values) => fillInputTextField(rule.$input, values, rule.label),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => fillCheckboxField(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, values) => fillSelectField(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.MULTI_SELECT]: {
        handler: (rule, values) => fillSelectField(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.ASHBY_SEARCH]: {
        handler: async (rule, values) => {
          if (!isAshbyGeoLocationRule(rule)) return fillComboboxField(rule, values);
          const locationTypes = getAshbyGeoLocationTypes(rule);
          const isPreferredLocation = isPreferredLocationRule(rule);
          const profileLocation = isPreferredLocation ? null : getAshbyProfileLocation(this.answer, locationTypes);
          if (profileLocation?.status === "conflict") {
            rule.$input.setAttribute?.("data-ti-ashby-resolve-stage", "profile-" + profileLocation.status);
            console.warn("[Ashby][GeoLocation] resolve-skipped", {
              label: rule.label,
              reason: "profile-" + profileLocation.status,
              locationTypes
            });
            throw Error("Ashby GeoLocation profile cannot be resolved safely");
          }
          let regularLocation = null;
          if (isPreferredLocation || profileLocation?.status === "missing" || profileLocation?.status === "insufficient") {
            const uniqueAnswers = new Map();
            for (const rawAnswer of Array.isArray(values) ? values : [values]) {
              const trimmedAnswer = String(rawAnswer ?? "").trim();
              const normalizedAnswer = trimmedAnswer.replace(/\s+/g, " ").toLowerCase();
              if (normalizedAnswer && !uniqueAnswers.has(normalizedAnswer)) uniqueAnswers.set(normalizedAnswer, trimmedAnswer);
            }
            if (uniqueAnswers.size > 1 && !profileLocation?.value) {
              rule.$input.setAttribute?.("data-ti-ashby-resolve-stage", "regular-ambiguous");
              console.warn("[Ashby][GeoLocation] resolve-skipped", {
                label: rule.label,
                reason: "multiple-regular-answers",
                locationTypes
              });
              throw Error("Ashby GeoLocation has multiple regular answers");
            }
            const singleAnswer = uniqueAnswers.size === 1 ? uniqueAnswers.values().next().value : "";
            if (singleAnswer) regularLocation = getAshbyRegularLocation(singleAnswer, locationTypes);
          }
          let resolvedLocation = profileLocation?.value ? profileLocation : regularLocation?.value && regularLocation.status !== "conflict" ? regularLocation : null;
          if (profileLocation?.status === "insufficient" && profileLocation.value && regularLocation?.value && regularLocation.status !== "conflict" && isAshbyRegularLocationCompatible(profileLocation.value, regularLocation.value, locationTypes)) resolvedLocation = regularLocation;
          const originalAnswer = resolvedLocation?.value || "";
          rule.$input.setAttribute?.("data-ti-ashby-resolve-stage", "started");
          console.info("[Ashby][GeoLocation] resolve-start", {
            label: rule.label,
            answerSource: profileLocation && resolvedLocation === profileLocation ? profileLocation.source : "regular",
            hasOriginalAnswer: !!originalAnswer,
            locationTypes
          });
          if (!originalAnswer) {
            console.warn("[Ashby][GeoLocation] resolve-skipped", {
              label: rule.label,
              reason: "empty-original-answer"
            });
            throw Error("Ashby GeoLocation answer is empty");
          }
          const initialInputValue = rule.$input.value;
          const operation = buildAshbyLocationOperation({
            currentUrl: this.getCurrentPageUrl(),
            originalAnswer,
            locationTypes
          });
          const response = await sendToBackground({
            name: "resolveAutofillOperation",
            body: {
              operation,
              source: "ashby"
            }
          });
          checkpoint();
          if (rule.$input.isConnected === false || rule.$input.value !== initialInputValue) throw Error("Ashby GeoLocation changed during resolution");
          rule.$input.setAttribute?.("data-ti-ashby-resolve-action", response?.result?.action ?? "missing");
          console.info("[Ashby][GeoLocation] resolve-result", {
            label: rule.label,
            action: response?.result?.action ?? "missing",
            selectedCount: response?.result?.selected_values?.length ?? 0
          });
          const resolvedValue = getAshbyResolvedLocationValue(response);
          if (!resolvedValue) {
            rule.$input.setAttribute?.("data-ti-ashby-resolve-stage", "empty-result");
            throw Error("Ashby GeoLocation resolve returned empty");
          }
          await fillResolvedLocationCombobox(rule, resolvedValue);
        },
        options: {
          expectArray: true
        }
      }
    };
    for (const fieldHandler of Object.values(fieldHandlers)) {
      const originalHandler = fieldHandler.handler;
      fieldHandler.handler = (rule, values) => this.withSavedField(() => getAshbySaveControl(rule), rule.label, () => originalHandler(rule, values));
    }
    return fieldHandlers;
  }
  async withSavedField(controlSource, label, fillOperation) {
    let operationError;
    if (this.saveBlocked) throw this.saveFailureError ?? new AshbySaveError("run-stopped");
    const domField = createAshbyDomField(controlSource, label);
    this.domFields.set(domField.key, domField);
    if (this.saveSessionStarted) await this.observeSave(() => continueAshbySaveSession(), "field");
    try {
      if ((await fillOperation()) === false) throw new AshbySaveError("field-operation-failed");
    } catch (error) {
      if (error instanceof CancelledError || error instanceof SkippedError) throw error;
      operationError = error;
    }
    const hasPageValue = await readAshbyDomField(domField);
    if (isAshbyProgressLabel(this.progressTracker, label)) if (hasPageValue) this.progressTracker.updateFilledProgress(label);else this.progressTracker.updateMissedProgress(label);
    if (!hasPageValue) throw operationError ?? Error("Ashby field has no valid page value");
    if (this.saveSessionStarted) await this.observeSave(async () => {
      const control = domField.getControl();
      if (!control) throw new AshbySaveError("field-control-unavailable");
      const saveResult = await confirmAshbyFieldSaved(control);
      if (saveResult.fieldKey) this.savedFields.set(saveResult.fieldKey, {
        element: control,
        label
      });
    }, "field");
    if (!(await readAshbyDomField(domField))) {
      if (isAshbyProgressLabel(this.progressTracker, label)) this.progressTracker.updateMissedProgress(label);
      throw Error("Ashby page value was cleared after filling");
    }
  }
  async observeSave(saveAction, stage = "run") {
    try {
      return await saveAction();
    } catch (error) {
      if (error instanceof CancelledError || error instanceof SkippedError) throw error;
      if (error instanceof AshbySaveError && error.verificationRouteLeft) this.verificationRouteLeft = true;
      if (!this.saveFailureError) {
        this.saveFailureError = error instanceof AshbySaveError ? error : new AshbySaveError("bridge-unavailable");
        this.saveFailureStage = stage;
      }
    }
  }
  async finishDomProgress() {
    let reconciliation = "unavailable";
    if (this.saveSessionStarted && this.savedFields.size && !this.verificationRouteLeft) {
      const isReconciled = await this.observeSave(() => reconcileAshbySavedFields());
      if (isReconciled) reconciliation = "completed";
    }
    const domFields = this.verificationRouteLeft ? Array.from(this.domFields.values(), domField => ({
      ...domField,
      getControl: () => null
    })) : this.domFields.values();
    const progressSummary = await reconcileAshbyDomProgress(domFields, this.progressTracker);
    if (this.saveFailureError) reportAshbySaveFailure(this.saveFailureError, {
      stage: this.saveFailureStage,
      retryAttempted: false,
      ...progressSummary,
      reconciliation,
      progressBasis: "dom"
    });
    this.stopDomProgress?.();
    this.stopDomProgress = this.verificationRouteLeft ? undefined : watchAshbyDomProgress(() => this.domFields.values(), this.progressTracker);
    return progressSummary;
  }
  getSiteName() {
    return "ashby";
  }
  getCurrentPageUrl() {
    return window.location.href;
  }
  async runPreFillForm() {
    this.currentRunCountry = "";
    clearAshbyCanonicalSchoolCache();
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo().catch(() => null);
    this.currentRunCountry = resolveAutofillCountry(autofillInfo?.location?.country);
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return await extractRules();
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  getRegularFallbackRecords(rules) {
    const labelCounts = new Map();
    for (const rule of rules) {
      if (isAshbyMainCountryRule(rule)) continue;
      const displayLabel = formatFieldLabelForDisplay(rule.label);
      labelCounts.set(displayLabel, (labelCounts.get(displayLabel) ?? 0) + 1);
    }
    const fallbackRecords = new Map();
    for (const [elementIndex, rule] of rules.entries()) {
      const displayLabel = formatFieldLabelForDisplay(rule.label);
      if ((labelCounts.get(displayLabel) ?? 0) < 2) continue;
      const matchingFillData = this.answer.fillDataList?.filter(fillData => fillData?.name === displayLabel && fillData.elementIndex === elementIndex);
      fallbackRecords.set(rule, matchingFillData?.length === 1 ? {
        ...this.answer.regular,
        [rule.label]: matchingFillData[0].value
      } : null);
    }
    return fallbackRecords;
  }
  async getAutofillSnapshot() {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  getAdditionalAutofillSnapshotData() {
    const educationSnapshot = getAshbyEducationSnapshot();
    return educationSnapshot.length > 0 ? {
      education: educationSnapshot
    } : {};
  }
  getAdditionalSubmitSnapshotData() {
    const educationSnapshot = getAshbyEducationSnapshot();
    return educationSnapshot.length > 0 ? {
      education: educationSnapshot
    } : {};
  }
  getSubmitButtonSelector() {
    return this.submitDOMQuery;
  }
  getSubmitSuccessSelectors() {
    return submit.successXpList();
  }
  scheduleInitialCoverLetterCheck() {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const runCoverLetterCheck = () => {
      this.checkCoverLetter();
    };
    const detectionDelays = upload.coverLetterDetectionDelaysMs();
    detectionDelays.forEach(delayMs => {
      window.setTimeout(runCoverLetterCheck, delayMs);
    });
    if (typeof MutationObserver !== "undefined" && document.documentElement) {
      this.initialCoverLetterObserver = new MutationObserver(runCoverLetterCheck);
      this.initialCoverLetterObserver.observe(document.documentElement, {
        childList: true,
        subtree: true
      });
      window.setTimeout(() => {
        this.initialCoverLetterObserver?.disconnect();
        this.initialCoverLetterObserver = null;
      }, upload.coverLetterObserverTimeoutMs());
    }
  }
  async doFillForm(fromAgent = false) {
    this.stopDomProgress?.();
    await this.initializeFillForm();
    this.saveBlocked = false;
    this.saveFailureError = null;
    this.saveFailureStage = "run";
    this.savedFields.clear();
    this.domFields.clear();
    this.saveSessionStarted = false;
    this.verificationRouteLeft = false;
    try {
      await this.observeSave(async () => {
        await beginAshbySaveSession();
        this.saveSessionStarted = true;
      });
      return await this.fillAshbyForm(fromAgent);
    } catch (error) {
      if (!(error instanceof AshbySaveError)) throw error;
      this.saveBlocked = true;
      this.taskQueue.clear();
      this.saveFailureError ??= error;
      await this.finishDomProgress();
      return await this.finalizeFillForm();
    } finally {
      if (this.saveSessionStarted) await this.observeSave(() => endAshbySaveSession());
    }
  }
  async fillAshbyForm(fromAgent) {
    const rules = await this.extractAndPrepareFormRules();
    const answerResult = await this.requestFormAnswers(rules, fromAgent);
    if (typeof answerResult === "string") return answerResult;
    if (answerResult) this.answer = answerResult;
    prefetchAshbySchoolCanonicalNames(this.answer?.education);
    const fillableRules = filterRulesWithTrackAnswers(rules, this.answer.regular);
    this.progressTracker.setFieldsRequiredStatus(fillableRules);
    const nonEducationRules = fillableRules.filter(rule => rule.type !== FIELD_TYPE.EDUCATION);
    for (const rule of nonEducationRules) try {
      const domField = createAshbyDomField(() => getAshbySaveControl(rule), rule.label);
      this.domFields.set(domField.key, domField);
    } catch {}
    const regularRules = nonEducationRules.filter(rule => !isAshbyMainCountryRule(rule));
    const fillSteps = [() => this.fillRegularFields(regularRules, this.getRegularFallbackRecords(rules)), () => this.fillCountryField(nonEducationRules), () => this.fillEducationHistory(), () => this.fillCoverLetterFields(), () => this.bindSubmitButtonTracking(fillableRules), () => this.handleFileUploads(), () => this.fillCoverLetterFields()];
    for (const fillStep of fillSteps) {
      if (this.saveSessionStarted) await this.observeSave(() => continueAshbySaveSession());
      try {
        await fillStep();
      } catch (error) {
        if (error instanceof CancelledError || error instanceof SkippedError) throw error;
        if (!this.saveFailureError) {
          this.saveFailureError = error instanceof AshbySaveError ? error : new AshbySaveError("field-operation-failed");
          this.saveFailureStage = "run";
        }
      }
    }
    if (this.saveSessionStarted) await this.observeSave(() => verifyAshbySavedFields());
    await this.finishDomProgress();
    this.saveBlocked = true;
    return await this.finalizeFillForm();
  }
  async fillCoverLetterFields() {
    if (!this.saveBlocked) await super.fillCoverLetterFields();
  }
  async fillCountryField(rules) {
    const countryRule = rules.find(isAshbyMainCountryRule);
    if (!countryRule) return;
    if (!this.currentRunCountry) {
      this.progressTracker.updateMissedProgress(countryRule.label);
      return;
    }
    const mainCountryRule = countryRule;
    const countryInput = mainCountryRule.$input;
    if (countryInput && (countryInput.type === "text" || countryInput.tagName === "TEXTAREA")) {
      this.taskQueue.add(async () => {
        await this.withSavedField(countryInput, mainCountryRule.label, async () => {
          const isCountrySelected = await fillAshbyCountryCombobox(countryInput, this.currentRunCountry);
          if (!isCountrySelected) {
            this.progressTracker.updateMissedProgress(mainCountryRule.label);
            throw Error("Ashby country selection failed");
          }
        });
      });
      await this.taskQueue.run();
    }
  }
  async handleFileUploads() {
    if (this.disableUploadResume) {
      if (this.saveSessionStarted) await this.observeSave(() => waitForAshbySaveIdle());
      await clearExistingResume(document);
      if (this.saveSessionStarted) await this.observeSave(() => waitForAshbySaveIdle());
      this.progressTracker.updateMissedProgress("Resume/CV");
    } else this.taskQueue.add(async () => {
      const resumeInput = getAshbyResumeInput();
      if (!resumeInput) return;
      let isResumeUploaded = false;
      await this.withSavedField(resumeInput, "Resume/CV", () => uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, () => {
        isResumeUploaded = true;
      }));
      if (isResumeUploaded) this.progressTracker.updateFilledProgress("Resume/CV");
    });
    if (this.coverLetter?.coverLetterId) {
      const coverLetter = this.coverLetter;
      this.taskQueue.add(async () => {
        const coverLetterInput = getAshbyCoverLetterInput();
        if (!coverLetterInput) return;
        let isCoverLetterUploaded = false;
        await this.withSavedField(coverLetterInput, "Cover Letter", () => uploadCoverLetter(coverLetter, this.progressTracker.updateFieldRequiredStatus, () => {
          isCoverLetterUploaded = true;
        }));
        if (isCoverLetterUploaded) this.progressTracker.updateFilledProgress("Cover Letter");
      });
    }
    await this.taskQueue.run();
  }
  async fillEducationHistory() {
    const educationList = Array.isArray(this.answer?.education) ? this.answer.education : [];
    if (educationList.length === 0) return;
    if (this.saveSessionStarted) await this.observeSave(() => waitForAshbySaveIdle());
    await syncEducationHistorySections(educationList.length);
    if (this.saveSessionStarted) await this.observeSave(() => waitForAshbySaveIdle());
    const educationRules = getEducationRules();
    setSectionResultFocusRules(FIELD_TYPE.EDUCATION, educationRules);
    const educationOperations = getEducationOperations(educationRules, educationList, this.operationConfig, undefined, sectionProgressCallbacks("Education History", this.progressTracker));
    for (const operation of educationOperations) this.taskQueue.add(operation);
    await this.taskQueue.run();
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getAshbyCoverLetterStatus());
  }
  submitApplication() {
    const submitButton = getFirstOrderedNodeSafe(this.submitDOMQuery) as HTMLButtonElement;
    if (submitButton) {
      submitButton?.click();
      const observer = new MutationObserver((mutations, _observer) => {
        for (const mutation of mutations) if (mutation.type === "childList") mutation.addedNodes.forEach((addedNode: HTMLElement) => {
          if (addedNode.nodeType === Node.ELEMENT_NODE && addedNode.classList.contains(submit.successContainerClass())) window.top?.postMessage(cleanObject({
            type: MESSAGE_EVENTS.agentSubmitClicked
          }), {
            targetOrigin: "*"
          });
        });
      });
      const observerConfig = {
        childList: true,
        subtree: true
      };
      observer.observe(document.body, observerConfig);
    }
  }
}
export function getAshbySaveControl(rule) {
  const control = rule.$input ?? rule.$label?.closest?.(ASHBY_DOM_FIELD_SELECTOR)?.querySelector?.("input, textarea, select") ?? rule.$label;
  if (!control) throw new AshbySaveError("field-control-unavailable", [], [], {
    action: "check",
    elapsedMs: 0
  });
  return control;
}
export function isAshbyMainCountryRule(rule) {
  const normalizedLabel = String(rule.label ?? "").replace(countryFill.requiredMarkStripPattern(), "").replace(/\s+/g, " ").trim().toLowerCase();
  if (normalizedLabel !== countryFill.labelText()) return false;
  const input = rule.$input;
  return !!input?.closest?.(countryFill.fieldPathCss());
}
function filterRulesWithTrackAnswers(rules, regularAnswers) {
  return rules.filter(rule => hasSchoolAnswerForTrackRule(rule, regularAnswers));
}
function hasSchoolAnswerForTrackRule(rule, regularAnswers) {
  if (!isEducationTrackLabel(rule.label)) return true;
  const trackSuffix = getTrackSuffix(rule.label);
  if (!trackSuffix) return true;
  const schoolTrackKey = findSchoolTrackKey(trackSuffix, regularAnswers);
  return !!schoolTrackKey && hasAnswerValue(regularAnswers[schoolTrackKey]);
}
function isEducationTrackLabel(label) {
  const lowerLabel = label.toLowerCase();
  return tracks.educationTrackPrefixes().some(prefix => lowerLabel.startsWith(prefix));
}
function getTrackSuffix(label) {
  const match = label.match(tracks.trackSuffixPattern());
  return match?.[1]?.trim().toLowerCase() || "";
}
function findSchoolTrackKey(trackSuffix, regularAnswers) {
  const schoolTrackPrefix = tracks.schoolTrackPrefix();
  for (const answerKey of Object.keys(regularAnswers || {})) if (schoolTrackPrefix && answerKey.toLowerCase().startsWith(schoolTrackPrefix) && getTrackSuffix(answerKey) === trackSuffix) return answerKey;
  return "";
}
function hasAnswerValue(answerValue) {
  return Array.isArray(answerValue) ? answerValue.some(item => String(item ?? "").trim() !== "") : String(answerValue ?? "").trim() !== "";
}
