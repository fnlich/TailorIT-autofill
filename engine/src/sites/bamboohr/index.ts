import { getRegularOperations, ensureArray } from "../../fill/methods/answer";
import { BaseFiller } from "../base-filler";
import { formatAnswer, getBamboohrCountryFillValue, getFormSnapshot } from "./answer";
import { fillInputField, fillCustomCheckboxField, fillCustomSelectField, injectStyle, removeStyle, preFillForm, fillVeteranField, uploadResume, getBamboohrCoverLetterStatus, uploadCoverLetter, blurPage, submitObserver } from "./operations";
import { waitForFormToSettle } from "../../fill/methods/form-settle";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { delay } from "../../utils/delay";
import { getRules, findAndRemoveRule } from "./rules";
export class Bamboohr extends BaseFiller {
  declare countryRule: any;
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => fillInputField(rule.$input, answer),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answers) => fillCustomCheckboxField(rule, answers),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, answers) => fillCustomSelectField(rule.$input, answers),
        options: {
          expectArray: true
        }
      }
    };
  }
  async doFillForm(forceRefresh = false) {
    await this.initializeFillForm();
    let rules = [];
    injectStyle();
    try {
      rules = await this.extractAndPrepareFormRules();
      const fetchResult = await this.fetchFormAnswers(rules, forceRefresh);
      if (typeof fetchResult === "string") return fetchResult;
    } finally {
      removeStyle();
    }
    await this.fillRegularFields(rules);
    await this.handleResumeUpload();
    await this.fillCoverLetterFields();
    await this.executeSiteSpecificSteps(rules);
    return await this.finalizeFillForm();
  }
  async runPreFillForm() {
    await useAutofillInfoStore.getState().fetchAutofillInfo();
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
    const applyButton = Array.from(document.querySelectorAll("button")).find(button => button.textContent?.trim() === "Apply for This Job");
    if (applyButton) applyButton.click();
    await this.waitForApplicationForm();
    if (useAutofillInfoStore.getState().country) await this.fillCountryField({
      allowFallback: false,
      refreshRule: true,
      useAnswer: false
    });
  }
  async extractFormRules() {
    const allRules = await getRules();
    findAndRemoveRule(allRules, "Resume");
    this.progressTracker.setFieldsRequiredStatus(allRules);
    const fillableRules = allRules.filter(rule => rule.type !== FIELD_TYPE.BAMBOOHR_SPECIAL);
    this.countryRule = findAndRemoveRule(fillableRules, "Country");
    return fillableRules;
  }
  getSiteName() {
    return "bamboohr";
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  async getCountryRule(shouldRefresh, allowFallback = true) {
    if (!(!shouldRefresh && this.countryRule?.$input?.isConnected)) {
      this.countryRule = this.getLiveCountryRule();
      if (!this.countryRule && allowFallback) this.countryRule = findAndRemoveRule(await getRules(), "Country");
    }
    return this.countryRule;
  }
  async waitForApplicationForm() {
    for (let attempt = 0; attempt < 20; attempt++) {
      const applicationForm = document.querySelector("#careerApplicationForm") || document.querySelector("form#job-application-form");
      if (applicationForm) {
        await waitForFormToSettle(applicationForm);
        return;
      }
      await delay(250);
    }
  }
  getLiveCountryRule() {
    const formRows = Array.from(document.querySelectorAll(`#careerApplicationForm div.fab-FormRow,
        form#job-application-form .MuiFormControl-root`));
    for (const formRow of formRows) {
      const labelElement = formRow.querySelector("label");
      const labelText = labelElement?.textContent?.replaceAll("*", "").trim();
      if (labelText !== "Country") continue;
      const selectToggle = formRow.querySelector(".fab-Select .fab-SelectToggle");
      if (!selectToggle) break;
      return {
        type: FIELD_TYPE.SELECT,
        label: "Country",
        required: labelElement.classList.contains("fab-Label--required") || !!labelElement.querySelector(".MuiFormLabel-asterisk"),
        options: [],
        $input: selectToggle,
        $label: labelElement
      };
    }
    return null;
  }
  isCountrySelected(countryRule, targetCountry) {
    const selectedCountry = countryRule.$input.querySelector(".fab-SelectToggle__content")?.textContent?.trim();
    return selectedCountry === targetCountry;
  }
  async fillCountryField(options: Record<string, any> = {}) {
    const countryRule = await this.getCountryRule(!!options.refreshRule, options.allowFallback !== false);
    if (countryRule) {
      this.taskQueue.add(async () => {
        try {
          const targetCountry = getBamboohrCountryFillValue(options.useAnswer === false ? null : this.answer, useAutofillInfoStore.getState().country);
          const currentCountry = countryRule.$input.querySelector(".fab-SelectToggle__content")?.textContent?.trim();
          console.debug("[BambooHR][Country] prefill-start", {
            currentCountry,
            targetCountry
          });
          if (this.isCountrySelected(countryRule, targetCountry)) {
            console.debug("[BambooHR][Country] prefill-skip-already-selected");
            if (options.updateProgress !== false) this.progressTracker.updateFilledProgress("Country");
            return;
          }
          const isFilled = await fillCustomSelectField(countryRule.$input, [targetCountry]);
          const selectedCountry = countryRule.$input.querySelector(".fab-SelectToggle__content")?.textContent?.trim();
          console.debug("[BambooHR][Country] prefill-result", {
            committed: selectedCountry === targetCountry,
            selectedCountry,
            targetCountry
          });
          if (options.updateProgress !== false) if (isFilled) this.progressTracker.updateFilledProgress("Country");else this.progressTracker.updateMissedProgress("Country");
        } catch (error) {
          console.error("An unexpected error occurred:", error);
          if (options.updateProgress !== false) this.progressTracker.updateMissedProgress("Country");
        }
      });
      await this.taskQueue.run();
    }
  }
  async fillRegularFields(rules) {
    const veteranRule = findAndRemoveRule(rules, "Veteran Status");
    const operations = [...getRegularOperations(rules, this.answer.regular, this.operationConfig)];
    for (const operation of (veteranRule && operations.push(async () => {
      const veteranAnswers = ensureArray(this.answer.regular["Veteran Status"]);
      const isFilled = await fillVeteranField(veteranRule, veteranAnswers);
      if (isFilled) this.progressTracker.updateFilledProgress("Veteran Status");else this.progressTracker.updateMissedProgress("Veteran Status");
    }), operations)) this.taskQueue.add(operation);
    await this.taskQueue.run();
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume/CV");else this.taskQueue.add(async () => {
      const isUploaded = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      if (!isUploaded) this.progressTracker.updateMissedProgress("Resume/CV");
    });
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getBamboohrCoverLetterStatus());
  }
  async executeSiteSpecificSteps(rules) {
    const coverLetterStatus = getBamboohrCoverLetterStatus();
    if (coverLetterStatus) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: false,
        type: "file"
      });
      if (this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName) this.taskQueue.add(async () => {
        const isUploaded = await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!isUploaded) this.progressTracker.updateMissedProgress("Cover Letter");
      });
    }
    this.taskQueue.add(() => {
      blurPage();
    });
    await this.taskQueue.run();
    await this.bindSubmitButtonTracking(rules);
  }
  getSubmitButtonSelector() {
    return './/*[child::span[contains(text(), "Submit Application")]]';
  }
  async getAutofillSnapshot(_formRules) {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  submitApplication() {
    const submitButton = getFirstOrderedNodeSafe('.//button[child::span[text()="Submit Application"]]') as HTMLButtonElement;
    submitObserver(submitButton);
    if (submitButton) submitButton.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.countryRule = null;
  }
}
