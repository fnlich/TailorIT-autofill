import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { resolvePhoneCountryCodeAnswer } from "../../core/phone-country-code/index";
import { getFirstOrderedNode } from "../../core/xpath";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { fillInputTextField, fillSelectField, fillRadioCheckField, isMainAmazonCountrySelect, uploadResume, clickAmazonBlankAreaToCloseDropdowns, prefillAmazonCountry } from "./operations";
import { extractRules, getFormSnapshot } from "./rules";
import { AMAZON_ACTIVE_FORM_SELECTOR, AMAZON_NAV_BUTTON_SELECTOR } from "../../constants/driver";
import { SUBMIT_BUTTON_SELECTORS } from "../../constants/sites/amazon";
function isSubmitButton(element) {
  const button = element.closest?.("button, a");
  return !!button && SUBMIT_BUTTON_SELECTORS.some(selector => button.matches(selector));
}
function isButtonClickable(element) {
  if (element.disabled || element.getAttribute("disabled") != null || element.getAttribute("aria-disabled") === "true" || element.getAttribute("aria-hidden") === "true" || element.hidden) return false;
  const style = element.ownerDocument?.defaultView?.getComputedStyle?.(element);
  if (style?.display === "none" || style?.visibility === "hidden") return false;
  const rect = element.getBoundingClientRect?.();
  return !!(rect && rect.width > 0 && rect.height > 0);
}
function findSubmitButton() {
  const candidates = new Set();
  const activeForms = Array.from(document.querySelectorAll(AMAZON_ACTIVE_FORM_SELECTOR));
  for (const form of activeForms) for (const formButton of Array.from(form.querySelectorAll(AMAZON_NAV_BUTTON_SELECTOR))) candidates.add(formButton);
  if (candidates.size === 0) for (const pageButton of Array.from(document.querySelectorAll(AMAZON_NAV_BUTTON_SELECTOR))) candidates.add(pageButton);
  const candidateList = Array.from(candidates);
  const clickableButtons = candidateList.filter(candidate => !candidate.closest("#tailorit-helper-id") && isButtonClickable(candidate));
  const isSubmitLike = button => {
    const buttonText = (button.innerText || button.textContent || "").trim().toLowerCase();
    return button.getAttribute("id") === "save-and-continue-form-button" || buttonText === "continue" || buttonText.includes("continue") || buttonText === "submit" || buttonText.includes("submit") || buttonText === "apply" || buttonText.includes("apply");
  };
  return clickableButtons.find(clickableButton => clickableButton.closest("div.form-group.submit-button") && isSubmitLike(clickableButton)) || clickableButtons.find(isSubmitLike) || clickableButtons[0] || null;
}
export class Amazon extends BaseFiller {
  declare currentRunCountryCommitted: any;
  canFillRegularAnswersIncrementally() {
    return false;
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answers) => {
        const answer = answers?.[0];
        if (answer) return fillInputTextField(rule, answer, resolvePhoneCountryCodeAnswer(this.answer));
      },
      [FIELD_TYPE.SELECT]: (rule, answers) => fillSelectField(rule, answers),
      [FIELD_TYPE.CHECKBOX]: (rule, answers) => fillRadioCheckField(rule, answers),
      [FIELD_TYPE.RADIOGROUP]: (rule, answers) => fillRadioCheckField(rule, answers)
    };
  }
  async doFillForm(fromAgent = false) {
    try {
      await this.initializeFillForm();
      let [rules] = await this.extractFormRulesWithSubmitButton();
      rules = this.prepareCoverLetterRules(rules);
      this.progressTracker.setFieldsRequiredStatus(rules);
      const countryRules = (rules as any).filter(rule => isMainAmazonCountrySelect(rule.$input));
      const fillableRules = (rules as any).filter(candidateRule => !isMainAmazonCountrySelect(candidateRule.$input));
      for (const countryRule of countryRules) if (this.currentRunCountryCommitted) this.progressTracker.updateFilledProgress(countryRule.label);else this.progressTracker.updateMissedProgress(countryRule.label);
      const hasResumeUpload = (rules as any).some(formRule => formRule._resumeUploadMarker);
      if (hasResumeUpload) {
        const isResumeUploaded = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        const rulesWithoutResume = (rules as any).filter(remainingRule => !remainingRule._resumeUploadMarker);
        this.progressTracker.setFieldsRequiredStatus(rulesWithoutResume);
        if (!isResumeUploaded) {
          this.progressTracker.updateFieldRequiredStatus({
            label: "Resume/CV",
            required: false
          });
          this.progressTracker.updateMissedProgress("Resume/CV");
        }
      }
      const answerResult = await this.fetchFormAnswers(fillableRules, fromAgent);
      if (typeof answerResult === "string") return answerResult;
      this.formatUserInfo();
      await this.fillRegularFields(fillableRules);
      const comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
      if (typeof comboResult === "string") return comboResult;
      rules = comboResult;
      clickAmazonBlankAreaToCloseDropdowns();
      await this.fillCoverLetterFields();
      await this.executeSiteSpecificSteps(rules);
      return this.finalizeFillForm();
    } catch (error) {
      console.warn("fillForm error:", error);
      this.taskQueue.clear();
      return this.finalizeFillForm();
    }
  }
  async extractFormRules() {
    const [rules] = await extractRules();
    return rules;
  }
  async runPreFillForm() {
    this.currentRunCountryCommitted = false;
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    this.currentRunCountryCommitted = await prefillAmazonCountry(autofillInfo?.location?.country);
  }
  async filterNewComboQuestionRules(rules) {
    const remainingRules = [];
    for (const rule of rules) {
      if (isMainAmazonCountrySelect(rule.$input)) {
        this.progressTracker.updateFieldRequiredStatus(rule);
        if (this.currentRunCountryCommitted) this.progressTracker.updateFilledProgress(rule.label);else this.progressTracker.updateMissedProgress(rule.label);
        continue;
      }
      remainingRules.push(rule);
    }
    return remainingRules;
  }
  async extractFormRulesWithSubmitButton() {
    return await extractRules();
  }
  getSiteName() {
    return "amazon";
  }
  formatUserInfo() {
    this.answer.regular["How did you hear about this role?"] = "Other";
    this.answer.regular['If "Other" please specify'] = "tailorit.org";
    this.answer.regular["If 'Other' please specify"] = "tailorit.org";
  }
  async getAutofillSnapshot(_formRules) {
    return await getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot();
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    const button = target.closest?.("button, a");
    return button && isSubmitButton(button) ? button : null;
  }
  submitApplication() {
    const submitButton = findSubmitButton() || getFirstOrderedNode("//div[contains(concat(' ', normalize-space(@class), ' '), ' form-group ') and contains(concat(' ', normalize-space(@class), ' '), ' submit-button ')]//button[@type=\"button\" and contains(concat(' ', normalize-space(@class), ' '), ' btn-primary ')]");
    if (submitButton) submitButton?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasComboQuestions = true;
    this.comboQuestionSettleDelayMs = 300;
    this.currentRunCountryCommitted = false;
  }
}
