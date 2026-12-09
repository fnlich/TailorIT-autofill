import { isMetaCurrentLocationRule, getMetaCurrentLocationOriginalAnswer, getMetaResolvedLocationValue } from "./location-operation";
export function getMetaCareersEducationReplayRules(rules) {
  return rules.filter(rule => !isMetaCurrentLocationRule(rule));
}
export async function fillMetaCurrentLocation({
  answer,
  rule,
  regularValue
}, {
  prepareCapture,
  triggerNativeSearch,
  resolveCaptured,
  fillResolvedLocation
}) {
  const originalAnswer = getMetaCurrentLocationOriginalAnswer(answer, regularValue);
  if (!originalAnswer) return false;
  let searchSession = null;
  let shouldCleanup = true;
  try {
    const prepareResponse = await prepareCapture(originalAnswer);
    if (!prepareResponse?.captureId || !(searchSession = await triggerNativeSearch(rule.$input, originalAnswer))) return false;
    const resolveResponse = await resolveCaptured(prepareResponse.captureId);
    const resolvedValue = getMetaResolvedLocationValue(resolveResponse);
    if (!resolvedValue) {
      console.warn("[MetaCurrentLocation] resolve returned no selected value", {
        action: resolveResponse?.action ?? null,
        selectedValuesCount: resolveResponse?.selected_values?.length ?? 0
      });
      return false;
    }
    const isFilled = await fillResolvedLocation(rule.$input, resolvedValue, originalAnswer);
    if (isFilled) {
      shouldCleanup = false;
      return true;
    }
    console.warn("[MetaCurrentLocation] resolved value was not committed");
    return false;
  } catch (error) {
    console.warn("[MetaCurrentLocation] fill failed with an exception", {
      message: error instanceof Error ? error.message : String(error)
    });
    return false;
  } finally {
    if (searchSession && shouldCleanup) try {
      await searchSession.cleanup();
    } catch {}
  }
}
