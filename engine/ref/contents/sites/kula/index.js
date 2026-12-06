var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Kula", () => Kula);
var _companyClientSearch = require("./company-client-search"),
  _companySearchDom = require("./company-search-dom"),
  _cancellation = require("~contents/methods/cancellation"),
  _messaging = require("@plasmohq/messaging"),
  _educationClientSearch = require("./education-client-search"),
  _educationSearchDom = require("./education-search-dom"),
  _locationClientSearch = require("./location-client-search"),
  _locationSearchDom = require("./location-search-dom"),
  _dom = require("~contents/methods/dom"),
  _answer = require("~contents/methods/answer"),
  _baseFiller = require("~contents/sites/base-filler"),
  _dom2 = require("~core/dom"),
  _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _answer2 = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules");
class Kula extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, answerValue) => {
          let text = Array.isArray(answerValue) ? answerValue[0] || "" : answerValue || "",
            label = rule.label?.toLowerCase() || "";
          return label.includes("phone")
            ? (0, _operations.fillPhoneField)(rule, text)
            : (0, _operations.fillInputTextField)(rule.$input, text)
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: (rule, answerValue) => {
          let dateText = Array.isArray(answerValue) ? answerValue[0] || "" : answerValue || "";
          return (0, _operations.fillInputTextField)(rule.$input, dateText)
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.NUMBER]: {
        handler: (rule, answerValue) => (0, _operations.fillInputTextField)(
          rule.$input,
          String(Array.isArray(answerValue) ? answerValue[0] ?? "" : answerValue ?? "")
        ),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, answerValues) => (0, _operations.fillSelectField)(rule, answerValues),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SEARCH]: {
        handler: (rule, answerValues) => (0, _operations.fillSearchField)(rule, answerValues),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answerValues) => (0, _operations.fillCheckboxField)(rule, answerValues),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answerValues) => (0, _operations.fillRadioGroupField)(rule, answerValues),
        options: { expectArray: true }
      }
    }
  }
  getSiteName() {
    return "kula"
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer)
  }
  async runPreFillForm() {
    await (0, _operations.preFillForm)()
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getKulaCoverLetterStatus)())
  }
  async extractFormRules() {
    return await (0, _rules.getRules)()
  }
  async handleResumeUpload() {
    !this.disableUploadResume && this.resumeInfo
      ? (this.taskQueue.add(async() => {
        await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress,
          this.progressTracker.updateMissedProgress
        )
      }),
        await this.taskQueue.run(),
        await (0, _delay.delay)(400))
      : this.progressTracker.updateMissedProgress("Resume/CV"),
      this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName
        ? (this.taskQueue.add(async() => {
          await (0, _operations.uploadCoverLetter)(
            {
              coverLetterId: this.coverLetter.coverLetterId,
              coverLetterName: this.coverLetter.coverLetterName,
              markdown: this.coverLetter.markdown,
              useLegacyDownload: this.coverLetter.useLegacyDownload
            },
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress,
            this.progressTracker.updateMissedProgress
          )
        }),
          await this.taskQueue.run(),
          await (0, _delay.delay)(400))
        : this.progressTracker.updateMissedProgress("Cover Letter")
  }
  async fillRegularFields(rules) {
    let operationConfig = { ...this.operationConfig };
    for (let fieldType of [_enums.FIELD_TYPE.TEXT, _enums.FIELD_TYPE.SEARCH, _enums.FIELD_TYPE.SELECT]) {
      let originalHandler = operationConfig[fieldType];
      operationConfig[fieldType] = async(rule, answerRecord, shouldTrackProgress) => {
        let locationFieldType = (0, _locationClientSearch.classifyKulaLocationField)(rule);
        if (!locationFieldType) return originalHandler?.(rule, answerRecord, shouldTrackProgress);
        let result = await (0, _cancellation.withSkip)(() => (0, _locationClientSearch.resolveKulaLocationField)(rule.$input, answerRecord, locationFieldType, {
          requestStep: async stepRequest => await (0, _messaging.sendToBackground)({ name: "resolveAutofillClientSearchStep", body: stepRequest }),
          captureCandidates: _locationSearchDom.captureKulaLocationCandidates,
          readCurrentCandidates: _locationSearchDom.readKulaLocationCandidates,
          commitCandidate: _locationSearchDom.commitKulaLocationCandidate,
          clearSearch: _locationSearchDom.clearKulaLocationSearch
        }));
        return result.success && result.selected
          ? answerRecord[rule.label] = result.selected.text
          : console.warn(
            "[Kula][Address] client-search-failed",
            { reason: result.failureReason, rounds: result.rounds }
          ),
          result.success
      }
    }
    let operations = [...(0, _answer.getRegularOperations)(rules, this.answer.regular, operationConfig)];
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run()
  }
  async fillEducationAndEmployment(_formRules) {
    let educationCount = this.answer.education?.length ?? 0;
    if (educationCount > 0) {
      let existingEducationCount = document.querySelectorAll('div[data-test-id="education"]').length;
      for (let i = existingEducationCount; i < educationCount; i++) {
        let addButton = (0, _operations.getKulaSectionAddButton)("Education");
        addButton && (addButton.click(), await (0, _delay.delay)(500))
      }
      let educationRules = await (0, _rules.getEducationRules)();
      (0, _dom2.setSectionResultFocusRules)("education", educationRules),
        console.debug("[Autofill][kula][section-results] registered", {
          type: "education",
          records: educationRules.length,
          fields: educationRules.reduce((total, rule) => total + (rule.children?.length ?? 0), 0)
        });
      let hasEducationFailure = false,
        educationOperationConfig = { ...this.operationConfig };
      for (let fieldType of [_enums.FIELD_TYPE.TEXT, _enums.FIELD_TYPE.SEARCH, _enums.FIELD_TYPE.SELECT]) {
        let originalHandler = educationOperationConfig[fieldType];
        educationOperationConfig[fieldType] = async(rule, answerRecord, shouldTrackProgress) => {
          let educationFieldType = (0, _educationClientSearch.classifyKulaEducationField)(rule);
          if (!educationFieldType) return originalHandler?.(rule, answerRecord, shouldTrackProgress);
          let result = await (0, _cancellation.withSkip)(() => (0, _educationClientSearch.resolveKulaEducationField)(rule.$input, answerRecord, educationFieldType, {
            requestStep: async stepRequest => await (0, _messaging.sendToBackground)({ name: "resolveAutofillClientSearchStep", body: stepRequest }),
            captureCandidates: _educationSearchDom.captureKulaEducationCandidates,
            readCurrentCandidates: _educationSearchDom.readKulaEducationCandidates,
            commitCandidate: _educationSearchDom.commitKulaEducationCandidate,
            clearSearch: _educationSearchDom.clearKulaEducationSearch
          }));
          return result.success && result.selected
            ? answerRecord[rule.label] = result.selected.text
            : (hasEducationFailure = true,
              console.warn("[Kula][Education] client-search-failed", {
                fieldType: educationFieldType,
                reason: result.failureReason,
                rounds: result.rounds
              })),
            result.success
        }
      }
      let educationProgressCallbacks = (0, _answer.sectionProgressCallbacks)("Education", this.progressTracker),
        educationOperations = (0, _answer.getEducationOperations)(educationRules, this.answer.education, educationOperationConfig, undefined, {
          ...educationProgressCallbacks,
          onCompleted: () => hasEducationFailure
            ? this.progressTracker.updateMissedProgress("Education")
            : educationProgressCallbacks.onCompleted?.()
        });
      for (let operation of educationOperations) this.taskQueue.add(operation);
      await this.taskQueue.run()
    }
    let experienceCount = this.answer.workExperience?.length ?? 0;
    if (experienceCount > 0) {
      let existingExperienceCount = document.querySelectorAll('div[data-test-id="experience"]').length;
      for (let i = existingExperienceCount; i < experienceCount; i++) {
        let addButton = (0, _operations.getKulaSectionAddButton)("Experience");
        addButton && (addButton.click(), await (0, _delay.delay)(500))
      }
      let experienceRules = await (0, _rules.getExperienceRules)();
      (0, _dom2.setSectionResultFocusRules)("employment", experienceRules),
        console.debug("[Autofill][kula][section-results] registered", {
          type: "employment",
          records: experienceRules.length,
          fields: experienceRules.reduce((total, rule) => total + (rule.children?.length ?? 0), 0)
        });
      let experienceOperationConfig = { ...this.operationConfig },
        hasExperienceFailure = false;
      for (let fieldType of [_enums.FIELD_TYPE.TEXT, _enums.FIELD_TYPE.SEARCH, _enums.FIELD_TYPE.SELECT]) {
        let originalHandler = experienceOperationConfig[fieldType];
        experienceOperationConfig[fieldType] = async(rule, answerRecord, shouldTrackProgress) => {
          if (!(0, _companyClientSearch.classifyKulaCompanyField)(rule)) return originalHandler?.(rule, answerRecord, shouldTrackProgress);
          let result = await (0, _cancellation.withSkip)(() => (0, _companyClientSearch.resolveKulaCompanyField)(rule.$input, answerRecord, {
            captureCandidates: _companySearchDom.captureKulaCompanyCandidates,
            commitCandidate: _companySearchDom.commitKulaCompanyCandidate,
            clearSearch: _companySearchDom.clearKulaCompanySearch
          }));
          return result.success && result.selected
            ? answerRecord[rule.label] = result.selected.text
            : (hasExperienceFailure = true,
              console.warn(
                "[Kula][Company] local-fill-failed",
                { reason: result.failureReason, rounds: result.rounds }
              )),
            result.success
        }
      }
      let experienceProgressCallbacks = (0, _answer.sectionProgressCallbacks)("Experience", this.progressTracker),
        experienceOperations = (0, _answer.getEmploymentOperations)(experienceRules, this.answer.workExperience, experienceOperationConfig, undefined, {
          ...experienceProgressCallbacks,
          onCompleted: () => hasExperienceFailure
            ? this.progressTracker.updateMissedProgress("Experience")
            : experienceProgressCallbacks.onCompleted?.()
        });
      for (let operation of experienceOperations) this.taskQueue.add(operation);
      await this.taskQueue.run()
    }
  }
  async getAutofillSnapshot() {
    let snapshot = (0, _rules.getFormSnapshot)();
    return snapshot
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  getSubmitButtonSelector() {
    return '//button[@data-testid="apply-button"]'
  }
  submitApplication() {
    let submitButton = Array.from(document.querySelectorAll("button"))
      .find(button => /apply for this position|submit/i.test(button.textContent || ""));
    submitButton && submitButton.click()
  }
  async doFillForm(fromAgent = false) {
    return super.doFillForm(fromAgent)
  }
}
