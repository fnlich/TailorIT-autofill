import { sendToBackground } from "../../platform/messaging";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { PHONE_COUNTRY_CODE_LABEL } from "../../core/phone-country-code/index";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { getEducationOperations, getEmploymentOperations } from "./answer";
import { resolveRipplingNationalPhoneValue } from "./phone-value";
import { isRipplingCountyOnlyLocationSource } from "./source-location-validation";
import { isRipplingCanonicalLocationRule, getRipplingLocationOriginalAnswer, extractRipplingGooglePlacesPredictionRequest, bootstrapRipplingGooglePlacesPredictionRequest, buildRipplingLocationOperation, getRipplingResolvedLocationValue } from "./location-operation";
import { fillResolvedLocationInput, fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, waitForRipplingCoverLetterSlot, preFillForm, removeResume, uploadResume, uploadCoverLetter, addEducationSection, addEmploymentSection, selectPhoneCountryCode } from "./operations";
import { extractRules, getFormSnapshot, getEduAndEmploymentSnapshot } from "./rules";
import { resolveRipplingSubmitButton, getRipplingSubmitButton } from "./submit-tracking";
function isRipplingPhoneNumberInput(label, input) {
  if (!input || !/phone|mobile/i.test(label)) return false;
  if (input.getAttribute("data-input") === "phone_number") return true;
  if (input instanceof HTMLInputElement) {
    const inputType = (input.type || "").toLowerCase();
    if (inputType === "tel") return true;
    const inputId = (input.id || "").toLowerCase();
    const inputName = (input.name || "").toLowerCase();
    const idAndName = `${inputId} ${inputName}`;
    if (/phone|mobile|cell/.test(idAndName) && !/country|dial|areacode|prefix|code\s*select/i.test(idAndName)) return true;
  }
  return false;
}
export class Rippling extends BaseFiller {
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: async (rule, values) => {
          const firstValue = values?.[0];
          if (isRipplingCanonicalLocationRule(rule)) {
            const originalAnswer = getRipplingLocationOriginalAnswer(this.answer, firstValue);
            if (!originalAnswer) throw Error("Rippling canonical Location answer is empty");
            if (isRipplingCountyOnlyLocationSource(originalAnswer)) throw Error("Location source names a county; a city is required");
            const predictionRequestUrl = extractRipplingGooglePlacesPredictionRequest(document, originalAnswer) || (await bootstrapRipplingGooglePlacesPredictionRequest(rule.$input, originalAnswer));
            if (!predictionRequestUrl) throw Error("Rippling Google Places prediction request is unavailable");
            const operation = buildRipplingLocationOperation({
              currentUrl: window.location.href,
              originalAnswer,
              predictionRequestUrl
            });
            const response = await sendToBackground({
              name: "resolveAutofillOperation",
              body: {
                operation,
                source: "rippling"
              }
            });
            const resolvedLocation = getRipplingResolvedLocationValue(response);
            if (!resolvedLocation) throw Error("Rippling canonical Location resolve returned empty");
            return fillResolvedLocationInput(rule, resolvedLocation);
          }
          if (firstValue) return isRipplingPhoneNumberInput(rule.label, rule.$input) ? fillInputTextField(rule.$input, resolveRipplingNationalPhoneValue(firstValue, this.answer)) : fillInputTextField(rule.$input, String(firstValue ?? ""));
        },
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
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => fillCheckboxField(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, values) => fillRadioGroupFiled(rule, values),
        options: {
          expectArray: true
        }
      }
    };
  }
  async checkCoverLetter() {
    postCoverLetterStatus((await waitForRipplingCoverLetterSlot()) ? "optional" : "");
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    const phoneCountryContext = {
      phoneCountryCode: autofillInfo?.phoneCountryCode,
      country: autofillInfo?.location?.country
    };
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answer = await this.requestFormAnswers(rules, fromAgent);
    return typeof answer === "string" ? answer : (answer && (this.answer = answer), await this.handleResumeUpload(), rules = await this.extractAndPrepareFormRules(), this.progressTracker.setFieldsRequiredStatus(rules), await this.selectRipplingPhoneCountry(phoneCountryContext), await this.fillRegularFields(rules), await this.fillEducationAndEmployment(rules), await this.runRipplingPostFillSteps(), await this.fillCoverLetterFields(), await this.bindSubmitButtonTracking(rules), await this.finalizeFillForm());
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "rippling";
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      await removeResume();
      this.progressTracker.updateMissedProgress("Resume/CV");
    } else this.taskQueue.add(async () => {
      await removeResume();
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    const coverLetterId = this.coverLetter?.coverLetterId;
    if (coverLetterId) {
      const coverLetterInfo = {
        coverLetterId,
        coverLetterName: this.coverLetter?.coverLetterName || "Cover Letter",
        markdown: this.coverLetter?.markdown,
        useLegacyDownload: this.coverLetter?.useLegacyDownload
      };
      this.taskQueue.add(async () => {
        await uploadCoverLetter(coverLetterInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      });
    }
    await this.taskQueue.run();
  }
  async fillEducationAndEmployment(rules) {
    if (Array.isArray(this.answer.education)) {
      this.taskQueue.add(async () => {
        await addEducationSection(this.answer.education.length);
      });
      await this.taskQueue.run();
      const educationRules = rules.filter(rule => rule.type === FIELD_TYPE.EDUCATION);
      for (const educationOperation of getEducationOperations(educationRules, this.answer.education, this.operationConfig, {
        onSectionResultChanged: this.progressTracker.updateSectionResult
      })) this.taskQueue.add(educationOperation);
      await this.taskQueue.run();
    }
    if (Array.isArray(this.answer.workExperience)) {
      this.taskQueue.add(async () => {
        await addEmploymentSection(this.answer.workExperience.length);
      });
      await this.taskQueue.run();
      const employmentRules = rules.filter(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
      for (const employmentOperation of getEmploymentOperations(employmentRules, this.answer.workExperience, this.operationConfig, {
        onSectionResultChanged: this.progressTracker.updateSectionResult
      })) this.taskQueue.add(employmentOperation);
      await this.taskQueue.run();
    }
  }
  async selectRipplingPhoneCountry(phoneCountryContext) {
    this.taskQueue.add(async () => {
      const isSelected = await selectPhoneCountryCode(this.answer.regular, phoneCountryContext);
      if (isSelected) this.progressTracker.updateFilledProgress(PHONE_COUNTRY_CODE_LABEL);else this.progressTracker.updateMissedProgress(PHONE_COUNTRY_CODE_LABEL);
    });
    await this.taskQueue.run();
    this.taskQueue.add(async () => {
      (document.activeElement as HTMLElement)?.blur?.();
      document.body.click();
      await new Promise(resolve => setTimeout(resolve, 100));
    });
    await this.taskQueue.run();
  }
  async fillRegularFields(rules) {
    return await super.fillRegularFields(rules.filter(rule => rule.label !== PHONE_COUNTRY_CODE_LABEL));
  }
  async runRipplingPostFillSteps() {
    this.taskQueue.add(async () => {
      await this.closeOpenDatepicker();
    });
    await this.taskQueue.run();
  }
  async closeOpenDatepicker() {
    const activeElement = document.activeElement as HTMLElement;
    activeElement?.blur?.();
    await new Promise(resolve => setTimeout(resolve, 200));
    const datepickerPopper = document.querySelector(".react-datepicker-popper, .react-datepicker__tab-loop");
    if (!datepickerPopper) {
      document.body.click();
      await new Promise(resolve => setTimeout(resolve, 100));
      return;
    }
    document.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      keyCode: 27,
      which: 27,
      bubbles: true,
      cancelable: true
    }));
    await new Promise(resolve => setTimeout(resolve, 100));
    if (document.querySelector(".react-datepicker-popper")) {
      document.body.dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true,
        view: window
      }));
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    if (document.querySelector(".react-datepicker-popper")) {
      document.querySelectorAll(".react-datepicker-ignore-onclickoutside").forEach(ignoredElement => {
        if (ignoredElement instanceof HTMLElement) ignoredElement.blur();
      });
      document.body.click();
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
  async getAutofillSnapshot() {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  getAdditionalAutofillSnapshotData() {
    return getEduAndEmploymentSnapshot();
  }
  getAdditionalSubmitSnapshotData() {
    return getEduAndEmploymentSnapshot();
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    return resolveRipplingSubmitButton(target);
  }
  submitApplication() {
    (getRipplingSubmitButton() as HTMLButtonElement)?.click();
  }
}
