var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "buildAdobeAutofillTrackingBaseline",
    () => buildAdobeAutofillTrackingBaseline
  ),
  parcelHelpers.export(
    exports,
    "buildAdobeSnapshotTrackingPayload",
    () => buildAdobeSnapshotTrackingPayload
  ),
  parcelHelpers.export(exports, "bindAdobeSnapshotTracking", () => bindAdobeSnapshotTracking),
  parcelHelpers.export(
    exports,
    "captureAdobeTrackingSnapshot",
    () => captureAdobeTrackingSnapshot
  ),
  parcelHelpers.export(
    exports,
    "waitForSettledAdobeTrackingSnapshot",
    () => waitForSettledAdobeTrackingSnapshot
  );
var _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _rules = require("./rules"),
  _track = require("~contents/methods/track"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay");
let ACTION_BUTTON_SELECTOR = 'button, input[type="submit"], input[type="button"], a[role="button"], [role="button"]',
  SUBMIT_ACTION_PATTERN = /\b(submit|continue|next|apply)\b/i,
  NON_SUBMIT_ACTION_PATTERN = /\b(back|previous|cancel|delete|remove|upload|add|linkedin)\b/i;
function getButtonText(button) {
  return button.textContent?.trim()
    || button.getAttribute("aria-label")?.trim()
    || button.getAttribute("value")?.trim()
    || ""
}
function getButtonDescriptor(button) {
  return [
      button.textContent,
      button.getAttribute("aria-label"),
      button.getAttribute("value"),
      button.id,
      button.getAttribute("name"),
      "string" == typeof button.className ? button.className : ""
    ]
    .map(part => "string" == typeof part ? part.trim() : "")
    .filter(Boolean)
    .join(" ")
}
function isSubmitLikeButton(button) {
  let inputType = button.getAttribute("type")?.trim().toLowerCase() || "";
  if ("input" === button.tagName.toLowerCase() && !["submit", "button"].includes(inputType)) return false;
  let descriptor = getButtonDescriptor(button);
  if (NON_SUBMIT_ACTION_PATTERN.test(descriptor)) return false;
  let className = "string" == typeof button.className ? button.className : "";
  return "submit" === inputType || /\bsubmit\b/i.test(className) || SUBMIT_ACTION_PATTERN.test(descriptor)
}
function findSubmitButtonFromTarget(target) {
  if (!(target instanceof HTMLElement)) return null;
  let button = target.closest(ACTION_BUTTON_SELECTOR);
  return button && isSubmitLikeButton(button) ? button : null
}
function buildAdobeAutofillTrackingBaseline(snapshot, answer) {
  let falcon = snapshot.falcon ?? (0,
    _autofillAnswerPairTracking.buildFalconAutofillAnswerPairData)(answer);
  return falcon ? { ...snapshot, falcon: falcon } : snapshot
}
function buildAdobeSnapshotTrackingPayload({
  formUrl: formUrl,
  answer: answer,
  autofillSnapshot: autofillSnapshot,
  submitSnapshot: submitSnapshot,
  fields: fields
}) {
  let falcon = autofillSnapshot.falcon ?? (0,
    _autofillAnswerPairTracking.buildFalconAutofillAnswerPairData)(answer);
  return {
    ...fields ? { fields: fields } : {},
    formUrl: formUrl,
    autofillSnapshot: autofillSnapshot.formSnapshot,
    submitSnapshot: submitSnapshot.formSnapshot,
    additionalAutofillData: autofillSnapshot.additionalFormSnapshotData,
    additionalSubmitData: submitSnapshot.additionalFormSnapshotData,
    extraData: falcon ? { falcon: falcon } : undefined,
    source: "adobe"
  }
}
function bindAdobeSnapshotTracking({
  getAnswer: getAnswer,
  getAutofillSnapshot: getAutofillSnapshot,
  setAutofillSnapshot: setAutofillSnapshot,
  fieldStatus: fieldStatus,
  timeTrace: timeTrace,
  root: root = document,
  formUrl: getFormUrl = () => window.location.href
}) {
  let abortController = new AbortController,
    reportingFields = (0, _autofillFieldReporting.snapshotAutofillReportingFields)(fieldStatus.fieldRequiredStatus);
  root.addEventListener(
    "click",
    event => {
      if (findSubmitButtonFromTarget(event.target))
        try {
          let answer = getAnswer(),
            autofillSnapshot = buildAdobeAutofillTrackingBaseline(getAutofillSnapshot(), answer),
            submitSnapshot = captureAdobeTrackingSnapshot();
          (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)(buildAdobeSnapshotTrackingPayload({
            formUrl: getFormUrl(),
            answer: answer,
            autofillSnapshot: autofillSnapshot,
            submitSnapshot: submitSnapshot,
            fields: reportingFields
          })),
            setAutofillSnapshot({ ...submitSnapshot, falcon: autofillSnapshot.falcon })
        } catch (error) {
          console.error("[Adobe] submit snapshot:", error)
        }
    },
    { capture: true, signal: abortController.signal }
  );
  let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(
    '//button[contains(@type, "submit")] | //button[contains(@class, "submit")]',
    root.body
  );
  return submitButton && (0, _track.bindSubmitButton)(getButtonText(submitButton) || "Submit", fieldStatus, timeTrace),
    abortController
}
function captureAdobeTrackingSnapshot(options = {}) {
  let{
      extractRulesFn: extractRulesFn = _rules.extractRules,
      getEduRulesFn: getEduRulesFn = _rules.getEduRules,
      getFormSnapshotFn: getFormSnapshotFn = _rules.getFormSnapshot,
      getAdditionalFormSnapshotDataFn: getAdditionalFormSnapshotDataFn = _rules.getAdditionalFormSnapshotData
    } = options,
    rules = extractRulesFn(),
    eduRules = getEduRulesFn();
  return {
    formSnapshot: getFormSnapshotFn(rules, eduRules),
    additionalFormSnapshotData: getAdditionalFormSnapshotDataFn(rules, eduRules)
  }
}
function serializeSnapshot(snapshot) {
  return JSON.stringify(snapshot)
}
async function waitForSettledAdobeTrackingSnapshot(options = {}) {
  let{
    captureFn: captureFn = () => captureAdobeTrackingSnapshot(),
    delayFn: delayFn = _delay.delay,
    minWaitMs: minWaitMs = 3e3,
    intervalMs: intervalMs = 1e3,
    stableRepeats: stableRepeats = 2,
    maxWaitMs: maxWaitMs = 1e4
  } = options;
  minWaitMs > 0 && await delayFn(minWaitMs);
  let snapshot = captureFn(),
    lastSerialized = serializeSnapshot(snapshot),
    stableCount = 0;
  if (maxWaitMs <= 0 || intervalMs <= 0) return snapshot;
  let maxAttempts = Math.max(1, Math.ceil(maxWaitMs / intervalMs));
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await delayFn(intervalMs), snapshot = captureFn();
    let serialized = serializeSnapshot(snapshot);
    if (serialized === lastSerialized) {
      if ((stableCount += 1) >= stableRepeats) return snapshot;
      continue
    }
    stableCount = 0, lastSerialized = serialized
  }
  return snapshot
}
