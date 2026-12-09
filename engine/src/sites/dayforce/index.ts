import { sendToBackground } from "../../platform/messaging";
import { resolveSignupRegistrationEmail } from "../../api/autofill-signup-information";
import { checkpoint, updateCurrentField, withSkip, SkippedError } from "../../fill/methods/cancellation";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getWorkdaySignupInformation } from "../../store/workday-signup-info";
import { acceptDayforceRegistrationAgreements } from "./agreements";
import { getDayforceAuthPageMode, getDayforceAuthNameRules, fillDayforceAuthCredentials } from "./auth";
import { prepareDayforceAnswerRequestRules, formatAnswer } from "./answer";
import { fillDayforceTextField, fillDayforceDateField, fillDayforceSelectField, fillDayforceDropdownField, fillDayforceCheckboxField, initializeDayforceCompositeSections, uploadResume, fillConfiguredSection, isDayforceConfiguredSectionFilled, syncCoverLetterRequiredStatus, uploadCoverLetter, getDayforceCoverLetterStatus } from "./operations";
import { DAYFORCE_SECTIONS, getRules, resolveDayforceSubmitButtonFromTarget, getDayforceEducationEmploymentSnapshot, getDayforceNormalFormSnapshot, getSubmitButton } from "./rules";
import { ROLE_LABELS, AGREEMENT_LABEL } from "../../constants/sites/dayforce";
import { RESUME_LABEL, COVER_LETTER_LABEL } from "../../constants/sites/shared";
export { dedupeDayforceFieldStatus } from "./rules";
function logExperienceDiagnostics(stage, rules, answer?, extra = {}) {
  console.info(`[Dayforce][ExperienceDiagnostics] ${JSON.stringify({
    stage,
    ruleCount: rules?.length ?? null,
    sections: Object.entries(DAYFORCE_SECTIONS).map(([sectionKey, section]) => {
      const sectionAnswer = answer?.[sectionKey];
      const rows = Array.from(document?.querySelectorAll?.(section.rowSelector) ?? []);
      return {
        key: sectionKey,
        ruleCount: rules?.filter(rule => rule.type === section.type).length ?? null,
        answerType: sectionAnswer == null ? "missing" : Array.isArray(sectionAnswer) ? "array" : typeof sectionAnswer,
        answerCount: Array.isArray(sectionAnswer) ? sectionAnswer.length : null,
        containerCount: document?.querySelectorAll?.(section.containerSelector)?.length ?? null,
        addButtonCount: document?.querySelectorAll?.(section.addButtonSelector)?.length ?? null,
        rowCount: rows.length,
        rowFieldKeys: rows.map(row => section.fields.filter(field => row.querySelector(field.selector)).map(matchedField => matchedField.key))
      };
    }),
    ...extra
  })}`);
}
export class Dayforce extends BaseFiller {
  declare coverLetterStatusObserver: any;
  declare coverLetterStatusTimer: any;
  declare disableUploadResume: any;
  declare lastCoverLetterStatus: any;
  declare lastEducationEmploymentAutofillSnapshot: any;
  declare lastEducationEmploymentSubmitSnapshot: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, value) => fillDayforceTextField(rule, value),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: (rule, value) => fillDayforceDateField(rule, value),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, value) => fillDayforceSelectField(rule, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.DROPDOWN]: {
        handler: (rule, value) => fillDayforceDropdownField(rule, value, this.answer?.regular?.Country),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, value) => fillDayforceCheckboxField(rule, value),
        options: {
          expectArray: true
        }
      }
    };
  }
  async doFillForm(fromAgent = false) {
    if (getDayforceAuthPageMode()) return await this.fillAuthForm(fromAgent);
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    logExperienceDiagnostics("initial-rules", rules);
    this.progressTracker.setFieldsRequiredStatus(rules);
    const fetchError = await this.fetchFormAnswers(rules, fromAgent);
    logExperienceDiagnostics("answers-fetched", rules, this.answer, {
      requestReturnedError: typeof fetchError === "string"
    });
    if (typeof fetchError === "string") return fetchError;
    logExperienceDiagnostics("resume-gate-start", rules, this.answer);
    const resumeUploaded = await this.uploadResumeBeforeRegularFields();
    logExperienceDiagnostics("resume-gate-result", rules, this.answer, {
      resumeUploaded,
      stopsBeforeExperienceFill: false
    });
    const educationCount = this.answer.education?.length ?? 0;
    const workExperienceCount = this.answer.workExperience?.length ?? 0;
    console.info("[Dayforce][CompositeSections] reconciling after resume upload", {
      educationCount,
      workExperienceCount
    });
    await initializeDayforceCompositeSections(educationCount, workExperienceCount);
    console.info("[Dayforce][CompositeSections] reconciliation completed", {
      educationCount,
      workExperienceCount
    });
    await this.fillRegularFields(rules);
    const initialRuleCount = rules.length;
    console.info("[Dayforce][ConditionalFields] starting dynamic rule re-scan", {
      initialRuleCount
    });
    const comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return typeof comboResult === "string" ? (logExperienceDiagnostics("dynamic-rescan-failed", rules, this.answer, {
      stopsBeforeExperienceFill: true
    }), comboResult) : (logExperienceDiagnostics("dynamic-rescan-completed", rules = comboResult, this.answer), console.info("[Dayforce][ConditionalFields] completed dynamic rule re-scan", {
      initialRuleCount,
      totalRuleCount: comboResult.length
    }), await this.fillEducationAndEmployment(rules), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), await this.finalizeFillForm());
  }
  async fillAuthForm(fromAgent) {
    await this.initializeFillForm();
    this.answer = {
      education: [],
      workExperience: [],
      skills: [],
      regular: {}
    };
    this.timeTrace.requestStartTime = 0;
    this.timeTrace.fillStartTime = 0;
    const nameRules = getDayforceAuthNameRules();
    if (getDayforceAuthPageMode() === "register" && nameRules.length !== 2) return "Dayforce registration form is not ready. Please wait for the name fields and try again.";
    this.progressTracker.setFieldsRequiredStatus(nameRules);
    const [autofillInfo, signupInfo] = await Promise.all([sendToBackground({
      name: "getAutofillInfo",
      body: {
        forceRefresh: true
      }
    }).catch(() => null), getWorkdaySignupInformation().catch(() => null)]);
    checkpoint();
    const credentialResult = await fillDayforceAuthCredentials({
      email: resolveSignupRegistrationEmail(autofillInfo),
      password: signupInfo?.password ?? ""
    });
    if (!credentialResult.foundForm) return "Dayforce account form is not ready. Please wait for the form and try again.";
    for (const role of credentialResult.foundRoles) {
      const roleLabel = ROLE_LABELS[role];
      this.progressTracker.updateFieldRequiredStatus({
        label: roleLabel,
        required: true
      });
      if (credentialResult.filledRoles.includes(role) || credentialResult.skippedExistingRoles.includes(role)) this.progressTracker.updateFilledProgress(roleLabel);else this.progressTracker.updateMissedProgress(roleLabel);
    }
    if (nameRules.length > 0) {
      const fetchError = await this.fetchFormAnswers(nameRules, fromAgent);
      if (typeof fetchError === "string") return fetchError;
      checkpoint();
      await this.fillRegularFields(nameRules);
    }
    if (getDayforceAuthPageMode() === "register") {
      checkpoint();
      this.progressTracker.updateFieldRequiredStatus({
        label: AGREEMENT_LABEL,
        required: true
      });
      const agreementsAccepted = await acceptDayforceRegistrationAgreements();
      checkpoint();
      if (agreementsAccepted) this.progressTracker.updateFilledProgress(AGREEMENT_LABEL);else this.progressTracker.updateMissedProgress(AGREEMENT_LABEL);
    }
    return await this.finalizeFillForm();
  }
  async extractFormRules() {
    return getDayforceAuthPageMode() ? getDayforceAuthNameRules() : await getRules();
  }
  getSiteName() {
    return "dayforce";
  }
  async fetchFormAnswers(rules, fromAgent) {
    const answerResult = await this.requestFormAnswers(prepareDayforceAnswerRequestRules(rules), fromAgent);
    if (typeof answerResult === "string") return answerResult;
    if (answerResult) this.answer = answerResult;
  }
  async uploadResumeBeforeRegularFields() {
    updateCurrentField(RESUME_LABEL);
    console.info("[Dayforce][UploadTask] starting", {
      label: RESUME_LABEL
    });
    try {
      const completed = await withSkip(() => uploadResume(this.resumeInfo, this.disableUploadResume, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress));
      console.info("[Dayforce][UploadTask] completed", {
        label: RESUME_LABEL,
        completed
      });
      return completed;
    } catch (error) {
      if (error instanceof SkippedError) {
        console.info("[Dayforce][UploadTask] skipped", {
          label: RESUME_LABEL
        });
        this.progressTracker.updateMissedProgress(RESUME_LABEL);
        return true;
      }
      throw error;
    } finally {
      updateCurrentField(null);
    }
  }
  async handleResumeUpload() {
    await this.uploadResumeBeforeRegularFields();
  }
  async fillEducationAndEmployment(_formRules) {
    await this.fillConfiguredSectionWithSkip(DAYFORCE_SECTIONS.education, this.answer.education || []);
    await this.fillConfiguredSectionWithSkip(DAYFORCE_SECTIONS.workExperience, this.answer.workExperience || []);
  }
  async fillConfiguredSectionWithSkip(section, records) {
    updateCurrentField(section.label);
    logExperienceDiagnostics("section-fill-start", null, this.answer, {
      sectionType: section.type,
      recordCount: records.length
    });
    try {
      const fillResult = await withSkip(() => fillConfiguredSection(section, records, {
        onSectionResultChanged: this.progressTracker.updateSectionResult
      }));
      const committed = fillResult !== false && isDayforceConfiguredSectionFilled(section, records);
      logExperienceDiagnostics("section-fill-completed", null, this.answer, {
        sectionType: section.type,
        recordCount: records.length,
        committed
      });
      if (committed) this.progressTracker.updateFilledProgress(section.label);
    } catch (error) {
      if (error instanceof SkippedError) {
        logExperienceDiagnostics("section-fill-skipped", null, this.answer, {
          sectionType: section.type,
          reason: "user-skipped"
        });
        this.progressTracker.updateMissedProgress(section.label);
        return;
      }
      logExperienceDiagnostics("section-fill-failed", null, this.answer, {
        sectionType: section.type,
        reason: error instanceof Error ? error.name : typeof error
      });
      throw error;
    } finally {
      updateCurrentField(null);
    }
  }
  async executeSiteSpecificSteps(rules) {
    syncCoverLetterRequiredStatus(this.progressTracker.replaceFieldRequiredStatus);
    await this.uploadCoverLetterWithSkip();
    await this.bindSubmitButtonTracking(rules);
  }
  async uploadCoverLetterWithSkip() {
    updateCurrentField(COVER_LETTER_LABEL);
    console.info("[Dayforce][UploadTask] starting", {
      label: COVER_LETTER_LABEL
    });
    try {
      await withSkip(() => uploadCoverLetter(this.coverLetter, this.progressTracker.replaceFieldRequiredStatus, this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress));
      console.info("[Dayforce][UploadTask] completed", {
        label: COVER_LETTER_LABEL
      });
    } catch (error) {
      if (error instanceof SkippedError) {
        const coverLetterStatus = getDayforceCoverLetterStatus();
        console.info("[Dayforce][UploadTask] skipped", {
          label: COVER_LETTER_LABEL,
          status: coverLetterStatus
        });
        if (coverLetterStatus) this.progressTracker.replaceFieldRequiredStatus({
          label: COVER_LETTER_LABEL,
          required: coverLetterStatus === "required",
          type: "file"
        });
        if (coverLetterStatus === "required") this.progressTracker.updateMissedProgress(COVER_LETTER_LABEL);
        return;
      }
      throw error;
    } finally {
      updateCurrentField(null);
    }
  }
  async checkCoverLetter() {
    this.bindCoverLetterStatusObserver();
    this.syncCoverLetterStatus(true);
  }
  syncCoverLetterStatus(force = false) {
    const status = getDayforceCoverLetterStatus();
    if (force || status !== this.lastCoverLetterStatus) {
      this.lastCoverLetterStatus = status;
      console.info("[Dayforce][CoverLetter] detection status changed", {
        status
      });
      postCoverLetterStatus(status);
    }
  }
  scheduleCoverLetterStatusSync(force = false) {
    if (this.coverLetterStatusTimer) window.clearTimeout(this.coverLetterStatusTimer);
    this.coverLetterStatusTimer = window.setTimeout(() => {
      this.syncCoverLetterStatus(force);
    }, 150);
  }
  bindCoverLetterStatusObserver() {
    if (this.coverLetterStatusObserver) {
      this.scheduleCoverLetterStatusSync(true);
      return;
    }
    const observerRoot = document.body || document.documentElement;
    if (!observerRoot) {
      this.syncCoverLetterStatus(true);
      return;
    }
    this.coverLetterStatusObserver = new MutationObserver(mutations => {
      const hasCoverLetterMutation = mutations.some(mutation => {
        const target = mutation.target;
        return !!(target instanceof Element && isCoverLetterRelatedElement(target)) || [...mutation.addedNodes, ...mutation.removedNodes].some(node => node instanceof Element && isCoverLetterRelatedElement(node));
      });
      if (hasCoverLetterMutation) this.scheduleCoverLetterStatusSync();
    });
    this.coverLetterStatusObserver.observe(observerRoot, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden", "aria-hidden", "aria-required", "required", "test-id"]
    });
    this.scheduleCoverLetterStatusSync(true);
  }
  getSubmitButtonSelector() {
    return './/button[@test-id="application-next-step"] | .//button[@test-id="application-submit"]';
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    return resolveDayforceSubmitButtonFromTarget(target);
  }
  async getAutofillSnapshot(rules) {
    this.lastEducationEmploymentAutofillSnapshot = getDayforceEducationEmploymentSnapshot();
    return getDayforceNormalFormSnapshot(rules);
  }
  async getSubmitSnapshot() {
    this.lastEducationEmploymentSubmitSnapshot = getDayforceEducationEmploymentSnapshot();
    return getDayforceNormalFormSnapshot();
  }
  getAdditionalAutofillSnapshotData() {
    return this.lastEducationEmploymentAutofillSnapshot;
  }
  getAdditionalSubmitSnapshotData() {
    return this.lastEducationEmploymentSubmitSnapshot;
  }
  submitApplication() {
    if (!getDayforceAuthPageMode()) (getSubmitButton() as HTMLButtonElement)?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasComboQuestions = true;
    this.coverLetterStatusObserver = null;
    this.coverLetterStatusTimer = null;
    this.lastCoverLetterStatus = null;
    this.lastEducationEmploymentAutofillSnapshot = {};
    this.lastEducationEmploymentSubmitSnapshot = {};
    this.formatAnswer = answer => formatAnswer(answer, {
      profileData: {
        country: answer.country
      }
    });
  }
}
function isCoverLetterRelatedElement(element) {
  return element.matches('section[test-id="cover-letter-upload-section"]') || element.matches("#jobPostingApplication_files_coverLetter") || element.matches(".ant-upload-list") || !!element.closest('section[test-id="cover-letter-upload-section"]') || !!element.querySelector('section[test-id="cover-letter-upload-section"]');
}
