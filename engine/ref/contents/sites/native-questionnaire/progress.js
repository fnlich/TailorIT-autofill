var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "questionnaireProgressOptions",
    () => questionnaireProgressOptions
  );
var _rules = require("./rules");
function questionnaireProgressOptions(readRules, progressTracker) {
  return {
    observeNativeValueChanges: true,
    onProgressRefresh: () => {
      let hasChanged = false;
      for (let rule of readRules()) {
        if (!progressTracker.fieldStatus.fieldRequiredStatus.some(requiredStatus => requiredStatus.label === rule.label)) continue;
        let isFilled = (0, _rules.hasValue)(rule);
        isFilled !== progressTracker.fieldStatus.filledFields.includes(rule.label)
          && (isFilled ? progressTracker.updateFilledProgress(rule.label) : progressTracker.updateMissedProgress(rule.label),
            hasChanged = true)
      }
      hasChanged && progressTracker.syncProgress()
    }
  }
}
