import { NativeQuestionnaire } from "../native-questionnaire/index";
import { surveyIdentity } from "./route";
import { extractRules, getContinueButton } from "./rules";
export class TaxCreditCo extends NativeQuestionnaire {
  getSiteName() {
    return "taxcreditco";
  }
  readRules() {
    return extractRules();
  }
  navigationButton() {
    return getContinueButton();
  }
  identifySurvey(url) {
    return surveyIdentity(url);
  }
}
