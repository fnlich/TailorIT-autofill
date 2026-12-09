// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { isHrmdirectReferenceRule } from "./reference-fields";
import { getEducationOperations, getEmploymentOperations } from "../../fill/methods/answer";
import { BaseFiller } from "../base-filler";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { delay } from "../../utils/delay";
import { formatAnswer } from "./answer";
import { runHrmdirectCountryPrefill, getHrmdirectStateProvinceControl, prefillHrmdirectCountry, waitForHrmdirectStateProvince, partitionHrmdirectCountryRules, reconcileHrmdirectCountryProgress } from "./country";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, fillDateField, reinitializeEducationAndEmployment, getHrmdirectCoverLetterStatus, uploadResume, countEduOrExpSections, addEduOrExpSection, isHrmdirectUploadRequired, getHrmdirectResumeUploadDom, hasHrmdirectUploadedResume, uploadCoverLetter } from "./operations";
import { extractRules, extractEduOrEmpRules, getHrmdirectCurrentPageSnapshot } from "./rules";
import { resolveHrmdirectSubmitButton, getHrmdirectPageScope, getHrmdirectSubmitAction, getHrmdirectSubmitButton } from "./submit-tracking";
export class Hrmdirect extends BaseFiller {
  declare currentRunCountryResult: any;
  declare disableUploadResume: any;
  declare pendingSubmitTrackingContext: any;
  declare resumeOnlyHandled: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, values) => {
        const value = values?.[0];
        if (value) return fillInputTextField(rule, String(value ?? ""));
      },
      [FIELD_TYPE.SELECT]: (rule, values) => fillSelectField(rule, values),
      [FIELD_TYPE.CHECKBOX]: (rule, values) => fillCheckboxField(rule, values),
      [FIELD_TYPE.RADIOGROUP]: (rule, values) => fillRadioGroupFiled(rule, values),
      [FIELD_TYPE.DATE]: (rule, values) => fillDateField(rule.$input, values)
    };
  }
  async runPreFillForm() {
    this.currentRunCountryResult = {
      country: null,
      countryIso2: null,
      committed: false,
      dependentsSettled: false
    };
    this.currentRunCountryResult = await runHrmdirectCountryPrefill({
      reinitialize: reinitializeEducationAndEmployment,
      fetchAutofillInfo: () => useAutofillInfoStore.getState().fetchAutofillInfo(),
      getStateProvinceControl: () => getHrmdirectStateProvinceControl(),
      prefillCountry: country => prefillHrmdirectCountry(country),
      waitForStateProvince: (countryIso2, previousControl) => waitForHrmdirectStateProvince(countryIso2, previousControl)
    });
  }
  async extractFormRules() {
    return await extractRules();
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getHrmdirectCoverLetterStatus());
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume/CV");else this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  async fillEducationAndEmployment(rules) {
    const educationRule = rules.find(rule => rule.type === FIELD_TYPE.EDUCATION);
    const employmentRule = rules.find(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
    if (educationRule && Array.isArray(this.answer?.education) && this.answer.education.length > 0) await this.processEduOrEmpBlock(educationRule, this.answer.education, FIELD_TYPE.EDUCATION, getEducationOperations, "Education");
    if (employmentRule && Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length > 0) await this.processEduOrEmpBlock(employmentRule, this.answer.workExperience, FIELD_TYPE.EMPLOYMENT, getEmploymentOperations, "Employment");
  }
  async processEduOrEmpBlock(blockRule, entries, fieldType, getOperations, progressLabel) {
    const container = blockRule.$input?.parentElement?.parentElement;
    if (!container) {
      console.warn(`[processEduOrEmpBlock] cannot get ${fieldType} container, skipping` /*zh*/);
      return;
    }
    const targetCount = entries.length;
    let currentCount = countEduOrExpSections(container);
    const missingCount = targetCount - currentCount;
    if (missingCount > 0) for (let i = 0; i < missingCount; i++) {
      await addEduOrExpSection(container);
      const newCount = countEduOrExpSections(container);
      if (newCount === currentCount) console.warn(`[processEduOrEmpBlock] [${fieldType}] Block ${i + 1} addition failed (count not increased)`);
      currentCount = newCount;
      if (i < missingCount - 1) await delay(500);
    }
    const blockRules = await extractEduOrEmpRules(container, fieldType);
    if (blockRules.length === 0) {
      console.warn(`[processEduOrEmpBlock] [${fieldType}] failed to extract compound rules, length is 0` /*zh*/);
      return;
    }
    setSectionResultFocusRules(fieldType === FIELD_TYPE.EDUCATION ? "education" : "employment", blockRules);
    const operations = getOperations(blockRules, entries, this.operationConfig, undefined, {
      onSectionResultChanged: this.progressTracker.updateSectionResult,
      onCompleted: () => this.progressTracker.updateFilledProgress(progressLabel),
      onSkipped: () => this.progressTracker.updateMissedProgress(progressLabel)
    });
    if (operations.length > 0) {
      for (const operation of operations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    } else console.warn(`[processEduOrEmpBlock] [${fieldType}] No operations generated`);
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    const {
      discovery,
      mainCountryRules,
      deferredDependentRules,
      regularRules
    } = partitionHrmdirectCountryRules(rules.filter(rule => !isHrmdirectReferenceRule(rule)), this.currentRunCountryResult);
    if (rules.length === 0) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: isHrmdirectUploadRequired(getHrmdirectResumeUploadDom())
      });
      if (this.resumeOnlyHandled) {
        const persistedResume = hasHrmdirectUploadedResume();
        console.info("[HRMDirect][ResumeUpload] resume-only progress reconciliation", {
          persistedResume,
          disableUploadResume: this.disableUploadResume
        });
        if (!this.disableUploadResume && persistedResume) this.progressTracker.updateFilledProgress("Resume/CV");else this.progressTracker.updateMissedProgress("Resume/CV");
      } else {
        this.resumeOnlyHandled = true;
        console.info("[HRMDirect][ResumeUpload] resume-only page", {
          rulesCount: rules.length,
          disableUploadResume: this.disableUploadResume
        });
        await this.handleResumeUpload();
        if (!this.progressTracker.fieldStatus.filledFields.includes("Resume/CV")) {
          console.warn("[HRMDirect][ResumeUpload] resume-only upload missed", {
            disableUploadResume: this.disableUploadResume
          });
          this.progressTracker.updateMissedProgress("Resume/CV");
        }
        await this.fillCoverLetterFields();
        await this.executeSiteSpecificSteps([]);
      }
      return await this.finalizeFillForm();
    }
    for (const referenceRule of (this.progressTracker.setFieldsRequiredStatus(rules), rules.filter(isHrmdirectReferenceRule))) this.progressTracker.updateMissedProgress(referenceRule.label);
    for (const dependentRule of deferredDependentRules) this.progressTracker.updateMissedProgress(dependentRule.label);
    if (discovery === "ambiguous") {
      reconcileHrmdirectCountryProgress(mainCountryRules, false, this.progressTracker);
      await this.handleResumeUpload();
      await this.fillCoverLetterFields();
      await this.executeSiteSpecificSteps(rules);
      return await this.finalizeFillForm();
    }
    if (regularRules.length > 0) {
      const answerResult = await this.fetchFormAnswers(regularRules, fromAgent);
      if (typeof answerResult === "string") return answerResult;
    }
    await this.handleResumeUpload();
    if (regularRules.length > 0) await this.fillRegularFields(regularRules);
    if (deferredDependentRules.length > 0 && this.currentRunCountryResult.dependentCountryIso2) {
      const stateProvinceReady = await waitForHrmdirectStateProvince(this.currentRunCountryResult.dependentCountryIso2, getHrmdirectStateProvinceControl());
      if (stateProvinceReady) {
        this.currentRunCountryResult.dependentsSettled = true;
        const refreshedRules = await this.extractAndPrepareFormRules();
        const refreshedPartition = partitionHrmdirectCountryRules(refreshedRules, {
          dependentsSettled: false
        });
        if (refreshedPartition.discovery === "stable" && refreshedPartition.deferredDependentRules.length > 0) {
          const dependentAnswer = await this.requestFormAnswers(refreshedPartition.deferredDependentRules, fromAgent, {
            updateTimeTrace: false
          });
          if (typeof dependentAnswer === "string") return dependentAnswer;
          if (dependentAnswer) this.mergeComboQuestionAnswer(dependentAnswer, refreshedPartition.deferredDependentRules);
          await this.fillRegularFields(refreshedPartition.deferredDependentRules);
        }
      }
    }
    await this.fillEducationAndEmployment(rules);
    reconcileHrmdirectCountryProgress(mainCountryRules, this.currentRunCountryResult.committed && this.currentRunCountryResult.dependentsSettled, this.progressTracker);
    await this.fillCoverLetterFields();
    await this.executeSiteSpecificSteps(rules);
    return await this.finalizeFillForm();
  }
  getSiteName() {
    return "hrmdirect";
  }
  async getAutofillSnapshot() {
    return getHrmdirectCurrentPageSnapshot();
  }
  async getSubmitSnapshot() {
    return getHrmdirectCurrentPageSnapshot();
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    const submitButton = resolveHrmdirectSubmitButton(target);
    return submitButton ? (this.pendingSubmitTrackingContext = {
      pageScope: getHrmdirectPageScope(),
      submitAction: getHrmdirectSubmitAction(submitButton)
    }, submitButton) : null;
  }
  getSubmitTrackingScopeKey() {
    return getHrmdirectPageScope();
  }
  getAutofillAnswerPairExtraTrackingData() {
    const trackingContext = this.pendingSubmitTrackingContext;
    return trackingContext ? {
      pageScope: trackingContext.pageScope ?? "unknown",
      submitAction: trackingContext.submitAction
    } : {};
  }
  async executeSiteSpecificSteps(rules) {
    const coverLetterStatus = getHrmdirectCoverLetterStatus();
    if (coverLetterStatus) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: coverLetterStatus === "required",
        type: "file"
      });
      if (this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName) this.taskQueue.add(async () => {
        const uploaded = await uploadCoverLetter({
          coverLetterId: this.coverLetter.coverLetterId,
          coverLetterName: this.coverLetter.coverLetterName,
          markdown: this.coverLetter?.markdown,
          useLegacyDownload: this.coverLetter?.useLegacyDownload
        }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!uploaded) this.progressTracker.updateMissedProgress("Cover Letter");
      });else this.progressTracker.updateMissedProgress("Cover Letter");
    }
    if (this.taskQueue.queue.length > 0) await this.taskQueue.run();
    ["mousedown", "mouseup", "click"].forEach(eventType => {
      document.dispatchEvent(new MouseEvent(eventType, {
        bubbles: true
      }));
    });
    await this.bindSubmitButtonTracking(rules);
  }
  submitApplication() {
    (getHrmdirectSubmitButton() as HTMLButtonElement)?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.resumeOnlyHandled = false;
    this.currentRunCountryResult = {
      country: null,
      countryIso2: null,
      committed: false,
      dependentsSettled: false
    };
    this.pendingSubmitTrackingContext = null;
    this.formatAnswer = formatAnswer;
  }
}
