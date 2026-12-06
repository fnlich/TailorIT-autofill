var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getMetaCareersEducationReplayRules",
    () => getMetaCareersEducationReplayRules
  ),
  parcelHelpers.export(exports, "fillMetaCurrentLocation", () => fillMetaCurrentLocation);
var _locationOperation = require("./location-operation");
function getMetaCareersEducationReplayRules(rules) {
  return rules.filter(rule => !(0, _locationOperation.isMetaCurrentLocationRule)(rule))
}
async function fillMetaCurrentLocation({ answer: answer, rule: rule, regularValue: regularValue }, {
  prepareCapture: prepareCapture,
  triggerNativeSearch: triggerNativeSearch,
  resolveCaptured: resolveCaptured,
  fillResolvedLocation: fillResolvedLocation
}) {
  let originalAnswer = (0, _locationOperation.getMetaCurrentLocationOriginalAnswer)(answer, regularValue);
  if (!originalAnswer) return false;
  let searchSession = null, shouldCleanup = true;
  try {
    let prepareResponse = await prepareCapture(originalAnswer);
    if (!prepareResponse?.captureId || !(searchSession = await triggerNativeSearch(rule.$input, originalAnswer))) return false;
    let resolveResponse = await resolveCaptured(prepareResponse.captureId),
      resolvedValue = (0, _locationOperation.getMetaResolvedLocationValue)(resolveResponse);
    if (!resolvedValue)
      return console.warn("[MetaCurrentLocation] resolve returned no selected value", {
        action: resolveResponse?.action ?? null,
        selectedValuesCount: resolveResponse?.selected_values?.length ?? 0
      }),
        false;
    let isFilled = await fillResolvedLocation(rule.$input, resolvedValue, originalAnswer);
    if (isFilled) return shouldCleanup = false, true;
    return console.warn("[MetaCurrentLocation] resolved value was not committed"),
      false
  } catch (error) {
    return console.warn(
      "[MetaCurrentLocation] fill failed with an exception",
      { message: error instanceof Error ? error.message : String(error) }
    ),
      false
  } finally {
    if (searchSession && shouldCleanup) try {
      await searchSession.cleanup()
    } catch {}
  }
}
