import { sendToBackground } from "../../platform/messaging";
import { checkpoint } from "../../fill/methods/cancellation";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { sendHttpStatusMessage } from "../../fill/methods/track";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { CUSTOM_ERROR_CODES } from "../../utils/http-status";
import { formatAnswer } from "./answer";
import { shouldScheduleCoverLetterCheckForAction } from "./cover-letter-detection";
import { isPhenomSchoolRule, takeResolvedPhenomSchoolValue, getPhenomSchoolRecordKey, getPhenomSchoolOriginalAnswer, resolvePhenomEducationClientSearchRecordForRule, resolvePhenomEducationRecordForRule, getFirstNonblankPhenomSchoolValue } from "./education-operation";
import { V119_OPTION_RESOLVE_ROLLOUT } from "../../constants/option-resolve-rollout";
import { capturePhenomSchoolCandidates, fillResolvedPhenomSchoolField, waitForPhenomLoaderIdle, hasResumeFieldPresence, hasPhenomAnswerForSnapshotField, hasCoverLetterFieldPresence, getCoverLetterFieldStatus, fillPhenomRegularTextField, recordPhenomDateDebug, fillDateField, fillSearchField, fillSelectField, fillRadioGroupField, fillCheckboxField, preFillForm, waitForResumeFileInput, uploadResume, fillPhoneCountryCodeSelectsFromRecord, fillRequiredConsentCheckboxes, processCompositeBlocks, typePhenomSchoolProbe, clearPhenomSchoolProbe, countCompositeSections, uploadCoverLetter, getContinueButton } from "./operations";
import { isInitialApplicationStep, getStepInfo, getFormSnapshot, extractRules, getPhenomFillRequestUrl, getArrayContainer, getTrackingFormSnapshot } from "./rules";
import { injectPhenomApplyPageLayoutFix } from "./style";
const phenomSchoolClientSearchHandlers = {
  requestStep: async requestBody => await sendToBackground({
    name: "resolveAutofillClientSearchStep",
    body: requestBody
  }),
  captureCandidates: capturePhenomSchoolCandidates,
  commitCandidate: async (input, candidate, searchInput, candidateValue) => fillResolvedPhenomSchoolField(input, candidate.text, searchInput, candidateValue)
};
function isSchoolLabel(label) {
  return ["school", "school name", "schoolname", "school or university"].includes(label.trim().replace(/\s+/g, " ").toLowerCase());
}
function hasNonBlankValue(value) {
  return Array.isArray(value) ? value.some(item => String(item ?? "").trim().length > 0) : String(value ?? "").trim().length > 0;
}
export class Phenom extends BaseFiller {
  declare checkCoverLetterAfterContinueHandler: any;
  declare checkCoverLetterEventHandler: any;
  declare coverLetterCheckTimer: any;
  declare coverLetterCheckVersion: any;
  declare didMissResolvedSchool: any;
  declare didUploadCoverLetterSuccessfully: any;
  declare didUploadResumeSuccessfully: any;
  declare disableUploadResume: any;
  declare resumeParserReady: any;
  constructor() {
    super();
    this.hasComboQuestions = true;
    this.didUploadResumeSuccessfully = false;
    this.resumeParserReady = true;
    this.didUploadCoverLetterSuccessfully = false;
    this.didMissResolvedSchool = false;
    this.coverLetterCheckVersion = 0;
    this.coverLetterCheckTimer = null;
    this.checkCoverLetterEventHandler = () => {
      this.checkCoverLetter();
    };
    this.checkCoverLetterAfterContinueHandler = event => {
      const actionElement = event.target instanceof Element ? event.target.closest("button, input[type='submit'], a, [role='button']") : null;
      if (actionElement && shouldScheduleCoverLetterCheckForAction({
        text: actionElement.textContent,
        id: actionElement.id,
        ariaLabel: actionElement.getAttribute("aria-label")
      })) this.scheduleCoverLetterCheck();
    };
    this.formatAnswer = formatAnswer;
    if (typeof document === "undefined") return;
    injectPhenomApplyPageLayoutFix();
    document.addEventListener("CheckAgentCoverLetter", this.checkCoverLetterEventHandler);
    document.addEventListener("click", this.checkCoverLetterAfterContinueHandler, true);
    this.scheduleCoverLetterCheck();
  }
  async runWithLoaderGuard(action, settleTimeoutMs = 200) {
    const isLoaderIdleBefore = await waitForPhenomLoaderIdle();
    checkpoint();
    if (!isLoaderIdleBefore) return false;
    const result = await action();
    const isLoaderIdleAfter = await waitForPhenomLoaderIdle(settleTimeoutMs);
    checkpoint();
    return !!isLoaderIdleAfter && result;
  }
  isInitialStep() {
    return isInitialApplicationStep(getStepInfo());
  }
  hasResumeInput() {
    return hasResumeFieldPresence();
  }
  isSnapshotFieldFilled(field) {
    const fieldValue = field.value;
    if (field.type === FIELD_TYPE.SELECT) return typeof fieldValue === "string" && fieldValue.trim().length > 0;
    if (Array.isArray(fieldValue)) return fieldValue.some(item => String(item ?? "").trim().length > 0);
    if (typeof fieldValue === "string") return fieldValue.trim().length > 0;
    if (fieldValue != null) return true;
    const fieldText = field.text;
    return typeof fieldText === "string" && fieldText.trim().length > 0;
  }
  reconcileFilledProgressFromSnapshot() {
    const snapshot = getFormSnapshot();
    const fields = Array.isArray(snapshot.fields) ? snapshot.fields : [];
    for (const field of fields) {
      const label = typeof field.label === "string" ? field.label.trim() : "";
      if (!label || !this.isSnapshotFieldFilled(field) || !hasPhenomAnswerForSnapshotField(label, this.answer, field)) continue;
      const isMissing = this.progressTracker.fieldStatus.missingFields.includes(label);
      const isFilled = this.progressTracker.fieldStatus.filledFields.includes(label);
      if (isMissing || !isFilled) this.progressTracker.updateFilledProgress(label);
    }
  }
  hasCiscoEducationSchoolReadback() {
    const snapshot = getFormSnapshot();
    const expectedRows = Array.isArray(this.answer?.education) ? this.answer.education.length : 0;
    const visibleRows = Array.isArray(snapshot.education) ? snapshot.education : [];
    let isCiscoCareers = false;
    if (typeof snapshot.url === "string") try {
      isCiscoCareers = new URL(snapshot.url).hostname === "careers.cisco.com";
    } catch {
      isCiscoCareers = false;
    }
    const isComplete = isCiscoCareers && expectedRows > 0 && visibleRows.length >= expectedRows && visibleRows.slice(0, expectedRows).every(row => !!row && typeof row === "object" && Object.entries(row).some(([key, value]) => isSchoolLabel(key) && hasNonBlankValue(value)));
    if (isCiscoCareers) console.info("[phenom] Cisco Education progress readback", {
      expectedRows,
      visibleRows: visibleRows.length,
      complete: isComplete
    });
    return isComplete;
  }
  hasCoverLetterInput() {
    return hasCoverLetterFieldPresence();
  }
  scheduleCoverLetterCheck(delayMs = 300) {
    if (this.coverLetterCheckTimer) clearTimeout(this.coverLetterCheckTimer);
    this.coverLetterCheckTimer = setTimeout(() => {
      this.coverLetterCheckTimer = null;
      this.checkCoverLetter();
    }, delayMs);
  }
  syncResumeTrackingField() {
    if (this.isInitialStep()) this.progressTracker.updateFieldRequiredStatus({
      label: "Resume/CV",
      required: true
    });
  }
  syncCoverLetterTrackingField() {
    const coverLetterStatus = getCoverLetterFieldStatus();
    if (coverLetterStatus) this.progressTracker.replaceFieldRequiredStatus({
      label: "Cover Letter",
      required: coverLetterStatus === "required",
      type: "file"
    });
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answers) => {
        const answerValue = answers?.[0];
        if (answerValue != null) return this.runWithLoaderGuard(() => fillPhenomRegularTextField(rule.$input, String(answerValue), rule.label));
      },
      [FIELD_TYPE.DATE]: (rule, answers) => {
        const answerValue = answers?.[0];
        const input = rule.$input;
        recordPhenomDateDebug("handler input", {
          label: rule.label,
          inputId: input.id,
          inputName: input.name,
          preferredFormat: rule.description,
          answerPresent: answerValue != null && String(answerValue).trim() !== ""
        });
        if (answerValue != null) return this.runWithLoaderGuard(async () => {
          const isFilled = await fillDateField(rule.$input, String(answerValue), rule.description);
          const currentInput = input.isConnected ? input : input.id ? document.getElementById(input.id) : null;
          recordPhenomDateDebug("handler result", {
            label: rule.label,
            inputId: input.id,
            inputName: input.name,
            filled: isFilled,
            inputReacquired: currentInput !== input,
            domValuePresent: String(currentInput?.value ?? "").trim() !== ""
          });
          return isFilled;
        }, 0);
      },
      [FIELD_TYPE.SEARCH]: (rule, answers) => {
        const isSchoolRule = isPhenomSchoolRule(rule);
        const resolvedSchool = takeResolvedPhenomSchoolValue(rule);
        if (isSchoolRule && resolvedSchool) return this.runWithLoaderGuard(() => fillResolvedPhenomSchoolField(rule.$input, resolvedSchool)).then(isFilled => {
          if (isFilled !== true) this.didMissResolvedSchool = true;
          return isFilled;
        }).catch(error => {
          this.didMissResolvedSchool = true;
          throw error;
        });
        const answerValue = answers?.[0];
        if (answerValue == null) {
          if (isSchoolRule) this.didMissResolvedSchool = true;
          return;
        }
        const fillPromise = this.runWithLoaderGuard(() => isSchoolRule ? fillSearchField(rule.$input, String(answerValue), {
          redactValues: true
        }) : fillSearchField(rule.$input, String(answerValue)));
        return isSchoolRule ? fillPromise.then(isFilled => {
          if (isFilled === false) this.didMissResolvedSchool = true;
          return isFilled;
        }).catch(error => {
          this.didMissResolvedSchool = true;
          throw error;
        }) : fillPromise;
      },
      [FIELD_TYPE.SELECT]: (rule, answer) => this.runWithLoaderGuard(() => fillSelectField(rule, Array.isArray(answer) ? answer[0] : answer)),
      [FIELD_TYPE.RADIOGROUP]: (rule, answer) => this.runWithLoaderGuard(() => fillRadioGroupField(rule, Array.isArray(answer) ? answer[0] : answer)),
      [FIELD_TYPE.CHECKBOX]: (rule, answer) => this.runWithLoaderGuard(() => fillCheckboxField(rule, Array.isArray(answer) ? answer.map(value => String(value)) : [String(answer)]))
    };
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "phenom";
  }
  getElementRulesRequestUrl() {
    return getPhenomFillRequestUrl();
  }
  async checkCoverLetter() {
    const checkVersion = ++this.coverLetterCheckVersion;
    await waitForPhenomLoaderIdle(150);
    for (let attempt = 0; attempt < 12; attempt += 1) {
      if (checkVersion !== this.coverLetterCheckVersion) return;
      const coverLetterStatus = getCoverLetterFieldStatus();
      if (coverLetterStatus) {
        postCoverLetterStatus(coverLetterStatus);
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    if (checkVersion === this.coverLetterCheckVersion) postCoverLetterStatus("");
  }
  async handleResumeUpload() {
    const stepInfo = getStepInfo();
    console.log("[phenom] handleResumeUpload entry", {
      step: stepInfo.step,
      stepName: stepInfo.stepName,
      disableUploadResume: this.disableUploadResume
    });
    this.didUploadResumeSuccessfully = false;
    this.resumeParserReady = true;
    if (!this.isInitialStep()) return;
    const resumeInput = await waitForResumeFileInput();
    checkpoint();
    if (!resumeInput) {
      console.log("[phenom] handleResumeUpload skip: no resume input found");
      return;
    }
    if (this.disableUploadResume) {
      console.log("[phenom] handleResumeUpload skip: upload disabled");
      this.syncResumeTrackingField();
      this.progressTracker.updateMissedProgress("Resume/CV");
      return;
    }
    this.taskQueue.add(async () => {
      console.log("[phenom] handleResumeUpload task start");
      const uploadResult = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      if (uploadResult.uploaded) {
        this.didUploadResumeSuccessfully = true;
        this.resumeParserReady = uploadResult.parserReady;
        console.log("[phenom] handleResumeUpload task result: upload succeeded", {
          parserReady: uploadResult.parserReady
        });
      } else {
        console.log("[phenom] handleResumeUpload task result: upload failed");
        this.syncResumeTrackingField();
        this.progressTracker.updateMissedProgress("Resume/CV");
      }
    });
    await this.taskQueue.run();
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    checkpoint();
    const isInitialStep = this.isInitialStep();
    const hasResumeInput = isInitialStep && this.hasResumeInput();
    await this.handleResumeUpload();
    checkpoint();
    if (isInitialStep && this.didUploadResumeSuccessfully && !this.resumeParserReady) {
      console.warn("[phenom] skip initial-step form fill because Cisco resume parser did not settle");
      this.syncResumeTrackingField();
      return this.progressTracker.fieldStatus;
    }
    let rules = await this.extractAndPrepareFormRules();
    checkpoint();
    this.progressTracker.setFieldsRequiredStatus(rules);
    if (rules.length === 0) return (console.warn("[phenom] skip fill-v2: no extracted rules", {
      initialStep: isInitialStep,
      hasResumeInput
    }), hasResumeInput) ? (this.syncResumeTrackingField(), this.didUploadResumeSuccessfully && !this.progressTracker.fieldStatus.filledFields.includes("Resume/CV") && this.progressTracker.updateFilledProgress("Resume/CV"), await this.finalizeFillForm()) : (sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS), CUSTOM_ERROR_CODES.NO_ELEMENTS);
    if (hasResumeInput) {
      this.syncResumeTrackingField();
      if (this.didUploadResumeSuccessfully && !this.progressTracker.fieldStatus.filledFields.includes("Resume/CV")) this.progressTracker.updateFilledProgress("Resume/CV");
    }
    if (isInitialStep && this.hasCoverLetterInput()) this.syncCoverLetterTrackingField();
    const answerError = await this.fetchFormAnswers(rules, fromAgent);
    if (typeof answerError === "string") return answerError;
    const regularRules = rules.filter(rule => rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT);
    await this.fillRegularFields(regularRules);
    const filledPhoneLabels = await this.runWithLoaderGuard(() => fillPhoneCountryCodeSelectsFromRecord(this.answer.regular));
    if (Array.isArray(filledPhoneLabels)) for (const label of filledPhoneLabels) this.progressTracker.updateFilledProgress(label);
    this.reconcileFilledProgressFromSnapshot();
    const comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    if (typeof comboResult === "string") return comboResult;
    rules = comboResult;
    this.reconcileFilledProgressFromSnapshot();
    await this.fillEducationAndEmployment(rules);
    const consentLabels = await this.runWithLoaderGuard(() => fillRequiredConsentCheckboxes());
    if (Array.isArray(consentLabels)) for (const label of consentLabels) this.progressTracker.updateFilledProgress(label);
    await this.fillCoverLetterFields();
    await this.executeSiteSpecificSteps(rules);
    this.reconcileFilledProgressFromSnapshot();
    return await this.finalizeFillForm();
  }
  async fillEducationAndEmployment(rules) {
    const educationContainer = getArrayContainer(FIELD_TYPE.EDUCATION);
    const employmentContainer = getArrayContainer(FIELD_TYPE.EMPLOYMENT);
    if (educationContainer && Array.isArray(this.answer?.education) && this.answer.education.length > 0) {
      this.didMissResolvedSchool = false;
      await processCompositeBlocks(this.answer.education, FIELD_TYPE.EDUCATION, this.operationConfig, this.taskQueue, async (rule, record, recordIndex) => {
        if (rule.type === FIELD_TYPE.DATE) recordPhenomDateDebug("education answer match", {
          recordIndex,
          label: rule.label,
          exactLabelPresent: Object.prototype.hasOwnProperty.call(record, rule.label),
          recordKeys: Object.keys(record)
        });
        const isSchoolRule = isPhenomSchoolRule(rule);
        const schoolRecordKey = isSchoolRule ? getPhenomSchoolRecordKey(rule, record) : null;
        const originalSchoolAnswer = isSchoolRule ? getPhenomSchoolOriginalAnswer(rule, record) : "";
        if (isSchoolRule && !originalSchoolAnswer) this.didMissResolvedSchool = true;
        const resolvedRecord = typeof resolvePhenomEducationClientSearchRecordForRule === "function" ? await resolvePhenomEducationClientSearchRecordForRule(rule, record, recordIndex, {
          ...phenomSchoolClientSearchHandlers,
          enabled: V119_OPTION_RESOLVE_ROLLOUT.phenomEducationSchool
        }) : await resolvePhenomEducationRecordForRule(rule, record, recordIndex, {
          enabled: V119_OPTION_RESOLVE_ROLLOUT.phenomEducationSchool,
          typeProbe: async (input, expectedValue, signal) => {
            const isConfirmed = await typePhenomSchoolProbe(input, expectedValue, signal);
            if (isConfirmed !== true) throw Error("Phenom school probe was not confirmed");
          },
          clearProbe: async (input, signal) => {
            const isCleared = await clearPhenomSchoolProbe(input, signal);
            if (isCleared !== true) throw Error("Phenom school clear was not confirmed");
          }
        });
        const resolvedSchoolValue = getFirstNonblankPhenomSchoolValue(schoolRecordKey ? resolvedRecord[schoolRecordKey] : undefined);
        return isSchoolRule && originalSchoolAnswer && schoolRecordKey && !resolvedSchoolValue ? {
          ...resolvedRecord,
          [schoolRecordKey]: originalSchoolAnswer
        } : resolvedRecord;
      }, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onSkipped: () => {
          this.progressTracker.updateMissedProgress("Education");
        },
        onCompleted: () => {
          if (this.didMissResolvedSchool && !this.hasCiscoEducationSchoolReadback()) this.progressTracker.updateMissedProgress("Education");else this.progressTracker.updateFilledProgress("Education");
        }
      });
    }
    if (employmentContainer && Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length > 0) {
      const expectedRowCount = this.answer.workExperience.length;
      let isCompleted = false;
      let isSkipped = false;
      let sectionRows = [];
      await processCompositeBlocks(this.answer.workExperience, FIELD_TYPE.EMPLOYMENT, this.operationConfig, this.taskQueue, undefined, {
        onSectionResultChanged: sectionResult => {
          sectionRows = sectionResult.rows;
          this.progressTracker.updateSectionResult(sectionResult);
        },
        onCompleted: () => {
          isCompleted = true;
        },
        onSkipped: () => {
          isSkipped = true;
        }
      });
      const refreshedEmploymentContainer = getArrayContainer(FIELD_TYPE.EMPLOYMENT);
      const isEmploymentComplete = isCompleted && !isSkipped && refreshedEmploymentContainer && countCompositeSections(refreshedEmploymentContainer) === expectedRowCount && sectionRows.length === expectedRowCount && sectionRows.every((row, index) => row.index === index && row.fields.some(field => field.status === "filled") && row.fields.every(field => field.status === "filled" || field.status === "missed" && !field.required && !field.value));
      if (isEmploymentComplete) this.progressTracker.updateFilledProgress("Employment");else this.progressTracker.updateMissedProgress("Employment");
    }
  }
  async executeSiteSpecificSteps(rules) {
    const hasCoverLetterInput = this.hasCoverLetterInput();
    if (hasCoverLetterInput) this.syncCoverLetterTrackingField();
    this.didUploadCoverLetterSuccessfully = false;
    if (hasCoverLetterInput && this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName) {
      this.taskQueue.add(async () => {
        const isUploaded = await uploadCoverLetter({
          coverLetterId: this.coverLetter.coverLetterId,
          coverLetterName: this.coverLetter.coverLetterName,
          markdown: this.coverLetter.markdown,
          useLegacyDownload: this.coverLetter.useLegacyDownload
        }, this.progressTracker.replaceFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!isUploaded) {
          this.progressTracker.updateMissedProgress("Cover Letter");
          return;
        }
        this.didUploadCoverLetterSuccessfully = true;
      });
      await this.taskQueue.run();
    }
    if (hasCoverLetterInput) if (this.didUploadCoverLetterSuccessfully) {
      if (!this.progressTracker.fieldStatus.filledFields.includes("Cover Letter")) this.progressTracker.updateFilledProgress("Cover Letter");
    } else if (!this.progressTracker.fieldStatus.missingFields.includes("Cover Letter")) this.progressTracker.updateMissedProgress("Cover Letter");
    await super.executeSiteSpecificSteps(rules);
  }
  async getAutofillSnapshot(_formRules) {
    return getTrackingFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getTrackingFormSnapshot();
  }
  getSubmitButtonSelector() {
    return './/form[contains(@class, "rjsf")]//button[@type="submit"] | .//form[contains(@class, "rjsf")]//input[@type="submit"]';
  }
  submitApplication() {
    (getContinueButton() as HTMLButtonElement)?.click();
  }
}
