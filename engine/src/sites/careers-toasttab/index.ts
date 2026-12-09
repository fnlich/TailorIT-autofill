import { fillInputTextField, fillCheckBoxesField } from "../../fill/methods/dom";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { fillPhoneField, fillSelectField, preFillForm, removeResume, uploadResume } from "./operations";
import { extractRules, getFormSnapshot } from "./rules";
export class CareersToasttab extends BaseFiller {
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, answers) => {
          const answer = answers?.[0];
          if (!answer) return;
          const input = rule.$input;
          return input.type === "tel" || input.classList.contains("iti__tel-input") || input.closest?.(".iti") ? fillPhoneField(input, String(answer ?? "")) : fillInputTextField(input, String(answer ?? ""));
        },
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, answer) => fillSelectField(rule, answer),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answers) => fillCheckBoxesField(rule, answers),
        options: {
          expectArray: true
        }
      }
    };
  }
  getSiteName() {
    return "careerstoasttab";
  }
  async extractFormRules() {
    return await extractRules();
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async getAutofillSnapshot(_formRules) {
    return await getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot();
  }
  getSubmitButtonSelector() {
    return './/button[@type="submit" and @name="next_step" and (@data-call-to-action--form-target="submitButton" or starts-with(@id, "form_submit_"))]';
  }
  submitApplication() {
    const submitButton = getFirstOrderedNodeSafe('.//button[@type="submit"]') as HTMLButtonElement;
    if (submitButton) submitButton.click();
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      await removeResume();
      this.progressTracker.updateMissedProgress("Resume/CV");
    } else this.taskQueue.add(async () => {
      await removeResume();
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  async doFillForm(forceRefresh = false) {
    await this.initializeFillForm();
    const formRules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(formRules);
    await this.handleResumeUpload();
    const answersResult = await this.fetchFormAnswers(formRules, forceRefresh);
    return typeof answersResult === "string" ? answersResult : (await this.fillRegularFields(formRules), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(formRules), this.finalizeFillForm());
  }
}
