var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Amazon", () => Amazon);
var _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _autofillInfo = require("~store/autofillInfo"),
  _operations = require("./operations"),
  _rules = require("./rules");
let SUBMIT_BUTTON_SELECTORS = [
    "button[data-direct-call-identifier]", "a#save-and-continue-form-button", "a.btn.btn-primary.mt-5",
    "button.btn.btn-primary", "div.form-group.submit-button button", "div.form-group.submit-button a"
  ],
  SUBMIT_BUTTON_SELECTOR = SUBMIT_BUTTON_SELECTORS.join(", "),
  ACTIVE_FORM_SELECTOR = ".application-content .question-form.active, .question-form.active";
function isSubmitButton(element) {
  let button = element.closest?.("button, a");
  return !!button && SUBMIT_BUTTON_SELECTORS.some(selector => button.matches(selector))
}
function isButtonClickable(element) {
  if (element.disabled
    || null != element.getAttribute("disabled")
    || "true" === element.getAttribute("aria-disabled")
    || "true" === element.getAttribute("aria-hidden")
    || element.hidden)
    return false;
  let style = element.ownerDocument?.defaultView?.getComputedStyle?.(element);
  if (style?.display === "none" || style?.visibility === "hidden") return false;
  let rect = element.getBoundingClientRect?.();
  return !!(rect && rect.width > 0 && rect.height > 0)
}
function findSubmitButton() {
  let candidates = new Set,
    activeForms = Array.from(document.querySelectorAll(ACTIVE_FORM_SELECTOR));
  for (let form of activeForms)
    for (let formButton of Array.from(form.querySelectorAll(SUBMIT_BUTTON_SELECTOR)))
      candidates.add(formButton);
  if (0 === candidates.size) for (let pageButton of Array.from(document.querySelectorAll(SUBMIT_BUTTON_SELECTOR)))
    candidates.add(pageButton);
  let candidateList = Array.from(candidates),
    clickableButtons = candidateList.filter(candidate => !candidate.closest("#tailorit-helper-id") && isButtonClickable(candidate)),
    isSubmitLike = button => {
      let buttonText = (button.innerText || button.textContent || "").trim().toLowerCase();
      return "save-and-continue-form-button" === button.getAttribute("id")
        || "continue" === buttonText
        || buttonText.includes("continue")
        || "submit" === buttonText
        || buttonText.includes("submit")
        || "apply" === buttonText
        || buttonText.includes("apply")
    };
  return clickableButtons.find(clickableButton => clickableButton.closest("div.form-group.submit-button") && isSubmitLike(clickableButton))
    || clickableButtons.find(isSubmitLike)
    || clickableButtons[0]
    || null
}
class Amazon extends _baseFiller.BaseFiller {
  canFillRegularAnswersIncrementally() {
    return false
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answers) => {
        let answer = answers?.[0];
        if (answer) return (0, _operations.fillInputTextField)(
          rule,
          answer,
          (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(this.answer)
        )
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, answers) => (0, _operations.fillSelectField)(rule, answers),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answers) => (0, _operations.fillRadioCheckField)(rule, answers),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answers) => (0, _operations.fillRadioCheckField)(rule, answers)
    }
  }
  async doFillForm(fromAgent = false) {
    try {
      await this.initializeFillForm();
      let[rules] = await this.extractFormRulesWithSubmitButton();
      rules = this.prepareCoverLetterRules(rules),
        this.progressTracker.setFieldsRequiredStatus(rules);
      let countryRules = rules.filter(rule => (0, _operations.isMainAmazonCountrySelect)(rule.$input)),
        fillableRules = rules.filter(candidateRule => !(0, _operations.isMainAmazonCountrySelect)(candidateRule.$input));
      for (let countryRule of countryRules)
        this.currentRunCountryCommitted
          ? this.progressTracker.updateFilledProgress(countryRule.label)
          : this.progressTracker.updateMissedProgress(countryRule.label);
      let hasResumeUpload = rules.some(formRule => formRule._resumeUploadMarker);
      if (hasResumeUpload) {
        let isResumeUploaded = await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          ),
          rulesWithoutResume = rules.filter(remainingRule => !remainingRule._resumeUploadMarker);
        this.progressTracker.setFieldsRequiredStatus(rulesWithoutResume),
          isResumeUploaded
            || (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: false }),
              this.progressTracker.updateMissedProgress("Resume/CV"))
      }
      let answerResult = await this.fetchFormAnswers(fillableRules, fromAgent);
      if ("string" == typeof answerResult) return answerResult;
      this.formatUserInfo(),
        await this.fillRegularFields(fillableRules);
      let comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
      if ("string" == typeof comboResult) return comboResult;
      return rules = comboResult,
        (0, _operations.clickAmazonBlankAreaToCloseDropdowns)(),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        this.finalizeFillForm()
    } catch (error) {
      return console.warn("fillForm error:", error),
        this.taskQueue.clear(),
        this.finalizeFillForm()
    }
  }
  async extractFormRules() {
    let[rules] = await (0, _rules.extractRules)();
    return rules
  }
  async runPreFillForm() {
    this.currentRunCountryCommitted = false;
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo();
    this.currentRunCountryCommitted = await (0, _operations.prefillAmazonCountry)(autofillInfo?.location?.country)
  }
  async filterNewComboQuestionRules(rules) {
    let remainingRules = [];
    for (let rule of rules) {
      if ((0, _operations.isMainAmazonCountrySelect)(rule.$input)) {
        this.progressTracker.updateFieldRequiredStatus(rule),
          this.currentRunCountryCommitted
            ? this.progressTracker.updateFilledProgress(rule.label)
            : this.progressTracker.updateMissedProgress(rule.label);
        continue
      }
      remainingRules.push(rule)
    }
    return remainingRules
  }
  async extractFormRulesWithSubmitButton() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "amazon"
  }
  formatUserInfo() {
    this.answer.regular["How did you hear about this role?"] = "Other",
      this.answer.regular['If "Other" please specify'] = "tailorit.org",
      this.answer.regular["If 'Other' please specify"] = "tailorit.org"
  }
  async getAutofillSnapshot(_formRules) {
    return await (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)()
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    let button = target.closest?.("button, a");
    return button && isSubmitButton(button) ? button : null
  }
  submitApplication() {
    let submitButton = findSubmitButton()
      || (0, _xpath.getFirstOrderedNode)("//div[contains(concat(' ', normalize-space(@class), ' '), ' form-group ') and contains(concat(' ', normalize-space(@class), ' '), ' submit-button ')]//button[@type=\"button\" and contains(concat(' ', normalize-space(@class), ' '), ' btn-primary ')]");
    submitButton && submitButton?.click()
  }
  constructor(...args) {
    super(...args),
      this.hasComboQuestions = true,
      this.comboQuestionSettleDelayMs = 300,
      this.currentRunCountryCommitted = false
  }
}
