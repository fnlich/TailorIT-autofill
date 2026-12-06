var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readExplicitSsn(profile) {
  let additionalApplicationInfo = profile?.additionalApplicationInfo;
  if ("string" != typeof additionalApplicationInfo) return null;
  let ssnMatches = [
      ...additionalApplicationInfo.matchAll(/\b(?:SSN|Social Security Number)\s*[:=]\s*(\d{3}-?\d{2}-?\d{4})(?![\d-])/gi)
    ],
    uniqueSsns = [...new Set(ssnMatches.map(match => match[1].replace(/-/g, "")))];
  return 1 === uniqueSsns.length ? uniqueSsns[0] : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "readExplicitSsn", () => readExplicitSsn)
