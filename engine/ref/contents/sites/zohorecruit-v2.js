// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ZohoRecruitV2", () => ZohoRecruitV2);
var _cancellation = require("~contents/methods/cancellation"),
  _answer = require("~contents/methods/answer"),
  _baseFiller = require("~contents/sites/base-filler"),
  _answer2 = require("~contents/sites/zohorecruit-v2/answer"),
  _operations = require("~contents/sites/zohorecruit-v2/operations"),
  _operations2 = require("~contents/sites/zohorecruit/operations"),
  _rules = require("~contents/sites/zohorecruit-v2/rules"),
  _enums = require("~core/enums"),
  _trace = require("~utils/trace");
let SUBMIT_BUTTON_XPATH = './/button[@type="submit"] | .//input[@type="submit"]';
function hasWebToLeadsForm() {
  return !!document.querySelector("form[name*='WebToLeads']")
}
function normalizeLabelText(text) {
  return String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
}
function getNormalizedRuleLabels(rule) {
  return [rule?.label, rule?.name].map(labelText => normalizeLabelText(labelText))
}
function isAddressFieldLabel(normalizedLabel) {
  return [
    "city", "ville", "country", "pays", "state", "province", "state/province", "etat", "etat/province",
    "zip", "zip code", "zip/postal code", "postal code", "code postal"
  ].includes(normalizedLabel)
}
function isAddressRule(rule) {
  return getNormalizedRuleLabels(rule).some(isAddressFieldLabel)
}
function isCityRule(rule) {
  return getNormalizedRuleLabels(rule).some(normalizedLabel => ["city", "ville"].includes(normalizedLabel))
}
function findFirstAnswerValue(candidateKeys, regularAnswer) {
  for (let candidateKey of candidateKeys)
    try {
      return String((0, _answer.findValueInRecord)(candidateKey, regularAnswer) || "").trim()
    } catch {
      continue
    }
  return ""
}
function getRuleInputValue(rule) {
  let input = rule?.$input;
  return String(input?.value ?? "").trim()
}
async function fillAddressAutocompleteFields(rules, regularAnswer, progressTracker) {
  let addressRules = rules.filter(isAddressRule),
    cityRule = addressRules.find(isCityRule),
    cityInput = cityRule?.$input;
  if (!cityInput?.closest?.("lyte-autocomplete, lyte-dropdown")) return false;
  let cityValue = findFirstAnswerValue(["City", "Ville"], regularAnswer);
  if (!cityValue) return false;
  let isOptionSelected = await (0, _operations2.selectZohoAutocompleteOption)(cityRule, cityValue, [
    findFirstAnswerValue(
      ["State/Province", "State", "Province", "État/Province", "Etat/Province"],
      regularAnswer
    ),
    findFirstAnswerValue(["Country", "Pays"], regularAnswer),
    findFirstAnswerValue(
      ["Zip/Postal Code", "Zip Code", "Postal Code", "ZIP", "Code postal"],
      regularAnswer
    )
  ]);
  if (!isOptionSelected) return false;
  for (let addressRule of (await new Promise(resolve => setTimeout(resolve, 300)),
    addressRules))
    getRuleInputValue(addressRule)
      && !progressTracker.fieldStatus.filledFields.includes(addressRule.label)
      && progressTracker.updateFilledProgress(addressRule.label);
  return true
}
async function clickInterestedButton() {
  let buttons = Array.from(document.querySelectorAll("button.lyte-button, button[type='button']")),
    interestedButton = buttons.find(button => {
      let buttonText = button.textContent?.replace(/\s+/g, " ").trim().toLowerCase();
      return "i'm interested" === buttonText || "i am interested" === buttonText
    });
  return !!interestedButton
    && (interestedButton.scrollIntoView({ block: "center", inline: "center" }),
      interestedButton.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      interestedButton.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      interestedButton.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
      true)
}
async function getRulesWithInterestFallback() {
  let rules = await (0, _rules.getRules)();
  if (rules.length > 0 || hasWebToLeadsForm()) return rules;
  let isInterestedClicked = await clickInterestedButton();
  if (!isInterestedClicked) return rules;
  for (let attempt = 0; attempt < 10
    && (await new Promise(resolve => setTimeout(resolve, 500)),
      !((rules = await (0, _rules.getRules)()).length > 0 || hasWebToLeadsForm())); attempt++)
    ;
  return rules
}
class ZohoRecruitV2 extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: async(rule, value) => {
          let input = rule.$input;
          if (!input || !input.isConnected || input.readOnly || input.matches(":disabled") || null == value) return false;
          let textValue = String(value),
            probeInput = input.cloneNode(false);
          return probeInput.value = textValue,
            !!(probeInput.value === textValue && probeInput.checkValidity())
              && (input.value = textValue,
                input.dispatchEvent(new Event("input", { bubbles: true })),
                input.dispatchEvent(new Event("change", { bubbles: true })),
                input.dispatchEvent(new Event("blur", { bubbles: true })),
                input.isConnected
                  && !input.readOnly
                  && !input.matches(":disabled")
                  && input.value === textValue
                  && input.checkValidity())
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: async(rule, value) => rule.$input instanceof HTMLSelectElement && (0, _operations.fillSelect)(rule.$input, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: async(rule, value) => {
          let checkbox = rule.$input;
          if (!checkbox || !checkbox.isConnected || "checkbox" !== checkbox.type || checkbox.matches(":disabled")) return false;
          let normalizedValue = "string" == typeof value ? value.trim().toLowerCase() : value;
          if (![true, false, "true", "false", "yes", "no"].includes(normalizedValue)) return false;
          let shouldCheck = true === normalizedValue || "true" === normalizedValue || "yes" === normalizedValue;
          return checkbox.checked !== shouldCheck && checkbox.click(),
            checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.checked === shouldCheck && checkbox.checkValidity()
        },
        options: { expectArray: false }
      }
    }
  }
  async extractFormRules() {
    return this.rules = await getRulesWithInterestFallback(), this.rules
  }
  getSiteName() {
    return "zohorecruit"
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer, this.rules)
  }
  async doFillForm(fromAgent = false) {
    this.trackingAutofillSnapshot = null,
      this.trackingAdditionalAutofillData = null,
      await this.initializeFillForm(),
      this.taskQueue.add(_operations.preExpandForm),
      await this.taskQueue.run();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let answerError = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof answerError) return answerError;
    (0, _cancellation.checkpoint)(),
      this.taskQueue.add(async() => {
        await (0, _operations.expandForm)(this.answer)
      });
    let isAddressFilled = await fillAddressAutocompleteFields(rules, this.answer.regular, this.progressTracker),
      remainingRules = isAddressFilled ? rules.filter(rule => !isAddressRule(rule)) : rules,
      operations = (0, _answer.getRegularOperations)(remainingRules, this.answer.regular, this.operationConfig);
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run(),
      await this.handleResumeUpload(),
      this.answer.education?.length > 0
        && await (0, _operations.fillEducation)(
          this.answer.education,
          this.operationConfig,
          this.progressTracker
        ),
      this.answer.workExperience?.length > 0
        && await (0, _operations.fillExperience)(
          this.answer.workExperience,
          this.operationConfig,
          this.progressTracker
        ),
      this.taskQueue.add(async() => {
        let formFields = document.querySelectorAll("input, textarea, select");
        formFields.forEach(field => field.dispatchEvent(new Event("blur")))
      }),
      await this.taskQueue.run();
    let fillResult = await this.finalizeFillForm();
    return this.trackingAutofillSnapshot = await (0, _rules.getFormSnapshot)(rules),
      this.trackingAdditionalAutofillData = (0, _rules.getAdditionalFormSnapshotData)(rules),
      (0, _trace.trackEvent)("zohorecruit_v2_form_autofill_answer", {
        formUrl: window.location.href,
        answer: {
          ...this.trackingAutofillSnapshot,
          ...this.trackingAdditionalAutofillData
        }
      }),
      await this.fillCoverLetterFields(),
      await this.bindSubmitButtonTracking(rules),
      fillResult
  }
  async handleResumeUpload() {
    let resumeUploadState = (0, _operations.getZohoV2ResumeUploadState)();
    if (resumeUploadState) {
      if (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: resumeUploadState.required, type: "file" }),
        resumeUploadState.filled && !this.disableUploadResume) {
        this.progressTracker.updateFilledProgress("Resume/CV");
        return
      }
      this.progressTracker.updateMissedProgress("Resume/CV")
    }
    this.disableUploadResume
      || this.taskQueue.add(async() => {
        await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        )
      })
  }
  getSubmitButtonSelector() {
    return SUBMIT_BUTTON_XPATH
  }
  async getAutofillSnapshot(rules) {
    return this.rules = rules,
      this.trackingAutofillSnapshot || (this.trackingAutofillSnapshot = await (0, _rules.getFormSnapshot)(rules)),
      this.trackingAutofillSnapshot
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)(this.rules)
  }
  getAdditionalAutofillSnapshotData(rules) {
    return this.trackingAdditionalAutofillData
      || (this.trackingAdditionalAutofillData = (0, _rules.getAdditionalFormSnapshotData)(rules)),
      this.trackingAdditionalAutofillData
  }
  getAdditionalSubmitSnapshotData() {
    return (0, _rules.getAdditionalFormSnapshotData)(this.rules)
  }
  normalizeAutofillAnswerPairTrackingData(trackingData) {
    return {
      ...trackingData,
      formUrl: window.location.href,
      source: "zohorecruit-v2",
      autofillSnapshot: this.trackingAutofillSnapshot ?? trackingData.autofillSnapshot,
      additionalAutofillData: this.trackingAdditionalAutofillData ?? trackingData.additionalAutofillData
    }
  }
  submitApplication() {
    let submitButton = document.querySelector('input[type="submit"]');
    submitButton ? submitButton.click() : console.error("[ZohoRecruit-V2] Submit button not found" /*zh*/)
  }
  constructor(...args) {
    super(...args),
      this.rules = [],
      this.trackingAutofillSnapshot = null,
      this.trackingAdditionalAutofillData = null
  }
}
