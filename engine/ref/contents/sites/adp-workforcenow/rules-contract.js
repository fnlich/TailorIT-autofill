var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getMdfLabelSelector", () => getMdfLabelSelector);
var _siteRulesSession = require("~contents/shared/site-rules-session"),
  _siteAccessors = require("~core/site-rules/site-accessors"),
  _adpWorkforcenowJson = require("~remote-rules/sites/adp-workforcenow.json"),
  _adpWorkforcenowJsonDefault = parcelHelpers.interopDefault(_adpWorkforcenowJson);
let SITE_KEY = "adp-workforcenow",
  siteRuleAccessors = (0, _siteAccessors.createSiteRuleAccessors)({
    siteKey: SITE_KEY,
    builtin: _adpWorkforcenowJsonDefault.default,
    getSnapshotRules: () => {
      let snapshot = (0, _siteRulesSession.getCurrentSiteRulesSnapshot)();
      return snapshot?.siteKey === SITE_KEY ? snapshot.rules : null
    }
  });
function getMdfLabelSelector() {
  return siteRuleAccessors.css("MDF_LABEL_CSS")
}
