// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "PaycomOnline", () => PaycomOnline);
var _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _autofillSignupInformation = require("~api/autofill-signup-information"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _track = require("~contents/methods/track"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _baseFiller = require("~contents/sites/base-filler"),
  _dom2 = require("~core/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _autofillInfo = require("~store/autofillInfo"),
  _url = require("~store/url"),
  _workdaySignupInfo = require("~store/workday-signup-info"),
  _starRating = require("~utils/starRating"),
  _answer2 = require("./answer"),
  _middleName = require("./middle-name"),
  _prefilledFields = require("./prefilled-fields"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _signinCredentials = require("./signin-credentials"),
  _startApplicationDialog = require("./start-application-dialog"),
  _submitOutcome = require("./submit-outcome"),
  _submitTracking = require("./submit-tracking");
let SITE_NAME = "paycomonline";
function isPaycomAgreementRule(rule) {
  return rule.type === _enums.FIELD_TYPE.CHECKBOX && rule.$checkboxs?.some(_operations.isPaycomAgreementCheckbox) === true
}
class PaycomOnline extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, value) => (0, _operations.fillInputTextField)(rule.$input, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, value) => rule.$checkboxs?.length === 1 && (0, _operations.isPaycomAgreementCheckbox)(rule.$checkboxs[0])
          ? (0, _operations.fillAgreementCheckbox)(rule.$checkboxs[0])
          : (0, _operations.fillCheckBoxesField)(rule, value),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, value) => (0, _operations.fillPaycomSelect)(rule, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: (rule, value) => (0, _operations.fillPaycomDateGroup)(rule, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.LISTBOX]: {
        handler: (rule, value) => (0, _operations.isPaycomPhoneCountryCodeButton)(rule.$input)
          ? (0, _operations.fillPaycomPhoneCountryCode)(rule, value, this.answer?.country)
          : (0, _operations.fillPaycomListbox)(rule, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, value) => (0, _operations.fillPaycomRadioGroup)(rule, value),
        options: { expectArray: false }
      }
    }
  }
  getSiteName() {
    return SITE_NAME
  }
  async extractFormRules() {
    return await (0, _rules.getRules)()
  }
  async requestFormAnswers(rules, fromAgent, options = {}) {
    let{ pendingRules: pendingRules } = (0, _prefilledFields.partitionPaycomPrefilledRules)(rules);
    return pendingRules.length
      ? await super.requestFormAnswers(pendingRules, fromAgent, options)
      : { regular: {}, education: [], workExperience: [], skills: [] }
  }
  async fillRegularFields(rules) {
    let{ pendingRules: pendingRules, prefilledRules: prefilledRules } = (0, _prefilledFields.partitionPaycomPrefilledRules)(rules);
    for (let prefilledRule of (await super.fillRegularFields(pendingRules), prefilledRules))
      (0, _prefilledFields.hasValidPaycomLockedValue)(prefilledRule)
        ? this.progressTracker.updateFilledProgress(prefilledRule.label)
        : this.progressTracker.updateMissedProgress(prefilledRule.label)
  }
  formatAnswer(answer) {
    return (0, _answer2.normalizePaycomAnswer)(answer)
  }
  getSubmitButtonSelector() {
    return ".//button[contains(., 'Submit Application') or contains(., 'Sign and Submit') or contains(., 'Submit') or contains(., 'Next')]"
  }
  async getAutofillSnapshot(_formRules) {
    return await (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(this.getSubmitButtonSelector());
    submitButton?.click()
  }
  async doFillForm(fromAgent = false) {
    if (this.currentAgreementRules = [],
      this.currentAutofillSnapshot = null,
      await this.initializeFillForm(),
      (0, _signinCredentials.hasPaycomSignInDialog)()) {
      this.answer = { regular: {}, education: [], workExperience: [], skills: [] };
      let signupEmail = (0, _autofillSignupInformation.resolveSignupRegistrationEmail)((0, _autofillInfo.useAutofillInfoStore).getState().autofillInfo),
        signupInfo = await (0, _workdaySignupInfo.getWorkdaySignupInformation)().catch(() => null),
        signInResult = await (0, _signinCredentials.fillPaycomSignInCredentials)({ email: signupEmail, password: signupInfo?.password ?? "" });
      for (let credentialRole of (this.progressTracker.setFieldsRequiredStatus([{ label: "Email Address", required: true }, { label: "Password", required: true }]),
        ["email", "password"])) {
        let progressLabel = "email" === credentialRole ? "Email Address" : "Password";
        signInResult.filledRoles.includes(credentialRole) || signInResult.skippedExistingRoles.includes(credentialRole)
          ? this.progressTracker.updateFilledProgress(progressLabel)
          : this.progressTracker.updateMissedProgress(progressLabel)
      }
      return await this.finalizeFillForm()
    }
    let activateButton = button => (0, _dom.triggerEvents)(button, ["mousedown", "mouseup", "click"]),
      resumeParserResult = await (0, _startApplicationDialog.dismissPaycomResumeParserDialog)(
        document,
        { timeoutMs: 0, activateButton: activateButton }
      ),
      startApplicationResult = await (0,
        _startApplicationDialog.dismissPaycomStartApplicationDialog)(
        document,
        { activateButton: activateButton }
      ),
      postStartResumeParserResult = "closed" === startApplicationResult
        ? await (0, _startApplicationDialog.dismissPaycomResumeParserDialog)(
          document,
          { activateButton: activateButton }
        )
        : "not-found";
    if ("not-found" !== resumeParserResult
      && console.info(
        "[Paycom-v3][resume-parser-dialog] prefill result",
        { result: resumeParserResult, action: "attach-only" }
      ),
      "not-found" !== startApplicationResult) {
      let logStartDialogResult = "closed" === startApplicationResult ? console.info : console.warn;
      logStartDialogResult(
        "[Paycom-v3][start-application-dialog] prefill result",
        { result: startApplicationResult, action: "apply-manually" }
      )
    }
    if ("not-found" !== postStartResumeParserResult) {
      let logPostStartResult = "closed" === postStartResumeParserResult ? console.info : console.warn;
      logPostStartResult(
        "[Paycom-v3][resume-parser-dialog] post-start result",
        { result: postStartResumeParserResult, action: "attach-only" }
      )
    }
    this.currentRunCountry = "";
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo();
    this.currentRunCountry = (0, _autofillCountry.resolveAutofillCountry)(autofillInfo?.location?.country),
      await (0, _operations.fillPaycomGeographicCountry)(this.currentRunCountry)
        && await (0, _operations.waitForDOMStable)();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let answerResult = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof answerResult) return answerResult;
    this.taskQueue.add(() => (0, _operations.expandForm)(this.answer)),
      await this.taskQueue.run(),
      this.taskQueue.clear(),
      rules = await this.extractAndPrepareFormRules(),
      this.progressTracker.setFieldsRequiredStatus(rules),
      await (0, _operations.fillPaycomGeographicCountry)(this.currentRunCountry)
        && await (0, _operations.waitForDOMStable)(),
      rules = await this.extractAndPrepareFormRules(),
      this.currentAgreementRules = rules.filter(isPaycomAgreementRule);
    let middleNameResult = await (0, _middleName.fillPaycomMissingMiddleName)(rules, this.answer?.regular);
    return middleNameResult && (rules = rules.filter(rule => rule !== middleNameResult.middleNameRule)),
      this.progressTracker.setFieldsRequiredStatus(rules),
      await this.fillRegularFields(middleNameResult ? rules.filter(rule => rule !== middleNameResult.noMiddleNameRule) : rules),
      middleNameResult && this.progressTracker.updateFilledProgress(middleNameResult.noMiddleNameRule.label),
      await this.fillEducationAndEmployment(rules),
      await this.handleResumeUpload(),
      await this.taskQueue.run(),
      await this.handleCoverLetterUpload(),
      await this.taskQueue.run(),
      await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps(rules),
      await this.finalizeFillForm()
  }
  async finalizeFillForm() {
    if (this.currentAgreementRules.length && !(0, _signinCredentials.hasPaycomSignInDialog)()) {
      await this.fillCoverLetterFields();
      let isAgreementFilled = await (0, _operations.fillStableAgreementCheckbox)(),
        agreementState = (0, _operations.readPaycomAgreementState)(),
        isAgreementChecked = isAgreementFilled && agreementState?.canActivate === true && agreementState.checked;
      for (let agreementRule of this.currentAgreementRules)
        isAgreementChecked
          ? this.progressTracker.updateFilledProgress(agreementRule.label)
          : this.progressTracker.updateMissedProgress(agreementRule.label),
          this.currentAutofillSnapshot
            && (agreementState?.checked
              ? this.currentAutofillSnapshot[agreementRule.label] = [agreementRule.label]
              : delete this.currentAutofillSnapshot[agreementRule.label]);
      let authorizationSection = document.getElementById("authorization-section"),
        watchedAgreementRules = this.currentAgreementRules.map(rule => ({
          ...rule,
          ...agreementState ? {
            $checkboxs: [agreementState.button, ...agreementState.input ? [agreementState.input] : []]
          } : {},
          $input: authorizationSection ?? agreementState?.input ?? rule.$input
        }));
      this.watchManualFieldProgress(watchedAgreementRules, {
        hasCommittedCheckboxValue: rule => {
          if (!isPaycomAgreementRule(rule)) return;
          let currentAgreementState = (0, _operations.readPaycomAgreementState)();
          return currentAgreementState?.canActivate === true && currentAgreementState.checked
        }
      })
    }
    return super.finalizeFillForm()
  }
  async fillEducationAndEmployment(rules) {
    this.taskQueue.add(async() => {
      await (0, _operations.fillEducation)(
        this.answer,
        { onSectionResultChanged: this.progressTracker.updateSectionResult }
      ),
        this.progressTracker.updateFilledProgress("Education")
    });
    let employmentRules = [],
      employmentGroupRule = rules.find(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT);
    employmentRules = employmentGroupRule && employmentGroupRule.children
      ? employmentGroupRule.children
      : rules.filter(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT),
      (0, _dom2.setSectionResultFocusRules)("employment", employmentRules);
    let employmentOperations = (0, _answer.getEmploymentOperations)(employmentRules, this.answer.workExperience, this.operationConfig, undefined, {
      onSectionResultChanged: this.progressTracker.updateSectionResult,
      onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
      onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
    });
    for (let operation of employmentOperations) this.taskQueue.add(operation);
    await this.taskQueue.run(),
      console.info("[Paycom-v3] Education/Employment progress callbacks finished", {
        educationEntryCount: this.answer.education?.length ?? 0,
        employmentEntryCount: this.answer.workExperience?.length ?? 0,
        filledSectionLabels: this.progressTracker.fieldStatus.filledFields?.filter(label => "Education" === label || "Employment" === label)
      })
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? this.progressTracker.updateMissedProgress("Resume/CV")
      : this.taskQueue.add(() => (0, _operations.uploadResume)(
        this.resumeInfo,
        this.progressTracker.updateFieldRequiredStatus,
        this.progressTracker.updateFilledProgress
      ))
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getPaycomCoverLetterStatus)())
  }
  async handleCoverLetterUpload() {
    let coverLetterStatus = (0, _operations.getPaycomCoverLetterStatus)();
    coverLetterStatus
      && this.progressTracker.updateFieldRequiredStatus({ label: "Cover Letter", required: false, type: "file" });
    let coverLetter = this.coverLetter;
    coverLetterStatus
      && coverLetter?.coverLetterId
      && coverLetter.coverLetterName
      && this.taskQueue.add(async() => {
        await (0, _operations.uploadCoverLetter)(
          {
            coverLetterId: coverLetter.coverLetterId,
            coverLetterName: coverLetter.coverLetterName,
            markdown: coverLetter.markdown,
            useLegacyDownload: coverLetter.useLegacyDownload
          },
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        )
      })
  }
  async executeSiteSpecificSteps(rules) {
    await this.bindSubmitButtonTracking(rules);
    let submitButton = document.querySelector('button[type="submit"]')
      || Array.from(document.querySelectorAll("button"))
        .find(button => button.textContent?.toLowerCase().includes("submit"));
    submitButton
      && (0, _track.bindSubmitButton)(
        submitButton.textContent || "Submit",
        this.progressTracker.fieldStatus,
        this.timeTrace
      )
  }
  async bindSubmitButtonTracking(rules) {
    let submitButtonSelector = this.getSubmitButtonSelector();
    if (!submitButtonSelector) return;
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(submitButtonSelector);
    submitButton
      || console.warn(
        "[Paycom-v3] Submit button not found when binding; event delegation will still be enabled to wait for later rendering." /*zh*/,
        submitButtonSelector
      );
    let autofillSnapshot = await this.getAutofillSnapshot(rules),
      reportingFields = (0, _autofillFieldReporting.snapshotAutofillReportingFields)([...rules, ...this.progressTracker.fieldStatus?.fieldRequiredStatus ?? []]);
    this.currentAutofillSnapshot = autofillSnapshot && "object" == typeof autofillSnapshot && !Array.isArray(autofillSnapshot) ? autofillSnapshot : null;
    let additionalAutofillData = this.getAdditionalAutofillSnapshotData?.(rules) || {};
    this.submitDelegationAbortController?.abort(),
      this.submitDelegationAbortController = new AbortController;
    let delegationSignal = this.submitDelegationAbortController.signal,
      outcomeAbortController = null,
      handleSubmitClick = async event => {
        let clickTarget = event.target;
        if (!clickTarget) return;
        let currentSubmitButton = (0, _xpath.getFirstOrderedNodeSafe)(submitButtonSelector);
        if (!currentSubmitButton || currentSubmitButton !== clickTarget && !currentSubmitButton.contains(clickTarget)) return;
        let submitBaseline = (0, _submitOutcome.capturePaycomSubmitBaseline)();
        try {
          outcomeAbortController?.abort(),
            outcomeAbortController = new AbortController;
          let outcomeSignal = outcomeAbortController.signal,
            submitSnapshot = await this.getSubmitSnapshot(),
            additionalSubmitData = this.getAdditionalSubmitSnapshotData?.() || {},
            extraTrackingData = (0, _submitTracking.buildPaycomSubmitExtraTrackingData)(
              this.answer,
              this.getAutofillAnswerPairExtraTrackingData?.() || {}
            );
          (0, _submitTracking.sendPaycomAutofillAnswerPairOnAttempt)({
            fields: reportingFields,
            formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
            autofillSnapshot: autofillSnapshot,
            submitSnapshot: submitSnapshot,
            additionalAutofillData: additionalAutofillData,
            additionalSubmitData: additionalSubmitData,
            extraData: extraTrackingData,
            source: this.getSiteName()
          }),
            await (0, _submitOutcome.waitForPaycomSubmitOutcome)(submitBaseline, currentSubmitButton, outcomeSignal, {
              findSubmitButton: () => (0, _xpath.getFirstOrderedNodeSafe)(submitButtonSelector)
            }),
            (0, _starRating.handleSubmitStarRating)(
              this.getSiteName(),
              autofillSnapshot,
              submitSnapshot,
              this.progressTracker.fieldStatus,
              this.getSubmitSuccessSelectors(),
              outcomeSignal
            )
        } catch (error) {
          console.error("[Paycom-v3] Submit tracking error:" /*zh*/, error)
        }
      };
    document.addEventListener(
      "click",
      handleSubmitClick,
      { capture: true, signal: delegationSignal }
    )
  }
  constructor(...args) {
    super(...args),
      this.currentRunCountry = "",
      this.currentAgreementRules = [],
      this.currentAutofillSnapshot = null,
      this.submitDelegationAbortController = null
  }
}
