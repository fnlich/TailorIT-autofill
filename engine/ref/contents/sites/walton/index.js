var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Walton", () => Walton);
var _nativeQuestionnaire = require("~contents/sites/native-questionnaire"),
  _enums = require("~core/enums"),
  _operations = require("./operations"),
  _progress = require("./progress"),
  _route = require("./route"),
  _rules = require("./rules");
class Walton extends _nativeQuestionnaire.NativeQuestionnaire {
  supportsInPageContinuation() {
    return true
  }
  afterFill() {
    this.stopProgress?.(),
      this.stopProgress = (0, _progress.watchProgress)(this.progressTracker)
  }
  getSiteName() {
    return "walton"
  }
  readRules() {
    return (0, _rules.extractRules)()
  }
  navigationButton() {
    return _rules.getNavigationButton()?.element || null
  }
  identifySurvey(url) {
    return (0, _route.surveyIdentity)(url)
  }
  getFieldHandlers() {
    return Object.fromEntries([(0, _enums.FIELD_TYPE).TEXT, (0, _enums.FIELD_TYPE).SELECT, (0, _enums.FIELD_TYPE).RADIOGROUP].map(fieldType => [fieldType, { handler: _operations.fillField, options: { expectArray: true } }]))
  }
}
