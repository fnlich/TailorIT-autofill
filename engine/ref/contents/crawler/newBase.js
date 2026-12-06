var HARDCODE_KEY,
  parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "HARDCODE_KEY", () => HARDCODE_KEY),
  parcelHelpers.export(exports, "config", () => config),
  parcelHelpers.export(exports, "isMatched", () => isMatched),
  parcelHelpers.export(exports, "AutoFillBase", () => AutoFillBase);
var _choiceMatch = require("~contents/methods/choice-match"),
  _dataurlToBlob = require("dataurl-to-blob"),
  _dataurlToBlobDefault = parcelHelpers.interopDefault(_dataurlToBlob),
  _lodashEs = require("lodash-es"),
  _messaging = require("@plasmohq/messaging"),
  _storage = require("@plasmohq/storage"),
  _constants = require("~constants"),
  _contents = require("~contents"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _coverLetter = require("~contents/methods/cover-letter"),
  _track = require("~contents/methods/track"),
  _autofillProgressProtocol = require("~core/autofill-progress-protocol"),
  _siteRulesSession = require("~contents/shared/site-rules-session"),
  _resolve = require("~core/site-rules/resolve"),
  _trace = require("~utils/trace"),
  _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _enums = require("~core/enums"),
  _utils = require("~core/utils"),
  _xpath = require("~core/xpath"),
  _http = require("~enums/http"),
  _storage2 = require("~enums/storage"),
  _string = require("~utils/string"),
  _currentJobId = require("~utils/current-job-id"),
  _utils2 = require("./utils"),
  _checkbox = require("./utils/checkbox"),
  _executor = require("./utils/executor"),
  _input = require("./utils/input");
let storage = new _storage.Storage,
  RULE_DOM_KEYS = [
    "$input", "$label", "$fieldRow", "children", "$checkboxs", "$radioParent", "$radios",
    "__zohoClusterRoot", "__zohoSemanticType"
  ];
!function (hardcodeKeyEnum) {
  hardcodeKeyEnum.education = "education",
    hardcodeKeyEnum.workExperience = "workExperience"
}(HARDCODE_KEY || (HARDCODE_KEY = {}));
let config = { matches: ["<all_urls>"], all_frames: true };
function isMatched(sourceText, targetText) {
  if (!sourceText || !targetText || "string" != typeof sourceText || "string" != typeof targetText) return false;
  let normalizedSource = _utils2.removeSpecialCharacters(sourceText)?.replace(/\s*\*\s*/g, "")?.toLowerCase().trim(),
    normalizedTarget = _utils2.removeSpecialCharacters(targetText)?.replace(/\s*\*\s*/g, "")?.toLowerCase().trim();
  return !!normalizedSource && !!normalizedTarget && normalizedSource === normalizedTarget
}
class AutoFillBase {
  constructor() {
    this.userInfo = {},
      this.coverLetterFillTask = null,
      this.education = [],
      this.workExperience = [],
      this.skills = [],
      this.userInput = [],
      this.submitButtonText = "",
      this.fieldCanbeFill = [],
      this.fieldRequiredStatus = [],
      this.fieldAPIResponse = [],
      this.missingFields = [],
      this.filledFields = [],
      this.progressSessionId = (0, _autofillProgressProtocol.createAutofillProgressSessionId)(),
      this.hasSentProgressSnapshot = false,
      this.hardCodeKeys = [],
      this.disableUploadResume = false,
      this.formRules = [],
      this.resumeInput = null,
      this.source = "autoFill",
      this.initFields = () => {
        this.progressSessionId = (0, _autofillProgressProtocol.createAutofillProgressSessionId)(),
          this.hasSentProgressSnapshot = false;
        let createProgressHandler = status => ({
          set: (target, property, value) => {
            if (target[property] = value,
              "length" === property || !/^\d+$/.test(property)) return true;
            if (!this.hasSentProgressSnapshot) {
              let{ missingFields: snapshotMissingFields, filledField: snapshotFilledFields } = this.dedup_fields();
              return (0, _track.sendProgressMessage)(
                {
                  missingFields: snapshotMissingFields,
                  filledFields: snapshotFilledFields,
                  fieldRequiredStatus: this.fieldRequiredStatus,
                  currentField: null
                },
                this.progressSessionId,
                this.userInfo
              ),
                this.hasSentProgressSnapshot = true,
                true
            }
            let label = String(value ?? "").replace("*", "").trim();
            if (!label) return true;
            let requiredField = this.fieldRequiredStatus.find(field => isMatched(field.label, label));
            if ("function" == typeof _track.sendProgressPatchMessage)
              (0, _track.sendProgressPatchMessage)({
                sessionId: this.progressSessionId,
                fieldResult: { label: label, status: status },
                requiredField: requiredField ? { label: requiredField.label, required: requiredField.required } : undefined
              });
            else {
              let{ missingFields: missingFields, filledField: filledFields } = this.dedup_fields();
              (0, _track.sendProgressMessage)(
                {
                  missingFields: missingFields,
                  filledFields: filledFields,
                  fieldRequiredStatus: this.fieldRequiredStatus,
                  currentField: null
                },
                this.progressSessionId,
                this.userInfo
              )
            }
            return true
          }
        });
        this.missingFields = new Proxy([], createProgressHandler("missing")),
          this.filledFields = new Proxy([], createProgressHandler("filled"))
      },
      this.dedup_fields = () => {
        let missingFields = [], filledFields = [], seenLabels = new Set([]);
        for (let missingField of this.missingFields)
          missingField
            && (missingField = missingField.replace("*", "").trim(),
              seenLabels.has(missingField) || (missingFields.push(missingField),
                seenLabels.add(missingField)));
        for (let filledField of (seenLabels = new Set([]), this.filledFields))
          filledField
            && (filledField = filledField.replace("*", "").trim(),
              seenLabels.has(filledField) || (filledFields.push(filledField), seenLabels.add(filledField)));
        return { missingFields: missingFields, filledField: filledFields }
      },
      this.generateSubmitStatus = status => {
        let{ missingFields: missingFields, filledField: filledFields } = this.dedup_fields(),
          totalFields = this.fieldRequiredStatus.map(field => field.label),
          requiredFields = this.fieldRequiredStatus.filter(field => field.required).map(field => field.label),
          filledRequiredFields = (0, _lodashEs.intersection)(requiredFields, filledFields),
          submitStatus = {
            status: status,
            url: window.location.href,
            version: (0, _utils.getExtensionVersion)(),
            requiredFields: requiredFields,
            missingFields: missingFields,
            filledFields: filledFields,
            filledCount: filledFields.length,
            requiredCount: requiredFields.length,
            filledRequiredCount: filledRequiredFields.length,
            filledRequiredFields: filledRequiredFields,
            totalCount: totalFields.length,
            totalFields: totalFields,
            userInput: [],
            requestTime: Number(((this.requestTime - this.startTime) / 1e3).toFixed(2)),
            fillTime: Number(((Date.now() - this.requestTime) / 1e3).toFixed(2)),
            formData: (0, _utils.collectFormDataWithRepeatingGroups)()
          };
        return (0, _autofillFieldReporting.filterAutofillSubmitStatusSections)(
          submitStatus,
          this.fieldRequiredStatus
        )
      },
      this.postStatus = async status => {
        let submitStatus = this.generateSubmitStatus(status);
        await (0, _messaging.sendToBackground)({
          name: "saveSubmitStatus",
          body: { submitStatus: submitStatus, status: "filling" }
        })
      },
      this.findMatchKeyField = label => {
        for (let key in this.userInfo) if (isMatched(label, key)) return key;
        return null
      },
      this.fillInputTextField = async(input, label, value) => {
        let matchedKey = this.findMatchKeyField(label);
        if (undefined === value && (!matchedKey || this.userInfo?.[matchedKey] === "")) {
          this.missingFields.push(label);
          return
        }
        await (0, _input.fillDefaultInputField)(input, value || (this.userInfo?.[matchedKey] ?? "")),
          this.filledFields.push(label)
      },
      this.fillRadioCheckField = async(checkbox, label) => {
        let matchedKey = this.findMatchKeyField(label);
        if (!matchedKey || this.userInfo?.[matchedKey] === "") {
          this.missingFields.push(label);
          return
        }
        let answer = this.userInfo[matchedKey],
          optionText = (checkbox.parentNode.innerText
              || checkbox.parentNode.parentNode.innerText
              || (0, _xpath.getFirstOrderedNode)("./preceding::label[1]", checkbox).innerText)
            .toLowerCase()
            .trim()
            .replace(
              "*",
              ""
            );
        if ("" === optionText || (Array.isArray(answer) ? answer : [answer]).some(answerItem => "" === answerItem)) {
          this.missingFields.push(label);
          return
        }
        if ((Array.isArray(answer) ? answer : [answer]).some(answerItem => (0, _choiceMatch.isExactChoiceMatch)(optionText, answerItem))
          || this.checkYesNo(Array.isArray(answer) ? answer[0] : answer, optionText, label)) {
          await (0, _checkbox.fillCheckbox)(checkbox, true),
            this.filledFields.push(label),
            await (0, _executor.delay)(200);
          return
        }
        this.missingFields.includes(label) || this.missingFields.push(label)
      },
      this.fillSelectField = async(select, label) => {
        let matchedKey = this.findMatchKeyField(label);
        if (this.userInfo?.domains?.includes("greenhouse")
          && (select.classList?.contains("degree") || select.classList?.contains("discipline")))
          return;
        if (!matchedKey || this.userInfo?.[matchedKey] === "") {
          select.blur(), this.missingFields.push(label);
          return
        }
        let answers = Array.isArray(this.userInfo[matchedKey]) ? this.userInfo[matchedKey] : [this.userInfo[matchedKey]],
          focusEvent = new FocusEvent("focus", { bubbles: true, cancelable: true, view: window });
        if (select.dispatchEvent(focusEvent),
          select.focus(),
          select.options && select.options.length > 0)
          for (let i = 0; i < select.options.length; i++) {
            let option = select.options[i];
            if (option && option?.value && option?.text && answers.some(answer => isMatched(answer, option.text))) {
              option?.click(),
                option.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
                option.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
                option.selected = true;
              let changeEvent = new Event("change", { bubbles: true, cancelable: true });
              select.dispatchEvent(changeEvent),
                select.blur(),
                this.filledFields.push(label);
              return
            }
          }
        select.blur(), this.missingFields.push(label)
      },
      this.fillOriginSelectField = (select, _label, optionText) => {
        let options = select.options;
        if (!options) {
          console.error("No options found for select element", optionText);
          return
        }
        for (let i = 0; i < options.length; i++)
          if (options[i].text === optionText || options[i].title === optionText) {
            options[i].selected = true,
              select.dispatchEvent(new Event("change", { bubbles: true }));
            return
          }
      },
      this.fillUnstandardForm = async() => {},
      this.fetchPdfAsBlob = async() => {
        let resumeResponse;
        let extension = "";
        if (this.resumeInfo.useOriginalResume
          || _contents.agentOriginalResume && !_contents.agentTailorId && !this.resumeInfo.tailor
          ? extension = (resumeResponse = await (0, _messaging.sendToBackground)({
            name: "getResumeBlob",
            body: { resumeId: this.resumeInfo.id || _contents.agentResumeId }
          })).extension
          : this.resumeInfo.tailor
            ? (resumeResponse = await (0, _messaging.sendToBackground)({
              name: "getTailorResumeBlob",
              body: {
                tailorResume: this.resumeInfo.tailorResume,
                template: this.resumeInfo.template
              }
            }),
              extension = "pdf")
            : this.resumeInfo.diagnoseId
              ? (resumeResponse = await (0, _messaging.sendToBackground)({
                name: "getBaseResumeBlob",
                body: { resumeId: this.resumeInfo.id, template: this.resumeInfo.template }
              }),
                extension = "pdf")
              : this.resumeInfo.id
                && (extension = (resumeResponse = await (0, _messaging.sendToBackground)({ name: "getResumeBlob", body: { resumeId: this.resumeInfo.id } })).extension),
          !resumeResponse)
          throw Error("No resume found");
        let base64URL = resumeResponse.base64URL,
          resumeBlob = (0, _dataurlToBlobDefault.default)(base64URL),
          fileBlob = new Blob([resumeBlob]),
          dataTransfer = new DataTransfer,
          resumeBaseName = this.resumeInfo.resumeName.replace(/\.[^/.]+$/, "");
        return dataTransfer.items.add(new File([fileBlob],`${resumeBaseName}.${extension}`, {
          type: _enums.MIME_TYPE[extension] || _enums.MIME_TYPE.pdf,
          lastModified: Date.now()
        })),
          dataTransfer
      },
      this.uploadFiles = async() => {
        if (!this.resumeInput || "file" !== this.resumeInput.type || false === this.resumeInput.isConnected)
          return;
        let updateRequiredStatus = requiredField => {
            let fieldIndex = this.fieldRequiredStatus.findIndex(field => field.label === requiredField.label);
            -1 === fieldIndex
              ? this.fieldRequiredStatus.push(requiredField)
              : this.fieldRequiredStatus[fieldIndex] = requiredField
          },
          isRequired = this.resumeInput.required || "true" === this.resumeInput.getAttribute("aria-required");
        if (updateRequiredStatus({ label: "Resume/CV", required: isRequired }),
          this.filledFields = this.filledFields.filter(filledLabel => "Resume/CV" !== filledLabel),
          this.missingFields.includes("Resume/CV") || this.missingFields.push("Resume/CV"),
          !this.disableUploadResume)
          try {
            let dataTransfer = await this.fetchPdfAsBlob();
            await (0, _dom.uploadFiles)(
              this.resumeInput,
              dataTransfer,
              updateRequiredStatus,
              uploadedLabel => {
                this.missingFields = this.missingFields.filter(missingLabel => missingLabel !== uploadedLabel),
                  this.filledFields.includes(uploadedLabel) || this.filledFields.push(uploadedLabel)
              },
              "Resume/CV",
              isRequired
            )
          } catch {
            console.error("Resume upload could not be completed")
          }
      },
      this.init()
  }
  async init() {
    let href = window.location.href,
      hostname = new URL(href).hostname;
    this.userInfo.domain = hostname;
    let disableUploadResume = await storage.get(_storage2.STORAGE_KEY.DISABLE_RESUME_UPLOAD);
    this.disableUploadResume = disableUploadResume
  }
  async getSiteToken() {
    if (this.token) return this.token;
    let token = await (0, _messaging.sendToBackground)({
      name: "getSiteToken",
      body: { url: (0, _utils.removeEndStrings)(window.location.href) }
    });
    return this.token = token, token
  }
  async getElementRules(elements, fromAgent) {
    let response;
    let token = await this.getSiteToken(),
      jobId = (0, _currentJobId.resolveCurrentJobId)();
    try {
      response = await (0, _answer.requestAutofillResults)({
        token: token,
        url: (0, _utils.removeEndStrings)(window.location.href),
        elements: elements,
        parser: "internal",
        source: this.source ?? "autoFill",
        fromAgent: !!(fromAgent || _contents.agentTailorId || _contents.agentResumeId),
        ...jobId && { jobId: jobId },
        ...this.resumeInfo?.id && { resumeId: this.resumeInfo.id },
        ...this.resumeInfo?.tailorId && { tailorId: this.resumeInfo.tailorId }
      })
    } catch (error) {
      if (error instanceof _answer.ResumeMissingCodeError) return _http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY;
      if (error instanceof _answer.HTTPError) return /^\d+$/.test(error.message) ? Number(error.message) : error.message;
      throw error
    }
    return response?.data?.data === _http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY
      ? _http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY
      : response?.data?.HTTP_STATUS ? response?.data?.HTTP_STATUS : void this.initUserData(response)
  }
  async initUserData(response) {
    this.fieldRequiredStatus = this.formRules,
      this.fieldAPIResponse = response.data?.fill_data_list,
      this.education = response.data?.profile_data?.Education
        ?? response.data?.profile_data?.education
        ?? response.data?.profile_data?.EDUCATION
        ?? [],
      this.workExperience = response.data?.profile_data?.Employment
        ?? response.data?.profile_data?.employment
        ?? response.data?.profile_data?.EMPLOYMENT
        ?? [],
      this.skills = response.data?.profile_data?.skills;
    let state = response.data?.profile_data?.state;
    this.fieldAPIResponse?.forEach(fillData => {
      if (fillData?.name) {
        let stateResidePattern = /^.*state.*reside\sin.*$/i;
        fillData.name.match(stateResidePattern)
          ? this.userInfo[fillData?.name] = _constants.STATE_MAP[state]
          : this.userInfo[fillData?.name] = fillData?.value
      }
      this.fieldCanbeFill.push(fillData)
    }),
      this.formatUserInfo(response.data),
      this.submitButtonText = this.submitButtonText ?? response.data.submit_button,
      this.bindSubmitButton()
  }
  async bindSubmitButton() {
    let submitButtonXPath = `//*[contains(text(), ${(0, _xpath.escapeXPath)(this.submitButtonText)}) or contains(@value, ${(0, _xpath.escapeXPath)(this.submitButtonText)})]`,
      submitButton = (0, _xpath.getFirstOrderedNode)(submitButtonXPath);
    submitButton && submitButton.addEventListener("click", this.handleFormSubmit.bind(this))
  }
  async handleFormSubmit(event) {
    let submittedForm = event.target,
      submitStatus = this.generateSubmitStatus("submit"),
      errorClassNames = ["field-error-msg", "helper-text--error"],
      errorSelector = errorClassNames.map(className => `.${className}`).join(","),
      errorElements = document.querySelectorAll(errorSelector);
    (0, _lodashEs.isEmpty)(errorElements)
      && await (0, _messaging.sendToBackground)({
        name: "saveSubmitStatus",
        body: { submitStatus: submitStatus, status: "submit", submittedForm: submittedForm }
      })
  }
  generateResult() {
    let{ missingFields: missingFields, filledField: filledFields } = this.dedup_fields(),
      result = {
        missingFields: missingFields,
        filledFields: filledFields,
        fieldRequiredStatus: this.fieldRequiredStatus.map(field => (0, _lodashEs.omit)(field, ...RULE_DOM_KEYS)),
        userAutoFillResponse: this.userInfo
      };
    return window.top?.postMessage(
      _string.cleanObject({ type: _enums.MESSAGE_EVENTS.autoFillResultFromIframe, data: result }),
      { targetOrigin: "*" }
    ),
      result
  }
  checkYesNo(answer, optionText, label) {
    return "true" === answer.toLowerCase() && "yes" === optionText.toLowerCase()
      || "false" === answer.toLowerCase() && "no" === optionText.toLowerCase()
      || optionText.includes("have read") && "true" === answer.toLowerCase()
      || isMatched(optionText, label) && "true" === answer.toLowerCase()
  }
  triggerEvents(element, eventNames) {
    eventNames.forEach(eventName => {
      let event = new Event(eventName, { bubbles: true, cancelable: true });
      event = ["mousedown", "mouseup", "click"].includes(eventName)
        ? new MouseEvent(eventName, { bubbles: true, cancelable: true })
        : ["keydown", "keyup", "keypress"].includes(eventName)
          ? new KeyboardEvent(eventName, { bubbles: true, cancelable: true, keyCode: 13 })
          : new Event(eventName, { bubbles: true, cancelable: true }),
        element && element.dispatchEvent(event)
    })
  }
  getSiteName() {
    return this.source
  }
  async fillForm(fromAgent = false) {
    let siteRulesSession = await (0, _siteRulesSession.beginSiteRulesSession)(this.getSiteName());
    return "off" === siteRulesSession.killswitchMode
      ? ((0, _trace.trackEvent)("autofill_killswitch_block", {
        site: this.getSiteName(),
        mode: "off",
        rule_version: siteRulesSession.trackingParams.rule_version
      }),
        _resolve.KILLSWITCH_BLOCKED)
      : this.doFillForm(fromAgent)
  }
  async doFillForm(fromAgent = false) {
    this.startTime = Date.now(),
      this.coverLetterFillTask = null,
      this.beforeFillForm && await this.beforeFillForm();
    let coverLetterPreparation = (0, _coverLetter.prepareCoverLetterFillTask)({
      rules: this.formRules,
      coverLetter: this.coverLetter,
      jobId: this.currentJobId,
      resumeId: this.resumeInfo?.id,
      tailorId: this.resumeInfo?.tailorId
    });
    if (this.formRules = coverLetterPreparation.rules,
      this.coverLetterFillTask = coverLetterPreparation.task,
      this.formRules?.length > 0) {
      let httpStatus = await this.getElementRules(
        this.formRules.map(rule => (0, _lodashEs.omit)(rule, ...RULE_DOM_KEYS)),
        fromAgent
      );
      if (window.top?.postMessage(
        _string.cleanObject({ type: _enums.MESSAGE_EVENTS.agentStartFillingFields }),
        { targetOrigin: "*" }
      ),
        httpStatus
          && [
            (0, _http.HTTP_STATUS_CODES).BAD_REQUEST,
            (0, _http.HTTP_STATUS_CODES).PAYMENT_REQUIRED,
            (0, _http.HTTP_STATUS_CODES).INTERNAL_SERVER_ERROR,
            (0, _http.HTTP_STATUS_CODES).CLIENT_REQUEST_TIMEOUT
          ].includes(httpStatus))
        return window !== window.top
          && window.top?.postMessage(
            _string.cleanObject({ type: _enums.MESSAGE_EVENTS.sendHttpStatusIframe, httpStatus: httpStatus }),
            { targetOrigin: "*" }
          ),
          httpStatus;
      if (httpStatus === _http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY)
        return window.top != window.top
          && window.top?.postMessage(
            _string.cleanObject({ type: _enums.MESSAGE_EVENTS.sendHttpStatusIframe, httpStatus: httpStatus }),
            { targetOrigin: "*" }
          ),
          httpStatus
    } else if (0 === this.formRules.length) return;
    "taleo" !== this.source && await this.clickAddAction(),
      this.fieldCanbeFill?.length > 0 && await this.fillUnstandardForm(),
      this.requestTime = Date.now();
    let result = await this.doFill();
    return result
  }
  initTypeIndex() {}
  async doFill() {
    return this.initFields(),
      await this.fillBasicInfo(),
      await this.executeAdditionalTasks(),
      await this.fillCoverLetterFields(),
      await this.postStatus("filling"),
      this.generateResult()
  }
  async fillBasicInfo() {
    let executors = [];
    for (let rule of (0, _coverLetter.withoutCoverLetterRules)(this.formRules)) {
      let executor = this.getFormElementExecutor(rule),
        executorList = Array.isArray(executor) ? executor : [executor];
      executors.push(...executorList)
    }
    (0, _lodashEs.isEmpty)(executors) || await (0, _executor.executeSequentially)(...executors)
  }
  async fillCoverLetterFields() {
    this.coverLetterFillTask
      && await (0, _coverLetter.fillPreparedCoverLetterTask)({
        task: this.coverLetterFillTask,
        coverLetter: this.coverLetter,
        answer: {
          regular: this.userInfo,
          education: this.education,
          workExperience: this.workExperience,
          skills: this.skills
        },
        updateMissedProgress: label => this.missingFields.push(label),
        operationConfig: {
          [_enums.FIELD_TYPE.TEXT]: async(rule, answers) => {
            let input = rule.$input,
              coverLetterText = answers[rule.label],
              isInputFillable = () => input
                && false !== input.isConnected
                && !input.disabled
                && !input.readOnly
                && input.matches?.(":disabled") !== true
                && input.getAttribute?.("aria-disabled") !== "true",
              isFilled = false;
            try {
              if (isInputFillable() && "string" == typeof coverLetterText && coverLetterText.trim()) {
                let fillResult = await (0, _input.fillDefaultInputField)(input, coverLetterText);
                isFilled = false !== fillResult
                  && isInputFillable()
                  && input.value === coverLetterText
                  && input.getAttribute?.("aria-invalid") !== "true"
                  && input.checkValidity?.() !== false
              }
            } catch {
              isFilled = false
            }
            return isFilled ? this.filledFields.push(rule.label) : this.missingFields.push(rule.label),
              isFilled
          }
        }
      })
  }
  getFormElementExecutor(rule, answer) {
    if (rule.type === _enums.FIELD_TYPE.COVER_LETTER) return [];
    try {
      answer = (0, _lodashEs.isEmpty)(answer) ? this.userInfo : answer;
      let{ label: label } = rule,
        executors = [],
        matchedKey = this.findMatchKeyField(label);
      if (rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT) {
        let hardCodeKeyByType = {
          [_enums.FIELD_TYPE.EDUCATION]: HARDCODE_KEY.education,
          [_enums.FIELD_TYPE.EMPLOYMENT]: HARDCODE_KEY.workExperience
        };
        if (!this.hardCodeConfig[hardCodeKeyByType[rule.type]])
          return console.error(`Hardcode config for ${rule.type} is missing`),
            [];
        let sectionExecutors = this.fillHardCodeSection(this.hardCodeConfig[hardCodeKeyByType[rule.type]]);
        if (sectionExecutors && sectionExecutors.length > 0)
          return this.filledFields.push(this.hardCodeConfig[hardCodeKeyByType[rule.type]].key === HARDCODE_KEY.education ? "Education" : "Employment"),
            sectionExecutors;
        return this.missingFields.push(this.hardCodeConfig[hardCodeKeyByType[rule.type]].key === HARDCODE_KEY.education ? "Education" : "Employment"),
          []
      }
      if (!matchedKey || (0, _lodashEs.isEmpty)(answer?.[matchedKey])) return this.missingFields.push(label), [];
      let methodName = this.executeMap[rule.type];
      if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
        let checkboxRule = rule;
        return checkboxRule?.$checkboxs?.map(checkbox => {
          executors.push({ func: this[methodName].bind(this, checkbox, label), delay: 0 })
        }),
          executors
      }
      let inputRule = rule;
      if (this.shouldSkipElement(inputRule.$input)) return executors;
      return executors.push({ func: this[methodName].bind(this, inputRule.$input, label), delay: 0 }),
        executors
    } catch (error) {
      console.error("Error in getFormElementExecutor:", error)
    }
  }
  async clickAddAction() {
    for (let configKey in this.hardCodeConfig) {
      let sectionConfig = this.hardCodeConfig[configKey],
        container = (0, _xpath.getFirstOrderedNode)(sectionConfig.container);
      if (!container) continue;
      let existingItems = (0, _xpath.getOrderedNodes)(sectionConfig.snapshot, container),
        records = sectionConfig.key === HARDCODE_KEY.education ? this.education : this.workExperience;
      await this.clickAddItemButton(
        container,
        this.hardCodeConfig[sectionConfig.key].addButton,
        records.length - existingItems.length
      )
    }
  }
  async clickAddItemButton(container, addButtonXPath, clickCount) {
    let addButton = (0, _xpath.getFirstOrderedNode)(addButtonXPath, container);
    if (addButton) {
      for (let i = 0; i < clickCount; i++) addButton.click(), await (0, _executor.delay)(500);
      await (0, _executor.delay)(500)
    }
  }
  fillHardCodeSection(sectionConfig) {
    let container = (0, _xpath.getFirstOrderedNode)(sectionConfig.container);
    if (!container) return;
    let itemNodes = (0, _xpath.getOrderedNodes)(sectionConfig.snapshot, container),
      records = sectionConfig.key === HARDCODE_KEY.education ? this.education : this.workExperience,
      executors = records?.flatMap((record, index) => {
        let itemNode = itemNodes[index];
        if (itemNode) return this.fillHardCodeItem(sectionConfig.fields, record, itemNode)
      });
    return executors.filter(executor => !(0, _lodashEs.isNil)(executor))
  }
  fillHardCodeItem(fields, record, itemNode) {
    return fields.map(({
      key: key,
      alternateKey: alternateKey,
      format: format,
      isCheckbox: isCheckbox,
      type: type,
      xpath: xpath,
      delay: delay = 2
    }) => {
      let fieldNode = (0, _xpath.getFirstOrderedNode)(xpath, itemNode),
        value = record[key] ?? record[alternateKey];
      format && (value = format(value, record));
      let methodName = this.executeMap[type];
      return fieldNode
        ? methodName
          ? {
            func: async() => {
              await this[methodName](fieldNode, key, value)
            },
            delay: delay
          }
          : {
            func: async() => {
              value && await (0, _input.fillDefaultInputField)(fieldNode, value)
            },
            delay: delay
          }
        : null
    })
  }
  async beforeFillForm() {}
}
