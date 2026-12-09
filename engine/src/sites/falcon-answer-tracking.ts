let answeredRequestId;
const FALCON_RESPONSE_ANSWER_MARKER = Symbol.for("tailorit.falcon-response-answer");
let currentRequestId = 0;
export function beginFalconResponseAnswerRequest() {
  currentRequestId += 1;
  answeredRequestId = undefined;
  return currentRequestId;
}
export function hasCurrentFalconResponseAnswer() {
  return answeredRequestId === currentRequestId;
}
export function markFalconResponseAnswer(answer, requestId = currentRequestId) {
  if (!(requestId !== currentRequestId)) {
    answeredRequestId = requestId;
    setAnswerMarker(answer, requestId);
  }
  return answer;
}
function setAnswerMarker(answer, requestId) {
  Object.defineProperty(answer, FALCON_RESPONSE_ANSWER_MARKER, {
    configurable: true,
    enumerable: true,
    value: requestId
  });
}
function getAnswerMarker(answer) {
  if (!answer || typeof answer !== "object") return;
  const marker = answer[FALCON_RESPONSE_ANSWER_MARKER];
  return typeof marker === "number" ? marker : undefined;
}
export function isFalconResponseAnswer(answer) {
  return getAnswerMarker(answer) !== undefined;
}
export function isCurrentFalconResponseAnswer(answer) {
  return hasCurrentFalconResponseAnswer() && getAnswerMarker(answer) === currentRequestId;
}
export function inheritFalconResponseAnswerMarker(target, ...sources) {
  const markers = sources.map(getAnswerMarker).filter(marker => marker !== undefined);
  const inheritedMarker = markers.find(marker => marker === currentRequestId) ?? markers[0];
  if (inheritedMarker !== undefined) setAnswerMarker(target, inheritedMarker);
  return target;
}
