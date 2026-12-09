import { sendToBackground } from "../../platform/messaging";
import { waitForCondition } from "../../fill/methods/observer";
import { getProfileLocationOriginalAnswer } from "../profile-location-original-answer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { GOOGLE_PLACES_PREDICTIONS_PATH, PREDICTION_REQUEST_TIMEOUT_MS, READY_PREDICTION_REQUEST_TIMEOUT_MS, READINESS_CHECK_TIMEOUT_MS } from "../../constants/sites/rippling";
async function readGooglePlacesReadiness() {
  let timeoutId;
  try {
    return await Promise.race([sendToBackground({
      name: "readRipplingGooglePlacesReadiness"
    }).then(response => response?.ready === true).catch(() => false), new Promise(resolve => {
      timeoutId = setTimeout(() => resolve(false), READINESS_CHECK_TIMEOUT_MS);
    })]);
  } catch {
    return false;
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}
export function isRipplingCanonicalLocationRule(rule) {
  return rule.type === FIELD_TYPE.TEXT && rule.label.trim().toLowerCase() === "location" && (rule.$input.matches('input[data-qa="location-input"]') || !!rule.$input.closest('[data-testid="location"]'));
}
export function getRipplingLocationOriginalAnswer(answer, fallbackAnswer) {
  const profileLocation = getProfileLocationOriginalAnswer(answer);
  return profileLocation.value ? profileLocation.value : typeof fallbackAnswer === "string" ? fallbackAnswer.trim() : "";
}
export function extractRipplingGooglePlacesPredictionRequest(targetDocument = typeof document === "undefined" ? undefined : document, expectedQuery) {
  if (!targetDocument) return "";
  const candidateUrls = Array.from(targetDocument.scripts ?? [], script => script.src?.trim()).filter(src => !!src);
  const resourceUrls = targetDocument.defaultView?.performance?.getEntriesByType("resource").map(entry => entry.name?.trim()).filter(resourceName => !!resourceName);
  for (const candidateUrl of (resourceUrls?.length && candidateUrls.push(...resourceUrls), candidateUrls.reverse())) if (candidateUrl) try {
    const parsedUrl = new URL(candidateUrl);
    if (parsedUrl.hostname !== "maps.googleapis.com" || parsedUrl.pathname !== GOOGLE_PLACES_PREDICTIONS_PATH) continue;
    const queryParts = parsedUrl.search.slice(1).split("&");
    const queryInputParam = queryParts.find(part => /^1s[^=]+$/.test(part));
    if (!queryInputParam || expectedQuery && decodeURIComponent(queryInputParam.slice(2).replace(/\+/g, "%20")) !== expectedQuery || !parsedUrl.searchParams.get("key") || !parsedUrl.searchParams.get("token")) continue;
    return candidateUrl;
  } catch {
    continue;
  }
  return "";
}
function setNativeInputValue(input, value) {
  const previousValue = input.value;
  const nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
  const valueTracker = input._valueTracker;
  valueTracker?.setValue(previousValue);
  input.dispatchEvent(new InputEvent("input", {
    bubbles: true,
    cancelable: true,
    data: value || null,
    inputType: value ? "insertText" : "deleteContentBackward"
  }));
}
export async function bootstrapRipplingGooglePlacesPredictionRequest(input, originalAnswer, targetDocument = document, waitFor = waitForCondition, checkReadiness = readGooglePlacesReadiness) {
  const existingRequestUrl = extractRipplingGooglePlacesPredictionRequest(targetDocument, originalAnswer);
  if (existingRequestUrl) return existingRequestUrl;
  let predictionRequestUrl = "";
  let isFinished = false;
  let isReadinessCheckPending = false;
  let lastReadinessCheckAt = 0;
  try {
    input.focus({
      preventScroll: true
    });
    setNativeInputValue(input, originalAnswer);
    const captureRequestUrl = () => !!(predictionRequestUrl = extractRipplingGooglePlacesPredictionRequest(targetDocument, originalAnswer));
    const observeTarget = targetDocument.documentElement ?? targetDocument.head ?? targetDocument.body;
    let isPlacesReady = false;
    if (!captureRequestUrl()) await waitFor(() => {
      if (captureRequestUrl() || isPlacesReady) return true;
      const now = Date.now();
      if (!(isFinished || isReadinessCheckPending || !(now - lastReadinessCheckAt >= 250))) {
        lastReadinessCheckAt = now;
        isReadinessCheckPending = true;
        checkReadiness().then(isReady => {
          isPlacesReady = isReady === true;
        }).catch(() => {}).finally(() => {
          isReadinessCheckPending = false;
        });
      }
      return false;
    }, {
      timeout: PREDICTION_REQUEST_TIMEOUT_MS,
      interval: 100,
      observeTarget
    });
    if (!predictionRequestUrl && isPlacesReady) await waitFor(captureRequestUrl, {
      timeout: READY_PREDICTION_REQUEST_TIMEOUT_MS,
      interval: 50,
      observeTarget
    });
    return predictionRequestUrl;
  } finally {
    isFinished = true;
    setNativeInputValue(input, "");
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  }
}
export function buildRipplingLocationOperation({
  currentUrl,
  originalAnswer,
  predictionRequestUrl
}) {
  const queryIndex = predictionRequestUrl.indexOf("?");
  const baseUrl = predictionRequestUrl.slice(0, queryIndex);
  const queryParams = predictionRequestUrl.slice(queryIndex + 1).split("&");
  const tokenParam = queryParams.find(param => param.startsWith("token="));
  const token = tokenParam ? decodeURIComponent(tokenParam.slice(6)) : "";
  const requestUrl = `${baseUrl}?${queryParams.filter(param => param !== tokenParam).join("&")}`;
  return {
    field_type: "location",
    question: "Location",
    description: "Replay Rippling's authenticated Google Places city prediction request and select one canonical display description.",
    original_answer: originalAnswer,
    search_request_schema: {
      url: requestUrl,
      allowed_methods: ["GET"],
      headers: {
        accept: "*/*",
        referer: currentUrl
      },
      params: [{
        name: "token",
        location: "query",
        description: "Google Maps protocol token copied unchanged from Rippling's authenticated request.",
        default_value: token,
        isMetaParam: true
      }]
    }
  };
}
export function getRipplingResolvedLocationValue(response) {
  if (response?.result?.action !== "SELECT_OPTIONS") return "";
  const selectedValue = response.result.selected_values[0];
  return typeof selectedValue === "string" ? selectedValue.trim() : "";
}
