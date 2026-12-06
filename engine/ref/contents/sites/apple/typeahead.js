var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function buildTypeaheadInputSteps(currentValue, targetValue) {
  let currentText = currentValue ?? "",
    targetText = targetValue ?? "",
    steps = [];
  currentText.length > 0 && steps.push("");
  for (let i = 0; i < targetText.length; i++) steps.push(targetText.slice(0, i + 1));
  return steps.filter((step, index) => step !== steps[index - 1])
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "buildTypeaheadInputSteps", () => buildTypeaheadInputSteps)
