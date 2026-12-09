import { executeSequentially, delay } from "../../fill/crawler/utils/executor";
import { ValueError } from "../../fill/shared/filler";
import { getRegularOperations } from "../../fill/methods/answer";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { sendHttpStatusMessage } from "../../fill/methods/track";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { HTTP_STATUS_CODES } from "../../utils/http-status";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { formatAnswer } from "./answer";
import { getTaleoResidenceCountry, prefillTaleoResidenceCountry } from "./country-prefill";
import { fillTaleoTextField, fillTaleoCheckboxField, fillTaleoSelectField, fillTaleoDropdownField, startTaleoSaveTimeResumeUpload, fillTaleoHardCodeSection, TALEO_HARDCODE_CONFIG, uploadTaleoFiles, clickSuggestInputSpan } from "./operations";
import { getTaleoTypeIndex, getCwsV2CoverLetterTextarea, extractRules, getFormSnapshot } from "./rules";
export class Taleo extends BaseFiller {
  declare countryPrefillFailed: any;
  declare disableUploadResume: any;
  declare lastEducationSnapshot: any;
  declare lastEmploymentSnapshot: any;
  declare lastRules: any;
  declare residenceCountry: any;
  declare typeIndex: any;
  async extractComboQuestionRules() {
    const rules = await this.extractFormRules(false);
    console.info("[Taleo][Conditional] rescanned-fields", {
      ruleCount: rules.length
    });
    return rules;
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: async (rule, value) => {
          const isFilled = await fillTaleoTextField(rule.$input, value);
          if (!isFilled) throw new ValueError(`Failed to fill ${rule.label}`);
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: async (rule, value) => {
          const isFilled = await fillTaleoTextField(rule.$input, value);
          if (!isFilled) throw new ValueError(`Failed to fill ${rule.label}`);
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: async (rule, value) => {
          const isFilled = await fillTaleoCheckboxField(rule, value);
          if (!isFilled) throw new ValueError(`Failed to fill ${rule.label}`);
        },
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: async (rule, value) => {
          const isFilled = await fillTaleoSelectField(rule.$input, value);
          if (!isFilled) throw new ValueError(`Failed to fill ${rule.label}`);
        },
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.DROPDOWN]: {
        handler: async (rule, value) => {
          const isFilled = await fillTaleoDropdownField(rule.$input, value, rule.label, this.answer?.country || this.answer?.regular?.Country);
          if (!isFilled) throw new ValueError(`Failed to fill ${rule.label}`);
        },
        options: {
          expectArray: true
        }
      }
    };
  }
  getSiteName() {
    return "taleo";
  }
  async runPreFillForm() {
    this.typeIndex = getTaleoTypeIndex();
    this.residenceCountry = null;
    this.countryPrefillFailed = false;
    if (!getTaleoResidenceCountry()) return;
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    const prefillResult = await prefillTaleoResidenceCountry(autofillInfo?.location?.country);
    if ((prefillResult.status === "ready" || prefillResult.status === "unchanged") && prefillResult.countryId && prefillResult.selectedValue) this.residenceCountry = {
      countryId: prefillResult.countryId,
      selectedValue: prefillResult.selectedValue
    };else if (prefillResult.status === "state-timeout" || prefillResult.status === "selection-failed") this.countryPrefillFailed = true;
  }
  async checkCoverLetter() {
    await waitForCondition(() => !!getCwsV2CoverLetterTextarea({
      requireVisible: false
    }), {
      timeout: 4000,
      interval: 100,
      observeTarget: document.body
    });
    postCoverLetterStatus(getCwsV2CoverLetterTextarea({
      requireVisible: false
    }) ? "optional" : "");
  }
  async extractFormRules(initializeSections = true) {
    const [rules] = await extractRules({
      typeIndex: this.typeIndex,
      initializeSections
    });
    this.lastRules = rules;
    return rules;
  }
  async doFillForm(fromAgent = false) {
    if (!this.disableUploadResume && this.resumeInfo && (await startTaleoSaveTimeResumeUpload(this.resumeInfo))) {
      this.progressTracker.clear();
      return this.progressTracker.generateFinalProgress();
    }
    await this.initializeFillForm();
    if (this.countryPrefillFailed) {
      sendHttpStatusMessage(HTTP_STATUS_CODES.CLIENT_REQUEST_TIMEOUT);
      return HTTP_STATUS_CODES.CLIENT_REQUEST_TIMEOUT;
    }
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    if (rules.length === 0) {
      console.info("[TaleoResumeUpload] resume-only-page", {
        disableUploadResume: this.disableUploadResume
      });
      await this.handleResumeUpload();
      return await this.finalizeFillForm();
    }
    const answerError = await this.fetchFormAnswers(rules, fromAgent);
    if (typeof answerError === "string") return answerError;
    await this.handleResumeUpload();
    await this.fillRegularFields(rules);
    await this.fillEducationAndEmployment(rules);
    await this.fillCoverLetterFields();
    const comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return typeof comboResult === "string" ? comboResult : (rules = comboResult, await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), await this.finalizeFillForm());
  }
  async fillRegularFields(rules) {
    const regularRules = rules.filter(rule => rule.type !== FIELD_TYPE.SECTION && rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT && rule.type !== FIELD_TYPE.COVER_LETTER);
    const rulesToFill = regularRules.filter(rule => {
      if (rule.type === FIELD_TYPE.SELECT) {
        const answerValue = this.answer?.regular?.[rule.label];
        const hasAnswer = (Array.isArray(answerValue) ? answerValue : [answerValue]).some(answerItem => answerItem != null && String(answerItem).trim() !== "");
        const selectInput = rule.$input;
        const currentSelect = document.getElementById(selectInput.id) as HTMLSelectElement;
        const selectedOption = currentSelect?.options?.[currentSelect.selectedIndex];
        if (!hasAnswer && selectInput.id !== this.residenceCountry?.countryId && currentSelect?.tagName === "SELECT" && !currentSelect.disabled && currentSelect.value && currentSelect.value !== "-1" && selectedOption?.value === currentSelect.value && selectedOption.textContent?.trim() && !/^(?:please\s+)?select\b|^choose\b/i.test(selectedOption.textContent.trim())) {
          this.progressTracker.updateFilledProgress(rule.label);
          return false;
        }
      }
      if (rule.type !== FIELD_TYPE.SELECT || !this.residenceCountry) return true;
      const countryInput = rule.$input;
      if (countryInput.id !== this.residenceCountry.countryId) return true;
      const currentCountrySelect = document.getElementById(countryInput.id) as HTMLSelectElement;
      if (currentCountrySelect?.value !== this.residenceCountry.selectedValue) throw new ValueError("Taleo residence country changed after extraction");
      this.progressTracker.updateFilledProgress(rule.label);
      return false;
    });
    const operations = getRegularOperations(rulesToFill, this.answer.regular, this.operationConfig);
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
  }
  async fillEducationAndEmployment(rules) {
    let hasEducation = false;
    let hasEmployment = false;
    for (const rule of rules) {
      if (rule.type === FIELD_TYPE.EDUCATION) hasEducation = true;
      if (rule.type === FIELD_TYPE.EMPLOYMENT) hasEmployment = true;
    }
    const educationOperations = hasEducation && (await fillTaleoHardCodeSection(TALEO_HARDCODE_CONFIG.education, this.answer?.education || [], this.typeIndex, this.progressTracker)) || [];
    const employmentOperations = hasEmployment && (await fillTaleoHardCodeSection(TALEO_HARDCODE_CONFIG.workExperience, this.answer?.workExperience || [], this.typeIndex, this.progressTracker)) || [];
    const hasEducationOperations = educationOperations.length > 0;
    const hasEmploymentOperations = employmentOperations.length > 0;
    if (hasEducationOperations || hasEmploymentOperations) await executeSequentially(...educationOperations, ...employmentOperations);
    if (hasEducationOperations) this.progressTracker.updateFilledProgress("Education");else if (hasEducation) this.progressTracker.updateMissedProgress("Education");
    if (hasEmploymentOperations) this.progressTracker.updateFilledProgress("Employment");else if (hasEmployment) this.progressTracker.updateMissedProgress("Employment");
  }
  async handleResumeUpload() {
    await uploadTaleoFiles({
      disableUploadResume: this.disableUploadResume,
      progressTracker: this.progressTracker,
      resumeInfo: this.resumeInfo
    });
  }
  async executeSiteSpecificSteps(rules) {
    await delay(1000);
    await clickSuggestInputSpan();
    await super.executeSiteSpecificSteps(rules);
  }
  async getAutofillSnapshot(_formRules) {
    const [extractedRules] = await extractRules({
      typeIndex: this.typeIndex
    });
    this.lastRules = extractedRules;
    const snapshot = await getFormSnapshot(extractedRules);
    const {
      education: educationSnapshot,
      employment: employmentSnapshot,
      ...regularSnapshot
    } = snapshot;
    this.lastEducationSnapshot = Array.isArray(educationSnapshot) ? educationSnapshot : [];
    this.lastEmploymentSnapshot = Array.isArray(employmentSnapshot) ? employmentSnapshot : [];
    return regularSnapshot;
  }
  async getSubmitSnapshot() {
    const [extractedRules] = await extractRules({
      typeIndex: this.typeIndex
    });
    this.lastRules = extractedRules;
    const snapshot = await getFormSnapshot(extractedRules);
    const {
      education: educationSnapshot,
      employment: employmentSnapshot,
      ...regularSnapshot
    } = snapshot;
    this.lastEducationSnapshot = Array.isArray(educationSnapshot) ? educationSnapshot : [];
    this.lastEmploymentSnapshot = Array.isArray(employmentSnapshot) ? employmentSnapshot : [];
    return regularSnapshot;
  }
  getAdditionalAutofillSnapshotData() {
    return {
      education: this.lastEducationSnapshot,
      employment: this.lastEmploymentSnapshot
    };
  }
  getAdditionalSubmitSnapshotData() {
    return {
      education: this.lastEducationSnapshot,
      employment: this.lastEmploymentSnapshot
    };
  }
  getSubmitButtonSelector() {
    return ".//button[@test-id='application-next-step'] | .//input[@value='Save and Continue'] | .//input[@value='Submit']";
  }
  submitApplication() {
    const submitButton = getFirstOrderedNode(this.getSubmitButtonSelector()) as HTMLButtonElement;
    submitButton?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasComboQuestions = true;
    this.comboQuestionMaxRounds = 3;
    this.comboQuestionQuietPeriodMs = 300;
    this.comboQuestionSettleMaxWaitMs = 2000;
    this.typeIndex = 0;
    this.residenceCountry = null;
    this.countryPrefillFailed = false;
    this.lastRules = [];
    this.lastEducationSnapshot = [];
    this.lastEmploymentSnapshot = [];
    this.formatAnswer = answer => formatAnswer(answer, this.typeIndex);
  }
}
