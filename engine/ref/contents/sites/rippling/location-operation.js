var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isRipplingCanonicalLocationRule",
    () => isRipplingCanonicalLocationRule
  ),
  parcelHelpers.export(
    exports,
    "getRipplingLocationOriginalAnswer",
    () => getRipplingLocationOriginalAnswer
  ),
  parcelHelpers.export(
    exports,
    "extractRipplingGooglePlacesPredictionRequest",
    () => extractRipplingGooglePlacesPredictionRequest
  ),
  parcelHelpers.export(
    exports,
    "bootstrapRipplingGooglePlacesPredictionRequest",
    () => bootstrapRipplingGooglePlacesPredictionRequest
  ),
  parcelHelpers.export(
    exports,
    "buildRipplingLocationOperation",
    () => buildRipplingLocationOperation
  ),
  parcelHelpers.export(
    exports,
    "getRipplingResolvedLocationValue",
    () => getRipplingResolvedLocationValue
  );
var _messaging = require("@plasmohq/messaging"),
  _observer = require("~contents/methods/observer"),
  _profileLocationOriginalAnswer = require("~contents/sites/profile-location-original-answer"),
  _enums = require("~core/enums");
let GOOGLE_PLACES_PREDICTIONS_PATH = "/maps/api/place/js/AutocompletionService.GetPredictionsJson",
  PREDICTION_REQUEST_TIMEOUT_MS = 3e4,
  READY_PREDICTION_REQUEST_TIMEOUT_MS = 1e4,
  READINESS_CHECK_TIMEOUT_MS = 500;
async function readGooglePlacesReadiness() {
  let timeoutId;
  try {
    return await Promise.race([
      (0, _messaging.sendToBackground)({ name: "readRipplingGooglePlacesReadiness" })
        .then(response => response?.ready === true)
        .catch(() => false),
      new Promise(resolve => {
        timeoutId = setTimeout(() => resolve(false), READINESS_CHECK_TIMEOUT_MS)
      })
    ])
  } catch {
    return false
  } finally {
    undefined !== timeoutId && clearTimeout(timeoutId)
  }
}
function isRipplingCanonicalLocationRule(rule) {
  return rule.type === _enums.FIELD_TYPE.TEXT
    && "location" === rule.label.trim().toLowerCase()
    && (rule.$input.matches('input[data-qa="location-input"]') || !!rule.$input.closest('[data-testid="location"]'))
}
function getRipplingLocationOriginalAnswer(answer, fallbackAnswer) {
  let profileLocation = (0,
    _profileLocationOriginalAnswer.getProfileLocationOriginalAnswer)(answer);
  return profileLocation.value ? profileLocation.value : "string" == typeof fallbackAnswer ? fallbackAnswer.trim() : ""
}
function extractRipplingGooglePlacesPredictionRequest(targetDocument = "undefined" == typeof document ? undefined : document, expectedQuery) {
  if (!targetDocument) return "";
  let candidateUrls = Array.from(targetDocument.scripts ?? [], script => script.src?.trim()).filter(src => !!src),
    resourceUrls = targetDocument.defaultView?.performance
      ?.getEntriesByType("resource")
      .map(entry => entry.name?.trim())
      .filter(resourceName => !!resourceName);
  for (let candidateUrl of (resourceUrls?.length && candidateUrls.push(...resourceUrls),
    candidateUrls.reverse()))
    if (candidateUrl)
      try {
        let parsedUrl = new URL(candidateUrl);
        if ("maps.googleapis.com" !== parsedUrl.hostname || parsedUrl.pathname !== GOOGLE_PLACES_PREDICTIONS_PATH) continue;
        let queryParts = parsedUrl.search.slice(1).split("&"),
          queryInputParam = queryParts.find(part => /^1s[^=]+$/.test(part));
        if (!queryInputParam
          || expectedQuery && decodeURIComponent(queryInputParam.slice(2).replace(/\+/g, "%20")) !== expectedQuery
          || !parsedUrl.searchParams.get("key")
          || !parsedUrl.searchParams.get("token"))
          continue;
        return candidateUrl
      } catch {
        continue
      }
  return ""
}
function setNativeInputValue(input, value) {
  let previousValue = input.value,
    nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value;
  let valueTracker = input._valueTracker;
  valueTracker?.setValue(previousValue),
    input.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      cancelable: true,
      data: value || null,
      inputType: value ? "insertText" : "deleteContentBackward"
    }))
}
async function bootstrapRipplingGooglePlacesPredictionRequest(input, originalAnswer, targetDocument = document, waitFor = _observer.waitForCondition, checkReadiness = readGooglePlacesReadiness) {
  let existingRequestUrl = extractRipplingGooglePlacesPredictionRequest(targetDocument, originalAnswer);
  if (existingRequestUrl) return existingRequestUrl;
  let predictionRequestUrl = "",
    isFinished = false,
    isReadinessCheckPending = false,
    lastReadinessCheckAt = 0;
  try {
    input.focus({ preventScroll: true }),
      setNativeInputValue(input, originalAnswer);
    let captureRequestUrl = () => !!(predictionRequestUrl = extractRipplingGooglePlacesPredictionRequest(targetDocument, originalAnswer)),
      observeTarget = targetDocument.documentElement ?? targetDocument.head ?? targetDocument.body,
      isPlacesReady = false;
    return captureRequestUrl()
      || await waitFor(
        () => {
          if (captureRequestUrl() || isPlacesReady) return true;
          let now = Date.now();
          return isFinished
            || isReadinessCheckPending
            || !(now - lastReadinessCheckAt >= 250)
            || (lastReadinessCheckAt = now,
              isReadinessCheckPending = true,
              checkReadiness()
                .then(isReady => {
                  isPlacesReady = true === isReady
                })
                .catch(() => {})
                .finally(() => {
                  isReadinessCheckPending = false
                })),
            false
        },
        {
          timeout: PREDICTION_REQUEST_TIMEOUT_MS,
          interval: 100,
          observeTarget: observeTarget
        }
      ),
      !predictionRequestUrl
        && isPlacesReady
        && await waitFor(captureRequestUrl, {
          timeout: READY_PREDICTION_REQUEST_TIMEOUT_MS,
          interval: 50,
          observeTarget: observeTarget
        }),
      predictionRequestUrl
  } finally {
    isFinished = true,
      setNativeInputValue(input, ""),
      input.dispatchEvent(new Event("change", { bubbles: true }))
  }
}
function buildRipplingLocationOperation({
  currentUrl: currentUrl,
  originalAnswer: originalAnswer,
  predictionRequestUrl: predictionRequestUrl
}) {
  let queryIndex = predictionRequestUrl.indexOf("?"),
    baseUrl = predictionRequestUrl.slice(0, queryIndex),
    queryParams = predictionRequestUrl.slice(queryIndex + 1).split("&"),
    tokenParam = queryParams.find(param => param.startsWith("token=")),
    token = tokenParam ? decodeURIComponent(tokenParam.slice(6)) : "",
    requestUrl = `${baseUrl}?${queryParams.filter(param => param !== tokenParam).join("&")}`;
  return {
    field_type: "location",
    question: "Location",
    description: "Replay Rippling's authenticated Google Places city prediction request and select one canonical display description.",
    original_answer: originalAnswer,
    search_request_schema: {
      url: requestUrl,
      allowed_methods: ["GET"],
      headers: { accept: "*/*", referer: currentUrl },
      params: [
        {
          name: "token",
          location: "query",
          description: "Google Maps protocol token copied unchanged from Rippling's authenticated request.",
          default_value: token,
          isMetaParam: true
        }
      ]
    }
  }
}
function getRipplingResolvedLocationValue(response) {
  if (response?.result?.action !== "SELECT_OPTIONS") return "";
  let selectedValue = response.result.selected_values[0];
  return "string" == typeof selectedValue ? selectedValue.trim() : ""
}
