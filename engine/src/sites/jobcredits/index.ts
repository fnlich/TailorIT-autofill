import { sendToBackground } from "../../platform/messaging";
import { NativeQuestionnaire } from "../native-questionnaire/index";
import { surveyIdentity } from "./continuation";
import { extractRules, getContinueButton, hasValue } from "./rules";
import { normalizeExistingDob, fillExplicitSsn, readExplicitSsn } from "./ssn";
export class JobCredits extends NativeQuestionnaire {
  getSiteName() {
    return "jobcredits";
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
  afterFill() {
    normalizeExistingDob(document);
  }
  async prepareExplicitFields() {
    normalizeExistingDob(document);
    if (this.readRules().some(rule => ["SSN", "SSNConfirm"].includes(rule.$input?.id) && !hasValue(rule))) {
      const autofillInfo = await sendToBackground({
        name: "getAutofillInfo",
        body: {
          forceRefresh: true
        }
      }).catch(() => null);
      if (!this.fillCancel.signal.aborted) fillExplicitSsn(document, readExplicitSsn(autofillInfo));
    }
  }
}
