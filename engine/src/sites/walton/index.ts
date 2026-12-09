import { NativeQuestionnaire } from "../native-questionnaire/index";
import { FIELD_TYPE } from "../../constants/core-enums";
import { fillField } from "./operations";
import { watchProgress } from "./progress";
import { surveyIdentity } from "./route";
import { extractRules, getNavigationButton } from "./rules";
export class Walton extends NativeQuestionnaire {
  declare stopProgress: any;
  supportsInPageContinuation() {
    return true;
  }
  afterFill() {
    this.stopProgress?.();
    this.stopProgress = watchProgress(this.progressTracker);
  }
  getSiteName() {
    return "walton";
  }
  readRules() {
    return extractRules();
  }
  navigationButton() {
    return getNavigationButton()?.element || null;
  }
  identifySurvey(url) {
    return surveyIdentity(url);
  }
  getFieldHandlers() {
    return Object.fromEntries([FIELD_TYPE.TEXT, FIELD_TYPE.SELECT, FIELD_TYPE.RADIOGROUP].map(fieldType => [fieldType, {
      handler: fillField,
      options: {
        expectArray: true
      }
    }]));
  }
}
