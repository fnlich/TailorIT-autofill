import { sendToBackground } from "../../platform/messaging";
import { checkpoint } from "../../fill/methods/cancellation";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { withoutCoverLetterRules } from "../../fill/methods/cover-letter";
import { getSiteToken, getElementRules, HTTPError, ResumeMissingCodeError, getRegularOperations } from "../../fill/methods/answer";
import { sendHttpStatusMessage, bindSubmitButton, generateSubmitStatus } from "../../fill/methods/track";
import { FIELD_TYPE, MESSAGE_EVENTS } from "../../constants/core-enums";
import { cleanObject } from "../../utils/string";
import { BaseFiller } from "../base-filler";
import { formatAnswer } from "./answer";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupField, uploadResume } from "./operations";
import { extractRules, getFormSnapshot, getCoverLetterStatus } from "./rules";
import { resolveJazzhrTrackingButton, getJazzhrSubmitButton } from "./tracking";
import { DISABILITY_SIGNATURE_DATE_INPUT_ID } from "../../constants/sites/jazzhr";
function isDisabilitySignatureDateRule(rule) {
  return rule.type === FIELD_TYPE.DATE && rule.$input?.id === DISABILITY_SIGNATURE_DATE_INPUT_ID;
}
function getCurrentDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
export class Jazzhr extends BaseFiller {
  declare answerPairAutofillSnapshot: any;
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, value) => fillInputTextField(rule.$input, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: (rule, value) => fillInputTextField(rule.$input, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, value) => fillSelectField(rule, value),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, value) => fillCheckboxField(rule, value),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, value) => fillRadioGroupField(rule, value),
        options: {
          expectArray: true
        }
      }
    };
  }
  async extractFormRules() {
    return extractRules().filter(rule => rule.required || rule.type !== FIELD_TYPE.CHECKBOX || !/^i consent to receive sms\s*\/\s*text messages regarding my job application\b/i.test(rule.label));
  }
  getSiteName() {
    return "jazzhr";
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  async getAutofillSnapshot(rules) {
    this.answerPairAutofillSnapshot = getFormSnapshot(rules);
    return this.answerPairAutofillSnapshot;
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    return resolveJazzhrTrackingButton(target);
  }
  normalizeAutofillAnswerPairTrackingData(trackingData) {
    const {
      extraData: _extraData,
      ...restTrackingData
    } = trackingData;
    return {
      ...restTrackingData,
      formUrl: trackingData.formUrl || window.location.href,
      autofillSnapshot: this.answerPairAutofillSnapshot ?? trackingData.autofillSnapshot
    };
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getCoverLetterStatus());
  }
  async doFillForm(jobInfo) {
    this.resetFalconResponseAccumulator();
    this.timeTrace.rulesParseStartTime = Date.now();
    this.progressTracker.clear();
    this.taskQueue.clear();
    const rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    try {
      if (!this.token) this.token = await getSiteToken();
      const requestRules = rules.filter(rule => {
        const lowerLabel = rule.label.toLowerCase();
        return (!lowerLabel.includes("start date") || rule.$input?.id === "resumator-start-value") && !lowerLabel.includes("human check");
      });
      this.timeTrace.requestStartTime = Date.now();
      const falconResponseRun = this.captureFalconResponseRun();
      const elementRulesResponse = await getElementRules(requestRules, "jazzhr", this.token, jobInfo, this.resumeInfo.id, this.resumeInfo.tailorId);
      this.recordFalconResponse(elementRulesResponse, falconResponseRun);
      this.answer = formatAnswer(elementRulesResponse);
      this.timeTrace.fillStartTime = Date.now();
    } catch (error) {
      if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
        sendHttpStatusMessage(error.message);
        return error.message;
      }
      console.error("Unknown error occurred:", error);
    }
    checkpoint();
    const submitButton = getJazzhrSubmitButton(document.body);
    if (submitButton) bindSubmitButton(submitButton.textContent || "Submit", this.progressTracker.fieldStatus, this.timeTrace);
    const operations = withoutCoverLetterRules(rules).flatMap(rule => {
      if (!isDisabilitySignatureDateRule(rule)) return getRegularOperations([rule], this.answer.regular, this.operationConfig);
      const currentDate = getCurrentDateString();
      console.info("[JazzHR][disability-signature] filling current date", {
        fieldId: DISABILITY_SIGNATURE_DATE_INPUT_ID,
        format: "YYYY-MM-DD",
        date: currentDate
      });
      return getRegularOperations([rule], {
        [rule.label]: currentDate
      }, this.operationConfig);
    });
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume/CV");else this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
    await this.fillCoverLetterFields();
    await this.executeSiteSpecificSteps(withoutCoverLetterRules(rules));
    const submitStatus = generateSubmitStatus("filling", this.progressTracker.fieldStatus, this.timeTrace);
    if (submitStatus.formData) submitStatus.formData = this.filterFormData(submitStatus.formData);
    await sendToBackground({
      name: "saveSubmitStatus",
      body: {
        submitStatus,
        status: "filling"
      }
    });
    window.top?.postMessage(cleanObject({
      type: MESSAGE_EVENTS.autoFillResultFromIframe,
      data: this.progressTracker.fieldStatus
    }), {
      targetOrigin: "*"
    });
    return this.progressTracker.generateFinalProgress();
  }
  submitApplication() {
    const submitButton = getJazzhrSubmitButton(document.body) as HTMLButtonElement;
    if (submitButton) submitButton.click();
  }
  filterFormData(formData) {
    if (!formData || typeof formData !== "object") return formData;
    const filteredFormData = {};
    for (const [key, value] of Object.entries(formData)) if (key !== "resumator-questionnaire") {
      if (Array.isArray(value)) {
        const filledEntries = value.filter(entry => {
          if (entry == null) return false;
          if (typeof entry === "object") {
            const hasFilledValue = Object.values(entry).some(fieldValue => typeof fieldValue === "object" && fieldValue !== null ? fieldValue.value !== null && fieldValue.value !== undefined && fieldValue.value !== "" : fieldValue != null && fieldValue !== "");
            return hasFilledValue;
          }
          return true;
        });
        const filledRatio = filledEntries.length / value.length;
        if (filledRatio < 0.2) continue;
      }
      filteredFormData[key] = value;
    }
    return filteredFormData;
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.answerPairAutofillSnapshot = null;
  }
}
