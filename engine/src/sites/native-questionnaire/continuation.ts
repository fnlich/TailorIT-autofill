import { CONTINUATION_KEY, CONTINUATION_TTL_MS } from "../../constants/sites/native-questionnaire";
export { CONTINUATION_KEY };
export function saveContinuation(storage, continuation) {
  try {
    storage.setItem(CONTINUATION_KEY, JSON.stringify(continuation));
  } catch {}
}
export function clearContinuation(storage) {
  try {
    storage.removeItem(CONTINUATION_KEY);
  } catch {}
}
export function takeContinuation(storage, url, signature, navigationType, now, identifySurvey) {
  let continuation;
  try {
    continuation = JSON.parse(storage.getItem(CONTINUATION_KEY) || "null");
  } catch {
    clearContinuation(storage);
    return null;
  }
  return continuation ? (clearContinuation(storage), navigationType === "reload" || navigationType === "back_forward" || !signature || continuation.signature === signature || continuation.survey !== identifySurvey(url) || !Number.isFinite(continuation.at) || now < continuation.at || now - continuation.at >= CONTINUATION_TTL_MS) ? null : continuation : null;
}
