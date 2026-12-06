var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "createAdpVsidRaceHelpers", () => createAdpVsidRaceHelpers),
  parcelHelpers.export(exports, "fillDeferredAdpVsidRace", () => fillDeferredAdpVsidRace);
var _enums = require("~core/enums"),
  _delay = require("~utils/delay");
function createAdpVsidRaceHelpers(config) {
  let{ containerSelector: containerSelector, findEthnicityInput: findEthnicityInput } = config;
  function getContainer() {
    return document.querySelector(containerSelector)
  }
  function isControlDisabled(control) {
    return !!control.disabled
      || "true" === control.getAttribute("aria-disabled")
      || !!control.closest?.("[disabled], [aria-disabled='true']")
  }
  function isRaceRule(rule) {
    if (rule.type !== _enums.FIELD_TYPE.SELECT) return false;
    let input = rule.$input;
    return !!input
      && ("vsidRace" === input.id
        || input.getAttribute?.("aria-label")?.trim().toLowerCase() === "race" && !!input.closest?.(containerSelector))
  }
  function isEthnicityRule(rule) {
    if (rule.type !== _enums.FIELD_TYPE.SELECT) return false;
    let input = rule.$input;
    return !!input
      && ("vsidEthinicity" === input.id
        || input.getAttribute?.("aria-label")?.trim().toLowerCase() === "ethnicity" && !!input.closest?.(containerSelector))
  }
  function hasRaceDependency() {
    let container = getContainer();
    return !!(container && findEthnicityInput(container))
  }
  function getSelectedText(ethnicityInput) {
    let vsidItem = ethnicityInput.closest(".vsid-item") || ethnicityInput.parentElement;
    return vsidItem?.querySelector(".MDFSelectBox__single-value")?.textContent?.trim() || ""
  }
  function isRaceRequiredAfterEthnicity() {
    let container = getContainer();
    if (!container) return false;
    let ethnicityInput = findEthnicityInput(container);
    return !!ethnicityInput && "nothispanicorlatino" === getSelectedText(ethnicityInput).replace(/[^a-z]/gi, "").toLowerCase()
  }
  function partitionRaceRules(rules) {
    let hasEthnicityRule = rules.some(isEthnicityRule),
      deferredRaceRules = rules.filter(rule => !!isRaceRule(rule) && (hasEthnicityRule || isControlDisabled(rule.$input)));
    return {
      readyRules: rules.filter(rule => !deferredRaceRules.includes(rule)),
      deferredRaceRules: deferredRaceRules
    }
  }
  return {
    getContainer: getContainer,
    isControlDisabled: isControlDisabled,
    isRaceRule: isRaceRule,
    hasRaceDependency: hasRaceDependency,
    isRaceRequiredAfterEthnicity: isRaceRequiredAfterEthnicity,
    partitionRaceRules: partitionRaceRules
  }
}
async function waitForLiveRaceRule(logPrefix, hasVsidRaceDependency, isRaceRequiredAfterEthnicity, getEnabledRaceRule) {
  let deadline = Date.now() + 1500,
    attempts = 0,
    lastRaceRule = null,
    ethnicityTriggerObserved = !hasVsidRaceDependency;
  for (; Date.now() <= deadline;) {
    if (attempts += 1,
      hasVsidRaceDependency && (ethnicityTriggerObserved = isRaceRequiredAfterEthnicity()),
      !ethnicityTriggerObserved) {
      await (0, _delay.delay)(100);
      continue
    }
    let raceRule = await getEnabledRaceRule();
    if (raceRule && (lastRaceRule = raceRule, raceRule.options?.length))
      return console.info(
        `${logPrefix}[VSID Race] live rule ready`,
        { attempts: attempts, optionCount: raceRule.options.length }
      ),
        raceRule;
    await (0, _delay.delay)(100)
  }
  return console.info(`${logPrefix}[VSID Race] live rule wait ended`, {
    attempts: attempts,
    ethnicityTriggerObserved: ethnicityTriggerObserved,
    raceControlEnabled: !!lastRaceRule,
    optionCount: lastRaceRule?.options?.length ?? 0
  }),
    lastRaceRule
}
async function fillDeferredAdpVsidRace(params) {
  let{
    logPrefix: logPrefix,
    deferredRaceRules: deferredRaceRules,
    hasVsidRaceDependency: hasVsidRaceDependency
  } = params;
  if (!deferredRaceRules.length && !hasVsidRaceDependency) return;
  console.info(`${logPrefix}[VSID Race] defer dependent rule`, {
    deferredRuleCount: deferredRaceRules.length,
    hasVsidRaceDependency: hasVsidRaceDependency,
    initialOptionCounts: deferredRaceRules.map(rule => rule.options?.length ?? 0)
  });
  let raceRule = await waitForLiveRaceRule(
    logPrefix,
    hasVsidRaceDependency,
    params.isRaceRequiredAfterEthnicity,
    params.getEnabledRaceRule
  );
  if (!raceRule) {
    console.info(
      `${logPrefix}[VSID Race] not rendered after Ethnicity`,
      { deferredRuleCount: deferredRaceRules.length }
    );
    return
  }
  if (params.markRequired(raceRule), !raceRule.options?.length) {
    console.warn(`${logPrefix}[VSID Race] enabled control has no options`, { optionCount: 0 }),
      params.markMissed(raceRule.label);
    return
  }
  let raceAnswer = await params.requestRaceAnswer(raceRule);
  if (!raceAnswer || "string" == typeof raceAnswer) {
    console.warn(
      `${logPrefix}[VSID Race] answer request did not return a fillable result`,
      { hasErrorCode: "string" == typeof raceAnswer }
    ),
      params.markMissed(raceRule.label);
    return
  }
  params.mergeRaceAnswer(raceAnswer);
  let operation = params.getOperation(raceRule);
  if (!operation) {
    console.warn(`${logPrefix}[VSID Race] no select operation configured`),
      params.markMissed(raceRule.label);
    return
  }
  let filled = await operation(raceRule, params.getRegularAnswers());
  console.info(
    `${logPrefix}[VSID Race] fill finished`,
    { optionCount: raceRule.options.length, filled: filled }
  )
}
