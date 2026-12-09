// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { checkpoint } from "../fill/methods/cancellation";
import { findValueInRecord, getRegularOperations } from "../fill/methods/answer";
import { BaseFiller } from "./base-filler";
import { formatAnswer } from "./zohorecruit-v2/answer";
import { fillSelect, preExpandForm, expandForm, fillEducation, fillExperience, getZohoV2ResumeUploadState, uploadResume } from "./zohorecruit-v2/operations";
import { selectZohoAutocompleteOption } from "./zohorecruit/operations";
import { getRules, getFormSnapshot, getAdditionalFormSnapshotData } from "./zohorecruit-v2/rules";
import { FIELD_TYPE } from "../constants/core-enums";
import { trackEvent } from "../utils/trace";
import { SUBMIT_BUTTON_XPATH } from "../constants/sites/zohorecruit-v2";
function hasWebToLeadsForm() {
  return !!document.querySelector("form[name*='WebToLeads']");
}
function normalizeLabelText(text) {
  return String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function getNormalizedRuleLabels(rule) {
  return [rule?.label, rule?.name].map(labelText => normalizeLabelText(labelText));
}
function isAddressFieldLabel(normalizedLabel) {
  return ["city", "ville", "country", "pays", "state", "province", "state/province", "etat", "etat/province", "zip", "zip code", "zip/postal code", "postal code", "code postal"].includes(normalizedLabel);
}
function isAddressRule(rule) {
  return getNormalizedRuleLabels(rule).some(isAddressFieldLabel);
}
function isCityRule(rule) {
  return getNormalizedRuleLabels(rule).some(normalizedLabel => ["city", "ville"].includes(normalizedLabel));
}
function findFirstAnswerValue(candidateKeys, regularAnswer) {
  for (const candidateKey of candidateKeys) try {
    return String(findValueInRecord(candidateKey, regularAnswer) || "").trim();
  } catch {
    continue;
  }
  return "";
}
function getRuleInputValue(rule) {
  const input = rule?.$input;
  return String(input?.value ?? "").trim();
}
async function fillAddressAutocompleteFields(rules, regularAnswer, progressTracker) {
  const addressRules = rules.filter(isAddressRule);
  const cityRule = addressRules.find(isCityRule);
  const cityInput = cityRule?.$input;
  if (!cityInput?.closest?.("lyte-autocomplete, lyte-dropdown")) return false;
  const cityValue = findFirstAnswerValue(["City", "Ville"], regularAnswer);
  if (!cityValue) return false;
  const isOptionSelected = await selectZohoAutocompleteOption(cityRule, cityValue, [findFirstAnswerValue(["State/Province", "State", "Province", "État/Province", "Etat/Province"], regularAnswer), findFirstAnswerValue(["Country", "Pays"], regularAnswer), findFirstAnswerValue(["Zip/Postal Code", "Zip Code", "Postal Code", "ZIP", "Code postal"], regularAnswer)]);
  if (!isOptionSelected) return false;
  for (const addressRule of (await new Promise(resolve => setTimeout(resolve, 300)), addressRules)) if (getRuleInputValue(addressRule) && !progressTracker.fieldStatus.filledFields.includes(addressRule.label)) progressTracker.updateFilledProgress(addressRule.label);
  return true;
}
async function clickInterestedButton() {
  const buttons = Array.from(document.querySelectorAll("button.lyte-button, button[type='button']"));
  const interestedButton = buttons.find(button => {
    const buttonText = button.textContent?.replace(/\s+/g, " ").trim().toLowerCase();
    return buttonText === "i'm interested" || buttonText === "i am interested";
  });
  return !!interestedButton && (interestedButton.scrollIntoView({
    block: "center",
    inline: "center"
  }), interestedButton.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  })), interestedButton.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  })), interestedButton.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  })), true);
}
async function getRulesWithInterestFallback() {
  let rules = await getRules();
  if (rules.length > 0 || hasWebToLeadsForm()) return rules;
  const isInterestedClicked = await clickInterestedButton();
  if (!isInterestedClicked) return rules;
  for (let attempt = 0; attempt < 10 && (await new Promise(resolve => setTimeout(resolve, 500)), !((rules = await getRules()).length > 0 || hasWebToLeadsForm())); attempt++);
  return rules;
}
export class ZohoRecruitV2 extends BaseFiller {
  declare disableUploadResume: any;
  declare rules: any;
  declare trackingAdditionalAutofillData: any;
  declare trackingAutofillSnapshot: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: async (rule, value) => {
          const input = rule.$input;
          if (!input || !input.isConnected || input.readOnly || input.matches(":disabled") || value == null) return false;
          const textValue = String(value);
          const probeInput = input.cloneNode(false);
          probeInput.value = textValue;
          return !!(probeInput.value === textValue && probeInput.checkValidity()) && (input.value = textValue, input.dispatchEvent(new Event("input", {
            bubbles: true
          })), input.dispatchEvent(new Event("change", {
            bubbles: true
          })), input.dispatchEvent(new Event("blur", {
            bubbles: true
          })), input.isConnected && !input.readOnly && !input.matches(":disabled") && input.value === textValue && input.checkValidity());
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: async (rule, value) => rule.$input instanceof HTMLSelectElement && fillSelect(rule.$input, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: async (rule, value) => {
          const checkbox = rule.$input;
          if (!checkbox || !checkbox.isConnected || checkbox.type !== "checkbox" || checkbox.matches(":disabled")) return false;
          const normalizedValue = typeof value === "string" ? value.trim().toLowerCase() : value;
          if (![true, false, "true", "false", "yes", "no"].includes(normalizedValue)) return false;
          const shouldCheck = normalizedValue === true || normalizedValue === "true" || normalizedValue === "yes";
          if (checkbox.checked !== shouldCheck) checkbox.click();
          return checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.checked === shouldCheck && checkbox.checkValidity();
        },
        options: {
          expectArray: false
        }
      }
    };
  }
  async extractFormRules() {
    this.rules = await getRulesWithInterestFallback();
    return this.rules;
  }
  getSiteName() {
    return "zohorecruit";
  }
  formatAnswer(answer) {
    return formatAnswer(answer, this.rules);
  }
  async doFillForm(fromAgent = false) {
    this.trackingAutofillSnapshot = null;
    this.trackingAdditionalAutofillData = null;
    await this.initializeFillForm();
    this.taskQueue.add(preExpandForm);
    await this.taskQueue.run();
    const rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answerError = await this.fetchFormAnswers(rules, fromAgent);
    if (typeof answerError === "string") return answerError;
    checkpoint();
    this.taskQueue.add(async () => {
      await expandForm(this.answer);
    });
    const isAddressFilled = await fillAddressAutocompleteFields(rules, this.answer.regular, this.progressTracker);
    const remainingRules = isAddressFilled ? rules.filter(rule => !isAddressRule(rule)) : rules;
    const operations = getRegularOperations(remainingRules, this.answer.regular, this.operationConfig);
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    await this.handleResumeUpload();
    if (this.answer.education?.length > 0) await fillEducation(this.answer.education, this.operationConfig, this.progressTracker);
    if (this.answer.workExperience?.length > 0) await fillExperience(this.answer.workExperience, this.operationConfig, this.progressTracker);
    this.taskQueue.add(async () => {
      const formFields = document.querySelectorAll("input, textarea, select");
      formFields.forEach(field => field.dispatchEvent(new Event("blur")));
    });
    await this.taskQueue.run();
    const fillResult = await this.finalizeFillForm();
    this.trackingAutofillSnapshot = await getFormSnapshot(rules);
    this.trackingAdditionalAutofillData = getAdditionalFormSnapshotData(rules);
    trackEvent("zohorecruit_v2_form_autofill_answer", {
      formUrl: window.location.href,
      answer: {
        ...this.trackingAutofillSnapshot,
        ...this.trackingAdditionalAutofillData
      }
    });
    await this.fillCoverLetterFields();
    await this.bindSubmitButtonTracking(rules);
    return fillResult;
  }
  async handleResumeUpload() {
    const resumeUploadState = getZohoV2ResumeUploadState();
    if (resumeUploadState) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: resumeUploadState.required,
        type: "file"
      });
      if (resumeUploadState.filled && !this.disableUploadResume) {
        this.progressTracker.updateFilledProgress("Resume/CV");
        return;
      }
      this.progressTracker.updateMissedProgress("Resume/CV");
    }
    if (!this.disableUploadResume) this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
  }
  getSubmitButtonSelector() {
    return SUBMIT_BUTTON_XPATH;
  }
  async getAutofillSnapshot(rules) {
    this.rules = rules;
    if (!this.trackingAutofillSnapshot) this.trackingAutofillSnapshot = await getFormSnapshot(rules);
    return this.trackingAutofillSnapshot;
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot(this.rules);
  }
  getAdditionalAutofillSnapshotData(rules) {
    if (!this.trackingAdditionalAutofillData) this.trackingAdditionalAutofillData = getAdditionalFormSnapshotData(rules);
    return this.trackingAdditionalAutofillData;
  }
  getAdditionalSubmitSnapshotData() {
    return getAdditionalFormSnapshotData(this.rules);
  }
  normalizeAutofillAnswerPairTrackingData(trackingData) {
    return {
      ...trackingData,
      formUrl: window.location.href,
      source: "zohorecruit-v2",
      autofillSnapshot: this.trackingAutofillSnapshot ?? trackingData.autofillSnapshot,
      additionalAutofillData: this.trackingAdditionalAutofillData ?? trackingData.additionalAutofillData
    };
  }
  submitApplication() {
    const submitButton = document.querySelector<HTMLInputElement>('input[type="submit"]');
    if (submitButton) submitButton.click();else console.error("[ZohoRecruit-V2] Submit button not found" /*zh*/);
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.rules = [];
    this.trackingAutofillSnapshot = null;
    this.trackingAdditionalAutofillData = null;
  }
}
