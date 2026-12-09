// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { sendToBackground } from "../../platform/messaging";
import { findValueInRecord, getRegularOperations } from "../../fill/methods/answer";
import { checkpoint, updateCurrentField, withSkip, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { fillCheckBoxesField } from "../../fill/methods/dom";
import { BaseFiller } from "../base-filler";
import { formatAnswer, getZohoSkillValues } from "./answer";
import { isZohoRecruitCityAutocompleteRule, shouldRestoreZohoPostalCode, getZohoRecruitCityOriginalAnswer, buildZohoRecruitCityOperation, getZohoRecruitResolvedCityValue } from "./location-operation";
import { waitForZohoPhoneFieldSettled, selectZohoAutocompleteOption, isZohoNativeTextValueValid, fillAutocompleteField, fillPhoneField, fillZohoDateField, fillZohoDropdownDirectly, fillMultiCheckbox, preFillForm, clearAllPopups, uploadResume, uploadCoverLetter, fillZohoSkillSetField, addEducationRow, addExperienceRow, fillAgreementCheckbox, clearZohoAutocompleteForInput, checkCoverLetter, submitApplication } from "./operations";
import { shouldMarkZohoSectionFilled } from "./progress";
import { getRules, getEduRules, getExpRules, getFormSnapshot, getAdditionalFormSnapshotData } from "./rules";
import { FIELD_TYPE } from "../../constants/core-enums";
import { createSequentialSectionResultReporter } from "../../fill/methods/section-results";
import { createZohoRecordResult } from "./section-results";
import { trackEvent } from "../../utils/trace";
import { COUNTRY_CODE_KEYS } from "../../constants/sites/zohorecruit";
function hasZohoFormRows() {
  return document.querySelectorAll(".crc-form-row").length > 0;
}
function isTruthyFlag(value) {
  if (value === true) return true;
  if (value === false || value == null) return false;
  if (typeof value === "number") return value === 1;
  const normalized = String(value).trim().toLowerCase();
  return ["true", "yes", "y", "1", "current", "present"].includes(normalized);
}
function isPresentEndDate(endDate) {
  const normalized = String(endDate ?? "").trim().toLowerCase();
  return ["present", "current", "ongoing"].includes(normalized);
}
function isCurrentEducation(education) {
  return "isCurrent" in education ? isTruthyFlag(education.isCurrent) : isPresentEndDate(education["End date"] || education.To || education.End);
}
function isCurrentExperience(experience) {
  return "isCurrent" in experience ? isTruthyFlag(experience.isCurrent) : isPresentEndDate(experience["End date"] || experience.To || experience.End);
}
function setCheckboxChecked(input, checked) {
  if (input instanceof HTMLInputElement && input.checked !== checked) input.click();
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
async function extractRulesWithInterestClick() {
  let rules = await getRules();
  if (rules.length > 0 || hasZohoFormRows()) return rules;
  const clicked = await clickInterestedButton();
  if (!clicked) return rules;
  for (let attempt = 0; attempt < 10 && (await new Promise(resolve => setTimeout(resolve, 500)), !((rules = await getRules()).length > 0 || hasZohoFormRows())); attempt++);
  return rules;
}
function getSemanticType(rule) {
  return String(rule?.__zohoSemanticType || "");
}
function isAddressRule(rule) {
  return getSemanticType(rule).startsWith("address.");
}
function getClusterRoot(rule) {
  return rule?.__zohoClusterRoot || rule?.$fieldRow || rule?.$input || null;
}
function buildZohoOperations(rules, regularAnswers, operationConfig, progressTracker, resolveCity) {
  const operations = [];
  const handledRules = new Set();
  const addressClusters = new Map();
  for (const groupedRule of rules) {
    if (!isAddressRule(groupedRule)) continue;
    const clusterRoot = getClusterRoot(groupedRule);
    const clusterRules = addressClusters.get(clusterRoot) || [];
    clusterRules.push(groupedRule);
    addressClusters.set(clusterRoot, clusterRules);
  }
  const queueRuleOperation = rule => {
    operations.push(async () => {
      await operationConfig[rule.type]?.(rule, regularAnswers);
    });
  };
  for (const currentRule of rules) if (!handledRules.has(currentRule)) {
    if (isAddressRule(currentRule)) {
      const rootKey = getClusterRoot(currentRule);
      const addressCluster = addressClusters.get(rootKey) || [];
      if (addressCluster.length > 0) {
        addressCluster.forEach(member => handledRules.add(member));
        operations.push(createAddressClusterOperation(rules, addressCluster, regularAnswers, operationConfig, progressTracker, resolveCity));
        continue;
      }
    }
    queueRuleOperation(currentRule);
  }
  return operations;
}
function getPhoneCountryCode(answer) {
  const regular = answer?.regular || {};
  for (const key of COUNTRY_CODE_KEYS) {
    const value = regular[key];
    if (value != null && String(value).trim()) return String(value).trim();
  }
  for (const [fieldName, fieldValue] of Object.entries(regular)) {
    const lowerName = fieldName.toLowerCase();
    const trimmedValue = String(fieldValue ?? "").trim();
    if (trimmedValue && lowerName.includes("phone") && lowerName.includes("country") && lowerName.includes("code")) return trimmedValue;
  }
  return answer?.country || "";
}
function createAddressClusterOperation(allRules, clusterRules, regularAnswers, operationConfig, progressTracker, resolveCity) {
  return async () => {
    const findBySemanticType = semanticType => clusterRules.find(clusterRule => getSemanticType(clusterRule) === semanticType);
    const clusterStartIndex = allRules.findIndex(rule => clusterRules.includes(rule));
    const phoneRule = allRules.slice(0, clusterStartIndex === -1 ? allRules.length : clusterStartIndex).reverse().find(precedingRule => getSemanticType(precedingRule) === "contact.mobile");
    if (phoneRule) await waitForZohoPhoneFieldSettled(phoneRule);
    const countryRule = findBySemanticType("address.country");
    const zipRule = findBySemanticType("address.zip");
    const stateRule = findBySemanticType("address.state");
    const cityRule = findBySemanticType("address.city");
    const countryValue = findFirstAnswerValue(["Country", "Pays"], regularAnswers);
    const postalCodeValue = findFirstAnswerValue(["Zip/Postal Code", "Zip Code", "Postal Code", "ZIP", "Code postal"], regularAnswers);
    const stateValue = findFirstAnswerValue(["State/Province", "State", "Province", "État/Province", "Etat/Province", "État", "Etat"], regularAnswers);
    const cityValue = findFirstAnswerValue(["City", "Ville"], regularAnswers);
    let addressCommitted = false;
    const isCityAutocomplete = isZohoRecruitCityAutocompleteRule(cityRule);
    if (!(addressCommitted || !isCityAutocomplete)) {
      addressCommitted = await resolveCity(cityRule, cityValue, postalCodeValue);
      await syncProgressForDuration(clusterRules, progressTracker);
      console.info("[ZohoRecruit][Address] city-resolve-settled", {
        cityResolveCommitted: addressCommitted,
        hasPostalCode: !!postalCodeValue,
        postalCodeEmpty: !getRuleInputValue(zipRule)
      });
      if (!addressCommitted) progressTracker.updateMissedProgress(cityRule.label);
    }
    if (!addressCommitted && zipRule && postalCodeValue) {
      addressCommitted = await selectZohoAutocompleteOption(zipRule, postalCodeValue, [cityValue, stateValue, countryValue]);
      await syncProgressForDuration(clusterRules, progressTracker);
      if (!addressCommitted) addressCommitted = hasCommittedAddressValues(clusterRules);
    }
    if (!(addressCommitted || !cityRule || !cityValue || isCityAutocomplete)) {
      addressCommitted = await selectZohoAutocompleteOption(cityRule, cityValue, [stateValue, countryValue, postalCodeValue]);
      await syncProgressForDuration(clusterRules, progressTracker);
      if (!addressCommitted) addressCommitted = hasCommittedAddressValues(clusterRules);
    }
    if (addressCommitted) await syncProgressForDuration(clusterRules, progressTracker, 1200);
    if (!addressCommitted) {
      await fillRuleIfEmpty(countryRule, regularAnswers, operationConfig);
      await fillRuleIfEmpty(zipRule, regularAnswers, operationConfig);
      await fillRuleIfEmpty(stateRule, regularAnswers, operationConfig);
      if (!isCityAutocomplete) await fillRuleIfEmpty(cityRule, regularAnswers, operationConfig);
    }
    await fillRuleIfEmpty(findBySemanticType("address.street"), regularAnswers, operationConfig);
    await syncProgressForDuration(clusterRules, progressTracker);
    const latestZipRule = await refreshDetachedRule(zipRule, "address.zip");
    if (latestZipRule && shouldRestoreZohoPostalCode({
      postalCode: postalCodeValue,
      currentPostalCode: getRuleInputValue(latestZipRule)
    })) {
      console.info("[ZohoRecruit][Postal] restore-after-address-settle", {
        cityResolveCommitted: addressCommitted && isCityAutocomplete,
        postalRuleRequeried: latestZipRule !== zipRule
      });
      await fillRuleIfEmpty(latestZipRule, regularAnswers, operationConfig);
      await syncProgressForDuration(clusterRules, progressTracker);
    }
  };
}
function findFirstAnswerValue(keys, answers) {
  for (const key of keys) try {
    return String(findValueInRecord(key, answers) || "").trim();
  } catch {
    continue;
  }
  return "";
}
function getRuleInputValue(rule) {
  const input = rule?.$input;
  return String(input?.value ?? "").trim();
}
async function refreshDetachedRule(rule, semanticType) {
  if (!rule || rule?.$input?.isConnected !== false) return rule;
  const rules = await getRules();
  return rules.find(candidate => getSemanticType(candidate) === semanticType && (candidate.label === rule.label || candidate.name && candidate.name === rule.name)) || rule;
}
function hasCommittedAddressValues(rules) {
  const zipRule = rules.find(zipCandidate => getSemanticType(zipCandidate) === "address.zip");
  const cityRule = rules.find(cityCandidate => getSemanticType(cityCandidate) === "address.city");
  const stateRule = rules.find(stateCandidate => getSemanticType(stateCandidate) === "address.state");
  const countryRule = rules.find(countryCandidate => getSemanticType(countryCandidate) === "address.country");
  const zipValue = getRuleInputValue(zipRule);
  const cityValue = getRuleInputValue(cityRule);
  const stateValue = getRuleInputValue(stateRule);
  const countryValue = getRuleInputValue(countryRule);
  return !!(zipValue && (cityValue || stateValue || countryValue)) || !!(cityValue && (stateValue || countryValue));
}
async function syncProgressForDuration(rules, progressTracker, durationMs = 300) {
  const startTime = Date.now();
  while (Date.now() - startTime < durationMs) {
    syncFilledProgress(rules, progressTracker);
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  syncFilledProgress(rules, progressTracker);
}
function syncFilledProgress(rules, progressTracker) {
  for (const rule of rules) {
    const value = getRuleInputValue(rule);
    if (!value) continue;
    const input = rule?.$input;
    if (input?.validity && !isZohoNativeTextValueValid(input)) {
      progressTracker.updateMissedProgress(rule.label);
      continue;
    }
    if (!progressTracker.fieldStatus.filledFields.includes(rule.label)) progressTracker.updateFilledProgress(rule.label);
  }
}
async function fillRuleIfEmpty(rule, answers, operationConfig) {
  if (rule) if (!getRuleInputValue(rule)) await operationConfig[rule.type]?.(rule, answers);
}
export class ZohoRecruit extends BaseFiller {
  declare disableUploadResume: any;
  declare fixedAdditionalAutofillData: any;
  declare fixedAutofillSnapshot: any;
  declare latestAdditionalSubmitData: any;
  declare snapshotRules: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: async (rule, value) => {
          const label = rule.label.toLowerCase();
          if (!(label.includes("phone") || label.includes("téléphone") || label.includes("mobile"))) return await fillAutocompleteField(rule, value);
          await fillPhoneField(rule, value, getPhoneCountryCode(this.answer), this.answer?.country);
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: (rule, value) => fillZohoDateField(rule, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, value) => fillCheckBoxesField(rule, [value]),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, value) => fillZohoDropdownDirectly(rule, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.MULTI_SELECT]: {
        handler: (rule, value) => fillMultiCheckbox(rule, value),
        options: {
          expectArray: true
        }
      }
    };
  }
  getSiteName() {
    return "zohorecruit";
  }
  async runPreFillForm() {
    await extractRulesWithInterestClick();
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
    await clearAllPopups();
  }
  async extractFormRules() {
    return extractRulesWithInterestClick();
  }
  formatAnswer(answer) {
    return formatAnswer(answer, answer.country);
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    this.snapshotRules = rules;
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answerError = await this.fetchFormAnswers(rules, fromAgent);
    if (typeof answerError === "string") return answerError;
    checkpoint();
    const operations = buildZohoOperations(rules, this.answer.regular, this.operationConfig, this.progressTracker, (cityRule, cityValue, postalCode) => this.resolveZohoCity(cityRule, cityValue, postalCode));
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume/CV");else this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    if (this.coverLetter?.coverLetterId) this.taskQueue.add(async () => {
      await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    const skillRule = rules.find(rule => rule.type === "SKILL_SET" || rule.$input?.classList.contains("skillset-input"));
    const skillLabel = skillRule?.label;
    if (skillRule && skillLabel) {
      const skillValues = getZohoSkillValues(this.answer, skillLabel);
      if (skillValues.length > 0) {
        this.progressTracker.updateFieldRequiredStatus({
          label: skillLabel,
          required: skillRule.required
        });
        updateCurrentField(skillLabel);
        try {
          await withSkip(async () => {
            const isSkillFilled = await fillZohoSkillSetField(skillRule, skillValues);
            if (isSkillFilled) this.progressTracker.updateFilledProgress(skillLabel);else this.progressTracker.updateMissedProgress(skillLabel);
          });
        } catch (skillError) {
          if (skillError instanceof CancelledError) throw skillError;
          if (!(skillError instanceof SkippedError)) console.error("[ZohoRecruit] skills fill error:", skillError);
          this.progressTracker.updateMissedProgress(skillLabel);
        }
      } else this.progressTracker.updateMissedProgress(skillLabel);
    }
    for (let eduRowIndex = 1; eduRowIndex < this.answer.education.length; eduRowIndex++) await addEducationRow(eduRowIndex);
    const eduRules = await getEduRules();
    const educationReporter = createSequentialSectionResultReporter("education", this.progressTracker);
    for (let eduIndex = 0; eduIndex < this.answer.education.length; eduIndex++) {
      const education = this.answer.education[eduIndex];
      const eduRule = eduRules[eduIndex];
      if (eduRule && eduRule.children) {
        const eduFields = eduRule.children;
        const eduRecordResult = createZohoRecordResult("education", eduIndex, eduRule, education, educationReporter);
        const eduTextRules = eduFields.filter(eduField => eduField.type === FIELD_TYPE.TEXT);
        const eduTextOperations = getRegularOperations(eduTextRules, education, eduRecordResult.operationConfig(this.operationConfig));
        for (const eduOperation of eduTextOperations) await eduOperation();
        const currentlyPursuingRule = eduFields.find(eduCheckboxField => eduCheckboxField.label.toLowerCase().includes("currently pursuing"));
        if (currentlyPursuingRule && currentlyPursuingRule.$input) {
          const isCurrentlyPursuing = isCurrentEducation(education);
          await eduRecordResult.run(currentlyPursuingRule, isCurrentlyPursuing, () => {
            const pursuingInput = currentlyPursuingRule.$input;
            setCheckboxChecked(pursuingInput, isCurrentlyPursuing);
            return pursuingInput instanceof HTMLInputElement && pursuingInput.checked === isCurrentlyPursuing;
          });
        }
        const eduSelectRules = eduFields.filter(eduSelectField => eduSelectField.type === FIELD_TYPE.SELECT);
        for (const eduSelectRule of eduSelectRules) {
          let eduSelectValue = education[eduSelectRule.name] || education[eduSelectRule.label];
          if (!eduSelectValue) {
            const eduSelectLabel = eduSelectRule.label.toLowerCase();
            if (eduSelectLabel.includes("start") || eduSelectLabel.includes("from")) {
              const eduStartDate = education["Start date"] || education.From;
              if (eduStartDate && eduStartDate.includes("/")) {
                const [eduStartMonth, eduStartYear] = eduStartDate.split("/");
                eduSelectValue = eduSelectLabel.includes("month") ? eduStartMonth : eduStartYear;
              }
            } else if (eduSelectLabel.includes("end") || eduSelectLabel.includes("to")) {
              const eduEndDate = education["End date"] || education.To;
              if (eduEndDate && eduEndDate.includes("/")) {
                const [eduEndMonth, eduEndYear] = eduEndDate.split("/");
                eduSelectValue = eduSelectLabel.includes("month") ? eduEndMonth : eduEndYear;
              }
            }
          }
          if (eduSelectValue) try {
            await eduRecordResult.run(eduSelectRule, eduSelectValue, () => fillZohoDropdownDirectly(eduSelectRule, eduSelectValue));
          } catch (eduSelectError) {
            console.error(`[Zoho-Manual] filling ${eduSelectRule.label} failed` /*zh*/, eduSelectError);
          }
        }
      }
    }
    if (shouldMarkZohoSectionFilled(this.answer.education, eduRules)) this.progressTracker.updateFilledProgress("Education");
    for (let expRowIndex = 1; expRowIndex < this.answer.workExperience.length; expRowIndex++) await addExperienceRow(expRowIndex);
    const expRules = await getExpRules();
    const employmentReporter = createSequentialSectionResultReporter("employment", this.progressTracker);
    for (let expIndex = 0; expIndex < this.answer.workExperience.length; expIndex++) {
      const experience = this.answer.workExperience[expIndex];
      const expRule = expRules[expIndex];
      if (expRule && expRule.children) {
        const expFields = expRule.children;
        const expRecordResult = createZohoRecordResult("employment", expIndex, expRule, experience, employmentReporter);
        const expTextRules = expFields.filter(expField => expField.type === FIELD_TYPE.TEXT);
        const expTextOperations = getRegularOperations(expTextRules, experience, expRecordResult.operationConfig(this.operationConfig));
        for (const expOperation of expTextOperations) await expOperation();
        const expSelectRules = expFields.filter(expSelectField => expSelectField.type === FIELD_TYPE.SELECT);
        for (const expSelectRule of expSelectRules) {
          let expSelectValue = experience[expSelectRule.name] || experience[expSelectRule.label];
          if (!expSelectValue) {
            const expSelectLabel = expSelectRule.label.toLowerCase();
            if (expSelectLabel.includes("start") || expSelectLabel.includes("from")) {
              const expStartDate = experience["Start date"] || experience.From;
              if (expStartDate && expStartDate.includes("/")) {
                const [expStartMonth, expStartYear] = expStartDate.split("/");
                expSelectValue = expSelectLabel.includes("month") ? expStartMonth : expStartYear;
              }
            } else if (expSelectLabel.includes("end") || expSelectLabel.includes("to")) {
              const expEndDate = experience["End date"] || experience.To;
              if (expEndDate) {
                if (expEndDate.toLowerCase().includes("present")) {
                  expSelectLabel.includes("month");
                  expSelectValue = "";
                } else if (expEndDate.includes("/")) {
                  const [expEndMonth, expEndYear] = expEndDate.split("/");
                  expSelectValue = expSelectLabel.includes("month") ? expEndMonth : expEndYear;
                }
              }
            }
          }
          if (expSelectValue) try {
            await expRecordResult.run(expSelectRule, expSelectValue, () => fillZohoDropdownDirectly(expSelectRule, expSelectValue));
            await new Promise(resolve => setTimeout(resolve, 300));
          } catch (expSelectError) {
            console.error(`[Zoho-Manual] work experience ${expSelectRule.label} fill failed` /*zh*/, expSelectError);
          }
        }
        const currentlyWorkRule = expFields.find(expCheckboxField => expCheckboxField.label.toLowerCase().includes("currently work") || expCheckboxField.name.toLowerCase().includes("is_current"));
        if (currentlyWorkRule && currentlyWorkRule.$input) {
          const isCurrentlyWorking = isCurrentExperience(experience);
          await expRecordResult.run(currentlyWorkRule, isCurrentlyWorking, () => {
            const currentlyWorkInput = currentlyWorkRule.$input;
            setCheckboxChecked(currentlyWorkInput, isCurrentlyWorking);
            return currentlyWorkInput instanceof HTMLInputElement && currentlyWorkInput.checked === isCurrentlyWorking;
          });
        }
      }
    }
    if (shouldMarkZohoSectionFilled(this.answer.workExperience, expRules)) this.progressTracker.updateFilledProgress("Employment");
    this.taskQueue.add(async () => {
      const inputs = document.querySelectorAll("input");
      inputs.forEach(input => input.dispatchEvent(new Event("blur")));
      await fillAgreementCheckbox(rules, this.answer.regular, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
    const fillResult = await this.finalizeFillForm();
    await this.fillCoverLetterFields();
    await this.bindSubmitButtonTracking(rules);
    return fillResult;
  }
  async resolveZohoCity(cityRule, city, postalCode) {
    const input = cityRule?.$input;
    if (!input || !isZohoRecruitCityAutocompleteRule(cityRule)) return false;
    const originalAnswer = getZohoRecruitCityOriginalAnswer(this.answer, city, postalCode);
    const startTime = Date.now();
    console.info("[ZohoRecruit][City] resolve-start", {
      answerSource: originalAnswer.source,
      hasOriginalAnswer: !!originalAnswer.value
    });
    if (!originalAnswer.value) {
      await clearZohoAutocompleteForInput(input);
      return false;
    }
    try {
      const operation = buildZohoRecruitCityOperation({
        pageUrl: window.location.href,
        originalAnswer: originalAnswer.value
      });
      const response = await sendToBackground({
        name: "resolveAutofillOperation",
        body: {
          operation,
          source: "zohorecruit"
        }
      });
      const resolvedCity = getZohoRecruitResolvedCityValue(response);
      console.info("[ZohoRecruit][City] resolve-result", {
        action: response?.result?.action ?? "missing",
        selectedCount: response?.result?.selected_values?.length ?? 0,
        elapsedMs: Date.now() - startTime
      });
      if (!resolvedCity) {
        await clearZohoAutocompleteForInput(input);
        return false;
      }
      const committed = await selectZohoAutocompleteOption(cityRule, resolvedCity, [], {
        exactOnly: true
      });
      console.info("[ZohoRecruit][City] commit-result", {
        committed,
        elapsedMs: Date.now() - startTime
      });
      return committed;
    } catch (error) {
      console.warn("[ZohoRecruit][City] resolve-failed", {
        reason: error instanceof Error ? error.message : "unknown-error",
        elapsedMs: Date.now() - startTime
      });
      await clearZohoAutocompleteForInput(input);
      return false;
    }
  }
  async getAutofillSnapshot(rules) {
    this.snapshotRules = rules;
    this.fixedAutofillSnapshot = await getFormSnapshot(rules);
    this.fixedAdditionalAutofillData = await getAdditionalFormSnapshotData(rules);
    trackEvent("zohorecruit_form_autofill_answer", {
      formUrl: window.location.href,
      answer: {
        ...this.fixedAutofillSnapshot,
        ...this.fixedAdditionalAutofillData
      }
    });
    return this.fixedAutofillSnapshot;
  }
  async getSubmitSnapshot() {
    const snapshot = await getFormSnapshot(this.snapshotRules);
    this.latestAdditionalSubmitData = await getAdditionalFormSnapshotData(this.snapshotRules);
    return snapshot;
  }
  getAdditionalAutofillSnapshotData() {
    return this.fixedAdditionalAutofillData;
  }
  getAdditionalSubmitSnapshotData() {
    return this.latestAdditionalSubmitData;
  }
  normalizeAutofillAnswerPairTrackingData(trackingData) {
    return {
      ...trackingData,
      formUrl: window.location.href,
      autofillSnapshot: this.fixedAutofillSnapshot,
      additionalAutofillData: this.fixedAdditionalAutofillData
    };
  }
  getSubmitButtonSelector() {
    return './/*[@id="cw-submit-btn"]//button[@type="submit"]';
  }
  checkCoverLetter(): any {
    checkCoverLetter();
  }
  submitApplication() {
    submitApplication();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.snapshotRules = [];
    this.fixedAutofillSnapshot = {};
    this.fixedAdditionalAutofillData = {};
    this.latestAdditionalSubmitData = {};
  }
}
