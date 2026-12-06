var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "INTERNATIONAL_PHONE_DESCRIPTION",
    () => _answer.INTERNATIONAL_PHONE_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "LOCAL_PHONE_DESCRIPTION",
    () => _answer.LOCAL_PHONE_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "PHONE_COUNTRY_CODE_ANSWER_LABELS",
    () => _answer.PHONE_COUNTRY_CODE_ANSWER_LABELS
  ),
  parcelHelpers.export(
    exports,
    "PHONE_COUNTRY_CODE_DESCRIPTION",
    () => _answer.PHONE_COUNTRY_CODE_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "PHONE_COUNTRY_CODE_LABEL",
    () => _answer.PHONE_COUNTRY_CODE_LABEL
  ),
  parcelHelpers.export(exports, "resolvePhoneAnswerText", () => _answer.resolvePhoneAnswerText),
  parcelHelpers.export(
    exports,
    "resolvePhoneCountryCodeAnswer",
    () => _answer.resolvePhoneCountryCodeAnswer
  ),
  parcelHelpers.export(exports, "getCountryByIso2", () => _data.getCountryByIso2),
  parcelHelpers.export(
    exports,
    "getPrimaryCountryByDialCode",
    () => _data.getPrimaryCountryByDialCode
  ),
  parcelHelpers.export(exports, "isSharedDialCode", () => _data.isSharedDialCode),
  parcelHelpers.export(exports, "SHARED_DIAL_CODES", () => _data.SHARED_DIAL_CODES),
  parcelHelpers.export(
    exports,
    "dedupePhoneCountryOptions",
    () => _match.dedupePhoneCountryOptions
  ),
  parcelHelpers.export(exports, "findPhoneCountryOption", () => _match.findPhoneCountryOption),
  parcelHelpers.export(
    exports,
    "findPhoneCountryOptionElement",
    () => _match.findPhoneCountryOptionElement
  ),
  parcelHelpers.export(
    exports,
    "formatPhoneCountryOptionLabel",
    () => _match.formatPhoneCountryOptionLabel
  ),
  parcelHelpers.export(
    exports,
    "parsePhoneCountryOptionLabel",
    () => _match.parsePhoneCountryOptionLabel
  ),
  parcelHelpers.export(
    exports,
    "resolveIso2FromCountryName",
    () => _match.resolveIso2FromCountryName
  ),
  parcelHelpers.export(
    exports,
    "resolveNationalPhoneValue",
    () => _nationalValue.resolveNationalPhoneValue
  ),
  parcelHelpers.export(exports, "decomposePhone", () => _number.decomposePhone),
  parcelHelpers.export(
    exports,
    "resolveDualControlPhoneValue",
    () => _number.resolveDualControlPhoneValue
  ),
  parcelHelpers.export(
    exports,
    "resolvePhoneCountrySource",
    () => _number.resolvePhoneCountrySource
  ),
  parcelHelpers.export(exports, "resolvePhoneFieldValue", () => _number.resolvePhoneFieldValue),
  parcelHelpers.export(
    exports,
    "stripPhoneCountryCodePrefix",
    () => _number.stripPhoneCountryCodePrefix
  ),
  parcelHelpers.export(
    exports,
    "toInternationalPhoneValue",
    () => _number.toInternationalPhoneValue
  ),
  parcelHelpers.export(exports, "toNationalPhoneValue", () => _number.toNationalPhoneValue),
  parcelHelpers.export(exports, "extractPhoneCountryName", () => _parse.extractPhoneCountryName),
  parcelHelpers.export(exports, "formatPhoneCountryCode", () => _parse.formatPhoneCountryCode),
  parcelHelpers.export(exports, "getDialCodeDigits", () => _parse.getDialCodeDigits),
  parcelHelpers.export(
    exports,
    "normalizePhoneCountryCode",
    () => _parse.normalizePhoneCountryCode
  ),
  parcelHelpers.export(
    exports,
    "normalizePhoneCountryCodeWithName",
    () => _parse.normalizePhoneCountryCodeWithName
  ),
  parcelHelpers.export(
    exports,
    "normalizePhoneCountryText",
    () => _parse.normalizePhoneCountryText
  ),
  parcelHelpers.export(
    exports,
    "withPhoneCountryCodeOption",
    () => _parse.withPhoneCountryCodeOption
  ),
  parcelHelpers.export(
    exports,
    "resolvePhoneCountryIso2",
    () => _resolve.resolvePhoneCountryIso2
  ),
  parcelHelpers.export(exports, "stripDialCodePrefix", () => _strip.stripDialCodePrefix);
var _answer = require("./answer"),
  _data = require("./data"),
  _match = require("./match"),
  _nationalValue = require("./national-value"),
  _number = require("./number"),
  _parse = require("./parse"),
  _resolve = require("./resolve"),
  _strip = require("./strip")
