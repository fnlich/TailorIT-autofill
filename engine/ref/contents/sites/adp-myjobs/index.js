var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isAdpMyJobsTrackingButton", () => isAdpMyJobsTrackingButton),
  parcelHelpers.export(exports, "AdpMyJobs", () => AdpMyJobs);
var _answer = require("~contents/methods/answer"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _autofillInfo = require("~store/autofillInfo"),
  _signinFlow = require("../adp-shared/signin-flow"),
  _comboQuestions = require("./combo-questions"),
  _location = require("./location"),
  _operations = require("./operations"),
  _radioOptions = require("./radio-options"),
  _education = require("./education"),
  _rules = require("./rules");
let MAX_COMBO_QUESTION_ROUNDS = 8;
function isAdpMyJobsTrackingButton(element) {
  if (!(element instanceof HTMLElement)) return false;
  let isDisabled = element.disabled || null !== element.getAttribute("disabled") || "true" === element.getAttribute("aria-disabled");
  if (isDisabled) return false;
  let buttonText = (element.textContent
      || element.getAttribute("value")
      || element.getAttribute("aria-label")
      || element.getAttribute("title")
      || "")
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase();
  return !!buttonText
    && ("continue" === buttonText
      || "next" === buttonText
      || "submit" === buttonText
      || "apply" === buttonText
      || buttonText.includes("continue")
      || buttonText.includes("submit application"))
}
function isLocationSelectRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.SELECT) return false;
  let fieldName = rule.$input?.closest?.("adp-form-group[data-name]")?.getAttribute?.("data-name")?.toLowerCase?.() || "";
  return "country" === fieldName || "state" === fieldName
}
class AdpMyJobs extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answerValue) => {
        if (!(0, _rules.shouldFillAdpMyJobsPhoneRule)(rule, this.primaryPhoneCountryCodeCommitted))
          return console.debug(
            "[ADP MyJobs][PhoneCountryCode] skipped phone write",
            { countryCodeCommitted: false }
          ),
            false;
        let resolvedValue = (0, _location.getAdpMyJobsCurrentLocationSelectValue)(
            rule,
            answerValue,
            this.currentRunLocation
          ),
          firstValue = resolvedValue?.[0];
        if (!firstValue)
          return rule.description === _phoneCountryCode.LOCAL_PHONE_DESCRIPTION
            && console.debug("[ADP MyJobs][PhoneCountryCode] missing phone answer"),
            false;
        let textValue = rule.description === _phoneCountryCode.LOCAL_PHONE_DESCRIPTION
          ? (0, _phoneCountryCode.resolveNationalPhoneValue)(firstValue, this.answer)
          : String(firstValue ?? "");
        return rule.description === _phoneCountryCode.LOCAL_PHONE_DESCRIPTION
          ? (0, _operations.fillAdpMyJobsPhoneNumber)(rule.$input, textValue)
          : (0, _operations.fillInputTextField)(rule.$input, textValue)
      },
      [_enums.FIELD_TYPE.DATE]: (rule, answerValue) => {
        if (answerValue && 0 !== answerValue.length) return (0, _operations.fillDateField)(rule.$input, answerValue)
      },
      [_enums.FIELD_TYPE.SELECT]: async(rule, answerValue) => {
        if (rule.label === _phoneCountryCode.PHONE_COUNTRY_CODE_LABEL) {
          let isCountryCodeCommitted = await (0, _operations.fillAdpMyJobsPhoneCountryCode)(rule, answerValue);
          return this.primaryPhoneCountryCodeCommitted = isCountryCodeCommitted,
            isCountryCodeCommitted
        }
        let selectValue = (0, _location.getAdpMyJobsCurrentLocationSelectValue)(
          rule,
          answerValue,
          this.currentRunLocation
        );
        if (undefined !== selectValue) return (0, _operations.fillSelectField)(rule, selectValue)
      },
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answerValue) => (0, _operations.fillCheckboxField)(rule, answerValue),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answerValue) => rule.$radioParent?.isConnected !== false && (0, _operations.fillRadioGroupFiled)(rule, answerValue)
    }
  }
  async runPreFillForm() {
    this.currentRunLocation = { country: "", state: "" };
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo();
    this.currentRunLocation = (0, _location.getAdpMyJobsAutofillLocation)(autofillInfo),
      this.currentRunEducationCount = Array.isArray(autofillInfo?.education) ? autofillInfo.education.length : null,
      this.taskQueue.add(() => (0, _operations.preFillForm)(this.currentRunEducationCount ?? 0)),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    let rules = await (0, _rules.extractRules)();
    return this.rememberRadioOwners(rules), rules
  }
  rememberRadioOwners(rules) {
    for (let rule of rules) {
      let childRules = rule.children;
      if (Array.isArray(childRules) && this.rememberRadioOwners(childRules),
        rule.type !== _enums.FIELD_TYPE.RADIOGROUP)
        continue;
      let radioParent = rule.$radioParent,
        formGroup = radioParent?.closest?.("adp-form-group[data-name]"),
        fieldName = formGroup?.getAttribute("data-name");
      if (!radioParent || !formGroup || !fieldName) continue;
      let scope = formGroup.closest("sdf-expandable-box") || formGroup.ownerDocument;
      this.radioOwners.set(radioParent, { owner: formGroup, name: fieldName, scope: scope })
    }
  }
  isDisabledRadioRule(rule) {
    if (rule.type !== _enums.FIELD_TYPE.RADIOGROUP) return false;
    let radioRule = rule, radioParent = radioRule.$radioParent;
    if (radioParent?.isConnected === false) {
      let ownerInfo = this.radioOwners.get(radioParent);
      if (!ownerInfo) return false;
      let owner = ownerInfo.owner;
      if (!owner.isConnected || owner.getAttribute("data-name") !== ownerInfo.name) {
        if (!ownerInfo.scope.isConnected) return false;
        let matchingFormGroups = Array.from(ownerInfo.scope.querySelectorAll("adp-form-group[data-name]"))
          .filter(formGroup => formGroup.getAttribute("data-name") === ownerInfo.name);
        if (1 !== matchingFormGroups.length) return false;
        owner = matchingFormGroups[0]
      }
      let radioGroups = owner.querySelectorAll("sdf-radio-group");
      if (1 !== radioGroups.length) return false;
      radioParent = radioGroups[0];
      let currentRadioButtons = Array.from(radioParent.querySelectorAll("sdf-radio-button"));
      if (0 === currentRadioButtons.length) return false;
      radioRule.$radioParent = radioParent,
        radioRule.$radios = (0, _radioOptions.getAvailableSdfRadios)(radioParent),
        radioRule.$radios.length > 0 && (radioRule.$input = radioRule.$radios[0]),
        this.radioOwners.set(radioParent, { ...ownerInfo, owner: owner })
    }
    let radioButtons = Array.from(radioParent?.querySelectorAll?.("sdf-radio-button") ?? radioRule.$radios ?? []);
    return (0, _radioOptions.areAllSdfRadiosDisabled)(radioButtons)
  }
  reconcileDisabledRadioRule(rule) {
    return !!this.isDisabledRadioRule(rule)
      && (this.progressTracker.replaceFieldRequiredStatus({ ...rule, required: false }),
        true)
  }
  async fillRegularFields(rules) {
    this.primaryPhoneCountryCodeCommitted = false;
    let regularRules = rules.filter(rule => !isLocationSelectRule(rule)),
      operations = [
        ...(0, _answer.getRegularOperations)(regularRules, this.answer.regular, {
          ...this.operationConfig,
          [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answerValue, options) => !this.reconcileDisabledRadioRule(rule)
            && this.operationConfig[_enums.FIELD_TYPE.RADIOGROUP]?.(rule, answerValue, options)
        })
      ];
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run()
  }
  getSiteName() {
    return "adp-myjobs"
  }
  async handleResumeUpload() {
    (0, _operations.hasAdpMyJobsResumeUploadUI)()
      && (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
        this.progressTracker.updateMissedProgress("Resume/CV"),
        this.disableUploadResume
          ? (await (0, _operations.removeResume)(),
            this.progressTracker.updateMissedProgress("Resume/CV"))
          : this.taskQueue.add(async() => {
            await (0, _operations.removeResume)();
            let isUploaded = await (0, _operations.uploadResume)(
              this.resumeInfo,
              this.progressTracker.updateFieldRequiredStatus,
              this.progressTracker.updateFilledProgress
            );
            isUploaded
              || (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
                this.progressTracker.updateMissedProgress("Resume/CV"))
          }),
        await this.taskQueue.run())
  }
  getSubmitButtonSelector() {
    return './/button[@type="submit" or contains(@class, "submit") or contains(text(), "Submit")]'
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    let button = target.closest("button, sdf-button, [role='button']");
    return button && isAdpMyJobsTrackingButton(button) ? button : null
  }
  async getAutofillSnapshot(_formRules) {
    return await (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)()
  }
  async doFillForm(isRefill = false) {
    if (await (0, _signinFlow.tryFillAdpSignIn)(this.progressTracker, () => this.taskQueue.clear()))
      return this.finalizeFillForm();
    if (await this.initializeFillForm(),
      0 === this.currentRunEducationCount
        && document.querySelector('.page-content-container[aria-label="Education History"]'))
      return await this.executeSiteSpecificSteps([]),
        this.finalizeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    if (this.progressTracker.setFieldsRequiredStatus(rules),
      0 === rules.length && (0, _operations.hasAdpMyJobsResumeUploadUI)())
      return console.info(
        "[ADP MyJobs][ResumeUpload] resume-only-page",
        { rulesCount: rules.length, disableUploadResume: this.disableUploadResume }
      ),
        await this.handleResumeUpload(),
        this.finalizeFillForm();
    let referencesContainer = document.querySelector('.page-content-container[aria-label="Professional References"]');
    if (0 === rules.length
      && referencesContainer
      && !referencesContainer.querySelector("sdf-input, sdf-textarea, sdf-select-simple, sdf-radio-group, sdf-checkbox, input:not([type='hidden']), textarea, select"))
      return await this.executeSiteSpecificSteps(rules),
        this.finalizeFillForm();
    if (0 === rules.length && document.querySelector('.page-content-container[aria-label="Education History"]'))
      return this.progressTracker.updateFieldRequiredStatus({ label: "Education", required: false }),
        this.progressTracker.updateMissedProgress("Education"),
        await this.executeSiteSpecificSteps(rules),
        this.finalizeFillForm();
    let answerResult = await this.fetchFormAnswers(rules, isRefill);
    if ("string" == typeof answerResult) return answerResult;
    let hasEmploymentHistory = !!document.querySelector('.page-content-container[aria-label="Employment History"]');
    if (hasEmploymentHistory) {
      let workExperienceCount = this.answer?.workExperience?.length || 0;
      workExperienceCount > 0 && await (0, _operations.ensureEmploymentEmployerCount)(workExperienceCount)
    }
    await this.handleResumeUpload(),
      await this.fillRegularFields(rules);
    let locationFillResult = await (0, _operations.fillAutofillInfoContactLocationSelects)(this.currentRunLocation);
    if (locationFillResult.country && this.progressTracker.updateFilledProgress("Country"),
      locationFillResult.state
        && (this.progressTracker.updateFilledProgress("State"),
          this.progressTracker.updateFilledProgress("Province")),
      (0, _comboQuestions.shouldRunAdpMyJobsComboQuestionAutofill)())
      for (let round = 0; round < MAX_COMBO_QUESTION_ROUNDS; round++) {
        let updatedRules = await this.runComboQuestionAutofillIfNeeded(rules, isRefill);
        if ("string" == typeof updatedRules) return updatedRules;
        if (updatedRules.length === rules.length) break;
        rules = updatedRules
      }
    let hasEducationHistory = !!document.querySelector('.page-content-container[aria-label="Education History"]');
    if (hasEducationHistory) {
      let educationList = this.answer?.education || [];
      await (0, _operations.ensureEducationSectionCount)(educationList.length);
      let educationRules = await (0, _rules.extractEducationRulesForFillFromPage)(educationList.length);
      this.rememberRadioOwners(educationRules);
      let educationProgressCallbacks = (0, _answer.sectionProgressCallbacks)("Education", this.progressTracker);
      educationList.length && educationRules.length === educationList.length
        || (educationProgressCallbacks.onCompleted = () => this.progressTracker.updateMissedProgress("Education"));
      let educationOperations = (0, _answer.getEducationOperations)(
        educationRules,
        educationList,
        this.operationConfig,
        _education.prepareAdpMyJobsEducationRecord,
        educationProgressCallbacks,
        { shouldSkipField: rule => this.isDisabledRadioRule(rule) }
      );
      for (let educationOperation of educationOperations) this.taskQueue.add(educationOperation);
      await this.taskQueue.run()
    } else if (hasEmploymentHistory && (this.answer?.workExperience?.length || 0) > 0) {
      let employmentRules = await (0, _rules.extractEmploymentRulesForFillFromPage)();
      this.rememberRadioOwners(employmentRules);
      let employmentOperations = (0, _answer.getEmploymentOperations)(
        employmentRules,
        this.answer.workExperience,
        this.operationConfig,
        undefined,
        (0, _answer.sectionProgressCallbacks)("Employment", this.progressTracker),
        { shouldSkipField: rule => this.isDisabledRadioRule(rule) }
      );
      for (let employmentOperation of employmentOperations)
        this.taskQueue.add(employmentOperation);
      await this.taskQueue.run()
    } else await this.fillEducationAndEmployment(rules);
    return await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps(rules),
      this.finalizeFillForm()
  }
  submitApplication() {
    let submitButtonXPath = './/button[@type="submit" or contains(@class, "submit")]',
      submitButton = (0, _xpath.getFirstOrderedNode)(submitButtonXPath);
    submitButton && submitButton?.click()
  }
  constructor(...args) {
    super(...args),
      this.hasComboQuestions = true,
      this.comboQuestionSettleDelayMs = 800,
      this.currentRunLocation = { country: "", state: "" },
      this.primaryPhoneCountryCodeCommitted = false,
      this.currentRunEducationCount = null,
      this.radioOwners = new WeakMap
  }
}
