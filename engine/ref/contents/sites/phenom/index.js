var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Phenom", () => Phenom);
var _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _track = require("~contents/methods/track"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _http = require("~enums/http"),
  _answer = require("./answer"),
  _coverLetterDetection = require("./cover-letter-detection"),
  _educationOperation = require("./education-operation"),
  _optionResolveRollout = require("../option-resolve-rollout"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _style = require("./style");
let phenomSchoolClientSearchHandlers = {
  requestStep: async requestBody => await (0, _messaging.sendToBackground)({ name: "resolveAutofillClientSearchStep", body: requestBody }),
  captureCandidates: _operations.capturePhenomSchoolCandidates,
  commitCandidate: async(input, candidate, searchInput, candidateValue) => (0, _operations.fillResolvedPhenomSchoolField)(
    input,
    candidate.text,
    searchInput,
    candidateValue
  )
};
function isSchoolLabel(label) {
  return ["school", "school name", "schoolname", "school or university"].includes(label.trim().replace(/\s+/g, " ").toLowerCase())
}
function hasNonBlankValue(value) {
  return Array.isArray(value) ? value.some(item => String(item ?? "").trim().length > 0) : String(value ?? "").trim().length > 0
}
class Phenom extends _baseFiller.BaseFiller {
  constructor() {
    if (super(),
      this.hasComboQuestions = true,
      this.didUploadResumeSuccessfully = false,
      this.resumeParserReady = true,
      this.didUploadCoverLetterSuccessfully = false,
      this.didMissResolvedSchool = false,
      this.coverLetterCheckVersion = 0,
      this.coverLetterCheckTimer = null,
      this.checkCoverLetterEventHandler = () => {
        this.checkCoverLetter()
      },
      this.checkCoverLetterAfterContinueHandler = event => {
        let actionElement = event.target instanceof Element ? event.target.closest("button, input[type='submit'], a, [role='button']") : null;
        actionElement
          && (0,
            _coverLetterDetection.shouldScheduleCoverLetterCheckForAction)({
            text: actionElement.textContent,
            id: actionElement.id,
            ariaLabel: actionElement.getAttribute("aria-label")
          })
          && this.scheduleCoverLetterCheck()
      },
      this.formatAnswer = _answer.formatAnswer,
      "undefined" == typeof document)
      return;
    (0, _style.injectPhenomApplyPageLayoutFix)(),
      document.addEventListener("CheckAgentCoverLetter", this.checkCoverLetterEventHandler),
      document.addEventListener("click", this.checkCoverLetterAfterContinueHandler, true),
      this.scheduleCoverLetterCheck()
  }
  async runWithLoaderGuard(action, settleTimeoutMs = 200) {
    let isLoaderIdleBefore = await (0, _operations.waitForPhenomLoaderIdle)();
    if ((0, _cancellation.checkpoint)(), !isLoaderIdleBefore) return false;
    let result = await action(),
      isLoaderIdleAfter = await (0, _operations.waitForPhenomLoaderIdle)(settleTimeoutMs);
    return (0, _cancellation.checkpoint)(), !!isLoaderIdleAfter && result
  }
  isInitialStep() {
    return (0, _rules.isInitialApplicationStep)((0, _rules.getStepInfo)())
  }
  hasResumeInput() {
    return (0, _operations.hasResumeFieldPresence)()
  }
  isSnapshotFieldFilled(field) {
    let fieldValue = field.value;
    if (field.type === _enums.FIELD_TYPE.SELECT) return "string" == typeof fieldValue && fieldValue.trim().length > 0;
    if (Array.isArray(fieldValue)) return fieldValue.some(item => String(item ?? "").trim().length > 0);
    if ("string" == typeof fieldValue) return fieldValue.trim().length > 0;
    if (null != fieldValue) return true;
    let fieldText = field.text;
    return "string" == typeof fieldText && fieldText.trim().length > 0
  }
  reconcileFilledProgressFromSnapshot() {
    let snapshot = (0, _rules.getFormSnapshot)(),
      fields = Array.isArray(snapshot.fields) ? snapshot.fields : [];
    for (let field of fields) {
      let label = "string" == typeof field.label ? field.label.trim() : "";
      if (!label
        || !this.isSnapshotFieldFilled(field)
        || !(0, _operations.hasPhenomAnswerForSnapshotField)(label, this.answer, field))
        continue;
      let isMissing = this.progressTracker.fieldStatus.missingFields.includes(label),
        isFilled = this.progressTracker.fieldStatus.filledFields.includes(label);
      (isMissing || !isFilled) && this.progressTracker.updateFilledProgress(label)
    }
  }
  hasCiscoEducationSchoolReadback() {
    let snapshot = (0, _rules.getFormSnapshot)(),
      expectedRows = Array.isArray(this.answer?.education) ? this.answer.education.length : 0,
      visibleRows = Array.isArray(snapshot.education) ? snapshot.education : [],
      isCiscoCareers = false;
    if ("string" == typeof snapshot.url) try {
      isCiscoCareers = "careers.cisco.com" === new URL(snapshot.url).hostname
    } catch {
      isCiscoCareers = false
    }
    let isComplete = isCiscoCareers
      && expectedRows > 0
      && visibleRows.length >= expectedRows
      && visibleRows.slice(0, expectedRows)
        .every(row => !!row
          && "object" == typeof row
          && Object.entries(row).some(([key, value]) => isSchoolLabel(key) && hasNonBlankValue(value)));
    return isCiscoCareers
      && console.info("[phenom] Cisco Education progress readback", {
        expectedRows: expectedRows,
        visibleRows: visibleRows.length,
        complete: isComplete
      }),
      isComplete
  }
  hasCoverLetterInput() {
    return (0, _operations.hasCoverLetterFieldPresence)()
  }
  scheduleCoverLetterCheck(delayMs = 300) {
    this.coverLetterCheckTimer && clearTimeout(this.coverLetterCheckTimer),
      this.coverLetterCheckTimer = setTimeout(() => {
        this.coverLetterCheckTimer = null, this.checkCoverLetter()
      }, delayMs)
  }
  syncResumeTrackingField() {
    this.isInitialStep() && this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true })
  }
  syncCoverLetterTrackingField() {
    let coverLetterStatus = (0, _operations.getCoverLetterFieldStatus)();
    coverLetterStatus
      && this.progressTracker.replaceFieldRequiredStatus({
        label: "Cover Letter",
        required: "required" === coverLetterStatus,
        type: "file"
      })
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answers) => {
        let answerValue = answers?.[0];
        if (null != answerValue)
          return this.runWithLoaderGuard(() => (0, _operations.fillPhenomRegularTextField)(rule.$input, String(answerValue), rule.label))
      },
      [_enums.FIELD_TYPE.DATE]: (rule, answers) => {
        let answerValue = answers?.[0], input = rule.$input;
        if ((0, _operations.recordPhenomDateDebug)("handler input", {
          label: rule.label,
          inputId: input.id,
          inputName: input.name,
          preferredFormat: rule.description,
          answerPresent: null != answerValue && "" !== String(answerValue).trim()
        }),
          null != answerValue)
          return this.runWithLoaderGuard(
            async() => {
              let isFilled = await (0, _operations.fillDateField)(rule.$input, String(answerValue), rule.description),
                currentInput = input.isConnected ? input : input.id ? document.getElementById(input.id) : null;
              return (0, _operations.recordPhenomDateDebug)("handler result", {
                label: rule.label,
                inputId: input.id,
                inputName: input.name,
                filled: isFilled,
                inputReacquired: currentInput !== input,
                domValuePresent: "" !== String(currentInput?.value ?? "").trim()
              }),
                isFilled
            },
            0
          )
      },
      [_enums.FIELD_TYPE.SEARCH]: (rule, answers) => {
        let isSchoolRule = (0, _educationOperation.isPhenomSchoolRule)(rule),
          resolvedSchool = (0, _educationOperation.takeResolvedPhenomSchoolValue)(rule);
        if (isSchoolRule && resolvedSchool)
          return this
            .runWithLoaderGuard(() => (0, _operations.fillResolvedPhenomSchoolField)(rule.$input, resolvedSchool))
            .then(isFilled => (true !== isFilled && (this.didMissResolvedSchool = true), isFilled))
            .catch(error => {
              throw this.didMissResolvedSchool = true, error
            });
        let answerValue = answers?.[0];
        if (null == answerValue) {
          isSchoolRule && (this.didMissResolvedSchool = true);
          return
        }
        let fillPromise = this.runWithLoaderGuard(() => isSchoolRule
          ? (0, _operations.fillSearchField)(rule.$input, String(answerValue), { redactValues: true })
          : (0, _operations.fillSearchField)(rule.$input, String(answerValue)));
        return isSchoolRule
          ? fillPromise.then(isFilled => (false === isFilled && (this.didMissResolvedSchool = true), isFilled))
            .catch(error => {
              throw this.didMissResolvedSchool = true, error
            })
          : fillPromise
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, answer) => this.runWithLoaderGuard(() => (0, _operations.fillSelectField)(rule, Array.isArray(answer) ? answer[0] : answer)),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answer) => this.runWithLoaderGuard(() => (0, _operations.fillRadioGroupField)(rule, Array.isArray(answer) ? answer[0] : answer)),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answer) => this.runWithLoaderGuard(() => (0, _operations.fillCheckboxField)(
        rule,
        Array.isArray(answer) ? answer.map(value => String(value)) : [String(answer)]
      ))
    }
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "phenom"
  }
  getElementRulesRequestUrl() {
    return (0, _rules.getPhenomFillRequestUrl)()
  }
  async checkCoverLetter() {
    let checkVersion = ++this.coverLetterCheckVersion;
    await (0, _operations.waitForPhenomLoaderIdle)(150);
    for (let attempt = 0; attempt < 12; attempt += 1) {
      if (checkVersion !== this.coverLetterCheckVersion) return;
      let coverLetterStatus = (0, _operations.getCoverLetterFieldStatus)();
      if (coverLetterStatus) {
        (0, _dom.postCoverLetterStatus)(coverLetterStatus);
        return
      }
      await new Promise(resolve => setTimeout(resolve, 250))
    }
    checkVersion === this.coverLetterCheckVersion && (0, _dom.postCoverLetterStatus)("")
  }
  async handleResumeUpload() {
    let stepInfo = (0, _rules.getStepInfo)();
    if (console.log("[phenom] handleResumeUpload entry", {
      step: stepInfo.step,
      stepName: stepInfo.stepName,
      disableUploadResume: this.disableUploadResume
    }),
      this.didUploadResumeSuccessfully = false,
      this.resumeParserReady = true,
      !this.isInitialStep())
      return;
    let resumeInput = await (0, _operations.waitForResumeFileInput)();
    if ((0, _cancellation.checkpoint)(), !resumeInput) {
      console.log("[phenom] handleResumeUpload skip: no resume input found");
      return
    }
    if (this.disableUploadResume) {
      console.log("[phenom] handleResumeUpload skip: upload disabled"),
        this.syncResumeTrackingField(),
        this.progressTracker.updateMissedProgress("Resume/CV");
      return
    }
    this.taskQueue.add(async() => {
      console.log("[phenom] handleResumeUpload task start");
      let uploadResult = await (0, _operations.uploadResume)(
        this.resumeInfo,
        this.progressTracker.updateFieldRequiredStatus,
        this.progressTracker.updateFilledProgress
      );
      uploadResult.uploaded
        ? (this.didUploadResumeSuccessfully = true,
          this.resumeParserReady = uploadResult.parserReady,
          console.log(
            "[phenom] handleResumeUpload task result: upload succeeded",
            { parserReady: uploadResult.parserReady }
          ))
        : (console.log("[phenom] handleResumeUpload task result: upload failed"),
          this.syncResumeTrackingField(),
          this.progressTracker.updateMissedProgress("Resume/CV"))
    }),
      await this.taskQueue.run()
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm(),
      (0, _cancellation.checkpoint)();
    let isInitialStep = this.isInitialStep(),
      hasResumeInput = isInitialStep && this.hasResumeInput();
    if (await this.handleResumeUpload(),
      (0, _cancellation.checkpoint)(),
      isInitialStep && this.didUploadResumeSuccessfully && !this.resumeParserReady)
      return console.warn("[phenom] skip initial-step form fill because Cisco resume parser did not settle"),
        this.syncResumeTrackingField(),
        this.progressTracker.fieldStatus;
    let rules = await this.extractAndPrepareFormRules();
    if ((0, _cancellation.checkpoint)(),
      this.progressTracker.setFieldsRequiredStatus(rules),
      0 === rules.length)
      return (console.warn(
        "[phenom] skip fill-v2: no extracted rules",
        { initialStep: isInitialStep, hasResumeInput: hasResumeInput }
      ),
        hasResumeInput)
        ? (this.syncResumeTrackingField(),
          this.didUploadResumeSuccessfully
            && !this.progressTracker.fieldStatus.filledFields.includes("Resume/CV")
            && this.progressTracker.updateFilledProgress("Resume/CV"),
          await this.finalizeFillForm())
        : ((0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
          _http.CUSTOM_ERROR_CODES.NO_ELEMENTS);
    hasResumeInput
      && (this.syncResumeTrackingField(),
        this.didUploadResumeSuccessfully
          && !this.progressTracker.fieldStatus.filledFields.includes("Resume/CV")
          && this.progressTracker.updateFilledProgress("Resume/CV")),
      isInitialStep && this.hasCoverLetterInput() && this.syncCoverLetterTrackingField();
    let answerError = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof answerError) return answerError;
    let regularRules = rules.filter(rule => rule.type !== _enums.FIELD_TYPE.EDUCATION && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT);
    await this.fillRegularFields(regularRules);
    let filledPhoneLabels = await this.runWithLoaderGuard(() => (0, _operations.fillPhoneCountryCodeSelectsFromRecord)(this.answer.regular));
    if (Array.isArray(filledPhoneLabels)) for (let label of filledPhoneLabels) this.progressTracker.updateFilledProgress(label);
    this.reconcileFilledProgressFromSnapshot();
    let comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    if ("string" == typeof comboResult) return comboResult;
    rules = comboResult,
      this.reconcileFilledProgressFromSnapshot(),
      await this.fillEducationAndEmployment(rules);
    let consentLabels = await this.runWithLoaderGuard(() => (0, _operations.fillRequiredConsentCheckboxes)());
    if (Array.isArray(consentLabels)) for (let label of consentLabels) this.progressTracker.updateFilledProgress(label);
    return await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps(rules),
      this.reconcileFilledProgressFromSnapshot(),
      await this.finalizeFillForm()
  }
  async fillEducationAndEmployment(rules) {
    let educationContainer = (0, _rules.getArrayContainer)(_enums.FIELD_TYPE.EDUCATION),
      employmentContainer = (0, _rules.getArrayContainer)(_enums.FIELD_TYPE.EMPLOYMENT);
    if (educationContainer
      && Array.isArray(this.answer?.education)
      && this.answer.education.length > 0
      && (this.didMissResolvedSchool = false,
        await (0, _operations.processCompositeBlocks)(
          this.answer.education,
          _enums.FIELD_TYPE.EDUCATION,
          this.operationConfig,
          this.taskQueue,
          async(rule, record, recordIndex) => {
            rule.type === _enums.FIELD_TYPE.DATE
              && (0, _operations.recordPhenomDateDebug)("education answer match", {
                recordIndex: recordIndex,
                label: rule.label,
                exactLabelPresent: Object.prototype.hasOwnProperty.call(record, rule.label),
                recordKeys: Object.keys(record)
              });
            let isSchoolRule = (0, _educationOperation.isPhenomSchoolRule)(rule),
              schoolRecordKey = isSchoolRule ? (0, _educationOperation.getPhenomSchoolRecordKey)(rule, record) : null,
              originalSchoolAnswer = isSchoolRule ? (0, _educationOperation.getPhenomSchoolOriginalAnswer)(rule, record) : "";
            isSchoolRule && !originalSchoolAnswer && (this.didMissResolvedSchool = true);
            let resolvedRecord = "function" == typeof _educationOperation.resolvePhenomEducationClientSearchRecordForRule
                ? await (0,
                  _educationOperation.resolvePhenomEducationClientSearchRecordForRule)(rule, record, recordIndex, {
                  ...phenomSchoolClientSearchHandlers,
                  enabled: _optionResolveRollout.V119_OPTION_RESOLVE_ROLLOUT.phenomEducationSchool
                })
                : await (0, _educationOperation.resolvePhenomEducationRecordForRule)(rule, record, recordIndex, {
                  enabled: _optionResolveRollout.V119_OPTION_RESOLVE_ROLLOUT.phenomEducationSchool,
                  typeProbe: async(input, expectedValue, signal) => {
                    let isConfirmed = await (0, _operations.typePhenomSchoolProbe)(input, expectedValue, signal);
                    if (true !== isConfirmed) throw Error("Phenom school probe was not confirmed")
                  },
                  clearProbe: async(input, signal) => {
                    let isCleared = await (0, _operations.clearPhenomSchoolProbe)(input, signal);
                    if (true !== isCleared) throw Error("Phenom school clear was not confirmed")
                  }
                }),
              resolvedSchoolValue = (0, _educationOperation.getFirstNonblankPhenomSchoolValue)(schoolRecordKey ? resolvedRecord[schoolRecordKey] : undefined);
            return isSchoolRule && originalSchoolAnswer && schoolRecordKey && !resolvedSchoolValue
              ? { ...resolvedRecord, [schoolRecordKey]: originalSchoolAnswer }
              : resolvedRecord
          },
          {
            onSectionResultChanged: this.progressTracker.updateSectionResult,
            onSkipped: () => {
              this.progressTracker.updateMissedProgress("Education")
            },
            onCompleted: () => {
              this.didMissResolvedSchool && !this.hasCiscoEducationSchoolReadback()
                ? this.progressTracker.updateMissedProgress("Education")
                : this.progressTracker.updateFilledProgress("Education")
            }
          }
        )),
      employmentContainer && Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length > 0) {
      let expectedRowCount = this.answer.workExperience.length,
        isCompleted = false,
        isSkipped = false,
        sectionRows = [];
      await (0, _operations.processCompositeBlocks)(
        this.answer.workExperience,
        _enums.FIELD_TYPE.EMPLOYMENT,
        this.operationConfig,
        this.taskQueue,
        undefined,
        {
          onSectionResultChanged: sectionResult => {
            sectionRows = sectionResult.rows,
              this.progressTracker.updateSectionResult(sectionResult)
          },
          onCompleted: () => {
            isCompleted = true
          },
          onSkipped: () => {
            isSkipped = true
          }
        }
      );
      let refreshedEmploymentContainer = (0, _rules.getArrayContainer)(_enums.FIELD_TYPE.EMPLOYMENT),
        isEmploymentComplete = isCompleted
          && !isSkipped
          && refreshedEmploymentContainer
          && (0, _operations.countCompositeSections)(refreshedEmploymentContainer) === expectedRowCount
          && sectionRows.length === expectedRowCount
          && sectionRows.every((row, index) => row.index === index
            && row.fields.some(field => "filled" === field.status)
            && row.fields.every(field => "filled" === field.status || "missed" === field.status && !field.required && !field.value));
      isEmploymentComplete
        ? this.progressTracker.updateFilledProgress("Employment")
        : this.progressTracker.updateMissedProgress("Employment")
    }
  }
  async executeSiteSpecificSteps(rules) {
    let hasCoverLetterInput = this.hasCoverLetterInput();
    hasCoverLetterInput && this.syncCoverLetterTrackingField(),
      this.didUploadCoverLetterSuccessfully = false,
      hasCoverLetterInput
        && this.coverLetter?.coverLetterId
        && this.coverLetter?.coverLetterName
        && (this.taskQueue.add(async() => {
          let isUploaded = await (0, _operations.uploadCoverLetter)(
            {
              coverLetterId: this.coverLetter.coverLetterId,
              coverLetterName: this.coverLetter.coverLetterName,
              markdown: this.coverLetter.markdown,
              useLegacyDownload: this.coverLetter.useLegacyDownload
            },
            this.progressTracker.replaceFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          );
          if (!isUploaded) {
            this.progressTracker.updateMissedProgress("Cover Letter");
            return
          }
          this.didUploadCoverLetterSuccessfully = true
        }),
          await this.taskQueue.run()),
      !hasCoverLetterInput
        || (this.didUploadCoverLetterSuccessfully
          ? this.progressTracker.fieldStatus.filledFields.includes("Cover Letter")
            || this.progressTracker.updateFilledProgress("Cover Letter")
          : this.progressTracker.fieldStatus.missingFields.includes("Cover Letter")
            || this.progressTracker.updateMissedProgress("Cover Letter")),
      await super.executeSiteSpecificSteps(rules)
  }
  async getAutofillSnapshot(_formRules) {
    return (0, _rules.getTrackingFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getTrackingFormSnapshot)()
  }
  getSubmitButtonSelector() {
    return './/form[contains(@class, "rjsf")]//button[@type="submit"] | .//form[contains(@class, "rjsf")]//input[@type="submit"]'
  }
  submitApplication() {
    _operations.getContinueButton()?.click()
  }
}
