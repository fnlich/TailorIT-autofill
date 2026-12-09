import { isExactChoiceMatch } from "../methods/choice-match";
import dataurlToBlob from "dataurl-to-blob";
import { intersection, isEmpty, omit, isNil } from "lodash-es";
import { sendToBackground } from "../../platform/messaging";
import { Storage } from "../../platform/storage";
import { STATE_MAP } from "../../constants/general";
import { agentOriginalResume, agentTailorId, agentResumeId } from "../session";
import { requestAutofillResults, ResumeMissingCodeError, HTTPError } from "../methods/answer";
import { uploadFiles } from "../methods/dom";
import { prepareCoverLetterFillTask, withoutCoverLetterRules, fillPreparedCoverLetterTask } from "../methods/cover-letter";
import { sendProgressMessage, sendProgressPatchMessage } from "../methods/track";
import { createAutofillProgressSessionId } from "../../core/autofill-progress-protocol";
import { beginSiteRulesSession } from "../shared/site-rules-session";
import { KILLSWITCH_BLOCKED } from "../../core/site-rules/resolve";
import { trackEvent } from "../../utils/trace";
import { filterAutofillSubmitStatusSections } from "../../utils/autofill-field-reporting";
import { MIME_TYPE, MESSAGE_EVENTS, FIELD_TYPE } from "../../constants/core-enums";
import { getExtensionVersion, collectFormDataWithRepeatingGroups, removeEndStrings } from "../../core/utils";
import { getFirstOrderedNode, escapeXPath, getOrderedNodes } from "../../core/xpath";
import { CUSTOM_ERROR_CODES, HTTP_STATUS_CODES } from "../../utils/http-status";
import { STORAGE_KEY } from "../../constants/storage";
import { cleanObject } from "../../utils/string";
import { resolveCurrentJobId } from "../../utils/current-job-id";
import { removeSpecialCharacters } from "./utils";
import { fillCheckbox } from "./utils/checkbox";
import { delay as delayFromExecutor, executeSequentially } from "./utils/executor";
import { fillDefaultInputField } from "./utils/input";
import { RULE_DOM_KEYS, HARDCODE_KEY, CONFIG, STATE_RESIDE_PATTERN, ERROR_CLASS_NAMES, HARD_CODE_KEY_BY_TYPE } from "../../constants/fill/crawler";
const storage = new Storage();
export { HARDCODE_KEY };
export { CONFIG as config };
export function isMatched(sourceText, targetText) {
  if (!sourceText || !targetText || typeof sourceText !== "string" || typeof targetText !== "string") return false;
  const normalizedSource = removeSpecialCharacters(sourceText)?.replace(/\s*\*\s*/g, "")?.toLowerCase().trim();
  const normalizedTarget = removeSpecialCharacters(targetText)?.replace(/\s*\*\s*/g, "")?.toLowerCase().trim();
  return !!normalizedSource && !!normalizedTarget && normalizedSource === normalizedTarget;
}
export class AutoFillBase {
  declare coverLetter: any;
  declare coverLetterFillTask: any;
  declare currentJobId: any;
  declare dedup_fields: any;
  declare disableUploadResume: any;
  declare education: any;
  executeAdditionalTasks?(...args: any[]): any;
  declare executeMap: any;
  declare fetchPdfAsBlob: any;
  declare fieldAPIResponse: any;
  declare fieldCanbeFill: any;
  declare fieldRequiredStatus: any;
  declare filledFields: any;
  declare fillInputTextField: any;
  declare fillOriginSelectField: any;
  declare fillRadioCheckField: any;
  declare fillSelectField: any;
  declare fillUnstandardForm: any;
  declare findMatchKeyField: any;
  formatUserInfo?(...args: any[]): any;
  declare formRules: any;
  declare generateSubmitStatus: any;
  declare hardCodeConfig: any;
  declare hardCodeKeys: any;
  declare hasSentProgressSnapshot: any;
  declare initFields: any;
  declare missingFields: any;
  declare postStatus: any;
  declare progressSessionId: any;
  declare requestTime: any;
  declare resumeInfo: any;
  declare resumeInput: any;
  shouldSkipElement?(...args: any[]): any;
  declare skills: any;
  declare source: any;
  declare startTime: any;
  declare submitButtonText: any;
  declare token: any;
  declare uploadFiles: any;
  declare userInfo: any;
  declare userInput: any;
  declare workExperience: any;
  constructor() {
    this.userInfo = {};
    this.coverLetterFillTask = null;
    this.education = [];
    this.workExperience = [];
    this.skills = [];
    this.userInput = [];
    this.submitButtonText = "";
    this.fieldCanbeFill = [];
    this.fieldRequiredStatus = [];
    this.fieldAPIResponse = [];
    this.missingFields = [];
    this.filledFields = [];
    this.progressSessionId = createAutofillProgressSessionId();
    this.hasSentProgressSnapshot = false;
    this.hardCodeKeys = [];
    this.disableUploadResume = false;
    this.formRules = [];
    this.resumeInput = null;
    this.source = "autoFill";
    this.initFields = () => {
      this.progressSessionId = createAutofillProgressSessionId();
      this.hasSentProgressSnapshot = false;
      const createProgressHandler = status => ({
        set: (target, property, value) => {
          target[property] = value;
          if (property === "length" || !/^\d+$/.test(property)) return true;
          if (!this.hasSentProgressSnapshot) {
            const {
              missingFields: snapshotMissingFields,
              filledField: snapshotFilledFields
            } = this.dedup_fields();
            sendProgressMessage({
              missingFields: snapshotMissingFields,
              filledFields: snapshotFilledFields,
              fieldRequiredStatus: this.fieldRequiredStatus,
              currentField: null
            }, this.progressSessionId, this.userInfo);
            this.hasSentProgressSnapshot = true;
            return true;
          }
          const label = String(value ?? "").replace("*", "").trim();
          if (!label) return true;
          const requiredField = this.fieldRequiredStatus.find(field => isMatched(field.label, label));
          if (typeof sendProgressPatchMessage === "function") sendProgressPatchMessage({
            sessionId: this.progressSessionId,
            fieldResult: {
              label,
              status
            },
            requiredField: requiredField ? {
              label: requiredField.label,
              required: requiredField.required
            } : undefined
          });else {
            const {
              missingFields,
              filledField: filledFields
            } = this.dedup_fields();
            sendProgressMessage({
              missingFields,
              filledFields,
              fieldRequiredStatus: this.fieldRequiredStatus,
              currentField: null
            }, this.progressSessionId, this.userInfo);
          }
          return true;
        }
      });
      this.missingFields = new Proxy([], createProgressHandler("missing"));
      this.filledFields = new Proxy([], createProgressHandler("filled"));
    };
    this.dedup_fields = () => {
      const missingFields = [];
      const filledFields = [];
      let seenLabels = new Set([]);
      for (let missingField of this.missingFields) if (missingField) {
        missingField = missingField.replace("*", "").trim();
        if (!seenLabels.has(missingField)) {
          missingFields.push(missingField);
          seenLabels.add(missingField);
        }
      }
      for (let filledField of (seenLabels = new Set([]), this.filledFields)) if (filledField) {
        filledField = filledField.replace("*", "").trim();
        if (!seenLabels.has(filledField)) {
          filledFields.push(filledField);
          seenLabels.add(filledField);
        }
      }
      return {
        missingFields,
        filledField: filledFields
      };
    };
    this.generateSubmitStatus = status => {
      const {
        missingFields,
        filledField: filledFields
      } = this.dedup_fields();
      const totalFields = this.fieldRequiredStatus.map(field => field.label);
      const requiredFields = this.fieldRequiredStatus.filter(field => field.required).map(field => field.label);
      const filledRequiredFields = intersection(requiredFields, filledFields);
      const submitStatus = {
        status,
        url: window.location.href,
        version: getExtensionVersion(),
        requiredFields,
        missingFields,
        filledFields,
        filledCount: filledFields.length,
        requiredCount: requiredFields.length,
        filledRequiredCount: filledRequiredFields.length,
        filledRequiredFields,
        totalCount: totalFields.length,
        totalFields,
        userInput: [],
        requestTime: Number(((this.requestTime - this.startTime) / 1000).toFixed(2)),
        fillTime: Number(((Date.now() - this.requestTime) / 1000).toFixed(2)),
        formData: collectFormDataWithRepeatingGroups()
      };
      return filterAutofillSubmitStatusSections(submitStatus, this.fieldRequiredStatus);
    };
    this.postStatus = async status => {
      const submitStatus = this.generateSubmitStatus(status);
      await sendToBackground({
        name: "saveSubmitStatus",
        body: {
          submitStatus,
          status: "filling"
        }
      });
    };
    this.findMatchKeyField = label => {
      for (const key in this.userInfo) if (isMatched(label, key)) return key;
      return null;
    };
    this.fillInputTextField = async (input, label, value) => {
      const matchedKey = this.findMatchKeyField(label);
      if (value === undefined && (!matchedKey || this.userInfo?.[matchedKey] === "")) {
        this.missingFields.push(label);
        return;
      }
      await fillDefaultInputField(input, value || (this.userInfo?.[matchedKey] ?? ""));
      this.filledFields.push(label);
    };
    this.fillRadioCheckField = async (checkbox, label) => {
      const matchedKey = this.findMatchKeyField(label);
      if (!matchedKey || this.userInfo?.[matchedKey] === "") {
        this.missingFields.push(label);
        return;
      }
      const answer = this.userInfo[matchedKey];
      const optionText = (checkbox.parentNode.innerText || checkbox.parentNode.parentNode.innerText || (getFirstOrderedNode("./preceding::label[1]", checkbox) as HTMLLabelElement).innerText).toLowerCase().trim().replace("*", "");
      if (optionText === "" || (Array.isArray(answer) ? answer : [answer]).some(answerItem => answerItem === "")) {
        this.missingFields.push(label);
        return;
      }
      if ((Array.isArray(answer) ? answer : [answer]).some(answerItem => isExactChoiceMatch(optionText, answerItem)) || this.checkYesNo(Array.isArray(answer) ? answer[0] : answer, optionText, label)) {
        await fillCheckbox(checkbox, true);
        this.filledFields.push(label);
        await delayFromExecutor(200);
        return;
      }
      if (!this.missingFields.includes(label)) this.missingFields.push(label);
    };
    this.fillSelectField = async (select, label) => {
      const matchedKey = this.findMatchKeyField(label);
      if (this.userInfo?.domains?.includes("greenhouse") && (select.classList?.contains("degree") || select.classList?.contains("discipline"))) return;
      if (!matchedKey || this.userInfo?.[matchedKey] === "") {
        select.blur();
        this.missingFields.push(label);
        return;
      }
      const answers = Array.isArray(this.userInfo[matchedKey]) ? this.userInfo[matchedKey] : [this.userInfo[matchedKey]];
      const focusEvent = new FocusEvent("focus", {
        bubbles: true,
        cancelable: true,
        view: window
      });
      select.dispatchEvent(focusEvent);
      select.focus();
      if (select.options && select.options.length > 0) for (let i = 0; i < select.options.length; i++) {
        const option = select.options[i];
        if (option && option?.value && option?.text && answers.some(answer => isMatched(answer, option.text))) {
          option?.click();
          option.dispatchEvent(new MouseEvent("mousedown", {
            bubbles: true,
            cancelable: true
          }));
          option.dispatchEvent(new MouseEvent("mouseup", {
            bubbles: true,
            cancelable: true
          }));
          option.selected = true;
          const changeEvent = new Event("change", {
            bubbles: true,
            cancelable: true
          });
          select.dispatchEvent(changeEvent);
          select.blur();
          this.filledFields.push(label);
          return;
        }
      }
      select.blur();
      this.missingFields.push(label);
    };
    this.fillOriginSelectField = (select, _label, optionText) => {
      const options = select.options;
      if (!options) {
        console.error("No options found for select element", optionText);
        return;
      }
      for (let i = 0; i < options.length; i++) if (options[i].text === optionText || options[i].title === optionText) {
        options[i].selected = true;
        select.dispatchEvent(new Event("change", {
          bubbles: true
        }));
        return;
      }
    };
    this.fillUnstandardForm = async () => {};
    this.fetchPdfAsBlob = async () => {
      let resumeResponse;
      let extension = "";
      if (this.resumeInfo.useOriginalResume || agentOriginalResume && !agentTailorId && !this.resumeInfo.tailor) extension = (resumeResponse = await sendToBackground({
        name: "getResumeBlob",
        body: {
          resumeId: this.resumeInfo.id || agentResumeId
        }
      })).extension;else if (this.resumeInfo.tailor) {
        resumeResponse = await sendToBackground({
          name: "getTailorResumeBlob",
          body: {
            tailorResume: this.resumeInfo.tailorResume,
            template: this.resumeInfo.template
          }
        });
        extension = "pdf";
      } else if (this.resumeInfo.diagnoseId) {
        resumeResponse = await sendToBackground({
          name: "getBaseResumeBlob",
          body: {
            resumeId: this.resumeInfo.id,
            template: this.resumeInfo.template
          }
        });
        extension = "pdf";
      } else if (this.resumeInfo.id) extension = (resumeResponse = await sendToBackground({
        name: "getResumeBlob",
        body: {
          resumeId: this.resumeInfo.id
        }
      })).extension;
      if (!resumeResponse) throw Error("No resume found");
      const base64URL = resumeResponse.base64URL;
      const resumeBlob = dataurlToBlob(base64URL);
      const fileBlob = new Blob([resumeBlob]);
      const dataTransfer = new DataTransfer();
      const resumeBaseName = this.resumeInfo.resumeName.replace(/\.[^/.]+$/, "");
      dataTransfer.items.add(new File([fileBlob], `${resumeBaseName}.${extension}`, {
        type: MIME_TYPE[extension] || MIME_TYPE.pdf,
        lastModified: Date.now()
      }));
      return dataTransfer;
    };
    this.uploadFiles = async () => {
      if (!this.resumeInput || this.resumeInput.type !== "file" || this.resumeInput.isConnected === false) return;
      const updateRequiredStatus = requiredField => {
        const fieldIndex = this.fieldRequiredStatus.findIndex(field => field.label === requiredField.label);
        if (fieldIndex === -1) this.fieldRequiredStatus.push(requiredField);else this.fieldRequiredStatus[fieldIndex] = requiredField;
      };
      const isRequired = this.resumeInput.required || this.resumeInput.getAttribute("aria-required") === "true";
      updateRequiredStatus({
        label: "Resume/CV",
        required: isRequired
      });
      this.filledFields = this.filledFields.filter(filledLabel => filledLabel !== "Resume/CV");
      if (!this.missingFields.includes("Resume/CV")) this.missingFields.push("Resume/CV");
      if (!this.disableUploadResume) try {
        const dataTransfer = await this.fetchPdfAsBlob();
        await uploadFiles(this.resumeInput, dataTransfer, updateRequiredStatus, uploadedLabel => {
          this.missingFields = this.missingFields.filter(missingLabel => missingLabel !== uploadedLabel);
          if (!this.filledFields.includes(uploadedLabel)) this.filledFields.push(uploadedLabel);
        }, "Resume/CV", isRequired);
      } catch {
        console.error("Resume upload could not be completed");
      }
    };
    this.init();
  }
  async init() {
    const href = window.location.href;
    const hostname = new URL(href).hostname;
    this.userInfo.domain = hostname;
    const disableUploadResume = await storage.get(STORAGE_KEY.DISABLE_RESUME_UPLOAD);
    this.disableUploadResume = disableUploadResume;
  }
  async getSiteToken() {
    if (this.token) return this.token;
    const token = await sendToBackground({
      name: "getSiteToken",
      body: {
        url: removeEndStrings(window.location.href)
      }
    });
    this.token = token;
    return token;
  }
  async getElementRules(elements, fromAgent) {
    let response;
    const token = await this.getSiteToken();
    const jobId = resolveCurrentJobId();
    try {
      response = await requestAutofillResults({
        token,
        url: removeEndStrings(window.location.href),
        elements,
        parser: "internal",
        source: this.source ?? "autoFill",
        fromAgent: !!(fromAgent || agentTailorId || agentResumeId),
        ...(jobId && {
          jobId
        }),
        ...(this.resumeInfo?.id && {
          resumeId: this.resumeInfo.id
        }),
        ...(this.resumeInfo?.tailorId && {
          tailorId: this.resumeInfo.tailorId
        })
      });
    } catch (error) {
      if (error instanceof ResumeMissingCodeError) return CUSTOM_ERROR_CODES.RESUME_MISSING_KEY;
      if (error instanceof HTTPError) return /^\d+$/.test(error.message) ? Number(error.message) : error.message;
      throw error;
    }
    return response?.data?.data === CUSTOM_ERROR_CODES.RESUME_MISSING_KEY ? CUSTOM_ERROR_CODES.RESUME_MISSING_KEY : response?.data?.HTTP_STATUS ? response?.data?.HTTP_STATUS : void this.initUserData(response);
  }
  async initUserData(response) {
    this.fieldRequiredStatus = this.formRules;
    this.fieldAPIResponse = response.data?.fill_data_list;
    this.education = response.data?.profile_data?.Education ?? response.data?.profile_data?.education ?? response.data?.profile_data?.EDUCATION ?? [];
    this.workExperience = response.data?.profile_data?.Employment ?? response.data?.profile_data?.employment ?? response.data?.profile_data?.EMPLOYMENT ?? [];
    this.skills = response.data?.profile_data?.skills;
    const state = response.data?.profile_data?.state;
    this.fieldAPIResponse?.forEach(fillData => {
      if (fillData?.name) {
        if (fillData.name.match(STATE_RESIDE_PATTERN)) this.userInfo[fillData?.name] = STATE_MAP[state];else this.userInfo[fillData?.name] = fillData?.value;
      }
      this.fieldCanbeFill.push(fillData);
    });
    this.formatUserInfo(response.data);
    this.submitButtonText = this.submitButtonText ?? response.data.submit_button;
    this.bindSubmitButton();
  }
  async bindSubmitButton() {
    const submitButtonXPath = `//*[contains(text(), ${escapeXPath(this.submitButtonText)}) or contains(@value, ${escapeXPath(this.submitButtonText)})]`;
    const submitButton = getFirstOrderedNode(submitButtonXPath);
    if (submitButton) submitButton.addEventListener("click", this.handleFormSubmit.bind(this));
  }
  async handleFormSubmit(event) {
    const submittedForm = event.target;
    const submitStatus = this.generateSubmitStatus("submit");
    const errorSelector = ERROR_CLASS_NAMES.map(className => `.${className}`).join(",");
    const errorElements = document.querySelectorAll(errorSelector);
    if (isEmpty(errorElements)) await sendToBackground({
      name: "saveSubmitStatus",
      body: {
        submitStatus,
        status: "submit",
        submittedForm
      }
    });
  }
  generateResult() {
    const {
      missingFields,
      filledField: filledFields
    } = this.dedup_fields();
    const result = {
      missingFields,
      filledFields,
      fieldRequiredStatus: this.fieldRequiredStatus.map(field => omit(field, ...RULE_DOM_KEYS)),
      userAutoFillResponse: this.userInfo
    };
    window.top?.postMessage(cleanObject({
      type: MESSAGE_EVENTS.autoFillResultFromIframe,
      data: result
    }), {
      targetOrigin: "*"
    });
    return result;
  }
  checkYesNo(answer, optionText, label) {
    return answer.toLowerCase() === "true" && optionText.toLowerCase() === "yes" || answer.toLowerCase() === "false" && optionText.toLowerCase() === "no" || optionText.includes("have read") && answer.toLowerCase() === "true" || isMatched(optionText, label) && answer.toLowerCase() === "true";
  }
  triggerEvents(element, eventNames) {
    eventNames.forEach(eventName => {
      let event = new Event(eventName, {
        bubbles: true,
        cancelable: true
      });
      event = ["mousedown", "mouseup", "click"].includes(eventName) ? new MouseEvent(eventName, {
        bubbles: true,
        cancelable: true
      }) : ["keydown", "keyup", "keypress"].includes(eventName) ? new KeyboardEvent(eventName, {
        bubbles: true,
        cancelable: true,
        keyCode: 13
      }) : new Event(eventName, {
        bubbles: true,
        cancelable: true
      });
      if (element) element.dispatchEvent(event);
    });
  }
  getSiteName() {
    return this.source;
  }
  async fillForm(fromAgent = false) {
    const siteRulesSession = await beginSiteRulesSession(this.getSiteName());
    return siteRulesSession.killswitchMode === "off" ? (trackEvent("autofill_killswitch_block", {
      site: this.getSiteName(),
      mode: "off",
      rule_version: siteRulesSession.trackingParams.rule_version
    }), KILLSWITCH_BLOCKED) : this.doFillForm(fromAgent);
  }
  async doFillForm(fromAgent = false) {
    this.startTime = Date.now();
    this.coverLetterFillTask = null;
    if (this.beforeFillForm) await this.beforeFillForm();
    const coverLetterPreparation = prepareCoverLetterFillTask({
      rules: this.formRules,
      coverLetter: this.coverLetter,
      jobId: this.currentJobId,
      resumeId: this.resumeInfo?.id,
      tailorId: this.resumeInfo?.tailorId
    });
    this.formRules = coverLetterPreparation.rules;
    this.coverLetterFillTask = coverLetterPreparation.task;
    if (this.formRules?.length > 0) {
      const httpStatus = await this.getElementRules(this.formRules.map(rule => omit(rule, ...RULE_DOM_KEYS)), fromAgent);
      window.top?.postMessage(cleanObject({
        type: MESSAGE_EVENTS.agentStartFillingFields
      }), {
        targetOrigin: "*"
      });
      if (httpStatus && [HTTP_STATUS_CODES.BAD_REQUEST, HTTP_STATUS_CODES.PAYMENT_REQUIRED, HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR, HTTP_STATUS_CODES.CLIENT_REQUEST_TIMEOUT].includes(httpStatus)) {
        if (window !== window.top) window.top?.postMessage(cleanObject({
          type: MESSAGE_EVENTS.sendHttpStatusIframe,
          httpStatus
        }), {
          targetOrigin: "*"
        });
        return httpStatus;
      }
      if (httpStatus === CUSTOM_ERROR_CODES.RESUME_MISSING_KEY) {
        if (window.top != window.top) window.top?.postMessage(cleanObject({
          type: MESSAGE_EVENTS.sendHttpStatusIframe,
          httpStatus
        }), {
          targetOrigin: "*"
        });
        return httpStatus;
      }
    } else if (this.formRules.length === 0) return;
    if (this.source !== "taleo") await this.clickAddAction();
    if (this.fieldCanbeFill?.length > 0) await this.fillUnstandardForm();
    this.requestTime = Date.now();
    const result = await this.doFill();
    return result;
  }
  initTypeIndex() {}
  async doFill() {
    this.initFields();
    await this.fillBasicInfo();
    await this.executeAdditionalTasks();
    await this.fillCoverLetterFields();
    await this.postStatus("filling");
    return this.generateResult();
  }
  async fillBasicInfo() {
    const executors = [];
    for (const rule of withoutCoverLetterRules(this.formRules)) {
      const executor = this.getFormElementExecutor(rule);
      const executorList = Array.isArray(executor) ? executor : [executor];
      executors.push(...executorList);
    }
    if (!isEmpty(executors)) await executeSequentially(...executors);
  }
  async fillCoverLetterFields() {
    if (this.coverLetterFillTask) await fillPreparedCoverLetterTask({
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
        [FIELD_TYPE.TEXT]: async (rule, answers) => {
          const input = rule.$input;
          const coverLetterText = answers[rule.label];
          const isInputFillable = () => input && input.isConnected !== false && !input.disabled && !input.readOnly && input.matches?.(":disabled") !== true && input.getAttribute?.("aria-disabled") !== "true";
          let isFilled = false;
          try {
            if (isInputFillable() && typeof coverLetterText === "string" && coverLetterText.trim()) {
              const fillResult = await fillDefaultInputField(input, coverLetterText);
              isFilled = fillResult !== false && isInputFillable() && input.value === coverLetterText && input.getAttribute?.("aria-invalid") !== "true" && input.checkValidity?.() !== false;
            }
          } catch {
            isFilled = false;
          }
          if (isFilled) this.filledFields.push(rule.label);else this.missingFields.push(rule.label);
          return isFilled;
        }
      }
    });
  }
  getFormElementExecutor(rule, answer?) {
    if (rule.type === FIELD_TYPE.COVER_LETTER) return [];
    try {
      answer = isEmpty(answer) ? this.userInfo : answer;
      const {
        label
      } = rule;
      const executors = [];
      const matchedKey = this.findMatchKeyField(label);
      if (rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT) {
        if (!this.hardCodeConfig[HARD_CODE_KEY_BY_TYPE[rule.type]]) {
          console.error(`Hardcode config for ${rule.type} is missing`);
          return [];
        }
        const sectionExecutors = this.fillHardCodeSection(this.hardCodeConfig[HARD_CODE_KEY_BY_TYPE[rule.type]]);
        if (sectionExecutors && sectionExecutors.length > 0) {
          this.filledFields.push(this.hardCodeConfig[HARD_CODE_KEY_BY_TYPE[rule.type]].key === HARDCODE_KEY.education ? "Education" : "Employment");
          return sectionExecutors;
        }
        this.missingFields.push(this.hardCodeConfig[HARD_CODE_KEY_BY_TYPE[rule.type]].key === HARDCODE_KEY.education ? "Education" : "Employment");
        return [];
      }
      if (!matchedKey || isEmpty(answer?.[matchedKey])) {
        this.missingFields.push(label);
        return [];
      }
      const methodName = this.executeMap[rule.type];
      if (rule.type === FIELD_TYPE.CHECKBOX) {
        const checkboxRule = rule;
        checkboxRule?.$checkboxs?.map(checkbox => {
          executors.push({
            func: this[methodName].bind(this, checkbox, label),
            delay: 0
          });
        });
        return executors;
      }
      const inputRule = rule;
      if (this.shouldSkipElement(inputRule.$input)) return executors;
      executors.push({
        func: this[methodName].bind(this, inputRule.$input, label),
        delay: 0
      });
      return executors;
    } catch (error) {
      console.error("Error in getFormElementExecutor:", error);
    }
  }
  async clickAddAction() {
    for (const configKey in this.hardCodeConfig) {
      const sectionConfig = this.hardCodeConfig[configKey];
      const container = getFirstOrderedNode(sectionConfig.container);
      if (!container) continue;
      const existingItems = getOrderedNodes(sectionConfig.snapshot, container);
      const records = sectionConfig.key === HARDCODE_KEY.education ? this.education : this.workExperience;
      await this.clickAddItemButton(container, this.hardCodeConfig[sectionConfig.key].addButton, records.length - existingItems.length);
    }
  }
  async clickAddItemButton(container, addButtonXPath, clickCount) {
    const addButton = getFirstOrderedNode(addButtonXPath, container) as HTMLButtonElement;
    if (addButton) {
      for (let i = 0; i < clickCount; i++) {
        addButton.click();
        await delayFromExecutor(500);
      }
      await delayFromExecutor(500);
    }
  }
  fillHardCodeSection(sectionConfig) {
    const container = getFirstOrderedNode(sectionConfig.container);
    if (!container) return;
    const itemNodes = getOrderedNodes(sectionConfig.snapshot, container);
    const records = sectionConfig.key === HARDCODE_KEY.education ? this.education : this.workExperience;
    const executors = records?.flatMap((record, index) => {
      const itemNode = itemNodes[index];
      if (itemNode) return this.fillHardCodeItem(sectionConfig.fields, record, itemNode);
    });
    return executors.filter(executor => !isNil(executor));
  }
  fillHardCodeItem(fields, record, itemNode) {
    return fields.map(({
      key,
      alternateKey,
      format,
      isCheckbox,
      type,
      xpath,
      delay = 2
    }) => {
      const fieldNode = getFirstOrderedNode(xpath, itemNode);
      let value = record[key] ?? record[alternateKey];
      if (format) value = format(value, record);
      const methodName = this.executeMap[type];
      return fieldNode ? methodName ? {
        func: async () => {
          await this[methodName](fieldNode, key, value);
        },
        delay
      } : {
        func: async () => {
          if (value) await fillDefaultInputField(fieldNode, value);
        },
        delay
      } : null;
    });
  }
  async beforeFillForm(): Promise<any> {}
}
