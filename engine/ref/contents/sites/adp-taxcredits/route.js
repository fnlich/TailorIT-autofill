var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ADP_TAX_CREDITS_PATH", () => ADP_TAX_CREDITS_PATH),
  parcelHelpers.export(exports, "isAdpTaxCreditsUrl", () => isAdpTaxCreditsUrl);
let ADP_TAX_CREDITS_PATH = "^/txcs-ui/(?:taxcredits|screening)/?$";
function isAdpTaxCreditsUrl(url) {
  try {
    let parsedUrl = new URL(url);
    return "https:" === parsedUrl.protocol
      && "tcs.adp.com" === parsedUrl.hostname
      && new RegExp(ADP_TAX_CREDITS_PATH).test(parsedUrl.pathname)
  } catch {
    return false
  }
}
