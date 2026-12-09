import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { setSectionResultFocusRules } from "../../core/dom";
import { getEducationOperations, getEmploymentOperations } from "../../fill/methods/answer";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { bindSubmitButton } from "../../fill/methods/track";
import { sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { BaseFiller } from "../base-filler";
import { useUrlStore } from "../../store/url";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { handleSubmitStarRating } from "../../utils/star-rating";
import { PHONE_AREA_CODE_KEY, formatAnswer } from "./answer";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, preFillForm, removeResume, uploadResume, uploadCoverLetter, addEducationSection, addEmploymentSection } from "./operations";
import { getCoverLetterInput, isCoverLetterRequired, getFormContainer, extractRules, getEducationRules, getExperienceRules, getFormSnapshot } from "./rules";
export class CareersWithWaymo extends BaseFiller {
  declare disableUploadResume: any;
  declare lastFullAutofillSnapshot: any;
  declare lastFullSubmitSnapshot: any;
  declare withwaymoSubmitTrackingAbortController: any;
  extractEducationEmploymentAdditional(snapshot) {
    const {
      education,
      employment
    } = snapshot || {};
    return {
      education: education || [],
      employment: employment || []
    };
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answer = await this.fetchFormAnswers(rules, fromAgent);
    return typeof answer === "string" ? answer : (await this.fillRegularFields(rules), await this.fillEducationAndEmployment(rules), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), await this.handleResumeUpload(), await this.finalizeFillForm());
  }
  async checkCoverLetter() {
    const coverLetterInput = getCoverLetterInput();
    let coverLetterStatus = "";
    if (coverLetterInput) coverLetterStatus = isCoverLetterRequired(coverLetterInput) ? "required" : "optional";
    postCoverLetterStatus(coverLetterStatus);
  }
  async executeSiteSpecificSteps(rules) {
    await this.bindSubmitButtonTracking(rules);
    const submitButton = getFormContainer()?.querySelector('button[type="submit"][name="next_step"][data-action="call-to-action--form#sendFormSubmission"][data-call-to-action--form-target="submitButton"][id^="form_submit_"]');
    const submitButtonText = submitButton?.querySelector(".submit-state.submit-start")?.textContent?.trim() || submitButton?.textContent?.trim() || "Submit your application";
    bindSubmitButton(submitButtonText, this.progressTracker.fieldStatus, this.timeTrace);
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, values) => {
        const firstValue = values?.[0];
        if (firstValue != null) return fillInputTextField(rule.$input, String(firstValue ?? ""), String(this.answer?.regular?.[PHONE_AREA_CODE_KEY] ?? ""), this.answer?.country, rule.label);
      },
      [FIELD_TYPE.SELECT]: (rule, values) => fillSelectField(rule, values),
      [FIELD_TYPE.CHECKBOX]: (rule, values) => fillCheckboxField(rule, values),
      [FIELD_TYPE.RADIOGROUP]: (rule, values) => fillRadioGroupFiled(rule, values)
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
    return "careerswithwaymo";
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      await removeResume();
      this.progressTracker.updateMissedProgress("Resume/CV");
    } else this.taskQueue.add(async () => {
      await removeResume();
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    if (this.coverLetter?.coverLetterId) this.taskQueue.add(async () => {
      await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  async fillEducationAndEmployment(rules) {
    if (Array.isArray(this.answer?.education) && this.answer.education.length) {
      await addEducationSection(this.answer.education.length);
      const educationRules = await getEducationRules();
      setSectionResultFocusRules("education", educationRules);
      const educationOperations = getEducationOperations(educationRules, this.answer.education, this.operationConfig, undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onSkipped: () => this.progressTracker.updateMissedProgress("Education")
      });
      for (const educationOperation of educationOperations) this.taskQueue.add(educationOperation);
      await this.taskQueue.run();
    }
    if (Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length) {
      await addEmploymentSection(this.answer.workExperience.length);
      const experienceRules = await getExperienceRules();
      setSectionResultFocusRules("employment", experienceRules);
      const employmentOperations = getEmploymentOperations(experienceRules, this.answer.workExperience, this.operationConfig, undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
      });
      for (const employmentOperation of employmentOperations) this.taskQueue.add(employmentOperation);
      await this.taskQueue.run();
    }
  }
  getSubmitButtonSelector() {
    return './/form[@class="form-template" and @data-dd="true" and @data-call-to-action--form-target="form" and starts-with(@id, "new_form_submission_") and @enctype="multipart/form-data" and contains(@action, "/call_to_actions/") and contains(@action, "/form_submissions")]//button[@type="submit" and @name="next_step" and @data-action="call-to-action--form#sendFormSubmission" and @data-call-to-action--form-target="submitButton" and starts-with(@id, "form_submit_")]';
  }
  async getAutofillSnapshot(rules) {
    const fullSnapshot = (await getFormSnapshot()) || {};
    this.lastFullAutofillSnapshot = fullSnapshot;
    const {
      education,
      employment,
      ...regularSnapshot
    } = fullSnapshot;
    return regularSnapshot;
  }
  async getSubmitSnapshot() {
    const fullSnapshot = (await getFormSnapshot()) || {};
    this.lastFullSubmitSnapshot = fullSnapshot;
    const {
      education,
      employment,
      ...regularSnapshot
    } = fullSnapshot;
    return regularSnapshot;
  }
  getAdditionalAutofillSnapshotData(rules) {
    return this.extractEducationEmploymentAdditional(this.lastFullAutofillSnapshot);
  }
  getAdditionalSubmitSnapshotData() {
    return this.extractEducationEmploymentAdditional(this.lastFullSubmitSnapshot);
  }
  async bindSubmitButtonTracking(rules) {
    const autofillSnapshot = await this.getAutofillSnapshot(rules);
    const reportingFields = snapshotAutofillReportingFields([...rules, ...(this.progressTracker.fieldStatus?.fieldRequiredStatus ?? [])]);
    const additionalAutofillData = this.getAdditionalAutofillSnapshotData?.(rules) || {};
    this.withwaymoSubmitTrackingAbortController?.abort();
    this.withwaymoSubmitTrackingAbortController = new AbortController();
    const {
      signal
    } = this.withwaymoSubmitTrackingAbortController;
    let pendingSubmitSnapshot = null;
    let starRatingAbortController = null;
    const findSubmitButton = target => {
      if (!(target instanceof HTMLElement)) return null;
      const button = target.closest('button[type="submit"][name="next_step"][data-action="call-to-action--form#sendFormSubmission"][data-call-to-action--form-target="submitButton"][id^="form_submit_"]');
      if (!button) return null;
      const formContainer = getFormContainer();
      return button.closest("form") === formContainer ? button : null;
    };
    document.addEventListener("pointerdown", async pointerEvent => {
      const pressedButton = findSubmitButton(pointerEvent.target);
      if (pressedButton) pendingSubmitSnapshot = await this.getSubmitSnapshot();
    }, {
      capture: true,
      signal
    });
    document.addEventListener("click", async clickEvent => {
      const clickedButton = findSubmitButton(clickEvent.target);
      if (!clickedButton) return;
      starRatingAbortController?.abort();
      starRatingAbortController = new AbortController();
      const starRatingSignal = starRatingAbortController.signal;
      const submitSnapshot = pendingSubmitSnapshot ?? (await this.getSubmitSnapshot());
      pendingSubmitSnapshot = null;
      const additionalSubmitData = this.getAdditionalSubmitSnapshotData?.() || {};
      const extraData = this.getAutofillAnswerPairExtraTrackingData?.() || {};
      sendAutofillAnswerPairEvent({
        fields: reportingFields,
        formUrl: useUrlStore.getState().currentTabUrl,
        autofillSnapshot,
        submitSnapshot,
        additionalAutofillData,
        additionalSubmitData,
        extraData,
        source: this.getSiteName()
      });
      handleSubmitStarRating(this.getSiteName(), autofillSnapshot, submitSnapshot, this.progressTracker.fieldStatus, this.getSubmitSuccessSelectors(), starRatingSignal);
    }, {
      capture: true,
      signal
    });
  }
  submitApplication() {
    const submitButtonSelector = this.getSubmitButtonSelector();
    const submitButton = (submitButtonSelector ? getFirstOrderedNode(submitButtonSelector) : null) as HTMLButtonElement;
    if (submitButton) submitButton.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.withwaymoSubmitTrackingAbortController = null;
    this.lastFullAutofillSnapshot = null;
    this.lastFullSubmitSnapshot = null;
    this.formatAnswer = formatAnswer;
  }
}
