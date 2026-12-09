import { hasValue } from "./rules";
export function questionnaireProgressOptions(readRules, progressTracker) {
  return {
    observeNativeValueChanges: true,
    onProgressRefresh: () => {
      let hasChanged = false;
      for (const rule of readRules()) {
        if (!progressTracker.fieldStatus.fieldRequiredStatus.some(requiredStatus => requiredStatus.label === rule.label)) continue;
        const isFilled = hasValue(rule);
        if (isFilled !== progressTracker.fieldStatus.filledFields.includes(rule.label)) {
          if (isFilled) progressTracker.updateFilledProgress(rule.label);else progressTracker.updateMissedProgress(rule.label);
          hasChanged = true;
        }
      }
      if (hasChanged) progressTracker.syncProgress();
    }
  };
}
