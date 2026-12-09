import { getRecruiterflowSubmitButton } from "./navigation";
import { getEmploymentOperations, getEducationOperations, getRegularOperations } from "../../fill/methods/answer";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { filterRulesByLabel } from "../../fill/methods/rules";
import { bindSubmitButton } from "../../fill/methods/track";
import { formatAnswer } from "./answer";
import { fillInputTextField, fillCheckboxField, fillSelectField, fillCustomSelect, fillDatePicker, getRecruiterflowCoverLetterStatus, waitPageClean, expandAllSections, uploadResume, uploadCoverLetter, blurPage, expandForm, fillPhoneNumber, fillReactSelect } from "./operations";
import { normalizePhoneCountryCodeSource } from "./phone-country-code";
import { getRules, getFormSnapshot, getAdditionalFormSnapshotData, getEduRules, getExpRules, getSubmitButtonText } from "./rules";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { setSectionResultFocusRules } from "../../core/dom";
import { resolveDualControlPhoneValue } from "../../core/phone-country-code/index";
import { delay } from "../../utils/delay";
import { normalizeFieldLabel } from "../../utils/field-label";
import { GET_REGULAR_PHONE_COUNTRY_CODE_COUNTRY_CODE_KEYS } from "../../constants/sites/recruiterflow";
export class Recruiterflow extends BaseFiller {
  declare disableUploadResume: any;
  constructor() {
    super();
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: async (rule, value) => await fillInputTextField(rule.$input, value),
      [FIELD_TYPE.CHECKBOX]: {
        handler: async (rule, values) => await fillCheckboxField(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: async (rule, values) => rule.$input.tagName.toLowerCase() === "select" ? await fillSelectField(rule.$input, values) : await fillCustomSelect(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.MULTI_SELECT]: {
        handler: async (rule, values) => await fillCustomSelect(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: async (rule, value) => await fillDatePicker(rule.$input, value),
        options: {
          expectArray: false
        }
      }
    };
  }
  getSiteName() {
    return "recruiterflow";
  }
  async extractFormRules() {
    return await getRules();
  }
  async getAutofillSnapshot(_rules) {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  getAdditionalAutofillSnapshotData(_rules) {
    return getAdditionalFormSnapshotData();
  }
  getAdditionalSubmitSnapshotData() {
    return getAdditionalFormSnapshotData();
  }
  getSubmitButtonSelector() {
    return './/button[@id="submit-application-button"] | .//button[contains(@class, "submit-application-button")]';
  }
  submitApplication() {
    const submitButton = getRecruiterflowSubmitButton() as HTMLButtonElement;
    if (submitButton) submitButton.click();
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getRecruiterflowCoverLetterStatus());
  }
  async runPreFillForm() {
    this.taskQueue.add(waitPageClean);
    await this.taskQueue.run();
    this.taskQueue.add(expandAllSections);
    await this.taskQueue.run();
  }
  async handleResumeUpload() {
    if (!this.disableUploadResume && this.resumeInfo) {
      this.taskQueue.add(async () => {
        await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      });
      await this.taskQueue.run();
      await delay(2000);
    } else this.progressTracker.updateMissedProgress("Resume/CV");
  }
  async handleCoverLetterUpload() {
    const coverLetterStatus = getRecruiterflowCoverLetterStatus();
    if (!coverLetterStatus) return;
    this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: coverLetterStatus === "required",
      type: "file"
    });
    if (!this.coverLetter?.coverLetterId || !this.coverLetter.coverLetterName) {
      this.progressTracker.updateMissedProgress("Cover Letter");
      return;
    }
    const isUploaded = await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    if (!isUploaded) this.progressTracker.updateMissedProgress("Cover Letter");
  }
  async getEducationAndEmploymentRules() {
    const eduRules = await getEduRules();
    const expRules = await getExpRules();
    return [...expRules, ...eduRules];
  }
  async fillEducationAndEmployment(_rules) {}
  async executeSiteSpecificSteps(rules) {
    const eduRules = await getEduRules();
    const expRules = await getExpRules();
    setSectionResultFocusRules("education", eduRules);
    setSectionResultFocusRules("employment", expRules);
    console.info("[Recruiterflow][Experience] fill-plan", {
      domRowCount: expRules.length,
      answerRecordCount: this.answer.workExperience?.length ?? 0,
      recordFieldCounts: (this.answer.workExperience || []).map(record => Object.keys(record || {}).length)
    });
    const employmentOperations = getEmploymentOperations(expRules, this.answer.workExperience, this.operationConfig, undefined, {
      onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
      onSkipped: () => this.progressTracker.updateMissedProgress("Employment"),
      onSectionResultChanged: this.progressTracker.updateSectionResult
    });
    const educationOperations = getEducationOperations(eduRules, this.answer.education, this.operationConfig, undefined, {
      onCompleted: () => this.progressTracker.updateFilledProgress("Education"),
      onSkipped: () => this.progressTracker.updateMissedProgress("Education"),
      onSectionResultChanged: this.progressTracker.updateSectionResult
    });
    const regularRules = rules.filter(rule => !["phone", "phone number", "phone country code"].includes(normalizeFieldLabel(rule.label)));
    const regularOperations = getRegularOperations(regularRules, this.answer.regular, this.operationConfig);
    const operations = [...regularOperations, ...employmentOperations, ...educationOperations];
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    await this.handleCountrySelection(rules);
    await this.handlePhoneNumber(rules);
    this.taskQueue.add(async () => {
      await blurPage();
    });
    await this.taskQueue.run();
  }
  async doFillForm(isRefill = false) {
    await this.initializeFillForm();
    const formRules = await this.extractAndPrepareFormRules();
    const eduAndExpRules = await this.getEducationAndEmploymentRules();
    const allRules = [...formRules, ...eduAndExpRules];
    this.progressTracker.setFieldsRequiredStatus(allRules);
    this.taskQueue.add(blurPage);
    await this.taskQueue.run();
    const rulesToAnswer = filterRulesByLabel(allRules, ["Upload Resume", "Cover Letter", "Country Phone Code", "Date"]);
    const answerResult = await this.fetchFormAnswers(rulesToAnswer, isRefill);
    if (typeof answerResult === "string") return answerResult;
    this.taskQueue.add(async () => {
      await expandForm(this.answer);
    });
    await this.taskQueue.run();
    await delay(500);
    await this.handleResumeUpload();
    await this.handleCoverLetterUpload();
    await this.executeSiteSpecificSteps(formRules);
    await this.fillCoverLetterFields();
    await this.bindSubmitButtonTracking(formRules);
    const submitButtonText = getSubmitButtonText();
    bindSubmitButton(submitButtonText, this.progressTracker.fieldStatus, this.timeTrace);
    return await this.finalizeFillForm();
  }
  async handlePhoneNumber(rules = []) {
    const hasPhoneField = rules.some(rule => ["phone", "phone number"].includes(normalizeFieldLabel(rule.label)));
    const hasPhoneCountryCodeField = rules.some(rule => normalizeFieldLabel(rule.label) === "phone country code");
    try {
      const phoneNumber = this.answer.regular?.Phone || this.answer.regular?.phone || this.answer.regular?.["Phone Number"];
      if (!phoneNumber) {
        if (hasPhoneField) this.progressTracker.updateMissedProgress("Phone");
        if (hasPhoneCountryCodeField) this.progressTracker.updateMissedProgress("Phone Country Code");
        return;
      }
      const regularPhoneCountryCode = this.getRegularPhoneCountryCode();
      const phoneCountrySource = this.getPhoneCountrySource();
      const phoneResult = await fillPhoneNumber(resolveDualControlPhoneValue(phoneNumber, phoneCountrySource) || String(phoneNumber), phoneCountrySource);
      if (phoneResult.phoneFilled) this.progressTracker.updateFilledProgress("Phone");else this.progressTracker.updateMissedProgress("Phone");
      if (hasPhoneCountryCodeField || regularPhoneCountryCode) if (phoneResult.phoneCountryFilled) this.progressTracker.updateFilledProgress("Phone Country Code");else this.progressTracker.updateMissedProgress("Phone Country Code");
    } catch (error) {
      if (hasPhoneField) this.progressTracker.updateMissedProgress("Phone");
      if (hasPhoneCountryCodeField) this.progressTracker.updateMissedProgress("Phone Country Code");
    }
  }
  async handleCountrySelection(rules) {
    try {
      const profileCountry = this.getProfileCountry();
      const countryRule = this.getCountryRule(rules);
      if (!countryRule) return;
      const isFilled = await fillReactSelect(profileCountry, countryRule);
      if (!isFilled) {
        this.progressTracker.updateMissedProgress("Country");
        return;
      }
      this.progressTracker.updateFilledProgress("Country");
    } catch (error) {
      this.progressTracker.updateMissedProgress("Country");
    }
  }
  getProfileCountry() {
    return this.answer.profile_data?.country || this.answer.profileData?.country || this.answer.country || this.answer.regular?.Country || this.answer.regular?.country || "United States";
  }
  getPhoneCountrySource() {
    return this.getRegularPhoneCountryCode() || this.getProfilePhoneCountryCode() || this.getProfileCountry();
  }
  getProfilePhoneCountryCode() {
    return normalizePhoneCountryCodeSource(this.answer.profileData?.phoneCountryCode ?? this.answer.profileData?.phone_country_code ?? this.answer.profile_data?.phoneCountryCode ?? this.answer.profile_data?.phone_country_code) || "";
  }
  getRegularPhoneCountryCode() {
    const regularAnswers = this.answer.regular || {};
    for (const countryCodeKey of GET_REGULAR_PHONE_COUNTRY_CODE_COUNTRY_CODE_KEYS) {
      const countryCode = normalizePhoneCountryCodeSource(regularAnswers[countryCodeKey]);
      if (countryCode) return countryCode;
    }
    return "";
  }
  getCountryRule(rules) {
    return rules.find(rule => normalizeFieldLabel(rule.label) === "country");
  }
}
