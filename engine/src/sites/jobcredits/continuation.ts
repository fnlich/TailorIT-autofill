import { takeContinuation } from "../native-questionnaire/continuation";
export { CONTINUATION_KEY, saveContinuation, clearContinuation } from "../native-questionnaire/continuation";
import { isJobCreditsQuestionnaire } from "./route";
export function surveyIdentity(url) {
  if (!isJobCreditsQuestionnaire(url)) return null;
  const parsedUrl = new URL(url);
  const surveyArg = parsedUrl.searchParams.get("arg");
  return surveyArg ? `${parsedUrl.origin}:${surveyArg}` : null;
}
function takeContinuation2(storage, url, signature, navigationType, now = Date.now()) {
  return takeContinuation(storage, url, signature, navigationType, now, surveyIdentity);
}
export { takeContinuation2 as takeContinuation };
