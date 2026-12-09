import { ENGLISH_CHAR_REGEX, ENGLISH_RATIO_THRESHOLD } from "../constants/utils";
function getType(value) {
  const typeName = Object.prototype.toString.call(value).match(/^\[object (.*)\]$/)[1].toLowerCase();
  return typeName === "string" && typeof value === "object" ? "object" : value === null ? "null" : value === undefined ? "undefined" : typeName;
}
export function isString(value) {
  return getType(value) === "string";
}
export function isObject(value) {
  return getType(value) === "object";
}
function isArray2(value) {
  return getType(value) === "array";
}
export function isFunction(value) {
  return getType(value) === "function";
}
export function isEmpty(value) {
  return value == null || value === "" || (isObject(value) ? Object.keys(value).length === 0 : !!isArray2(value) && value.length === 0);
}
export function isEmptyValue(value) {
  return value == null || (Array.isArray(value) ? value.every(item => isEmptyValue(item)) : typeof value === "string" && value.trim() === "");
}
export function isNounEng(text) {
  if (!text) return false;
  let englishCharCount = 0;
  const textLength = text.length;
  if (textLength === 0) return false;
  for (let i = 0; i < textLength; i++) {
    const character = text.charAt(i);
    if (ENGLISH_CHAR_REGEX.test(character)) englishCharCount++;
  }
  const englishPercentage = englishCharCount / textLength * 100;
  return englishPercentage < ENGLISH_RATIO_THRESHOLD;
}
export { isArray2 as isArray };
