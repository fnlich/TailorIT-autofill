var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "stripDialCodePrefix", () => stripDialCodePrefix);
var _parse = require("./parse");
function stripDialCodePrefix(value, countryCode) {
  let text = String(value ?? ""),
    dialDigits = (0, _parse.getDialCodeDigits)(countryCode);
  if (!dialDigits || !text) return text;
  let digitPattern = dialDigits.split("").join("\\s*"),
    prefixRegex = RegExp(`^\\s*(?:\\(\\s*\\+?\\s*${digitPattern}\\s*\\)|\\+\\s*${digitPattern})[\\s.\\-]*`);
  return prefixRegex.test(text) ? text.replace(prefixRegex, "").trim() : text
}
