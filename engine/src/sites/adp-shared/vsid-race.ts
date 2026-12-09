import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
export function createAdpVsidRaceHelpers(config) {
  const {
    containerSelector,
    findEthnicityInput
  } = config;
  function getContainer() {
    return document.querySelector(containerSelector);
  }
  function isControlDisabled(control) {
    return !!control.disabled || control.getAttribute("aria-disabled") === "true" || !!control.closest?.("[disabled], [aria-disabled='true']");
  }
  function isRaceRule(rule) {
    if (rule.type !== FIELD_TYPE.SELECT) return false;
    const input = rule.$input;
    return !!input && (input.id === "vsidRace" || input.getAttribute?.("aria-label")?.trim().toLowerCase() === "race" && !!input.closest?.(containerSelector));
  }
  function isEthnicityRule(rule) {
    if (rule.type !== FIELD_TYPE.SELECT) return false;
    const input = rule.$input;
    return !!input && (input.id === "vsidEthinicity" || input.getAttribute?.("aria-label")?.trim().toLowerCase() === "ethnicity" && !!input.closest?.(containerSelector));
  }
  function hasRaceDependency() {
    const container = getContainer();
    return !!(container && findEthnicityInput(container));
  }
  function getSelectedText(ethnicityInput) {
    const vsidItem = ethnicityInput.closest(".vsid-item") || ethnicityInput.parentElement;
    return vsidItem?.querySelector(".MDFSelectBox__single-value")?.textContent?.trim() || "";
  }
  function isRaceRequiredAfterEthnicity() {
    const container = getContainer();
    if (!container) return false;
    const ethnicityInput = findEthnicityInput(container);
    return !!ethnicityInput && getSelectedText(ethnicityInput).replace(/[^a-z]/gi, "").toLowerCase() === "nothispanicorlatino";
  }
  function partitionRaceRules(rules) {
    const hasEthnicityRule = rules.some(isEthnicityRule);
    const deferredRaceRules = rules.filter(rule => !!isRaceRule(rule) && (hasEthnicityRule || isControlDisabled(rule.$input)));
    return {
      readyRules: rules.filter(rule => !deferredRaceRules.includes(rule)),
      deferredRaceRules
    };
  }
  return {
    getContainer,
    isControlDisabled,
    isRaceRule,
    hasRaceDependency,
    isRaceRequiredAfterEthnicity,
    partitionRaceRules
  };
}
async function waitForLiveRaceRule(logPrefix, hasVsidRaceDependency, isRaceRequiredAfterEthnicity, getEnabledRaceRule) {
  const deadline = Date.now() + 1500;
  let attempts = 0;
  let lastRaceRule = null;
  let ethnicityTriggerObserved = !hasVsidRaceDependency;
  while (Date.now() <= deadline) {
    attempts += 1;
    if (hasVsidRaceDependency) ethnicityTriggerObserved = isRaceRequiredAfterEthnicity();
    if (!ethnicityTriggerObserved) {
      await delay(100);
      continue;
    }
    const raceRule = await getEnabledRaceRule();
    if (raceRule && (lastRaceRule = raceRule, raceRule.options?.length)) {
      console.info(`${logPrefix}[VSID Race] live rule ready`, {
        attempts,
        optionCount: raceRule.options.length
      });
      return raceRule;
    }
    await delay(100);
  }
  console.info(`${logPrefix}[VSID Race] live rule wait ended`, {
    attempts,
    ethnicityTriggerObserved,
    raceControlEnabled: !!lastRaceRule,
    optionCount: lastRaceRule?.options?.length ?? 0
  });
  return lastRaceRule;
}
export async function fillDeferredAdpVsidRace(params) {
  const {
    logPrefix,
    deferredRaceRules,
    hasVsidRaceDependency
  } = params;
  if (!deferredRaceRules.length && !hasVsidRaceDependency) return;
  console.info(`${logPrefix}[VSID Race] defer dependent rule`, {
    deferredRuleCount: deferredRaceRules.length,
    hasVsidRaceDependency,
    initialOptionCounts: deferredRaceRules.map(rule => rule.options?.length ?? 0)
  });
  const raceRule = await waitForLiveRaceRule(logPrefix, hasVsidRaceDependency, params.isRaceRequiredAfterEthnicity, params.getEnabledRaceRule);
  if (!raceRule) {
    console.info(`${logPrefix}[VSID Race] not rendered after Ethnicity`, {
      deferredRuleCount: deferredRaceRules.length
    });
    return;
  }
  params.markRequired(raceRule);
  if (!raceRule.options?.length) {
    console.warn(`${logPrefix}[VSID Race] enabled control has no options`, {
      optionCount: 0
    });
    params.markMissed(raceRule.label);
    return;
  }
  const raceAnswer = await params.requestRaceAnswer(raceRule);
  if (!raceAnswer || typeof raceAnswer === "string") {
    console.warn(`${logPrefix}[VSID Race] answer request did not return a fillable result`, {
      hasErrorCode: typeof raceAnswer === "string"
    });
    params.markMissed(raceRule.label);
    return;
  }
  params.mergeRaceAnswer(raceAnswer);
  const operation = params.getOperation(raceRule);
  if (!operation) {
    console.warn(`${logPrefix}[VSID Race] no select operation configured`);
    params.markMissed(raceRule.label);
    return;
  }
  const filled = await operation(raceRule, params.getRegularAnswers());
  console.info(`${logPrefix}[VSID Race] fill finished`, {
    optionCount: raceRule.options.length,
    filled
  });
}
