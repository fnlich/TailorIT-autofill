var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillField", () => fillField2);
var _date = require("~contents/sites/adp-taxcredits/date"),
  _operations = require("~contents/sites/native-questionnaire/operations");
async function fillField2(rule, value) {
  let input = rule.$input;
  if (input?.type === "date" && !input.value) {
    let values = Array.isArray(value) ? value : [value];
    if (1 !== values.length || "string" != typeof values[0]) return false;
    let normalizedDate = (0, _date.normalizeDate)(values[0]);
    if (!normalizedDate) return false;
    let[month, day, year] = normalizedDate.split("/");
    return (0, _operations.fillField)(rule,`${year}-${month}-${day}`)
  }
  return (0, _operations.fillField)(rule, value)
}
