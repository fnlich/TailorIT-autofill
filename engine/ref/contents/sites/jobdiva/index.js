var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Jobdiva", () => Jobdiva);
var _answer = require("~contents/methods/answer"),
  _track = require("~contents/methods/track"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _dom = require("~core/dom"),
  _http = require("~enums/http"),
  _autofillInfo = require("~store/autofillInfo"),
  _autofillSignupInformation = require("~api/autofill-signup-information"),
  _workdaySignupInfo = require("~store/workday-signup-info"),
  _answer2 = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _signinCredentials = require("./signin-credentials"),
  _signupPassword = require("./signup-password"),
  _surface = require("./surface");
class Jobdiva extends _baseFiller.BaseFiller {
  static {
    this.MODAL_SUBMIT_SELECTOR = ".job-app-btn .jd-btn-mobile, .job-app-btns .jd-btn-mobile"
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer)
  }
  async fetchFormAnswers(rules, fromAgent) {
    let requestRules = (0, _answer2.prepareJobdivaAnswerRequestRules)(rules),
      answer = await this.requestFormAnswers(requestRules, fromAgent);
    if ("string" == typeof answer) return answer;
    answer && (this.answer = answer)
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, values) => {
        let value = values?.[0];
        if (null != value) return (0, _operations.fillInputTextField)(rule.$input, String(value ?? ""))
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, values) => (0, _operations.fillSelectField)(rule, values),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, values) => (0, _operations.fillRadioGroupFiled)(rule, values)
    }
  }
  getSiteName() {
    return "jobdiva"
  }
  isVisible(element) {
    if (!element) return false;
    let style = window.getComputedStyle(element);
    return "none" !== style.display && "hidden" !== style.visibility && element.getClientRects().length > 0
  }
  detectActiveSurface() {
    return (0, _surface.resolveJobdivaSurface)()
  }
  areRuleInputsCurrent(rules, root) {
    return rules.every(rule => {
      let{ $input: input, children: children } = rule,
        inputs = Array.isArray(input) ? input : input ? [input] : [];
      return inputs.every(inputElement => inputElement.isConnected
          && root.contains(inputElement)
          && (0, _surface.isJobdivaFieldWrapper)(inputElement.closest(".jd-form-layout, label.jd-checkbox, .radio-buttons-div") || inputElement))
        && (!Array.isArray(children) || this.areRuleInputsCurrent(children, root))
    })
  }
  isCurrentSurface(surface, expectedUrl, rules = []) {
    let activeSurface = this.detectActiveSurface();
    return surface.root.isConnected
      && window.location.href === expectedUrl
      && activeSurface?.root === surface.root
      && activeSurface.mode === surface.mode
      && this.areRuleInputsCurrent(rules, surface.root)
  }
  abortInactiveSurface() {
    return this.taskQueue.clear(),
      this.progressTracker.clear(),
      (0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
      _http.CUSTOM_ERROR_CODES.NO_ELEMENTS
  }
  resolveModalSubmitButton(target) {
    if ("modal" !== this.activeSurface.mode) return null;
    if (target instanceof HTMLElement) {
      let submitButton = target.closest(Jobdiva.MODAL_SUBMIT_SELECTOR);
      return submitButton && this.activeSurface.root.contains(submitButton) && submitButton.classList.contains("jd-btn-mobile")
        ? submitButton
        : null
    }
    return this.activeSurface.root.querySelector(Jobdiva.MODAL_SUBMIT_SELECTOR) || null
  }
  getActiveSubmitButton() {
    if ("modal" === this.activeSurface.mode) return this.resolveModalSubmitButton();
    let buttons = Array.from(this.activeSurface.root.querySelectorAll("button.jd-btn"))
      .filter(button => this.isVisible(button));
    return buttons[buttons.length - 1] || null
  }
  getSubmitTrackingDelegationRoot() {
    return this.activeSurface.root || null
  }
  resolveDelegatedSubmitButton(target) {
    if ("modal" === this.activeSurface.mode) return this.resolveModalSubmitButton(target);
    let clickedButton = target.closest("button.jd-btn"),
      activeButton = this.getActiveSubmitButton();
    return clickedButton && activeButton === clickedButton ? clickedButton : null
  }
  async extractFormRules() {
    let rules = await (0, _rules.extractRules)(this.activeSurface.root, this.activeSurface.mode);
    return (0, _rules.excludeJobdivaSignInRules)(rules, this.activeSurface.root)
  }
  async runPreFillForm() {
    "regular" === this.activeSurface.mode
      && (this.taskQueue.add(() => (0, _operations.preFillForm)(this.activeSurface.root)),
        await this.taskQueue.run());
    let surface = this.detectActiveSurface();
    if (!surface) return;
    this.activeSurface = surface;
    let pageUrl = window.location.href,
      autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo();
    this.isCurrentSurface(surface, pageUrl)
      && await (0, _operations.prefillCountry)(this.activeSurface.root, autofillInfo?.location?.country)
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? this.progressTracker.updateMissedProgress("Resume/CV")
      : this.taskQueue.add(async() => {
        await (0, _operations.uploadResume)(
          this.activeSurface.root,
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        )
      }),
      await this.taskQueue.run()
  }
  async fillEducationAndEmployment(_formRules) {
    if ("regular" === this.activeSurface.mode) {
      if (Array.isArray(this.answer.education) && this.answer.education.length > 0) {
        let educationRules = await (0, _rules.getEducationRulesForRoot)(this.activeSurface.root);
        if (educationRules.length !== this.answer.education.length
          && (await (0, _operations.addEducationSectionForRoot)(
            this.activeSurface.root,
            this.answer.education.length
          ),
            educationRules = await (0, _rules.getEducationRulesForRoot)(this.activeSurface.root)),
          educationRules.length !== this.answer.education.length)
          console.warn("[jobdiva fillEdu] skip fill because counts still mismatch", {
            eduRulesLen: educationRules.length,
            answerLen: this.answer.education.length
          });
        else {
          (0, _dom.setSectionResultFocusRules)("education", educationRules);
          let educationOperations = (0, _answer.getEducationOperations)(educationRules, this.answer.education, this.operationConfig, undefined, {
            onSectionResultChanged: this.progressTracker.updateSectionResult,
            onCompleted: () => this.progressTracker.updateFilledProgress("Education"),
            onSkipped: () => this.progressTracker.updateMissedProgress("Education")
          });
          for (let operation of educationOperations) this.taskQueue.add(operation);
          await this.taskQueue.run()
        }
      }
      if (Array.isArray(this.answer.workExperience) && this.answer.workExperience.length > 0) {
        let experienceRules = await (0, _rules.getExperienceRulesForRoot)(this.activeSurface.root);
        if (experienceRules.length !== this.answer.workExperience.length
          && (await (0, _operations.addEmploymentSectionForRoot)(
            this.activeSurface.root,
            this.answer.workExperience.length
          ),
            experienceRules = await (0, _rules.getExperienceRulesForRoot)(this.activeSurface.root)),
          experienceRules.length !== this.answer.workExperience.length) {
          console.warn("[jobdiva fillExp] skip fill because counts still mismatch", {
            expRulesLen: experienceRules.length,
            answerLen: this.answer.workExperience.length
          });
          return
        }
        (0, _dom.setSectionResultFocusRules)("employment", experienceRules);
        let employmentOperations = (0, _answer.getEmploymentOperations)(experienceRules, this.answer.workExperience, this.operationConfig, undefined, {
          onSectionResultChanged: this.progressTracker.updateSectionResult,
          onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
          onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
        });
        for (let operation of employmentOperations) this.taskQueue.add(operation);
        await this.taskQueue.run()
      }
    }
  }
  async fillRegularFields(rules) {
    let regularRules = rules.filter(rule => rule.type !== _enums.FIELD_TYPE.SECTION
        && "I consent to receive employment-related text messages to this number" !== rule.label),
      operations = (0, _answer.getRegularOperations)(regularRules, this.answer.regular, this.operationConfig);
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    let phoneSectionRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.SECTION && "Phone" === rule.label);
    for (let phoneRule of phoneSectionRules)
      this.taskQueue.add(async() => {
        await (0, _operations.fillPhoneSectionField)(
          phoneRule,
          this.answer.regular,
          this.progressTracker.updateFilledProgress,
          this.progressTracker.updateMissedProgress
        )
      });
    phoneSectionRules.length > 0 && await this.taskQueue.run()
  }
  getSubmitButtonSelector() {
    return null
  }
  extractEducationEmploymentAdditional(snapshot) {
    let{ education: education, employment: employment } = snapshot || {};
    return { education: education || [], employment: employment || [] }
  }
  async getAutofillSnapshot(_formRules) {
    let fullSnapshot = (0, _rules.getFormSnapshot)(this.activeSurface.root) || {};
    this.lastFullAutofillSnapshot = fullSnapshot;
    let snapshot = { ...fullSnapshot };
    return delete snapshot.education,
      delete snapshot.employment,
      snapshot
  }
  async getSubmitSnapshot() {
    let fullSnapshot = (0, _rules.getFormSnapshot)(this.activeSurface.root) || {};
    this.lastFullSubmitSnapshot = fullSnapshot;
    let snapshot = { ...fullSnapshot };
    return delete snapshot.education,
      delete snapshot.employment,
      snapshot
  }
  getAdditionalAutofillSnapshotData(_formRules) {
    return this.extractEducationEmploymentAdditional(this.lastFullAutofillSnapshot)
  }
  getAdditionalSubmitSnapshotData() {
    return this.extractEducationEmploymentAdditional(this.lastFullSubmitSnapshot)
  }
  isResumeUploadOnlyPage(rules) {
    if ("regular" !== this.activeSurface.mode) return false;
    let hasResumeUpload = !!this.activeSurface.root.querySelector('input[type="file"]')
      || !!this.activeSurface.root.querySelector(".jd-dropzone");
    return !!hasResumeUpload && 0 === rules.length
  }
  async tryFillSignIn() {
    if (console.debug(
      "[JobDiva] sign-in surface check",
      { foundSignIn: !!(0, _signinCredentials.findJobdivaSignInFields)() }
    ),
      (0, _signinCredentials.findJobdivaSignInFields)()) {
      this.progressTracker.clear(), this.taskQueue.clear();
      let[autofillInfo, signupInfo] = await Promise.all([
          (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo(),
          (0, _workdaySignupInfo.getWorkdaySignupInformation)().catch(() => null)
        ]),
        registrationEmail = (0, _autofillSignupInformation.resolveSignupRegistrationEmail)(autofillInfo),
        password = signupInfo?.password ?? "",
        fillResult = await (0, _signinCredentials.fillJobdivaSignInCredentials)({ email: registrationEmail, password: password });
      for (let role of (console.info(
        "[JobDiva] sign-in credential fill",
        JSON.stringify({
          hasRegistrationEmail: !!registrationEmail,
          hasLocalPassword: !!password,
          foundForm: fillResult.foundForm,
          filledRoles: fillResult.filledRoles,
          skippedExistingRoles: fillResult.skippedExistingRoles,
          rejectedRoles: fillResult.rejectedRoles
        })
      ),
        this.progressTracker.setFieldsRequiredStatus([{ label: "Email", required: true }, { label: "Password", required: true }]),
        ["email", "password"])) {
        let fieldLabel = "email" === role ? "Email" : "Password";
        fillResult.filledRoles.includes(role) || fillResult.skippedExistingRoles.includes(role)
          ? this.progressTracker.updateFilledProgress(fieldLabel)
          : this.progressTracker.updateMissedProgress(fieldLabel)
      }
      return this.finalizeFillForm()
    }
    return null
  }
  async doFillForm(fromAgent = false) {
    this.activeSurface = this.detectActiveSurface() || { mode: "regular", root: document.body };
    let signInResult = await this.tryFillSignIn();
    if (null !== signInResult) return signInResult;
    await this.initializeFillForm();
    let surface = this.detectActiveSurface(),
      signInRetryResult = await this.tryFillSignIn();
    if (null !== signInRetryResult) return signInRetryResult;
    if (!surface) return this.abortInactiveSurface();
    this.activeSurface = surface;
    let pageUrl = window.location.href,
      rules = await this.extractAndPrepareFormRules();
    if (!this.isCurrentSurface(surface, pageUrl, rules)) return this.abortInactiveSurface();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let isSignupPage = "undefined" != typeof window && /^#\/signup(?:[/?]|$)/i.test(window.location.hash),
      signupInfo = isSignupPage ? await (0, _workdaySignupInfo.getWorkdaySignupInformation)().catch(() => null) : null,
      passwordResults = isSignupPage
        ? await (0, _signupPassword.fillJobdivaSignupPasswords)({ root: this.activeSurface.root, password: signupInfo?.password ?? "" })
        : [];
    for (let passwordResult of passwordResults)
      this.progressTracker.updateFieldRequiredStatus({ label: passwordResult.label, required: passwordResult.required }),
        passwordResult.filled
          ? this.progressTracker.updateFilledProgress(passwordResult.label)
          : this.progressTracker.updateMissedProgress(passwordResult.label);
    if (!this.isCurrentSurface(surface, pageUrl, rules)) return this.abortInactiveSurface();
    if (0 === rules.length) {
      if (passwordResults.length > 0) return this.finalizeFillForm();
      let hasResumeUpload = this.isResumeUploadOnlyPage(rules);
      return (console.warn("[jobdiva] skip fill-v2: no extracted rules", {
        surfaceMode: this.activeSurface.mode,
        hasFormLayout: !!this.activeSurface.root.querySelector(".jd-form-layout"),
        hasRegistrationCard: !!this.activeSurface.root.querySelector(".jd-reg-title, .jd-reg-card"),
        hasResumeUpload: hasResumeUpload
      }),
        hasResumeUpload)
        ? (await this.handleResumeUpload(),
          await this.fillCoverLetterFields(),
          await this.executeSiteSpecificSteps(rules),
          this.isCurrentSurface(surface, pageUrl, rules))
          ? this.finalizeFillForm()
          : this.abortInactiveSurface()
        : ((0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
          _http.CUSTOM_ERROR_CODES.NO_ELEMENTS)
    }
    if (await this.handleResumeUpload(),
      !this.isCurrentSurface(surface, pageUrl, rules))
      return this.abortInactiveSurface();
    let answerResult = await this.fetchFormAnswers(rules, fromAgent);
    return "string" == typeof answerResult
      ? (console.warn("[jobdiva fillForm] early return due to string answer:", answerResult),
        answerResult)
      : this.isCurrentSurface(surface, pageUrl, rules)
        && (await this.fillRegularFields(rules),
          this.isCurrentSurface(surface, pageUrl, rules)
            && (await this.fillEducationAndEmployment(rules),
              this.isCurrentSurface(surface, pageUrl, rules)
                && (await this.fillCoverLetterFields(),
                  await this.executeSiteSpecificSteps(rules),
                  this.isCurrentSurface(surface, pageUrl, rules))))
        ? this.finalizeFillForm()
        : this.abortInactiveSurface()
  }
  submitApplication() {
    this.getActiveSubmitButton()?.click()
  }
  constructor(...args) {
    super(...args),
      this.activeSurface = { mode: "regular", root: document.body },
      this.lastFullAutofillSnapshot = null,
      this.lastFullSubmitSnapshot = null
  }
}
