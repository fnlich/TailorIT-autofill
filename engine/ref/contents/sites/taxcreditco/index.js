var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "TaxCreditCo", () => TaxCreditCo);
var _nativeQuestionnaire = require("~contents/sites/native-questionnaire"),
  _route = require("./route"),
  _rules = require("./rules");
class TaxCreditCo extends _nativeQuestionnaire.NativeQuestionnaire {
  getSiteName() {
    return "taxcreditco"
  }
  readRules() {
    return (0, _rules.extractRules)()
  }
  navigationButton() {
    return (0, _rules.getContinueButton)()
  }
  identifySurvey(url) {
    return (0, _route.surveyIdentity)(url)
  }
}
