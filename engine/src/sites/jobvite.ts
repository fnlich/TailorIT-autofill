import { getEmploymentOperations } from "../fill/methods/answer";
import { postCoverLetterStatus } from "../fill/methods/dom";
import { BaseFiller } from "./base-filler";
import { formatAnswer } from "./jobvite/answer";
import { fillInputField, fillCheckboxField, fillSelectField, fillRadioField, fillDateField, hasUploadedResume, waitForCoverLetterSlot, getCoverLetterStatus, uploadResume, uploadCoverLetter, blurPage } from "./jobvite/operations";
import { getRules, getFormSnapshot } from "./jobvite/rules";
import { setSectionResultFocusRules } from "../core/dom";
import { FIELD_TYPE } from "../constants/core-enums";
import { JOBVITE_ADVANCE_BUTTON_SELECTOR } from "../core/pagenation";
export class Jobvite extends BaseFiller {
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, value) => fillInputField(rule.$input, value, rule.label),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.CHECKBOX]: (rule, value) => fillCheckboxField(rule.$checkboxs, value),
      [FIELD_TYPE.SELECT]: (rule, value) => fillSelectField(rule.$input, value),
      [FIELD_TYPE.RADIO]: (rule, value) => fillRadioField(rule.$input, value),
      [FIELD_TYPE.DATE]: {
        handler: (rule, value) => fillDateField(rule.$input, value),
        options: {
          expectArray: false
        }
      }
    };
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answerError = await this.fetchFormAnswers(rules, fromAgent);
    return typeof answerError === "string" ? answerError : (this.answer = formatAnswer(this.answer), await this.handleResumeUpload(), await this.fillRegularFields(rules), await this.fillEducationAndEmployment(rules), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), await this.finalizeFillForm());
  }
  async extractFormRules() {
    const rules = await getRules();
    if (await hasUploadedResume()) rules.push({
      label: "Resume/CV",
      required: true
    });
    return rules;
  }
  getSiteName() {
    return "jobvite";
  }
  async fillEducationAndEmployment(rules) {
    const employmentRules = rules.filter(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
    const workExperiences = this.answer?.workExperience || [];
    if (employmentRules.length !== 0 && workExperiences.length !== 0) {
      for (const operation of (console.info("[Jobvite][Employment] filling structured Work History", {
        ruleCount: employmentRules.length,
        recordCount: workExperiences.length
      }), setSectionResultFocusRules("employment", employmentRules), getEmploymentOperations(employmentRules, workExperiences, this.operationConfig, undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
        onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
      }))) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  async checkCoverLetter() {
    postCoverLetterStatus((await waitForCoverLetterSlot()) ? getCoverLetterStatus() : "");
  }
  async executeSiteSpecificSteps(rules) {
    try {
      await uploadResume(this.resumeInfo);
      this.progressTracker.updateFilledProgress("Resume/CV");
    } catch (error) {
      console.error("Error uploading resume:", error);
      this.progressTracker.updateMissedProgress("Resume/CV");
    }
    const coverLetterStatus = getCoverLetterStatus();
    if (coverLetterStatus) this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: coverLetterStatus === "required",
      type: "file"
    });
    if (this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName) try {
      const isUploaded = await uploadCoverLetter({
        coverLetterId: this.coverLetter.coverLetterId,
        coverLetterName: this.coverLetter.coverLetterName,
        markdown: this.coverLetter.markdown,
        useLegacyDownload: this.coverLetter.useLegacyDownload
      });
      if (isUploaded) this.progressTracker.updateFilledProgress("Cover Letter");else this.progressTracker.updateMissedProgress("Cover Letter");
    } catch (error) {
      console.error("Error uploading cover letter:", error);
      this.progressTracker.updateMissedProgress("Cover Letter");
    }
    this.taskQueue.add(() => {
      blurPage();
    });
    await this.taskQueue.run();
    await this.bindSubmitButtonTracking(rules);
  }
  getSubmitButtonSelector() {
    return "//button[((@ng-click='nextStep()' and @aria-label='Next') or (@type='submit' and @aria-label='Send Application')) and not(contains(@class, 'ng-hide'))]";
  }
  async getAutofillSnapshot(_formRules) {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  submitApplication() {
    const advanceButton = Array.from(document.querySelectorAll<HTMLButtonElement>(JOBVITE_ADVANCE_BUTTON_SELECTOR)).find(button => {
      if (button.classList.contains("ng-hide")) return false;
      const style = window.getComputedStyle(button);
      return style.display !== "none" && style.visibility !== "hidden";
    });
    advanceButton?.click();
  }
}
