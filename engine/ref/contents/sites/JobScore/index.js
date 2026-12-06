var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "JobScore", () => JobScore);
var _answer = require("~contents/methods/answer"),
  _coverLetter = require("~contents/methods/cover-letter"),
  _dom = require("~contents/methods/dom"),
  _track = require("~contents/methods/track"),
  _baseFiller = require("~contents/sites/base-filler"),
  _dom2 = require("~core/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _enums2 = require("~enums"),
  _autofillInfo = require("~store/autofillInfo"),
  _delay = require("~utils/delay"),
  _string = require("~utils/string"),
  _answers = require("./answers"),
  _contactRuleOrder = require("./contact-rule-order"),
  _country = require("./country"),
  _operations = require("./operations"),
  _resumeFlow = require("./resume-flow"),
  _rules = require("./rules");
class JobScore extends _baseFiller.BaseFiller {
  async extractComboQuestionRules() {
    return (0, _coverLetter.markTextCoverLetterRules)(await this.extractFormRules(true))
  }
  async checkCoverLetter() {
    await (0, _operations.preFillForm)();
    let coverLetterRules = await (0, _rules.extractRules)("div.js-section-cover-letter"),
      coverLetterRule = coverLetterRules.find(rule => {
        let input = rule.$input,
          normalizedLabel = rule.label?.toLowerCase().replace(/[^a-z]+/g, " ").trim();
        return input?.name === "cover_letter" || input?.id === "cover_letter" || "cover letter" === normalizedLabel
      });
    if (!coverLetterRule) {
      (0, _dom.postCoverLetterStatus)("");
      return
    }
    (0, _dom.postCoverLetterStatus)(coverLetterRule.required ? "required" : "optional")
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answers) => {
        let firstAnswer = answers?.[0];
        if (rule.label,
          rule.$input.id,
          rule.$input.name,
          rule.$input.closest(".js-section-questions"),
          !firstAnswer) return;
        let isCoverLetterField = "cover_letter" === rule.$input.name
          || "cover_letter" === rule.$input.id
          || rule.label?.toLowerCase().includes("cover letter")
          || null !== rule.$input.closest(".js-section-cover-letter");
        return isCoverLetterField
          ? (0, _operations.fillCoverLetterField)(String(firstAnswer ?? ""))
          : (0, _operations.fillInputTextField)(rule.$input, String(firstAnswer ?? ""))
      },
      [_enums.FIELD_TYPE.NUMBER]: (rule, answers) => (0, _operations.fillInputTextField)(rule.$input, String(answers?.[0] ?? "")),
      [_enums.FIELD_TYPE.SELECT]: (rule, answers) => {
        let input = rule.$input;
        return rule.label,
          input?.id,
          input?.name,
          input?.closest(".js-section-questions"),
          (0, _operations.fillSelectField)(rule, answers)
      },
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answers) => {
        let input = rule.$input;
        return rule.label,
          input?.id,
          input?.name,
          input?.closest(".js-section-questions"),
          (0, _operations.fillCheckboxField)(rule, answers)
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answers) => {
        let input = rule.$input;
        return rule.label,
          input?.id,
          input?.name,
          input?.closest(".js-section-questions"),
          (0, _operations.fillRadioGroupFiled)(rule, answers)
      }
    }
  }
  async fillIframeForm(fromAgent = false) {
    await this.initializeFillForm(),
      (0, _operations.resetFilledElementsForNewRun)();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let answersResult = await this.fetchFormAnswers(rules, fromAgent);
    return "string" == typeof answersResult
      ? answersResult
      : (await this.fillRegularFields(rules),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        (0, _track.postStatus)("filling", this.progressTracker.fieldStatus, this.timeTrace),
        window.top?.postMessage(
          _string.cleanObject({
            type: _enums.MESSAGE_EVENTS.autoFillResultFromIframe,
            data: this.progressTracker.fieldStatus
          }),
          { targetOrigin: "*" }
        ),
        this.progressTracker.generateFinalProgress())
  }
  async extractFormRules(skipExpandSections = false) {
    if (this.isRunningInJobScoreIframe()) return await (0, _rules.extractIframeFormRules)();
    skipExpandSections
      || (await Promise.all([
        (0, _operations.clickSeeButton)('.js-area-container.experience[data-display="preview"] .js-link-edit-area-toggler[data-context="edit-area-data"]'),
        (0, _operations.clickSeeButton)('.js-area-container.education[data-display="preview"] .js-link-edit-area-toggler[data-context="edit-area-data"]')
      ]),
        await (0, _delay.delay)(500));
    let allRules = [],
      contactRules = await (0, _rules.extractRules)("div.js-area-container.contact");
    allRules.push(...contactRules);
    let coverLetterRules = await (0, _rules.extractRules)("div.js-section-cover-letter");
    allRules.push(...coverLetterRules);
    let employmentRules = await (0, _rules.extractEmploymentRules)(".js-area-container.experience[data-display='form']");
    allRules.push(...employmentRules);
    let educationRules = await (0, _rules.extractEducationRules)('.js-area-container.education[data-display="form"]');
    allRules.push(...educationRules);
    let questionRules = await (0, _rules.extractRules)("div.js-section-questions");
    allRules.push(...questionRules);
    let cleanedRules = (0, _operations.cleanRules)(allRules);
    return cleanedRules
  }
  getSiteName() {
    return "jobscore"
  }
  isRunningInIframe() {
    return window.top !== window.self
  }
  isRunningInJobScoreIframe() {
    if (!this.isRunningInIframe()) return false;
    let currentUrl = window.location.href;
    if (currentUrl.startsWith("about:blank") || currentUrl.startsWith("about:")) return false;
    let isJobScoreUrl = currentUrl.includes("jobscore.com") || currentUrl.includes("jobscore.co"),
      hasFormElements = null !== document.querySelector(".js-section-container")
        || null !== document.querySelector("form")
        || null !== document.querySelector(".js-area-container");
    return isJobScoreUrl && hasFormElements
  }
  hasOFCCPIframe() {
    if (this.isRunningInIframe()) return false;
    let iframes = document.getElementsByTagName("iframe");
    for (let iframe of iframes) {
      if (!iframe.src) continue;
      let isOFCCPIframe = iframe.src.includes("ofccp/form?job_id=") && iframe.src.includes("&internal_board=");
      if (isOFCCPIframe) return true
    }
    return false
  }
  hasCrossOriginJobScoreIframe() {
    if (this.isRunningInIframe()) return false;
    let iframes = document.getElementsByTagName("iframe");
    for (let iframe of iframes) {
      if (!iframe.src) continue;
      let isJobScoreIframe = iframe.src.includes("jobscore.com") || iframe.src.includes("jobscore.co");
      if (isJobScoreIframe)
        try {
          let iframeDocument = iframe.contentDocument || iframe.contentWindow?.document;
          if (!iframeDocument) return true
        } catch (error) {
          return true
        }
    }
    return false
  }
  triggerJobScoreIframeFill(fromAgent = false) {
    if (!this.hasCrossOriginJobScoreIframe()) return;
    let iframes = document.getElementsByTagName("iframe");
    for (let iframe of iframes) {
      if (!iframe.src) continue;
      let isJobScoreIframe = iframe.src.includes("jobscore.com") || iframe.src.includes("jobscore.co");
      if (!isJobScoreIframe) continue;
      let checkInterval = setInterval(
        () => {
          window.iframeLoaded
            && (iframe.contentWindow?.postMessage(
              {
                type: _enums2.IFRAME_EVENTS.EXECUTE_IFRAME_FUNCTION,
                data: { timestamp: Date.now(), fromAgent: fromAgent },
                url: iframe.src
              },
              "*"
            ),
              clearInterval(checkInterval))
        },
        500
      );
      setTimeout(() => {
        clearInterval(checkInterval)
      }, 1e4)
    }
  }
  async getAutofillSnapshot(_formRules) {
    let fullSnapshot = await (0, _rules.getFormSnapshot)() || {};
    this.lastFullAutofillSnapshot = fullSnapshot;
    let{ education: education, employment: employment, ...restSnapshot } = fullSnapshot;
    return restSnapshot
  }
  async getSubmitSnapshot() {
    let fullSnapshot = await (0, _rules.getFormSnapshot)() || {};
    this.lastFullSubmitSnapshot = fullSnapshot;
    let{ education: education, employment: employment, ...restSnapshot } = fullSnapshot;
    return restSnapshot
  }
  extractEducationEmploymentAdditional(snapshot) {
    let{ education: education, employment: employment } = snapshot || {};
    return { education: education || [], employment: employment || [] }
  }
  getAdditionalAutofillSnapshotData(_formRules) {
    return this.extractEducationEmploymentAdditional(this.lastFullAutofillSnapshot)
  }
  getAdditionalSubmitSnapshotData() {
    return this.extractEducationEmploymentAdditional(this.lastFullSubmitSnapshot)
  }
  submitApplication() {
    let submitButtonSelector = this.getSubmitButtonSelector();
    if (!submitButtonSelector) return;
    let submitButton = (0, _xpath.getFirstOrderedNode)(submitButtonSelector);
    submitButton && submitButton?.click()
  }
  async doFillForm(fromAgent = false) {
    if (this.isRunningInJobScoreIframe()) return await this.fillIframeForm(fromAgent);
    if (this.hasOFCCPIframe())
      return new Promise(resolve => {
        let handleMessage = event => {
          event.data.type === _enums.MESSAGE_EVENTS.autoFillResultFromIframe
            && (window.removeEventListener("message", handleMessage),
              resolve(event.data.data))
        };
        window.addEventListener("message", handleMessage),
          setTimeout(
            () => {
              window.removeEventListener("message", handleMessage),
                this.progressTracker.clear(),
                resolve(this.progressTracker.generateFinalProgress())
            },
            6e4
          )
      });
    let importedResume = (0, _resumeFlow.consumeJobScoreImportedResume)();
    importedResume && (this.resumeInfo = importedResume),
      await this.initializeFillForm(),
      (0, _operations.resetFilledElementsForNewRun)();
    let resumeEntry = !this.disableUploadResume
      && !importedResume
      && !(0, _operations.hasJobScoreAttachedResume)()
      && (0, _resumeFlow.getJobScoreResumeEntry)();
    if (resumeEntry)
      return await (0, _resumeFlow.openJobScoreResumeFlow)(resumeEntry.href, this.resumeInfo),
        this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
        this.progressTracker.updateFilledProgress("Resume/CV"),
        this.finalizeFillForm();
    let initialRules = await this.extractAndPrepareFormRules();
    if ((0, _operations.isResumeOnlyPage)())
      return this.progressTracker.setFieldsRequiredStatus((0, _operations.getResumeOnlyPageRequiredFields)(initialRules)),
        await this.handleResumeUpload(),
        this.finalizeFillForm();
    importedResume || (0, _operations.hasJobScoreAttachedResume)()
      ? (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
        this.progressTracker.updateFilledProgress("Resume/CV"))
      : await this.handleResumeUpload();
    let answersResult = await this.fetchFormAnswers(initialRules, fromAgent);
    if ("string" == typeof answersResult) return answersResult;
    this.answer.education
      && Array.isArray(this.answer.education)
      && await (0, _operations.addEducationFormElements)(this.answer.education),
      this.answer.workExperience
        && Array.isArray(this.answer.workExperience)
        && (this.answer.workExperience = (0, _operations.normalizeWorkExperienceRecords)(this.answer.workExperience),
          await (0, _operations.addEmploymentFormElements)(this.answer.workExperience));
    let formRules = this.prepareCoverLetterRules(await this.extractFormRules(true)),
      resumeStatusBefore = this.progressTracker.fieldStatus.fieldRequiredStatus.find(fieldStatus => "Resume/CV" === fieldStatus.label),
      wasResumeFilled = this.progressTracker.fieldStatus.filledFields.includes("Resume/CV");
    this.progressTracker.setFieldsRequiredStatus(formRules),
      (0, _operations.restoreResumeProgressAfterRulesUpdate)({
        resumeStatusBefore: resumeStatusBefore ?? undefined,
        wasResumeFilled: wasResumeFilled,
        updateFieldRequiredStatus: this.progressTracker.updateFieldRequiredStatus,
        updateFilledProgress: this.progressTracker.updateFilledProgress
      });
    let contactRules = formRules.filter(rule => rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
      && "$input" in rule
      && rule.$input?.closest(".js-area-container.contact") !== null);
    if (contactRules.length > 0) {
      let{ mainCountryRules: mainCountryRules, regularRules: regularRules } = (0, _country.partitionJobScoreContactRules)(contactRules);
      if (this.currentRunCountryPrefilled)
        for (let countryRule of mainCountryRules)
          this.progressTracker.updateFilledProgress(countryRule.label);
      await this.fillRegularFields((0, _contactRuleOrder.orderJobScoreContactRules)(regularRules));
      let locationRetryRules = (0, _contactRuleOrder.getJobScoreLocationRetryRules)(await (0, _rules.extractRules)("div.js-area-container.contact"));
      if (locationRetryRules.length > 0) {
        let retryAnswers = await this.requestFormAnswers(locationRetryRules, fromAgent, { updateTimeTrace: false });
        if ("string" == typeof retryAnswers) return retryAnswers;
        retryAnswers && this.mergeComboQuestionAnswer(retryAnswers, locationRetryRules),
          (0, _operations.resetFilledElementsForNewRun)(),
          this.answer.regular = (0, _contactRuleOrder.applyJobScoreLocationFallbacks)(
            this.answer.regular,
            this.currentRunAutofillInfo
          ),
          await this.fillRegularFields(locationRetryRules)
      }
    }
    if (this.answer.workExperience && Array.isArray(this.answer.workExperience)) {
      let{ extractEmploymentRules: extractEmploymentRules } = await require("da3ae0c8d8acafe1"),  // src/contents/sites/JobScore/rules.js
        employmentRules = await extractEmploymentRules(".js-area-container.experience[data-display='form']");
      (0, _dom2.setSectionResultFocusRules)("employment", employmentRules);
      let orderedWorkExperience = (0, _operations.orderWorkExperienceByDom)(
          employmentRules,
          this.answer.workExperience,
          _operations.normalizeWorkExperienceRecords
        ),
        employmentOperations = (0, _answer.getEmploymentOperations)(employmentRules, orderedWorkExperience, this.operationConfig, undefined, {
          onCompleted: () => {
            employmentRules.length > 0 && this.progressTracker.updateFilledProgress("Employment")
          },
          onSkipped: () => this.progressTracker.updateMissedProgress("Employment"),
          onSectionResultChanged: this.progressTracker.updateSectionResult
        });
      for (let operation of employmentOperations) this.taskQueue.add(operation);
      await this.taskQueue.run()
    }
    if (this.answer.education && Array.isArray(this.answer.education)) {
      let educationRecords = (0, _operations.normalizeEducationRecords)(this.answer.education),
        { extractEducationRules: extractEducationRules } = await require("da3ae0c8d8acafe1"),  // src/contents/sites/JobScore/rules.js
        educationRules = await extractEducationRules('.js-area-container.education[data-display="form"]');
      (0, _dom2.setSectionResultFocusRules)("education", educationRules);
      let educationOperations = (0, _answer.getEducationOperations)(educationRules, educationRecords, this.operationConfig, undefined, {
        onCompleted: () => {
          educationRules.length > 0 && this.progressTracker.updateFilledProgress("Education")
        },
        onSkipped: () => this.progressTracker.updateMissedProgress("Education"),
        onSectionResultChanged: this.progressTracker.updateSectionResult
      });
      for (let operation of educationOperations) this.taskQueue.add(operation);
      await this.taskQueue.run()
    }
    let questionRules = formRules.filter(rule => rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
      && "$input" in rule
      && rule.$input?.closest(".js-section-questions") !== null);
    questionRules.length > 0 && await this.fillRegularFields(questionRules),
      await this.fillCoverLetterFields();
    let comboResult = await this.runComboQuestionAutofillIfNeeded(formRules, fromAgent);
    if ("string" == typeof comboResult) return comboResult;
    let finalRules = comboResult;
    return await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps(finalRules),
      this.disableUploadResume
        || (0, _operations.syncResumeFilledProgress)(
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        ),
      this.finalizeFillForm()
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? (await (0, _operations.removeResume)(),
        this.progressTracker.updateMissedProgress("Resume/CV"))
      : this.taskQueue.add(async() => {
        await (0, _operations.removeResume)(),
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
      }),
      await this.taskQueue.run()
  }
  async runPreFillForm() {
    this.currentRunCountry = null,
      this.currentRunCountryPrefilled = false,
      this.currentRunAutofillInfo = null;
    let prefillResult = await (0, _country.runJobScoreCountryPrefill)({
      preFillForm: _operations.preFillForm,
      fetchAutofillInfo: async() => {
        let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo();
        return this.currentRunAutofillInfo = autofillInfo, autofillInfo
      },
      prefillCountry: country => (0, _country.prefillJobScoreCountry)(country),
      waitForStateProvince: async country => {
        await (0, _country.waitForJobScoreStateProvinceControl)(country)
      }
    });
    this.currentRunCountry = prefillResult.country,
      this.currentRunCountryPrefilled = prefillResult.prefilled
  }
  getSubmitButtonSelector() {
    return './/button[@id="apply-button" or (@type="submit" and (contains(@class, "js-btn-apply") or contains(@class, "js-btn")))]'
  }
  constructor(...args) {
    super(...args),
      this.hasComboQuestions = true,
      this.lastFullAutofillSnapshot = null,
      this.lastFullSubmitSnapshot = null,
      this.currentRunCountry = null,
      this.currentRunCountryPrefilled = false,
      this.currentRunAutofillInfo = null,
      this.formatAnswer = answer => (0, _answers.formatAnswer)(answer)
  }
}
