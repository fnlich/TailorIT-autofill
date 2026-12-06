var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Rippling", () => Rippling);
var _messaging = require("@plasmohq/messaging"),
  _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _autofillInfo = require("~store/autofillInfo"),
  _answer = require("./answer"),
  _phoneValue = require("./phone-value"),
  _sourceLocationValidation = require("./source-location-validation"),
  _locationOperation = require("./location-operation"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _submitTracking = require("./submit-tracking");
function isRipplingPhoneNumberInput(label, input) {
  if (!input || !/phone|mobile/i.test(label)) return false;
  if ("phone_number" === input.getAttribute("data-input")) return true;
  if (input instanceof HTMLInputElement) {
    let inputType = (input.type || "").toLowerCase();
    if ("tel" === inputType) return true;
    let inputId = (input.id || "").toLowerCase(),
      inputName = (input.name || "").toLowerCase(),
      idAndName = `${inputId} ${inputName}`;
    if (/phone|mobile|cell/.test(idAndName) && !/country|dial|areacode|prefix|code\s*select/i.test(idAndName))
      return true
  }
  return false
}
class Rippling extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: async(rule, values) => {
          let firstValue = values?.[0];
          if ((0, _locationOperation.isRipplingCanonicalLocationRule)(rule)) {
            let originalAnswer = (0, _locationOperation.getRipplingLocationOriginalAnswer)(this.answer, firstValue);
            if (!originalAnswer) throw Error("Rippling canonical Location answer is empty");
            if ((0,
              _sourceLocationValidation.isRipplingCountyOnlyLocationSource)(originalAnswer))
              throw Error("Location source names a county; a city is required");
            let predictionRequestUrl = (0,
                _locationOperation.extractRipplingGooglePlacesPredictionRequest)(
                document,
                originalAnswer
              )
              || await (0,
                _locationOperation.bootstrapRipplingGooglePlacesPredictionRequest)(
                rule.$input,
                originalAnswer
              );
            if (!predictionRequestUrl) throw Error("Rippling Google Places prediction request is unavailable");
            let operation = (0, _locationOperation.buildRipplingLocationOperation)({
                currentUrl: window.location.href,
                originalAnswer: originalAnswer,
                predictionRequestUrl: predictionRequestUrl
              }),
              response = await (0, _messaging.sendToBackground)({
                name: "resolveAutofillOperation",
                body: { operation: operation, source: "rippling" }
              }),
              resolvedLocation = (0, _locationOperation.getRipplingResolvedLocationValue)(response);
            if (!resolvedLocation) throw Error("Rippling canonical Location resolve returned empty");
            return (0, _operations.fillResolvedLocationInput)(rule, resolvedLocation)
          }
          if (firstValue)
            return isRipplingPhoneNumberInput(rule.label, rule.$input)
              ? (0, _operations.fillInputTextField)(
                rule.$input,
                (0, _phoneValue.resolveRipplingNationalPhoneValue)(firstValue, this.answer)
              )
              : (0, _operations.fillInputTextField)(rule.$input, String(firstValue ?? ""))
        },
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, values) => (0, _operations.fillSelectField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, values) => (0, _operations.fillRadioGroupFiled)(rule, values),
        options: { expectArray: true }
      }
    }
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)(await (0, _operations.waitForRipplingCoverLetterSlot)() ? "optional" : "")
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo(),
      phoneCountryContext = {
        phoneCountryCode: autofillInfo?.phoneCountryCode,
        country: autofillInfo?.location?.country
      },
      rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let answer = await this.requestFormAnswers(rules, fromAgent);
    return "string" == typeof answer
      ? answer
      : (answer && (this.answer = answer),
        await this.handleResumeUpload(),
        rules = await this.extractAndPrepareFormRules(),
        this.progressTracker.setFieldsRequiredStatus(rules),
        await this.selectRipplingPhoneCountry(phoneCountryContext),
        await this.fillRegularFields(rules),
        await this.fillEducationAndEmployment(rules),
        await this.runRipplingPostFillSteps(),
        await this.fillCoverLetterFields(),
        await this.bindSubmitButtonTracking(rules),
        await this.finalizeFillForm())
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "rippling"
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
      });
    let coverLetterId = this.coverLetter?.coverLetterId;
    if (coverLetterId) {
      let coverLetterInfo = {
        coverLetterId: coverLetterId,
        coverLetterName: this.coverLetter?.coverLetterName || "Cover Letter",
        markdown: this.coverLetter?.markdown,
        useLegacyDownload: this.coverLetter?.useLegacyDownload
      };
      this.taskQueue.add(async() => {
        await (0, _operations.uploadCoverLetter)(
          coverLetterInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        )
      })
    }
    await this.taskQueue.run()
  }
  async fillEducationAndEmployment(rules) {
    if (Array.isArray(this.answer.education)) {
      this.taskQueue.add(async() => {
        await (0, _operations.addEducationSection)(this.answer.education.length)
      }),
        await this.taskQueue.run();
      let educationRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.EDUCATION);
      for (let educationOperation of (0, _answer.getEducationOperations)(
        educationRules,
        this.answer.education,
        this.operationConfig,
        { onSectionResultChanged: this.progressTracker.updateSectionResult }
      ))
        this.taskQueue.add(educationOperation);
      await this.taskQueue.run()
    }
    if (Array.isArray(this.answer.workExperience)) {
      this.taskQueue.add(async() => {
        await (0, _operations.addEmploymentSection)(this.answer.workExperience.length)
      }),
        await this.taskQueue.run();
      let employmentRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT);
      for (let employmentOperation of (0, _answer.getEmploymentOperations)(
        employmentRules,
        this.answer.workExperience,
        this.operationConfig,
        { onSectionResultChanged: this.progressTracker.updateSectionResult }
      ))
        this.taskQueue.add(employmentOperation);
      await this.taskQueue.run()
    }
  }
  async selectRipplingPhoneCountry(phoneCountryContext) {
    this.taskQueue.add(async() => {
      let isSelected = await (0, _operations.selectPhoneCountryCode)(this.answer.regular, phoneCountryContext);
      isSelected
        ? this.progressTracker.updateFilledProgress(_phoneCountryCode.PHONE_COUNTRY_CODE_LABEL)
        : this.progressTracker.updateMissedProgress(_phoneCountryCode.PHONE_COUNTRY_CODE_LABEL)
    }),
      await this.taskQueue.run(),
      this.taskQueue.add(async() => {
        document.activeElement?.blur?.(),
          document.body.click(),
          await new Promise(resolve => setTimeout(resolve, 100))
      }),
      await this.taskQueue.run()
  }
  async fillRegularFields(rules) {
    return await super.fillRegularFields(rules.filter(rule => rule.label !== _phoneCountryCode.PHONE_COUNTRY_CODE_LABEL))
  }
  async runRipplingPostFillSteps() {
    this.taskQueue.add(async() => {
      await this.closeOpenDatepicker()
    }),
      await this.taskQueue.run()
  }
  async closeOpenDatepicker() {
    let activeElement = document.activeElement;
    activeElement?.blur?.(),
      await new Promise(resolve => setTimeout(resolve, 200));
    let datepickerPopper = document.querySelector(".react-datepicker-popper, .react-datepicker__tab-loop");
    if (!datepickerPopper) {
      document.body.click(),
        await new Promise(resolve => setTimeout(resolve, 100));
      return
    }
    document.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      keyCode: 27,
      which: 27,
      bubbles: true,
      cancelable: true
    })),
      await new Promise(resolve => setTimeout(resolve, 100)),
      document.querySelector(".react-datepicker-popper")
        && (document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })),
          await new Promise(resolve => setTimeout(resolve, 100))),
      document.querySelector(".react-datepicker-popper")
        && (document.querySelectorAll(".react-datepicker-ignore-onclickoutside")
          .forEach(ignoredElement => {
            ignoredElement instanceof HTMLElement && ignoredElement.blur()
          }),
          document.body.click(),
          await new Promise(resolve => setTimeout(resolve, 100)))
  }
  async getAutofillSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  getAdditionalAutofillSnapshotData() {
    return (0, _rules.getEduAndEmploymentSnapshot)()
  }
  getAdditionalSubmitSnapshotData() {
    return (0, _rules.getEduAndEmploymentSnapshot)()
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    return (0, _submitTracking.resolveRipplingSubmitButton)(target)
  }
  submitApplication() {
    _submitTracking.getRipplingSubmitButton()?.click()
  }
}
