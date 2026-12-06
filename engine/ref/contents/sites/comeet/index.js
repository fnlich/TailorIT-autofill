var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Comeet", () => Comeet);
var _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _baseFiller = require("~contents/sites/base-filler"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _enums = require("~core/enums"),
  _observer = require("~contents/methods/observer"),
  _dom = require("~contents/methods/dom"),
  _enums2 = require("~enums"),
  _operations = require("./operations"),
  _phoneCountryCode = require("./phone-country-code"),
  _rules = require("./rules"),
  _url = require("~store/url"),
  _track = require("~contents/methods/track"),
  _string = require("~utils/string"),
  _lodashEs = require("lodash-es");
class Comeet extends _baseFiller.BaseFiller {
  sendCompleteMessageToParent() {
    try {
      let fieldStatus = this.progressTracker?.fieldStatus;
      window.top?.postMessage(
        _string.cleanObject({
          type: _enums.MESSAGE_EVENTS.autoFillResultFromIframe,
          data: {
            missingFields: fieldStatus?.missingFields ?? [],
            filledFields: fieldStatus?.filledFields ?? [],
            fieldRequiredStatus: (fieldStatus?.fieldRequiredStatus ?? []).map(requiredStatus => _lodashEs.pick(requiredStatus, ["label", "required"]))
          }
        }),
        { targetOrigin: "*" }
      )
    } catch (error) {
      console.warn("[Comeet] sendCompleteMessageToParent failed", error)
    }
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answers) => {
        let firstAnswer = answers?.[0];
        if (null == firstAnswer || !String(firstAnswer).trim()) return false;
        let phoneCountryCode = (0, _phoneCountryCode.getComeetPhoneCountryCodeForRule)(this.answer, rule);
        return (0, _operations.fillInputTextField)(
          rule.$input,
          String(firstAnswer ?? ""),
          phoneCountryCode,
          rule.label
        )
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, answers) => "Phone Country Code" === rule.label
        ? (0, _operations.fillPhoneCountryCode)(rule.$input, String(answers?.[0] ?? ""))
        : (0, _operations.fillSelectField)(rule, answers),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answers) => (0, _operations.fillCheckboxField)(rule, answers),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answers) => (0, _operations.fillRadioGroupFiled)(rule, answers)
    }
  }
  async extractFormRules() {
    let rules = await (0, _rules.extractRules)();
    return rules
  }
  getSiteName() {
    return "comeet"
  }
  async getAutofillSnapshot(_formRules) {
    return await (0, _rules.getFormSnapshot)(document)
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)(document)
  }
  submitApplication() {
    document.querySelector('button.applyButton[ng-click="apply()"]')
  }
  async doFillForm(fromAgent = false) {
    if (!(0, _rules.isRunningInComeetIframe)())
      return await new Promise(resolve => {
        let waitTimeoutMs = 1e4,
          startedAt = Date.now(),
          cleanup = () => {
            window.removeEventListener("message", handleMessage),
              clearTimeout(timeoutId)
          },
          finish = result => {
            cleanup(),
              resolve(result
                ?? this.progressTracker?.generateFinalProgress?.()
                ?? { fieldRequiredStatus: [], filledFields: [], missingFields: [] })
          },
          handleMessage = event => {
            if (event?.data?.type === _enums.MESSAGE_EVENTS.autoFillResultFromIframe) {
              finish(event.data.data);
              return
            }
            if (event?.data?.type === _enums.MESSAGE_EVENTS.autoFillCompleteFromIframe) {
              finish();
              return
            }
          };
        window.addEventListener("message", handleMessage);
        let timeoutId = window.setTimeout(
          () => {
            console.warn("[Comeet] parent fillForm wait timeout", { waitedMs: Date.now() - startedAt }),
              finish()
          },
          waitTimeoutMs
        )
      });
    if (this.isFillingForm) return await this.finalizeFillForm();
    this.isFillingForm = true,
      window.top?.postMessage(
        _string.cleanObject({ type: _enums.MESSAGE_EVENTS.agentStartFillingFields }),
        { targetOrigin: "*" }
      );
    try {
      await this.initializeFillForm();
      let rules = await this.extractAndPrepareFormRules();
      this.progressTracker.setFieldsRequiredStatus(rules),
        await this.handleResumeUpload();
      let answerError = await this.fetchFormAnswers(rules, fromAgent);
      if ("string" == typeof answerError) return this.isFillingForm = false,
        this.sendCompleteMessageToParent(),
        answerError;
      return await this.fillRegularFields(rules),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        await this.finalizeFillForm()
    } catch (error) {
      throw this.isFillingForm = false,
        this.sendCompleteMessageToParent(),
        error
    }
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
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async checkCoverLetter() {
    if (!(0, _rules.isRunningInComeetIframe)()) {
      let isFrameReady = await (0, _observer.waitForCondition)(
        () => {
          let formWrapper = document.querySelector("#applyFormWrapper"),
            iframe = formWrapper?.querySelector('iframe[title="Job Application form"]');
          return !!formWrapper && !!iframe
        },
        { timeout: 1e4, interval: 100, observeTarget: document.body }
      );
      if (!isFrameReady) {
        (0, _dom.postCoverLetterStatus)("");
        return
      }
      let applyFrame = document.querySelector('#applyFormWrapper iframe[title="Job Application form"]');
      if (!applyFrame?.contentWindow) {
        (0, _dom.postCoverLetterStatus)("");
        return
      }
      await new Promise(resolve => {
        let isSettled = false,
          cleanup = () => {
            isSettled = true,
              window.removeEventListener("message", handleMessage),
              applyFrame.removeEventListener("load", handleFrameLoad),
              clearInterval(pollIntervalId),
              clearTimeout(timeoutId)
          },
          finish = (shouldClearStatus = false) => {
            isSettled || (cleanup(),
              shouldClearStatus && (0, _dom.postCoverLetterStatus)(""),
              resolve())
          },
          requestCoverLetterCheck = () => {
            applyFrame.contentWindow?.postMessage(
              {
                type: _enums2.IFRAME_EVENTS.CHECK_IFRAME_COVER_LETTER,
                data: { timestamp: Date.now() },
                url: applyFrame.src
              },
              "*"
            )
          },
          handleMessage = event => {
            event.source === applyFrame.contentWindow
              && event.data?.type === _enums.MESSAGE_EVENTS.agentCheckCoverLetter
              && finish()
          },
          handleFrameLoad = () => {
            requestCoverLetterCheck()
          };
        window.addEventListener("message", handleMessage),
          applyFrame.addEventListener("load", handleFrameLoad),
          requestCoverLetterCheck();
        let pollIntervalId = window.setInterval(() => {
            requestCoverLetterCheck()
          }, 400),
          timeoutId = window.setTimeout(() => {
            finish(true)
          }, 8e3)
      });
      return
    }
    (0, _operations.checkCoverLetter)()
  }
  async executeSiteSpecificSteps(rules) {
    let coverLetterField = (0, _operations.getComeetCoverLetterRequiredField)();
    if (coverLetterField) {
      this.progressTracker.updateFieldRequiredStatus(coverLetterField);
      let isCoverLetterRequired = true === coverLetterField.required;
      this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName
        ? this.taskQueue.add(async() => {
          let isUploaded = await (0, _operations.uploadCoverLetter)(
            {
              coverLetterId: this.coverLetter.coverLetterId,
              coverLetterName: this.coverLetter.coverLetterName,
              markdown: this.coverLetter?.markdown,
              useLegacyDownload: this.coverLetter?.useLegacyDownload
            },
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          );
          !isUploaded && isCoverLetterRequired && this.progressTracker.updateMissedProgress("Cover Letter")
        })
        : isCoverLetterRequired && this.progressTracker.updateMissedProgress("Cover Letter")
    }
    this.taskQueue.queue.length > 0 && await this.taskQueue.run(),
      this.comeetSubmitTrackingAbortController?.abort(),
      this.comeetSubmitTrackingAbortController = new AbortController;
    let applyButton = document.querySelector('button.applyButton[ng-click="apply()"]');
    if (!applyButton) return;
    let autofillSnapshot = await this.getAutofillSnapshot(rules),
      reportingFields = (0, _autofillFieldReporting.snapshotAutofillReportingFields)([...rules, ...this.progressTracker.fieldStatus?.fieldRequiredStatus ?? []]),
      additionalAutofillData = this.getAdditionalAutofillSnapshotData?.(rules) || {};
    applyButton.addEventListener(
      "click",
      async() => {
        let submitSnapshot = await this.getSubmitSnapshot(),
          additionalSubmitData = this.getAdditionalSubmitSnapshotData?.() || {},
          falconData = (0,
            _autofillAnswerPairTracking.buildFalconAutofillAnswerPairData)(this.answer);
        (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)({
          fields: reportingFields,
          formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
          autofillSnapshot: autofillSnapshot,
          submitSnapshot: submitSnapshot,
          additionalAutofillData: additionalAutofillData,
          additionalSubmitData: additionalSubmitData,
          ...falconData ? { extraData: { falcon: falconData } } : {},
          source: "comeet"
        })
      },
      { signal: this.comeetSubmitTrackingAbortController.signal }
    )
  }
  getAdditionalAutofillSnapshotData(_formRules) {
    let snapshot = (0, _rules.getEduAndEmploymentSnapshot)();
    return snapshot || {}
  }
  getAdditionalSubmitSnapshotData() {
    let snapshot = (0, _rules.getEduAndEmploymentSnapshot)();
    return snapshot || {}
  }
  async finalizeFillForm() {
    await this.fillCoverLetterFields();
    try {
      let sanitizedIds = (0, _operations.sanitizeElementIds)();
      try {
        (0, _track.postStatus)("filling", this.progressTracker.fieldStatus, this.timeTrace),
          this.sendCompleteMessageToParent();
        let finalProgress = this.progressTracker.generateFinalProgress();
        return this.isFillingForm = false, finalProgress
      } finally {
        (0, _operations.restoreElementIds)(sanitizedIds)
      }
    } catch (error) {
      throw this.isFillingForm = false, error
    }
  }
  constructor(...args) {
    super(...args),
      this.isFillingForm = false,
      this.comeetSubmitTrackingAbortController = null
  }
}
