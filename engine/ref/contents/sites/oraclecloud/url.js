var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isOracleApplyPath", () => isOracleApplyPath),
  parcelHelpers.export(exports, "isOracleEmailGatePath", () => isOracleEmailGatePath),
  parcelHelpers.export(
    exports,
    "isOracleQuickApplySectionPath",
    () => isOracleQuickApplySectionPath
  ),
  parcelHelpers.export(exports, "isOracleJobDetailPath", () => isOracleJobDetailPath),
  parcelHelpers.export(
    exports,
    "normalizeOracleApplyTokenUrl",
    () => normalizeOracleApplyTokenUrl
  );
let APPLY_PATH_PATTERN = /(?:^|\/)(?:job\/[^/]+|jobs\/preview\/[^/]+)\/(?:apply|easy-apply)(?=\/|$)/;
function isOracleApplyPath(pathname) {
  return APPLY_PATH_PATTERN.test(pathname)
}
function isOracleEmailGatePath(pathname) {
  return /(?:^|\/)(?:job\/[^/]+|jobs\/preview\/[^/]+)\/(?:apply|easy-apply)\/email\/?$/.test(pathname)
}
function isOracleQuickApplySectionPath(pathname) {
  return /(?:^|\/)(?:job\/[^/]+|jobs\/preview\/[^/]+)\/easy-apply\/section\/\d+(?:\/|$)/.test(pathname)
}
function isOracleJobDetailPath(pathname) {
  return /(?:^|\/)job\/[^/]+\/?$/.test(pathname) || /(?:^|\/)jobs\/preview\/[^/]+\/?$/.test(pathname)
}
function normalizeOracleApplyTokenUrl(url) {
  try {
    let parsedUrl = new URL(url),
      applyMatch = APPLY_PATH_PATTERN.exec(parsedUrl.pathname);
    return applyMatch && (parsedUrl.pathname = parsedUrl.pathname.slice(0, applyMatch.index + applyMatch[0].length)),
      parsedUrl.search = "",
      parsedUrl.hash = "",
      parsedUrl.toString()
  } catch {
    return url.split("?")[0]
  }
}
