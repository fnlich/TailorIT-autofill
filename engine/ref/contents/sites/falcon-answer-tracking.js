let answeredRequestId;
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "beginFalconResponseAnswerRequest",
    () => beginFalconResponseAnswerRequest
  ),
  parcelHelpers.export(
    exports,
    "hasCurrentFalconResponseAnswer",
    () => hasCurrentFalconResponseAnswer
  ),
  parcelHelpers.export(exports, "markFalconResponseAnswer", () => markFalconResponseAnswer),
  parcelHelpers.export(exports, "isFalconResponseAnswer", () => isFalconResponseAnswer),
  parcelHelpers.export(
    exports,
    "isCurrentFalconResponseAnswer",
    () => isCurrentFalconResponseAnswer
  ),
  parcelHelpers.export(
    exports,
    "inheritFalconResponseAnswerMarker",
    () => inheritFalconResponseAnswerMarker
  );
let FALCON_RESPONSE_ANSWER_MARKER = Symbol.for("tailorit.falcon-response-answer"),
  currentRequestId = 0;
function beginFalconResponseAnswerRequest() {
  return currentRequestId += 1,
    answeredRequestId = undefined,
    currentRequestId
}
function hasCurrentFalconResponseAnswer() {
  return answeredRequestId === currentRequestId
}
function markFalconResponseAnswer(answer, requestId = currentRequestId) {
  return requestId !== currentRequestId || (answeredRequestId = requestId,
    setAnswerMarker(answer, requestId)),
    answer
}
function setAnswerMarker(answer, requestId) {
  Object.defineProperty(
    answer,
    FALCON_RESPONSE_ANSWER_MARKER,
    { configurable: true, enumerable: true, value: requestId }
  )
}
function getAnswerMarker(answer) {
  if (!answer || "object" != typeof answer) return;
  let marker = answer[FALCON_RESPONSE_ANSWER_MARKER];
  return "number" == typeof marker ? marker : undefined
}
function isFalconResponseAnswer(answer) {
  return undefined !== getAnswerMarker(answer)
}
function isCurrentFalconResponseAnswer(answer) {
  return hasCurrentFalconResponseAnswer() && getAnswerMarker(answer) === currentRequestId
}
function inheritFalconResponseAnswerMarker(target, ...sources) {
  let markers = sources.map(getAnswerMarker).filter(marker => undefined !== marker),
    inheritedMarker = markers.find(marker => marker === currentRequestId) ?? markers[0];
  return undefined !== inheritedMarker && setAnswerMarker(target, inheritedMarker),
    target
}
