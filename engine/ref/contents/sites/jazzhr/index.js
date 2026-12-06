var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Jazzhr", () => Jazzhr);
var _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _coverLetter = require("~contents/methods/cover-letter"),
  _answer = require("~contents/methods/answer"),
  _track = require("~contents/methods/track"),
  _enums = require("~core/enums"),
  _string = require("~utils/string"),
  _baseFiller = require("../base-filler"),
  _answer2 = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _tracking = require("./tracking");
let DISABILITY_SIGNATURE_DATE_INPUT_ID = "resumator-eeoc_disability_date-value";
function isDisabilitySignatureDateRule(rule) {
  return rule.type === _enums.FIELD_TYPE.DATE && rule.$input?.id === DISABILITY_SIGNATURE_DATE_INPUT_ID
}
function getCurrentDateString() {
  let now = new Date,
    year = now.getFullYear(),
    month = String(now.getMonth() + 1).padStart(2, "0"),
    day = String(now.getDate()).padStart(2, "0");
  return`${year}-${month}-${day}`
}
class Jazzhr extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, value) => (0, _operations.fillInputTextField)(rule.$input, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: (rule, value) => (0, _operations.fillInputTextField)(rule.$input, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, value) => (0, _operations.fillSelectField)(rule, value),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, value) => (0, _operations.fillCheckboxField)(rule, value),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, value) => (0, _operations.fillRadioGroupField)(rule, value),
        options: { expectArray: true }
      }
    }
  }
  async extractFormRules() {
    return (0, _rules.extractRules)()
      .filter(rule => rule.required
        || rule.type !== _enums.FIELD_TYPE.CHECKBOX
        || !/^i consent to receive sms\s*\/\s*text messages regarding my job application\b/i.test(rule.label))
  }
  getSiteName() {
    return "jazzhr"
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer)
  }
  async getAutofillSnapshot(rules) {
    return this.answerPairAutofillSnapshot = (0, _rules.getFormSnapshot)(rules),
      this.answerPairAutofillSnapshot
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    return (0, _tracking.resolveJazzhrTrackingButton)(target)
  }
  normalizeAutofillAnswerPairTrackingData(trackingData) {
    let{ extraData: _extraData, ...restTrackingData } = trackingData;
    return {
      ...restTrackingData,
      formUrl: trackingData.formUrl || window.location.href,
      autofillSnapshot: this.answerPairAutofillSnapshot ?? trackingData.autofillSnapshot
    }
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _rules.getCoverLetterStatus)())
  }
  async doFillForm(jobInfo) {
    this.resetFalconResponseAccumulator(),
      this.timeTrace.rulesParseStartTime = Date.now(),
      this.progressTracker.clear(),
      this.taskQueue.clear();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    try {
      this.token || (this.token = await (0, _answer.getSiteToken)());
      let requestRules = rules.filter(rule => {
        let lowerLabel = rule.label.toLowerCase();
        return (!lowerLabel.includes("start date") || rule.$input?.id === "resumator-start-value")
          && !lowerLabel.includes("human check")
      });
      this.timeTrace.requestStartTime = Date.now();
      let falconResponseRun = this.captureFalconResponseRun(),
        elementRulesResponse = await (0, _answer.getElementRules)(
          requestRules,
          "jazzhr",
          this.token,
          jobInfo,
          this.resumeInfo.id,
          this.resumeInfo.tailorId
        );
      this.recordFalconResponse(elementRulesResponse, falconResponseRun),
        this.answer = (0, _answer2.formatAnswer)(elementRulesResponse),
        this.timeTrace.fillStartTime = Date.now()
    } catch (error) {
      if (error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
        return (0, _track.sendHttpStatusMessage)(error.message),
          error.message;
      console.error("Unknown error occurred:", error)
    }
    (0, _cancellation.checkpoint)();
    let submitButton = (0, _tracking.getJazzhrSubmitButton)(document.body);
    submitButton
      && (0, _track.bindSubmitButton)(
        submitButton.textContent || "Submit",
        this.progressTracker.fieldStatus,
        this.timeTrace
      );
    let operations = (0, _coverLetter.withoutCoverLetterRules)(rules)
      .flatMap(rule => {
        if (!isDisabilitySignatureDateRule(rule)) return (0, _answer.getRegularOperations)([rule], this.answer.regular, this.operationConfig);
        let currentDate = getCurrentDateString();
        return console.info("[JazzHR][disability-signature] filling current date", {
          fieldId: DISABILITY_SIGNATURE_DATE_INPUT_ID,
          format: "YYYY-MM-DD",
          date: currentDate
        }),
          (0, _answer.getRegularOperations)([rule], { [rule.label]: currentDate }, this.operationConfig)
      });
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run(),
      this.disableUploadResume
        ? this.progressTracker.updateMissedProgress("Resume/CV")
        : this.taskQueue.add(async() => {
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
        }),
      await this.taskQueue.run(),
      await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps((0, _coverLetter.withoutCoverLetterRules)(rules));
    let submitStatus = (0, _track.generateSubmitStatus)("filling", this.progressTracker.fieldStatus, this.timeTrace);
    return submitStatus.formData && (submitStatus.formData = this.filterFormData(submitStatus.formData)),
      await (0, _messaging.sendToBackground)({
        name: "saveSubmitStatus",
        body: { submitStatus: submitStatus, status: "filling" }
      }),
      window.top?.postMessage(
        _string.cleanObject({
          type: _enums.MESSAGE_EVENTS.autoFillResultFromIframe,
          data: this.progressTracker.fieldStatus
        }),
        { targetOrigin: "*" }
      ),
      this.progressTracker.generateFinalProgress()
  }
  submitApplication() {
    let submitButton = (0, _tracking.getJazzhrSubmitButton)(document.body);
    submitButton && submitButton.click()
  }
  filterFormData(formData) {
    if (!formData || "object" != typeof formData) return formData;
    let filteredFormData = {};
    for (let[key, value]of Object.entries(formData))
      if ("resumator-questionnaire" !== key) {
        if (Array.isArray(value)) {
          let filledEntries = value.filter(entry => {
              if (null == entry) return false;
              if ("object" == typeof entry) {
                let hasFilledValue = Object.values(entry)
                  .some(fieldValue => "object" == typeof fieldValue && null !== fieldValue
                    ? null !== fieldValue.value && undefined !== fieldValue.value && "" !== fieldValue.value
                    : null != fieldValue && "" !== fieldValue);
                return hasFilledValue
              }
              return true
            }),
            filledRatio = filledEntries.length / value.length;
          if (filledRatio < .2) continue
        }
        filteredFormData[key] = value
      }
    return filteredFormData
  }
  constructor(...args) {
    super(...args), this.answerPairAutofillSnapshot = null
  }
}
