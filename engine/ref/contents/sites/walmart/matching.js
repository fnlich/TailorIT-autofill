var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "matchesWalmartOption", () => matchesWalmartOption);
var _choiceMatch = require("../../methods/choice-match");
function matchesWalmartOption(option, target) {
  return (0, _choiceMatch.isExactChoiceMatch)(option, target)
}
