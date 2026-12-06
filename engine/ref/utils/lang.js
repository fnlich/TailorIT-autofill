var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getType(value) {
  let typeName = Object.prototype.toString.call(value).match(/^\[object (.*)\]$/)[1].toLowerCase();
  return "string" === typeName && "object" == typeof value
    ? "object"
    : null === value ? "null" : undefined === value ? "undefined" : typeName
}
function isString(value) {
  return "string" === getType(value)
}
function isObject(value) {
  return "object" === getType(value)
}
function isArray2(value) {
  return "array" === getType(value)
}
function isFunction(value) {
  return "function" === getType(value)
}
function isEmpty(value) {
  return null == value || "" === value || (isObject(value) ? 0 === Object.keys(value).length : !!isArray2(value) && 0 === value.length)
}
function isEmptyValue(value) {
  return null == value
    || (Array.isArray(value) ? value.every(item => isEmptyValue(item)) : "string" == typeof value && "" === value.trim())
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isString", () => isString),
  parcelHelpers.export(exports, "isObject", () => isObject),
  parcelHelpers.export(exports, "isArray", () => isArray2),
  parcelHelpers.export(exports, "isFunction", () => isFunction),
  parcelHelpers.export(exports, "isEmpty", () => isEmpty),
  parcelHelpers.export(exports, "isEmptyValue", () => isEmptyValue),
  parcelHelpers.export(exports, "isNounEng", () => isNounEng);
let ENGLISH_CHAR_REGEX = /[A-Za-z0-9\s\p{Punctuation}\p{Symbol}\u25CF\u2013\u2014\u2026\u02c6]/u,
  ENGLISH_RATIO_THRESHOLD = 90;
function isNounEng(text) {
  if (!text) return false;
  let englishCharCount = 0, textLength = text.length;
  if (0 === textLength) return false;
  for (let i = 0; i < textLength; i++) {
    let character = text.charAt(i);
    ENGLISH_CHAR_REGEX.test(character) && englishCharCount++
  }
  let englishPercentage = englishCharCount / textLength * 100;
  return englishPercentage < ENGLISH_RATIO_THRESHOLD
}
