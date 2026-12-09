import { classifyKulaCompanyField, resolveKulaCompanyField } from "./company-client-search";
import { captureKulaCompanyCandidates, commitKulaCompanyCandidate, clearKulaCompanySearch } from "./company-search-dom";
import { withSkip } from "../../fill/methods/cancellation";
import { sendToBackground } from "../../platform/messaging";
import { classifyKulaEducationField, resolveKulaEducationField } from "./education-client-search";
import { captureKulaEducationCandidates, readKulaEducationCandidates, commitKulaEducationCandidate, clearKulaEducationSearch } from "./education-search-dom";
import { classifyKulaLocationField, resolveKulaLocationField } from "./location-client-search";
import { captureKulaLocationCandidates, readKulaLocationCandidates, commitKulaLocationCandidate, clearKulaLocationSearch } from "./location-search-dom";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { getRegularOperations, sectionProgressCallbacks, getEducationOperations, getEmploymentOperations } from "../../fill/methods/answer";
import { BaseFiller } from "../base-filler";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { formatAnswer } from "./answer";
import { fillPhoneField, fillInputTextField, fillSelectField, fillSearchField, fillCheckboxField, fillRadioGroupField, preFillForm, getKulaCoverLetterStatus, uploadResume, uploadCoverLetter, getKulaSectionAddButton } from "./operations";
import { getRules, getEducationRules, getExperienceRules, getFormSnapshot } from "./rules";
export class Kula extends BaseFiller {
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, answerValue) => {
          const text = Array.isArray(answerValue) ? answerValue[0] || "" : answerValue || "";
          const label = rule.label?.toLowerCase() || "";
          return label.includes("phone") ? fillPhoneField(rule, text) : fillInputTextField(rule.$input, text);
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: (rule, answerValue) => {
          const dateText = Array.isArray(answerValue) ? answerValue[0] || "" : answerValue || "";
          return fillInputTextField(rule.$input, dateText);
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.NUMBER]: {
        handler: (rule, answerValue) => fillInputTextField(rule.$input, String(Array.isArray(answerValue) ? answerValue[0] ?? "" : answerValue ?? "")),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, answerValues) => fillSelectField(rule, answerValues),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SEARCH]: {
        handler: (rule, answerValues) => fillSearchField(rule, answerValues),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answerValues) => fillCheckboxField(rule, answerValues),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answerValues) => fillRadioGroupField(rule, answerValues),
        options: {
          expectArray: true
        }
      }
    };
  }
  getSiteName() {
    return "kula";
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  async runPreFillForm() {
    await preFillForm();
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getKulaCoverLetterStatus());
  }
  async extractFormRules() {
    return await getRules();
  }
  async handleResumeUpload() {
    if (!this.disableUploadResume && this.resumeInfo) {
      this.taskQueue.add(async () => {
        await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress);
      });
      await this.taskQueue.run();
      await delay(400);
    } else this.progressTracker.updateMissedProgress("Resume/CV");
    if (this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName) {
      this.taskQueue.add(async () => {
        await uploadCoverLetter({
          coverLetterId: this.coverLetter.coverLetterId,
          coverLetterName: this.coverLetter.coverLetterName,
          markdown: this.coverLetter.markdown,
          useLegacyDownload: this.coverLetter.useLegacyDownload
        }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress);
      });
      await this.taskQueue.run();
      await delay(400);
    } else this.progressTracker.updateMissedProgress("Cover Letter");
  }
  async fillRegularFields(rules) {
    const operationConfig = {
      ...this.operationConfig
    };
    for (const fieldType of [FIELD_TYPE.TEXT, FIELD_TYPE.SEARCH, FIELD_TYPE.SELECT]) {
      const originalHandler = operationConfig[fieldType];
      operationConfig[fieldType] = async (rule, answerRecord, shouldTrackProgress) => {
        const locationFieldType = classifyKulaLocationField(rule);
        if (!locationFieldType) return originalHandler?.(rule, answerRecord, shouldTrackProgress);
        const result = await withSkip(() => resolveKulaLocationField(rule.$input, answerRecord, locationFieldType, {
          requestStep: async stepRequest => await sendToBackground({
            name: "resolveAutofillClientSearchStep",
            body: stepRequest
          }),
          captureCandidates: captureKulaLocationCandidates,
          readCurrentCandidates: readKulaLocationCandidates,
          commitCandidate: commitKulaLocationCandidate,
          clearSearch: clearKulaLocationSearch
        }));
        if (result.success && result.selected) answerRecord[rule.label] = result.selected.text;else console.warn("[Kula][Address] client-search-failed", {
          reason: result.failureReason,
          rounds: result.rounds
        });
        return result.success;
      };
    }
    const operations = [...getRegularOperations(rules, this.answer.regular, operationConfig)];
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
  }
  async fillEducationAndEmployment(_formRules) {
    const educationCount = this.answer.education?.length ?? 0;
    if (educationCount > 0) {
      const existingEducationCount = document.querySelectorAll('div[data-test-id="education"]').length;
      for (let i = existingEducationCount; i < educationCount; i++) {
        const addButton = getKulaSectionAddButton("Education") as HTMLElement;
        if (addButton) {
          addButton.click();
          await delay(500);
        }
      }
      const educationRules = await getEducationRules();
      setSectionResultFocusRules("education", educationRules);
      console.debug("[Autofill][kula][section-results] registered", {
        type: "education",
        records: educationRules.length,
        fields: educationRules.reduce((total, rule) => total + (rule.children?.length ?? 0), 0)
      });
      let hasEducationFailure = false;
      const educationOperationConfig = {
        ...this.operationConfig
      };
      for (const fieldType of [FIELD_TYPE.TEXT, FIELD_TYPE.SEARCH, FIELD_TYPE.SELECT]) {
        const originalHandler = educationOperationConfig[fieldType];
        educationOperationConfig[fieldType] = async (rule, answerRecord, shouldTrackProgress) => {
          const educationFieldType = classifyKulaEducationField(rule);
          if (!educationFieldType) return originalHandler?.(rule, answerRecord, shouldTrackProgress);
          const result = await withSkip(() => resolveKulaEducationField(rule.$input, answerRecord, educationFieldType, {
            requestStep: async stepRequest => await sendToBackground({
              name: "resolveAutofillClientSearchStep",
              body: stepRequest
            }),
            captureCandidates: captureKulaEducationCandidates,
            readCurrentCandidates: readKulaEducationCandidates,
            commitCandidate: commitKulaEducationCandidate,
            clearSearch: clearKulaEducationSearch
          }));
          if (result.success && result.selected) answerRecord[rule.label] = result.selected.text;else {
            hasEducationFailure = true;
            console.warn("[Kula][Education] client-search-failed", {
              fieldType: educationFieldType,
              reason: result.failureReason,
              rounds: result.rounds
            });
          }
          return result.success;
        };
      }
      const educationProgressCallbacks = sectionProgressCallbacks("Education", this.progressTracker);
      const educationOperations = getEducationOperations(educationRules, this.answer.education, educationOperationConfig, undefined, {
        ...educationProgressCallbacks,
        onCompleted: () => hasEducationFailure ? this.progressTracker.updateMissedProgress("Education") : educationProgressCallbacks.onCompleted?.()
      });
      for (const operation of educationOperations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
    const experienceCount = this.answer.workExperience?.length ?? 0;
    if (experienceCount > 0) {
      const existingExperienceCount = document.querySelectorAll('div[data-test-id="experience"]').length;
      for (let i = existingExperienceCount; i < experienceCount; i++) {
        const addButton = getKulaSectionAddButton("Experience") as HTMLElement;
        if (addButton) {
          addButton.click();
          await delay(500);
        }
      }
      const experienceRules = await getExperienceRules();
      setSectionResultFocusRules("employment", experienceRules);
      console.debug("[Autofill][kula][section-results] registered", {
        type: "employment",
        records: experienceRules.length,
        fields: experienceRules.reduce((total, rule) => total + (rule.children?.length ?? 0), 0)
      });
      const experienceOperationConfig = {
        ...this.operationConfig
      };
      let hasExperienceFailure = false;
      for (const fieldType of [FIELD_TYPE.TEXT, FIELD_TYPE.SEARCH, FIELD_TYPE.SELECT]) {
        const originalHandler = experienceOperationConfig[fieldType];
        experienceOperationConfig[fieldType] = async (rule, answerRecord, shouldTrackProgress) => {
          if (!classifyKulaCompanyField(rule)) return originalHandler?.(rule, answerRecord, shouldTrackProgress);
          const result = await withSkip(() => resolveKulaCompanyField(rule.$input, answerRecord, {
            captureCandidates: captureKulaCompanyCandidates,
            commitCandidate: commitKulaCompanyCandidate,
            clearSearch: clearKulaCompanySearch
          }));
          if (result.success && result.selected) answerRecord[rule.label] = result.selected.text;else {
            hasExperienceFailure = true;
            console.warn("[Kula][Company] local-fill-failed", {
              reason: result.failureReason,
              rounds: result.rounds
            });
          }
          return result.success;
        };
      }
      const experienceProgressCallbacks = sectionProgressCallbacks("Experience", this.progressTracker);
      const experienceOperations = getEmploymentOperations(experienceRules, this.answer.workExperience, experienceOperationConfig, undefined, {
        ...experienceProgressCallbacks,
        onCompleted: () => hasExperienceFailure ? this.progressTracker.updateMissedProgress("Experience") : experienceProgressCallbacks.onCompleted?.()
      });
      for (const operation of experienceOperations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
  }
  async getAutofillSnapshot() {
    const snapshot = getFormSnapshot();
    return snapshot;
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  getSubmitButtonSelector() {
    return '//button[@data-testid="apply-button"]';
  }
  submitApplication() {
    const submitButton = Array.from(document.querySelectorAll("button")).find(button => /apply for this position|submit/i.test(button.textContent || ""));
    if (submitButton) submitButton.click();
  }
  async doFillForm(fromAgent = false) {
    return super.doFillForm(fromAgent);
  }
}
