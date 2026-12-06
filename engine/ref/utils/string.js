var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isStringNumber", () => isStringNumber),
  parcelHelpers.export(exports, "isJSONString", () => isJSONString),
  parcelHelpers.export(exports, "parsedJSONString", () => parsedJSONString),
  parcelHelpers.export(exports, "cleanObject", () => cleanObject),
  parcelHelpers.export(exports, "toNameTitleCase", () => toNameTitleCase);
let isStringNumber = value => {
    let parsedNumber = Number(value);
    return !isNaN(parsedNumber)
  },
  isJSONString = jsonString => {
    try {
      return JSON.parse(jsonString), true
    } catch (error) {
      return console.error("isJSONString error", error), false
    }
  },
  parsedJSONString = jsonString => {
    try {
      let parsedValue = JSON.parse(jsonString);
      return parsedValue
    } catch (error) {
      return console.error("parsedJSONString error", error), null
    }
  };
function cleanObject(source) {
  return parsedJSONString(JSON.stringify(source))
}
function toNameTitleCase(name) {
  return name && "string" == typeof name && (name === name.toUpperCase() || name === name.toLowerCase())
    ? name
      .split(/(\s+|-)/)
      .map(segment => /^\s+$/.test(segment) || "-" === segment || 0 === segment.length
        ? segment
        : segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase())
      .join("")
    : name
}
