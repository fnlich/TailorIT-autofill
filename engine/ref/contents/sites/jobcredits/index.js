var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "JobCredits", () => JobCredits);
var _messaging = require("@plasmohq/messaging"),
  _nativeQuestionnaire = require("~contents/sites/native-questionnaire"),
  _continuation = require("./continuation"),
  _rules = require("./rules"),
  _ssn = require("./ssn");
class JobCredits extends _nativeQuestionnaire.NativeQuestionnaire {
  getSiteName() {
    return "jobcredits"
  }
  readRules() {
    return (0, _rules.extractRules)()
  }
  navigationButton() {
    return (0, _rules.getContinueButton)()
  }
  identifySurvey(url) {
    return (0, _continuation.surveyIdentity)(url)
  }
  afterFill() {
    (0, _ssn.normalizeExistingDob)(document)
  }
  async prepareExplicitFields() {
    if ((0, _ssn.normalizeExistingDob)(document),
      this.readRules()
        .some(rule => ["SSN", "SSNConfirm"].includes(rule.$input?.id) && !(0, _rules.hasValue)(rule))) {
      let autofillInfo = await (0, _messaging.sendToBackground)({ name: "getAutofillInfo", body: { forceRefresh: true } }).catch(() => null);
      this.fillCancel.signal.aborted || (0, _ssn.fillExplicitSsn)(document, (0, _ssn.readExplicitSsn)(autofillInfo))
    }
  }
}
