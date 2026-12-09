import { getEducationOperations, getEmploymentOperations } from "../../fill/methods/answer";
import { updateCurrentField, checkpoint, withSkip, SkippedError } from "../../fill/methods/cancellation";
import { createSequentialSectionResultReporter } from "../../fill/methods/section-results";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { isPinpointAddressLine1Rule, hasPinpointFindAddress, fillPinpointAddressLine1Search, getPinpointAddressSearchContext } from "./address-search";
import { formatAnswer } from "./answer";
import { waitForPinpointAddressCountryReadiness, runPinpointCountryPrefill, isMainPinpointCountryRule } from "./country";
import { fillPinpointCustomMultiselect } from "./custom-multiselect";
import { isPinpointHistoryControl, getPinpointHistoryLiveInput, fillPinpointHistoryCurrent, fillPinpointHistoryDate, getPinpointHistoryRules, ensurePinpointHistoryRows, normalizePinpointHistoryRecord, getPinpointHistorySnapshot } from "./history";
import { PINPOINT_SUBMIT_BUTTON_XPATH, getPinpointSubmitButton } from "./navigation";
import { fillInputTextField, resolvePinpointPhoneCountryCode, fillPhoneCountryCode, fillSelectField, fillCheckboxField, fillRadioGroupField, prefillPinpointCountry, agreementCheckboxField, uploadResume } from "./operations";
import { PINPOINT_PHONE_COUNTRY_CODE_LABEL } from "./phone-country-code";
import { extractRules, getFormSnapshot } from "./rules";
export class Pinpointhq extends BaseFiller {
  declare autofillHistorySnapshot: any;
  declare countryPrefillResult: any;
  declare countryReadinessError: any;
  declare disableUploadResume: any;
  declare hasAddressCountryControl: any;
  declare submitHistorySnapshot: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: async (rule, answer) => {
          if (isPinpointHistoryControl(rule.$input)) {
            const liveInput = getPinpointHistoryLiveInput(rule);
            const isFilled = await fillInputTextField(liveInput, answer);
            return isFilled && getPinpointHistoryLiveInput(rule)?.value === answer;
          }
          return isPinpointAddressLine1Rule(rule) && hasPinpointFindAddress() ? await fillPinpointAddressLine1Search({
            rule,
            value: answer,
            currentUrl: window.location.href,
            addressContext: getPinpointAddressSearchContext(this.answer)
          }) : await fillInputTextField(rule.$input, answer, resolvePinpointPhoneCountryCode(this.answer));
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, answers) => rule.label === PINPOINT_PHONE_COUNTRY_CODE_LABEL ? fillPhoneCountryCode(rule, answers) : fillSelectField(rule, answers),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.MULTI_SELECT]: {
        handler: fillPinpointCustomMultiselect,
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answers) => rule.$input?.name?.endsWith("[is_current_date_answer]") ? fillPinpointHistoryCurrent(rule, answers) : fillCheckboxField(rule, answers),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: fillPinpointHistoryDate,
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answers) => fillRadioGroupField(rule, answers),
        options: {
          expectArray: true
        }
      }
    };
  }
  async extractFormRules() {
    const rules = await extractRules();
    console.info("[PinpointHQ][Country] pre-crawl-extract", {
      countryControlPresent: this.hasAddressCountryControl,
      countryCommitted: this.countryPrefillResult.committed,
      ruleCount: rules.length,
      addressFieldCount: rules.filter(rule => /^(country|street address|address line [12]|city|state(?: \/ province)?|zipcode|zip code|postcode)$/i.test(rule.label)).length
    });
    return rules;
  }
  async runPreFillForm() {
    this.autofillHistorySnapshot = null;
    this.submitHistorySnapshot = null;
    this.countryReadinessError = null;
    this.countryPrefillResult = {
      country: null,
      countryCode: "",
      committed: false
    };
    const readiness = await waitForPinpointAddressCountryReadiness();
    this.hasAddressCountryControl = readiness !== "absent";
    if (readiness === "timeout" || readiness === "cancelled") {
      this.countryReadinessError = "Country controls did not finish loading before address fields were read. Please retry Autofill.";
      return;
    }
    if (!this.hasAddressCountryControl) {
      console.info("[PinpointHQ][Country] pre-crawl-skipped reason=missing-address-country-control");
      return;
    }
    this.countryPrefillResult = await runPinpointCountryPrefill({
      fetchAutofillInfo: () => useAutofillInfoStore.getState().fetchAutofillInfo(),
      fillCountry: prefillPinpointCountry
    });
    console.info(`[PinpointHQ][Country] pre-crawl-result countryProvided=${!!this.countryPrefillResult.country} countryCode=${this.countryPrefillResult.countryCode || "none"} committed=${this.countryPrefillResult.committed}`);
  }
  getPreExtractionAbortReason() {
    return this.countryReadinessError ? this.countryReadinessError : !this.hasAddressCountryControl || this.countryPrefillResult.committed ? null : (console.info(`[PinpointHQ][Country] pre-crawl-blocked reason=country-not-committed countryProvided=${!!this.countryPrefillResult.country}`), "Country from Autofill Information could not be set before address fields were read.");
  }
  async fillRegularFields(rules) {
    const countryRule = rules.find(isMainPinpointCountryRule);
    if (countryRule) {
      const countrySelect = countryRule.$input;
      if (countrySelect.value) this.progressTracker.updateFilledProgress(countryRule.label);else this.progressTracker.updateMissedProgress(countryRule.label);
    }
    await super.fillRegularFields(rules.filter(rule => rule !== countryRule));
  }
  getSiteName() {
    return "pinpointhq";
  }
  async fillEducationAndEmployment(rules) {
    for (const sectionType of ["education", "employment"]) {
      const fieldType = sectionType === "education" ? FIELD_TYPE.EDUCATION : FIELD_TYPE.EMPLOYMENT;
      if (!rules.some(rule => rule.type === fieldType)) continue;
      const sectionLabel = sectionType === "education" ? "Education" : "Employment";
      const records = sectionType === "education" ? this.answer.education : this.answer.workExperience;
      if (!getPinpointHistoryRules().some(rule => rule.type === fieldType)) continue;
      if (!records?.length) {
        this.progressTracker.updateMissedProgress(sectionLabel);
        continue;
      }
      const sectionReporter = createSequentialSectionResultReporter(sectionType, this.progressTracker, sectionLabel);
      let allFilled = true;
      let wasSkipped = false;
      updateCurrentField(sectionLabel);
      try {
        for (let recordIndex = 0; recordIndex < records.length; recordIndex++) {
          checkpoint();
          const hasRow = await withSkip(() => ensurePinpointHistoryRows(sectionType, recordIndex + 1));
          if (!hasRow) {
            allFilled = false;
            break;
          }
          const sectionRules = getPinpointHistoryRules().filter(rule => rule.type === fieldType);
          const sectionRule = sectionRules[recordIndex];
          if (!sectionRule || !("children" in sectionRule)) {
            allFilled = false;
            break;
          }
          const normalizedRecord = normalizePinpointHistoryRecord(sectionRule, records[recordIndex]);
          let recordFilled = true;
          const operationConfig = {};
          for (const childRule of sectionRule.children) {
            const operationHandler = this.operationConfig[childRule.type];
            operationConfig[childRule.type] = async (rule, answer, shouldUpdateProgress) => {
              const fillResult = typeof operationHandler === "function" && (await operationHandler(rule, answer, shouldUpdateProgress));
              if (fillResult === false) recordFilled = false;
              return fillResult;
            };
          }
          const callbacks = {
            ...sectionReporter.forRecord(recordIndex, [sectionRule]),
            onSkipped: () => {
              wasSkipped = true;
              recordFilled = false;
            }
          };
          const getOperations = sectionType === "education" ? getEducationOperations : getEmploymentOperations;
          for (const operation of getOperations([sectionRule], [normalizedRecord], operationConfig, undefined, callbacks, {
            keepCurrentFieldOnExit: true
          })) this.taskQueue.add(operation);
          await this.taskQueue.run();
          checkpoint();
          allFilled = allFilled && recordFilled;
          if (wasSkipped) break;
        }
      } catch (error) {
        if (!(error instanceof SkippedError)) throw error;
        allFilled = false;
      } finally {
        updateCurrentField(null);
      }
      checkpoint();
      if (allFilled && !wasSkipped) this.progressTracker.updateFilledProgress(sectionLabel);else this.progressTracker.updateMissedProgress(sectionLabel);
    }
  }
  async executeSiteSpecificSteps(rules) {
    await agreementCheckboxField();
    if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume/CV");else this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
    await this.bindSubmitButtonTracking(rules);
  }
  getSubmitButtonSelector() {
    return PINPOINT_SUBMIT_BUTTON_XPATH;
  }
  async getAutofillSnapshot(_formRules) {
    this.autofillHistorySnapshot = getPinpointHistorySnapshot();
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    this.submitHistorySnapshot = getPinpointHistorySnapshot();
    return getFormSnapshot();
  }
  getAdditionalAutofillSnapshotData() {
    return getPinpointHistoryRules().length && this.autofillHistorySnapshot || {};
  }
  getAdditionalSubmitSnapshotData() {
    return getPinpointHistoryRules().length && this.submitHistorySnapshot || {};
  }
  submitApplication() {
    const submitButton = getPinpointSubmitButton() as HTMLButtonElement;
    if (submitButton) submitButton.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasComboQuestions = true;
    this.comboQuestionMaxRounds = 3;
    this.comboQuestionQuietPeriodMs = 300;
    this.comboQuestionSettleMaxWaitMs = 2000;
    this.countryPrefillResult = {
      country: null,
      countryCode: "",
      committed: false
    };
    this.hasAddressCountryControl = false;
    this.countryReadinessError = null;
    this.autofillHistorySnapshot = null;
    this.submitHistorySnapshot = null;
    this.formatAnswer = formatAnswer;
  }
}
