import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { extractRules, getEduRules, getFormSnapshot, getAdditionalFormSnapshotData } from "./rules";
import { bindSubmitButton } from "../../fill/methods/track";
import { buildFalconAutofillAnswerPairData, sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { ACTION_BUTTON_SELECTOR, SUBMIT_ACTION_PATTERN, NON_SUBMIT_ACTION_PATTERN } from "../../constants/sites/adobe";
function getButtonText(button) {
  return button.textContent?.trim() || button.getAttribute("aria-label")?.trim() || button.getAttribute("value")?.trim() || "";
}
function getButtonDescriptor(button) {
  return [button.textContent, button.getAttribute("aria-label"), button.getAttribute("value"), button.id, button.getAttribute("name"), typeof button.className === "string" ? button.className : ""].map(part => typeof part === "string" ? part.trim() : "").filter(Boolean).join(" ");
}
function isSubmitLikeButton(button) {
  const inputType = button.getAttribute("type")?.trim().toLowerCase() || "";
  if (button.tagName.toLowerCase() === "input" && !["submit", "button"].includes(inputType)) return false;
  const descriptor = getButtonDescriptor(button);
  if (NON_SUBMIT_ACTION_PATTERN.test(descriptor)) return false;
  const className = typeof button.className === "string" ? button.className : "";
  return inputType === "submit" || /\bsubmit\b/i.test(className) || SUBMIT_ACTION_PATTERN.test(descriptor);
}
function findSubmitButtonFromTarget(target) {
  if (!(target instanceof HTMLElement)) return null;
  const button = target.closest(ACTION_BUTTON_SELECTOR);
  return button && isSubmitLikeButton(button) ? button : null;
}
export function buildAdobeAutofillTrackingBaseline(snapshot, answer) {
  const falcon = snapshot.falcon ?? buildFalconAutofillAnswerPairData(answer);
  return falcon ? {
    ...snapshot,
    falcon
  } : snapshot;
}
export function buildAdobeSnapshotTrackingPayload({
  formUrl,
  answer,
  autofillSnapshot,
  submitSnapshot,
  fields
}) {
  const falcon = autofillSnapshot.falcon ?? buildFalconAutofillAnswerPairData(answer);
  return {
    ...(fields ? {
      fields
    } : {}),
    formUrl,
    autofillSnapshot: autofillSnapshot.formSnapshot,
    submitSnapshot: submitSnapshot.formSnapshot,
    additionalAutofillData: autofillSnapshot.additionalFormSnapshotData,
    additionalSubmitData: submitSnapshot.additionalFormSnapshotData,
    extraData: falcon ? {
      falcon
    } : undefined,
    source: "adobe"
  };
}
export function bindAdobeSnapshotTracking({
  getAnswer,
  getAutofillSnapshot,
  setAutofillSnapshot,
  fieldStatus,
  timeTrace,
  root = document,
  formUrl: getFormUrl = () => window.location.href
}) {
  const abortController = new AbortController();
  const reportingFields = snapshotAutofillReportingFields(fieldStatus.fieldRequiredStatus);
  root.addEventListener("click", event => {
    if (findSubmitButtonFromTarget(event.target)) try {
      const answer = getAnswer();
      const autofillSnapshot = buildAdobeAutofillTrackingBaseline(getAutofillSnapshot(), answer);
      const submitSnapshot = captureAdobeTrackingSnapshot();
      sendAutofillAnswerPairEvent(buildAdobeSnapshotTrackingPayload({
        formUrl: getFormUrl(),
        answer,
        autofillSnapshot,
        submitSnapshot,
        fields: reportingFields
      }));
      setAutofillSnapshot({
        ...submitSnapshot,
        falcon: autofillSnapshot.falcon
      });
    } catch (error) {
      console.error("[Adobe] submit snapshot:", error);
    }
  }, {
    capture: true,
    signal: abortController.signal
  });
  const submitButton = getFirstOrderedNodeSafe('//button[contains(@type, "submit")] | //button[contains(@class, "submit")]', root.body);
  if (submitButton) bindSubmitButton(getButtonText(submitButton) || "Submit", fieldStatus, timeTrace);
  return abortController;
}
export function captureAdobeTrackingSnapshot(options = {}) {
  const {
    extractRulesFn = extractRules,
    getEduRulesFn = getEduRules,
    getFormSnapshotFn = getFormSnapshot,
    getAdditionalFormSnapshotDataFn = getAdditionalFormSnapshotData
  } = (options as any);
  const rules = extractRulesFn();
  const eduRules = getEduRulesFn();
  return {
    formSnapshot: getFormSnapshotFn(rules, eduRules),
    additionalFormSnapshotData: getAdditionalFormSnapshotDataFn(rules, eduRules)
  };
}
function serializeSnapshot(snapshot) {
  return JSON.stringify(snapshot);
}
export async function waitForSettledAdobeTrackingSnapshot(options = {}) {
  const {
    captureFn = () => captureAdobeTrackingSnapshot(),
    delayFn = delay,
    minWaitMs = 3000,
    intervalMs = 1000,
    stableRepeats = 2,
    maxWaitMs = 10000
  } = (options as any);
  if (minWaitMs > 0) await delayFn(minWaitMs);
  let snapshot = captureFn();
  let lastSerialized = serializeSnapshot(snapshot);
  let stableCount = 0;
  if (maxWaitMs <= 0 || intervalMs <= 0) return snapshot;
  const maxAttempts = Math.max(1, Math.ceil(maxWaitMs / intervalMs));
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await delayFn(intervalMs);
    snapshot = captureFn();
    const serialized = serializeSnapshot(snapshot);
    if (serialized === lastSerialized) {
      if ((stableCount += 1) >= stableRepeats) return snapshot;
      continue;
    }
    stableCount = 0;
    lastSerialized = serialized;
  }
  return snapshot;
}
