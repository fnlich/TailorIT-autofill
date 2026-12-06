var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "TAXCREDITCO_PATH", () => TAXCREDITCO_PATH),
  parcelHelpers.export(exports, "isTaxCreditCoUrl", () => isTaxCreditCoUrl),
  parcelHelpers.export(exports, "surveyIdentity", () => surveyIdentity);
let TAXCREDITCO_PATH = "^/survey\\.aspx$";
function isTaxCreditCoUrl(url) {
  try {
    let parsedUrl = new URL(url);
    return "https:" === parsedUrl.protocol
      && "surveyengine.taxcreditco.com" === parsedUrl.hostname
      && RegExp(TAXCREDITCO_PATH, "i").test(parsedUrl.pathname)
  } catch {
    return false
  }
}
function surveyIdentity(url) {
  if (!isTaxCreditCoUrl(url)) return null;
  let parsedUrl = new URL(url),
    encToken = parsedUrl.searchParams.get("enc");
  return encToken ? `${parsedUrl.origin}:${encToken}` : null
}
