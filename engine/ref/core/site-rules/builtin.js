var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "BUILTIN_SITE_RULES", () => BUILTIN_SITE_RULES);
var _adpRecruitingJson = require("~remote-rules/sites/adp-recruiting.json"),
  _adpRecruitingJsonDefault = parcelHelpers.interopDefault(_adpRecruitingJson),
  _adpWorkforcenowJson = require("~remote-rules/sites/adp-workforcenow.json"),
  _adpWorkforcenowJsonDefault = parcelHelpers.interopDefault(_adpWorkforcenowJson),
  _ashbyJson = require("~remote-rules/sites/ashby.json"),
  _ashbyJsonDefault = parcelHelpers.interopDefault(_ashbyJson),
  _greenhouseJson = require("~remote-rules/sites/greenhouse.json"),
  _greenhouseJsonDefault = parcelHelpers.interopDefault(_greenhouseJson),
  _leverJson = require("~remote-rules/sites/lever.json"),
  _leverJsonDefault = parcelHelpers.interopDefault(_leverJson),
  _myworkdayJson = require("~remote-rules/sites/myworkday.json"),
  _myworkdayJsonDefault = parcelHelpers.interopDefault(_myworkdayJson);
let BUILTIN_SITE_RULES = {
  "adp-recruiting": _adpRecruitingJsonDefault.default,
  "adp-workforcenow": _adpWorkforcenowJsonDefault.default,
  ashby: _ashbyJsonDefault.default,
  greenhouse: _greenhouseJsonDefault.default,
  lever: _leverJsonDefault.default,
  myworkday: _myworkdayJsonDefault.default
}
