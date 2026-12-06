var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Dayforce", () => Dayforce),
  parcelHelpers.export(
    exports,
    "dedupeDayforceFieldStatus",
    () => _rules.dedupeDayforceFieldStatus
  );
var _messaging = require("@plasmohq/messaging"),
  _autofillSignupInformation = require("~api/autofill-signup-information"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _workdaySignupInfo = require("~store/workday-signup-info"),
  _agreements = require("./agreements"),
  _auth = require("./auth"),
  _answer = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules");
let RESUME_LABEL = "Resume/CV",
  COVER_LETTER_LABEL = "Cover Letter";
function logExperienceDiagnostics(stage, rules, answer, extra = {}) {
  console.info(`[Dayforce][ExperienceDiagnostics] ${JSON.stringify({
    stage: stage,
    ruleCount: rules?.length ?? null,
    sections: Object.entries(_rules.DAYFORCE_SECTIONS)
      .map(([sectionKey, section]) => {
        let sectionAnswer = answer?.[sectionKey],
          rows = Array.from(document?.querySelectorAll?.(section.rowSelector) ?? []);
        return {
          key: sectionKey,
          ruleCount: rules?.filter(rule => rule.type === section.type).length ?? null,
          answerType: null == sectionAnswer ? "missing" : Array.isArray(sectionAnswer) ? "array" : typeof sectionAnswer,
          answerCount: Array.isArray(sectionAnswer) ? sectionAnswer.length : null,
          containerCount: document?.querySelectorAll?.(section.containerSelector)?.length ?? null,
          addButtonCount: document?.querySelectorAll?.(section.addButtonSelector)?.length ?? null,
          rowCount: rows.length,
          rowFieldKeys: rows.map(row => section.fields.filter(field => row.querySelector(field.selector)).map(matchedField => matchedField.key))
        }
      }),
    ...extra
  })}`)
}
class Dayforce extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, value) => (0, _operations.fillDayforceTextField)(rule, value),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: (rule, value) => (0, _operations.fillDayforceDateField)(rule, value),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, value) => (0, _operations.fillDayforceSelectField)(rule, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.DROPDOWN]: {
        handler: (rule, value) => (0, _operations.fillDayforceDropdownField)(rule, value, this.answer?.regular?.Country),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, value) => (0, _operations.fillDayforceCheckboxField)(rule, value),
        options: { expectArray: true }
      }
    }
  }
  async doFillForm(fromAgent = false) {
    if ((0, _auth.getDayforceAuthPageMode)()) return await this.fillAuthForm(fromAgent);
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    logExperienceDiagnostics("initial-rules", rules),
      this.progressTracker.setFieldsRequiredStatus(rules);
    let fetchError = await this.fetchFormAnswers(rules, fromAgent);
    if (logExperienceDiagnostics(
      "answers-fetched",
      rules,
      this.answer,
      { requestReturnedError: "string" == typeof fetchError }
    ),
      "string" == typeof fetchError)
      return fetchError;
    logExperienceDiagnostics("resume-gate-start", rules, this.answer);
    let resumeUploaded = await this.uploadResumeBeforeRegularFields();
    logExperienceDiagnostics(
      "resume-gate-result",
      rules,
      this.answer,
      { resumeUploaded: resumeUploaded, stopsBeforeExperienceFill: false }
    );
    let educationCount = this.answer.education?.length ?? 0,
      workExperienceCount = this.answer.workExperience?.length ?? 0;
    console.info(
      "[Dayforce][CompositeSections] reconciling after resume upload",
      { educationCount: educationCount, workExperienceCount: workExperienceCount }
    ),
      await (0, _operations.initializeDayforceCompositeSections)(educationCount, workExperienceCount),
      console.info(
        "[Dayforce][CompositeSections] reconciliation completed",
        { educationCount: educationCount, workExperienceCount: workExperienceCount }
      ),
      await this.fillRegularFields(rules);
    let initialRuleCount = rules.length;
    console.info(
      "[Dayforce][ConditionalFields] starting dynamic rule re-scan",
      { initialRuleCount: initialRuleCount }
    );
    let comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return "string" == typeof comboResult
      ? (logExperienceDiagnostics(
        "dynamic-rescan-failed",
        rules,
        this.answer,
        { stopsBeforeExperienceFill: true }
      ),
        comboResult)
      : (logExperienceDiagnostics("dynamic-rescan-completed", rules = comboResult, this.answer),
        console.info(
          "[Dayforce][ConditionalFields] completed dynamic rule re-scan",
          { initialRuleCount: initialRuleCount, totalRuleCount: comboResult.length }
        ),
        await this.fillEducationAndEmployment(rules),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        await this.finalizeFillForm())
  }
  async fillAuthForm(fromAgent) {
    await this.initializeFillForm(),
      this.answer = { education: [], workExperience: [], skills: [], regular: {} },
      this.timeTrace.requestStartTime = 0,
      this.timeTrace.fillStartTime = 0;
    let nameRules = (0, _auth.getDayforceAuthNameRules)();
    if ("register" === (0, _auth.getDayforceAuthPageMode)() && 2 !== nameRules.length)
      return "Dayforce registration form is not ready. Please wait for the name fields and try again.";
    this.progressTracker.setFieldsRequiredStatus(nameRules);
    let[autofillInfo, signupInfo] = await Promise.all([
      (0, _messaging.sendToBackground)({ name: "getAutofillInfo", body: { forceRefresh: true } }).catch(() => null),
      (0, _workdaySignupInfo.getWorkdaySignupInformation)().catch(() => null)
    ]);
    (0, _cancellation.checkpoint)();
    let credentialResult = await (0, _auth.fillDayforceAuthCredentials)({
      email: (0, _autofillSignupInformation.resolveSignupRegistrationEmail)(autofillInfo),
      password: signupInfo?.password ?? ""
    });
    if (!credentialResult.foundForm)
      return "Dayforce account form is not ready. Please wait for the form and try again.";
    let roleLabels = {
      email: "Email",
      confirmEmail: "Confirm Email Address",
      password: "Password",
      confirmPassword: "Confirm Password"
    };
    for (let role of credentialResult.foundRoles) {
      let roleLabel = roleLabels[role];
      this.progressTracker.updateFieldRequiredStatus({ label: roleLabel, required: true }),
        credentialResult.filledRoles.includes(role) || credentialResult.skippedExistingRoles.includes(role)
          ? this.progressTracker.updateFilledProgress(roleLabel)
          : this.progressTracker.updateMissedProgress(roleLabel)
    }
    if (nameRules.length > 0) {
      let fetchError = await this.fetchFormAnswers(nameRules, fromAgent);
      if ("string" == typeof fetchError) return fetchError;
      (0, _cancellation.checkpoint)(),
        await this.fillRegularFields(nameRules)
    }
    if ("register" === (0, _auth.getDayforceAuthPageMode)()) {
      (0, _cancellation.checkpoint)();
      let agreementLabel = "Privacy Statement and Terms of Use";
      this.progressTracker.updateFieldRequiredStatus({ label: agreementLabel, required: true });
      let agreementsAccepted = await (0, _agreements.acceptDayforceRegistrationAgreements)();
      (0, _cancellation.checkpoint)(),
        agreementsAccepted
          ? this.progressTracker.updateFilledProgress(agreementLabel)
          : this.progressTracker.updateMissedProgress(agreementLabel)
    }
    return await this.finalizeFillForm()
  }
  async extractFormRules() {
    return (0, _auth.getDayforceAuthPageMode)() ? (0, _auth.getDayforceAuthNameRules)() : await (0, _rules.getRules)()
  }
  getSiteName() {
    return "dayforce"
  }
  async fetchFormAnswers(rules, fromAgent) {
    let answerResult = await this.requestFormAnswers((0, _answer.prepareDayforceAnswerRequestRules)(rules), fromAgent);
    if ("string" == typeof answerResult) return answerResult;
    answerResult && (this.answer = answerResult)
  }
  async uploadResumeBeforeRegularFields() {
    (0, _cancellation.updateCurrentField)(RESUME_LABEL),
      console.info("[Dayforce][UploadTask] starting", { label: RESUME_LABEL });
    try {
      let completed = await (0, _cancellation.withSkip)(() => (0, _operations.uploadResume)(
        this.resumeInfo,
        this.disableUploadResume,
        this.progressTracker.updateFieldRequiredStatus,
        this.progressTracker.updateFilledProgress,
        this.progressTracker.updateMissedProgress
      ));
      return console.info("[Dayforce][UploadTask] completed", { label: RESUME_LABEL, completed: completed }),
        completed
    } catch (error) {
      if (error instanceof _cancellation.SkippedError)
        return console.info("[Dayforce][UploadTask] skipped", { label: RESUME_LABEL }),
          this.progressTracker.updateMissedProgress(RESUME_LABEL),
          true;
      throw error
    } finally {
      (0, _cancellation.updateCurrentField)(null)
    }
  }
  async handleResumeUpload() {
    await this.uploadResumeBeforeRegularFields()
  }
  async fillEducationAndEmployment(_formRules) {
    await this.fillConfiguredSectionWithSkip(
      _rules.DAYFORCE_SECTIONS.education,
      this.answer.education || []
    ),
      await this.fillConfiguredSectionWithSkip(
        _rules.DAYFORCE_SECTIONS.workExperience,
        this.answer.workExperience || []
      )
  }
  async fillConfiguredSectionWithSkip(section, records) {
    (0, _cancellation.updateCurrentField)(section.label),
      logExperienceDiagnostics(
        "section-fill-start",
        null,
        this.answer,
        { sectionType: section.type, recordCount: records.length }
      );
    try {
      let fillResult = await (0, _cancellation.withSkip)(() => (0, _operations.fillConfiguredSection)(
          section,
          records,
          { onSectionResultChanged: this.progressTracker.updateSectionResult }
        )),
        committed = false !== fillResult && (0, _operations.isDayforceConfiguredSectionFilled)(section, records);
      logExperienceDiagnostics("section-fill-completed", null, this.answer, {
        sectionType: section.type,
        recordCount: records.length,
        committed: committed
      }),
        committed && this.progressTracker.updateFilledProgress(section.label)
    } catch (error) {
      if (error instanceof _cancellation.SkippedError) {
        logExperienceDiagnostics(
          "section-fill-skipped",
          null,
          this.answer,
          { sectionType: section.type, reason: "user-skipped" }
        ),
          this.progressTracker.updateMissedProgress(section.label);
        return
      }
      throw logExperienceDiagnostics("section-fill-failed", null, this.answer, {
        sectionType: section.type,
        reason: error instanceof Error ? error.name : typeof error
      }),
        error
    } finally {
      (0, _cancellation.updateCurrentField)(null)
    }
  }
  async executeSiteSpecificSteps(rules) {
    (0, _operations.syncCoverLetterRequiredStatus)(this.progressTracker.replaceFieldRequiredStatus),
      await this.uploadCoverLetterWithSkip(),
      await this.bindSubmitButtonTracking(rules)
  }
  async uploadCoverLetterWithSkip() {
    (0, _cancellation.updateCurrentField)(COVER_LETTER_LABEL),
      console.info("[Dayforce][UploadTask] starting", { label: COVER_LETTER_LABEL });
    try {
      await (0, _cancellation.withSkip)(() => (0, _operations.uploadCoverLetter)(
        this.coverLetter,
        this.progressTracker.replaceFieldRequiredStatus,
        this.progressTracker.updateFilledProgress,
        this.progressTracker.updateMissedProgress
      )),
        console.info("[Dayforce][UploadTask] completed", { label: COVER_LETTER_LABEL })
    } catch (error) {
      if (error instanceof _cancellation.SkippedError) {
        let coverLetterStatus = (0, _operations.getDayforceCoverLetterStatus)();
        console.info(
          "[Dayforce][UploadTask] skipped",
          { label: COVER_LETTER_LABEL, status: coverLetterStatus }
        ),
          coverLetterStatus
            && this.progressTracker.replaceFieldRequiredStatus({
              label: COVER_LETTER_LABEL,
              required: "required" === coverLetterStatus,
              type: "file"
            }),
          "required" === coverLetterStatus && this.progressTracker.updateMissedProgress(COVER_LETTER_LABEL);
        return
      }
      throw error
    } finally {
      (0, _cancellation.updateCurrentField)(null)
    }
  }
  async checkCoverLetter() {
    this.bindCoverLetterStatusObserver(),
      this.syncCoverLetterStatus(true)
  }
  syncCoverLetterStatus(force = false) {
    let status = (0, _operations.getDayforceCoverLetterStatus)();
    (force || status !== this.lastCoverLetterStatus)
      && (this.lastCoverLetterStatus = status,
        console.info("[Dayforce][CoverLetter] detection status changed", { status: status }),
        (0, _dom.postCoverLetterStatus)(status))
  }
  scheduleCoverLetterStatusSync(force = false) {
    this.coverLetterStatusTimer && window.clearTimeout(this.coverLetterStatusTimer),
      this.coverLetterStatusTimer = window.setTimeout(() => {
        this.syncCoverLetterStatus(force)
      }, 150)
  }
  bindCoverLetterStatusObserver() {
    if (this.coverLetterStatusObserver) {
      this.scheduleCoverLetterStatusSync(true);
      return
    }
    let observerRoot = document.body || document.documentElement;
    if (!observerRoot) {
      this.syncCoverLetterStatus(true);
      return
    }
    this.coverLetterStatusObserver = new MutationObserver(mutations => {
      let hasCoverLetterMutation = mutations.some(mutation => {
        let target = mutation.target;
        return !!(target instanceof Element && isCoverLetterRelatedElement(target))
          || [...mutation.addedNodes, ...mutation.removedNodes].some(node => node instanceof Element && isCoverLetterRelatedElement(node))
      });
      hasCoverLetterMutation && this.scheduleCoverLetterStatusSync()
    }),
      this.coverLetterStatusObserver.observe(observerRoot, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "style", "hidden", "aria-hidden", "aria-required", "required", "test-id"]
      }),
      this.scheduleCoverLetterStatusSync(true)
  }
  getSubmitButtonSelector() {
    return './/button[@test-id="application-next-step"] | .//button[@test-id="application-submit"]'
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    return (0, _rules.resolveDayforceSubmitButtonFromTarget)(target)
  }
  async getAutofillSnapshot(rules) {
    return this.lastEducationEmploymentAutofillSnapshot = (0, _rules.getDayforceEducationEmploymentSnapshot)(),
      (0, _rules.getDayforceNormalFormSnapshot)(rules)
  }
  async getSubmitSnapshot() {
    return this.lastEducationEmploymentSubmitSnapshot = (0, _rules.getDayforceEducationEmploymentSnapshot)(),
      (0, _rules.getDayforceNormalFormSnapshot)()
  }
  getAdditionalAutofillSnapshotData() {
    return this.lastEducationEmploymentAutofillSnapshot
  }
  getAdditionalSubmitSnapshotData() {
    return this.lastEducationEmploymentSubmitSnapshot
  }
  submitApplication() {
    (0, _auth.getDayforceAuthPageMode)() || _rules.getSubmitButton()?.click()
  }
  constructor(...args) {
    super(...args),
      this.hasComboQuestions = true,
      this.coverLetterStatusObserver = null,
      this.coverLetterStatusTimer = null,
      this.lastCoverLetterStatus = null,
      this.lastEducationEmploymentAutofillSnapshot = {},
      this.lastEducationEmploymentSubmitSnapshot = {},
      this.formatAnswer = answer => (0, _answer.formatAnswer)(answer, { profileData: { country: answer.country } })
  }
}
function isCoverLetterRelatedElement(element) {
  return element.matches('section[test-id="cover-letter-upload-section"]')
    || element.matches("#jobPostingApplication_files_coverLetter")
    || element.matches(".ant-upload-list")
    || !!element.closest('section[test-id="cover-letter-upload-section"]')
    || !!element.querySelector('section[test-id="cover-letter-upload-section"]')
}
