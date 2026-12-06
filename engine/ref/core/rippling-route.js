var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "RIPPLING_HOSTED_JOB_PATH_REGEX",
    () => RIPPLING_HOSTED_JOB_PATH_REGEX
  ),
  parcelHelpers.export(
    exports,
    "RIPPLING_HOSTED_DETAIL_PATH",
    () => RIPPLING_HOSTED_DETAIL_PATH
  ),
  parcelHelpers.export(exports, "RIPPLING_HOSTED_APPLY_PATH", () => RIPPLING_HOSTED_APPLY_PATH),
  parcelHelpers.export(
    exports,
    "matchesRipplingApplicationSender",
    () => matchesRipplingApplicationSender
  );
let JOB_PATH_PATTERN = "/(?:[a-z]{2}-[A-Z]{2}/)?[^/]+/jobs/[^/]+",
  RIPPLING_HOSTED_JOB_PATH_REGEX = `^${JOB_PATH_PATTERN}(?:/apply)?/?$`,
  RIPPLING_HOSTED_DETAIL_PATH = RegExp(`^${JOB_PATH_PATTERN}/?$`),
  RIPPLING_HOSTED_APPLY_PATH = RegExp(`^${JOB_PATH_PATTERN}/apply/?$`);
function matchesRipplingApplicationSender(pageUrl, senderUrl) {
  if ("https://ats.rippling.com" !== pageUrl.origin
    || senderUrl.origin !== pageUrl.origin
    || pageUrl.username
    || pageUrl.password
    || senderUrl.username
    || senderUrl.password
    || !RIPPLING_HOSTED_APPLY_PATH.test(pageUrl.pathname))
    return false;
  let applyPath = pageUrl.pathname.replace(/\/$/, ""),
    senderPath = senderUrl.pathname.replace(/\/$/, "");
  return senderPath === applyPath || senderPath === applyPath.slice(0, -6)
}
