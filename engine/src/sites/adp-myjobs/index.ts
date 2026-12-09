import { getRegularOperations, sectionProgressCallbacks, getEducationOperations, getEmploymentOperations } from "../../fill/methods/answer";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { LOCAL_PHONE_DESCRIPTION, resolveNationalPhoneValue, PHONE_COUNTRY_CODE_LABEL } from "../../core/phone-country-code/index";
import { getFirstOrderedNode } from "../../core/xpath";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { tryFillAdpSignIn } from "../adp-shared/signin-flow";
import { shouldRunAdpMyJobsComboQuestionAutofill } from "./combo-questions";
import { getAdpMyJobsCurrentLocationSelectValue, getAdpMyJobsAutofillLocation } from "./location";
import { fillAdpMyJobsPhoneNumber, fillInputTextField, fillDateField, fillAdpMyJobsPhoneCountryCode, fillSelectField, fillCheckboxField, fillRadioGroupFiled, preFillForm, hasAdpMyJobsResumeUploadUI, removeResume, uploadResume, ensureEmploymentEmployerCount, fillAutofillInfoContactLocationSelects, ensureEducationSectionCount } from "./operations";
import { getAvailableSdfRadios, areAllSdfRadiosDisabled } from "./radio-options";
import { prepareAdpMyJobsEducationRecord } from "./education";
import { shouldFillAdpMyJobsPhoneRule, extractRules, getFormSnapshot, extractEducationRulesForFillFromPage, extractEmploymentRulesForFillFromPage } from "./rules";
import { MAX_COMBO_QUESTION_ROUNDS } from "../../constants/sites/adp-myjobs";
import { SUBMIT_BUTTON_X_PATH } from "../../constants/sites/shared";
export function isAdpMyJobsTrackingButton(element: any) {
  if (!(element instanceof HTMLElement)) return false;
  const isDisabled = (element as any).disabled || element.getAttribute("disabled") !== null || element.getAttribute("aria-disabled") === "true";
  if (isDisabled) return false;
  const buttonText = (element.textContent || element.getAttribute("value") || element.getAttribute("aria-label") || element.getAttribute("title") || "").replace(/\s+/g, " ").trim().toLowerCase();
  return !!buttonText && (buttonText === "continue" || buttonText === "next" || buttonText === "submit" || buttonText === "apply" || buttonText.includes("continue") || buttonText.includes("submit application"));
}
function isLocationSelectRule(rule) {
  if (rule.type !== FIELD_TYPE.SELECT) return false;
  const fieldName = rule.$input?.closest?.("adp-form-group[data-name]")?.getAttribute?.("data-name")?.toLowerCase?.() || "";
  return fieldName === "country" || fieldName === "state";
}
export class AdpMyJobs extends BaseFiller {
  declare currentRunEducationCount: any;
  declare currentRunLocation: any;
  declare disableUploadResume: any;
  declare primaryPhoneCountryCodeCommitted: any;
  declare radioOwners: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answerValue) => {
        if (!shouldFillAdpMyJobsPhoneRule(rule, this.primaryPhoneCountryCodeCommitted)) {
          console.debug("[ADP MyJobs][PhoneCountryCode] skipped phone write", {
            countryCodeCommitted: false
          });
          return false;
        }
        const resolvedValue = getAdpMyJobsCurrentLocationSelectValue(rule, answerValue, this.currentRunLocation);
        const firstValue = resolvedValue?.[0];
        if (!firstValue) {
          if (rule.description === LOCAL_PHONE_DESCRIPTION) console.debug("[ADP MyJobs][PhoneCountryCode] missing phone answer");
          return false;
        }
        const textValue = rule.description === LOCAL_PHONE_DESCRIPTION ? resolveNationalPhoneValue(firstValue, this.answer) : String(firstValue ?? "");
        return rule.description === LOCAL_PHONE_DESCRIPTION ? fillAdpMyJobsPhoneNumber(rule.$input, textValue) : fillInputTextField(rule.$input, textValue);
      },
      [FIELD_TYPE.DATE]: (rule, answerValue) => {
        if (answerValue && answerValue.length !== 0) return fillDateField(rule.$input, answerValue);
      },
      [FIELD_TYPE.SELECT]: async (rule, answerValue) => {
        if (rule.label === PHONE_COUNTRY_CODE_LABEL) {
          const isCountryCodeCommitted = await fillAdpMyJobsPhoneCountryCode(rule, answerValue);
          this.primaryPhoneCountryCodeCommitted = isCountryCodeCommitted;
          return isCountryCodeCommitted;
        }
        const selectValue = getAdpMyJobsCurrentLocationSelectValue(rule, answerValue, this.currentRunLocation);
        if (selectValue !== undefined) return fillSelectField(rule, selectValue);
      },
      [FIELD_TYPE.CHECKBOX]: (rule, answerValue) => fillCheckboxField(rule, answerValue),
      [FIELD_TYPE.RADIOGROUP]: (rule, answerValue) => rule.$radioParent?.isConnected !== false && fillRadioGroupFiled(rule, answerValue)
    };
  }
  async runPreFillForm() {
    this.currentRunLocation = {
      country: "",
      state: ""
    };
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    this.currentRunLocation = getAdpMyJobsAutofillLocation(autofillInfo);
    this.currentRunEducationCount = Array.isArray(autofillInfo?.education) ? autofillInfo.education.length : null;
    this.taskQueue.add(() => preFillForm(this.currentRunEducationCount ?? 0));
    await this.taskQueue.run();
  }
  async extractFormRules() {
    const rules = await extractRules();
    this.rememberRadioOwners(rules);
    return rules;
  }
  rememberRadioOwners(rules) {
    for (const rule of rules) {
      const childRules = rule.children;
      if (Array.isArray(childRules)) this.rememberRadioOwners(childRules);
      if (rule.type !== FIELD_TYPE.RADIOGROUP) continue;
      const radioParent = rule.$radioParent;
      const formGroup = radioParent?.closest?.("adp-form-group[data-name]");
      const fieldName = formGroup?.getAttribute("data-name");
      if (!radioParent || !formGroup || !fieldName) continue;
      const scope = formGroup.closest("sdf-expandable-box") || formGroup.ownerDocument;
      this.radioOwners.set(radioParent, {
        owner: formGroup,
        name: fieldName,
        scope
      });
    }
  }
  isDisabledRadioRule(rule) {
    if (rule.type !== FIELD_TYPE.RADIOGROUP) return false;
    const radioRule = rule;
    let radioParent = radioRule.$radioParent;
    if (radioParent?.isConnected === false) {
      const ownerInfo = this.radioOwners.get(radioParent);
      if (!ownerInfo) return false;
      let owner = ownerInfo.owner;
      if (!owner.isConnected || owner.getAttribute("data-name") !== ownerInfo.name) {
        if (!ownerInfo.scope.isConnected) return false;
        const matchingFormGroups = Array.from(ownerInfo.scope.querySelectorAll("adp-form-group[data-name]")).filter(formGroup => formGroup.getAttribute("data-name") === ownerInfo.name);
        if (matchingFormGroups.length !== 1) return false;
        owner = matchingFormGroups[0];
      }
      const radioGroups = owner.querySelectorAll("sdf-radio-group");
      if (radioGroups.length !== 1) return false;
      radioParent = radioGroups[0];
      const currentRadioButtons = Array.from(radioParent.querySelectorAll("sdf-radio-button"));
      if (currentRadioButtons.length === 0) return false;
      radioRule.$radioParent = radioParent;
      radioRule.$radios = getAvailableSdfRadios(radioParent);
      if (radioRule.$radios.length > 0) radioRule.$input = radioRule.$radios[0];
      this.radioOwners.set(radioParent, {
        ...ownerInfo,
        owner
      });
    }
    const radioButtons = Array.from(radioParent?.querySelectorAll?.("sdf-radio-button") ?? radioRule.$radios ?? []);
    return areAllSdfRadiosDisabled(radioButtons);
  }
  reconcileDisabledRadioRule(rule) {
    return !!this.isDisabledRadioRule(rule) && (this.progressTracker.replaceFieldRequiredStatus({
      ...rule,
      required: false
    }), true);
  }
  async fillRegularFields(rules) {
    this.primaryPhoneCountryCodeCommitted = false;
    const regularRules = rules.filter(rule => !isLocationSelectRule(rule));
    const operations = [...getRegularOperations(regularRules, this.answer.regular, {
      ...this.operationConfig,
      [FIELD_TYPE.RADIOGROUP]: (rule, answerValue, options) => !this.reconcileDisabledRadioRule(rule) && this.operationConfig[FIELD_TYPE.RADIOGROUP]?.(rule, answerValue, options)
    })];
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
  }
  getSiteName() {
    return "adp-myjobs";
  }
  async handleResumeUpload() {
    if (hasAdpMyJobsResumeUploadUI()) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: true
      });
      this.progressTracker.updateMissedProgress("Resume/CV");
      if (this.disableUploadResume) {
        await removeResume();
        this.progressTracker.updateMissedProgress("Resume/CV");
      } else this.taskQueue.add(async () => {
        await removeResume();
        const isUploaded = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!isUploaded) {
          this.progressTracker.updateFieldRequiredStatus({
            label: "Resume/CV",
            required: true
          });
          this.progressTracker.updateMissedProgress("Resume/CV");
        }
      });
      await this.taskQueue.run();
    }
  }
  getSubmitButtonSelector() {
    return './/button[@type="submit" or contains(@class, "submit") or contains(text(), "Submit")]';
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    const button = target.closest("button, sdf-button, [role='button']");
    return button && isAdpMyJobsTrackingButton(button) ? button : null;
  }
  async getAutofillSnapshot(_formRules) {
    return await getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot();
  }
  async doFillForm(isRefill = false) {
    if (await tryFillAdpSignIn(this.progressTracker, () => this.taskQueue.clear())) return this.finalizeFillForm();
    await this.initializeFillForm();
    if (this.currentRunEducationCount === 0 && document.querySelector('.page-content-container[aria-label="Education History"]')) {
      await this.executeSiteSpecificSteps([]);
      return this.finalizeFillForm();
    }
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    if (rules.length === 0 && hasAdpMyJobsResumeUploadUI()) {
      console.info("[ADP MyJobs][ResumeUpload] resume-only-page", {
        rulesCount: rules.length,
        disableUploadResume: this.disableUploadResume
      });
      await this.handleResumeUpload();
      return this.finalizeFillForm();
    }
    const referencesContainer = document.querySelector('.page-content-container[aria-label="Professional References"]');
    if (rules.length === 0 && referencesContainer && !referencesContainer.querySelector("sdf-input, sdf-textarea, sdf-select-simple, sdf-radio-group, sdf-checkbox, input:not([type='hidden']), textarea, select")) {
      await this.executeSiteSpecificSteps(rules);
      return this.finalizeFillForm();
    }
    if (rules.length === 0 && document.querySelector('.page-content-container[aria-label="Education History"]')) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Education",
        required: false
      });
      this.progressTracker.updateMissedProgress("Education");
      await this.executeSiteSpecificSteps(rules);
      return this.finalizeFillForm();
    }
    const answerResult = await this.fetchFormAnswers(rules, isRefill);
    if (typeof answerResult === "string") return answerResult;
    const hasEmploymentHistory = !!document.querySelector('.page-content-container[aria-label="Employment History"]');
    if (hasEmploymentHistory) {
      const workExperienceCount = this.answer?.workExperience?.length || 0;
      if (workExperienceCount > 0) await ensureEmploymentEmployerCount(workExperienceCount);
    }
    await this.handleResumeUpload();
    await this.fillRegularFields(rules);
    const locationFillResult = await fillAutofillInfoContactLocationSelects(this.currentRunLocation);
    if (locationFillResult.country) this.progressTracker.updateFilledProgress("Country");
    if (locationFillResult.state) {
      this.progressTracker.updateFilledProgress("State");
      this.progressTracker.updateFilledProgress("Province");
    }
    if (shouldRunAdpMyJobsComboQuestionAutofill()) for (let round = 0; round < MAX_COMBO_QUESTION_ROUNDS; round++) {
      const updatedRules = await this.runComboQuestionAutofillIfNeeded(rules, isRefill);
      if (typeof updatedRules === "string") return updatedRules;
      if (updatedRules.length === rules.length) break;
      rules = updatedRules;
    }
    const hasEducationHistory = !!document.querySelector('.page-content-container[aria-label="Education History"]');
    if (hasEducationHistory) {
      const educationList = this.answer?.education || [];
      await ensureEducationSectionCount(educationList.length);
      const educationRules = await extractEducationRulesForFillFromPage(educationList.length);
      this.rememberRadioOwners(educationRules);
      const educationProgressCallbacks = sectionProgressCallbacks("Education", this.progressTracker);
      if (!(educationList.length && educationRules.length === educationList.length)) educationProgressCallbacks.onCompleted = () => this.progressTracker.updateMissedProgress("Education");
      const educationOperations = getEducationOperations(educationRules, educationList, this.operationConfig, prepareAdpMyJobsEducationRecord, educationProgressCallbacks, {
        shouldSkipField: rule => this.isDisabledRadioRule(rule)
      });
      for (const educationOperation of educationOperations) this.taskQueue.add(educationOperation);
      await this.taskQueue.run();
    } else if (hasEmploymentHistory && (this.answer?.workExperience?.length || 0) > 0) {
      const employmentRules = await extractEmploymentRulesForFillFromPage();
      this.rememberRadioOwners(employmentRules);
      const employmentOperations = getEmploymentOperations(employmentRules, this.answer.workExperience, this.operationConfig, undefined, sectionProgressCallbacks("Employment", this.progressTracker), {
        shouldSkipField: rule => this.isDisabledRadioRule(rule)
      });
      for (const employmentOperation of employmentOperations) this.taskQueue.add(employmentOperation);
      await this.taskQueue.run();
    } else await this.fillEducationAndEmployment(rules);
    await this.fillCoverLetterFields();
    await this.executeSiteSpecificSteps(rules);
    return this.finalizeFillForm();
  }
  submitApplication() {
    const submitButton = getFirstOrderedNode(SUBMIT_BUTTON_X_PATH) as HTMLButtonElement;
    if (submitButton) submitButton?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasComboQuestions = true;
    this.comboQuestionSettleDelayMs = 800;
    this.currentRunLocation = {
      country: "",
      state: ""
    };
    this.primaryPhoneCountryCodeCommitted = false;
    this.currentRunEducationCount = null;
    this.radioOwners = new WeakMap();
  }
}
